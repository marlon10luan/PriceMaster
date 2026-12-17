pub mod db;

use chrono::Utc;
use db::{
    delete_brand_theme, delete_history, delete_product, export_full_backup, get_brand_theme_json,
    get_fiscal_base_metadata, get_settings, get_tax_profile_json, init_database, insert_history,
    list_fiscal_rules, list_history, list_products, restore_full_backup, save_brand_theme_json,
    save_settings, save_tax_profile_json, update_fiscal_base_metadata, upsert_fiscal_rule,
    upsert_product, AppSettings, CalculationHistoryRecord, DbState, FiscalBaseMetadata,
    FullBackupPayload, ProductRecord,
};
use price_master_core::{
    calculate_breakeven, calculate_payback, calculate_pricing, calculate_recurring_pricing,
    calculate_roi, compare_current_vs_reform, identify_fiscal_classification_str,
    resolve_tax_plan_str, simulate_transition_timeline, BreakevenInput, BreakevenResult,
    CalculationResult, ComparisonMetrics, ComparisonStrategy, Decimal, FiscalIdentificationResult,
    FiscalRuleEntry, FixedCostAllocationMethod, OperationContext, PaybackInput, PaybackResult,
    PricingInput, ProductLookupQuery, RecurringPricingInput, RecurringPricingResult,
    ReformParametersConfig, ResolvedTaxPlan, RoiInput, RoiResult, TaxProfileConfig,
    VariableExpenseItem, YearlyEvolutionPoint,
};
use std::sync::Mutex;
use tauri::{Manager, State};

#[tauri::command]
fn cmd_calculate_pricing(input: PricingInput) -> Result<CalculationResult, String> {
    calculate_pricing(&input).map_err(|e| e.to_string())
}

#[tauri::command]
fn cmd_get_settings(state: State<DbState>) -> Result<AppSettings, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    get_settings(&conn).map_err(|e| e.to_string())
}

#[tauri::command]
fn cmd_save_settings(state: State<DbState>, settings: AppSettings) -> Result<(), String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    save_settings(&conn, &settings).map_err(|e| e.to_string())
}

#[tauri::command]
fn cmd_list_products(state: State<DbState>, search: Option<String>) -> Result<Vec<ProductRecord>, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    list_products(&conn, search.as_deref()).map_err(|e| e.to_string())
}

#[tauri::command]
fn cmd_upsert_product(state: State<DbState>, product: ProductRecord) -> Result<i64, String> {
    if product.name.trim().is_empty() {
        return Err("O nome do produto é obrigatório.".to_string());
    }
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    upsert_product(&conn, &product).map_err(|e| e.to_string())
}

#[tauri::command]
fn cmd_delete_product(state: State<DbState>, id: i64) -> Result<(), String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    delete_product(&conn, id).map_err(|e| e.to_string())
}

#[tauri::command]
fn cmd_save_calculation_history(
    state: State<DbState>,
    mut record: CalculationHistoryRecord,
) -> Result<i64, String> {
    if record.created_at.trim().is_empty() {
        record.created_at = Utc::now().to_rfc3339();
    }
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    insert_history(&conn, &record).map_err(|e| e.to_string())
}

#[tauri::command]
fn cmd_list_history(
    state: State<DbState>,
    search: Option<String>,
) -> Result<Vec<CalculationHistoryRecord>, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    list_history(&conn, search.as_deref()).map_err(|e| e.to_string())
}

#[tauri::command]
fn cmd_delete_history(state: State<DbState>, id: i64) -> Result<(), String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    delete_history(&conn, id).map_err(|e| e.to_string())
}

#[tauri::command]
fn cmd_get_db_info(state: State<DbState>) -> Result<String, String> {
    Ok(state.db_path.to_string_lossy().to_string())
}

#[tauri::command]
fn cmd_get_tax_profile(state: State<DbState>) -> Result<TaxProfileConfig, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    match get_tax_profile_json(&conn).map_err(|e| e.to_string())? {
        Some(json) => serde_json::from_str(&json).map_err(|e| e.to_string()),
        None => Ok(TaxProfileConfig::default()),
    }
}

#[tauri::command]
fn cmd_save_tax_profile(
    state: State<DbState>,
    config: TaxProfileConfig,
) -> Result<(), String> {
    let json = serde_json::to_string(&config).map_err(|e| e.to_string())?;
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    save_tax_profile_json(&conn, &json).map_err(|e| e.to_string())
}

#[tauri::command]
fn cmd_resolve_tax_plan(
    config: TaxProfileConfig,
    eligible_purchase_value: String,
) -> Result<ResolvedTaxPlan, String> {
    resolve_tax_plan_str(&config, &eligible_purchase_value).map_err(|e| e.to_string())
}

#[tauri::command]
fn cmd_identify_fiscal_classification(
    state: State<DbState>,
    query: ProductLookupQuery,
    tax_profile: TaxProfileConfig,
    operation: OperationContext,
    eligible_purchase_value: String,
    user_confirmed_ncm: Option<String>,
) -> Result<FiscalIdentificationResult, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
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
fn cmd_list_fiscal_rules(state: State<DbState>) -> Result<Vec<FiscalRuleEntry>, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    list_fiscal_rules(&conn).map_err(|e| e.to_string())
}

#[tauri::command]
fn cmd_upsert_fiscal_rule(state: State<DbState>, rule: FiscalRuleEntry) -> Result<i64, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    upsert_fiscal_rule(&conn, &rule).map_err(|e| e.to_string())
}

#[tauri::command]
fn cmd_get_fiscal_base_info(state: State<DbState>) -> Result<FiscalBaseMetadata, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    get_fiscal_base_metadata(&conn).map_err(|e| e.to_string())
}

#[tauri::command]
fn cmd_import_fiscal_rules_json(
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
fn cmd_compare_current_vs_reform(
    purchase_value: Decimal,
    variable_expenses: Vec<VariableExpenseItem>,
    fixed_allocation: FixedCostAllocationMethod,
    current_cfg: TaxProfileConfig,
    reform_cfg: ReformParametersConfig,
    strategy: ComparisonStrategy,
    reference_selling_price: Decimal,
    target_margin_percent: Decimal,
) -> Result<ComparisonMetrics, String> {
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
fn cmd_simulate_transition_timeline(
    purchase_value: Decimal,
    variable_expenses: Vec<VariableExpenseItem>,
    fixed_allocation: FixedCostAllocationMethod,
    current_cfg: TaxProfileConfig,
    reform_cfg: ReformParametersConfig,
    strategy: ComparisonStrategy,
    reference_selling_price: Decimal,
    target_margin_percent: Decimal,
) -> Result<Vec<YearlyEvolutionPoint>, String> {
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

#[tauri::command]
fn cmd_calculate_roi(input: RoiInput) -> Result<RoiResult, String> {
    calculate_roi(&input).map_err(|e| e.to_string())
}

#[tauri::command]
fn cmd_calculate_payback(input: PaybackInput) -> Result<PaybackResult, String> {
    calculate_payback(&input).map_err(|e| e.to_string())
}

#[tauri::command]
fn cmd_calculate_breakeven(input: BreakevenInput) -> Result<BreakevenResult, String> {
    calculate_breakeven(&input).map_err(|e| e.to_string())
}

#[tauri::command]
fn cmd_calculate_recurring(input: RecurringPricingInput) -> Result<RecurringPricingResult, String> {
    calculate_recurring_pricing(&input).map_err(|e| e.to_string())
}

#[tauri::command]
fn cmd_export_backup(state: State<DbState>) -> Result<String, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    let payload = export_full_backup(&conn).map_err(|e| e.to_string())?;
    serde_json::to_string_pretty(&payload).map_err(|e| e.to_string())
}

#[tauri::command]
fn cmd_restore_backup(state: State<DbState>, backup_json: String) -> Result<String, String> {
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

fn is_valid_hex_color(s: &str) -> bool {
    let trimmed = s.trim();
    if !trimmed.starts_with('#') {
        return false;
    }
    let hex = &trimmed[1..];
    (hex.len() == 3 || hex.len() == 6) && hex.chars().all(|c| c.is_ascii_hexdigit())
}

fn is_safe_font_family(s: &str) -> bool {
    !s.is_empty()
        && s.len() <= 120
        && s.chars()
            .all(|c| c.is_ascii_alphanumeric() || matches!(c, ' ' | ',' | '\'' | '"' | '-' | '_'))
}

fn is_safe_logo_data_url(s: &str) -> bool {
    if s.is_empty() {
        return true;
    }
    let allowed = [
        "data:image/png;base64,",
        "data:image/jpeg;base64,",
        "data:image/svg+xml;base64,",
    ];
    allowed.iter().any(|prefix| s.starts_with(prefix))
}

#[derive(serde::Deserialize)]
struct BrandThemePayload {
    brand_name: String,
    primary_color: String,
    accent_color: String,
    sidebar_bg: String,
    sidebar_active_bg: String,
    font_family: String,
    logo_data_url: String,
}

#[tauri::command]
fn cmd_get_brand_theme(state: State<DbState>) -> Result<Option<String>, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    get_brand_theme_json(&conn).map_err(|e| e.to_string())
}

#[tauri::command]
fn cmd_save_brand_theme(state: State<DbState>, brand_json: String) -> Result<(), String> {
    if brand_json.len() > 2 * 1024 * 1024 {
        return Err("Arquivo .pmbrand excede o limite de 2 MB.".to_string());
    }
    let parsed: BrandThemePayload =
        serde_json::from_str(&brand_json).map_err(|e| format!("JSON .pmbrand inválido: {}", e))?;
    if parsed.brand_name.trim().is_empty() || parsed.brand_name.len() > 80 {
        return Err("Nome da marca inválido no arquivo .pmbrand.".to_string());
    }
    for color in [
        &parsed.primary_color,
        &parsed.accent_color,
        &parsed.sidebar_bg,
        &parsed.sidebar_active_bg,
    ] {
        if !is_valid_hex_color(color) {
            return Err(format!("Cor hexadecimal inválida no .pmbrand: {}", color));
        }
    }
    if !is_safe_font_family(&parsed.font_family) {
        return Err("Fonte inválida ou com caracteres não permitidos no .pmbrand.".to_string());
    }
    if !is_safe_logo_data_url(&parsed.logo_data_url) {
        return Err(
            "Logotipo inválido: use apenas imagem PNG, JPEG ou SVG em Base64 local (URLs externas são bloqueadas por segurança)."
                .to_string(),
        );
    }

    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    save_brand_theme_json(&conn, &brand_json).map_err(|e| e.to_string())
}

#[tauri::command]
fn cmd_reset_brand_theme(state: State<DbState>) -> Result<(), String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    delete_brand_theme(&conn).map_err(|e| e.to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init())
        .setup(|app| {
            let app_data_dir = app
                .path()
                .app_data_dir()
                .expect("Não foi possível resolver app_data_dir");
            let db_path = app_data_dir.join("pricemaster.db");
            let conn = init_database(db_path.clone())
                .expect("Falha ao inicializar banco SQLite local");
            app.manage(DbState {
                conn: Mutex::new(conn),
                db_path,
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            cmd_calculate_pricing,
            cmd_get_settings,
            cmd_save_settings,
            cmd_list_products,
            cmd_upsert_product,
            cmd_delete_product,
            cmd_save_calculation_history,
            cmd_list_history,
            cmd_delete_history,
            cmd_get_db_info,
            cmd_get_tax_profile,
            cmd_save_tax_profile,
            cmd_resolve_tax_plan,
            cmd_identify_fiscal_classification,
            cmd_list_fiscal_rules,
            cmd_upsert_fiscal_rule,
            cmd_get_fiscal_base_info,
            cmd_import_fiscal_rules_json,
            cmd_compare_current_vs_reform,
            cmd_simulate_transition_timeline,
            cmd_calculate_roi,
            cmd_calculate_payback,
            cmd_calculate_breakeven,
            cmd_calculate_recurring,
            cmd_export_backup,
            cmd_restore_backup,
            cmd_get_brand_theme,
            cmd_save_brand_theme,
            cmd_reset_brand_theme
        ])
        .run(tauri::generate_context!())
        .expect("Erro ao executar PriceMaster");
}
