pub mod auth;
pub mod commands;
pub mod db;
pub mod licensing;

use auth::AuthState;
use db::{init_database, DbState};
use std::sync::Mutex;
use tauri::Manager;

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
            app.manage(AuthState::default());
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            // Core
            commands::core::cmd_get_settings,
            commands::core::cmd_save_settings,
            commands::core::cmd_get_db_info,
            commands::core::cmd_export_backup,
            commands::core::cmd_restore_backup,
            // Licensing
            commands::licensing::cmd_get_license_status,
            commands::licensing::cmd_activate_license,
            commands::licensing::cmd_deactivate_license,
            // Auth & RBAC
            commands::auth::cmd_get_auth_status,
            commands::auth::cmd_login,
            commands::auth::cmd_logout,
            commands::auth::cmd_list_users,
            commands::auth::cmd_upsert_user,
            commands::auth::cmd_delete_user,
            // Pricing
            commands::pricing::cmd_calculate_pricing,
            commands::pricing::cmd_calculate_recurring,
            commands::pricing::cmd_list_products,
            commands::pricing::cmd_upsert_product,
            commands::pricing::cmd_delete_product,
            commands::pricing::cmd_save_calculation_history,
            commands::pricing::cmd_list_history,
            commands::pricing::cmd_delete_history,
            // Tax
            commands::tax::cmd_get_tax_profile,
            commands::tax::cmd_save_tax_profile,
            commands::tax::cmd_resolve_tax_plan,
            commands::tax::cmd_identify_fiscal_classification,
            commands::tax::cmd_list_fiscal_rules,
            commands::tax::cmd_upsert_fiscal_rule,
            commands::tax::cmd_get_fiscal_base_info,
            commands::tax::cmd_import_fiscal_rules_json,
            commands::tax::cmd_list_custom_tax_presets,
            commands::tax::cmd_upsert_custom_tax_preset,
            commands::tax::cmd_delete_custom_tax_preset,
            // Reform
            commands::reform::cmd_compare_current_vs_reform,
            commands::reform::cmd_simulate_transition_timeline,
            // Finance
            commands::finance::cmd_calculate_roi,
            commands::finance::cmd_calculate_payback,
            commands::finance::cmd_calculate_breakeven,
            // Inventory & Revenue
            commands::inventory::cmd_record_stock_movement,
            commands::inventory::cmd_delete_stock_movement,
            commands::inventory::cmd_list_stock_movements,
            commands::inventory::cmd_get_annual_revenue_summary,
            // Enterprise
            commands::enterprise::cmd_get_brand_theme,
            commands::enterprise::cmd_save_brand_theme,
            commands::enterprise::cmd_reset_brand_theme
        ])
        .run(tauri::generate_context!())
        .expect("Erro ao executar PriceMaster");
}
