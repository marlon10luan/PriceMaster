use rust_decimal::prelude::*;
use serde::{Deserialize, Serialize};

use crate::math_engine::{TaxCalculationType, TaxComponentInput, TaxIncidenceScope};
use crate::validation::{
    round_currency, round_percent, validate_non_negative, validate_percent_0_to_100,
    ValidationError,
};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum TaxRegime {
    SimplesNacional,
    LucroPresumido,
    LucroReal,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum SimplesAnexo {
    AnexoI,   // Comércio
    AnexoII,  // Indústria
    AnexoIII, // Serviços (geral)
    AnexoIV,  // Serviços (construção/vigilância/limpeza/advocacia - CPP fora do DAS)
    AnexoV,   // Serviços (fator R < 28%)
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum PresumidoActivity {
    CommerceOrIndustry, // IRPJ base 8%, CSLL base 12%
    PassengerTransport, // IRPJ base 16%, CSLL base 12%
    ServicesGeneral,    // IRPJ base 32%, CSLL base 32%
    FuelResale,         // IRPJ base 1.6%, CSLL base 12%
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SimplesBracket {
    pub bracket: u8,
    pub max_rbt12: Decimal,
    pub nominal_rate_pct: Decimal,
    pub deduction_amount: Decimal,
    pub share_irpj_pct: Decimal,
    pub share_csll_pct: Decimal,
    pub share_cofins_pct: Decimal,
    pub share_pis_pct: Decimal,
    pub share_cpp_pct: Decimal,
    pub share_icms_pct: Decimal,
    pub share_ipi_pct: Decimal,
    pub share_iss_pct: Decimal,
}

/// Tabela oficial Anexo I (Comércio) — LC 123/2006 (redação LC 155/2016).
pub fn simples_anexo_i_table() -> Vec<SimplesBracket> {
    vec![
        SimplesBracket {
            bracket: 1,
            max_rbt12: Decimal::from(180_000),
            nominal_rate_pct: Decimal::new(400, 2),
            deduction_amount: Decimal::ZERO,
            share_irpj_pct: Decimal::new(550, 2),
            share_csll_pct: Decimal::new(350, 2),
            share_cofins_pct: Decimal::new(1274, 2),
            share_pis_pct: Decimal::new(276, 2),
            share_cpp_pct: Decimal::new(4150, 2),
            share_icms_pct: Decimal::new(3400, 2),
            share_ipi_pct: Decimal::ZERO,
            share_iss_pct: Decimal::ZERO,
        },
        SimplesBracket {
            bracket: 2,
            max_rbt12: Decimal::from(360_000),
            nominal_rate_pct: Decimal::new(730, 2),
            deduction_amount: Decimal::from(5_940),
            share_irpj_pct: Decimal::new(550, 2),
            share_csll_pct: Decimal::new(350, 2),
            share_cofins_pct: Decimal::new(1274, 2),
            share_pis_pct: Decimal::new(276, 2),
            share_cpp_pct: Decimal::new(4150, 2),
            share_icms_pct: Decimal::new(3400, 2),
            share_ipi_pct: Decimal::ZERO,
            share_iss_pct: Decimal::ZERO,
        },
        SimplesBracket {
            bracket: 3,
            max_rbt12: Decimal::from(720_000),
            nominal_rate_pct: Decimal::new(950, 2),
            deduction_amount: Decimal::from(13_860),
            share_irpj_pct: Decimal::new(550, 2),
            share_csll_pct: Decimal::new(350, 2),
            share_cofins_pct: Decimal::new(1274, 2),
            share_pis_pct: Decimal::new(276, 2),
            share_cpp_pct: Decimal::new(4200, 2),
            share_icms_pct: Decimal::new(3350, 2),
            share_ipi_pct: Decimal::ZERO,
            share_iss_pct: Decimal::ZERO,
        },
        SimplesBracket {
            bracket: 4,
            max_rbt12: Decimal::from(1_800_000),
            nominal_rate_pct: Decimal::new(1070, 2),
            deduction_amount: Decimal::from(22_500),
            share_irpj_pct: Decimal::new(550, 2),
            share_csll_pct: Decimal::new(350, 2),
            share_cofins_pct: Decimal::new(1274, 2),
            share_pis_pct: Decimal::new(276, 2),
            share_cpp_pct: Decimal::new(4200, 2),
            share_icms_pct: Decimal::new(3350, 2),
            share_ipi_pct: Decimal::ZERO,
            share_iss_pct: Decimal::ZERO,
        },
        SimplesBracket {
            bracket: 5,
            max_rbt12: Decimal::from(3_600_000),
            nominal_rate_pct: Decimal::new(1430, 2),
            deduction_amount: Decimal::from(87_300),
            share_irpj_pct: Decimal::new(550, 2),
            share_csll_pct: Decimal::new(350, 2),
            share_cofins_pct: Decimal::new(1274, 2),
            share_pis_pct: Decimal::new(276, 2),
            share_cpp_pct: Decimal::new(4200, 2),
            share_icms_pct: Decimal::new(3350, 2),
            share_ipi_pct: Decimal::ZERO,
            share_iss_pct: Decimal::ZERO,
        },
        SimplesBracket {
            bracket: 6,
            max_rbt12: Decimal::from(4_800_000),
            nominal_rate_pct: Decimal::new(1900, 2),
            deduction_amount: Decimal::from(378_000),
            share_irpj_pct: Decimal::new(1350, 2),
            share_csll_pct: Decimal::new(1000, 2),
            share_cofins_pct: Decimal::new(2827, 2),
            share_pis_pct: Decimal::new(613, 2),
            share_cpp_pct: Decimal::new(4210, 2),
            share_icms_pct: Decimal::ZERO,
            share_ipi_pct: Decimal::ZERO,
            share_iss_pct: Decimal::ZERO,
        },
    ]
}

/// Tabela oficial Anexo II (Indústria) — LC 123/2006 (redação LC 155/2016).
pub fn simples_anexo_ii_table() -> Vec<SimplesBracket> {
    vec![
        SimplesBracket {
            bracket: 1,
            max_rbt12: Decimal::from(180_000),
            nominal_rate_pct: Decimal::new(450, 2),
            deduction_amount: Decimal::ZERO,
            share_irpj_pct: Decimal::new(550, 2),
            share_csll_pct: Decimal::new(350, 2),
            share_cofins_pct: Decimal::new(1151, 2),
            share_pis_pct: Decimal::new(249, 2),
            share_cpp_pct: Decimal::new(3750, 2),
            share_icms_pct: Decimal::new(3200, 2),
            share_ipi_pct: Decimal::new(750, 2),
            share_iss_pct: Decimal::ZERO,
        },
        SimplesBracket {
            bracket: 2,
            max_rbt12: Decimal::from(360_000),
            nominal_rate_pct: Decimal::new(780, 2),
            deduction_amount: Decimal::from(5_940),
            share_irpj_pct: Decimal::new(550, 2),
            share_csll_pct: Decimal::new(350, 2),
            share_cofins_pct: Decimal::new(1151, 2),
            share_pis_pct: Decimal::new(249, 2),
            share_cpp_pct: Decimal::new(3750, 2),
            share_icms_pct: Decimal::new(3200, 2),
            share_ipi_pct: Decimal::new(750, 2),
            share_iss_pct: Decimal::ZERO,
        },
        SimplesBracket {
            bracket: 3,
            max_rbt12: Decimal::from(720_000),
            nominal_rate_pct: Decimal::new(1000, 2),
            deduction_amount: Decimal::from(13_860),
            share_irpj_pct: Decimal::new(550, 2),
            share_csll_pct: Decimal::new(350, 2),
            share_cofins_pct: Decimal::new(1151, 2),
            share_pis_pct: Decimal::new(249, 2),
            share_cpp_pct: Decimal::new(3750, 2),
            share_icms_pct: Decimal::new(3200, 2),
            share_ipi_pct: Decimal::new(750, 2),
            share_iss_pct: Decimal::ZERO,
        },
        SimplesBracket {
            bracket: 4,
            max_rbt12: Decimal::from(1_800_000),
            nominal_rate_pct: Decimal::new(1120, 2),
            deduction_amount: Decimal::from(22_500),
            share_irpj_pct: Decimal::new(550, 2),
            share_csll_pct: Decimal::new(350, 2),
            share_cofins_pct: Decimal::new(1151, 2),
            share_pis_pct: Decimal::new(249, 2),
            share_cpp_pct: Decimal::new(3750, 2),
            share_icms_pct: Decimal::new(3200, 2),
            share_ipi_pct: Decimal::new(750, 2),
            share_iss_pct: Decimal::ZERO,
        },
        SimplesBracket {
            bracket: 5,
            max_rbt12: Decimal::from(3_600_000),
            nominal_rate_pct: Decimal::new(1470, 2),
            deduction_amount: Decimal::from(85_500),
            share_irpj_pct: Decimal::new(550, 2),
            share_csll_pct: Decimal::new(350, 2),
            share_cofins_pct: Decimal::new(1151, 2),
            share_pis_pct: Decimal::new(249, 2),
            share_cpp_pct: Decimal::new(3750, 2),
            share_icms_pct: Decimal::new(3200, 2),
            share_ipi_pct: Decimal::new(750, 2),
            share_iss_pct: Decimal::ZERO,
        },
        SimplesBracket {
            bracket: 6,
            max_rbt12: Decimal::from(4_800_000),
            nominal_rate_pct: Decimal::new(3000, 2),
            deduction_amount: Decimal::from(720_000),
            share_irpj_pct: Decimal::new(850, 2),
            share_csll_pct: Decimal::new(750, 2),
            share_cofins_pct: Decimal::new(2096, 2),
            share_pis_pct: Decimal::new(454, 2),
            share_cpp_pct: Decimal::new(2350, 2),
            share_icms_pct: Decimal::ZERO,
            share_ipi_pct: Decimal::new(3500, 2),
            share_iss_pct: Decimal::ZERO,
        },
    ]
}

/// Tabela simplificada oficial dos Anexos III, IV e V (Serviços) — LC 123/2006.
pub fn simples_service_table(anexo: SimplesAnexo) -> Vec<SimplesBracket> {
    let make = |b: u8, max: i64, nom: i64, ded: i64, cofins: i64, pis: i64, iss: i64| SimplesBracket {
        bracket: b,
        max_rbt12: Decimal::from(max),
        nominal_rate_pct: Decimal::new(nom, 2),
        deduction_amount: Decimal::from(ded),
        share_irpj_pct: Decimal::ZERO,
        share_csll_pct: Decimal::ZERO,
        share_cofins_pct: Decimal::new(cofins, 2),
        share_pis_pct: Decimal::new(pis, 2),
        share_cpp_pct: Decimal::ZERO,
        share_icms_pct: Decimal::ZERO,
        share_ipi_pct: Decimal::ZERO,
        share_iss_pct: Decimal::new(iss, 2),
    };
    match anexo {
        SimplesAnexo::AnexoIII => vec![
            make(1, 180_000, 600, 0, 1282, 278, 3350),
            make(2, 360_000, 1120, 9_360, 1405, 305, 3200),
            make(3, 720_000, 1350, 17_640, 1364, 296, 3250),
            make(4, 1_800_000, 1600, 35_640, 1364, 296, 3250),
            make(5, 3_600_000, 2100, 125_640, 1282, 278, 3350),
            make(6, 4_800_000, 3300, 648_000, 1603, 347, 0),
        ],
        SimplesAnexo::AnexoIV => vec![
            make(1, 180_000, 450, 0, 1767, 383, 4450),
            make(2, 360_000, 900, 8_100, 2055, 445, 4000),
            make(3, 720_000, 1020, 12_420, 2055, 445, 4000),
            make(4, 1_800_000, 1400, 39_780, 2055, 445, 4000),
            make(5, 3_600_000, 2200, 183_780, 2055, 445, 4000),
            make(6, 4_800_000, 3300, 828_000, 2055, 445, 0),
        ],
        SimplesAnexo::AnexoV => vec![
            make(1, 180_000, 1550, 0, 1410, 305, 1400),
            make(2, 360_000, 1800, 4_500, 1410, 305, 1700),
            make(3, 720_000, 1950, 9_900, 1492, 323, 1900),
            make(4, 1_800_000, 2050, 17_100, 1574, 341, 2100),
            make(5, 3_600_000, 2300, 62_100, 1410, 305, 2350),
            make(6, 4_800_000, 3050, 540_000, 1644, 356, 0),
        ],
        _ => simples_anexo_i_table(),
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TaxProfileConfig {
    pub regime: TaxRegime,

    // Simples Nacional
    pub simples_anexo: SimplesAnexo,
    pub rbt12: Option<Decimal>,
    /// Se informado, sobrepõe o cálculo automático por RBT12.
    pub simples_manual_effective_rate_pct: Option<Decimal>,
    /// Produto sujeito a ICMS-ST (segrega parcela de ICMS do DAS).
    pub simples_icms_st_segregation: bool,
    /// Produto sujeito a PIS/COFINS monofásico (segrega PIS e COFINS do DAS).
    pub simples_monophasic_pis_cofins: bool,

    // Lucro Presumido
    pub presumido_activity: PresumidoActivity,
    pub presumido_include_irpj_additional_10pct: bool,

    // Lucro Real
    /// Se true, calcula crédito de PIS/COFINS (9,25%) sobre o valor de compra elegível.
    pub real_credit_pis_cofins_on_purchase: bool,
    pub real_include_irpj_additional_10pct: bool,

    // Tributos comuns / estaduais / municipais (sem inventar alíquotas: None = não informada)
    pub icms_rate_pct: Option<Decimal>,
    pub icms_reduction_pct: Option<Decimal>,
    /// Crédito de ICMS na compra (para Lucro Presumido/Real), em %.
    pub icms_purchase_credit_rate_pct: Option<Decimal>,
    pub icms_st_rate_pct: Option<Decimal>,
    pub difal_rate_pct: Option<Decimal>,
    pub fcp_rate_pct: Option<Decimal>,
    pub ipi_rate_pct: Option<Decimal>,
    pub iss_rate_pct: Option<Decimal>,
    /// Produto monofásico de PIS/COFINS fora do Simples (zera PIS/COFINS na venda).
    pub monophasic_pis_cofins_zero: bool,
}

impl Default for TaxProfileConfig {
    fn default() -> Self {
        Self {
            regime: TaxRegime::SimplesNacional,
            simples_anexo: SimplesAnexo::AnexoI,
            rbt12: Some(Decimal::from(180_000)),
            simples_manual_effective_rate_pct: None,
            simples_icms_st_segregation: false,
            simples_monophasic_pis_cofins: false,
            presumido_activity: PresumidoActivity::CommerceOrIndustry,
            presumido_include_irpj_additional_10pct: false,
            real_credit_pis_cofins_on_purchase: true,
            real_include_irpj_additional_10pct: false,
            icms_rate_pct: None,
            icms_reduction_pct: None,
            icms_purchase_credit_rate_pct: None,
            icms_st_rate_pct: None,
            difal_rate_pct: None,
            fcp_rate_pct: None,
            ipi_rate_pct: None,
            iss_rate_pct: None,
            monophasic_pis_cofins_zero: false,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SimplesCalculationDetails {
    pub bracket: u8,
    pub nominal_rate_pct: Decimal,
    pub deduction_amount: Decimal,
    pub gross_effective_rate_pct: Decimal,
    pub segregated_rate_pct: Decimal,
    pub final_das_rate_pct: Decimal,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ResolvedTaxPlan {
    pub regime: TaxRegime,
    pub tax_components: Vec<TaxComponentInput>,
    pub purchase_recoverable_credit_amount: Decimal,
    pub simples_details: Option<SimplesCalculationDetails>,
    pub legal_notes: Vec<String>,
}

fn find_simples_bracket(anexo: SimplesAnexo, rbt12: Decimal) -> SimplesBracket {
    let table = match anexo {
        SimplesAnexo::AnexoI => simples_anexo_i_table(),
        SimplesAnexo::AnexoII => simples_anexo_ii_table(),
        _ => simples_service_table(anexo),
    };
    for row in &table {
        if rbt12 <= row.max_rbt12 {
            return row.clone();
        }
    }
    table.last().unwrap().clone()
}

/// Resolve o plano tributário aceitando valor de compra em string decimal.
pub fn resolve_tax_plan_str(
    cfg: &TaxProfileConfig,
    eligible_purchase_value: &str,
) -> Result<ResolvedTaxPlan, ValidationError> {
    let trimmed = eligible_purchase_value.trim().replace(',', ".");
    let val = if trimmed.is_empty() {
        Decimal::ZERO
    } else {
        Decimal::from_str(&trimmed).map_err(|_| ValidationError::NegativeValue {
            field: "valor_compra_elegivel".to_string(),
            value: eligible_purchase_value.to_string(),
        })?
    };
    resolve_tax_plan(cfg, val)
}

/// Resolve o plano tributário real brasileiro a partir da configuração e valor elegível de compra.
pub fn resolve_tax_plan(
    cfg: &TaxProfileConfig,
    eligible_purchase_value: Decimal,
) -> Result<ResolvedTaxPlan, ValidationError> {
    validate_non_negative("valor_compra_elegivel", eligible_purchase_value)?;
    let hundred = Decimal::from(100);
    let mut components = Vec::new();
    let mut legal_notes = Vec::new();
    let mut purchase_credit = Decimal::ZERO;
    let mut simples_details = None;

    match cfg.regime {
        TaxRegime::SimplesNacional => {
            if let Some(manual) = cfg.simples_manual_effective_rate_pct {
                validate_percent_0_to_100("aliquota_efetiva_simples", manual)?;
                components.push(TaxComponentInput {
                    name: "DAS Simples Nacional (Manual)".to_string(),
                    rate_percent: Some(round_percent(manual)),
                    fixed_amount: None,
                    calculation_type: TaxCalculationType::InsideGrossPrice,
                    scope: TaxIncidenceScope::OnOperation,
                    active: true,
                });
                legal_notes.push(
                    "Alíquota efetiva informada manualmente pelo usuário (LC 123/2006)."
                        .to_string(),
                );
            } else {
                let rbt12 = cfg.rbt12.unwrap_or(Decimal::from(180_000));
                validate_non_negative("rbt12", rbt12)?;
                let b = find_simples_bracket(cfg.simples_anexo, rbt12);

                let gross_eff = if rbt12 <= Decimal::from(180_000) || rbt12 == Decimal::ZERO {
                    b.nominal_rate_pct
                } else {
                    let nom_dec = b.nominal_rate_pct / hundred;
                    ((rbt12 * nom_dec - b.deduction_amount) / rbt12) * hundred
                };

                let mut segregated_pct_of_das = Decimal::ZERO;
                if cfg.simples_icms_st_segregation && b.share_icms_pct > Decimal::ZERO {
                    segregated_pct_of_das += b.share_icms_pct;
                    legal_notes.push(format!(
                        "ICMS-ST segregado do DAS ({}% da alíquota efetiva, LC 123/2006 art. 18 §4º-A).",
                        b.share_icms_pct
                    ));
                }
                if cfg.simples_monophasic_pis_cofins {
                    let pis_cofins_share = b.share_pis_pct + b.share_cofins_pct;
                    segregated_pct_of_das += pis_cofins_share;
                    legal_notes.push(format!(
                        "PIS/COFINS monofásico segregado do DAS ({}% da alíquota efetiva, LC 123/2006 art. 18 §4º-A).",
                        pis_cofins_share
                    ));
                }

                let segregated_rate = gross_eff * (segregated_pct_of_das / hundred);
                let final_das = (gross_eff - segregated_rate).max(Decimal::ZERO);

                simples_details = Some(SimplesCalculationDetails {
                    bracket: b.bracket,
                    nominal_rate_pct: round_percent(b.nominal_rate_pct),
                    deduction_amount: round_currency(b.deduction_amount),
                    gross_effective_rate_pct: round_percent(gross_eff),
                    segregated_rate_pct: round_percent(segregated_rate),
                    final_das_rate_pct: round_percent(final_das),
                });

                components.push(TaxComponentInput {
                    name: format!("DAS Simples Nacional ({:?} - Faixa {})", cfg.simples_anexo, b.bracket),
                    rate_percent: Some(round_percent(final_das)),
                    fixed_amount: None,
                    calculation_type: TaxCalculationType::InsideGrossPrice,
                    scope: TaxIncidenceScope::OnOperation,
                    active: true,
                });
                legal_notes.push(format!(
                    "Fórmula oficial LC 123/2006: ((RBT12 × {}%) - R$ {}) / RBT12 = {}%.",
                    b.nominal_rate_pct,
                    b.deduction_amount,
                    round_percent(gross_eff)
                ));
            }
        }

        TaxRegime::LucroPresumido => {
            // PIS e COFINS cumulativos (Lei 9.718/1998)
            let (pis_rate, cofins_rate) = if cfg.monophasic_pis_cofins_zero {
                legal_notes.push("PIS/COFINS zerados por tributação monofásica na venda.".to_string());
                (Decimal::ZERO, Decimal::ZERO)
            } else {
                (Decimal::new(65, 2), Decimal::new(300, 2))
            };

            components.push(TaxComponentInput {
                name: "PIS (Lucro Presumido)".to_string(),
                rate_percent: Some(pis_rate),
                fixed_amount: None,
                calculation_type: TaxCalculationType::InsideGrossPrice,
                scope: TaxIncidenceScope::OnOperation,
                active: true,
            });
            components.push(TaxComponentInput {
                name: "COFINS (Lucro Presumido)".to_string(),
                rate_percent: Some(cofins_rate),
                fixed_amount: None,
                calculation_type: TaxCalculationType::InsideGrossPrice,
                scope: TaxIncidenceScope::OnOperation,
                active: true,
            });

            // IRPJ e CSLL presumidos (Lei 9.249/1995)
            let (irpj_base_pct, csll_base_pct) = match cfg.presumido_activity {
                PresumidoActivity::CommerceOrIndustry => (Decimal::from(8), Decimal::from(12)),
                PresumidoActivity::PassengerTransport => (Decimal::from(16), Decimal::from(12)),
                PresumidoActivity::ServicesGeneral => (Decimal::from(32), Decimal::from(32)),
                PresumidoActivity::FuelResale => (Decimal::new(16, 1), Decimal::from(12)),
            };
            let irpj_rate_on_rev =
                (irpj_base_pct / hundred) * Decimal::from(15)
                    + if cfg.presumido_include_irpj_additional_10pct {
                        (irpj_base_pct / hundred) * Decimal::from(10)
                    } else {
                        Decimal::ZERO
                    };
            let csll_rate_on_rev = (csll_base_pct / hundred) * Decimal::from(9);

            components.push(TaxComponentInput {
                name: "IRPJ (Presumido s/ Receita)".to_string(),
                rate_percent: Some(round_percent(irpj_rate_on_rev)),
                fixed_amount: None,
                calculation_type: TaxCalculationType::InsideGrossPrice,
                scope: TaxIncidenceScope::OnCompanyResult,
                active: true,
            });
            components.push(TaxComponentInput {
                name: "CSLL (Presumido s/ Receita)".to_string(),
                rate_percent: Some(round_percent(csll_rate_on_rev)),
                fixed_amount: None,
                calculation_type: TaxCalculationType::InsideGrossPrice,
                scope: TaxIncidenceScope::OnCompanyResult,
                active: true,
            });

            legal_notes.push(format!(
                "Lucro Presumido (Lei 9.249/95): Base IRPJ {}% / Base CSLL {}%.",
                irpj_base_pct, csll_base_pct
            ));
        }

        TaxRegime::LucroReal => {
            // PIS 1.65% e COFINS 7.60% não-cumulativos (Leis 10.637/02 e 10.833/03)
            let (pis_rate, cofins_rate) = if cfg.monophasic_pis_cofins_zero {
                legal_notes.push("PIS/COFINS zerados por tributação monofásica na venda.".to_string());
                (Decimal::ZERO, Decimal::ZERO)
            } else {
                (Decimal::new(165, 2), Decimal::new(760, 2))
            };

            components.push(TaxComponentInput {
                name: "PIS (Não-Cumulativo)".to_string(),
                rate_percent: Some(pis_rate),
                fixed_amount: None,
                calculation_type: TaxCalculationType::InsideGrossPrice,
                scope: TaxIncidenceScope::OnOperation,
                active: true,
            });
            components.push(TaxComponentInput {
                name: "COFINS (Não-Cumulativo)".to_string(),
                rate_percent: Some(cofins_rate),
                fixed_amount: None,
                calculation_type: TaxCalculationType::InsideGrossPrice,
                scope: TaxIncidenceScope::OnOperation,
                active: true,
            });

            if cfg.real_credit_pis_cofins_on_purchase && !cfg.monophasic_pis_cofins_zero {
                let credit_rate = Decimal::new(925, 2); // 1,65% + 7,60% = 9,25%
                purchase_credit += eligible_purchase_value * (credit_rate / hundred);
                legal_notes.push(
                    "Crédito de PIS/COFINS (9,25%) apurado sobre aquisição elegível."
                        .to_string(),
                );
            }

            // IRPJ 15% (+ 10% adicional opcional) e CSLL 9% sobre o lucro real (OnProfit)
            let irpj_profit_pct = if cfg.real_include_irpj_additional_10pct {
                Decimal::from(25)
            } else {
                Decimal::from(15)
            };
            components.push(TaxComponentInput {
                name: "IRPJ (Lucro Real s/ Resultado)".to_string(),
                rate_percent: Some(irpj_profit_pct),
                fixed_amount: None,
                calculation_type: TaxCalculationType::OnProfit,
                scope: TaxIncidenceScope::OnCompanyResult,
                active: true,
            });
            components.push(TaxComponentInput {
                name: "CSLL (Lucro Real s/ Resultado)".to_string(),
                rate_percent: Some(Decimal::from(9)),
                fixed_amount: None,
                calculation_type: TaxCalculationType::OnProfit,
                scope: TaxIncidenceScope::OnCompanyResult,
                active: true,
            });
        }
    }

    // Crédito de ICMS na compra (para Presumido/Real quando informado explicitamente)
    if cfg.regime != TaxRegime::SimplesNacional {
        if let Some(icms_cred_pct) = cfg.icms_purchase_credit_rate_pct {
            validate_percent_0_to_100("credito_icms_compra", icms_cred_pct)?;
            if icms_cred_pct > Decimal::ZERO {
                purchase_credit += eligible_purchase_value * (icms_cred_pct / hundred);
                legal_notes.push(format!(
                    "Crédito de ICMS na aquisição ({}%) abatido do custo efetivo.",
                    icms_cred_pct
                ));
            }
        }
    }

    // Tributos estaduais / municipais / IPI (configurados por operação, sem inventar alíquota)
    if cfg.regime != TaxRegime::SimplesNacional {
        if let Some(icms) = cfg.icms_rate_pct {
            validate_percent_0_to_100("icms_venda", icms)?;
            let reduction = cfg.icms_reduction_pct.unwrap_or(Decimal::ZERO);
            validate_percent_0_to_100("reducao_base_icms", reduction)?;
            let effective_icms = icms * (Decimal::ONE - (reduction / hundred));
            components.push(TaxComponentInput {
                name: if reduction > Decimal::ZERO {
                    format!("ICMS (c/ redução {}%)", reduction)
                } else {
                    "ICMS".to_string()
                },
                rate_percent: Some(round_percent(effective_icms)),
                fixed_amount: None,
                calculation_type: TaxCalculationType::InsideGrossPrice,
                scope: TaxIncidenceScope::OnOperation,
                active: true,
            });
        }
    }

    if let Some(icms_st) = cfg.icms_st_rate_pct {
        validate_percent_0_to_100("icms_st_saida", icms_st)?;
        components.push(TaxComponentInput {
            name: "ICMS-ST (por fora)".to_string(),
            rate_percent: Some(round_percent(icms_st)),
            fixed_amount: None,
            calculation_type: TaxCalculationType::OutsideAddedToPrice,
            scope: TaxIncidenceScope::OnOperation,
            active: true,
        });
    }

    if let Some(difal) = cfg.difal_rate_pct {
        validate_percent_0_to_100("difal", difal)?;
        components.push(TaxComponentInput {
            name: "DIFAL".to_string(),
            rate_percent: Some(round_percent(difal)),
            fixed_amount: None,
            calculation_type: TaxCalculationType::InsideGrossPrice,
            scope: TaxIncidenceScope::OnOperation,
            active: true,
        });
    }

    if let Some(fcp) = cfg.fcp_rate_pct {
        validate_percent_0_to_100("fcp", fcp)?;
        components.push(TaxComponentInput {
            name: "FCP".to_string(),
            rate_percent: Some(round_percent(fcp)),
            fixed_amount: None,
            calculation_type: TaxCalculationType::InsideGrossPrice,
            scope: TaxIncidenceScope::OnOperation,
            active: true,
        });
    }

    if let Some(ipi) = cfg.ipi_rate_pct {
        validate_percent_0_to_100("ipi_saida", ipi)?;
        components.push(TaxComponentInput {
            name: "IPI (por fora)".to_string(),
            rate_percent: Some(round_percent(ipi)),
            fixed_amount: None,
            calculation_type: TaxCalculationType::OutsideAddedToPrice,
            scope: TaxIncidenceScope::OnOperation,
            active: true,
        });
    }

    if cfg.regime != TaxRegime::SimplesNacional {
        if let Some(iss) = cfg.iss_rate_pct {
            validate_percent_0_to_100("iss", iss)?;
            components.push(TaxComponentInput {
                name: "ISS".to_string(),
                rate_percent: Some(round_percent(iss)),
                fixed_amount: None,
                calculation_type: TaxCalculationType::InsideGrossPrice,
                scope: TaxIncidenceScope::OnOperation,
                active: true,
            });
        }
    }

    Ok(ResolvedTaxPlan {
        regime: cfg.regime,
        tax_components: components,
        purchase_recoverable_credit_amount: round_currency(purchase_credit),
        simples_details,
        legal_notes,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::math_engine::{
        calculate_pricing, AcquisitionCostInput, CalculationMode, FixedCostAllocationMethod,
        PricingInput, TargetMarginBasis,
    };
    use rust_decimal_macros::dec;

    #[test]
    fn test_simples_anexo_i_faixa_1_e_faixa_2() {
        // Faixa 1 (RBT12 = 150.000): nominal 4.00%, efetiva 4.00%
        let cfg1 = TaxProfileConfig {
            regime: TaxRegime::SimplesNacional,
            simples_anexo: SimplesAnexo::AnexoI,
            rbt12: Some(dec!(150000)),
            ..Default::default()
        };
        let plan1 = resolve_tax_plan(&cfg1, dec!(100)).unwrap();
        let d1 = plan1.simples_details.unwrap();
        assert_eq!(d1.bracket, 1);
        assert_eq!(d1.nominal_rate_pct, dec!(4.0000));
        assert_eq!(d1.final_das_rate_pct, dec!(4.0000));

        // Faixa 2 (RBT12 = 300.000): nominal 7.30%, dedução 5.940
        // Efetiva = (300.000 * 0.073 - 5.940) / 300.000 = (21.900 - 5.940) / 300.000 = 15.960 / 300.000 = 5.32%
        let cfg2 = TaxProfileConfig {
            regime: TaxRegime::SimplesNacional,
            simples_anexo: SimplesAnexo::AnexoI,
            rbt12: Some(dec!(300000)),
            ..Default::default()
        };
        let plan2 = resolve_tax_plan(&cfg2, dec!(100)).unwrap();
        let d2 = plan2.simples_details.unwrap();
        assert_eq!(d2.bracket, 2);
        assert_eq!(d2.nominal_rate_pct, dec!(7.3000));
        assert_eq!(d2.final_das_rate_pct, dec!(5.3200));
    }

    #[test]
    fn test_simples_segregacao_icms_st_e_monofasico() {
        // Faixa 1 Anexo I (4.00%): ICMS = 34% do DAS; PIS+COFINS = 2.76 + 12.74 = 15.50% do DAS
        // Segregado = 49.50% de 4.00% = 1.98% => DAS final = 2.02%
        let cfg = TaxProfileConfig {
            regime: TaxRegime::SimplesNacional,
            simples_anexo: SimplesAnexo::AnexoI,
            rbt12: Some(dec!(180000)),
            simples_icms_st_segregation: true,
            simples_monophasic_pis_cofins: true,
            ..Default::default()
        };
        let plan = resolve_tax_plan(&cfg, dec!(100)).unwrap();
        let d = plan.simples_details.unwrap();
        assert_eq!(d.segregated_rate_pct, dec!(1.9800));
        assert_eq!(d.final_das_rate_pct, dec!(2.0200));
    }

    #[test]
    fn test_lucro_presumido_comercio_integrado_a_calculadora() {
        // Comércio Presumido: PIS 0.65% + COFINS 3.00% + IRPJ 1.20% + CSLL 1.08% = 5.93%
        // Com ICMS 18% informado => Total por dentro = 23.93%
        let cfg = TaxProfileConfig {
            regime: TaxRegime::LucroPresumido,
            presumido_activity: PresumidoActivity::CommerceOrIndustry,
            icms_rate_pct: Some(dec!(18)),
            ..Default::default()
        };
        let plan = resolve_tax_plan(&cfg, dec!(100)).unwrap();
        let total_pct: Decimal = plan
            .tax_components
            .iter()
            .filter_map(|t| t.rate_percent)
            .sum();
        assert_eq!(total_pct, dec!(23.9300));

        // Integrando no motor de preço: Custo 76.07, Margem 20% => Soma % = 43.93% => Divisor = 0.5607
        let pricing = calculate_pricing(&PricingInput {
            mode: CalculationMode::DiscoverSellingPrice {
                target_margin_percent: dec!(20),
                margin_basis: TargetMarginBasis::OperationalNetMargin,
            },
            acquisition: AcquisitionCostInput {
                purchase_value: Some(dec!(56.07)),
                ..Default::default()
            },
            variable_expenses: vec![],
            fixed_expenses_pool: vec![],
            fixed_allocation: FixedCostAllocationMethod::None,
            taxes: plan.tax_components,
            currency_decimals: Some(2),
        })
        .unwrap();
        assert_eq!(pricing.selling_price_base, dec!(100.00));
        assert_eq!(pricing.profit_margin_percent, dec!(20.0000));
    }

    #[test]
    fn test_lucro_real_com_creditos_e_tributos_sobre_resultado() {
        // Compra = R$ 100,00; Crédito PIS/COFINS 9.25% + Crédito ICMS 18% = R$ 27,25 de crédito recuperável!
        // Custo efetivo = 100 - 27.25 = R$ 72,75
        let cfg = TaxProfileConfig {
            regime: TaxRegime::LucroReal,
            real_credit_pis_cofins_on_purchase: true,
            icms_purchase_credit_rate_pct: Some(dec!(18)),
            icms_rate_pct: Some(dec!(18)),
            ..Default::default()
        };
        let plan = resolve_tax_plan(&cfg, dec!(100)).unwrap();
        assert_eq!(plan.purchase_recoverable_credit_amount, dec!(27.25));

        let pricing = calculate_pricing(&PricingInput {
            mode: CalculationMode::DiscoverMargin {
                selling_price: dec!(200),
            },
            acquisition: AcquisitionCostInput {
                purchase_value: Some(dec!(100)),
                explicit_recoverable_tax_credits: Some(plan.purchase_recoverable_credit_amount),
                ..Default::default()
            },
            variable_expenses: vec![],
            fixed_expenses_pool: vec![],
            fixed_allocation: FixedCostAllocationMethod::None,
            taxes: plan.tax_components,
            currency_decimals: Some(2),
        })
        .unwrap();
        assert_eq!(pricing.effective_acquisition_cost, dec!(72.75));
        // Tributos por dentro: PIS 1.65% + COFINS 7.60% + ICMS 18% = 27.25% de 200 = 54.50
        assert_eq!(pricing.inside_taxes_total, dec!(54.50));
        // Resultado antes IR/CSLL = 200 - 54.50 - 72.75 = 72.75
        assert_eq!(pricing.operational_result_before_profit_tax, dec!(72.75));
        // IRPJ 15% + CSLL 9% = 24% de 72.75 = 17.46
        assert_eq!(pricing.profit_taxes_total, dec!(17.46));
        assert_eq!(pricing.estimated_net_profit, dec!(55.29));
    }
}
