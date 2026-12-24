use crate::db::{delete_stored_license_key, save_stored_license_key, DbState};
use crate::licensing::{
    current_license_status, get_machine_id, verify_license_token, LicenseState, LicenseStatus,
};
use tauri::State;

#[tauri::command]
pub fn cmd_get_license_status(state: State<DbState>) -> Result<LicenseStatus, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    Ok(current_license_status(&conn))
}

#[tauri::command]
pub fn cmd_activate_license(
    state: State<DbState>,
    license_key: String,
) -> Result<LicenseStatus, String> {
    let machine_id = get_machine_id();
    let status = verify_license_token(&license_key, &machine_id);
    if status.state != LicenseState::Valid {
        return Err(status.message);
    }
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    save_stored_license_key(&conn, license_key.trim()).map_err(|e| e.to_string())?;
    Ok(status)
}

#[tauri::command]
pub fn cmd_deactivate_license(state: State<DbState>) -> Result<LicenseStatus, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    delete_stored_license_key(&conn).map_err(|e| e.to_string())?;
    Ok(current_license_status(&conn))
}
