use crate::db::{
    delete_custom_tax_preset, get_fiscal_base_metadata, get_tax_profile_json,
    list_custom_tax_presets, list_fiscal_rules, save_tax_profile_json,
    update_fiscal_base_metadata, upsert_custom_tax_preset, upsert_fiscal_rule,
    CustomTaxPresetRecord, DbState, FiscalBaseMetadata,
};
use crate::licensing::require_module_enabled;
use price_master_core::{
    identify_fiscal_classification_str, resolve_tax_plan_str, FiscalIdentificationResult,
    FiscalRuleEntry, OperationContext, ProductLookupQuery, ResolvedTaxPlan, TaxProfileConfig,
};
use tauri::State;

#[tauri::command]
pub fn cmd_get_tax_profile(state: State<DbState>) -> Result<TaxProfileConfig, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    match get_tax_profile_json(&conn).map_err(|e| e.to_string())? {
        Some(json) => serde_json::from_str(&json).map_err(|e| e.to_string()),
        None => Ok(TaxProfileConfig::default()),
    }
}

#[tauri::command]
pub fn cmd_save_tax_profile(
    state: State<DbState>,
    config: TaxProfileConfig,
) -> Result<(), String> {
    let json = serde_json::to_string(&config).map_err(|e| e.to_string())?;
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    require_module_enabled(&conn, "tax")?;
    save_tax_profile_json(&conn, &json).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn cmd_resolve_tax_plan(
    state: State<DbState>,
    config: TaxProfileConfig,
    eligible_purchase_value: String,
) -> Result<ResolvedTaxPlan, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    require_module_enabled(&conn, "tax")?;
    resolve_tax_plan_str(&config, &eligible_purchase_value).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn cmd_identify_fiscal_classification(
    state: State<DbState>,
    query: ProductLookupQuery,
    tax_profile: TaxProfileConfig,
    operation: OperationContext,
    eligible_purchase_value: String,
    user_confirmed_ncm: Option<String>,
) -> Result<FiscalIdentificationResult, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    require_module_enabled(&conn, "tax")?;
    let rules = list_fiscal_rules(&conn).map_err(|e| e.to_string())?;
    identify_fiscal_classification_str(
        &query,
        &rules,
        &tax_profile,
        &operation,
        &eligible_purchase_value,
        user_confirmed_ncm.as_deref(),
    )
    .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn cmd_list_fiscal_rules(state: State<DbState>) -> Result<Vec<FiscalRuleEntry>, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    list_fiscal_rules(&conn).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn cmd_upsert_fiscal_rule(
    state: State<DbState>,
    rule: FiscalRuleEntry,
) -> Result<i64, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    upsert_fiscal_rule(&conn, &rule).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn cmd_get_fiscal_base_info(state: State<DbState>) -> Result<FiscalBaseMetadata, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    get_fiscal_base_metadata(&conn).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn cmd_import_fiscal_rules_json(
    state: State<DbState>,
    json_payload: String,
    version_label: String,
) -> Result<usize, String> {
    let incoming: Vec<FiscalRuleEntry> =
        serde_json::from_str(&json_payload).map_err(|e| format!("JSON inválido: {}", e))?;
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    let mut count = 0usize;
    for mut r in incoming {
        r.id = None;
        upsert_fiscal_rule(&conn, &r).map_err(|e| e.to_string())?;
        count += 1;
    }
    update_fiscal_base_metadata(&conn, &version_label, "Importação manual de pacote fiscal")
        .map_err(|e| e.to_string())?;
    Ok(count)
}

#[tauri::command]
pub fn cmd_list_custom_tax_presets(
    state: State<DbState>,
) -> Result<Vec<CustomTaxPresetRecord>, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    require_module_enabled(&conn, "tax")?;
    list_custom_tax_presets(&conn).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn cmd_upsert_custom_tax_preset(
    state: State<DbState>,
    preset: CustomTaxPresetRecord,
) -> Result<i64, String> {
    if preset.name.trim().is_empty() {
        return Err("Informe um nome para o perfil tributário.".to_string());
    }
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    require_module_enabled(&conn, "tax")?;
    upsert_custom_tax_preset(&conn, &preset).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn cmd_delete_custom_tax_preset(state: State<DbState>, id: i64) -> Result<(), String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    require_module_enabled(&conn, "tax")?;
    delete_custom_tax_preset(&conn, id).map_err(|e| e.to_string())
}
