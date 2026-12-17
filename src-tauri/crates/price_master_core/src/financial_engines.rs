use rust_decimal::prelude::*;
use serde::{Deserialize, Serialize};

use crate::validation::{
    round_currency, round_percent, round_scale, validate_non_negative, validate_positive,
    ValidationError,
};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum RoiMethodology {
    /// ROI do Lote sobre o Capital Total Investido (considera somente vendas já realizadas menos investimento total).
    TotalBatchCapital,
    /// ROI Unitário / sobre o Custo das Unidades Efetivamente Vendidas.
    SoldUnitsCostBasis,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RoiInput {
    pub unit_purchase_value: Decimal,
    pub unit_freight: Decimal,
    pub unit_insurance: Decimal,
    pub unit_purchase_expenses: Decimal,
    pub unit_non_recoverable_taxes: Decimal,
    pub unit_preparation: Decimal,
    pub unit_packaging: Decimal,
    pub storage_total_cost: Decimal,
    pub marketing_total_cost: Decimal,
    pub other_batch_expenses: Decimal,
    pub quantity_acquired: Decimal,
    pub quantity_sold: Decimal,
    pub unit_selling_price: Decimal,
    /// Despesas de comercialização sobre cada unidade vendida (ex: comissão + taxa cartão).
    pub unit_commercialization_expense: Decimal,
    pub methodology: RoiMethodology,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RoiResult {
    pub unit_total_cost: Decimal,
    pub total_investment: Decimal,
    pub realized_net_revenue: Decimal,
    pub realized_financial_result: Decimal,
    pub realized_roi_percent: Decimal,
    pub projected_full_batch_net_revenue: Decimal,
    pub projected_full_batch_profit: Decimal,
    pub projected_roi_percent: Decimal,
    pub profit_per_sold_unit: Decimal,
    pub quantity_in_stock: Decimal,
    pub immobilized_stock_value: Decimal,
    pub capital_recovered: Decimal,
    pub capital_still_invested: Decimal,
    pub methodology_note: String,
}

pub fn calculate_roi(input: &RoiInput) -> Result<RoiResult, ValidationError> {
    validate_non_negative("valor_aquisicao", input.unit_purchase_value)?;
    validate_non_negative("frete", input.unit_freight)?;
    validate_non_negative("seguro", input.unit_insurance)?;
    validate_non_negative("despesas_compra", input.unit_purchase_expenses)?;
    validate_non_negative("impostos_nao_recuperaveis", input.unit_non_recoverable_taxes)?;
    validate_non_negative("preparacao", input.unit_preparation)?;
    validate_non_negative("embalagem", input.unit_packaging)?;
    validate_non_negative("armazenamento", input.storage_total_cost)?;
    validate_non_negative("marketing", input.marketing_total_cost)?;
    validate_non_negative("outras_despesas", input.other_batch_expenses)?;
    validate_positive("quantidade_adquirida", input.quantity_acquired)?;
    validate_non_negative("quantidade_vendida", input.quantity_sold)?;
    validate_non_negative("preco_venda", input.unit_selling_price)?;
    validate_non_negative("despesas_comercializacao", input.unit_commercialization_expense)?;

    if input.quantity_sold > input.quantity_acquired {
        return Err(ValidationError::MissingRequiredInput {
            mode: "ROI por Lote".to_string(),
            detail: "A quantidade vendida não pode ser maior que a quantidade adquirida."
                .to_string(),
        });
    }

    let unit_direct_cost = input.unit_purchase_value
        + input.unit_freight
        + input.unit_insurance
        + input.unit_purchase_expenses
        + input.unit_non_recoverable_taxes
        + input.unit_preparation
        + input.unit_packaging;

    let batch_fixed_investments =
        input.storage_total_cost + input.marketing_total_cost + input.other_batch_expenses;
    let total_investment =
        (unit_direct_cost * input.quantity_acquired) + batch_fixed_investments;
    validate_positive("investimento_total", total_investment)?;

    let unit_total_cost = total_investment / input.quantity_acquired;
    let unit_net_contribution = input.unit_selling_price - input.unit_commercialization_expense;

    let realized_net_revenue = unit_net_contribution * input.quantity_sold;
    let projected_full_batch_net_revenue = unit_net_contribution * input.quantity_acquired;
    let projected_full_batch_profit = projected_full_batch_net_revenue - total_investment;
    let projected_roi_percent =
        (projected_full_batch_profit / total_investment) * Decimal::from(100);

    let (realized_financial_result, realized_roi_percent, methodology_note) =
        match input.methodology {
            RoiMethodology::TotalBatchCapital => {
                let res = realized_net_revenue - total_investment;
                let roi = (res / total_investment) * Decimal::from(100);
                (
                    res,
                    roi,
                    "ROI Realizado do Lote = (Receita Líquida Realizada − Investimento Total do Lote) / Investimento Total. Estoque não vendido não é contado como lucro.".to_string(),
                )
            }
            RoiMethodology::SoldUnitsCostBasis => {
                let allocated_cost = unit_total_cost * input.quantity_sold;
                let res = realized_net_revenue - allocated_cost;
                let roi = if allocated_cost > Decimal::ZERO {
                    (res / allocated_cost) * Decimal::from(100)
                } else {
                    Decimal::ZERO
                };
                (
                    res,
                    roi,
                    "ROI sobre Unidades Vendidas = (Receita Líquida Realizada − Custo Alocado das Unidades Vendidas) / Custo Alocado.".to_string(),
                )
            }
        };

    let profit_per_sold_unit = unit_net_contribution - unit_total_cost;
    let quantity_in_stock = input.quantity_acquired - input.quantity_sold;
    let immobilized_stock_value = quantity_in_stock * unit_total_cost;

    let capital_recovered = realized_net_revenue.max(Decimal::ZERO).min(total_investment);
    let capital_still_invested = (total_investment - capital_recovered).max(Decimal::ZERO);

    Ok(RoiResult {
        unit_total_cost: round_currency(unit_total_cost),
        total_investment: round_currency(total_investment),
        realized_net_revenue: round_currency(realized_net_revenue),
        realized_financial_result: round_currency(realized_financial_result),
        realized_roi_percent: round_percent(realized_roi_percent),
        projected_full_batch_net_revenue: round_currency(projected_full_batch_net_revenue),
        projected_full_batch_profit: round_currency(projected_full_batch_profit),
        projected_roi_percent: round_percent(projected_roi_percent),
        profit_per_sold_unit: round_currency(profit_per_sold_unit),
        quantity_in_stock: round_scale(quantity_in_stock, 2),
        immobilized_stock_value: round_currency(immobilized_stock_value),
        capital_recovered: round_currency(capital_recovered),
        capital_still_invested: round_currency(capital_still_invested),
        methodology_note,
    })
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PaybackInput {
    pub initial_investment: Decimal,
    /// Se `variable_monthly_flows` estiver vazio, usa fluxo constante `constant_monthly_net_cashflow` por `projection_months`.
    pub constant_monthly_net_cashflow: Option<Decimal>,
    pub projection_months: u32,
    pub variable_monthly_flows: Vec<Decimal>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PaybackMonthPoint {
    pub month: u32,
    pub monthly_flow: Decimal,
    pub cumulative_cashflow: Decimal,
    pub remaining_to_recover: Decimal,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PaybackResult {
    pub initial_investment: Decimal,
    pub recovered: bool,
    pub payback_months: Option<Decimal>,
    pub payback_days: Option<Decimal>,
    pub total_recovered_amount: Decimal,
    pub unrecovered_amount: Decimal,
    pub recovery_percent: Decimal,
    pub status_message: String,
    pub timeline: Vec<PaybackMonthPoint>,
}

pub fn calculate_payback(input: &PaybackInput) -> Result<PaybackResult, ValidationError> {
    validate_positive("investimento_inicial", input.initial_investment)?;

    let flows: Vec<Decimal> = if !input.variable_monthly_flows.is_empty() {
        input.variable_monthly_flows.clone()
    } else {
        let months = input.projection_months.max(1) as usize;
        let flow = input.constant_monthly_net_cashflow.unwrap_or(Decimal::ZERO);
        vec![flow; months]
    };

    let mut cumulative = -input.initial_investment;
    let mut timeline = Vec::with_capacity(flows.len());
    let mut payback_months: Option<Decimal> = None;

    for (idx, &flow) in flows.iter().enumerate() {
        let month_num = (idx + 1) as u32;
        let prev_cum = cumulative;
        cumulative += flow;

        if payback_months.is_none() && cumulative >= Decimal::ZERO && flow > Decimal::ZERO {
            // Interpolação exata dentro do mês de recuperação
            let fraction = (-prev_cum) / flow;
            payback_months = Some(Decimal::from(idx as u32) + fraction);
        }

        timeline.push(PaybackMonthPoint {
            month: month_num,
            monthly_flow: round_currency(flow),
            cumulative_cashflow: round_currency(cumulative),
            remaining_to_recover: round_currency((-cumulative).max(Decimal::ZERO)),
        });
    }

    let total_inflow: Decimal = flows.iter().copied().sum();
    let total_recovered_amount = total_inflow.max(Decimal::ZERO).min(input.initial_investment);
    let unrecovered_amount = (input.initial_investment - total_recovered_amount).max(Decimal::ZERO);
    let recovery_percent = (total_recovered_amount / input.initial_investment) * Decimal::from(100);

    let (recovered, payback_days, status_message) = match payback_months {
        Some(m) => {
            let days = m * Decimal::from(30);
            (
                true,
                Some(round_scale(days, 1)),
                format!(
                    "Investimento recuperado em {} meses (aprox. {} dias).",
                    round_scale(m, 2),
                    round_scale(days, 0)
                ),
            )
        }
        None => (
            false,
            None,
            format!(
                "Investimento NÃO recuperado dentro do período analisado ({} meses). Faltam R$ {}.",
                flows.len(),
                round_currency(unrecovered_amount)
            ),
        ),
    };

    Ok(PaybackResult {
        initial_investment: round_currency(input.initial_investment),
        recovered,
        payback_months: payback_months.map(|m| round_scale(m, 2)),
        payback_days,
        total_recovered_amount: round_currency(total_recovered_amount),
        unrecovered_amount: round_currency(unrecovered_amount),
        recovery_percent: round_percent(recovery_percent),
        status_message,
        timeline,
    })
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BreakevenInput {
    pub total_fixed_costs: Decimal,
    pub unit_selling_price: Decimal,
    pub unit_variable_cost_and_taxes: Decimal,
    pub planned_units: Option<Decimal>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BreakevenResult {
    pub unit_contribution_margin: Decimal,
    pub contribution_margin_ratio_pct: Decimal,
    pub breakeven_units: Decimal,
    pub breakeven_revenue: Decimal,
    pub planned_result: Option<Decimal>,
}

pub fn calculate_breakeven(input: &BreakevenInput) -> Result<BreakevenResult, ValidationError> {
    validate_non_negative("custos_fixos_totais", input.total_fixed_costs)?;
    validate_positive("preco_de_venda_unitario", input.unit_selling_price)?;
    validate_non_negative("custo_variavel_unitario", input.unit_variable_cost_and_taxes)?;

    let mc_unit = input.unit_selling_price - input.unit_variable_cost_and_taxes;
    if mc_unit <= Decimal::ZERO {
        return Err(ValidationError::DivisionByZero {
            context: "Ponto de Equilíbrio (margem de contribuição unitária <= 0)".to_string(),
        });
    }

    let be_units = input.total_fixed_costs / mc_unit;
    let be_revenue = be_units * input.unit_selling_price;
    let mc_ratio = (mc_unit / input.unit_selling_price) * Decimal::from(100);

    let planned_result = input
        .planned_units
        .map(|u| round_currency((u * mc_unit) - input.total_fixed_costs));

    Ok(BreakevenResult {
        unit_contribution_margin: round_currency(mc_unit),
        contribution_margin_ratio_pct: round_percent(mc_ratio),
        breakeven_units: round_scale(be_units, 2),
        breakeven_revenue: round_currency(be_revenue),
        planned_result,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use rust_decimal_macros::dec;

    #[test]
    fn test_roi_total_parcial_nao_vendido_e_negativo() {
        // Lote de 100 un a R$ 50,00 + R$ 1.000 marketing = R$ 6.000,00 investimento (custo unit. R$ 60,00)
        // Venda a R$ 100,00 com R$ 10,00 comercialização => R$ 90,00 líquido/un.
        // 1) Totalmente vendido (100 un): Rec Líq = 9.000; Lucro = 3.000; ROI = 50%
        let full = calculate_roi(&RoiInput {
            unit_purchase_value: dec!(50),
            unit_freight: dec!(0),
            unit_insurance: dec!(0),
            unit_purchase_expenses: dec!(0),
            unit_non_recoverable_taxes: dec!(0),
            unit_preparation: dec!(0),
            unit_packaging: dec!(0),
            storage_total_cost: dec!(0),
            marketing_total_cost: dec!(1000),
            other_batch_expenses: dec!(0),
            quantity_acquired: dec!(100),
            quantity_sold: dec!(100),
            unit_selling_price: dec!(100),
            unit_commercialization_expense: dec!(10),
            methodology: RoiMethodology::TotalBatchCapital,
        })
        .unwrap();
        assert_eq!(full.total_investment, dec!(6000.00));
        assert_eq!(full.realized_financial_result, dec!(3000.00));
        assert_eq!(full.realized_roi_percent, dec!(50.0000));
        assert_eq!(full.quantity_in_stock, dec!(0.00));

        // 2) Parcialmente vendido (50 un): Rec Líq = 4.500; Capital recuperado 4.500; Ainda investido 1.500; Estoque 50 un = 3.000
        let partial = calculate_roi(&RoiInput {
            unit_purchase_value: dec!(50),
            unit_freight: dec!(0),
            unit_insurance: dec!(0),
            unit_purchase_expenses: dec!(0),
            unit_non_recoverable_taxes: dec!(0),
            unit_preparation: dec!(0),
            unit_packaging: dec!(0),
            storage_total_cost: dec!(0),
            marketing_total_cost: dec!(1000),
            other_batch_expenses: dec!(0),
            quantity_acquired: dec!(100),
            quantity_sold: dec!(50),
            unit_selling_price: dec!(100),
            unit_commercialization_expense: dec!(10),
            methodology: RoiMethodology::TotalBatchCapital,
        })
        .unwrap();
        assert_eq!(partial.realized_financial_result, dec!(-1500.00));
        assert_eq!(partial.capital_recovered, dec!(4500.00));
        assert_eq!(partial.capital_still_invested, dec!(1500.00));
        assert_eq!(partial.immobilized_stock_value, dec!(3000.00));
        assert_eq!(partial.projected_roi_percent, dec!(50.0000));

        // 3) Ainda não vendido (0 un): ROI realizado = -100%
        let zero_sold = calculate_roi(&RoiInput {
            unit_purchase_value: dec!(50),
            unit_freight: dec!(0),
            unit_insurance: dec!(0),
            unit_purchase_expenses: dec!(0),
            unit_non_recoverable_taxes: dec!(0),
            unit_preparation: dec!(0),
            unit_packaging: dec!(0),
            storage_total_cost: dec!(0),
            marketing_total_cost: dec!(1000),
            other_batch_expenses: dec!(0),
            quantity_acquired: dec!(100),
            quantity_sold: dec!(0),
            unit_selling_price: dec!(100),
            unit_commercialization_expense: dec!(10),
            methodology: RoiMethodology::TotalBatchCapital,
        })
        .unwrap();
        assert_eq!(zero_sold.realized_roi_percent, dec!(-100.0000));
    }

    #[test]
    fn test_payback_constante_variavel_nao_recuperado_e_negativo() {
        // Constante: 10.000 / 2.500 = 4 meses (120 dias)
        let pb_const = calculate_payback(&PaybackInput {
            initial_investment: dec!(10000),
            constant_monthly_net_cashflow: Some(dec!(2500)),
            projection_months: 12,
            variable_monthly_flows: vec![],
        })
        .unwrap();
        assert!(pb_const.recovered);
        assert_eq!(pb_const.payback_months, Some(dec!(4.00)));
        assert_eq!(pb_const.payback_days, Some(dec!(120.0)));

        // Variável: -10.000 + 2.000 + 3.000 + 5.000 = 0 no mês 3
        let pb_var = calculate_payback(&PaybackInput {
            initial_investment: dec!(10000),
            constant_monthly_net_cashflow: None,
            projection_months: 0,
            variable_monthly_flows: vec![dec!(2000), dec!(3000), dec!(5000), dec!(4000)],
        })
        .unwrap();
        assert!(pb_var.recovered);
        assert_eq!(pb_var.payback_months, Some(dec!(3.00)));

        // Não recuperado e fluxo negativo
        let pb_neg = calculate_payback(&PaybackInput {
            initial_investment: dec!(10000),
            constant_monthly_net_cashflow: Some(dec!(-500)),
            projection_months: 6,
            variable_monthly_flows: vec![],
        })
        .unwrap();
        assert!(!pb_neg.recovered);
        assert_eq!(pb_neg.payback_months, None);
    }

    #[test]
    fn test_ponto_de_equilibrio() {
        // Fixos = 5.000; Preço = 100; Variáveis = 60 => MC = 40 => PE = 125 un (R$ 12.500)
        let be = calculate_breakeven(&BreakevenInput {
            total_fixed_costs: dec!(5000),
            unit_selling_price: dec!(100),
            unit_variable_cost_and_taxes: dec!(60),
            planned_units: Some(dec!(150)),
        })
        .unwrap();
        assert_eq!(be.unit_contribution_margin, dec!(40.00));
        assert_eq!(be.breakeven_units, dec!(125.00));
        assert_eq!(be.breakeven_revenue, dec!(12500.00));
        assert_eq!(be.planned_result, Some(dec!(1000.00)));
    }
}
