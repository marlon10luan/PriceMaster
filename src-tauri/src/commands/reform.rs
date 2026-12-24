use crate::db::DbState;
use crate::licensing::require_module_enabled;
use price_master_core::{
    compare_current_vs_reform, simulate_transition_timeline, ComparisonMetrics, ComparisonStrategy,
    Decimal, FixedCostAllocationMethod, ReformParametersConfig, TaxProfileConfig,
    VariableExpenseItem, YearlyEvolutionPoint,
};
use tauri::State;

#[tauri::command]
pub fn cmd_compare_current_vs_reform(
    state: State<DbState>,
    purchase_value: Decimal,
    variable_expenses: Vec<VariableExpenseItem>,
    fixed_allocation: FixedCostAllocationMethod,
    current_cfg: TaxProfileConfig,
    reform_cfg: ReformParametersConfig,
    strategy: ComparisonStrategy,
    reference_selling_price: Decimal,
    target_margin_percent: Decimal,
) -> Result<ComparisonMetrics, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    require_module_enabled(&conn, "reform")?;
    compare_current_vs_reform(
        purchase_value,
        &variable_expenses,
        &fixed_allocation,
        &current_cfg,
        &reform_cfg,
        strategy,
        reference_selling_price,
        target_margin_percent,
    )
    .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn cmd_simulate_transition_timeline(
    state: State<DbState>,
    purchase_value: Decimal,
    variable_expenses: Vec<VariableExpenseItem>,
    fixed_allocation: FixedCostAllocationMethod,
    current_cfg: TaxProfileConfig,
    reform_cfg: ReformParametersConfig,
    strategy: ComparisonStrategy,
    reference_selling_price: Decimal,
    target_margin_percent: Decimal,
) -> Result<Vec<YearlyEvolutionPoint>, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    require_module_enabled(&conn, "reform")?;
    simulate_transition_timeline(
        purchase_value,
        &variable_expenses,
        &fixed_allocation,
        &current_cfg,
        &reform_cfg,
        strategy,
        reference_selling_price,
        target_margin_percent,
    )
    .map_err(|e| e.to_string())
}
