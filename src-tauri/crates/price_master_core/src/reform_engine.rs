use rust_decimal::prelude::*;
use serde::{Deserialize, Serialize};

use crate::math_engine::{
    calculate_pricing, AcquisitionCostInput, CalculationMode, CalculationResult,
    FixedCostAllocationMethod, PricingInput, TargetMarginBasis, TaxCalculationType,
    TaxComponentInput, TaxIncidenceScope, VariableExpenseItem,
};
use crate::tax_engine::{resolve_tax_plan, TaxProfileConfig, TaxRegime};
use crate::validation::{round_currency, round_percent, validate_percent_0_to_100, ValidationError};

/// Reduções previstas na EC 132/2023 e LC 214/2025.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum ReformReductionProfile {
    StandardZeroReduction, // 0% redução
    Reduction30Percent,    // 30% redução
    Reduction60Percent,    // 60% redução
    ZeroRateCestaBasica,   // 100% redução (Alíquota Zero)
    CustomReduction,       // Percentual personalizado
}

/// Parâmetros configuráveis da Reforma Tributária (nunca fixos como lei imutável).
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ReformParametersConfig {
    pub simulation_year: u16, // 2026..=2033
    /// Alíquota de referência configurável da CBS (%).
    pub cbs_rate_pct: Decimal,
    /// Alíquota de referência configurável do IBS Estadual (%).
    pub ibs_state_rate_pct: Decimal,
    /// Alíquota de referência configurável do IBS Municipal (%).
    pub ibs_municipal_rate_pct: Decimal,
    /// Alíquota do Imposto Seletivo (%), se aplicável ao produto.
    pub selective_tax_rate_pct: Decimal,
    pub reduction_profile: ReformReductionProfile,
    pub custom_reduction_pct: Decimal,
    /// Se true, produto possui industrialização concorrente na Zona Franca de Manaus (mantém IPI).
    pub zfm_ipi_exception: bool,
    /// Se true, aproveita crédito amplo de CBS/IBS sobre aquisição e despesas elegíveis.
    pub enable_broad_credit_on_purchase: bool,
    /// Alíquota efetiva de crédito recuperável na compra (%) no novo sistema.
    pub purchase_credit_rate_pct: Decimal,
    /// Simples Nacional: se true, recolhe CBS/IBS por fora no regime regular (híbrido).
    pub simples_hybrid_outside_das: bool,
    pub legal_source_note: String,
}

impl Default for ReformParametersConfig {
    fn default() -> Self {
        Self {
            simulation_year: 2033,
            // Valores iniciais editáveis baseados nas estimativas técnicas oficiais de referência (LC 214/2025),
            // podendo ser alterados livremente pelo usuário a qualquer momento.
            cbs_rate_pct: Decimal::new(880, 2),          // 8,80%
            ibs_state_rate_pct: Decimal::new(1050, 2),   // 10,50%
            ibs_municipal_rate_pct: Decimal::new(720, 2),// 7,20% (total IBS = 17,70%; soma CBS+IBS = 26,50%)
            selective_tax_rate_pct: Decimal::ZERO,
            reduction_profile: ReformReductionProfile::StandardZeroReduction,
            custom_reduction_pct: Decimal::ZERO,
            zfm_ipi_exception: false,
            enable_broad_credit_on_purchase: true,
            purchase_credit_rate_pct: Decimal::new(2650, 2), // 26,50% crédito pleno sobre aquisição
            simples_hybrid_outside_das: false,
            legal_source_note: "Parâmetros configuráveis conforme cronograma da EC 132/2023 e LC 214/2025 (alíquotas de referência editáveis).".to_string(),
        }
    }
}

/// Pesos oficiais da transição constitucional 2026–2033.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TransitionWeights {
    pub year: u16,
    pub pis_cofins_weight: Decimal, // 1.0 em 2026, 0.0 em 2027+
    pub icms_iss_weight: Decimal,   // 1.0 (2026-2028), 0.9 (2029), 0.8 (2030), 0.7 (2031), 0.6 (2032), 0.0 (2033+)
    pub ipi_weight: Decimal,        // 1.0 em 2026, 0.0 em 2027+ (exceto ZFM = 1.0)
    pub cbs_weight: Decimal,        // 0.09 (teste 2026 compensável) -> 1.0 em 2027+
    pub ibs_weight: Decimal,        // 0.01 (teste 2026) -> 0.0 em 2027-2028 -> 0.1..0.4 (2029-2032) -> 1.0 (2033+)
    pub is_weight: Decimal,         // 0.0 em 2026, 1.0 em 2027+
    pub phase_description: String,
}

pub fn get_transition_weights(year: u16, zfm_ipi_exception: bool) -> TransitionWeights {
    match year {
        y if y <= 2026 => TransitionWeights {
            year: 2026,
            pis_cofins_weight: Decimal::ONE,
            icms_iss_weight: Decimal::ONE,
            ipi_weight: Decimal::ONE,
            cbs_weight: Decimal::ZERO, // 0,9% compensável integralmente com PIS/COFINS
            ibs_weight: Decimal::ZERO, // 0,1% teste compensável
            is_weight: Decimal::ZERO,
            phase_description: "2026: Ano-teste (CBS 0,9% + IBS 0,1% compensáveis; sistema atual 100%).".to_string(),
        },
        2027 | 2028 => TransitionWeights {
            year,
            pis_cofins_weight: Decimal::ZERO,
            icms_iss_weight: Decimal::ONE,
            ipi_weight: if zfm_ipi_exception { Decimal::ONE } else { Decimal::ZERO },
            cbs_weight: Decimal::ONE,
            ibs_weight: Decimal::ZERO,
            is_weight: Decimal::ONE,
            phase_description: format!("{}: Extinção PIS/COFINS, entrada plena CBS + IS; ICMS/ISS 100%.", year),
        },
        2029 => TransitionWeights {
            year,
            pis_cofins_weight: Decimal::ZERO,
            icms_iss_weight: Decimal::new(9, 1),
            ipi_weight: if zfm_ipi_exception { Decimal::ONE } else { Decimal::ZERO },
            cbs_weight: Decimal::ONE,
            ibs_weight: Decimal::new(1, 1),
            is_weight: Decimal::ONE,
            phase_description: "2029: Transição simultânea — 90% ICMS/ISS + 10% IBS + 100% CBS.".to_string(),
        },
        2030 => TransitionWeights {
            year,
            pis_cofins_weight: Decimal::ZERO,
            icms_iss_weight: Decimal::new(8, 1),
            ipi_weight: if zfm_ipi_exception { Decimal::ONE } else { Decimal::ZERO },
            cbs_weight: Decimal::ONE,
            ibs_weight: Decimal::new(2, 1),
            is_weight: Decimal::ONE,
            phase_description: "2030: Transição simultânea — 80% ICMS/ISS + 20% IBS + 100% CBS.".to_string(),
        },
        2031 => TransitionWeights {
            year,
            pis_cofins_weight: Decimal::ZERO,
            icms_iss_weight: Decimal::new(7, 1),
            ipi_weight: if zfm_ipi_exception { Decimal::ONE } else { Decimal::ZERO },
            cbs_weight: Decimal::ONE,
            ibs_weight: Decimal::new(3, 1),
            is_weight: Decimal::ONE,
            phase_description: "2031: Transição simultânea — 70% ICMS/ISS + 30% IBS + 100% CBS.".to_string(),
        },
        2032 => TransitionWeights {
            year,
            pis_cofins_weight: Decimal::ZERO,
            icms_iss_weight: Decimal::new(6, 1),
            ipi_weight: if zfm_ipi_exception { Decimal::ONE } else { Decimal::ZERO },
            cbs_weight: Decimal::ONE,
            ibs_weight: Decimal::new(4, 1),
            is_weight: Decimal::ONE,
            phase_description: "2032: Transição simultânea — 60% ICMS/ISS + 40% IBS + 100% CBS.".to_string(),
        },
        _ => TransitionWeights {
            year: 2033,
            pis_cofins_weight: Decimal::ZERO,
            icms_iss_weight: Decimal::ZERO,
            ipi_weight: if zfm_ipi_exception { Decimal::ONE } else { Decimal::ZERO },
            cbs_weight: Decimal::ONE,
            ibs_weight: Decimal::ONE,
            is_weight: Decimal::ONE,
            phase_description: "2033+: Novo sistema integralmente implementado (CBS + IBS plenos; ICMS/ISS extintos).".to_string(),
        },
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum ComparisonStrategy {
    SameSellingPrice,
    SameTargetMargin,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ComparisonMetrics {
    pub year: u16,
    pub phase_description: String,
    pub current_result: CalculationResult,
    pub reform_result: CalculationResult,
    pub price_diff_brl: Decimal,
    pub price_diff_pct: Decimal,
    pub profit_diff_brl: Decimal,
    pub margin_diff_pp: Decimal,
    pub tax_diff_brl: Decimal,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct YearlyEvolutionPoint {
    pub year: u16,
    pub effective_cost: Decimal,
    pub selling_price_base: Decimal,
    pub final_price: Decimal,
    pub total_taxes: Decimal,
    pub estimated_profit: Decimal,
    pub profit_margin_percent: Decimal,
}

fn build_reform_tax_components_and_credits(
    current_cfg: &TaxProfileConfig,
    reform_cfg: &ReformParametersConfig,
    purchase_value: Decimal,
) -> Result<(Vec<TaxComponentInput>, Decimal, TransitionWeights), ValidationError> {
    validate_percent_0_to_100("cbs_rate", reform_cfg.cbs_rate_pct)?;
    validate_percent_0_to_100("ibs_state_rate", reform_cfg.ibs_state_rate_pct)?;
    validate_percent_0_to_100("ibs_municipal_rate", reform_cfg.ibs_municipal_rate_pct)?;
    validate_percent_0_to_100("selective_tax_rate", reform_cfg.selective_tax_rate_pct)?;

    let weights = get_transition_weights(reform_cfg.simulation_year, reform_cfg.zfm_ipi_exception);
    let current_plan = resolve_tax_plan(current_cfg, purchase_value)?;

    let reduction_factor = match reform_cfg.reduction_profile {
        ReformReductionProfile::StandardZeroReduction => Decimal::ONE,
        ReformReductionProfile::Reduction30Percent => Decimal::new(7, 1),
        ReformReductionProfile::Reduction60Percent => Decimal::new(4, 1),
        ReformReductionProfile::ZeroRateCestaBasica => Decimal::ZERO,
        ReformReductionProfile::CustomReduction => {
            validate_percent_0_to_100("custom_reduction", reform_cfg.custom_reduction_pct)?;
            Decimal::ONE - (reform_cfg.custom_reduction_pct / Decimal::from(100))
        }
    };

    let mut components = Vec::new();
    let mut total_credits = Decimal::ZERO;

    // Se Simples Nacional optar por permanecer 100% no DAS sem regime híbrido:
    if current_cfg.regime == TaxRegime::SimplesNacional && !reform_cfg.simples_hybrid_outside_das {
        components = current_plan.tax_components;
        total_credits = current_plan.purchase_recoverable_credit_amount;
    } else {
        // Ajustar componentes residuais do sistema atual durante a transição
        for mut comp in current_plan.tax_components {
            let name_upper = comp.name.to_uppercase();
            if name_upper.contains("PIS") || name_upper.contains("COFINS") {
                if let Some(r) = comp.rate_percent {
                    comp.rate_percent = Some(round_percent(r * weights.pis_cofins_weight));
                }
                if weights.pis_cofins_weight > Decimal::ZERO {
                    components.push(comp);
                }
            } else if name_upper.contains("ICMS-ST") {
                if let Some(r) = comp.rate_percent {
                    comp.rate_percent = Some(round_percent(r * weights.icms_iss_weight));
                }
                if weights.icms_iss_weight > Decimal::ZERO {
                    components.push(comp);
                }
            } else if name_upper.contains("ICMS") || name_upper.contains("ISS") || name_upper.contains("DIFAL") || name_upper.contains("FCP") {
                if let Some(r) = comp.rate_percent {
                    comp.rate_percent = Some(round_percent(r * weights.icms_iss_weight));
                }
                if weights.icms_iss_weight > Decimal::ZERO {
                    components.push(comp);
                }
            } else if name_upper.contains("IPI") {
                if let Some(r) = comp.rate_percent {
                    comp.rate_percent = Some(round_percent(r * weights.ipi_weight));
                }
                if weights.ipi_weight > Decimal::ZERO {
                    components.push(comp);
                }
            } else {
                // IRPJ / CSLL / DAS residual
                components.push(comp);
            }
        }

        // Crédito proporcional do sistema atual + crédito amplo de CBS/IBS
        let current_credit_scaled =
            current_plan.purchase_recoverable_credit_amount * weights.icms_iss_weight;
        total_credits += current_credit_scaled;

        let ibs_total_pct = reform_cfg.ibs_state_rate_pct + reform_cfg.ibs_municipal_rate_pct;
        let effective_cbs = reform_cfg.cbs_rate_pct * weights.cbs_weight * reduction_factor;
        let effective_ibs = ibs_total_pct * weights.ibs_weight * reduction_factor;
        let effective_is = reform_cfg.selective_tax_rate_pct * weights.is_weight;

        // Na LC 214/2025, CBS e IBS incidem POR FORA sobre o valor líquido da operação
        if effective_cbs > Decimal::ZERO {
            components.push(TaxComponentInput {
                name: "CBS (Reforma - por fora)".to_string(),
                rate_percent: Some(round_percent(effective_cbs)),
                fixed_amount: None,
                calculation_type: TaxCalculationType::OutsideAddedToPrice,
                scope: TaxIncidenceScope::OnOperation,
                active: true,
            });
        }
        if effective_ibs > Decimal::ZERO {
            components.push(TaxComponentInput {
                name: "IBS (Reforma - por fora)".to_string(),
                rate_percent: Some(round_percent(effective_ibs)),
                fixed_amount: None,
                calculation_type: TaxCalculationType::OutsideAddedToPrice,
                scope: TaxIncidenceScope::OnOperation,
                active: true,
            });
        }
        if effective_is > Decimal::ZERO {
            components.push(TaxComponentInput {
                name: "IS — Imposto Seletivo (por fora)".to_string(),
                rate_percent: Some(round_percent(effective_is)),
                fixed_amount: None,
                calculation_type: TaxCalculationType::OutsideAddedToPrice,
                scope: TaxIncidenceScope::OnOperation,
                active: true,
            });
        }

        if reform_cfg.enable_broad_credit_on_purchase && (weights.cbs_weight > Decimal::ZERO || weights.ibs_weight > Decimal::ZERO) {
            let full_dual_rate = reform_cfg.cbs_rate_pct + ibs_total_pct;
            let active_dual_rate = effective_cbs + effective_ibs;
            let scale = if full_dual_rate > Decimal::ZERO {
                active_dual_rate / full_dual_rate
            } else {
                Decimal::ZERO
            };
            let reform_credit = purchase_value
                * (reform_cfg.purchase_credit_rate_pct / Decimal::from(100))
                * scale;
            total_credits += reform_credit;
        }
    }

    Ok((components, round_currency(total_credits), weights))
}

/// Compara Sistema Atual x Reforma Tributária (Mesmo Preço ou Mesma Margem).
pub fn compare_current_vs_reform(
    purchase_value: Decimal,
    variable_expenses: &[VariableExpenseItem],
    fixed_allocation: &FixedCostAllocationMethod,
    current_cfg: &TaxProfileConfig,
    reform_cfg: &ReformParametersConfig,
    strategy: ComparisonStrategy,
    reference_selling_price: Decimal,
    target_margin_percent: Decimal,
) -> Result<ComparisonMetrics, ValidationError> {
    let current_plan = resolve_tax_plan(current_cfg, purchase_value)?;
    let (reform_taxes, reform_credits, weights) =
        build_reform_tax_components_and_credits(current_cfg, reform_cfg, purchase_value)?;

    let mode = match strategy {
        ComparisonStrategy::SameSellingPrice => CalculationMode::DiscoverMargin {
            selling_price: reference_selling_price,
        },
        ComparisonStrategy::SameTargetMargin => CalculationMode::DiscoverSellingPrice {
            target_margin_percent,
            margin_basis: TargetMarginBasis::OperationalNetMargin,
        },
    };

    let current_result = calculate_pricing(&PricingInput {
        mode: mode.clone(),
        acquisition: AcquisitionCostInput {
            purchase_value: Some(purchase_value),
            explicit_recoverable_tax_credits: Some(current_plan.purchase_recoverable_credit_amount),
            ..Default::default()
        },
        variable_expenses: variable_expenses.to_vec(),
        fixed_expenses_pool: vec![],
        fixed_allocation: fixed_allocation.clone(),
        taxes: current_plan.tax_components,
        currency_decimals: Some(2),
    })?;

    let reform_result = calculate_pricing(&PricingInput {
        mode,
        acquisition: AcquisitionCostInput {
            purchase_value: Some(purchase_value),
            explicit_recoverable_tax_credits: Some(reform_credits),
            ..Default::default()
        },
        variable_expenses: variable_expenses.to_vec(),
        fixed_expenses_pool: vec![],
        fixed_allocation: fixed_allocation.clone(),
        taxes: reform_taxes,
        currency_decimals: Some(2),
    })?;

    let price_diff_brl =
        reform_result.final_price_with_outside_taxes - current_result.final_price_with_outside_taxes;
    let price_diff_pct = if current_result.final_price_with_outside_taxes > Decimal::ZERO {
        (price_diff_brl / current_result.final_price_with_outside_taxes) * Decimal::from(100)
    } else {
        Decimal::ZERO
    };
    let profit_diff_brl = reform_result.estimated_net_profit - current_result.estimated_net_profit;
    let margin_diff_pp = reform_result.profit_margin_percent - current_result.profit_margin_percent;
    let tax_diff_brl = reform_result.total_taxes_on_sale - current_result.total_taxes_on_sale;

    Ok(ComparisonMetrics {
        year: reform_cfg.simulation_year,
        phase_description: weights.phase_description,
        current_result,
        reform_result,
        price_diff_brl: round_currency(price_diff_brl),
        price_diff_pct: round_percent(price_diff_pct),
        profit_diff_brl: round_currency(profit_diff_brl),
        margin_diff_pp: round_percent(margin_diff_pp),
        tax_diff_brl: round_currency(tax_diff_brl),
    })
}

/// Gera a evolução ano a ano (2026 a 2033) para gráficos comparativos.
pub fn simulate_transition_timeline(
    purchase_value: Decimal,
    variable_expenses: &[VariableExpenseItem],
    fixed_allocation: &FixedCostAllocationMethod,
    current_cfg: &TaxProfileConfig,
    reform_cfg: &ReformParametersConfig,
    strategy: ComparisonStrategy,
    reference_selling_price: Decimal,
    target_margin_percent: Decimal,
) -> Result<Vec<YearlyEvolutionPoint>, ValidationError> {
    let mut points = Vec::new();
    for year in 2026..=2033 {
        let mut yr_cfg = reform_cfg.clone();
        yr_cfg.simulation_year = year;
        let cmp = compare_current_vs_reform(
            purchase_value,
            variable_expenses,
            fixed_allocation,
            current_cfg,
            &yr_cfg,
            strategy,
            reference_selling_price,
            target_margin_percent,
        )?;
        points.push(YearlyEvolutionPoint {
            year,
            effective_cost: cmp.reform_result.effective_acquisition_cost,
            selling_price_base: cmp.reform_result.selling_price_base,
            final_price: cmp.reform_result.final_price_with_outside_taxes,
            total_taxes: cmp.reform_result.total_taxes_on_sale,
            estimated_profit: cmp.reform_result.estimated_net_profit,
            profit_margin_percent: cmp.reform_result.profit_margin_percent,
        });
    }
    Ok(points)
}

#[cfg(test)]
mod tests {
    use super::*;
    use rust_decimal_macros::dec;

    #[test]
    fn test_pesos_transicao_2026_a_2033() {
        let w2026 = get_transition_weights(2026, false);
        assert_eq!(w2026.pis_cofins_weight, dec!(1));
        assert_eq!(w2026.icms_iss_weight, dec!(1));

        let w2027 = get_transition_weights(2027, false);
        assert_eq!(w2027.pis_cofins_weight, dec!(0));
        assert_eq!(w2027.cbs_weight, dec!(1));
        assert_eq!(w2027.icms_iss_weight, dec!(1));
        assert_eq!(w2027.ibs_weight, dec!(0));

        let w2030 = get_transition_weights(2030, false);
        assert_eq!(w2030.icms_iss_weight, dec!(0.8));
        assert_eq!(w2030.ibs_weight, dec!(0.2));

        let w2033 = get_transition_weights(2033, false);
        assert_eq!(w2033.icms_iss_weight, dec!(0));
        assert_eq!(w2033.ibs_weight, dec!(1));
        assert_eq!(w2033.cbs_weight, dec!(1));
    }

    #[test]
    fn test_comparador_atual_vs_reforma_2033_mesma_margem() {
        let current_cfg = TaxProfileConfig {
            regime: TaxRegime::LucroReal,
            real_credit_pis_cofins_on_purchase: true,
            icms_purchase_credit_rate_pct: Some(dec!(18)),
            icms_rate_pct: Some(dec!(18)),
            ..Default::default()
        };
        let reform_cfg = ReformParametersConfig::default(); // 2033, CBS 8.80 + IBS 17.70 = 26.50%

        let cmp = compare_current_vs_reform(
            dec!(100),
            &[],
            &FixedCostAllocationMethod::None,
            &current_cfg,
            &reform_cfg,
            ComparisonStrategy::SameTargetMargin,
            dec!(200),
            dec!(20),
        )
        .unwrap();

        // Na Reforma 2033 com crédito pleno de 26.50%, o custo efetivo cai para 73.50
        assert_eq!(cmp.reform_result.effective_acquisition_cost, dec!(73.50));
        assert_eq!(cmp.reform_result.profit_margin_percent, dec!(20.0000));

        let timeline = simulate_transition_timeline(
            dec!(100),
            &[],
            &FixedCostAllocationMethod::None,
            &current_cfg,
            &reform_cfg,
            ComparisonStrategy::SameSellingPrice,
            dec!(200),
            dec!(20),
        )
        .unwrap();
        assert_eq!(timeline.len(), 8); // 2026..=2033
        assert_eq!(timeline.first().unwrap().year, 2026);
        assert_eq!(timeline.last().unwrap().year, 2033);
    }
}
