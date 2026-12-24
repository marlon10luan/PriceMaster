use chrono::Utc;
use rusqlite::{params, Connection};
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct StockMovementRecord {
    pub id: i64,
    pub product_id: i64,
    pub product_name: String,
    pub product_sku: String,
    pub movement_type: String, // "IN" | "OUT_SALE" | "OUT_ADJUST"
    pub quantity: f64,
    pub unit_cost: f64,
    pub unit_price: f64,
    pub total_value: f64,
    pub movement_date: String, // YYYY-MM-DD
    pub notes: String,
    pub created_at: String,
}

#[derive(Debug, Clone, Deserialize)]
pub struct CreateStockMovementInput {
    pub product_id: i64,
    pub movement_type: String,
    pub quantity: f64,
    pub unit_cost: f64,
    pub unit_price: f64,
    pub movement_date: String,
    pub notes: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MonthlyRevenuePoint {
    pub month: u32,
    pub month_label: String,
    pub gross_revenue: f64,
    pub cmv: f64,
    pub gross_profit: f64,
    pub margin_percent: f64,
    pub units_sold: f64,
    pub sales_count: u32,
    pub purchases_total: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TopProductRevenue {
    pub product_id: i64,
    pub product_name: String,
    pub units_sold: f64,
    pub gross_revenue: f64,
    pub gross_profit: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AnnualRevenueSummary {
    pub year: i32,
    pub annual_gross_revenue: f64,
    pub annual_cmv: f64,
    pub annual_gross_profit: f64,
    pub annual_margin_percent: f64,
    pub annual_units_sold: f64,
    pub annual_sales_count: u32,
    pub annual_purchases_total: f64,
    pub monthly: Vec<MonthlyRevenuePoint>,
    pub top_products: Vec<TopProductRevenue>,
}

fn parse_qty(s: &str) -> f64 {
    s.trim().replace(',', ".").parse::<f64>().unwrap_or(0.0)
}

fn format_qty(v: f64) -> String {
    if (v - v.round()).abs() < 1e-6 {
        format!("{}", v.round() as i64)
    } else {
        format!("{:.2}", v)
    }
}

pub fn record_stock_movement(
    conn: &mut Connection,
    input: &CreateStockMovementInput,
) -> Result<i64, String> {
    if input.quantity <= 0.0 || !input.quantity.is_finite() {
        return Err("A quantidade deve ser maior que zero.".to_string());
    }
    if !matches!(
        input.movement_type.as_str(),
        "IN" | "OUT_SALE" | "OUT_ADJUST"
    ) {
        return Err("Tipo de movimentação inválido (use IN, OUT_SALE ou OUT_ADJUST).".to_string());
    }
    if input.unit_cost < 0.0 || input.unit_price < 0.0 {
        return Err("Custo e preço unitário não podem ser negativos.".to_string());
    }
    let date_trimmed = input.movement_date.trim();
    if date_trimmed.len() != 10 {
        return Err("Informe uma data válida no formato AAAA-MM-DD.".to_string());
    }

    let tx = conn.transaction().map_err(|e| e.to_string())?;

    let current_qty_str: String = tx
        .query_row(
            "SELECT stock_qty FROM products WHERE id = ?1",
            params![input.product_id],
            |r| r.get(0),
        )
        .map_err(|_| "Produto não encontrado no cadastro.".to_string())?;

    let current_qty = parse_qty(&current_qty_str);
    let next_qty = match input.movement_type.as_str() {
        "IN" => current_qty + input.quantity,
        "OUT_SALE" | "OUT_ADJUST" => {
            if current_qty + 1e-6 < input.quantity {
                return Err(format!(
                    "Estoque insuficiente para este produto. Saldo atual: {} un.",
                    format_qty(current_qty)
                ));
            }
            (current_qty - input.quantity).max(0.0)
        }
        _ => unreachable!(),
    };

    let total_value = if input.movement_type == "OUT_SALE" {
        input.quantity * input.unit_price
    } else {
        input.quantity * input.unit_cost
    };

    let now = Utc::now().to_rfc3339();
    tx.execute(
        "INSERT INTO stock_movements (product_id, movement_type, quantity, unit_cost, unit_price, total_value, movement_date, notes, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)",
        params![
            input.product_id,
            input.movement_type,
            input.quantity,
            input.unit_cost,
            input.unit_price,
            total_value,
            date_trimmed,
            input.notes.trim(),
            now
        ],
    )
    .map_err(|e| e.to_string())?;

    let id = tx.last_insert_rowid();

    tx.execute(
        "UPDATE products SET stock_qty = ?1, updated_at = ?2 WHERE id = ?3",
        params![format_qty(next_qty), now, input.product_id],
    )
    .map_err(|e| e.to_string())?;

    tx.commit().map_err(|e| e.to_string())?;
    Ok(id)
}

pub fn delete_stock_movement(conn: &mut Connection, id: i64) -> Result<(), String> {
    let tx = conn.transaction().map_err(|e| e.to_string())?;

    let (product_id, movement_type, quantity): (i64, String, f64) = tx
        .query_row(
            "SELECT product_id, movement_type, quantity FROM stock_movements WHERE id = ?1",
            params![id],
            |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)),
        )
        .map_err(|_| "Movimentação não encontrada.".to_string())?;

    let current_qty_str: String = tx
        .query_row(
            "SELECT stock_qty FROM products WHERE id = ?1",
            params![product_id],
            |r| r.get(0),
        )
        .unwrap_or_else(|_| "0".to_string());

    let current_qty = parse_qty(&current_qty_str);
    let reverted_qty = match movement_type.as_str() {
        "IN" => (current_qty - quantity).max(0.0),
        "OUT_SALE" | "OUT_ADJUST" => current_qty + quantity,
        _ => current_qty,
    };

    tx.execute("DELETE FROM stock_movements WHERE id = ?1", params![id])
        .map_err(|e| e.to_string())?;

    let now = Utc::now().to_rfc3339();
    tx.execute(
        "UPDATE products SET stock_qty = ?1, updated_at = ?2 WHERE id = ?3",
        params![format_qty(reverted_qty), now, product_id],
    )
    .map_err(|e| e.to_string())?;

    tx.commit().map_err(|e| e.to_string())?;
    Ok(())
}

pub fn list_stock_movements(
    conn: &Connection,
    year: Option<i32>,
    month: Option<u32>,
    movement_type: Option<&str>,
) -> Result<Vec<StockMovementRecord>, String> {
    let mut sql = String::from(
        "SELECT m.id, m.product_id, p.name, p.sku, m.movement_type, m.quantity,
                m.unit_cost, m.unit_price, m.total_value, m.movement_date, m.notes, m.created_at
         FROM stock_movements m
         INNER JOIN products p ON p.id = m.product_id
         WHERE 1 = 1",
    );

    if let Some(y) = year {
        if let Some(mo) = month {
            sql.push_str(&format!(
                " AND m.movement_date LIKE '{:04}-{:02}-%'",
                y, mo
            ));
        } else {
            sql.push_str(&format!(" AND m.movement_date LIKE '{:04}-%'", y));
        }
    }
    if let Some(mt) = movement_type {
        if matches!(mt, "IN" | "OUT_SALE" | "OUT_ADJUST") {
            sql.push_str(&format!(" AND m.movement_type = '{}'", mt));
        }
    }
    sql.push_str(" ORDER BY m.movement_date DESC, m.id DESC LIMIT 500");

    let mut stmt = conn.prepare(&sql).map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map([], |r| {
            Ok(StockMovementRecord {
                id: r.get(0)?,
                product_id: r.get(1)?,
                product_name: r.get(2)?,
                product_sku: r.get(3)?,
                movement_type: r.get(4)?,
                quantity: r.get(5)?,
                unit_cost: r.get(6)?,
                unit_price: r.get(7)?,
                total_value: r.get(8)?,
                movement_date: r.get(9)?,
                notes: r.get(10)?,
                created_at: r.get(11)?,
            })
        })
        .map_err(|e| e.to_string())?;

    let mut out = Vec::new();
    for r in rows {
        out.push(r.map_err(|e| e.to_string())?);
    }
    Ok(out)
}

pub fn get_annual_revenue_summary(
    conn: &Connection,
    year: i32,
) -> Result<AnnualRevenueSummary, String> {
    let month_labels = [
        "Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez",
    ];
    let mut monthly: Vec<MonthlyRevenuePoint> = (1..=12)
        .map(|m| MonthlyRevenuePoint {
            month: m as u32,
            month_label: month_labels[m - 1].to_string(),
            gross_revenue: 0.0,
            cmv: 0.0,
            gross_profit: 0.0,
            margin_percent: 0.0,
            units_sold: 0.0,
            sales_count: 0,
            purchases_total: 0.0,
        })
        .collect();

    let year_prefix = format!("{:04}-%", year);
    let mut stmt = conn
        .prepare(
            "SELECT movement_type, quantity, unit_cost, unit_price, movement_date
             FROM stock_movements
             WHERE movement_date LIKE ?1",
        )
        .map_err(|e| e.to_string())?;

    let rows = stmt
        .query_map(params![year_prefix], |r| {
            Ok((
                r.get::<_, String>(0)?,
                r.get::<_, f64>(1)?,
                r.get::<_, f64>(2)?,
                r.get::<_, f64>(3)?,
                r.get::<_, String>(4)?,
            ))
        })
        .map_err(|e| e.to_string())?;

    for row in rows {
        let (mtype, qty, ucost, uprice, mdate) = row.map_err(|e| e.to_string())?;
        let month_idx = mdate
            .get(5..7)
            .and_then(|s| s.parse::<usize>().ok())
            .filter(|m| (1..=12).contains(m))
            .map(|m| m - 1);

        if let Some(idx) = month_idx {
            let entry = &mut monthly[idx];
            if mtype == "OUT_SALE" {
                let rev = qty * uprice;
                let cost = qty * ucost;
                entry.gross_revenue += rev;
                entry.cmv += cost;
                entry.units_sold += qty;
                entry.sales_count += 1;
            } else if mtype == "IN" {
                entry.purchases_total += qty * ucost;
            }
        }
    }

    let mut annual_gross_revenue = 0.0;
    let mut annual_cmv = 0.0;
    let mut annual_units_sold = 0.0;
    let mut annual_sales_count = 0u32;
    let mut annual_purchases_total = 0.0;

    for m in &mut monthly {
        m.gross_profit = m.gross_revenue - m.cmv;
        m.margin_percent = if m.gross_revenue > 0.0 {
            (m.gross_profit / m.gross_revenue) * 100.0
        } else {
            0.0
        };
        annual_gross_revenue += m.gross_revenue;
        annual_cmv += m.cmv;
        annual_units_sold += m.units_sold;
        annual_sales_count += m.sales_count;
        annual_purchases_total += m.purchases_total;
    }

    let annual_gross_profit = annual_gross_revenue - annual_cmv;
    let annual_margin_percent = if annual_gross_revenue > 0.0 {
        (annual_gross_profit / annual_gross_revenue) * 100.0
    } else {
        0.0
    };

    // Ranking Top Produtos do Ano
    let mut top_stmt = conn
        .prepare(
            "SELECT m.product_id, p.name,
                    SUM(m.quantity) AS units,
                    SUM(m.quantity * m.unit_price) AS rev,
                    SUM(m.quantity * (m.unit_price - m.unit_cost)) AS profit
             FROM stock_movements m
             INNER JOIN products p ON p.id = m.product_id
             WHERE m.movement_type = 'OUT_SALE' AND m.movement_date LIKE ?1
             GROUP BY m.product_id, p.name
             ORDER BY rev DESC
             LIMIT 10",
        )
        .map_err(|e| e.to_string())?;

    let top_rows = top_stmt
        .query_map(params![format!("{:04}-%", year)], |r| {
            Ok(TopProductRevenue {
                product_id: r.get(0)?,
                product_name: r.get(1)?,
                units_sold: r.get(2)?,
                gross_revenue: r.get(3)?,
                gross_profit: r.get(4)?,
            })
        })
        .map_err(|e| e.to_string())?;

    let mut top_products = Vec::new();
    for r in top_rows {
        top_products.push(r.map_err(|e| e.to_string())?);
    }

    Ok(AnnualRevenueSummary {
        year,
        annual_gross_revenue,
        annual_cmv,
        annual_gross_profit,
        annual_margin_percent,
        annual_units_sold,
        annual_sales_count,
        annual_purchases_total,
        monthly,
        top_products,
    })
}
