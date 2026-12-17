import React, { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Info, Repeat, Save } from "lucide-react";
import {
  calculateRecurringPricing,
  saveCalculationHistory,
} from "../../services/tauriApi";
import { formatBRL, formatDecimalBR, formatPercentBR } from "../../utils/format";
import type {
  AppSettings,
  RecurringOperationType,
  RecurringPricingResult,
} from "../../types/pricing";

interface Props {
  settings: AppSettings;
  onSavedHistory: () => void;
}

function n(v: string): string {
  const t = v.trim().replace(",", ".");
  return t === "" ? "0" : t;
}

export const RecurringCalculatorPanel: React.FC<Props> = ({
  settings,
  onSavedHistory,
}) => {
  const [itemName, setItemName] = useState("Impressora Multifuncional / SaaS");
  const [opType, setOpType] = useState<RecurringOperationType>("EquipmentRental");
  const [modeKey, setModeKey] = useState<"discover_price" | "discover_margin">(
    "discover_price"
  );
  const [targetMargin, setTargetMargin] = useState("30");
  const [monthlyPrice, setMonthlyPrice] = useState("850");

  const [capex, setCapex] = useState("12000");
  const [residual, setResidual] = useState("2400");
  const [months, setMonths] = useState(24);
  const [maintenance, setMaintenance] = useState("100");
  const [cloudOrLicense, setCloudOrLicense] = useState("0");
  const [otherFixed, setOtherFixed] = useState("0");
  const [varPct, setVarPct] = useState("3");
  const [varFixed, setVarFixed] = useState("0");
  const [taxPct, setTaxPct] = useState("10");

  const [result, setResult] = useState<RecurringPricingResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState(false);

  useEffect(() => {
    calculateRecurringPricing({
      operation_type: opType,
      mode:
        modeKey === "discover_price"
          ? { DiscoverMonthlyPrice: { target_margin_percent: n(targetMargin) } }
          : { DiscoverMonthlyMargin: { monthly_price: n(monthlyPrice) } },
      asset_investment_capex: n(capex),
      residual_value: n(residual),
      contract_months: Math.max(1, Number(months) || 1),
      monthly_maintenance_cost: n(maintenance),
      monthly_cloud_or_license_cost: n(cloudOrLicense),
      monthly_other_fixed_cost: n(otherFixed),
      variable_expense_pct: n(varPct),
      variable_expense_fixed: n(varFixed),
      taxes: [
        {
          name:
            opType === "EquipmentRental"
              ? "Tributos Locação (sem ISS)"
              : "Tributos Software/Serviço (c/ ISS)",
          rate_percent: n(taxPct),
          fixed_amount: null,
          calculation_type: "InsideGrossPrice",
          scope: "OnOperation",
          active: true,
        },
      ],
    })
      .then((res) => {
        setResult(res);
        setError(null);
      })
      .catch((err) => setError(String(err)));
  }, [
    opType,
    modeKey,
    targetMargin,
    monthlyPrice,
    capex,
    residual,
    months,
    maintenance,
    cloudOrLicense,
    otherFixed,
    varPct,
    varFixed,
    taxPct,
  ]);

  const decimals = settings.currency_decimals ?? 2;

  const handleSaveHistory = async () => {
    if (!result) return;
    const opLabel =
      opType === "EquipmentRental"
        ? "Locação Equipamento"
        : opType === "SoftwareSaas"
          ? "Software / SaaS"
          : "Serviço Recorrente";

    await saveCalculationHistory({
      created_at: new Date().toISOString(),
      product_id: null,
      product_name: `${itemName.trim() || opLabel} (${months}m)`,
      mode_label: opLabel,
      effective_cost: String(
        (Number(result.monthly_depreciation) + Number(result.monthly_opex_total)).toFixed(2)
      ),
      selling_price_base: result.monthly_price_base,
      final_price: result.monthly_price_base,
      estimated_profit: result.monthly_net_profit,
      profit_margin_percent: result.monthly_margin_percent,
      markup_multiplier: "1.00",
      tax_regime: settings.tax_regime,
      tax_scenario: opLabel,
      input_json: "{}",
      result_json: JSON.stringify(result),
    });
    setSavedMsg(true);
    onSavedHistory();
    setTimeout(() => setSavedMsg(false), 3000);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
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
            className={opType === "EquipmentRental" ? "active" : ""}
            onClick={() => setOpType("EquipmentRental")}
          >
            Locação de Equipamentos
          </button>
          <button
            className={opType === "SoftwareSaas" ? "active" : ""}
            onClick={() => setOpType("SoftwareSaas")}
          >
            Software / SaaS / Licença
          </button>
          <button
            className={opType === "RecurringService" ? "active" : ""}
            onClick={() => setOpType("RecurringService")}
          >
            Serviço Recorrente
          </button>
        </div>

        <button className="btn btn-primary" onClick={handleSaveHistory} disabled={!result}>
          <Save size={15} /> Salvar no Histórico
        </button>
      </div>

      {savedMsg && (
        <div className="alert alert-success">
          <CheckCircle2 size={16} />
          <span>Cálculo de recorrência salvo no histórico e disponível para PDF!</span>
        </div>
      )}

      {error && (
        <div className="alert alert-error">
          <AlertTriangle size={16} />
          <span>{error}</span>
        </div>
      )}

      <div className="calc-layout">
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div className="card">
            <div className="card-title">
              <span>1. Contrato, Equipamento / Setup (CAPEX)</span>
            </div>
            <div className="grid-3">
              <div className="field">
                <label>Nome do equipamento / software</label>
                <input value={itemName} onChange={(e) => setItemName(e.target.value)} />
              </div>
              <div className="field">
                <label>Modalidade</label>
                <select
                  value={modeKey}
                  onChange={(e) =>
                    setModeKey(e.target.value as "discover_price" | "discover_margin")
                  }
                >
                  <option value="discover_price">Descobrir Mensalidade Ideal</option>
                  <option value="discover_margin">Descobrir Margem (Já tenho preço)</option>
                </select>
              </div>
              {modeKey === "discover_price" ? (
                <div className="field">
                  <label>Margem mensal desejada (%)</label>
                  <input value={targetMargin} onChange={(e) => setTargetMargin(e.target.value)} />
                </div>
              ) : (
                <div className="field">
                  <label>Mensalidade praticada (R$)</label>
                  <input value={monthlyPrice} onChange={(e) => setMonthlyPrice(e.target.value)} />
                </div>
              )}
              <div className="field">
                <label>Valor do equipamento / setup (R$)</label>
                <input value={capex} onChange={(e) => setCapex(e.target.value)} />
              </div>
              <div className="field">
                <label>Valor residual ao fim (R$)</label>
                <input value={residual} onChange={(e) => setResidual(e.target.value)} />
              </div>
              <div className="field">
                <label>Prazo do contrato (meses)</label>
                <input
                  type="number"
                  min={1}
                  max={120}
                  value={months}
                  onChange={(e) => setMonths(Number(e.target.value) || 1)}
                />
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-title">
              <span>2. Custos Mensais (OPEX) &amp; Tributos</span>
            </div>
            <div className="grid-3">
              <div className="field">
                <label>Manutenção / Suporte mensal (R$)</label>
                <input value={maintenance} onChange={(e) => setMaintenance(e.target.value)} />
              </div>
              <div className="field">
                <label>Nuvem / Licença / Suprimentos (R$)</label>
                <input
                  value={cloudOrLicense}
                  onChange={(e) => setCloudOrLicense(e.target.value)}
                />
              </div>
              <div className="field">
                <label>Seguro / Outros fixos mensais (R$)</label>
                <input value={otherFixed} onChange={(e) => setOtherFixed(e.target.value)} />
              </div>
              <div className="field">
                <label>Comissão / Gateway (% mensal)</label>
                <input value={varPct} onChange={(e) => setVarPct(e.target.value)} />
              </div>
              <div className="field">
                <label>Tarifa boleto / cobrança (R$)</label>
                <input value={varFixed} onChange={(e) => setVarFixed(e.target.value)} />
              </div>
              <div className="field">
                <label>Tributos s/ faturamento (%)</label>
                <input value={taxPct} onChange={(e) => setTaxPct(e.target.value)} />
              </div>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-title">
            <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <Repeat size={17} /> Resultado da Locação / Recorrência
            </span>
          </div>

          {result && (
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div className="alert alert-warning">
                <Info size={16} />
                <span style={{ fontSize: 12 }}>{result.tax_guidance_note}</span>
              </div>

              <div className="grid-2" style={{ gap: 10 }}>
                <div className="kpi-card">
                  <div className="kpi-label">Mensalidade Base</div>
                  <div className="kpi-value">
                    {formatBRL(result.monthly_price_base, decimals)}
                  </div>
                  <div className="kpi-sub">
                    Total contrato ({months}m): {formatBRL(result.contract_total_revenue, decimals)}
                  </div>
                </div>
                <div className="kpi-card">
                  <div className="kpi-label">Lucro Líquido Mensal</div>
                  <div
                    className={`kpi-value ${
                      Number(result.monthly_net_profit) >= 0 ? "positive" : "negative"
                    }`}
                  >
                    {formatBRL(result.monthly_net_profit, decimals)}
                  </div>
                  <div className="kpi-sub">
                    Margem: {formatPercentBR(result.monthly_margin_percent)}
                  </div>
                </div>
                <div className="kpi-card">
                  <div className="kpi-label">Payback do Equipamento</div>
                  <div className="kpi-value">
                    {result.equipment_payback_months
                      ? `${formatDecimalBR(result.equipment_payback_months)} meses`
                      : "Sem CAPEX / Não recup."}
                  </div>
                  <div className="kpi-sub">
                    Caixa mensal: {formatBRL(result.monthly_net_cashflow, decimals)}
                  </div>
                </div>
                <div className="kpi-card">
                  <div className="kpi-label">ROI do Contrato ({months}m)</div>
                  <div
                    className={`kpi-value ${
                      Number(result.contract_roi_percent) >= 0 ? "positive" : "negative"
                    }`}
                  >
                    {formatPercentBR(result.contract_roi_percent)}
                  </div>
                  <div className="kpi-sub">
                    Lucro total: {formatBRL(result.contract_total_profit, decimals)}
                  </div>
                </div>
              </div>

              <div className="table-wrap">
                <table className="data-table">
                  <tbody>
                    <tr>
                      <td>Depreciação / Amortização Mensal do Ativo</td>
                      <td style={{ textAlign: "right" }}>
                        {formatBRL(result.monthly_depreciation, decimals)}
                      </td>
                    </tr>
                    <tr>
                      <td>OPEX Mensal (Manutenção, Nuvem, Outros)</td>
                      <td style={{ textAlign: "right" }}>
                        {formatBRL(result.monthly_opex_total, decimals)}
                      </td>
                    </tr>
                    <tr>
                      <td>Despesas Variáveis Mensais</td>
                      <td style={{ textAlign: "right" }}>
                        {formatBRL(result.monthly_variable_expenses, decimals)}
                      </td>
                    </tr>
                    <tr>
                      <td>Tributos Mensais</td>
                      <td style={{ textAlign: "right" }}>
                        {formatBRL(result.monthly_taxes_total, decimals)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
