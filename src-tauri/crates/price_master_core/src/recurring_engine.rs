use rust_decimal::prelude::*;
use serde::{Deserialize, Serialize};

use crate::math_engine::{TaxCalculationType, TaxComponentInput};
use crate::validation::{
    round_currency, round_percent, round_scale, validate_non_negative, validate_percent_0_to_100,
    validate_positive, ValidationError,
};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum RecurringOperationType {
    /// Locação de equipamentos / bens móveis (Súmula Vinculante 31 STF: sem ISS/ICMS).
    EquipmentRental,
    /// Software / SaaS / Assinatura (com ISS quando aplicável).
    SoftwareSaas,
    /// Prestação de serviço recorrente / suporte / outsourcing.
    RecurringService,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub enum RecurringCalculationMode {
    DiscoverMonthlyPrice { target_margin_percent: Decimal },
    DiscoverMonthlyMargin { monthly_price: Decimal },
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RecurringPricingInput {
    pub operation_type: RecurringOperationType,
    pub mode: RecurringCalculationMode,
    /// Investimento inicial no equipamento / implantação (CAPEX).
    pub asset_investment_capex: Decimal,
    /// Valor residual estimado ao final do contrato.
    pub residual_value: Decimal,
    /// Prazo do contrato em meses.
    pub contract_months: u32,
    /// Custos mensais recorrentes (OPEX).
    pub monthly_maintenance_cost: Decimal,
    pub monthly_cloud_or_license_cost: Decimal,
    pub monthly_other_fixed_cost: Decimal,
    /// Despesas variáveis sobre a mensalidade (ex: comissão, gateway).
    pub variable_expense_pct: Decimal,
    pub variable_expense_fixed: Decimal,
    pub taxes: Vec<TaxComponentInput>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RecurringPricingResult {
    pub monthly_depreciation: Decimal,
    pub monthly_opex_total: Decimal,
    pub monthly_price_base: Decimal,
    pub monthly_taxes_total: Decimal,
    pub monthly_variable_expenses: Decimal,
    pub monthly_net_profit: Decimal,
    pub monthly_margin_percent: Decimal,
    /// Fluxo de caixa líquido mensal = Lucro líquido + Depreciação (retorno efetivo de caixa do ativo).
    pub monthly_net_cashflow: Decimal,
    pub equipment_payback_months: Option<Decimal>,
    pub contract_total_revenue: Decimal,
    pub contract_total_profit: Decimal,
    pub contract_roi_percent: Decimal,
    pub tax_guidance_note: String,
}

pub fn calculate_recurring_pricing(
    input: &RecurringPricingInput,
) -> Result<RecurringPricingResult, ValidationError> {
    let hundred = Decimal::from(100);
    validate_non_negative("investimento_ativo_capex", input.asset_investment_capex)?;
    validate_non_negative("valor_residual", input.residual_value)?;
    if input.contract_months == 0 {
        return Err(ValidationError::MustBePositive {
            field: "prazo_contrato_meses".to_string(),
            value: "0".to_string(),
        });
    }
    validate_non_negative("manutencao_mensal", input.monthly_maintenance_cost)?;
    validate_non_negative("nuvem_ou_licenca_mensal", input.monthly_cloud_or_license_cost)?;
    validate_non_negative("outros_custos_mensais", input.monthly_other_fixed_cost)?;
    validate_percent_0_to_100("despesa_variavel_pct", input.variable_expense_pct)?;
    validate_non_negative("despesa_variavel_fixa", input.variable_expense_fixed)?;

    let months_dec = Decimal::from(input.contract_months);
    let depreciable_base = (input.asset_investment_capex - input.residual_value).max(Decimal::ZERO);
    let monthly_depreciation = depreciable_base / months_dec;

    let monthly_opex_total = input.monthly_maintenance_cost
        + input.monthly_cloud_or_license_cost
        + input.monthly_other_fixed_cost
        + input.variable_expense_fixed;

    let mut inside_tax_pct = Decimal::ZERO;
    let mut inside_tax_fixed = Decimal::ZERO;
    let mut profit_tax_pct = Decimal::ZERO;

    for t in input.taxes.iter().filter(|x| x.active) {
        let rate = t.rate_percent.unwrap_or(Decimal::ZERO);
        let fixed = t.fixed_amount.unwrap_or(Decimal::ZERO);
        validate_percent_0_to_100(&t.name, rate)?;
        validate_non_negative(&t.name, fixed)?;
        match t.calculation_type {
            TaxCalculationType::InsideGrossPrice => {
                inside_tax_pct += rate;
                inside_tax_fixed += fixed;
            }
            TaxCalculationType::OutsideAddedToPrice => {
                // Em recorrência de serviços/locação, eventual tributo por fora é tratado no faturamento
            }
            TaxCalculationType::OnProfit => {
                profit_tax_pct += rate;
            }
        }
    }

    let monthly_cost_base = monthly_depreciation + monthly_opex_total + inside_tax_fixed;

    let monthly_price_base = match &input.mode {
        RecurringCalculationMode::DiscoverMonthlyPrice {
            target_margin_percent,
        } => {
            validate_percent_0_to_100("margem_desejada_mensal", *target_margin_percent)?;
            let req_pre_profit_margin = if profit_tax_pct > Decimal::ZERO {
                if profit_tax_pct >= hundred {
                    return Err(ValidationError::InvalidPercentage {
                        field: "tributos_sobre_lucro".to_string(),
                        value: profit_tax_pct.to_string(),
                    });
                }
                *target_margin_percent / (Decimal::ONE - (profit_tax_pct / hundred))
            } else {
                *target_margin_percent
            };

            let total_pct = inside_tax_pct + input.variable_expense_pct + req_pre_profit_margin;
            let divisor = Decimal::ONE - (total_pct / hundred);
            if divisor <= Decimal::ZERO {
                return Err(ValidationError::InvalidMarkupDivisor {
                    divisor: round_scale(divisor, 6).to_string(),
                    total_percent: round_percent(total_pct).to_string(),
                });
            }
            monthly_cost_base / divisor
        }
        RecurringCalculationMode::DiscoverMonthlyMargin { monthly_price } => {
            validate_positive("mensalidade_informada", *monthly_price)?;
            *monthly_price
        }
    };

    let inside_taxes = monthly_price_base * (inside_tax_pct / hundred) + inside_tax_fixed;
    let monthly_variable_pct_amount = monthly_price_base * (input.variable_expense_pct / hundred);
    let monthly_variable_expenses = monthly_variable_pct_amount + input.variable_expense_fixed;

    let before_profit_tax =
        monthly_price_base - inside_taxes - monthly_variable_pct_amount - monthly_opex_total - monthly_depreciation;
    let profit_taxes = if before_profit_tax > Decimal::ZERO && profit_tax_pct > Decimal::ZERO {
        before_profit_tax * (profit_tax_pct / hundred)
    } else {
        Decimal::ZERO
    };
    let monthly_taxes_total = inside_taxes + profit_taxes;
    let monthly_net_profit = before_profit_tax - profit_taxes;

    let monthly_margin_percent = if monthly_price_base > Decimal::ZERO {
        (monthly_net_profit / monthly_price_base) * hundred
    } else {
        Decimal::ZERO
    };

    let monthly_net_cashflow = monthly_net_profit + monthly_depreciation;
    let equipment_payback_months =
        if input.asset_investment_capex > Decimal::ZERO && monthly_net_cashflow > Decimal::ZERO {
            Some(round_scale(input.asset_investment_capex / monthly_net_cashflow, 2))
        } else {
            None
        };

    let contract_total_revenue = monthly_price_base * months_dec;
    let contract_total_profit = monthly_net_profit * months_dec;
    let contract_roi_percent = if input.asset_investment_capex > Decimal::ZERO {
        (contract_total_profit / input.asset_investment_capex) * hundred
    } else {
        let total_opex_contract = monthly_opex_total * months_dec;
        if total_opex_contract > Decimal::ZERO {
            (contract_total_profit / total_opex_contract) * hundred
        } else {
            Decimal::ZERO
        }
    };

    let tax_guidance_note = match input.operation_type {
        RecurringOperationType::EquipmentRental => {
            "Locação de bens móveis sem mão de obra: pela Súmula Vinculante 31 do STF, não incide ISS nem ICMS (segregue o ISS no Simples Anexo III)."
                .to_string()
        }
        RecurringOperationType::SoftwareSaas => {
            "Software / SaaS: sujeito ao ISS municipal (2% a 5% conforme município) além de PIS/COFINS/IRPJ/CSLL ou DAS."
                .to_string()
        }
        RecurringOperationType::RecurringService => {
            "Serviço recorrente: verifique a alíquota de ISS do município e eventual retenção/Anexo III, IV ou V."
                .to_string()
        }
    };

    Ok(RecurringPricingResult {
        monthly_depreciation: round_currency(monthly_depreciation),
        monthly_opex_total: round_currency(monthly_opex_total),
        monthly_price_base: round_currency(monthly_price_base),
        monthly_taxes_total: round_currency(monthly_taxes_total),
        monthly_variable_expenses: round_currency(monthly_variable_expenses),
        monthly_net_profit: round_currency(monthly_net_profit),
        monthly_margin_percent: round_percent(monthly_margin_percent),
        monthly_net_cashflow: round_currency(monthly_net_cashflow),
        equipment_payback_months,
        contract_total_revenue: round_currency(contract_total_revenue),
        contract_total_profit: round_currency(contract_total_profit),
        contract_roi_percent: round_percent(contract_roi_percent),
        tax_guidance_note,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::math_engine::TaxIncidenceScope;
    use rust_decimal_macros::dec;

    #[test]
    fn test_locacao_equipamento_com_depreciacao_e_payback() {
        // Equipamento R$ 12.000, residual R$ 2.400, contrato 24 meses => depreciação = 9.600 / 24 = R$ 400/mês
        // OPEX mensal = R$ 100; Tributos = 10%; Margem desejada = 30% => Divisor = 0.60
        // Mensalidade = 500 / 0.60 = R$ 833.33; Lucro mensal = 250.00; Fluxo de caixa = 250 + 400 = 650/mês
        // Payback = 12.000 / 650 = 18.46 meses
        let res = calculate_recurring_pricing(&RecurringPricingInput {
            operation_type: RecurringOperationType::EquipmentRental,
            mode: RecurringCalculationMode::DiscoverMonthlyPrice {
                target_margin_percent: dec!(30),
            },
            asset_investment_capex: dec!(12000),
            residual_value: dec!(2400),
            contract_months: 24,
            monthly_maintenance_cost: dec!(100),
            monthly_cloud_or_license_cost: dec!(0),
            monthly_other_fixed_cost: dec!(0),
            variable_expense_pct: dec!(0),
            variable_expense_fixed: dec!(0),
            taxes: vec![TaxComponentInput {
                name: "Simples Anexo III (sem ISS)".into(),
                rate_percent: Some(dec!(10)),
                fixed_amount: None,
                calculation_type: TaxCalculationType::InsideGrossPrice,
                scope: TaxIncidenceScope::OnOperation,
                active: true,
            }],
        })
        .unwrap();

        assert_eq!(res.monthly_depreciation, dec!(400.00));
        assert_eq!(res.monthly_price_base, dec!(833.33));
        assert_eq!(res.monthly_net_profit, dec!(250.00));
        assert_eq!(res.monthly_net_cashflow, dec!(650.00));
        assert_eq!(res.equipment_payback_months, Some(dec!(18.46)));
    }

    #[test]
    fn test_saas_software_descobrir_margem() {
        // SaaS R$ 200/mês; Nuvem R$ 30/mês; Taxa gateway 5% (R$ 10); Tributos 15% (R$ 30)
        // Lucro = 200 - 30 - 10 - 30 = R$ 130 (65%)
        let res = calculate_recurring_pricing(&RecurringPricingInput {
            operation_type: RecurringOperationType::SoftwareSaas,
            mode: RecurringCalculationMode::DiscoverMonthlyMargin {
                monthly_price: dec!(200),
            },
            asset_investment_capex: dec!(0),
            residual_value: dec!(0),
            contract_months: 12,
            monthly_maintenance_cost: dec!(0),
            monthly_cloud_or_license_cost: dec!(30),
            monthly_other_fixed_cost: dec!(0),
            variable_expense_pct: dec!(5),
            variable_expense_fixed: dec!(0),
            taxes: vec![TaxComponentInput {
                name: "ISS + Federais".into(),
                rate_percent: Some(dec!(15)),
                fixed_amount: None,
                calculation_type: TaxCalculationType::InsideGrossPrice,
                scope: TaxIncidenceScope::OnOperation,
                active: true,
            }],
        })
        .unwrap();

        assert_eq!(res.monthly_net_profit, dec!(130.00));
        assert_eq!(res.monthly_margin_percent, dec!(65.0000));
        assert_eq!(res.contract_total_revenue, dec!(2400.00));
        assert_eq!(res.contract_total_profit, dec!(1560.00));
    }
}
