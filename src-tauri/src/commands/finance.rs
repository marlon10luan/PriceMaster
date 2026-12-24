use crate::db::DbState;
use crate::licensing::require_module_enabled;
use price_master_core::{
    calculate_breakeven, calculate_payback, calculate_roi, BreakevenInput, BreakevenResult,
    PaybackInput, PaybackResult, RoiInput, RoiResult,
};
use tauri::State;

#[tauri::command]
pub fn cmd_calculate_roi(state: State<DbState>, input: RoiInput) -> Result<RoiResult, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    require_module_enabled(&conn, "finance")?;
    calculate_roi(&input).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn cmd_calculate_payback(
    state: State<DbState>,
    input: PaybackInput,
) -> Result<PaybackResult, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    require_module_enabled(&conn, "finance")?;
    calculate_payback(&input).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn cmd_calculate_breakeven(
    state: State<DbState>,
    input: BreakevenInput,
) -> Result<BreakevenResult, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    require_module_enabled(&conn, "finance")?;
    calculate_breakeven(&input).map_err(|e| e.to_string())
}
