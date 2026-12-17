pub mod validation;
pub mod math_engine;
pub mod tax_engine;
pub mod fiscal_id;
pub mod reform_engine;
pub mod financial_engines;
pub mod recurring_engine;

pub use math_engine::{
    AcquisitionCostInput,
    CalculationMode,
    CalculationResult,
    CustomAcquisitionItem,
    FixedCostAllocationMethod,
    FixedExpenseItem,
    MarkupInput,
    PricingInput,
    TaxCalculationType,
    TaxComponentInput,
    TaxIncidenceScope,
    TargetMarginBasis,
    VariableBase,
    VariableExpenseItem,
    calculate_pricing,
};
pub use rust_decimal::Decimal;
pub use validation::{
    ValidationError,
    round_currency,
    round_percent,
    round_scale,
    validate_non_negative,
    validate_percent_0_to_100,
    validate_positive,
};
pub use tax_engine::{
    PresumidoActivity,
    ResolvedTaxPlan,
    SimplesAnexo,
    SimplesBracket,
    SimplesCalculationDetails,
    TaxProfileConfig,
    TaxRegime,
    resolve_tax_plan,
    resolve_tax_plan_str,
};
pub use fiscal_id::{
    ConfidenceLevel,
    CustomerType,
    FiscalCandidate,
    FiscalIdentificationResult,
    FiscalRuleEntry,
    OperationContext,
    OperationPurpose,
    ProductLookupQuery,
    default_brazilian_fiscal_rules,
    identify_fiscal_classification,
    identify_fiscal_classification_str,
};
pub use reform_engine::{
    ComparisonMetrics,
    ComparisonStrategy,
    ReformParametersConfig,
    ReformReductionProfile,
    TransitionWeights,
    YearlyEvolutionPoint,
    compare_current_vs_reform,
    get_transition_weights,
    simulate_transition_timeline,
};
pub use financial_engines::{
    BreakevenInput,
    BreakevenResult,
    PaybackInput,
    PaybackMonthPoint,
    PaybackResult,
    RoiInput,
    RoiMethodology,
    RoiResult,
    calculate_breakeven,
    calculate_payback,
    calculate_roi,
};
pub use recurring_engine::{
    RecurringCalculationMode,
    RecurringOperationType,
    RecurringPricingInput,
    RecurringPricingResult,
    calculate_recurring_pricing,
};
