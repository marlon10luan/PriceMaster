import React, { useEffect, useState } from "react";
import { Copy, Scale, Sliders, Trash2 } from "lucide-react";
import { calculateBreakeven, calculatePricing } from "../../services/tauriApi";
import type { BreakevenResult, CalculationResult } from "../../types/pricing";

interface ScenarioItem {
  id: string;
  name: string;
  purchaseCost: string;
  freight: string;
  variablePct: string;
  taxPct: string;
  targetMarginPct: string;
  result?: CalculationResult;
}

export const BreakevenSimulatorView: React.FC = () => {
  // Ponto de Equilíbrio
  const [fixedCosts, setFixedCosts] = useState("5000");
  const [unitPrice, setUnitPrice] = useState("100");
  const [unitVarCost, setUnitVarCost] = useState("60");
  const [plannedUnits, setPlannedUnits] = useState("150");
  const [beResult, setBeResult] = useState<BreakevenResult | null>(null);
  const [beErr, setBeErr] = useState<string | null>(null);

  // Simulador de Cenários
  const [scenarios, setScenarios] = useState<ScenarioItem[]>([
    {
      id: "base",
      name: "Cenário Base",
      purchaseCost: "50",
      freight: "5",
      variablePct: "10",
      taxPct: "8",
      targetMarginPct: "20",
    },
  ]);

  useEffect(() => {
    calculateBreakeven({
      total_fixed_costs: fixedCosts.trim().replace(",", ".") || "0",
      unit_selling_price: unitPrice.trim().replace(",", ".") || "0",
      unit_variable_cost_and_taxes: unitVarCost.trim().replace(",", ".") || "0",
      planned_units: plannedUnits.trim() ? plannedUnits.trim().replace(",", ".") : null,
    })
      .then((r) => {
        setBeResult(r);
        setBeErr(null);
      })
      .catch((e) => setBeErr(String(e)));
  }, [fixedCosts, unitPrice, unitVarCost, plannedUnits]);

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      const updated = await Promise.all(
        scenarios.map(async (sc) => {
          try {
            const res = await calculatePricing({
              mode: {
                DiscoverSellingPrice: {
                  target_margin_percent: sc.targetMarginPct.replace(",", ".") || "0",
                  margin_basis: "OperationalNetMargin",
                },
              },
              acquisition: {
                override_total_cost: null,
                purchase_value: sc.purchaseCost.replace(",", ".") || "0",
                purchase_freight: sc.freight.replace(",", ".") || "0",
                insurance: null,
                acquisition_expenses: null,
                ipi_on_purchase: null,
                ipi_recoverable: false,
                icms_st_on_purchase: null,
                icms_st_recoverable: false,
                other_non_recoverable_expenses: null,
                discounts_obtained: null,
                additional_costs: null,
                explicit_recoverable_tax_credits: null,
                custom_items: [],
              },
              variable_expenses: [
                {
                  name: "Despesas Variáveis",
                  value_type: "Percentage",
                  value: sc.variablePct.replace(",", ".") || "0",
                  base: "GrossSalePrice",
                  active: true,
                },
              ],
              fixed_expenses_pool: [],
              fixed_allocation: "None",
              taxes: [
                {
                  name: "Tributos",
                  rate_percent: sc.taxPct.replace(",", ".") || "0",
                  fixed_amount: null,
                  calculation_type: "InsideGrossPrice",
                  scope: "OnOperation",
                  active: true,
                },
              ],
              currency_decimals: 2,
            });
            return { ...sc, result: res };
          } catch {
            return { ...sc, result: undefined };
          }
        })
      );
      if (!cancelled) setScenarios(updated);
    };
    run();
    return () => {
      cancelled = true;
    };
  }, [
    scenarios
      .map((s) => `${s.id}:${s.purchaseCost}:${s.freight}:${s.variablePct}:${s.taxPct}:${s.targetMarginPct}`)
      .join("|"),
  ]);

  const cloneWithShock = (label: string, mutator: (base: ScenarioItem) => ScenarioItem) => {
    const base = scenarios[0];
    if (!base) return;
    const next = mutator({
      ...base,
      id: `${Date.now()}`,
      name: label,
      result: undefined,
    });
    setScenarios((prev) => [...prev, next]);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      {/* PONTO DE EQUILÍBRIO */}
      <div className="card">
        <div className="card-title">
          <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Scale size={17} /> Ponto de Equilíbrio (Break-even)
          </span>
        </div>
        {beErr && <div className="alert alert-error" style={{ marginBottom: 12 }}>{beErr}</div>}
        <div className="grid-4">
          <div className="field">
            <label>Custos fixos totais (R$)</label>
            <input value={fixedCosts} onChange={(e) => setFixedCosts(e.target.value)} />
          </div>
          <div className="field">
            <label>Preço de venda unit. (R$)</label>
            <input value={unitPrice} onChange={(e) => setUnitPrice(e.target.value)} />
          </div>
          <div className="field">
            <label>Custos + Tributos var./un (R$)</label>
            <input value={unitVarCost} onChange={(e) => setUnitVarCost(e.target.value)} />
          </div>
          <div className="field">
            <label>Vendas planejadas (un.)</label>
            <input value={plannedUnits} onChange={(e) => setPlannedUnits(e.target.value)} />
          </div>
        </div>

        {beResult && (
          <div className="grid-4" style={{ marginTop: 14 }}>
            <div className="kpi-card">
              <div className="kpi-label">Ponto de Equilíbrio (Unidades)</div>
              <div className="kpi-value">{beResult.breakeven_units} un.</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Ponto de Equilíbrio (Receita)</div>
              <div className="kpi-value">R$ {beResult.breakeven_revenue}</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Margem Contribuição Unit.</div>
              <div className="kpi-value">
                R$ {beResult.unit_contribution_margin} ({beResult.contribution_margin_ratio_pct}%)
              </div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Resultado p/ {plannedUnits || 0} un.</div>
              <div
                className={`kpi-value ${
                  Number(beResult.planned_result ?? 0) >= 0 ? "positive" : "negative"
                }`}
              >
                R$ {beResult.planned_result ?? "0.00"}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* SIMULADOR DE CENÁRIOS */}
      <div className="card">
        <div className="card-title">
          <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Sliders size={17} /> Simulador de Preços e Cenários (Lado a Lado)
          </span>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            <button
              className="btn btn-secondary"
              style={{ fontSize: 12, padding: "6px 10px" }}
              onClick={() =>
                cloneWithShock("Custo +10%", (s) => ({
                  ...s,
                  purchaseCost: String((Number(s.purchaseCost) * 1.1).toFixed(2)),
                }))
              }
            >
              +10% Custo
            </button>
            <button
              className="btn btn-secondary"
              style={{ fontSize: 12, padding: "6px 10px" }}
              onClick={() =>
                cloneWithShock("Margem 30%", (s) => ({ ...s, targetMarginPct: "30" }))
              }
            >
              Margem 30%
            </button>
            <button
              className="btn btn-secondary"
              style={{ fontSize: 12, padding: "6px 10px" }}
              onClick={() =>
                cloneWithShock("Margem 40%", (s) => ({ ...s, targetMarginPct: "40" }))
              }
            >
              Margem 40%
            </button>
            <button
              className="btn btn-primary"
              style={{ fontSize: 12, padding: "6px 10px" }}
              onClick={() => cloneWithShock(`Cópia ${scenarios.length + 1}`, (s) => s)}
            >
              <Copy size={13} /> Duplicar Base
            </button>
          </div>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Cenário</th>
                <th>Compra (R$)</th>
                <th>Frete (R$)</th>
                <th>Var. (%)</th>
                <th>Trib. (%)</th>
                <th>Margem (%)</th>
                <th style={{ textAlign: "right" }}>Preço Ideal</th>
                <th style={{ textAlign: "right" }}>Lucro</th>
                <th style={{ textAlign: "right" }}>Markup</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {scenarios.map((sc, idx) => (
                <tr key={sc.id}>
                  <td>
                    <input
                      style={{ width: 130, padding: "5px 7px" }}
                      value={sc.name}
                      onChange={(e) => {
                        const next = [...scenarios];
                        next[idx] = { ...sc, name: e.target.value };
                        setScenarios(next);
                      }}
                    />
                  </td>
                  <td>
                    <input
                      style={{ width: 75, padding: "5px 7px" }}
                      value={sc.purchaseCost}
                      onChange={(e) => {
                        const next = [...scenarios];
                        next[idx] = { ...sc, purchaseCost: e.target.value };
                        setScenarios(next);
                      }}
                    />
                  </td>
                  <td>
                    <input
                      style={{ width: 70, padding: "5px 7px" }}
                      value={sc.freight}
                      onChange={(e) => {
                        const next = [...scenarios];
                        next[idx] = { ...sc, freight: e.target.value };
                        setScenarios(next);
                      }}
                    />
                  </td>
                  <td>
                    <input
                      style={{ width: 65, padding: "5px 7px" }}
                      value={sc.variablePct}
                      onChange={(e) => {
                        const next = [...scenarios];
                        next[idx] = { ...sc, variablePct: e.target.value };
                        setScenarios(next);
                      }}
                    />
                  </td>
                  <td>
                    <input
                      style={{ width: 65, padding: "5px 7px" }}
                      value={sc.taxPct}
                      onChange={(e) => {
                        const next = [...scenarios];
                        next[idx] = { ...sc, taxPct: e.target.value };
                        setScenarios(next);
                      }}
                    />
                  </td>
                  <td>
                    <input
                      style={{ width: 65, padding: "5px 7px" }}
                      value={sc.targetMarginPct}
                      onChange={(e) => {
                        const next = [...scenarios];
                        next[idx] = { ...sc, targetMarginPct: e.target.value };
                        setScenarios(next);
                      }}
                    />
                  </td>
                  <td style={{ textAlign: "right", fontWeight: 700 }}>
                    {sc.result ? `R$ ${sc.result.selling_price_base}` : "Erro"}
                  </td>
                  <td style={{ textAlign: "right", color: "var(--positive)", fontWeight: 700 }}>
                    {sc.result ? `R$ ${sc.result.estimated_net_profit}` : "—"}
                  </td>
                  <td style={{ textAlign: "right" }}>
                    {sc.result ? `${sc.result.markup_multiplier}x` : "—"}
                  </td>
                  <td>
                    {idx > 0 && (
                      <button
                        className="btn btn-danger"
                        style={{ padding: "5px 7px" }}
                        onClick={() => setScenarios(scenarios.filter((s) => s.id !== sc.id))}
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
