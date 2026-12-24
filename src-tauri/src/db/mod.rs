pub mod inventory;

use chrono::Utc;
use price_master_core::{default_brazilian_fiscal_rules, FiscalRuleEntry};
use rusqlite::{params, Connection, Result as SqlResult};
use serde::{Deserialize, Serialize};
use std::path::PathBuf;
use std::sync::Mutex;

pub struct DbState {
    pub conn: Mutex<Connection>,
    pub db_path: PathBuf,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AppSettings {
    pub company_name: String,
    pub cnpj: String,
    pub state: String,
    pub city: String,
    pub tax_regime: String,
    pub cnae: String,
    pub currency: String,
    pub currency_decimals: u32,
    pub default_margin: String,
    pub default_markup: String,
    pub theme: String,
    pub ui_mode: String,
}

impl Default for AppSettings {
    fn default() -> Self {
        Self {
            company_name: "Minha Empresa".to_string(),
            cnpj: "".to_string(),
            state: "SP".to_string(),
            city: "".to_string(),
            tax_regime: "Simples Nacional".to_string(),
            cnae: "".to_string(),
            currency: "BRL".to_string(),
            currency_decimals: 2,
            default_margin: "20".to_string(),
            default_markup: "2.0".to_string(),
            theme: "light".to_string(),
            ui_mode: "simplified".to_string(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ProductRecord {
    pub id: Option<i64>,
    pub name: String,
    pub sku: String,
    pub ean: String,
    pub category: String,
    pub brand: String,
    pub supplier: String,
    pub unit: String,
    pub ncm: String,
    pub cest: String,
    pub fiscal_classification: String,
    pub purchase_cost: String,
    pub other_costs: String,
    pub desired_margin: String,
    pub desired_markup: String,
    pub current_price: String,
    pub suggested_price: String,
    pub stock_qty: String,
    pub notes: String,
    pub created_at: Option<String>,
    pub updated_at: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CalculationHistoryRecord {
    pub id: Option<i64>,
    pub created_at: String,
    pub product_id: Option<i64>,
    pub product_name: String,
    pub mode_label: String,
    pub effective_cost: String,
    pub selling_price_base: String,
    pub final_price: String,
    pub estimated_profit: String,
    pub profit_margin_percent: String,
    pub markup_multiplier: String,
    pub tax_regime: String,
    pub tax_scenario: String,
    pub input_json: String,
    pub result_json: String,
}

pub fn init_database(db_path: PathBuf) -> SqlResult<Connection> {
    if let Some(parent) = db_path.parent() {
        let _ = std::fs::create_dir_all(parent);
    }

    let conn = Connection::open(&db_path)?;
    conn.execute_batch(
        "
        PRAGMA foreign_keys = ON;
        PRAGMA journal_mode = WAL;
        PRAGMA synchronous = NORMAL;

        CREATE TABLE IF NOT EXISTS schema_migrations (
            version INTEGER PRIMARY KEY,
            applied_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS settings (
            id INTEGER PRIMARY KEY CHECK (id = 1),
            company_name TEXT NOT NULL,
            cnpj TEXT NOT NULL,
            state TEXT NOT NULL,
            city TEXT NOT NULL,
            tax_regime TEXT NOT NULL,
            cnae TEXT NOT NULL,
            currency TEXT NOT NULL,
            currency_decimals INTEGER NOT NULL,
            default_margin TEXT NOT NULL,
            default_markup TEXT NOT NULL,
            theme TEXT NOT NULL,
            ui_mode TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS products (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            sku TEXT NOT NULL DEFAULT '',
            ean TEXT NOT NULL DEFAULT '',
            category TEXT NOT NULL DEFAULT '',
            brand TEXT NOT NULL DEFAULT '',
            supplier TEXT NOT NULL DEFAULT '',
            unit TEXT NOT NULL DEFAULT 'UN',
            ncm TEXT NOT NULL DEFAULT '',
            cest TEXT NOT NULL DEFAULT '',
            fiscal_classification TEXT NOT NULL DEFAULT '',
            purchase_cost TEXT NOT NULL DEFAULT '0',
            other_costs TEXT NOT NULL DEFAULT '0',
            desired_margin TEXT NOT NULL DEFAULT '0',
            desired_markup TEXT NOT NULL DEFAULT '0',
            current_price TEXT NOT NULL DEFAULT '0',
            suggested_price TEXT NOT NULL DEFAULT '0',
            stock_qty TEXT NOT NULL DEFAULT '0',
            notes TEXT NOT NULL DEFAULT '',
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS calculation_history (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            created_at TEXT NOT NULL,
            product_id INTEGER NULL REFERENCES products(id) ON DELETE SET NULL,
            product_name TEXT NOT NULL,
            mode_label TEXT NOT NULL,
            effective_cost TEXT NOT NULL,
            selling_price_base TEXT NOT NULL,
            final_price TEXT NOT NULL,
            estimated_profit TEXT NOT NULL,
            profit_margin_percent TEXT NOT NULL,
            markup_multiplier TEXT NOT NULL,
            tax_regime TEXT NOT NULL,
            tax_scenario TEXT NOT NULL,
            input_json TEXT NOT NULL,
            result_json TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS tax_profiles (
            id INTEGER PRIMARY KEY CHECK (id = 1),
            config_json TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS fiscal_rules (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            ncm TEXT NOT NULL,
            cest TEXT NOT NULL DEFAULT '',
            description TEXT NOT NULL,
            keywords TEXT NOT NULL DEFAULT '',
            sample_eans TEXT NOT NULL DEFAULT '',
            origin_code TEXT NOT NULL DEFAULT '0',
            cst_icms TEXT NOT NULL DEFAULT '',
            csosn TEXT NOT NULL DEFAULT '',
            cst_pis_cofins TEXT NOT NULL DEFAULT '',
            is_monophasic_pis_cofins INTEGER NOT NULL DEFAULT 0,
            has_icms_st_regime INTEGER NOT NULL DEFAULT 0,
            ipi_applicable INTEGER NOT NULL DEFAULT 0,
            cclass_trib TEXT NOT NULL DEFAULT '',
            legal_source TEXT NOT NULL DEFAULT '',
            effective_from TEXT NOT NULL DEFAULT '',
            notes TEXT NOT NULL DEFAULT ''
        );

        CREATE TABLE IF NOT EXISTS tax_base_metadata (
            id INTEGER PRIMARY KEY CHECK (id = 1),
            version TEXT NOT NULL,
            updated_at TEXT NOT NULL,
            source_note TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS brand_themes (
            id INTEGER PRIMARY KEY CHECK (id = 1),
            brand_json TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS app_license (
            id INTEGER PRIMARY KEY CHECK (id = 1),
            license_key TEXT NOT NULL,
            activated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS app_users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            username TEXT NOT NULL UNIQUE,
            password_hash TEXT NOT NULL,
            role TEXT NOT NULL,
            permissions_json TEXT NOT NULL,
            active INTEGER NOT NULL DEFAULT 1,
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS stock_movements (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
            movement_type TEXT NOT NULL,
            quantity REAL NOT NULL,
            unit_cost REAL NOT NULL DEFAULT 0,
            unit_price REAL NOT NULL DEFAULT 0,
            total_value REAL NOT NULL DEFAULT 0,
            movement_date TEXT NOT NULL,
            notes TEXT NOT NULL DEFAULT '',
            created_at TEXT NOT NULL
        );

        CREATE INDEX IF NOT EXISTS idx_stock_movements_date ON stock_movements(movement_date);
        CREATE INDEX IF NOT EXISTS idx_stock_movements_product ON stock_movements(product_id);

        CREATE TABLE IF NOT EXISTS custom_tax_presets (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            description TEXT NOT NULL DEFAULT '',
            purchase_credit_rate_pct TEXT NOT NULL DEFAULT '0',
            components_json TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );
        ",
    )?;

    let count: i64 = conn.query_row("SELECT COUNT(*) FROM settings WHERE id = 1", [], |r| r.get(0))?;
    if count == 0 {
        let def = AppSettings::default();
        conn.execute(
            "INSERT INTO settings (id, company_name, cnpj, state, city, tax_regime, cnae, currency, currency_decimals, default_margin, default_markup, theme, ui_mode)
             VALUES (1, ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12)",
            params![
                def.company_name,
                def.cnpj,
                def.state,
                def.city,
                def.tax_regime,
                def.cnae,
                def.currency,
                def.currency_decimals,
                def.default_margin,
                def.default_markup,
                def.theme,
                def.ui_mode
            ],
        )?;
    }

    let mig_count: i64 =
        conn.query_row("SELECT COUNT(*) FROM schema_migrations WHERE version = 1", [], |r| r.get(0))?;
    if mig_count == 0 {
        conn.execute(
            "INSERT INTO schema_migrations (version, applied_at) VALUES (1, ?1)",
            params![Utc::now().to_rfc3339()],
        )?;
    }

    let rules_count: i64 = conn.query_row("SELECT COUNT(*) FROM fiscal_rules", [], |r| r.get(0))?;
    if rules_count == 0 {
        for rule in default_brazilian_fiscal_rules() {
            upsert_fiscal_rule(&conn, &rule)?;
        }
        conn.execute(
            "INSERT OR REPLACE INTO tax_base_metadata (id, version, updated_at, source_note) VALUES (1, ?1, ?2, ?3)",
            params![
                "2026.1-local",
                Utc::now().to_rfc3339(),
                "Base local inicial (TIPI/NCM, Lei 10.485/02, Lei 10.147/00, Lei 13.097/15, Conv. ICMS 142/18)"
            ],
        )?;
    }

    Ok(conn)
}

pub fn get_settings(conn: &Connection) -> SqlResult<AppSettings> {
    conn.query_row(
        "SELECT company_name, cnpj, state, city, tax_regime, cnae, currency, currency_decimals, default_margin, default_markup, theme, ui_mode FROM settings WHERE id = 1",
        [],
        |r| {
            Ok(AppSettings {
                company_name: r.get(0)?,
                cnpj: r.get(1)?,
                state: r.get(2)?,
                city: r.get(3)?,
                tax_regime: r.get(4)?,
                cnae: r.get(5)?,
                currency: r.get(6)?,
                currency_decimals: r.get(7)?,
                default_margin: r.get(8)?,
                default_markup: r.get(9)?,
                theme: r.get(10)?,
                ui_mode: r.get(11)?,
            })
        },
    )
}

pub fn save_settings(conn: &Connection, s: &AppSettings) -> SqlResult<()> {
    conn.execute(
        "UPDATE settings SET company_name=?1, cnpj=?2, state=?3, city=?4, tax_regime=?5, cnae=?6, currency=?7, currency_decimals=?8, default_margin=?9, default_markup=?10, theme=?11, ui_mode=?12 WHERE id = 1",
        params![
            s.company_name,
            s.cnpj,
            s.state,
            s.city,
            s.tax_regime,
            s.cnae,
            s.currency,
            s.currency_decimals,
            s.default_margin,
            s.default_markup,
            s.theme,
            s.ui_mode
        ],
    )?;
    Ok(())
}

pub fn list_products(conn: &Connection, search: Option<&str>) -> SqlResult<Vec<ProductRecord>> {
    let pattern = format!("%{}%", search.unwrap_or("").trim());
    let mut stmt = conn.prepare(
        "SELECT id, name, sku, ean, category, brand, supplier, unit, ncm, cest, fiscal_classification,
                purchase_cost, other_costs, desired_margin, desired_markup, current_price, suggested_price,
                stock_qty, notes, created_at, updated_at
         FROM products
         WHERE name LIKE ?1 OR sku LIKE ?1 OR ean LIKE ?1 OR category LIKE ?1 OR ncm LIKE ?1
         ORDER BY updated_at DESC, id DESC",
    )?;

    let rows = stmt.query_map(params![pattern], |r| {
        Ok(ProductRecord {
            id: Some(r.get(0)?),
            name: r.get(1)?,
            sku: r.get(2)?,
            ean: r.get(3)?,
            category: r.get(4)?,
            brand: r.get(5)?,
            supplier: r.get(6)?,
            unit: r.get(7)?,
            ncm: r.get(8)?,
            cest: r.get(9)?,
            fiscal_classification: r.get(10)?,
            purchase_cost: r.get(11)?,
            other_costs: r.get(12)?,
            desired_margin: r.get(13)?,
            desired_markup: r.get(14)?,
            current_price: r.get(15)?,
            suggested_price: r.get(16)?,
            stock_qty: r.get(17)?,
            notes: r.get(18)?,
            created_at: r.get(19)?,
            updated_at: r.get(20)?,
        })
    })?;

    let mut list = Vec::new();
    for item in rows {
        list.push(item?);
    }
    Ok(list)
}

pub fn upsert_product(conn: &Connection, p: &ProductRecord) -> SqlResult<i64> {
    let now = Utc::now().to_rfc3339();
    if let Some(id) = p.id {
        conn.execute(
            "UPDATE products SET name=?1, sku=?2, ean=?3, category=?4, brand=?5, supplier=?6, unit=?7,
             ncm=?8, cest=?9, fiscal_classification=?10, purchase_cost=?11, other_costs=?12,
             desired_margin=?13, desired_markup=?14, current_price=?15, suggested_price=?16,
             stock_qty=?17, notes=?18, updated_at=?19 WHERE id=?20",
            params![
                p.name, p.sku, p.ean, p.category, p.brand, p.supplier, p.unit,
                p.ncm, p.cest, p.fiscal_classification, p.purchase_cost, p.other_costs,
                p.desired_margin, p.desired_markup, p.current_price, p.suggested_price,
                p.stock_qty, p.notes, now, id
            ],
        )?;
        Ok(id)
    } else {
        conn.execute(
            "INSERT INTO products (name, sku, ean, category, brand, supplier, unit, ncm, cest, fiscal_classification,
             purchase_cost, other_costs, desired_margin, desired_markup, current_price, suggested_price,
             stock_qty, notes, created_at, updated_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18, ?19, ?20)",
            params![
                p.name, p.sku, p.ean, p.category, p.brand, p.supplier, p.unit,
                p.ncm, p.cest, p.fiscal_classification, p.purchase_cost, p.other_costs,
                p.desired_margin, p.desired_markup, p.current_price, p.suggested_price,
                p.stock_qty, p.notes, now, now
            ],
        )?;
        Ok(conn.last_insert_rowid())
    }
}

pub fn delete_product(conn: &Connection, id: i64) -> SqlResult<()> {
    conn.execute("DELETE FROM products WHERE id = ?1", params![id])?;
    Ok(())
}

pub fn insert_history(conn: &Connection, h: &CalculationHistoryRecord) -> SqlResult<i64> {
    conn.execute(
        "INSERT INTO calculation_history (created_at, product_id, product_name, mode_label, effective_cost,
         selling_price_base, final_price, estimated_profit, profit_margin_percent, markup_multiplier,
         tax_regime, tax_scenario, input_json, result_json)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14)",
        params![
            h.created_at,
            h.product_id,
            h.product_name,
            h.mode_label,
            h.effective_cost,
            h.selling_price_base,
            h.final_price,
            h.estimated_profit,
            h.profit_margin_percent,
            h.markup_multiplier,
            h.tax_regime,
            h.tax_scenario,
            h.input_json,
            h.result_json
        ],
    )?;
    Ok(conn.last_insert_rowid())
}

pub fn list_history(conn: &Connection, search: Option<&str>) -> SqlResult<Vec<CalculationHistoryRecord>> {
    let pattern = format!("%{}%", search.unwrap_or("").trim());
    let mut stmt = conn.prepare(
        "SELECT id, created_at, product_id, product_name, mode_label, effective_cost,
                selling_price_base, final_price, estimated_profit, profit_margin_percent,
                markup_multiplier, tax_regime, tax_scenario, input_json, result_json
         FROM calculation_history
         WHERE product_name LIKE ?1 OR mode_label LIKE ?1 OR tax_regime LIKE ?1
         ORDER BY id DESC LIMIT 200",
    )?;
    let rows = stmt.query_map(params![pattern], |r| {
        Ok(CalculationHistoryRecord {
            id: Some(r.get(0)?),
            created_at: r.get(1)?,
            product_id: r.get(2)?,
            product_name: r.get(3)?,
            mode_label: r.get(4)?,
            effective_cost: r.get(5)?,
            selling_price_base: r.get(6)?,
            final_price: r.get(7)?,
            estimated_profit: r.get(8)?,
            profit_margin_percent: r.get(9)?,
            markup_multiplier: r.get(10)?,
            tax_regime: r.get(11)?,
            tax_scenario: r.get(12)?,
            input_json: r.get(13)?,
            result_json: r.get(14)?,
        })
    })?;
    let mut list = Vec::new();
    for item in rows {
        list.push(item?);
    }
    Ok(list)
}

pub fn delete_history(conn: &Connection, id: i64) -> SqlResult<()> {
    conn.execute("DELETE FROM calculation_history WHERE id = ?1", params![id])?;
    Ok(())
}

pub fn get_tax_profile_json(conn: &Connection) -> SqlResult<Option<String>> {
    let mut stmt = conn.prepare("SELECT config_json FROM tax_profiles WHERE id = 1")?;
    let mut rows = stmt.query([])?;
    if let Some(row) = rows.next()? {
        let json: String = row.get(0)?;
        return Ok(Some(json));
    }
    Ok(None)
}

pub fn save_tax_profile_json(conn: &Connection, config_json: &str) -> SqlResult<()> {
    let now = Utc::now().to_rfc3339();
    conn.execute(
        "INSERT INTO tax_profiles (id, config_json, updated_at) VALUES (1, ?1, ?2)
         ON CONFLICT(id) DO UPDATE SET config_json = excluded.config_json, updated_at = excluded.updated_at",
        params![config_json, now],
    )?;
    Ok(())
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FiscalBaseMetadata {
    pub version: String,
    pub updated_at: String,
    pub source_note: String,
    pub rules_count: i64,
}

pub fn get_fiscal_base_metadata(conn: &Connection) -> SqlResult<FiscalBaseMetadata> {
    let rules_count: i64 = conn.query_row("SELECT COUNT(*) FROM fiscal_rules", [], |r| r.get(0))?;
    conn.query_row(
        "SELECT version, updated_at, source_note FROM tax_base_metadata WHERE id = 1",
        [],
        |r| {
            Ok(FiscalBaseMetadata {
                version: r.get(0)?,
                updated_at: r.get(1)?,
                source_note: r.get(2)?,
                rules_count,
            })
        },
    )
}

pub fn list_fiscal_rules(conn: &Connection) -> SqlResult<Vec<FiscalRuleEntry>> {
    let mut stmt = conn.prepare(
        "SELECT id, ncm, cest, description, keywords, sample_eans, origin_code, cst_icms, csosn,
                cst_pis_cofins, is_monophasic_pis_cofins, has_icms_st_regime, ipi_applicable,
                cclass_trib, legal_source, effective_from, notes
         FROM fiscal_rules ORDER BY ncm ASC",
    )?;
    let rows = stmt.query_map([], |r| {
        Ok(FiscalRuleEntry {
            id: Some(r.get(0)?),
            ncm: r.get(1)?,
            cest: r.get(2)?,
            description: r.get(3)?,
            keywords: r.get(4)?,
            sample_eans: r.get(5)?,
            origin_code: r.get(6)?,
            cst_icms: r.get(7)?,
            csosn: r.get(8)?,
            cst_pis_cofins: r.get(9)?,
            is_monophasic_pis_cofins: r.get::<_, i64>(10)? != 0,
            has_icms_st_regime: r.get::<_, i64>(11)? != 0,
            ipi_applicable: r.get::<_, i64>(12)? != 0,
            cclass_trib: r.get(13)?,
            legal_source: r.get(14)?,
            effective_from: r.get(15)?,
            notes: r.get(16)?,
        })
    })?;
    let mut list = Vec::new();
    for item in rows {
        list.push(item?);
    }
    Ok(list)
}

pub fn upsert_fiscal_rule(conn: &Connection, r: &FiscalRuleEntry) -> SqlResult<i64> {
    if let Some(id) = r.id {
        conn.execute(
            "UPDATE fiscal_rules SET ncm=?1, cest=?2, description=?3, keywords=?4, sample_eans=?5,
             origin_code=?6, cst_icms=?7, csosn=?8, cst_pis_cofins=?9, is_monophasic_pis_cofins=?10,
             has_icms_st_regime=?11, ipi_applicable=?12, cclass_trib=?13, legal_source=?14,
             effective_from=?15, notes=?16 WHERE id=?17",
            params![
                r.ncm, r.cest, r.description, r.keywords, r.sample_eans, r.origin_code,
                r.cst_icms, r.csosn, r.cst_pis_cofins,
                if r.is_monophasic_pis_cofins { 1 } else { 0 },
                if r.has_icms_st_regime { 1 } else { 0 },
                if r.ipi_applicable { 1 } else { 0 },
                r.cclass_trib, r.legal_source, r.effective_from, r.notes, id
            ],
        )?;
        Ok(id)
    } else {
        conn.execute(
            "INSERT INTO fiscal_rules (ncm, cest, description, keywords, sample_eans, origin_code,
             cst_icms, csosn, cst_pis_cofins, is_monophasic_pis_cofins, has_icms_st_regime,
             ipi_applicable, cclass_trib, legal_source, effective_from, notes)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16)",
            params![
                r.ncm, r.cest, r.description, r.keywords, r.sample_eans, r.origin_code,
                r.cst_icms, r.csosn, r.cst_pis_cofins,
                if r.is_monophasic_pis_cofins { 1 } else { 0 },
                if r.has_icms_st_regime { 1 } else { 0 },
                if r.ipi_applicable { 1 } else { 0 },
                r.cclass_trib, r.legal_source, r.effective_from, r.notes
            ],
        )?;
        Ok(conn.last_insert_rowid())
    }
}

pub fn update_fiscal_base_metadata(
    conn: &Connection,
    version: &str,
    source_note: &str,
) -> SqlResult<()> {
    conn.execute(
        "INSERT OR REPLACE INTO tax_base_metadata (id, version, updated_at, source_note) VALUES (1, ?1, ?2, ?3)",
        params![version, Utc::now().to_rfc3339(), source_note],
    )?;
    Ok(())
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FullBackupPayload {
    pub backup_version: String,
    pub exported_at: String,
    pub settings: AppSettings,
    pub tax_profile_json: Option<String>,
    pub products: Vec<ProductRecord>,
    pub history: Vec<CalculationHistoryRecord>,
    pub fiscal_rules: Vec<FiscalRuleEntry>,
}

pub fn export_full_backup(conn: &Connection) -> SqlResult<FullBackupPayload> {
    let settings = get_settings(conn)?;
    let tax_profile_json = get_tax_profile_json(conn)?;
    let products = list_products(conn, None)?;
    let history = list_history(conn, None)?;
    let fiscal_rules = list_fiscal_rules(conn)?;
    Ok(FullBackupPayload {
        backup_version: "1.0".to_string(),
        exported_at: Utc::now().to_rfc3339(),
        settings,
        tax_profile_json,
        products,
        history,
        fiscal_rules,
    })
}

pub fn restore_full_backup(conn: &mut Connection, payload: &FullBackupPayload) -> SqlResult<()> {
    let tx = conn.transaction()?;
    save_settings(&tx, &payload.settings)?;
    if let Some(tp) = &payload.tax_profile_json {
        save_tax_profile_json(&tx, tp)?;
    }

    tx.execute("DELETE FROM calculation_history", [])?;
    tx.execute("DELETE FROM products", [])?;
    tx.execute("DELETE FROM fiscal_rules", [])?;

    for p in &payload.products {
        let mut copy = p.clone();
        copy.id = None;
        upsert_product(&tx, &copy)?;
    }
    for h in &payload.history {
        let mut copy = h.clone();
        copy.id = None;
        copy.product_id = None;
        insert_history(&tx, &copy)?;
    }
    for r in &payload.fiscal_rules {
        let mut copy = r.clone();
        copy.id = None;
        upsert_fiscal_rule(&tx, &copy)?;
    }

    tx.commit()?;
    Ok(())
}

pub fn get_brand_theme_json(conn: &Connection) -> SqlResult<Option<String>> {
    let mut stmt = conn.prepare("SELECT brand_json FROM brand_themes WHERE id = 1")?;
    let mut rows = stmt.query([])?;
    if let Some(row) = rows.next()? {
        let json: String = row.get(0)?;
        return Ok(Some(json));
    }
    Ok(None)
}

pub fn save_brand_theme_json(conn: &Connection, brand_json: &str) -> SqlResult<()> {
    let now = Utc::now().to_rfc3339();
    conn.execute(
        "INSERT INTO brand_themes (id, brand_json, updated_at) VALUES (1, ?1, ?2)
         ON CONFLICT(id) DO UPDATE SET brand_json = excluded.brand_json, updated_at = excluded.updated_at",
        params![brand_json, now],
    )?;
    Ok(())
}

pub fn delete_brand_theme(conn: &Connection) -> SqlResult<()> {
    conn.execute("DELETE FROM brand_themes WHERE id = 1", [])?;
    Ok(())
}

pub fn get_stored_license_key(conn: &Connection) -> SqlResult<Option<String>> {
    let mut stmt = conn.prepare("SELECT license_key FROM app_license WHERE id = 1")?;
    let mut rows = stmt.query([])?;
    if let Some(row) = rows.next()? {
        let key: String = row.get(0)?;
        return Ok(Some(key));
    }
    Ok(None)
}

pub fn save_stored_license_key(conn: &Connection, license_key: &str) -> SqlResult<()> {
    let now = Utc::now().to_rfc3339();
    conn.execute(
        "INSERT INTO app_license (id, license_key, activated_at) VALUES (1, ?1, ?2)
         ON CONFLICT(id) DO UPDATE SET license_key = excluded.license_key, activated_at = excluded.activated_at",
        params![license_key, now],
    )?;
    Ok(())
}

pub fn delete_stored_license_key(conn: &Connection) -> SqlResult<()> {
    conn.execute("DELETE FROM app_license WHERE id = 1", [])?;
    Ok(())
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CustomTaxPresetRecord {
    pub id: Option<i64>,
    pub name: String,
    pub description: String,
    pub purchase_credit_rate_pct: String,
    pub components_json: String,
    pub updated_at: Option<String>,
}

pub fn list_custom_tax_presets(conn: &Connection) -> SqlResult<Vec<CustomTaxPresetRecord>> {
    let mut stmt = conn.prepare(
        "SELECT id, name, description, purchase_credit_rate_pct, components_json, updated_at
         FROM custom_tax_presets
         ORDER BY updated_at DESC, id DESC",
    )?;
    let rows = stmt.query_map([], |r| {
        Ok(CustomTaxPresetRecord {
            id: Some(r.get(0)?),
            name: r.get(1)?,
            description: r.get(2)?,
            purchase_credit_rate_pct: r.get(3)?,
            components_json: r.get(4)?,
            updated_at: Some(r.get(5)?),
        })
    })?;
    let mut out = Vec::new();
    for r in rows {
        out.push(r?);
    }
    Ok(out)
}

pub fn upsert_custom_tax_preset(
    conn: &Connection,
    preset: &CustomTaxPresetRecord,
) -> SqlResult<i64> {
    let now = Utc::now().to_rfc3339();
    if let Some(id) = preset.id {
        conn.execute(
            "UPDATE custom_tax_presets
             SET name = ?1, description = ?2, purchase_credit_rate_pct = ?3, components_json = ?4, updated_at = ?5
             WHERE id = ?6",
            params![
                preset.name.trim(),
                preset.description.trim(),
                preset.purchase_credit_rate_pct.trim(),
                preset.components_json,
                now,
                id
            ],
        )?;
        Ok(id)
    } else {
        conn.execute(
            "INSERT INTO custom_tax_presets (name, description, purchase_credit_rate_pct, components_json, updated_at)
             VALUES (?1, ?2, ?3, ?4, ?5)",
            params![
                preset.name.trim(),
                preset.description.trim(),
                preset.purchase_credit_rate_pct.trim(),
                preset.components_json,
                now
            ],
        )?;
        Ok(conn.last_insert_rowid())
    }
}

pub fn delete_custom_tax_preset(conn: &Connection, id: i64) -> SqlResult<()> {
    conn.execute("DELETE FROM custom_tax_presets WHERE id = ?1", params![id])?;
    Ok(())
}
