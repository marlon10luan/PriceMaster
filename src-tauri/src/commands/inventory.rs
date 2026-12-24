use crate::db::inventory::{
    delete_stock_movement, get_annual_revenue_summary, list_stock_movements, record_stock_movement,
    AnnualRevenueSummary, CreateStockMovementInput, StockMovementRecord,
};
use crate::db::DbState;
use crate::licensing::require_module_enabled;
use tauri::State;

#[tauri::command]
pub fn cmd_record_stock_movement(
    state: State<DbState>,
    input: CreateStockMovementInput,
) -> Result<i64, String> {
    let mut conn = state.conn.lock().map_err(|e| e.to_string())?;
    require_module_enabled(&conn, "inventory")?;
    record_stock_movement(&mut conn, &input)
}

#[tauri::command]
pub fn cmd_delete_stock_movement(state: State<DbState>, id: i64) -> Result<(), String> {
    let mut conn = state.conn.lock().map_err(|e| e.to_string())?;
    require_module_enabled(&conn, "inventory")?;
    delete_stock_movement(&mut conn, id)
}

#[tauri::command]
pub fn cmd_list_stock_movements(
    state: State<DbState>,
    year: Option<i32>,
    month: Option<u32>,
    movement_type: Option<String>,
) -> Result<Vec<StockMovementRecord>, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    require_module_enabled(&conn, "inventory")?;
    list_stock_movements(&conn, year, month, movement_type.as_deref())
}

#[tauri::command]
pub fn cmd_get_annual_revenue_summary(
    state: State<DbState>,
    year: i32,
) -> Result<AnnualRevenueSummary, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    require_module_enabled(&conn, "inventory")?;
    get_annual_revenue_summary(&conn, year)
}
