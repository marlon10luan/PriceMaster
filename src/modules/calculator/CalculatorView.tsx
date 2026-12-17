import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  Calculator,
  CheckCircle2,
  Plus,
  RotateCcw,
  Save,
  Trash2,
} from "lucide-react";
import { calculatePricing, saveCalculationHistory } from "../../services/tauriApi";
import { RecurringCalculatorPanel } from "./RecurringCalculatorPanel";
import type {
  AppSettings,
  CalculationMode,
  CalculationResult,
  FixedCostAllocationMethod,
  PricingInput,
  ProductRecord,
  TargetMarginBasis,
  TaxCalculationType,
  TaxComponentInput,
  VariableBase,
  VariableExpenseItem,
} from "../../types/pricing";

type ModeKey = "discover_price" | "discover_margin" | "by_markup" | "reverse";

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

function cleanNum(v: string): string | null {
  const trimmed = v.trim().replace(",", ".");
  if (trimmed === "") return null;
  return trimmed;
}

function formatBRL(value: string, decimals = 2): string {
  const num = Number(value);
  if (Number.isNaN(num)) return `R$ ${value}`;
  return num.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function formatPct(value: string): string {
  const num = Number(value);
  if (Number.isNaN(num)) return `${value}%`;
  return `${num.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;
}

interface Props {
  settings: AppSettings;
  uiMode: "simplified" | "advanced";
  draft: CalculatorDraft;
  setDraft: React.Dispatch<React.SetStateAction<CalculatorDraft>>;
  products: ProductRecord[];
  onSavedHistory: () => void;
}

export const CalculatorView: React.FC<Props> = ({
  settings,
  uiMode,
  draft,
  setDraft,
  products,
  onSavedHistory,
}) => {
  const [operationScope, setOperationScope] = useState<"sale" | "recurring">("sale");
  const [result, setResult] = useState<CalculationResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);

  const buildPricingInput = (d: CalculatorDraft): PricingInput => {
    let mode: CalculationMode;
    if (d.modeKey === "discover_price") {
      mode = {
        DiscoverSellingPrice: {
          target_margin_percent: cleanNum(d.targetMarginPercent) ?? "0",
          margin_basis: d.targetMarginBasis,
        },
      };
    } else if (d.modeKey === "discover_margin") {
      mode = {
        DiscoverMargin: {
          selling_price: cleanNum(d.informedSellingPrice) ?? "0",
        },
      };
    } else if (d.modeKey === "by_markup") {
      mode = {
        PriceByMarkup: {
          markup:
            d.markupType === "multiplier"
              ? { Multiplier: cleanNum(d.markupValue) ?? "1" }
              : { PercentageOverCost: cleanNum(d.markupValue) ?? "0" },
        },
      };
    } else {
      mode = {
        ReverseCalculator: {
          selling_price: cleanNum(d.informedSellingPrice) ?? "0",
        },
      };
    }

    let fixed_allocation: FixedCostAllocationMethod = "None";
    if (d.fixedMethod === "fixed_unit") {
      fixed_allocation = { FixedPerUnit: cleanNum(d.fixedUnitValue) ?? "0" };
    } else if (d.fixedMethod === "percent_sale") {
      fixed_allocation = { PercentOfSale: cleanNum(d.fixedPercentSale) ?? "0" };
    } else if (d.fixedMethod === "by_sales_vol") {
      fixed_allocation = {
        BySalesVolume: {
          total_fixed_pool: cleanNum(d.fixedPoolTotal) ?? "0",
          sales_volume: cleanNum(d.fixedVolume) ?? "1",
        },
      };
    } else if (d.fixedMethod === "by_prod_vol") {
      fixed_allocation = {
        ByProductionVolume: {
          total_fixed_pool: cleanNum(d.fixedPoolTotal) ?? "0",
          production_volume: cleanNum(d.fixedVolume) ?? "1",
        },
      };
    }

    return {
      mode,
      acquisition: {
        override_total_cost: d.useOverrideCost ? cleanNum(d.overrideTotalCost) : null,
        purchase_value: cleanNum(d.purchaseValue),
        purchase_freight: cleanNum(d.purchaseFreight),
        insurance: cleanNum(d.insurance),
        acquisition_expenses: cleanNum(d.acquisitionExpenses),
        ipi_on_purchase: cleanNum(d.ipiOnPurchase),
        ipi_recoverable: d.ipiRecoverable,
        icms_st_on_purchase: cleanNum(d.icmsStOnPurchase),
        icms_st_recoverable: d.icmsStRecoverable,
        other_non_recoverable_expenses: cleanNum(d.otherNonRecoverable),
        discounts_obtained: cleanNum(d.discountsObtained),
        additional_costs: cleanNum(d.additionalCosts),
        explicit_recoverable_tax_credits: cleanNum(d.explicitCredits),
        custom_items: [],
      },
      variable_expenses: d.variableExpenses.map((v) => ({
        ...v,
        value: v.value ? cleanNum(v.value) : null,
      })),
      fixed_expenses_pool: [],
      fixed_allocation,
      taxes: d.taxes.map((t) => ({
        ...t,
        rate_percent: t.rate_percent !== null ? cleanNum(t.rate_percent) : null,
        fixed_amount: t.fixed_amount !== null ? cleanNum(t.fixed_amount) : null,
      })),
      currency_decimals: settings.currency_decimals ?? 2,
    };
  };

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      try {
        const input = buildPricingInput(draft);
        const res = await calculatePricing(input);
        if (!cancelled) {
          setResult(res);
          setError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setError(typeof err === "string" ? err : String(err));
        }
      }
    };
    run();
    return () => {
      cancelled = true;
    };
  }, [draft, settings.currency_decimals]);

  const handleLoadProduct = (idStr: string) => {
    if (!idStr) {
      setDraft((d) => ({ ...d, productId: null }));
      return;
    }
    const prod = products.find((p) => String(p.id) === idStr);
    if (!prod) return;
    setDraft((d) => ({
      ...d,
      productId: prod.id ?? null,
      productName: prod.name,
      sku: prod.sku,
      purchaseValue: prod.purchase_cost || d.purchaseValue,
      additionalCosts: prod.other_costs || "",
      targetMarginPercent: prod.desired_margin || d.targetMarginPercent,
      informedSellingPrice: prod.current_price || d.informedSellingPrice,
    }));
  };

  const handleSaveHistory = async () => {
    if (!result) return;
    const modeLabelMap: Record<ModeKey, string> = {
      discover_price: "Descobrir Preço",
      discover_margin: "Descobrir Margem",
      by_markup: "Preço por Markup",
      reverse: "Calculadora Reversa",
    };
    await saveCalculationHistory({
      created_at: new Date().toISOString(),
      product_id: draft.productId,
      product_name: draft.productName.trim() || "Cálculo avulso",
      mode_label: modeLabelMap[draft.modeKey],
      effective_cost: result.effective_acquisition_cost,
      selling_price_base: result.selling_price_base,
      final_price: result.final_price_with_outside_taxes,
      estimated_profit: result.estimated_net_profit,
      profit_margin_percent: result.profit_margin_percent,
      markup_multiplier: result.markup_multiplier,
      tax_regime: settings.tax_regime,
      tax_scenario: "Manual / Atual",
      input_json: JSON.stringify(draft),
      result_json: JSON.stringify(result),
    });
    setSaveNotice("Cálculo salvo no histórico local (SQLite).");
    onSavedHistory();
    setTimeout(() => setSaveNotice(null), 3000);
  };

  const decimals = settings.currency_decimals ?? 2;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      {/* Tipo de Operação: Venda vs. Locação / Software / Recorrência */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 10 }}>
        <div className="segmented">
          <button
            className={operationScope === "sale" ? "active" : ""}
            onClick={() => setOperationScope("sale")}
          >
            Venda de Produto
          </button>
          <button
            className={operationScope === "recurring" ? "active" : ""}
            onClick={() => setOperationScope("recurring")}
          >
            Locação / Software / Recorrência
          </button>
        </div>
      </div>

      {operationScope === "recurring" ? (
        <RecurringCalculatorPanel settings={settings} onSavedHistory={onSavedHistory} />
      ) : (
        <>
      {/* Seletor de Modalidade + Ações */}
      <div
        className="card"
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
        }}
      >
        <div className="segmented">
          <button
            className={draft.modeKey === "discover_price" ? "active" : ""}
            onClick={() => setDraft((d) => ({ ...d, modeKey: "discover_price" }))}
          >
            A. Descobrir Preço
          </button>
          <button
            className={draft.modeKey === "discover_margin" ? "active" : ""}
            onClick={() => setDraft((d) => ({ ...d, modeKey: "discover_margin" }))}
          >
            B. Descobrir Margem
          </button>
          <button
            className={draft.modeKey === "by_markup" ? "active" : ""}
            onClick={() => setDraft((d) => ({ ...d, modeKey: "by_markup" }))}
          >
            C. Preço por Markup
          </button>
          <button
            className={draft.modeKey === "reverse" ? "active" : ""}
            onClick={() => setDraft((d) => ({ ...d, modeKey: "reverse" }))}
          >
            D. Calculadora Reversa
          </button>
        </div>

        <div style={{ display: "flex", gap: 8 }}>
          <button
            className="btn btn-secondary"
            onClick={() => setDraft(createDefaultDraft(settings))}
            title="Limpar campos"
          >
            <RotateCcw size={15} /> Limpar
          </button>
          <button className="btn btn-primary" onClick={handleSaveHistory} disabled={!result}>
            <Save size={15} /> Salvar no Histórico
          </button>
        </div>
      </div>

      {saveNotice && (
        <div className="alert alert-success">
          <CheckCircle2 size={16} />
          <span>{saveNotice}</span>
        </div>
      )}

      {error && (
        <div className="alert alert-error">
          <AlertTriangle size={16} />
          <span>{error}</span>
        </div>
      )}

      <div className="calc-layout">
        {/* COLUNA ESQUERDA: ENTRADAS */}
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {/* Identificação do Produto */}
          <div className="card">
            <div className="card-title">
              <span>1. Produto & Parâmetro da Modalidade</span>
            </div>
            <div className="grid-3">
              <div className="field">
                <label>Produto cadastrado (opcional)</label>
                <select
                  value={draft.productId ?? ""}
                  onChange={(e) => handleLoadProduct(e.target.value)}
                >
                  <option value="">— Cálculo avulso —</option>
                  {products.map((p) => (
                    <option key={p.id} value={String(p.id)}>
                      {p.name} {p.sku ? `(${p.sku})` : ""}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Nome do produto</label>
                <input
                  value={draft.productName}
                  onChange={(e) => setDraft((d) => ({ ...d, productName: e.target.value }))}
                  placeholder="Ex: Camiseta Algodão Premium"
                />
              </div>
              <div className="field">
                <label>SKU (opcional)</label>
                <input
                  value={draft.sku}
                  onChange={(e) => setDraft((d) => ({ ...d, sku: e.target.value }))}
                  placeholder="Ex: CAM-001"
                />
              </div>
            </div>

            <div className="grid-2" style={{ marginTop: 12 }}>
              {draft.modeKey === "discover_price" && (
                <>
                  <div className="field">
                    <label>Margem de lucro desejada (%)</label>
                    <input
                      type="text"
                      value={draft.targetMarginPercent}
                      onChange={(e) =>
                        setDraft((d) => ({ ...d, targetMarginPercent: e.target.value }))
                      }
                      placeholder="Ex: 20"
                    />
                  </div>
                  {uiMode === "advanced" && (
                    <div className="field">
                      <label>Base da margem desejada</label>
                      <select
                        value={draft.targetMarginBasis}
                        onChange={(e) =>
                          setDraft((d) => ({
                            ...d,
                            targetMarginBasis: e.target.value as TargetMarginBasis,
                          }))
                        }
                      >
                        <option value="OperationalNetMargin">
                          Margem Líquida Operacional (após fixas)
                        </option>
                        <option value="ContributionMargin">
                          Margem de Contribuição (antes das fixas)
                        </option>
                      </select>
                    </div>
                  )}
                </>
              )}

              {(draft.modeKey === "discover_margin" || draft.modeKey === "reverse") && (
                <div className="field">
                  <label>Preço de venda praticado (R$)</label>
                  <input
                    type="text"
                    value={draft.informedSellingPrice}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, informedSellingPrice: e.target.value }))
                    }
                    placeholder="Ex: 100.00"
                  />
                </div>
              )}

              {draft.modeKey === "by_markup" && (
                <>
                  <div className="field">
                    <label>Tipo de Markup</label>
                    <select
                      value={draft.markupType}
                      onChange={(e) =>
                        setDraft((d) => ({
                          ...d,
                          markupType: e.target.value as "multiplier" | "percent",
                        }))
                      }
                    >
                      <option value="multiplier">Multiplicador (ex: 2.0x)</option>
                      <option value="percent">Percentual sobre custo (ex: 100%)</option>
                    </select>
                  </div>
                  <div className="field">
                    <label>
                      {draft.markupType === "multiplier"
                        ? "Markup multiplicador"
                        : "Markup sobre o custo (%)"}
                    </label>
                    <input
                      type="text"
                      value={draft.markupValue}
                      onChange={(e) => setDraft((d) => ({ ...d, markupValue: e.target.value }))}
                    />
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Custos de Aquisição */}
          <div className="card">
            <div className="card-title">
              <span>2. Custos de Aquisição</span>
              <label className="checkbox-inline">
                <input
                  type="checkbox"
                  checked={draft.useOverrideCost}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, useOverrideCost: e.target.checked }))
                  }
                />
                Informar custo total direto
              </label>
            </div>

            {draft.useOverrideCost ? (
              <div className="grid-2">
                <div className="field">
                  <label>Custo total de aquisição (R$)</label>
                  <input
                    value={draft.overrideTotalCost}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, overrideTotalCost: e.target.value }))
                    }
                    placeholder="0,00"
                  />
                </div>
                <div className="field">
                  <label>Créditos tributários recuperáveis (R$)</label>
                  <input
                    value={draft.explicitCredits}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, explicitCredits: e.target.value }))
                    }
                    placeholder="0,00"
                  />
                </div>
              </div>
            ) : (
              <>
                <div className="grid-3">
                  <div className="field">
                    <label>Valor de compra (R$)</label>
                    <input
                      value={draft.purchaseValue}
                      onChange={(e) =>
                        setDraft((d) => ({ ...d, purchaseValue: e.target.value }))
                      }
                      placeholder="0,00"
                    />
                  </div>
                  <div className="field">
                    <label>Frete de compra (R$)</label>
                    <input
                      value={draft.purchaseFreight}
                      onChange={(e) =>
                        setDraft((d) => ({ ...d, purchaseFreight: e.target.value }))
                      }
                      placeholder="0,00"
                    />
                  </div>
                  <div className="field">
                    <label>Descontos obtidos (R$)</label>
                    <input
                      value={draft.discountsObtained}
                      onChange={(e) =>
                        setDraft((d) => ({ ...d, discountsObtained: e.target.value }))
                      }
                      placeholder="0,00"
                    />
                  </div>
                </div>

                {uiMode === "advanced" && (
                  <div className="grid-3" style={{ marginTop: 12 }}>
                    <div className="field">
                      <label>Seguro (R$)</label>
                      <input
                        value={draft.insurance}
                        onChange={(e) => setDraft((d) => ({ ...d, insurance: e.target.value }))}
                        placeholder="0,00"
                      />
                    </div>
                    <div className="field">
                      <label>Despesas de aquisição (R$)</label>
                      <input
                        value={draft.acquisitionExpenses}
                        onChange={(e) =>
                          setDraft((d) => ({ ...d, acquisitionExpenses: e.target.value }))
                        }
                        placeholder="0,00"
                      />
                    </div>
                    <div className="field">
                      <label>Custos adicionais (R$)</label>
                      <input
                        value={draft.additionalCosts}
                        onChange={(e) =>
                          setDraft((d) => ({ ...d, additionalCosts: e.target.value }))
                        }
                        placeholder="0,00"
                      />
                    </div>
                    <div className="field">
                      <label>IPI na aquisição (R$)</label>
                      <input
                        value={draft.ipiOnPurchase}
                        onChange={(e) =>
                          setDraft((d) => ({ ...d, ipiOnPurchase: e.target.value }))
                        }
                        placeholder="0,00"
                      />
                      <label className="checkbox-inline" style={{ marginTop: 4 }}>
                        <input
                          type="checkbox"
                          checked={draft.ipiRecoverable}
                          onChange={(e) =>
                            setDraft((d) => ({ ...d, ipiRecoverable: e.target.checked }))
                          }
                        />
                        IPI recuperável (crédito)
                      </label>
                    </div>
                    <div className="field">
                      <label>ICMS-ST na aquisição (R$)</label>
                      <input
                        value={draft.icmsStOnPurchase}
                        onChange={(e) =>
                          setDraft((d) => ({ ...d, icmsStOnPurchase: e.target.value }))
                        }
                        placeholder="0,00"
                      />
                      <label className="checkbox-inline" style={{ marginTop: 4 }}>
                        <input
                          type="checkbox"
                          checked={draft.icmsStRecoverable}
                          onChange={(e) =>
                            setDraft((d) => ({ ...d, icmsStRecoverable: e.target.checked }))
                          }
                        />
                        ICMS-ST recuperável
                      </label>
                    </div>
                    <div className="field">
                      <label>Créditos tributários explícitos (R$)</label>
                      <input
                        value={draft.explicitCredits}
                        onChange={(e) =>
                          setDraft((d) => ({ ...d, explicitCredits: e.target.value }))
                        }
                        placeholder="0,00"
                      />
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Despesas Variáveis */}
          <div className="card">
            <div className="card-title">
              <span>3. Despesas Variáveis</span>
              <button
                className="btn btn-secondary"
                onClick={() =>
                  setDraft((d) => ({
                    ...d,
                    variableExpenses: [
                      ...d.variableExpenses,
                      {
                        name: "Nova despesa variável",
                        value_type: "Percentage",
                        value: "",
                        base: "GrossSalePrice",
                        active: true,
                      },
                    ],
                  }))
                }
              >
                <Plus size={14} /> Adicionar
              </button>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {draft.variableExpenses.map((item, idx) => (
                <div
                  key={idx}
                  style={{
                    display: "grid",
                    gridTemplateColumns:
                      uiMode === "advanced"
                        ? "auto 1.5fr 110px 100px 140px auto"
                        : "auto 1.5fr 110px 110px auto",
                    gap: 8,
                    alignItems: "center",
                  }}
                >
                  <input
                    type="checkbox"
                    checked={item.active}
                    onChange={(e) => {
                      const next = [...draft.variableExpenses];
                      next[idx] = { ...item, active: e.target.checked };
                      setDraft((d) => ({ ...d, variableExpenses: next }));
                    }}
                  />
                  <input
                    className="field-inline"
                    style={{
                      padding: "7px 9px",
                      borderRadius: 7,
                      border: "1px solid var(--border-strong)",
                      background: "var(--bg-surface)",
                      color: "var(--text-primary)",
                    }}
                    value={item.name}
                    onChange={(e) => {
                      const next = [...draft.variableExpenses];
                      next[idx] = { ...item, name: e.target.value };
                      setDraft((d) => ({ ...d, variableExpenses: next }));
                    }}
                  />
                  <select
                    style={{
                      padding: "7px 8px",
                      borderRadius: 7,
                      border: "1px solid var(--border-strong)",
                      background: "var(--bg-surface)",
                      color: "var(--text-primary)",
                    }}
                    value={item.value_type}
                    onChange={(e) => {
                      const next = [...draft.variableExpenses];
                      next[idx] = {
                        ...item,
                        value_type: e.target.value as "FixedCurrency" | "Percentage",
                      };
                      setDraft((d) => ({ ...d, variableExpenses: next }));
                    }}
                  >
                    <option value="Percentage">% Venda</option>
                    <option value="FixedCurrency">R$ Fixo</option>
                  </select>
                  <input
                    style={{
                      padding: "7px 9px",
                      borderRadius: 7,
                      border: "1px solid var(--border-strong)",
                      background: "var(--bg-surface)",
                      color: "var(--text-primary)",
                    }}
                    placeholder="0"
                    value={item.value ?? ""}
                    onChange={(e) => {
                      const next = [...draft.variableExpenses];
                      next[idx] = { ...item, value: e.target.value };
                      setDraft((d) => ({ ...d, variableExpenses: next }));
                    }}
                  />
                  {uiMode === "advanced" && (
                    <select
                      style={{
                        padding: "7px 8px",
                        borderRadius: 7,
                        border: "1px solid var(--border-strong)",
                        background: "var(--bg-surface)",
                        color: "var(--text-primary)",
                      }}
                      disabled={item.value_type === "FixedCurrency"}
                      value={item.base}
                      onChange={(e) => {
                        const next = [...draft.variableExpenses];
                        next[idx] = { ...item, base: e.target.value as VariableBase };
                        setDraft((d) => ({ ...d, variableExpenses: next }));
                      }}
                    >
                      <option value="GrossSalePrice">Sobre Venda Bruta</option>
                      <option value="NetSaleRevenue">Sobre Rec. Líquida</option>
                      <option value="AcquisitionCost">Sobre Custo</option>
                    </select>
                  )}
                  <button
                    className="btn btn-danger"
                    style={{ padding: "6px 8px" }}
                    onClick={() => {
                      const next = draft.variableExpenses.filter((_, i) => i !== idx);
                      setDraft((d) => ({ ...d, variableExpenses: next }));
                    }}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Despesas Fixas & Tributos */}
          <div className="grid-2">
            <div className="card">
              <div className="card-title">
                <span>4. Despesas Fixas (Rateio)</span>
              </div>
              <div className="field">
                <label>Critério de rateio</label>
                <select
                  value={draft.fixedMethod}
                  onChange={(e) =>
                    setDraft((d) => ({
                      ...d,
                      fixedMethod: e.target.value as CalculatorDraft["fixedMethod"],
                    }))
                  }
                >
                  <option value="none">Não ratear despesas fixas</option>
                  <option value="fixed_unit">Valor fixo por unidade (R$)</option>
                  <option value="percent_sale">Percentual sobre a venda (%)</option>
                  {uiMode === "advanced" && (
                    <>
                      <option value="by_sales_vol">Ratear pelo volume de vendas</option>
                      <option value="by_prod_vol">Ratear pelo volume produzido</option>
                    </>
                  )}
                </select>
              </div>
              {draft.fixedMethod === "fixed_unit" && (
                <div className="field" style={{ marginTop: 10 }}>
                  <label>Despesa fixa por unidade (R$)</label>
                  <input
                    value={draft.fixedUnitValue}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, fixedUnitValue: e.target.value }))
                    }
                    placeholder="0,00"
                  />
                </div>
              )}
              {draft.fixedMethod === "percent_sale" && (
                <div className="field" style={{ marginTop: 10 }}>
                  <label>Percentual de despesa fixa (%)</label>
                  <input
                    value={draft.fixedPercentSale}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, fixedPercentSale: e.target.value }))
                    }
                    placeholder="0,00"
                  />
                </div>
              )}
              {(draft.fixedMethod === "by_sales_vol" ||
                draft.fixedMethod === "by_prod_vol") && (
                <div className="grid-2" style={{ marginTop: 10 }}>
                  <div className="field">
                    <label>Total despesas fixas (R$)</label>
                    <input
                      value={draft.fixedPoolTotal}
                      onChange={(e) =>
                        setDraft((d) => ({ ...d, fixedPoolTotal: e.target.value }))
                      }
                    />
                  </div>
                  <div className="field">
                    <label>Volume (un.)</label>
                    <input
                      value={draft.fixedVolume}
                      onChange={(e) =>
                        setDraft((d) => ({ ...d, fixedVolume: e.target.value }))
                      }
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="card">
              <div className="card-title">
                <span>5. Tributos na Venda</span>
                <button
                  className="btn btn-secondary"
                  onClick={() =>
                    setDraft((d) => ({
                      ...d,
                      taxes: [
                        ...d.taxes,
                        {
                          name: "Novo tributo",
                          rate_percent: null,
                          fixed_amount: null,
                          calculation_type: "InsideGrossPrice",
                          scope: "OnOperation",
                          active: true,
                        },
                      ],
                    }))
                  }
                >
                  <Plus size={14} /> Tributo
                </button>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {draft.taxes.map((t, idx) => (
                  <div
                    key={idx}
                    style={{
                      display: "grid",
                      gridTemplateColumns:
                        uiMode === "advanced"
                          ? "auto 1.3fr 85px 125px auto"
                          : "auto 1.3fr 90px auto",
                      gap: 6,
                      alignItems: "center",
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={t.active}
                      onChange={(e) => {
                        const next = [...draft.taxes];
                        next[idx] = { ...t, active: e.target.checked };
                        setDraft((d) => ({ ...d, taxes: next }));
                      }}
                    />
                    <input
                      style={{
                        padding: "7px 8px",
                        borderRadius: 7,
                        border: "1px solid var(--border-strong)",
                        background: "var(--bg-surface)",
                        color: "var(--text-primary)",
                      }}
                      value={t.name}
                      onChange={(e) => {
                        const next = [...draft.taxes];
                        next[idx] = { ...t, name: e.target.value };
                        setDraft((d) => ({ ...d, taxes: next }));
                      }}
                    />
                    <input
                      style={{
                        padding: "7px 8px",
                        borderRadius: 7,
                        border: "1px solid var(--border-strong)",
                        background: "var(--bg-surface)",
                        color: "var(--text-primary)",
                      }}
                      placeholder="%"
                      value={t.rate_percent ?? ""}
                      onChange={(e) => {
                        const val = e.target.value;
                        const next = [...draft.taxes];
                        next[idx] = {
                          ...t,
                          rate_percent: val.trim() === "" ? null : val,
                        };
                        setDraft((d) => ({ ...d, taxes: next }));
                      }}
                    />
                    {uiMode === "advanced" && (
                      <select
                        style={{
                          padding: "7px 6px",
                          borderRadius: 7,
                          border: "1px solid var(--border-strong)",
                          background: "var(--bg-surface)",
                          color: "var(--text-primary)",
                        }}
                        value={t.calculation_type}
                        onChange={(e) => {
                          const next = [...draft.taxes];
                          next[idx] = {
                            ...t,
                            calculation_type: e.target.value as TaxCalculationType,
                          };
                          setDraft((d) => ({ ...d, taxes: next }));
                        }}
                      >
                        <option value="InsideGrossPrice">Por dentro</option>
                        <option value="OutsideAddedToPrice">Por fora</option>
                        <option value="OnProfit">Sobre lucro</option>
                      </select>
                    )}
                    <button
                      className="btn btn-danger"
                      style={{ padding: "6px 8px" }}
                      onClick={() => {
                        const next = draft.taxes.filter((_, i) => i !== idx);
                        setDraft((d) => ({ ...d, taxes: next }));
                      }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* COLUNA DIREITA: RESULTADOS EM TEMPO REAL */}
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div className="card">
            <div className="card-title">
              <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <Calculator size={17} /> Resultado da Formação de Preço
              </span>
            </div>

            {result ? (
              <>
                {result.summary.taxes_with_uninformed_rate.length > 0 && (
                  <div className="alert alert-warning" style={{ marginBottom: 12 }}>
                    <AlertTriangle size={16} />
                    <span>
                      Alíquota não preenchida para:{" "}
                      <strong>
                        {result.summary.taxes_with_uninformed_rate.join(", ")}
                      </strong>
                      . O motor não presume alíquotas; informe o percentual ou configure na
                      próxima etapa tributária.
                    </span>
                  </div>
                )}

                <div className="grid-2" style={{ gap: 10 }}>
                  <div className="kpi-card">
                    <div className="kpi-label">Preço de Venda Base</div>
                    <div className="kpi-value">
                      {formatBRL(result.selling_price_base, decimals)}
                    </div>
                    {Number(result.outside_taxes_total) > 0 && (
                      <div className="kpi-sub">
                        C/ tributos por fora:{" "}
                        <strong>
                          {formatBRL(result.final_price_with_outside_taxes, decimals)}
                        </strong>
                      </div>
                    )}
                  </div>

                  <div className="kpi-card">
                    <div className="kpi-label">Lucro Líquido Estimado</div>
                    <div
                      className={`kpi-value ${
                        Number(result.estimated_net_profit) > 0
                          ? "positive"
                          : Number(result.estimated_net_profit) < 0
                            ? "negative"
                            : ""
                      }`}
                    >
                      {formatBRL(result.estimated_net_profit, decimals)}
                    </div>
                    <div className="kpi-sub">
                      Margem: <strong>{formatPct(result.profit_margin_percent)}</strong>
                    </div>
                  </div>

                  <div className="kpi-card">
                    <div className="kpi-label">Margem de Contribuição</div>
                    <div className="kpi-value">
                      {formatBRL(result.contribution_margin, decimals)}
                    </div>
                    <div className="kpi-sub">
                      {formatPct(result.contribution_margin_percent)} sobre a venda
                    </div>
                  </div>

                  <div className="kpi-card">
                    <div className="kpi-label">Markup Aplicado</div>
                    <div className="kpi-value">{result.markup_multiplier}x</div>
                    <div className="kpi-sub">
                      +{formatPct(result.markup_percent_over_cost)} s/ custo | Divisor{" "}
                      {result.markup_divisor}
                    </div>
                  </div>
                </div>

                {/* Tabela DRE Unitária */}
                <div className="table-wrap" style={{ marginTop: 14 }}>
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Componente</th>
                        <th style={{ textAlign: "right" }}>Valor (R$)</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td>Receita Bruta de Venda</td>
                        <td style={{ textAlign: "right", fontWeight: 700 }}>
                          {formatBRL(result.selling_price_base, decimals)}
                        </td>
                      </tr>
                      <tr>
                        <td>(-) Tributos por dentro</td>
                        <td style={{ textAlign: "right", color: "var(--negative)" }}>
                          -{formatBRL(result.inside_taxes_total, decimals)}
                        </td>
                      </tr>
                      <tr>
                        <td>(=) Receita Líquida</td>
                        <td style={{ textAlign: "right" }}>
                          {formatBRL(result.net_revenue, decimals)}
                        </td>
                      </tr>
                      <tr>
                        <td>(-) Custo Efetivo de Aquisição</td>
                        <td style={{ textAlign: "right", color: "var(--negative)" }}>
                          -{formatBRL(result.effective_acquisition_cost, decimals)}
                        </td>
                      </tr>
                      <tr>
                        <td>(-) Despesas Variáveis</td>
                        <td style={{ textAlign: "right", color: "var(--negative)" }}>
                          -{formatBRL(result.variable_expenses_total, decimals)}
                        </td>
                      </tr>
                      <tr>
                        <td>
                          <strong>(=) Margem de Contribuição</strong>
                        </td>
                        <td style={{ textAlign: "right", fontWeight: 700 }}>
                          {formatBRL(result.contribution_margin, decimals)} (
                          {formatPct(result.contribution_margin_percent)})
                        </td>
                      </tr>
                      <tr>
                        <td>(-) Despesas Fixas Rateadas</td>
                        <td style={{ textAlign: "right", color: "var(--negative)" }}>
                          -{formatBRL(result.allocated_fixed_cost, decimals)}
                        </td>
                      </tr>
                      {Number(result.profit_taxes_total) > 0 && (
                        <tr>
                          <td>(-) Tributos sobre o Lucro</td>
                          <td style={{ textAlign: "right", color: "var(--negative)" }}>
                            -{formatBRL(result.profit_taxes_total, decimals)}
                          </td>
                        </tr>
                      )}
                      <tr>
                        <td>
                          <strong>(=) Resultado Operacional / Lucro</strong>
                        </td>
                        <td
                          style={{
                            textAlign: "right",
                            fontWeight: 800,
                            color:
                              Number(result.estimated_net_profit) >= 0
                                ? "var(--positive)"
                                : "var(--negative)",
                          }}
                        >
                          {formatBRL(result.estimated_net_profit, decimals)} (
                          {formatPct(result.profit_margin_percent)})
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </>
            ) : (
              <p style={{ color: "var(--text-muted)" }}>
                Preencha os dados para visualizar o cálculo.
              </p>
            )}
          </div>
        </div>
      </div>
        </>
      )}
    </div>
  );
};
