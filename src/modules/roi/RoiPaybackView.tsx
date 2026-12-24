import React, { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Clock, TrendingUp } from "lucide-react";
import { calculatePayback, calculateRoi } from "../../services/tauriApi";
import type {
  PaybackResult,
  RoiInput,
  RoiMethodology,
  RoiResult,
} from "../../types/pricing";

function n(v: string): string {
  const t = v.trim().replace(",", ".");
  return t === "" ? "0" : t;
}

export const RoiPaybackView: React.FC = () => {
  const [subTab, setSubTab] = useState<"roi_unit" | "roi_batch" | "payback">("roi_unit");

  // ROI Unitário State (1 unidade)
  const [unitForm, setUnitForm] = useState({
    unit_purchase_value: "50",
    unit_freight: "3",
    unit_packaging: "2",
    unit_non_recoverable_taxes: "0",
    unit_other_investment: "0",
    unit_selling_price: "100",
    unit_commercialization_expense: "12",
  });
  const [unitRes, setUnitRes] = useState<RoiResult | null>(null);
  const [unitErr, setUnitErr] = useState<string | null>(null);

  // ROI por Lote State
  const [roiInput, setRoiInput] = useState<RoiInput>({
    unit_purchase_value: "50",
    unit_freight: "3",
    unit_insurance: "0",
    unit_purchase_expenses: "0",
    unit_non_recoverable_taxes: "0",
    unit_preparation: "0",
    unit_packaging: "2",
    storage_total_cost: "0",
    marketing_total_cost: "500",
    other_batch_expenses: "0",
    quantity_acquired: "100",
    quantity_sold: "60",
    unit_selling_price: "100",
    unit_commercialization_expense: "12",
    methodology: "TotalBatchCapital",
  });
  const [roiRes, setRoiRes] = useState<RoiResult | null>(null);
  const [roiErr, setRoiErr] = useState<string | null>(null);

  // Payback State
  const [pbInitial, setPbInitial] = useState("10000");
  const [pbMode, setPbMode] = useState<"constant" | "variable">("constant");
  const [pbConstFlow, setPbConstFlow] = useState("2500");
  const [pbMonths, setPbMonths] = useState(12);
  const [pbVarFlowsText, setPbVarFlowsText] = useState("1500, 2200, 3000, 3500, 4000, 4000");
  const [pbRes, setPbRes] = useState<PaybackResult | null>(null);
  const [pbErr, setPbErr] = useState<string | null>(null);

  useEffect(() => {
    const cleanUnit: RoiInput = {
      unit_purchase_value: n(unitForm.unit_purchase_value),
      unit_freight: n(unitForm.unit_freight),
      unit_insurance: "0",
      unit_purchase_expenses: "0",
      unit_non_recoverable_taxes: n(unitForm.unit_non_recoverable_taxes),
      unit_preparation: n(unitForm.unit_other_investment),
      unit_packaging: n(unitForm.unit_packaging),
      storage_total_cost: "0",
      marketing_total_cost: "0",
      other_batch_expenses: "0",
      quantity_acquired: "1",
      quantity_sold: "1",
      unit_selling_price: n(unitForm.unit_selling_price),
      unit_commercialization_expense: n(unitForm.unit_commercialization_expense),
      methodology: "SoldUnitsCostBasis",
    };
    calculateRoi(cleanUnit)
      .then((r) => {
        setUnitRes(r);
        setUnitErr(null);
      })
      .catch((e) => setUnitErr(String(e)));
  }, [unitForm]);

  useEffect(() => {
    const cleanRoi: RoiInput = {
      ...roiInput,
      unit_purchase_value: n(roiInput.unit_purchase_value),
      unit_freight: n(roiInput.unit_freight),
      unit_insurance: n(roiInput.unit_insurance),
      unit_purchase_expenses: n(roiInput.unit_purchase_expenses),
      unit_non_recoverable_taxes: n(roiInput.unit_non_recoverable_taxes),
      unit_preparation: n(roiInput.unit_preparation),
      unit_packaging: n(roiInput.unit_packaging),
      storage_total_cost: n(roiInput.storage_total_cost),
      marketing_total_cost: n(roiInput.marketing_total_cost),
      other_batch_expenses: n(roiInput.other_batch_expenses),
      quantity_acquired: n(roiInput.quantity_acquired),
      quantity_sold: n(roiInput.quantity_sold),
      unit_selling_price: n(roiInput.unit_selling_price),
      unit_commercialization_expense: n(roiInput.unit_commercialization_expense),
    };
    calculateRoi(cleanRoi)
      .then((r) => {
        setRoiRes(r);
        setRoiErr(null);
      })
      .catch((e) => setRoiErr(String(e)));
  }, [roiInput]);

  useEffect(() => {
    const flows =
      pbMode === "variable"
        ? pbVarFlowsText
            .split(/[;\n,]+/)
            .map((s) => s.trim())
            .filter(Boolean)
            .map((s) => s.replace(",", "."))
        : [];
    calculatePayback({
      initial_investment: n(pbInitial),
      constant_monthly_net_cashflow: pbMode === "constant" ? n(pbConstFlow) : null,
      projection_months: pbMonths,
      variable_monthly_flows: flows,
    })
      .then((r) => {
        setPbRes(r);
        setPbErr(null);
      })
      .catch((e) => setPbErr(String(e)));
  }, [pbInitial, pbMode, pbConstFlow, pbMonths, pbVarFlowsText]);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div className="card" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div className="segmented">
          <button className={subTab === "roi_unit" ? "active" : ""} onClick={() => setSubTab("roi_unit")}>
            ROI Unitário (1 Produto)
          </button>
          <button className={subTab === "roi_batch" ? "active" : ""} onClick={() => setSubTab("roi_batch")}>
            ROI por Lote
          </button>
          <button className={subTab === "payback" ? "active" : ""} onClick={() => setSubTab("payback")}>
            Payback — Prazo de Retorno
          </button>
        </div>
      </div>

      {subTab === "roi_unit" && (
        <div className="calc-layout">
          <div className="card">
            <div className="card-title">
              <span>Investimento e Retorno de 1 Unidade</span>
            </div>
            {unitErr && <div className="alert alert-error" style={{ marginBottom: 12 }}>{unitErr}</div>}
            <div className="grid-2">
              <div className="field">
                <label>Custo de aquisição unitário (R$)</label>
                <input
                  value={unitForm.unit_purchase_value}
                  onChange={(e) => setUnitForm({ ...unitForm, unit_purchase_value: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Frete unitário (R$)</label>
                <input
                  value={unitForm.unit_freight}
                  onChange={(e) => setUnitForm({ ...unitForm, unit_freight: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Embalagem / preparo unitário (R$)</label>
                <input
                  value={unitForm.unit_packaging}
                  onChange={(e) => setUnitForm({ ...unitForm, unit_packaging: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Impostos não recuperáveis na compra (R$)</label>
                <input
                  value={unitForm.unit_non_recoverable_taxes}
                  onChange={(e) => setUnitForm({ ...unitForm, unit_non_recoverable_taxes: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Outros investimentos unitários / marketing (R$)</label>
                <input
                  value={unitForm.unit_other_investment}
                  onChange={(e) => setUnitForm({ ...unitForm, unit_other_investment: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Preço de venda unitário (R$)</label>
                <input
                  value={unitForm.unit_selling_price}
                  onChange={(e) => setUnitForm({ ...unitForm, unit_selling_price: e.target.value })}
                />
              </div>
              <div className="field" style={{ gridColumn: "span 2" }}>
                <label>Despesas na venda (comissão, taxa de cartão, impostos sobre venda) (R$)</label>
                <input
                  value={unitForm.unit_commercialization_expense}
                  onChange={(e) =>
                    setUnitForm({ ...unitForm, unit_commercialization_expense: e.target.value })
                  }
                />
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-title">
              <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <TrendingUp size={17} /> Resultado do ROI Unitário
              </span>
            </div>
            {unitRes && (() => {
              const inv = Number(unitRes.total_investment);
              const netRev = Number(unitRes.realized_net_revenue);
              const returnPerReal = inv > 0 ? netRev / inv : 0;
              return (
                <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                  <div className="grid-2" style={{ gap: 10 }}>
                    <div className="kpi-card">
                      <div className="kpi-label">ROI Unitário</div>
                      <div className={`kpi-value ${Number(unitRes.realized_roi_percent) >= 0 ? "positive" : "negative"}`}>
                        {unitRes.realized_roi_percent}%
                      </div>
                      <div className="kpi-sub">Retorno sobre o capital investido em 1 un.</div>
                    </div>
                    <div className="kpi-card">
                      <div className="kpi-label">Lucro Líquido por Unidade</div>
                      <div className={`kpi-value ${Number(unitRes.profit_per_sold_unit) >= 0 ? "positive" : "negative"}`}>
                        R$ {unitRes.profit_per_sold_unit}
                      </div>
                      <div className="kpi-sub">Receita líquida: R$ {unitRes.realized_net_revenue}</div>
                    </div>
                    <div className="kpi-card">
                      <div className="kpi-label">Investimento Unitário Total</div>
                      <div className="kpi-value">R$ {unitRes.unit_total_cost}</div>
                      <div className="kpi-sub">Soma de compra + frete + embalagem + extras</div>
                    </div>
                    <div className="kpi-card">
                      <div className="kpi-label">Retorno para cada R$ 1,00 investido</div>
                      <div className={`kpi-value ${returnPerReal >= 1 ? "positive" : "negative"}`}>
                        R$ {returnPerReal.toFixed(2).replace(".", ",")}
                      </div>
                      <div className="kpi-sub">
                        {returnPerReal >= 1
                          ? `Gera R$ ${(returnPerReal - 1).toFixed(2).replace(".", ",")} de lucro por real`
                          : "Abaixo do valor investido (prejuízo)"}
                      </div>
                    </div>
                  </div>
                  <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>
                    Fórmula: ROI Unitário = (Receita Líquida Unitária − Investimento Unitário) ÷ Investimento Unitário × 100.
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {subTab === "roi_batch" && (
        <div className="calc-layout">
          <div className="card">
            <div className="card-title">
              <span>Composição do Investimento e Lote</span>
            </div>
            {roiErr && <div className="alert alert-error" style={{ marginBottom: 12 }}>{roiErr}</div>}
            <div className="grid-3">
              <div className="field">
                <label>Valor aquisição unit. (R$)</label>
                <input value={roiInput.unit_purchase_value} onChange={(e) => setRoiInput({ ...roiInput, unit_purchase_value: e.target.value })} />
              </div>
              <div className="field">
                <label>Frete unit. (R$)</label>
                <input value={roiInput.unit_freight} onChange={(e) => setRoiInput({ ...roiInput, unit_freight: e.target.value })} />
              </div>
              <div className="field">
                <label>Embalagem / Prep. unit. (R$)</label>
                <input value={roiInput.unit_packaging} onChange={(e) => setRoiInput({ ...roiInput, unit_packaging: e.target.value })} />
              </div>
              <div className="field">
                <label>Impostos não recup. unit. (R$)</label>
                <input value={roiInput.unit_non_recoverable_taxes} onChange={(e) => setRoiInput({ ...roiInput, unit_non_recoverable_taxes: e.target.value })} />
              </div>
              <div className="field">
                <label>Armazenamento lote (R$)</label>
                <input value={roiInput.storage_total_cost} onChange={(e) => setRoiInput({ ...roiInput, storage_total_cost: e.target.value })} />
              </div>
              <div className="field">
                <label>Marketing / Divulgação (R$)</label>
                <input value={roiInput.marketing_total_cost} onChange={(e) => setRoiInput({ ...roiInput, marketing_total_cost: e.target.value })} />
              </div>
              <div className="field">
                <label>Quantidade adquirida</label>
                <input value={roiInput.quantity_acquired} onChange={(e) => setRoiInput({ ...roiInput, quantity_acquired: e.target.value })} />
              </div>
              <div className="field">
                <label>Quantidade já vendida</label>
                <input value={roiInput.quantity_sold} onChange={(e) => setRoiInput({ ...roiInput, quantity_sold: e.target.value })} />
              </div>
              <div className="field">
                <label>Preço de venda unit. (R$)</label>
                <input value={roiInput.unit_selling_price} onChange={(e) => setRoiInput({ ...roiInput, unit_selling_price: e.target.value })} />
              </div>
              <div className="field">
                <label>Despesas comercialização/un (R$)</label>
                <input value={roiInput.unit_commercialization_expense} onChange={(e) => setRoiInput({ ...roiInput, unit_commercialization_expense: e.target.value })} />
              </div>
              <div className="field" style={{ gridColumn: "span 2" }}>
                <label>Metodologia do ROI Realizado</label>
                <select
                  value={roiInput.methodology}
                  onChange={(e) => setRoiInput({ ...roiInput, methodology: e.target.value as RoiMethodology })}
                >
                  <option value="TotalBatchCapital">Sobre Capital Total Investido no Lote (conservador)</option>
                  <option value="SoldUnitsCostBasis">Sobre Custo Alocado às Unidades Vendidas</option>
                </select>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-title">
              <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <TrendingUp size={17} /> Resultado do ROI (Realizado vs. Projetado)
              </span>
            </div>
            {roiRes && (
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                <div className="grid-2" style={{ gap: 10 }}>
                  <div className="kpi-card">
                    <div className="kpi-label">ROI Realizado</div>
                    <div className={`kpi-value ${Number(roiRes.realized_roi_percent) >= 0 ? "positive" : "negative"}`}>
                      {roiRes.realized_roi_percent}%
                    </div>
                    <div className="kpi-sub">Resultado: R$ {roiRes.realized_financial_result}</div>
                  </div>
                  <div className="kpi-card">
                    <div className="kpi-label">ROI Projetado (100% Lote)</div>
                    <div className={`kpi-value ${Number(roiRes.projected_roi_percent) >= 0 ? "positive" : "negative"}`}>
                      {roiRes.projected_roi_percent}%
                    </div>
                    <div className="kpi-sub">Lucro projetado: R$ {roiRes.projected_full_batch_profit}</div>
                  </div>
                  <div className="kpi-card">
                    <div className="kpi-label">Capital Recuperado</div>
                    <div className="kpi-value">R$ {roiRes.capital_recovered}</div>
                    <div className="kpi-sub">Investimento total: R$ {roiRes.total_investment}</div>
                  </div>
                  <div className="kpi-card">
                    <div className="kpi-label">Capital Ainda Investido / Estoque</div>
                    <div className="kpi-value warning">R$ {roiRes.capital_still_invested}</div>
                    <div className="kpi-sub">
                      {roiRes.quantity_in_stock} un. em estoque (R$ {roiRes.immobilized_stock_value})
                    </div>
                  </div>
                </div>
                <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>
                  • {roiRes.methodology_note}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {subTab === "payback" && (
        <div className="calc-layout">
          <div className="card">
            <div className="card-title">
              <span>Parâmetros do Fluxo de Caixa (Payback)</span>
            </div>
            {pbErr && <div className="alert alert-error" style={{ marginBottom: 12 }}>{pbErr}</div>}
            <div className="grid-2">
              <div className="field">
                <label>Investimento inicial total (R$)</label>
                <input value={pbInitial} onChange={(e) => setPbInitial(e.target.value)} />
              </div>
              <div className="field">
                <label>Tipo de fluxo mensal</label>
                <select value={pbMode} onChange={(e) => setPbMode(e.target.value as "constant" | "variable")}>
                  <option value="constant">Fluxo constante mensal</option>
                  <option value="variable">Fluxo variável mês a mês</option>
                </select>
              </div>
            </div>

            {pbMode === "constant" ? (
              <div className="grid-2" style={{ marginTop: 12 }}>
                <div className="field">
                  <label>Fluxo de caixa líquido mensal (R$)</label>
                  <input value={pbConstFlow} onChange={(e) => setPbConstFlow(e.target.value)} />
                </div>
                <div className="field">
                  <label>Horizonte de projeção (meses)</label>
                  <input type="number" min={1} max={120} value={pbMonths} onChange={(e) => setPbMonths(Number(e.target.value) || 12)} />
                </div>
              </div>
            ) : (
              <div className="field" style={{ marginTop: 12 }}>
                <label>Fluxos mensais separados por vírgula (R$)</label>
                <textarea rows={3} value={pbVarFlowsText} onChange={(e) => setPbVarFlowsText(e.target.value)} />
              </div>
            )}
          </div>

          <div className="card">
            <div className="card-title">
              <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <Clock size={17} /> Prazo de Retorno (Payback)
              </span>
            </div>
            {pbRes && (
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                <div className={`alert ${pbRes.recovered ? "alert-success" : "alert-warning"}`}>
                  {pbRes.recovered ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}
                  <span>{pbRes.status_message}</span>
                </div>

                <div className="grid-3" style={{ gap: 10 }}>
                  <div className="kpi-card">
                    <div className="kpi-label">Payback</div>
                    <div className="kpi-value">{pbRes.payback_months ? `${pbRes.payback_months} m` : "Não recup."}</div>
                    <div className="kpi-sub">{pbRes.payback_days ? `~${pbRes.payback_days} dias` : "—"}</div>
                  </div>
                  <div className="kpi-card">
                    <div className="kpi-label">Recuperado</div>
                    <div className="kpi-value positive">R$ {pbRes.total_recovered_amount}</div>
                    <div className="kpi-sub">{pbRes.recovery_percent}% do capital</div>
                  </div>
                  <div className="kpi-card">
                    <div className="kpi-label">Falta Recuperar</div>
                    <div className="kpi-value">{`R$ ${pbRes.unrecovered_amount}`}</div>
                  </div>
                </div>

                <div className="table-wrap" style={{ maxHeight: 220, overflowY: "auto" }}>
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Mês</th>
                        <th style={{ textAlign: "right" }}>Fluxo Mês</th>
                        <th style={{ textAlign: "right" }}>Saldo Acumulado</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pbRes.timeline.map((pt) => (
                        <tr key={pt.month}>
                          <td>Mês {pt.month}</td>
                          <td style={{ textAlign: "right" }}>R$ {pt.monthly_flow}</td>
                          <td
                            style={{
                              textAlign: "right",
                              fontWeight: 700,
                              color: Number(pt.cumulative_cashflow) >= 0 ? "var(--positive)" : "var(--negative)",
                            }}
                          >
                            R$ {pt.cumulative_cashflow}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
