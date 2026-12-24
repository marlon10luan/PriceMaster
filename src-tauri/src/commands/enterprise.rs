use crate::db::{
    delete_brand_theme, get_brand_theme_json, save_brand_theme_json, DbState,
};
use crate::licensing::require_module_enabled;
use tauri::State;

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
pub fn cmd_get_brand_theme(state: State<DbState>) -> Result<Option<String>, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    get_brand_theme_json(&conn).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn cmd_save_brand_theme(state: State<DbState>, brand_json: String) -> Result<(), String> {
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
    require_module_enabled(&conn, "enterprise")?;
    save_brand_theme_json(&conn, &brand_json).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn cmd_reset_brand_theme(state: State<DbState>) -> Result<(), String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    require_module_enabled(&conn, "enterprise")?;
    delete_brand_theme(&conn).map_err(|e| e.to_string())
}
