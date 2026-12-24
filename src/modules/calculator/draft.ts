import type {
  AppSettings,
  TargetMarginBasis,
  TaxComponentInput,
  VariableExpenseItem,
} from "../../types/pricing";

export type ModeKey = "discover_price" | "discover_margin" | "by_markup" | "reverse";

export interface CalculatorDraft {
  productId: number | null;
  productName: string;
  sku: string;
  modeKey: ModeKey;
  targetMarginPercent: string;
  targetMarginBasis: TargetMarginBasis;
  informedSellingPrice: string;
  markupType: "multiplier" | "percent";
  markupValue: string;

  useOverrideCost: boolean;
  overrideTotalCost: string;
  purchaseValue: string;
  purchaseFreight: string;
  insurance: string;
  acquisitionExpenses: string;
  ipiOnPurchase: string;
  ipiRecoverable: boolean;
  icmsStOnPurchase: string;
  icmsStRecoverable: boolean;
  otherNonRecoverable: string;
  discountsObtained: string;
  additionalCosts: string;
  explicitCredits: string;

  variableExpenses: VariableExpenseItem[];
  fixedMethod: "none" | "fixed_unit" | "percent_sale" | "by_sales_vol" | "by_prod_vol";
  fixedUnitValue: string;
  fixedPercentSale: string;
  fixedPoolTotal: string;
  fixedVolume: string;

  taxes: TaxComponentInput[];
}

export function createDefaultDraft(settings: AppSettings): CalculatorDraft {
  return {
    productId: null,
    productName: "",
    sku: "",
    modeKey: "discover_price",
    targetMarginPercent: settings.default_margin || "20",
    targetMarginBasis: "OperationalNetMargin",
    informedSellingPrice: "100",
    markupType: "multiplier",
    markupValue: settings.default_markup || "2.0",

    useOverrideCost: false,
    overrideTotalCost: "",
    purchaseValue: "80",
    purchaseFreight: "",
    insurance: "",
    acquisitionExpenses: "",
    ipiOnPurchase: "",
    ipiRecoverable: false,
    icmsStOnPurchase: "",
    icmsStRecoverable: false,
    otherNonRecoverable: "",
    discountsObtained: "",
    additionalCosts: "",
    explicitCredits: "",

    variableExpenses: [
      {
        name: "Comissão de vendedor",
        value_type: "Percentage",
        value: "",
        base: "GrossSalePrice",
        active: true,
      },
      {
        name: "Taxa de cartão",
        value_type: "Percentage",
        value: "",
        base: "GrossSalePrice",
        active: true,
      },
      {
        name: "Embalagem / Frete entrega",
        value_type: "FixedCurrency",
        value: "",
        base: "GrossSalePrice",
        active: true,
      },
    ],
    fixedMethod: "none",
    fixedUnitValue: "",
    fixedPercentSale: "",
    fixedPoolTotal: "",
    fixedVolume: "100",
    taxes: [
      {
        name: "Tributo sobre venda (ex: Simples / ICMS)",
        rate_percent: null,
        fixed_amount: null,
        calculation_type: "InsideGrossPrice",
        scope: "OnOperation",
        active: true,
      },
    ],
  };
}
