export type VariableBase = "GrossSalePrice" | "NetSaleRevenue" | "AcquisitionCost";
export type ExpenseValueType = "FixedCurrency" | "Percentage";
export type TaxCalculationType = "InsideGrossPrice" | "OutsideAddedToPrice" | "OnProfit";
export type TaxIncidenceScope = "OnOperation" | "OnCompanyResult";
export type TargetMarginBasis = "OperationalNetMargin" | "ContributionMargin";

export interface CustomAcquisitionItem {
  name: string;
  amount: string;
  is_recoverable: boolean;
  is_deduction: boolean;
  active: boolean;
}

export interface AcquisitionCostInput {
  override_total_cost: string | null;
  purchase_value: string | null;
  purchase_freight: string | null;
  insurance: string | null;
  acquisition_expenses: string | null;
  ipi_on_purchase: string | null;
  ipi_recoverable: boolean;
  icms_st_on_purchase: string | null;
  icms_st_recoverable: boolean;
  other_non_recoverable_expenses: string | null;
  discounts_obtained: string | null;
  additional_costs: string | null;
  explicit_recoverable_tax_credits: string | null;
  custom_items: CustomAcquisitionItem[];
}

export interface VariableExpenseItem {
  name: string;
  value_type: ExpenseValueType;
  value: string | null;
  base: VariableBase;
  active: boolean;
}

export interface FixedExpenseItem {
  name: string;
  monthly_amount: string | null;
  active: boolean;
}

export type FixedCostAllocationMethod =
  | "None"
  | { FixedPerUnit: string }
  | { PercentOfSale: string }
  | { BySalesVolume: { total_fixed_pool: string; sales_volume: string } }
  | { ByProductionVolume: { total_fixed_pool: string; production_volume: string } }
  | { CustomPercentageShare: { total_fixed_pool: string; share_percent: string } };

export interface TaxComponentInput {
  name: string;
  rate_percent: string | null;
  fixed_amount: string | null;
  calculation_type: TaxCalculationType;
  scope: TaxIncidenceScope;
  active: boolean;
}

export type MarkupInput =
  | { Multiplier: string }
  | { PercentageOverCost: string };

export type CalculationMode =
  | {
      DiscoverSellingPrice: {
        target_margin_percent: string;
        margin_basis: TargetMarginBasis;
      };
    }
  | { DiscoverMargin: { selling_price: string } }
  | { PriceByMarkup: { markup: MarkupInput } }
  | { ReverseCalculator: { selling_price: string } };

export interface PricingInput {
  mode: CalculationMode;
  acquisition: AcquisitionCostInput;
  variable_expenses: VariableExpenseItem[];
  fixed_expenses_pool: FixedExpenseItem[];
  fixed_allocation: FixedCostAllocationMethod;
  taxes: TaxComponentInput[];
  currency_decimals: number | null;
}

export interface LineItemBreakdown {
  name: string;
  amount: string;
  percent_of_gross_price: string;
  note: string;
}

export interface ConsideredComponentsSummary {
  used_override_cost: boolean;
  active_variable_expenses_count: number;
  fixed_cost_allocation_applied: boolean;
  active_taxes_count: number;
  taxes_with_uninformed_rate: string[];
  taxes_with_explicit_zero_rate: string[];
}

export interface CalculationResult {
  effective_acquisition_cost: string;
  recoverable_credits_total: string;
  selling_price_base: string;
  outside_taxes_total: string;
  final_price_with_outside_taxes: string;
  inside_taxes_total: string;
  profit_taxes_total: string;
  total_taxes_on_sale: string;
  net_revenue: string;
  gross_profit: string;
  gross_profit_percent: string;
  variable_expenses_total: string;
  contribution_margin: string;
  contribution_margin_percent: string;
  allocated_fixed_cost: string;
  operational_result_before_profit_tax: string;
  estimated_net_profit: string;
  profit_margin_percent: string;
  markup_multiplier: string;
  markup_percent_over_cost: string;
  markup_divisor: string;
  acquisition_breakdown: LineItemBreakdown[];
  variable_breakdown: LineItemBreakdown[];
  tax_breakdown: LineItemBreakdown[];
  summary: ConsideredComponentsSummary;
}

export interface AppSettings {
  company_name: string;
  cnpj: string;
  state: string;
  city: string;
  tax_regime: string;
  cnae: string;
  currency: string;
  currency_decimals: number;
  default_margin: string;
  default_markup: string;
  theme: "light" | "dark" | string;
  ui_mode: "simplified" | "advanced" | string;
}

export interface ProductRecord {
  id?: number | null;
  name: string;
  sku: string;
  ean: string;
  category: string;
  brand: string;
  supplier: string;
  unit: string;
  ncm: string;
  cest: string;
  fiscal_classification: string;
  purchase_cost: string;
  other_costs: string;
  desired_margin: string;
  desired_markup: string;
  current_price: string;
  suggested_price: string;
  stock_qty: string;
  notes: string;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface CalculationHistoryRecord {
  id?: number | null;
  created_at: string;
  product_id?: number | null;
  product_name: string;
  mode_label: string;
  effective_cost: string;
  selling_price_base: string;
  final_price: string;
  estimated_profit: string;
  profit_margin_percent: string;
  markup_multiplier: string;
  tax_regime: string;
  tax_scenario: string;
  input_json: string;
  result_json: string;
}

export type TaxRegime = "SimplesNacional" | "LucroPresumido" | "LucroReal";
export type SimplesAnexo = "AnexoI" | "AnexoII" | "AnexoIII" | "AnexoIV" | "AnexoV";
export type PresumidoActivity =
  | "CommerceOrIndustry"
  | "PassengerTransport"
  | "ServicesGeneral"
  | "FuelResale";

export interface TaxProfileConfig {
  regime: TaxRegime;
  simples_anexo: SimplesAnexo;
  rbt12: string | null;
  simples_manual_effective_rate_pct: string | null;
  simples_icms_st_segregation: boolean;
  simples_monophasic_pis_cofins: boolean;
  presumido_activity: PresumidoActivity;
  presumido_include_irpj_additional_10pct: boolean;
  real_credit_pis_cofins_on_purchase: boolean;
  real_include_irpj_additional_10pct: boolean;
  icms_rate_pct: string | null;
  icms_reduction_pct: string | null;
  icms_purchase_credit_rate_pct: string | null;
  icms_st_rate_pct: string | null;
  difal_rate_pct: string | null;
  fcp_rate_pct: string | null;
  ipi_rate_pct: string | null;
  iss_rate_pct: string | null;
  monophasic_pis_cofins_zero: boolean;
}

export interface SimplesCalculationDetails {
  bracket: number;
  nominal_rate_pct: string;
  deduction_amount: string;
  gross_effective_rate_pct: string;
  segregated_rate_pct: string;
  final_das_rate_pct: string;
}

export interface ResolvedTaxPlan {
  regime: TaxRegime;
  tax_components: TaxComponentInput[];
  purchase_recoverable_credit_amount: string;
  simples_details: SimplesCalculationDetails | null;
  legal_notes: string[];
}

export type ConfidenceLevel =
  | "Confirmed"
  | "Suggested"
  | "NeedsValidation"
  | "InsufficientInfo"
  | "RuleNotFound";

export type CustomerType = "PessoaFisica" | "PessoaJuridica";
export type OperationPurpose = "ConsumidorFinal" | "Revenda";

export interface OperationContext {
  origin_uf: string;
  destination_uf: string;
  customer_type: CustomerType;
  is_icms_taxpayer: boolean;
  purpose: OperationPurpose;
  is_import: boolean;
}

export interface FiscalRuleEntry {
  id?: number | null;
  ncm: string;
  cest: string;
  description: string;
  keywords: string;
  sample_eans: string;
  origin_code: string;
  cst_icms: string;
  csosn: string;
  cst_pis_cofins: string;
  is_monophasic_pis_cofins: boolean;
  has_icms_st_regime: boolean;
  ipi_applicable: boolean;
  cclass_trib: string;
  legal_source: string;
  effective_from: string;
  notes: string;
}

export interface ProductLookupQuery {
  name: string;
  description: string;
  sku: string;
  ean: string;
  ncm: string;
}

export interface FiscalCandidate {
  rule: FiscalRuleEntry;
  match_reason: string;
  score: number;
}

export interface FiscalIdentificationResult {
  confidence: ConfidenceLevel;
  message: string;
  selected_rule: FiscalRuleEntry | null;
  candidates: FiscalCandidate[];
  suggested_cfop: string;
  difal_applicable: boolean;
  pending_info: string[];
  resolved_tax_plan: ResolvedTaxPlan | null;
}

export interface FiscalBaseMetadata {
  version: string;
  updated_at: string;
  source_note: string;
  rules_count: number;
}

export type ReformReductionProfile =
  | "StandardZeroReduction"
  | "Reduction30Percent"
  | "Reduction60Percent"
  | "ZeroRateCestaBasica"
  | "CustomReduction";

export type ComparisonStrategy = "SameSellingPrice" | "SameTargetMargin";

export interface ReformParametersConfig {
  simulation_year: number;
  cbs_rate_pct: string;
  ibs_state_rate_pct: string;
  ibs_municipal_rate_pct: string;
  selective_tax_rate_pct: string;
  reduction_profile: ReformReductionProfile;
  custom_reduction_pct: string;
  zfm_ipi_exception: boolean;
  enable_broad_credit_on_purchase: boolean;
  purchase_credit_rate_pct: string;
  simples_hybrid_outside_das: boolean;
  legal_source_note: string;
}

export interface ComparisonMetrics {
  year: number;
  phase_description: string;
  current_result: CalculationResult;
  reform_result: CalculationResult;
  price_diff_brl: string;
  price_diff_pct: string;
  profit_diff_brl: string;
  margin_diff_pp: string;
  tax_diff_brl: string;
}

export interface YearlyEvolutionPoint {
  year: number;
  effective_cost: string;
  selling_price_base: string;
  final_price: string;
  total_taxes: string;
  estimated_profit: string;
  profit_margin_percent: string;
}

export type RoiMethodology = "TotalBatchCapital" | "SoldUnitsCostBasis";

export interface RoiInput {
  unit_purchase_value: string;
  unit_freight: string;
  unit_insurance: string;
  unit_purchase_expenses: string;
  unit_non_recoverable_taxes: string;
  unit_preparation: string;
  unit_packaging: string;
  storage_total_cost: string;
  marketing_total_cost: string;
  other_batch_expenses: string;
  quantity_acquired: string;
  quantity_sold: string;
  unit_selling_price: string;
  unit_commercialization_expense: string;
  methodology: RoiMethodology;
}

export interface RoiResult {
  unit_total_cost: string;
  total_investment: string;
  realized_net_revenue: string;
  realized_financial_result: string;
  realized_roi_percent: string;
  projected_full_batch_net_revenue: string;
  projected_full_batch_profit: string;
  projected_roi_percent: string;
  profit_per_sold_unit: string;
  quantity_in_stock: string;
  immobilized_stock_value: string;
  capital_recovered: string;
  capital_still_invested: string;
  methodology_note: string;
}

export interface PaybackInput {
  initial_investment: string;
  constant_monthly_net_cashflow: string | null;
  projection_months: number;
  variable_monthly_flows: string[];
}

export interface PaybackMonthPoint {
  month: number;
  monthly_flow: string;
  cumulative_cashflow: string;
  remaining_to_recover: string;
}

export interface PaybackResult {
  initial_investment: string;
  recovered: boolean;
  payback_months: string | null;
  payback_days: string | null;
  total_recovered_amount: string;
  unrecovered_amount: string;
  recovery_percent: string;
  status_message: string;
  timeline: PaybackMonthPoint[];
}

export interface BreakevenInput {
  total_fixed_costs: string;
  unit_selling_price: string;
  unit_variable_cost_and_taxes: string;
  planned_units: string | null;
}

export interface BreakevenResult {
  unit_contribution_margin: string;
  contribution_margin_ratio_pct: string;
  breakeven_units: string;
  breakeven_revenue: string;
  planned_result: string | null;
}

export interface BrandTheme {
  version: string;
  brand_name: string;
  slogan: string;
  primary_color: string;
  accent_color: string;
  sidebar_bg: string;
  sidebar_active_bg: string;
  font_family: string;
  logo_data_url: string;
  source_website?: string;
}

export type RecurringOperationType =
  | "EquipmentRental"
  | "SoftwareSaas"
  | "RecurringService";

export type RecurringCalculationMode =
  | { DiscoverMonthlyPrice: { target_margin_percent: string } }
  | { DiscoverMonthlyMargin: { monthly_price: string } };

export interface RecurringPricingInput {
  operation_type: RecurringOperationType;
  mode: RecurringCalculationMode;
  asset_investment_capex: string;
  residual_value: string;
  contract_months: number;
  monthly_maintenance_cost: string;
  monthly_cloud_or_license_cost: string;
  monthly_other_fixed_cost: string;
  variable_expense_pct: string;
  variable_expense_fixed: string;
  taxes: TaxComponentInput[];
}

export interface RecurringPricingResult {
  monthly_depreciation: string;
  monthly_opex_total: string;
  monthly_price_base: string;
  monthly_taxes_total: string;
  monthly_variable_expenses: string;
  monthly_net_profit: string;
  monthly_margin_percent: string;
  monthly_net_cashflow: string;
  equipment_payback_months: string | null;
  contract_total_revenue: string;
  contract_total_profit: string;
  contract_roi_percent: string;
  tax_guidance_note: string;
}
