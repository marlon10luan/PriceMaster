import React, { useEffect, useState } from "react";
import { AlertTriangle, GitCompare, Scale } from "lucide-react";
import {
  compareCurrentVsReform,
  simulateTransitionTimeline,
} from "../../services/tauriApi";
import type {
  ComparisonMetrics,
  ComparisonStrategy,
  ReformParametersConfig,
  ReformReductionProfile,
  TaxProfileConfig,
  YearlyEvolutionPoint,
} from "../../types/pricing";

interface Props {
  taxProfile: TaxProfileConfig;
  defaultPurchaseValue: string;
  defaultTargetMargin: string;
  defaultSellingPrice: string;
}

export const ReformComparatorView: React.FC<Props> = ({
  taxProfile,
  defaultPurchaseValue,
  defaultTargetMargin,
  defaultSellingPrice,
}) => {
  const [reformCfg, setReformCfg] = useState<ReformParametersConfig>({
    simulation_year: 2033,
    cbs_rate_pct: "8.80",
    ibs_state_rate_pct: "10.50",
    ibs_municipal_rate_pct: "7.20",
    selective_tax_rate_pct: "0",
    reduction_profile: "StandardZeroReduction",
    custom_reduction_pct: "0",
    zfm_ipi_exception: false,
    enable_broad_credit_on_purchase: true,
    purchase_credit_rate_pct: "26.50",
    simples_hybrid_outside_das: taxProfile.regime !== "SimplesNacional",
    legal_source_note:
      "Parâmetros editáveis conforme cronograma constitucional (EC 132/2023 e LC 214/2025). Alíquotas de referência são estimativas até definição final pelo Senado/Comitê Gestor.",
  });

  const [purchaseValue, setPurchaseValue] = useState(defaultPurchaseValue || "100");
  const [strategy, setStrategy] = useState<ComparisonStrategy>("SameTargetMargin");
  const [refPrice, setRefPrice] = useState(defaultSellingPrice || "200");
  const [targetMargin, setTargetMargin] = useState(defaultTargetMargin || "20");

  const [comparison, setComparison] = useState<ComparisonMetrics | null>(null);
  const [timeline, setTimeline] = useState<YearlyEvolutionPoint[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      try {
        const params = {
          purchaseValue: purchaseValue.trim().replace(",", ".") || "0",
          variableExpenses: [],
          fixedAllocation: "None" as const,
          currentCfg: taxProfile,
          reformCfg,
          strategy,
          referenceSellingPrice: refPrice.trim().replace(",", ".") || "1",
          targetMarginPercent: targetMargin.trim().replace(",", ".") || "0",
        };
        const [cmp, tl] = await Promise.all([
          compareCurrentVsReform(params),
          simulateTransitionTimeline(params),
        ]);
        if (!cancelled) {
          setComparison(cmp);
          setTimeline(tl);
          setError(null);
        }
      } catch (err) {
        if (!cancelled) setError(String(err));
      }
    };
    run();
    return () => {
      cancelled = true;
    };
  }, [taxProfile, reformCfg, purchaseValue, strategy, refPrice, targetMargin]);

  const maxChartPrice = Math.max(
    1,
    ...timeline.map((p) => Number(p.final_price) || 0)
  );

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div className="alert alert-warning">
        <AlertTriangle size={16} />
        <span>{reformCfg.legal_source_note}</span>
      </div>

      <div
        className="card"
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 12,
        }}
      >
        <div className="segmented">
          <button
            className={strategy === "SameTargetMargin" ? "active" : ""}
            onClick={() => setStrategy("SameTargetMargin")}
          >
            Mesma Margem Desejada (Ajustar Preço)
          </button>
          <button
            className={strategy === "SameSellingPrice" ? "active" : ""}
            onClick={() => setStrategy("SameSellingPrice")}
          >
            Mesmo Preço de Venda (Impacto na Margem)
          </button>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <label style={{ fontSize: 12, fontWeight: 600 }}>Ano da Transição:</label>
          <select
            style={{
              padding: "7px 10px",
              borderRadius: 7,
              border: "1px solid var(--border-strong)",
              background: "var(--bg-surface)",
              color: "var(--text-primary)",
              fontWeight: 700,
            }}
            value={reformCfg.simulation_year}
            onChange={(e) =>
              setReformCfg({ ...reformCfg, simulation_year: Number(e.target.value) })
            }
          >
            {[2026, 2027, 2028, 2029, 2030, 2031, 2032, 2033].map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="calc-layout">
        {/* PARÂMETROS DA REFORMA */}
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div className="card">
            <div className="card-title">
              <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <Scale size={16} /> Parâmetros CBS, IBS e Imposto Seletivo
              </span>
            </div>
            <div className="grid-3">
              <div className="field">
                <label>Custo de compra (R$)</label>
                <input
                  value={purchaseValue}
                  onChange={(e) => setPurchaseValue(e.target.value)}
                />
              </div>
              {strategy === "SameTargetMargin" ? (
                <div className="field">
                  <label>Margem desejada (%)</label>
                  <input
                    value={targetMargin}
                    onChange={(e) => setTargetMargin(e.target.value)}
                  />
                </div>
              ) : (
                <div className="field">
                  <label>Preço de venda fixo (R$)</label>
                  <input
                    value={refPrice}
                    onChange={(e) => setRefPrice(e.target.value)}
                  />
                </div>
              )}
              <div className="field">
                <label>Regime de redução</label>
                <select
                  value={reformCfg.reduction_profile}
                  onChange={(e) =>
                    setReformCfg({
                      ...reformCfg,
                      reduction_profile: e.target.value as ReformReductionProfile,
                    })
                  }
                >
                  <option value="StandardZeroReduction">Padrão (0% redução)</option>
                  <option value="Reduction30Percent">Redução de 30%</option>
                  <option value="Reduction60Percent">Redução de 60%</option>
                  <option value="ZeroRateCestaBasica">Alíquota Zero (100%)</option>
                  <option value="CustomReduction">Personalizada</option>
                </select>
              </div>
              <div className="field">
                <label>Alíquota CBS (%)</label>
                <input
                  value={reformCfg.cbs_rate_pct}
                  onChange={(e) =>
                    setReformCfg({ ...reformCfg, cbs_rate_pct: e.target.value })
                  }
                />
              </div>
              <div className="field">
                <label>IBS Estadual (%)</label>
                <input
                  value={reformCfg.ibs_state_rate_pct}
                  onChange={(e) =>
                    setReformCfg({ ...reformCfg, ibs_state_rate_pct: e.target.value })
                  }
                />
              </div>
              <div className="field">
                <label>IBS Municipal (%)</label>
                <input
                  value={reformCfg.ibs_municipal_rate_pct}
                  onChange={(e) =>
                    setReformCfg({
                      ...reformCfg,
                      ibs_municipal_rate_pct: e.target.value,
                    })
                  }
                />
              </div>
              <div className="field">
                <label>Imposto Seletivo — IS (%)</label>
                <input
                  value={reformCfg.selective_tax_rate_pct}
                  onChange={(e) =>
                    setReformCfg({
                      ...reformCfg,
                      selective_tax_rate_pct: e.target.value,
                    })
                  }
                />
              </div>
              <div className="field">
                <label>Crédito pleno na compra (%)</label>
                <input
                  value={reformCfg.purchase_credit_rate_pct}
                  onChange={(e) =>
                    setReformCfg({
                      ...reformCfg,
                      purchase_credit_rate_pct: e.target.value,
                    })
                  }
                />
              </div>
              {reformCfg.reduction_profile === "CustomReduction" && (
                <div className="field">
                  <label>Redução personalizada (%)</label>
                  <input
                    value={reformCfg.custom_reduction_pct}
                    onChange={(e) =>
                      setReformCfg({
                        ...reformCfg,
                        custom_reduction_pct: e.target.value,
                      })
                    }
                  />
                </div>
              )}
            </div>

            <div style={{ display: "flex", gap: 16, marginTop: 12, flexWrap: "wrap" }}>
              <label className="checkbox-inline">
                <input
                  type="checkbox"
                  checked={reformCfg.enable_broad_credit_on_purchase}
                  onChange={(e) =>
                    setReformCfg({
                      ...reformCfg,
                      enable_broad_credit_on_purchase: e.target.checked,
                    })
                  }
                />
                Aproveitar crédito financeiro amplo na aquisição
              </label>
              <label className="checkbox-inline">
                <input
                  type="checkbox"
                  checked={reformCfg.zfm_ipi_exception}
                  onChange={(e) =>
                    setReformCfg({
                      ...reformCfg,
                      zfm_ipi_exception: e.target.checked,
                    })
                  }
                />
                Exceção Zona Franca de Manaus (mantém IPI)
              </label>
              {taxProfile.regime === "SimplesNacional" && (
                <label className="checkbox-inline">
                  <input
                    type="checkbox"
                    checked={reformCfg.simples_hybrid_outside_das}
                    onChange={(e) =>
                      setReformCfg({
                        ...reformCfg,
                        simples_hybrid_outside_das: e.target.checked,
                      })
                    }
                  />
                  Simples Nacional híbrido (CBS/IBS por fora p/ transferir crédito)
                </label>
              )}
            </div>
          </div>

          {/* GRÁFICO EVOLUÇÃO 2026-2033 */}
          <div className="card">
            <div className="card-title">
              <span>Evolução da Transição Tributária (2026–2033)</span>
            </div>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(8, 1fr)",
                gap: 8,
                alignItems: "end",
                height: 170,
                paddingTop: 16,
              }}
            >
              {timeline.map((pt) => {
                const h = Math.max(
                  14,
                  Math.round((Number(pt.final_price) / maxChartPrice) * 120)
                );
                const active = pt.year === reformCfg.simulation_year;
                return (
                  <div
                    key={pt.year}
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      gap: 4,
                      cursor: "pointer",
                    }}
                    onClick={() =>
                      setReformCfg({ ...reformCfg, simulation_year: pt.year })
                    }
                  >
                    <span style={{ fontSize: 10, color: "var(--text-muted)" }}>
                      R$ {pt.final_price}
                    </span>
                    <div
                      style={{
                        width: "100%",
                        maxWidth: 42,
                        height: h,
                        borderRadius: "6px 6px 2px 2px",
                        background: active
                          ? "var(--brand-accent)"
                          : "rgba(37, 99, 235, 0.35)",
                        transition: "height 0.2s ease",
                      }}
                    />
                    <strong style={{ fontSize: 11 }}>{pt.year}</strong>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* COMPARADOR LADO A LADO */}
        <div className="card">
          <div className="card-title">
            <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <GitCompare size={17} /> Comparador: Sistema Atual × Reforma ({reformCfg.simulation_year})
            </span>
          </div>

          {comparison ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>
                {comparison.phase_description}
              </div>

              <div className="grid-2" style={{ gap: 10 }}>
                <div className="kpi-card">
                  <div className="kpi-label">Diferença no Preço Final</div>
                  <div
                    className={`kpi-value ${
                      Number(comparison.price_diff_brl) <= 0 ? "positive" : "warning"
                    }`}
                  >
                    {Number(comparison.price_diff_brl) >= 0 ? "+" : ""}R${" "}
                    {comparison.price_diff_brl}
                  </div>
                  <div className="kpi-sub">
                    Variação: {comparison.price_diff_pct}%
                  </div>
                </div>
                <div className="kpi-card">
                  <div className="kpi-label">Diferença no Lucro / Margem</div>
                  <div
                    className={`kpi-value ${
                      Number(comparison.profit_diff_brl) >= 0 ? "positive" : "negative"
                    }`}
                  >
                    {Number(comparison.profit_diff_brl) >= 0 ? "+" : ""}R${" "}
                    {comparison.profit_diff_brl}
                  </div>
                  <div className="kpi-sub">
                    Margem: {comparison.margin_diff_pp} p.p.
                  </div>
                </div>
              </div>

              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Indicador</th>
                      <th style={{ textAlign: "right" }}>Sistema Atual</th>
                      <th style={{ textAlign: "right" }}>Reforma ({comparison.year})</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>Custo Efetivo (após créditos)</td>
                      <td style={{ textAlign: "right" }}>
                        R$ {comparison.current_result.effective_acquisition_cost}
                      </td>
                      <td style={{ textAlign: "right", fontWeight: 700 }}>
                        R$ {comparison.reform_result.effective_acquisition_cost}
                      </td>
                    </tr>
                    <tr>
                      <td>Créditos Recuperáveis</td>
                      <td style={{ textAlign: "right" }}>
                        R$ {comparison.current_result.recoverable_credits_total}
                      </td>
                      <td style={{ textAlign: "right" }}>
                        R$ {comparison.reform_result.recoverable_credits_total}
                      </td>
                    </tr>
                    <tr>
                      <td>Preço Base (Receita Bruta)</td>
                      <td style={{ textAlign: "right" }}>
                        R$ {comparison.current_result.selling_price_base}
                      </td>
                      <td style={{ textAlign: "right" }}>
                        R$ {comparison.reform_result.selling_price_base}
                      </td>
                    </tr>
                    <tr>
                      <td>Tributos Totais na Venda</td>
                      <td style={{ textAlign: "right" }}>
                        R$ {comparison.current_result.total_taxes_on_sale}
                      </td>
                      <td style={{ textAlign: "right" }}>
                        R$ {comparison.reform_result.total_taxes_on_sale}
                      </td>
                    </tr>
                    <tr>
                      <td>
                        <strong>Preço Final ao Comprador</strong>
                      </td>
                      <td style={{ textAlign: "right", fontWeight: 700 }}>
                        R$ {comparison.current_result.final_price_with_outside_taxes}
                      </td>
                      <td style={{ textAlign: "right", fontWeight: 700 }}>
                        R$ {comparison.reform_result.final_price_with_outside_taxes}
                      </td>
                    </tr>
                    <tr>
                      <td>Lucro Líquido Estimado</td>
                      <td style={{ textAlign: "right" }}>
                        R$ {comparison.current_result.estimated_net_profit}
                      </td>
                      <td style={{ textAlign: "right", fontWeight: 700 }}>
                        R$ {comparison.reform_result.estimated_net_profit}
                      </td>
                    </tr>
                    <tr>
                      <td>Margem Líquida</td>
                      <td style={{ textAlign: "right" }}>
                        {comparison.current_result.profit_margin_percent}%
                      </td>
                      <td style={{ textAlign: "right", fontWeight: 700 }}>
                        {comparison.reform_result.profit_margin_percent}%
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <p style={{ color: "var(--text-muted)" }}>Calculando comparativo...</p>
          )}
        </div>
      </div>
    </div>
  );
};
