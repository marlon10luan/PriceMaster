import { invoke } from "@tauri-apps/api/core";
import type {
  AppSettings,
  BreakevenInput,
  BreakevenResult,
  CalculationHistoryRecord,
  CalculationResult,
  ComparisonMetrics,
  ComparisonStrategy,
  FiscalBaseMetadata,
  FiscalIdentificationResult,
  FiscalRuleEntry,
  FixedCostAllocationMethod,
  OperationContext,
  PaybackInput,
  PaybackResult,
  PricingInput,
  ProductLookupQuery,
  ProductRecord,
  RecurringPricingInput,
  RecurringPricingResult,
  ReformParametersConfig,
  ResolvedTaxPlan,
  RoiInput,
  RoiResult,
  TaxProfileConfig,
  VariableExpenseItem,
  YearlyEvolutionPoint,
} from "../types/pricing";

export async function calculatePricing(input: PricingInput): Promise<CalculationResult> {
  return invoke<CalculationResult>("cmd_calculate_pricing", { input });
}

export async function getSettings(): Promise<AppSettings> {
  return invoke<AppSettings>("cmd_get_settings");
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  return invoke<void>("cmd_save_settings", { settings });
}

export async function listProducts(search?: string): Promise<ProductRecord[]> {
  return invoke<ProductRecord[]>("cmd_list_products", { search: search ?? null });
}

export async function upsertProduct(product: ProductRecord): Promise<number> {
  return invoke<number>("cmd_upsert_product", { product });
}

export async function deleteProduct(id: number): Promise<void> {
  return invoke<void>("cmd_delete_product", { id });
}

export async function saveCalculationHistory(
  record: CalculationHistoryRecord
): Promise<number> {
  return invoke<number>("cmd_save_calculation_history", { record });
}

export async function listHistory(search?: string): Promise<CalculationHistoryRecord[]> {
  return invoke<CalculationHistoryRecord[]>("cmd_list_history", { search: search ?? null });
}

export async function deleteHistory(id: number): Promise<void> {
  return invoke<void>("cmd_delete_history", { id });
}

export async function getDbInfo(): Promise<string> {
  return invoke<string>("cmd_get_db_info");
}

export async function getTaxProfile(): Promise<TaxProfileConfig> {
  return invoke<TaxProfileConfig>("cmd_get_tax_profile");
}

export async function saveTaxProfile(config: TaxProfileConfig): Promise<void> {
  return invoke<void>("cmd_save_tax_profile", { config });
}

export async function resolveTaxPlan(
  config: TaxProfileConfig,
  eligiblePurchaseValue: string
): Promise<ResolvedTaxPlan> {
  return invoke<ResolvedTaxPlan>("cmd_resolve_tax_plan", {
    config,
    eligiblePurchaseValue,
  });
}

export async function identifyFiscalClassification(
  query: ProductLookupQuery,
  taxProfile: TaxProfileConfig,
  operation: OperationContext,
  eligiblePurchaseValue: string,
  userConfirmedNcm?: string | null
): Promise<FiscalIdentificationResult> {
  return invoke<FiscalIdentificationResult>("cmd_identify_fiscal_classification", {
    query,
    taxProfile,
    operation,
    eligiblePurchaseValue,
    userConfirmedNcm: userConfirmedNcm ?? null,
  });
}

export async function listFiscalRules(): Promise<FiscalRuleEntry[]> {
  return invoke<FiscalRuleEntry[]>("cmd_list_fiscal_rules");
}

export async function getFiscalBaseInfo(): Promise<FiscalBaseMetadata> {
  return invoke<FiscalBaseMetadata>("cmd_get_fiscal_base_info");
}

export async function importFiscalRulesJson(
  jsonPayload: string,
  versionLabel: string
): Promise<number> {
  return invoke<number>("cmd_import_fiscal_rules_json", {
    jsonPayload,
    versionLabel,
  });
}

export async function compareCurrentVsReform(params: {
  purchaseValue: string;
  variableExpenses: VariableExpenseItem[];
  fixedAllocation: FixedCostAllocationMethod;
  currentCfg: TaxProfileConfig;
  reformCfg: ReformParametersConfig;
  strategy: ComparisonStrategy;
  referenceSellingPrice: string;
  targetMarginPercent: string;
}): Promise<ComparisonMetrics> {
  return invoke<ComparisonMetrics>("cmd_compare_current_vs_reform", {
    purchaseValue: params.purchaseValue,
    variableExpenses: params.variableExpenses,
    fixedAllocation: params.fixedAllocation,
    currentCfg: params.currentCfg,
    reformCfg: params.reformCfg,
    strategy: params.strategy,
    referenceSellingPrice: params.referenceSellingPrice,
    targetMarginPercent: params.targetMarginPercent,
  });
}

export async function simulateTransitionTimeline(params: {
  purchaseValue: string;
  variableExpenses: VariableExpenseItem[];
  fixedAllocation: FixedCostAllocationMethod;
  currentCfg: TaxProfileConfig;
  reformCfg: ReformParametersConfig;
  strategy: ComparisonStrategy;
  referenceSellingPrice: string;
  targetMarginPercent: string;
}): Promise<YearlyEvolutionPoint[]> {
  return invoke<YearlyEvolutionPoint[]>("cmd_simulate_transition_timeline", {
    purchaseValue: params.purchaseValue,
    variableExpenses: params.variableExpenses,
    fixedAllocation: params.fixedAllocation,
    currentCfg: params.currentCfg,
    reformCfg: params.reformCfg,
    strategy: params.strategy,
    referenceSellingPrice: params.referenceSellingPrice,
    targetMarginPercent: params.targetMarginPercent,
  });
}

export async function calculateRoi(input: RoiInput): Promise<RoiResult> {
  return invoke<RoiResult>("cmd_calculate_roi", { input });
}

export async function calculatePayback(input: PaybackInput): Promise<PaybackResult> {
  return invoke<PaybackResult>("cmd_calculate_payback", { input });
}

export async function calculateBreakeven(
  input: BreakevenInput
): Promise<BreakevenResult> {
  return invoke<BreakevenResult>("cmd_calculate_breakeven", { input });
}

export async function calculateRecurringPricing(
  input: RecurringPricingInput
): Promise<RecurringPricingResult> {
  return invoke<RecurringPricingResult>("cmd_calculate_recurring", { input });
}

export async function exportBackupJson(): Promise<string> {
  return invoke<string>("cmd_export_backup");
}

export async function restoreBackupJson(backupJson: string): Promise<string> {
  return invoke<string>("cmd_restore_backup", { backupJson });
}

export async function getBrandTheme(): Promise<string | null> {
  return invoke<string | null>("cmd_get_brand_theme");
}

export async function saveBrandTheme(brandJson: string): Promise<void> {
  return invoke<void>("cmd_save_brand_theme", { brandJson });
}

export async function resetBrandTheme(): Promise<void> {
  return invoke<void>("cmd_reset_brand_theme");
}
