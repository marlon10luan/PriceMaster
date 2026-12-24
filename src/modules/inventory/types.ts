export type StockMovementType = "IN" | "OUT_SALE" | "OUT_ADJUST";

export interface StockMovementRecord {
  id: number;
  product_id: number;
  product_name: string;
  product_sku: string;
  movement_type: StockMovementType;
  quantity: number;
  unit_cost: number;
  unit_price: number;
  total_value: number;
  movement_date: string;
  notes: string;
  created_at: string;
}

export interface CreateStockMovementInput {
  product_id: number;
  movement_type: StockMovementType;
  quantity: number;
  unit_cost: number;
  unit_price: number;
  movement_date: string;
  notes: string;
}

export interface MonthlyRevenuePoint {
  month: number;
  month_label: string;
  gross_revenue: number;
  cmv: number;
  gross_profit: number;
  margin_percent: number;
  units_sold: number;
  sales_count: number;
  purchases_total: number;
}

export interface TopProductRevenue {
  product_id: number;
  product_name: string;
  units_sold: number;
  gross_revenue: number;
  gross_profit: number;
}

export interface AnnualRevenueSummary {
  year: number;
  annual_gross_revenue: number;
  annual_cmv: number;
  annual_gross_profit: number;
  annual_margin_percent: number;
  annual_units_sold: number;
  annual_sales_count: number;
  annual_purchases_total: number;
  monthly: MonthlyRevenuePoint[];
  top_products: TopProductRevenue[];
}
