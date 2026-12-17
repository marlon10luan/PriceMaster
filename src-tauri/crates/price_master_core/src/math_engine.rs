use rust_decimal::prelude::*;
use serde::{Deserialize, Serialize};

use crate::validation::{
    round_percent, round_scale, validate_non_negative, validate_percent_0_to_100,
    validate_positive, ValidationError,
};

/// Um item personalizado de custo de aquisição ou abatimento.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CustomAcquisitionItem {
    pub name: String,
    pub amount: Decimal,
    /// Se true, o tributo/valor é recuperável (não entra no custo efetivo).
    pub is_recoverable: bool,
    /// Se true, funciona como abatimento/desconto do custo.
    pub is_deduction: bool,
    pub active: bool,
}

/// Dados de entrada para o Custo Efetivo de Aquisição (Seção 4.2).
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct AcquisitionCostInput {
    /// Permite informar diretamente o custo total quando já conhecido.
    pub override_total_cost: Option<Decimal>,
    pub purchase_value: Option<Decimal>,
    pub purchase_freight: Option<Decimal>,
    pub insurance: Option<Decimal>,
    pub acquisition_expenses: Option<Decimal>,
    pub ipi_on_purchase: Option<Decimal>,
    pub ipi_recoverable: bool,
    pub icms_st_on_purchase: Option<Decimal>,
    pub icms_st_recoverable: bool,
    pub other_non_recoverable_expenses: Option<Decimal>,
    pub discounts_obtained: Option<Decimal>,
    pub additional_costs: Option<Decimal>,
    /// Créditos tributários explícitos recuperáveis na aquisição (ex: crédito ICMS, PIS/COFINS).
    pub explicit_recoverable_tax_credits: Option<Decimal>,
    pub custom_items: Vec<CustomAcquisitionItem>,
}

/// Base de incidência para despesas variáveis percentuais (Seção 4.3).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum VariableBase {
    /// Percentual sobre o preço de venda bruto (receita bruta do produto).
    GrossSalePrice,
    /// Percentual sobre a receita líquida (preço bruto menos tributos incidentes na venda).
    NetSaleRevenue,
    /// Percentual sobre o custo efetivo de aquisição.
    AcquisitionCost,
}

/// Unidade de medida de uma despesa variável.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum ExpenseValueType {
    FixedCurrency,
    Percentage,
}

/// Despesa variável individual (Seção 4.3).
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct VariableExpenseItem {
    pub name: String,
    pub value_type: ExpenseValueType,
    pub value: Option<Decimal>,
    pub base: VariableBase,
    pub active: bool,
}

/// Critério de rateio de despesas fixas (Seção 4.4).
#[derive(Debug, Clone, Serialize, Deserialize)]
pub enum FixedCostAllocationMethod {
    /// Não ratear despesas fixas neste cálculo.
    None,
    /// Valor fixo em reais atribuído diretamente por unidade.
    FixedPerUnit(Decimal),
    /// Percentual sobre o preço de venda bruto.
    PercentOfSale(Decimal),
    /// Rateio pelo volume de vendas: pool_fixo / volume_vendas.
    BySalesVolume {
        total_fixed_pool: Decimal,
        sales_volume: Decimal,
    },
    /// Rateio pelo volume produzido: pool_fixo / volume_produzido.
    ByProductionVolume {
        total_fixed_pool: Decimal,
        production_volume: Decimal,
    },
    /// Outro critério definido pelo usuário: pool_fixo * (participacao_percentual / 100).
    CustomPercentageShare {
        total_fixed_pool: Decimal,
        share_percent: Decimal,
    },
}

impl Default for FixedCostAllocationMethod {
    fn default() -> Self {
        Self::None
    }
}

/// Despesa fixa individual para composição do pool fixo (Seção 4.4).
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FixedExpenseItem {
    pub name: String,
    pub monthly_amount: Option<Decimal>,
    pub active: bool,
}

/// Tipo de cálculo de um tributo (Seção 5.9).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum TaxCalculationType {
    /// Calculado por dentro sobre o preço de venda bruto (ex: ICMS, PIS/COFINS, ISS, Simples).
    InsideGrossPrice,
    /// Calculado por fora, somado ao preço base para formar o total cobrado (ex: IPI, ICMS-ST).
    OutsideAddedToPrice,
    /// Calculado sobre o resultado/lucro antes de IR/CSLL (ex: IRPJ/CSLL no Lucro Real).
    OnProfit,
}

/// Escopo do tributo para diferenciação contábil/gerencial (Seção 6.3).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum TaxIncidenceScope {
    OnOperation,
    OnCompanyResult,
}

/// Componente tributário aplicado ao cálculo.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TaxComponentInput {
    pub name: String,
    /// `None` significa não informado; `Some(0)` significa alíquota efetivamente zero.
    pub rate_percent: Option<Decimal>,
    pub fixed_amount: Option<Decimal>,
    pub calculation_type: TaxCalculationType,
    pub scope: TaxIncidenceScope,
    pub active: bool,
}

/// Como o usuário informa o Markup desejado na Modalidade C.
#[derive(Debug, Clone, Copy, Serialize, Deserialize)]
pub enum MarkupInput {
    /// Markup multiplicador (ex: 2.00 significa Preço = Custo * 2.00).
    Multiplier(Decimal),
    /// Markup percentual sobre o custo (ex: 100% significa Preço = Custo * 2.00).
    PercentageOverCost(Decimal),
}

/// Base da margem desejada na Modalidade A.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum TargetMarginBasis {
    /// Margem líquida operacional (após dedução de despesas fixas rateadas e IR/CSLL sobre lucro).
    OperationalNetMargin,
    /// Margem de contribuição (antes das despesas fixas).
    ContributionMargin,
}

impl Default for TargetMarginBasis {
    fn default() -> Self {
        Self::OperationalNetMargin
    }
}

/// Modalidade de cálculo (Seções 4.5 e 14).
#[derive(Debug, Clone, Serialize, Deserialize)]
pub enum CalculationMode {
    /// A: Descobrir o preço de venda a partir da margem desejada (%).
    DiscoverSellingPrice {
        target_margin_percent: Decimal,
        margin_basis: TargetMarginBasis,
    },
    /// B: Descobrir a margem, lucro e markup a partir de um preço de venda informado.
    DiscoverMargin { selling_price: Decimal },
    /// C: Descobrir o preço e indicadores a partir de um markup desejado.
    PriceByMarkup { markup: MarkupInput },
    /// D (Seção 14): Calculadora reversa a partir de um preço de venda já definido.
    ReverseCalculator { selling_price: Decimal },
}

/// Entrada completa do motor de formação de preços.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PricingInput {
    pub mode: CalculationMode,
    pub acquisition: AcquisitionCostInput,
    pub variable_expenses: Vec<VariableExpenseItem>,
    pub fixed_expenses_pool: Vec<FixedExpenseItem>,
    pub fixed_allocation: FixedCostAllocationMethod,
    pub taxes: Vec<TaxComponentInput>,
    /// Casas decimais para saída monetária (padrão 2).
    pub currency_decimals: Option<u32>,
}

/// Detalhamento de um item calculado para auditoria (Seção 21).
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LineItemBreakdown {
    pub name: String,
    pub amount: Decimal,
    pub percent_of_gross_price: Decimal,
    pub note: String,
}

/// Registro de componentes desconhecidos/não preenchidos (Regra fundamental da Seção 4).
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ConsideredComponentsSummary {
    pub used_override_cost: bool,
    pub active_variable_expenses_count: usize,
    pub fixed_cost_allocation_applied: bool,
    pub active_taxes_count: usize,
    pub taxes_with_uninformed_rate: Vec<String>,
    pub taxes_with_explicit_zero_rate: Vec<String>,
}

/// Resultado completo e auditável do motor matemático.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CalculationResult {
    // Custos
    pub effective_acquisition_cost: Decimal,
    pub recoverable_credits_total: Decimal,

    // Preços e Receitas
    /// Preço de venda base (receita bruta do produto, antes de tributos por fora como IPI/ST).
    pub selling_price_base: Decimal,
    /// Tributos adicionados por fora (IPI, ICMS-ST por fora).
    pub outside_taxes_total: Decimal,
    /// Preço final ao comprador (Base + Tributos por fora).
    pub final_price_with_outside_taxes: Decimal,

    // Tributos detalhados
    pub inside_taxes_total: Decimal,
    pub profit_taxes_total: Decimal,
    pub total_taxes_on_sale: Decimal,
    pub net_revenue: Decimal,

    // Despesas e Resultados
    pub gross_profit: Decimal,
    pub gross_profit_percent: Decimal,
    pub variable_expenses_total: Decimal,
    pub contribution_margin: Decimal,
    pub contribution_margin_percent: Decimal,
    pub allocated_fixed_cost: Decimal,
    pub operational_result_before_profit_tax: Decimal,
    pub estimated_net_profit: Decimal,

    // Indicadores principais
    /// Margem de lucro (%) = (Lucro líquido estimado / Preço de venda base) * 100.
    pub profit_margin_percent: Decimal,
    /// Markup multiplicador = Preço de venda base / Custo efetivo de aquisição.
    pub markup_multiplier: Decimal,
    /// Markup percentual sobre o custo = (Markup multiplicador - 1) * 100.
    pub markup_percent_over_cost: Decimal,
    /// Markup divisor utilizado/implícito (1 - soma_percentuais_sobre_venda/100).
    pub markup_divisor: Decimal,

    // Auditoria
    pub acquisition_breakdown: Vec<LineItemBreakdown>,
    pub variable_breakdown: Vec<LineItemBreakdown>,
    pub tax_breakdown: Vec<LineItemBreakdown>,
    pub summary: ConsideredComponentsSummary,
}

fn opt_zero(v: Option<Decimal>) -> Decimal {
    v.unwrap_or(Decimal::ZERO)
}

/// Calcula o custo efetivo de aquisição e o detalhamento auditável.
fn compute_acquisition_cost(
    acq: &AcquisitionCostInput,
) -> Result<(Decimal, Decimal, Vec<LineItemBreakdown>), ValidationError> {
    let mut breakdown = Vec::new();

    if let Some(override_cost) = acq.override_total_cost {
        validate_non_negative("custo_total_informado", override_cost)?;
        let credits = opt_zero(acq.explicit_recoverable_tax_credits);
        validate_non_negative("creditos_tributarios", credits)?;
        let effective = override_cost - credits;
        if effective < Decimal::ZERO {
            return Err(ValidationError::NegativeEffectiveCost {
                value: effective.to_string(),
            });
        }
        breakdown.push(LineItemBreakdown {
            name: "Custo total informado diretamente".to_string(),
            amount: override_cost,
            percent_of_gross_price: Decimal::ZERO,
            note: "Sobreposição manual".to_string(),
        });
        if credits > Decimal::ZERO {
            breakdown.push(LineItemBreakdown {
                name: "Créditos tributários recuperáveis".to_string(),
                amount: -credits,
                percent_of_gross_price: Decimal::ZERO,
                note: "Abatimento por crédito recuperável".to_string(),
            });
        }
        return Ok((effective, credits, breakdown));
    }

    let purchase_value = opt_zero(acq.purchase_value);
    let purchase_freight = opt_zero(acq.purchase_freight);
    let insurance = opt_zero(acq.insurance);
    let acquisition_expenses = opt_zero(acq.acquisition_expenses);
    let ipi = opt_zero(acq.ipi_on_purchase);
    let icms_st = opt_zero(acq.icms_st_on_purchase);
    let other_non_rec = opt_zero(acq.other_non_recoverable_expenses);
    let discounts = opt_zero(acq.discounts_obtained);
    let additional = opt_zero(acq.additional_costs);
    let explicit_credits = opt_zero(acq.explicit_recoverable_tax_credits);

    validate_non_negative("valor_de_compra", purchase_value)?;
    validate_non_negative("frete_de_compra", purchase_freight)?;
    validate_non_negative("seguro", insurance)?;
    validate_non_negative("despesas_de_aquisicao", acquisition_expenses)?;
    validate_non_negative("ipi_na_aquisicao", ipi)?;
    validate_non_negative("icms_st_na_aquisicao", icms_st)?;
    validate_non_negative("outras_despesas_nao_recuperaveis", other_non_rec)?;
    validate_non_negative("descontos_obtidos", discounts)?;
    validate_non_negative("custos_adicionais", additional)?;
    validate_non_negative("creditos_tributarios_recuperaveis", explicit_credits)?;

    let mut total = purchase_value
        + purchase_freight
        + insurance
        + acquisition_expenses
        + other_non_rec
        + additional
        - discounts
        - explicit_credits;

    let mut total_recoverable = explicit_credits;

    let push_if_nonzero = |list: &mut Vec<LineItemBreakdown>, name: &str, val: Decimal, note: &str| {
        if val != Decimal::ZERO {
            list.push(LineItemBreakdown {
                name: name.to_string(),
                amount: val,
                percent_of_gross_price: Decimal::ZERO,
                note: note.to_string(),
            });
        }
    };

    push_if_nonzero(&mut breakdown, "Valor de compra", purchase_value, "Custo base");
    push_if_nonzero(&mut breakdown, "Frete de compra", purchase_freight, "Custo acessório");
    push_if_nonzero(&mut breakdown, "Seguro", insurance, "Custo acessório");
    push_if_nonzero(
        &mut breakdown,
        "Despesas de aquisição",
        acquisition_expenses,
        "Custo acessório",
    );
    push_if_nonzero(
        &mut breakdown,
        "Outras despesas não recuperáveis",
        other_non_rec,
        "Não recuperável",
    );
    push_if_nonzero(&mut breakdown, "Custos adicionais", additional, "Custo adicional");

    if ipi > Decimal::ZERO {
        if acq.ipi_recoverable {
            total_recoverable += ipi;
            push_if_nonzero(&mut breakdown, "IPI na aquisição (recuperável)", Decimal::ZERO, "Não compõe custo");
        } else {
            total += ipi;
            push_if_nonzero(&mut breakdown, "IPI na aquisição (não recuperável)", ipi, "Compõe custo");
        }
    }

    if icms_st > Decimal::ZERO {
        if acq.icms_st_recoverable {
            total_recoverable += icms_st;
            push_if_nonzero(
                &mut breakdown,
                "ICMS-ST na aquisição (recuperável)",
                Decimal::ZERO,
                "Não compõe custo",
            );
        } else {
            total += icms_st;
            push_if_nonzero(
                &mut breakdown,
                "ICMS-ST na aquisição (não recuperável)",
                icms_st,
                "Compõe custo",
            );
        }
    }

    if discounts > Decimal::ZERO {
        push_if_nonzero(&mut breakdown, "Descontos obtidos", -discounts, "Abatimento");
    }
    if explicit_credits > Decimal::ZERO {
        push_if_nonzero(
            &mut breakdown,
            "Créditos tributários recuperáveis",
            -explicit_credits,
            "Crédito fiscal explícito",
        );
    }

    for item in acq.custom_items.iter().filter(|i| i.active) {
        validate_non_negative(&item.name, item.amount)?;
        if item.is_deduction {
            total -= item.amount;
            push_if_nonzero(&mut breakdown, &item.name, -item.amount, "Abatimento personalizado");
        } else if item.is_recoverable {
            total_recoverable += item.amount;
            push_if_nonzero(
                &mut breakdown,
                &format!("{} (recuperável)", item.name),
                Decimal::ZERO,
                "Não compõe custo",
            );
        } else {
            total += item.amount;
            push_if_nonzero(&mut breakdown, &item.name, item.amount, "Custo personalizado");
        }
    }

    if total < Decimal::ZERO {
        return Err(ValidationError::NegativeEffectiveCost {
            value: total.to_string(),
        });
    }

    Ok((total, total_recoverable, breakdown))
}

/// Calcula as despesas fixas por unidade (parte fixa em R$ e parte % sobre a venda).
fn compute_fixed_allocation(
    method: &FixedCostAllocationMethod,
    pool: &[FixedExpenseItem],
) -> Result<(Decimal, Decimal, bool), ValidationError> {
    let pool_sum: Decimal = pool
        .iter()
        .filter(|i| i.active)
        .try_fold(Decimal::ZERO, |acc, item| {
            let amt = opt_zero(item.monthly_amount);
            validate_non_negative(&item.name, amt)?;
            Ok(acc + amt)
        })?;

    match method {
        FixedCostAllocationMethod::None => Ok((Decimal::ZERO, Decimal::ZERO, false)),
        FixedCostAllocationMethod::FixedPerUnit(v) => {
            validate_non_negative("despesa_fixa_por_unidade", *v)?;
            Ok((*v, Decimal::ZERO, *v > Decimal::ZERO))
        }
        FixedCostAllocationMethod::PercentOfSale(pct) => {
            validate_percent_0_to_100("percentual_despesa_fixa", *pct)?;
            Ok((Decimal::ZERO, *pct, *pct > Decimal::ZERO))
        }
        FixedCostAllocationMethod::BySalesVolume {
            total_fixed_pool,
            sales_volume,
        } => {
            let effective_pool = if *total_fixed_pool > Decimal::ZERO {
                *total_fixed_pool
            } else {
                pool_sum
            };
            validate_non_negative("total_despesas_fixas", effective_pool)?;
            validate_positive("volume_de_vendas_para_rateio", *sales_volume)?;
            Ok((effective_pool / *sales_volume, Decimal::ZERO, true))
        }
        FixedCostAllocationMethod::ByProductionVolume {
            total_fixed_pool,
            production_volume,
        } => {
            let effective_pool = if *total_fixed_pool > Decimal::ZERO {
                *total_fixed_pool
            } else {
                pool_sum
            };
            validate_non_negative("total_despesas_fixas", effective_pool)?;
            validate_positive("volume_de_producao_para_rateio", *production_volume)?;
            Ok((effective_pool / *production_volume, Decimal::ZERO, true))
        }
        FixedCostAllocationMethod::CustomPercentageShare {
            total_fixed_pool,
            share_percent,
        } => {
            let effective_pool = if *total_fixed_pool > Decimal::ZERO {
                *total_fixed_pool
            } else {
                pool_sum
            };
            validate_non_negative("total_despesas_fixas", effective_pool)?;
            validate_percent_0_to_100("percentual_rateio_personalizado", *share_percent)?;
            Ok((
                effective_pool * (*share_percent / Decimal::from(100)),
                Decimal::ZERO,
                true,
            ))
        }
    }
}

/// Função principal do Motor Matemático de Formação de Preços (independente da UI).
pub fn calculate_pricing(input: &PricingInput) -> Result<CalculationResult, ValidationError> {
    let decimals = input.currency_decimals.unwrap_or(2);
    let hundred = Decimal::from(100);

    // 1. Custo efetivo de aquisição
    let (effective_acq_cost, recoverable_credits, mut acq_breakdown) =
        compute_acquisition_cost(&input.acquisition)?;

    // 2. Despesas fixas
    let (fixed_unit_amount, fixed_sale_percent, fixed_applied) =
        compute_fixed_allocation(&input.fixed_allocation, &input.fixed_expenses_pool)?;

    // 3. Tributos: validar e classificar
    let mut inside_tax_pct = Decimal::ZERO;
    let mut inside_tax_fixed = Decimal::ZERO;
    let mut outside_tax_pct = Decimal::ZERO;
    let mut outside_tax_fixed = Decimal::ZERO;
    let mut profit_tax_pct = Decimal::ZERO;

    let mut uninformed_taxes = Vec::new();
    let mut explicit_zero_taxes = Vec::new();
    let mut active_taxes_count = 0usize;

    for tax in input.taxes.iter().filter(|t| t.active) {
        active_taxes_count += 1;
        let fixed = opt_zero(tax.fixed_amount);
        validate_non_negative(&tax.name, fixed)?;

        match tax.rate_percent {
            None => {
                if fixed == Decimal::ZERO {
                    uninformed_taxes.push(tax.name.clone());
                }
            }
            Some(rate) => {
                validate_percent_0_to_100(&tax.name, rate)?;
                if rate == Decimal::ZERO && fixed == Decimal::ZERO {
                    explicit_zero_taxes.push(tax.name.clone());
                }
                match tax.calculation_type {
                    TaxCalculationType::InsideGrossPrice => inside_tax_pct += rate,
                    TaxCalculationType::OutsideAddedToPrice => outside_tax_pct += rate,
                    TaxCalculationType::OnProfit => profit_tax_pct += rate,
                }
            }
        }

        match tax.calculation_type {
            TaxCalculationType::InsideGrossPrice => inside_tax_fixed += fixed,
            TaxCalculationType::OutsideAddedToPrice => outside_tax_fixed += fixed,
            TaxCalculationType::OnProfit => {}
        }
    }

    // 4. Despesas variáveis: validar e separar por base
    let mut var_fixed_amount = Decimal::ZERO;
    let mut var_on_cost_amount = Decimal::ZERO;
    let mut var_gross_pct = Decimal::ZERO;
    let mut var_net_pct = Decimal::ZERO;
    let mut active_var_count = 0usize;

    for var in input.variable_expenses.iter().filter(|v| v.active) {
        active_var_count += 1;
        let val = opt_zero(var.value);
        validate_non_negative(&var.name, val)?;
        match var.value_type {
            ExpenseValueType::FixedCurrency => {
                var_fixed_amount += val;
            }
            ExpenseValueType::Percentage => {
                validate_percent_0_to_100(&var.name, val)?;
                match var.base {
                    VariableBase::GrossSalePrice => var_gross_pct += val,
                    VariableBase::NetSaleRevenue => var_net_pct += val,
                    VariableBase::AcquisitionCost => {
                        var_on_cost_amount += effective_acq_cost * (val / hundred);
                    }
                }
            }
        }
    }

    // Coeficiente equivalente de despesas sobre Receita Líquida em termos de P_base:
    // var_net = (var_net_pct/100) * (P_base * (1 - inside_tax_pct/100) - inside_tax_fixed)
    let one_minus_inside = Decimal::ONE - (inside_tax_pct / hundred);
    let var_net_effective_pct_on_gross = var_net_pct * one_minus_inside;
    let var_net_constant_offset = (var_net_pct / hundred) * inside_tax_fixed;

    // 5. Determinar selling_price_base de acordo com a modalidade
    let total_variable_pct_on_gross =
        inside_tax_pct + var_gross_pct + var_net_effective_pct_on_gross;

    let selling_price_base: Decimal = match &input.mode {
        CalculationMode::DiscoverSellingPrice {
            target_margin_percent,
            margin_basis,
        } => {
            validate_percent_0_to_100("margem_desejada", *target_margin_percent)?;

            // Se houver tributo sobre lucro (OnProfit) e a margem desejada for líquida operacional,
            // o resultado antes de IR/CSLL necessário é target_margin / (1 - profit_tax_pct/100).
            let required_pre_profit_tax_margin_pct = match margin_basis {
                TargetMarginBasis::ContributionMargin => *target_margin_percent,
                TargetMarginBasis::OperationalNetMargin => {
                    if profit_tax_pct >= hundred {
                        return Err(ValidationError::InvalidPercentage {
                            field: "tributos_sobre_lucro".to_string(),
                            value: profit_tax_pct.to_string(),
                        });
                    }
                    if profit_tax_pct > Decimal::ZERO {
                        *target_margin_percent / (Decimal::ONE - (profit_tax_pct / hundred))
                    } else {
                        *target_margin_percent
                    }
                }
            };

            let fixed_pct_included = match margin_basis {
                TargetMarginBasis::ContributionMargin => Decimal::ZERO,
                TargetMarginBasis::OperationalNetMargin => fixed_sale_percent,
            };
            let fixed_amt_included = match margin_basis {
                TargetMarginBasis::ContributionMargin => Decimal::ZERO,
                TargetMarginBasis::OperationalNetMargin => fixed_unit_amount,
            };

            let total_deduction_pct =
                total_variable_pct_on_gross + fixed_pct_included + required_pre_profit_tax_margin_pct;
            let divisor = Decimal::ONE - (total_deduction_pct / hundred);

            if divisor <= Decimal::ZERO {
                return Err(ValidationError::InvalidMarkupDivisor {
                    divisor: round_scale(divisor, 6).to_string(),
                    total_percent: round_percent(total_deduction_pct).to_string(),
                });
            }

            let numerator = effective_acq_cost
                + var_fixed_amount
                + var_on_cost_amount
                + inside_tax_fixed
                + fixed_amt_included
                - var_net_constant_offset;

            if numerator < Decimal::ZERO {
                Decimal::ZERO
            } else {
                numerator / divisor
            }
        }
        CalculationMode::DiscoverMargin { selling_price }
        | CalculationMode::ReverseCalculator { selling_price } => {
            validate_positive("preco_de_venda", *selling_price)?;
            *selling_price
        }
        CalculationMode::PriceByMarkup { markup } => {
            validate_positive("custo_para_markup", effective_acq_cost)?;
            let multiplier = match markup {
                MarkupInput::Multiplier(m) => {
                    validate_positive("markup_multiplicador", *m)?;
                    *m
                }
                MarkupInput::PercentageOverCost(pct) => {
                    validate_non_negative("markup_percentual", *pct)?;
                    Decimal::ONE + (*pct / hundred)
                }
            };
            effective_acq_cost * multiplier
        }
    };

    // 6. Calcular todos os valores financeiros a partir do selling_price_base exato
    let mut tax_breakdown = Vec::new();
    let mut inside_taxes_total = Decimal::ZERO;
    let mut outside_taxes_total = Decimal::ZERO;

    for tax in input.taxes.iter().filter(|t| t.active) {
        let rate = opt_zero(tax.rate_percent);
        let fixed = opt_zero(tax.fixed_amount);
        let amount = selling_price_base * (rate / hundred) + fixed;

        match tax.calculation_type {
            TaxCalculationType::InsideGrossPrice => {
                inside_taxes_total += amount;
                if amount != Decimal::ZERO || tax.rate_percent.is_some() {
                    tax_breakdown.push(LineItemBreakdown {
                        name: tax.name.clone(),
                        amount: round_scale(amount, decimals),
                        percent_of_gross_price: if selling_price_base > Decimal::ZERO {
                            round_percent((amount / selling_price_base) * hundred)
                        } else {
                            Decimal::ZERO
                        },
                        note: "Por dentro (sobre venda bruta)".to_string(),
                    });
                }
            }
            TaxCalculationType::OutsideAddedToPrice => {
                outside_taxes_total += amount;
                if amount != Decimal::ZERO || tax.rate_percent.is_some() {
                    tax_breakdown.push(LineItemBreakdown {
                        name: tax.name.clone(),
                        amount: round_scale(amount, decimals),
                        percent_of_gross_price: if selling_price_base > Decimal::ZERO {
                            round_percent((amount / selling_price_base) * hundred)
                        } else {
                            Decimal::ZERO
                        },
                        note: "Por fora (somado ao preço)".to_string(),
                    });
                }
            }
            TaxCalculationType::OnProfit => {
                // Calculado após apurar resultado operacional
            }
        }
    }

    let final_price_with_outside = selling_price_base + outside_taxes_total;
    let net_revenue = selling_price_base - inside_taxes_total;

    // Despesas variáveis detalhadas
    let mut variable_breakdown = Vec::new();
    let mut variable_expenses_total = Decimal::ZERO;

    for var in input.variable_expenses.iter().filter(|v| v.active) {
        let val = opt_zero(var.value);
        let amount = match var.value_type {
            ExpenseValueType::FixedCurrency => val,
            ExpenseValueType::Percentage => match var.base {
                VariableBase::GrossSalePrice => selling_price_base * (val / hundred),
                VariableBase::NetSaleRevenue => net_revenue * (val / hundred),
                VariableBase::AcquisitionCost => effective_acq_cost * (val / hundred),
            },
        };
        variable_expenses_total += amount;
        if amount != Decimal::ZERO {
            variable_breakdown.push(LineItemBreakdown {
                name: var.name.clone(),
                amount: round_scale(amount, decimals),
                percent_of_gross_price: if selling_price_base > Decimal::ZERO {
                    round_percent((amount / selling_price_base) * hundred)
                } else {
                    Decimal::ZERO
                },
                note: match var.value_type {
                    ExpenseValueType::FixedCurrency => "Valor fixo".to_string(),
                    ExpenseValueType::Percentage => format!("{}%", val),
                },
            });
        }
    }

    let gross_profit = net_revenue - effective_acq_cost;
    let gross_profit_percent = if selling_price_base > Decimal::ZERO {
        (gross_profit / selling_price_base) * hundred
    } else {
        Decimal::ZERO
    };

    let contribution_margin =
        selling_price_base - inside_taxes_total - effective_acq_cost - variable_expenses_total;
    let contribution_margin_percent = if selling_price_base > Decimal::ZERO {
        (contribution_margin / selling_price_base) * hundred
    } else {
        Decimal::ZERO
    };

    let allocated_fixed_cost =
        fixed_unit_amount + (selling_price_base * (fixed_sale_percent / hundred));
    let operational_before_profit_tax = contribution_margin - allocated_fixed_cost;

    let mut profit_taxes_total = Decimal::ZERO;
    if operational_before_profit_tax > Decimal::ZERO && profit_tax_pct > Decimal::ZERO {
        for tax in input
            .taxes
            .iter()
            .filter(|t| t.active && t.calculation_type == TaxCalculationType::OnProfit)
        {
            let rate = opt_zero(tax.rate_percent);
            let amount = operational_before_profit_tax * (rate / hundred);
            profit_taxes_total += amount;
            tax_breakdown.push(LineItemBreakdown {
                name: tax.name.clone(),
                amount: round_scale(amount, decimals),
                percent_of_gross_price: if selling_price_base > Decimal::ZERO {
                    round_percent((amount / selling_price_base) * hundred)
                } else {
                    Decimal::ZERO
                },
                note: "Sobre o resultado/lucro".to_string(),
            });
        }
    }

    let estimated_net_profit = operational_before_profit_tax - profit_taxes_total;
    let profit_margin_percent = if selling_price_base > Decimal::ZERO {
        (estimated_net_profit / selling_price_base) * hundred
    } else {
        Decimal::ZERO
    };

    let markup_multiplier = if effective_acq_cost > Decimal::ZERO {
        selling_price_base / effective_acq_cost
    } else {
        Decimal::ZERO
    };
    let markup_percent_over_cost = if effective_acq_cost > Decimal::ZERO {
        (markup_multiplier - Decimal::ONE) * hundred
    } else {
        Decimal::ZERO
    };

    let markup_divisor = if selling_price_base > Decimal::ZERO {
        Decimal::ONE
            - ((total_variable_pct_on_gross + fixed_sale_percent + profit_margin_percent) / hundred)
    } else {
        Decimal::ZERO
    };

    // Preencher % sobre venda bruta no breakdown de aquisição
    for item in &mut acq_breakdown {
        item.amount = round_scale(item.amount, decimals);
        item.percent_of_gross_price = if selling_price_base > Decimal::ZERO {
            round_percent((item.amount / selling_price_base) * hundred)
        } else {
            Decimal::ZERO
        };
    }

    Ok(CalculationResult {
        effective_acquisition_cost: round_scale(effective_acq_cost, decimals),
        recoverable_credits_total: round_scale(recoverable_credits, decimals),
        selling_price_base: round_scale(selling_price_base, decimals),
        outside_taxes_total: round_scale(outside_taxes_total, decimals),
        final_price_with_outside_taxes: round_scale(final_price_with_outside, decimals),
        inside_taxes_total: round_scale(inside_taxes_total, decimals),
        profit_taxes_total: round_scale(profit_taxes_total, decimals),
        total_taxes_on_sale: round_scale(
            inside_taxes_total + outside_taxes_total + profit_taxes_total,
            decimals,
        ),
        net_revenue: round_scale(net_revenue, decimals),
        gross_profit: round_scale(gross_profit, decimals),
        gross_profit_percent: round_percent(gross_profit_percent),
        variable_expenses_total: round_scale(variable_expenses_total, decimals),
        contribution_margin: round_scale(contribution_margin, decimals),
        contribution_margin_percent: round_percent(contribution_margin_percent),
        allocated_fixed_cost: round_scale(allocated_fixed_cost, decimals),
        operational_result_before_profit_tax: round_scale(
            operational_before_profit_tax,
            decimals,
        ),
        estimated_net_profit: round_scale(estimated_net_profit, decimals),
        profit_margin_percent: round_percent(profit_margin_percent),
        markup_multiplier: round_scale(markup_multiplier, 4),
        markup_percent_over_cost: round_percent(markup_percent_over_cost),
        markup_divisor: round_scale(markup_divisor, 6),
        acquisition_breakdown: acq_breakdown,
        variable_breakdown,
        tax_breakdown,
        summary: ConsideredComponentsSummary {
            used_override_cost: input.acquisition.override_total_cost.is_some(),
            active_variable_expenses_count: active_var_count,
            fixed_cost_allocation_applied: fixed_applied,
            active_taxes_count,
            taxes_with_uninformed_rate: uninformed_taxes,
            taxes_with_explicit_zero_rate: explicit_zero_taxes,
        },
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use rust_decimal_macros::dec;

    fn base_input(mode: CalculationMode, purchase_value: Decimal) -> PricingInput {
        PricingInput {
            mode,
            acquisition: AcquisitionCostInput {
                purchase_value: Some(purchase_value),
                ..Default::default()
            },
            variable_expenses: vec![],
            fixed_expenses_pool: vec![],
            fixed_allocation: FixedCostAllocationMethod::None,
            taxes: vec![],
            currency_decimals: Some(2),
        }
    }

    #[test]
    fn test_01_produto_sem_frete_descobrir_preco_margem_20() {
        // Custo = R$ 80,00; Margem desejada = 20%; Sem tributos e sem despesas.
        // Preço = 80 / (1 - 0.20) = 100.00; Lucro = 20.00; Markup = 1.25x (25%)
        let input = base_input(
            CalculationMode::DiscoverSellingPrice {
                target_margin_percent: dec!(20),
                margin_basis: TargetMarginBasis::OperationalNetMargin,
            },
            dec!(80),
        );
        let res = calculate_pricing(&input).unwrap();
        assert_eq!(res.effective_acquisition_cost, dec!(80.00));
        assert_eq!(res.selling_price_base, dec!(100.00));
        assert_eq!(res.estimated_net_profit, dec!(20.00));
        assert_eq!(res.profit_margin_percent, dec!(20.0000));
        assert_eq!(res.markup_multiplier, dec!(1.2500));
        assert_eq!(res.markup_percent_over_cost, dec!(25.0000));
    }

    #[test]
    fn test_02_produto_com_frete_e_desconto_e_tributos_aquisicao() {
        // Compra 100 + Frete 15 + Seguro 5 - Desconto 10 + IPI não recuperável 10 = 120.00
        // Crédito ICMS explícito recuperável = 12.00 => Custo efetivo = 108.00
        let mut input = base_input(
            CalculationMode::DiscoverMargin {
                selling_price: dec!(180),
            },
            dec!(100),
        );
        input.acquisition.purchase_freight = Some(dec!(15));
        input.acquisition.insurance = Some(dec!(5));
        input.acquisition.discounts_obtained = Some(dec!(10));
        input.acquisition.ipi_on_purchase = Some(dec!(10));
        input.acquisition.ipi_recoverable = false;
        input.acquisition.explicit_recoverable_tax_credits = Some(dec!(12));

        let res = calculate_pricing(&input).unwrap();
        assert_eq!(res.effective_acquisition_cost, dec!(108.00));
        assert_eq!(res.recoverable_credits_total, dec!(12.00));
        assert_eq!(res.estimated_net_profit, dec!(72.00));
        // Margem = 72 / 180 = 40%
        assert_eq!(res.profit_margin_percent, dec!(40.0000));
        // Markup = 180 / 108 = 1.6667
        assert_eq!(res.markup_multiplier, dec!(1.6667));
    }

    #[test]
    fn test_03_produto_com_comissao_e_taxa_cartao_descobrir_preco() {
        // Custo = 50.00; Comissão 10% sobre venda; Cartão 5% sobre venda; Margem desejada = 25%
        // Soma % = 10 + 5 + 25 = 40% => Divisor = 0.60
        // Preço = 50 / 0.60 = 83.3333... => 83.33
        let mut input = base_input(
            CalculationMode::DiscoverSellingPrice {
                target_margin_percent: dec!(25),
                margin_basis: TargetMarginBasis::OperationalNetMargin,
            },
            dec!(50),
        );
        input.variable_expenses = vec![
            VariableExpenseItem {
                name: "Comissão".into(),
                value_type: ExpenseValueType::Percentage,
                value: Some(dec!(10)),
                base: VariableBase::GrossSalePrice,
                active: true,
            },
            VariableExpenseItem {
                name: "Taxa Cartão".into(),
                value_type: ExpenseValueType::Percentage,
                value: Some(dec!(5)),
                base: VariableBase::GrossSalePrice,
                active: true,
            },
        ];

        let res = calculate_pricing(&input).unwrap();
        assert_eq!(res.selling_price_base, dec!(83.33));
        assert_eq!(res.markup_divisor, dec!(0.600000));
        assert_eq!(res.profit_margin_percent, dec!(25.0000));
    }

    #[test]
    fn test_04_produto_com_despesas_fixas_e_variaveis_separa_margem_contribuicao() {
        // Preço = 200.00; Custo = 80.00; Desp Variável fixa = R$ 20.00; Desp Fixa rateada = R$ 30.00
        // Margem de Contribuição = 200 - 80 - 20 = 100.00 (50%)
        // Resultado Operacional = 100 - 30 = 70.00 (35%)
        let mut input = base_input(
            CalculationMode::DiscoverMargin {
                selling_price: dec!(200),
            },
            dec!(80),
        );
        input.variable_expenses = vec![VariableExpenseItem {
            name: "Embalagem".into(),
            value_type: ExpenseValueType::FixedCurrency,
            value: Some(dec!(20)),
            base: VariableBase::GrossSalePrice,
            active: true,
        }];
        input.fixed_allocation = FixedCostAllocationMethod::BySalesVolume {
            total_fixed_pool: dec!(3000),
            sales_volume: dec!(100),
        };

        let res = calculate_pricing(&input).unwrap();
        assert_eq!(res.contribution_margin, dec!(100.00));
        assert_eq!(res.contribution_margin_percent, dec!(50.0000));
        assert_eq!(res.allocated_fixed_cost, dec!(30.00));
        assert_eq!(res.estimated_net_profit, dec!(70.00));
        assert_eq!(res.profit_margin_percent, dec!(35.0000));
    }

    #[test]
    fn test_05_produto_com_tributacao_por_dentro_e_por_fora() {
        // Custo = 100.00; ICMS 18% (por dentro); PIS/COFINS 3.65% (por dentro); IPI 10% (por fora)
        // Margem desejada = 20%
        // Soma por dentro = 18 + 3.65 + 20 = 41.65% => Divisor = 0.5835
        // Preço Base = 100 / 0.5835 = 171.3796... => 171.38
        // IPI por fora (10% de 171.3796) = 17.14
        // Preço Final ao Comprador = 188.52
        let mut input = base_input(
            CalculationMode::DiscoverSellingPrice {
                target_margin_percent: dec!(20),
                margin_basis: TargetMarginBasis::OperationalNetMargin,
            },
            dec!(100),
        );
        input.taxes = vec![
            TaxComponentInput {
                name: "ICMS".into(),
                rate_percent: Some(dec!(18)),
                fixed_amount: None,
                calculation_type: TaxCalculationType::InsideGrossPrice,
                scope: TaxIncidenceScope::OnOperation,
                active: true,
            },
            TaxComponentInput {
                name: "PIS/COFINS".into(),
                rate_percent: Some(dec!(3.65)),
                fixed_amount: None,
                calculation_type: TaxCalculationType::InsideGrossPrice,
                scope: TaxIncidenceScope::OnOperation,
                active: true,
            },
            TaxComponentInput {
                name: "IPI".into(),
                rate_percent: Some(dec!(10)),
                fixed_amount: None,
                calculation_type: TaxCalculationType::OutsideAddedToPrice,
                scope: TaxIncidenceScope::OnOperation,
                active: true,
            },
        ];

        let res = calculate_pricing(&input).unwrap();
        assert_eq!(res.selling_price_base, dec!(171.38));
        assert_eq!(res.outside_taxes_total, dec!(17.14));
        assert_eq!(res.final_price_with_outside_taxes, dec!(188.52));
        assert_eq!(res.profit_margin_percent, dec!(20.0000));
    }

    #[test]
    fn test_06_diferenciar_nao_informado_de_zero_explicito() {
        let mut input = base_input(
            CalculationMode::DiscoverMargin {
                selling_price: dec!(100),
            },
            dec!(60),
        );
        input.taxes = vec![
            TaxComponentInput {
                name: "ICMS".into(),
                rate_percent: None,
                fixed_amount: None,
                calculation_type: TaxCalculationType::InsideGrossPrice,
                scope: TaxIncidenceScope::OnOperation,
                active: true,
            },
            TaxComponentInput {
                name: "IPI".into(),
                rate_percent: Some(dec!(0)),
                fixed_amount: None,
                calculation_type: TaxCalculationType::OutsideAddedToPrice,
                scope: TaxIncidenceScope::OnOperation,
                active: true,
            },
        ];

        let res = calculate_pricing(&input).unwrap();
        assert_eq!(res.summary.taxes_with_uninformed_rate, vec!["ICMS"]);
        assert_eq!(res.summary.taxes_with_explicit_zero_rate, vec!["IPI"]);
    }

    #[test]
    fn test_07_calculo_por_markup_e_calculadora_reversa() {
        // Custo = 50.00; Markup multiplicador = 2.5 => Preço = 125.00
        let input_markup = base_input(
            CalculationMode::PriceByMarkup {
                markup: MarkupInput::Multiplier(dec!(2.5)),
            },
            dec!(50),
        );
        let res_markup = calculate_pricing(&input_markup).unwrap();
        assert_eq!(res_markup.selling_price_base, dec!(125.00));
        assert_eq!(res_markup.estimated_net_profit, dec!(75.00));
        assert_eq!(res_markup.profit_margin_percent, dec!(60.0000));

        // Calculadora reversa: Preço R$ 100,00; Custo R$ 45,00; Imposto 10%; Comissão 5%; Fixo R$ 10,00
        let mut input_rev = base_input(
            CalculationMode::ReverseCalculator {
                selling_price: dec!(100),
            },
            dec!(45),
        );
        input_rev.taxes = vec![TaxComponentInput {
            name: "Simples Nacional".into(),
            rate_percent: Some(dec!(10)),
            fixed_amount: None,
            calculation_type: TaxCalculationType::InsideGrossPrice,
            scope: TaxIncidenceScope::OnOperation,
            active: true,
        }];
        input_rev.variable_expenses = vec![VariableExpenseItem {
            name: "Comissão".into(),
            value_type: ExpenseValueType::Percentage,
            value: Some(dec!(5)),
            base: VariableBase::GrossSalePrice,
            active: true,
        }];
        input_rev.fixed_allocation = FixedCostAllocationMethod::FixedPerUnit(dec!(10));

        let res_rev = calculate_pricing(&input_rev).unwrap();
        // MC = 100 - 10 - 45 - 5 = 40.00; Lucro = 40 - 10 = 30.00 (30%)
        assert_eq!(res_rev.inside_taxes_total, dec!(10.00));
        assert_eq!(res_rev.variable_expenses_total, dec!(5.00));
        assert_eq!(res_rev.contribution_margin, dec!(40.00));
        assert_eq!(res_rev.estimated_net_profit, dec!(30.00));
        assert_eq!(res_rev.profit_margin_percent, dec!(30.0000));
    }

    #[test]
    fn test_08_erro_divisor_invalido_e_divisao_por_zero() {
        // Soma dos percentuais = 100% => deve rejeitar
        let mut input = base_input(
            CalculationMode::DiscoverSellingPrice {
                target_margin_percent: dec!(80),
                margin_basis: TargetMarginBasis::OperationalNetMargin,
            },
            dec!(50),
        );
        input.variable_expenses = vec![VariableExpenseItem {
            name: "Marketplace".into(),
            value_type: ExpenseValueType::Percentage,
            value: Some(dec!(20)),
            base: VariableBase::GrossSalePrice,
            active: true,
        }];
        let err = calculate_pricing(&input).unwrap_err();
        assert!(matches!(err, ValidationError::InvalidMarkupDivisor { .. }));

        // Rateio com volume zero => deve rejeitar
        let mut input_zero = base_input(
            CalculationMode::DiscoverMargin {
                selling_price: dec!(100),
            },
            dec!(50),
        );
        input_zero.fixed_allocation = FixedCostAllocationMethod::BySalesVolume {
            total_fixed_pool: dec!(1000),
            sales_volume: dec!(0),
        };
        let err_zero = calculate_pricing(&input_zero).unwrap_err();
        assert!(matches!(err_zero, ValidationError::MustBePositive { .. }));
    }
}
