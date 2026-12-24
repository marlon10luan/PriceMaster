use crate::db::{
    delete_history, delete_product, insert_history, list_history, list_products, upsert_product,
    CalculationHistoryRecord, DbState, ProductRecord,
};
use crate::licensing::require_module_enabled;
use chrono::Utc;
use price_master_core::{
    calculate_pricing, calculate_recurring_pricing, CalculationResult, PricingInput,
    RecurringPricingInput, RecurringPricingResult,
};
use tauri::State;

#[tauri::command]
pub fn cmd_calculate_pricing(
    state: State<DbState>,
    input: PricingInput,
) -> Result<CalculationResult, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    require_module_enabled(&conn, "pricing")?;
    calculate_pricing(&input).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn cmd_calculate_recurring(
    state: State<DbState>,
    input: RecurringPricingInput,
) -> Result<RecurringPricingResult, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    require_module_enabled(&conn, "pricing")?;
    calculate_recurring_pricing(&input).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn cmd_list_products(
    state: State<DbState>,
    search: Option<String>,
) -> Result<Vec<ProductRecord>, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    list_products(&conn, search.as_deref()).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn cmd_upsert_product(state: State<DbState>, product: ProductRecord) -> Result<i64, String> {
    if product.name.trim().is_empty() {
        return Err("O nome do produto é obrigatório.".to_string());
    }
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    require_module_enabled(&conn, "pricing")?;
    upsert_product(&conn, &product).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn cmd_delete_product(state: State<DbState>, id: i64) -> Result<(), String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    require_module_enabled(&conn, "pricing")?;
    delete_product(&conn, id).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn cmd_save_calculation_history(
    state: State<DbState>,
    mut record: CalculationHistoryRecord,
) -> Result<i64, String> {
    if record.created_at.trim().is_empty() {
        record.created_at = Utc::now().to_rfc3339();
    }
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    require_module_enabled(&conn, "pricing")?;
    insert_history(&conn, &record).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn cmd_list_history(
    state: State<DbState>,
    search: Option<String>,
) -> Result<Vec<CalculationHistoryRecord>, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    list_history(&conn, search.as_deref()).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn cmd_delete_history(state: State<DbState>, id: i64) -> Result<(), String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    require_module_enabled(&conn, "pricing")?;
    delete_history(&conn, id).map_err(|e| e.to_string())
}
