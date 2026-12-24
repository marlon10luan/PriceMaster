use crate::db::{
    export_full_backup, get_settings, restore_full_backup, save_settings, AppSettings, DbState,
    FullBackupPayload,
};
use price_master_core::TaxProfileConfig;
use tauri::State;

#[tauri::command]
pub fn cmd_get_settings(state: State<DbState>) -> Result<AppSettings, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    get_settings(&conn).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn cmd_save_settings(state: State<DbState>, settings: AppSettings) -> Result<(), String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    save_settings(&conn, &settings).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn cmd_get_db_info(state: State<DbState>) -> Result<String, String> {
    Ok(state.db_path.to_string_lossy().to_string())
}

#[tauri::command]
pub fn cmd_export_backup(state: State<DbState>) -> Result<String, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    let payload = export_full_backup(&conn).map_err(|e| e.to_string())?;
    serde_json::to_string_pretty(&payload).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn cmd_restore_backup(state: State<DbState>, backup_json: String) -> Result<String, String> {
    if backup_json.len() > 25 * 1024 * 1024 {
        return Err("Arquivo de backup excede o limite máximo de 25 MB.".to_string());
    }
    let payload: FullBackupPayload =
        serde_json::from_str(&backup_json).map_err(|e| format!("Arquivo de backup inválido: {}", e))?;
    if let Some(tp) = &payload.tax_profile_json {
        serde_json::from_str::<TaxProfileConfig>(tp)
            .map_err(|e| format!("Perfil tributário inválido no backup: {}", e))?;
    }
    let mut conn = state.conn.lock().map_err(|e| e.to_string())?;
    restore_full_backup(&mut conn, &payload).map_err(|e| e.to_string())?;
    Ok(format!(
        "Backup restaurado: {} produtos, {} cálculos e {} regras fiscais.",
        payload.products.len(),
        payload.history.len(),
        payload.fiscal_rules.len()
    ))
}
