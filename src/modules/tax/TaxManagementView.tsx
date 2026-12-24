import React, { useEffect, useState } from "react";
import { ArrowRight, CheckCircle2, Landmark, Save } from "lucide-react";
import { resolveTaxPlan, saveTaxProfile } from "../../services/tauriApi";
import { CustomTaxConfigurator } from "./CustomTaxConfigurator";
import type {
  PresumidoActivity,
  ResolvedTaxPlan,
  SimplesAnexo,
  TaxProfileConfig,
  TaxRegime,
} from "../../types/pricing";

interface Props {
  taxProfile: TaxProfileConfig;
  setTaxProfile: React.Dispatch<React.SetStateAction<TaxProfileConfig>>;
  onApplyToCalculator: (plan: ResolvedTaxPlan, cfg: TaxProfileConfig) => void;
}

function cleanNumOrNull(v: string): string | null {
  const t = v.trim().replace(",", ".");
  return t === "" ? null : t;
}

export const TaxManagementView: React.FC<Props> = ({
  taxProfile,
  setTaxProfile,
  onApplyToCalculator,
}) => {
  const [viewMode, setViewMode] = useState<"regimes" | "custom">("regimes");
  const [samplePurchase, setSamplePurchase] = useState("100");
  const [plan, setPlan] = useState<ResolvedTaxPlan | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    let cancelled = false;
    resolveTaxPlan(taxProfile, samplePurchase)
      .then((res) => {
        if (!cancelled) {
          setPlan(res);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) setError(String(err));
      });
    return () => {
      cancelled = true;
    };
  }, [taxProfile, samplePurchase]);

  const handleSave = async () => {
    await saveTaxProfile(taxProfile);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 3000);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div className="card" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
        <div className="segmented">
          <button
            className={viewMode === "regimes" ? "active" : ""}
            onClick={() => setViewMode("regimes")}
          >
            Regimes Brasileiros (Simples / Presumido / Real)
          </button>
          <button
            className={viewMode === "custom" ? "active" : ""}
            onClick={() => setViewMode("custom")}
          >
            Configurador Livre de Tributos (Reforma / Personalizado)
          </button>
        </div>
      </div>

      {viewMode === "custom" ? (
        <CustomTaxConfigurator
          taxProfile={taxProfile}
          onApplyToCalculator={onApplyToCalculator}
        />
      ) : (
      <>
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
            className={taxProfile.regime === "SimplesNacional" ? "active" : ""}
            onClick={() =>
              setTaxProfile((p) => ({ ...p, regime: "SimplesNacional" as TaxRegime }))
            }
          >
            Simples Nacional
          </button>
          <button
            className={taxProfile.regime === "LucroPresumido" ? "active" : ""}
            onClick={() =>
              setTaxProfile((p) => ({ ...p, regime: "LucroPresumido" as TaxRegime }))
            }
          >
            Lucro Presumido
          </button>
          <button
            className={taxProfile.regime === "LucroReal" ? "active" : ""}
            onClick={() =>
              setTaxProfile((p) => ({ ...p, regime: "LucroReal" as TaxRegime }))
            }
          >
            Lucro Real
          </button>
        </div>

        <div style={{ display: "flex", gap: 8 }}>
          <button className="btn btn-secondary" onClick={handleSave}>
            <Save size={15} /> Salvar Perfil Tributário
          </button>
          <button
            className="btn btn-primary"
            disabled={!plan}
            onClick={async () => {
              if (!plan) return;
              await saveTaxProfile(taxProfile);
              onApplyToCalculator(plan, taxProfile);
            }}
          >
            Aplicar na Calculadora <ArrowRight size={15} />
          </button>
        </div>
      </div>

      {savedNotice && (
        <div className="alert alert-success">
          <CheckCircle2 size={16} />
          <span>Perfil tributário salvo no banco SQLite local.</span>
        </div>
      )}

      {error && <div className="alert alert-error">{error}</div>}

      <div className="calc-layout">
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {taxProfile.regime === "SimplesNacional" && (
            <div className="card">
              <div className="card-title">
                <span>Parâmetros do Simples Nacional (LC 123/2006)</span>
              </div>
              <div className="grid-3">
                <div className="field">
                  <label>Anexo</label>
                  <select
                    value={taxProfile.simples_anexo}
                    onChange={(e) =>
                      setTaxProfile((p) => ({
                        ...p,
                        simples_anexo: e.target.value as SimplesAnexo,
                      }))
                    }
                  >
                    <option value="AnexoI">Anexo I — Comércio</option>
                    <option value="AnexoII">Anexo II — Indústria</option>
                    <option value="AnexoIII">Anexo III — Serviços (Geral)</option>
                    <option value="AnexoIV">Anexo IV — Serviços (CPP fora)</option>
                    <option value="AnexoV">Anexo V — Serviços (Fator R &lt; 28%)</option>
                  </select>
                </div>
                <div className="field">
                  <label>RBT12 — Receita Bruta 12 meses (R$)</label>
                  <input
                    value={taxProfile.rbt12 ?? ""}
                    onChange={(e) =>
                      setTaxProfile((p) => ({
                        ...p,
                        rbt12: cleanNumOrNull(e.target.value),
                      }))
                    }
                    placeholder="Ex: 300000"
                  />
                </div>
                <div className="field">
                  <label>Alíquota efetiva manual (%) (opcional)</label>
                  <input
                    value={taxProfile.simples_manual_effective_rate_pct ?? ""}
                    onChange={(e) =>
                      setTaxProfile((p) => ({
                        ...p,
                        simples_manual_effective_rate_pct: cleanNumOrNull(e.target.value),
                      }))
                    }
                    placeholder="Deixe vazio p/ automático"
                  />
                </div>
              </div>
              <div style={{ display: "flex", gap: 18, marginTop: 14, flexWrap: "wrap" }}>
                <label className="checkbox-inline">
                  <input
                    type="checkbox"
                    checked={taxProfile.simples_icms_st_segregation}
                    onChange={(e) =>
                      setTaxProfile((p) => ({
                        ...p,
                        simples_icms_st_segregation: e.target.checked,
                      }))
                    }
                  />
                  Segregar ICMS-ST do DAS (produto com ST já retida)
                </label>
                <label className="checkbox-inline">
                  <input
                    type="checkbox"
                    checked={taxProfile.simples_monophasic_pis_cofins}
                    onChange={(e) =>
                      setTaxProfile((p) => ({
                        ...p,
                        simples_monophasic_pis_cofins: e.target.checked,
                      }))
                    }
                  />
                  Segregar PIS/COFINS Monofásico do DAS
                </label>
              </div>
            </div>
          )}

          {taxProfile.regime === "LucroPresumido" && (
            <div className="card">
              <div className="card-title">
                <span>Parâmetros do Lucro Presumido (Lei 9.249/95 e 9.718/98)</span>
              </div>
              <div className="grid-2">
                <div className="field">
                  <label>Atividade econômica (base presumida)</label>
                  <select
                    value={taxProfile.presumido_activity}
                    onChange={(e) =>
                      setTaxProfile((p) => ({
                        ...p,
                        presumido_activity: e.target.value as PresumidoActivity,
                      }))
                    }
                  >
                    <option value="CommerceOrIndustry">
                      Comércio / Indústria (IRPJ 8% | CSLL 12%)
                    </option>
                    <option value="PassengerTransport">
                      Transporte Passageiros (IRPJ 16% | CSLL 12%)
                    </option>
                    <option value="ServicesGeneral">
                      Serviços em Geral (IRPJ 32% | CSLL 32%)
                    </option>
                    <option value="FuelResale">
                      Revenda de Combustíveis (IRPJ 1,6% | CSLL 12%)
                    </option>
                  </select>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 8, justifyContent: "center" }}>
                  <label className="checkbox-inline">
                    <input
                      type="checkbox"
                      checked={taxProfile.presumido_include_irpj_additional_10pct}
                      onChange={(e) =>
                        setTaxProfile((p) => ({
                          ...p,
                          presumido_include_irpj_additional_10pct: e.target.checked,
                        }))
                      }
                    />
                    Incluir adicional de IRPJ (10%) na alíquota
                  </label>
                  <label className="checkbox-inline">
                    <input
                      type="checkbox"
                      checked={taxProfile.monophasic_pis_cofins_zero}
                      onChange={(e) =>
                        setTaxProfile((p) => ({
                          ...p,
                          monophasic_pis_cofins_zero: e.target.checked,
                        }))
                      }
                    />
                    Produto Monofásico / Alíquota Zero de PIS/COFINS
                  </label>
                </div>
              </div>
            </div>
          )}

          {taxProfile.regime === "LucroReal" && (
            <div className="card">
              <div className="card-title">
                <span>Parâmetros do Lucro Real (PIS 1,65% | COFINS 7,60% | IRPJ/CSLL s/ Lucro)</span>
              </div>
              <div className="grid-2">
                <div className="field">
                  <label>Valor de compra base para simular créditos (R$)</label>
                  <input
                    value={samplePurchase}
                    onChange={(e) => setSamplePurchase(e.target.value)}
                  />
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 8, justifyContent: "center" }}>
                  <label className="checkbox-inline">
                    <input
                      type="checkbox"
                      checked={taxProfile.real_credit_pis_cofins_on_purchase}
                      onChange={(e) =>
                        setTaxProfile((p) => ({
                          ...p,
                          real_credit_pis_cofins_on_purchase: e.target.checked,
                        }))
                      }
                    />
                    Aproveitar crédito PIS/COFINS (9,25%) na compra
                  </label>
                  <label className="checkbox-inline">
                    <input
                      type="checkbox"
                      checked={taxProfile.real_include_irpj_additional_10pct}
                      onChange={(e) =>
                        setTaxProfile((p) => ({
                          ...p,
                          real_include_irpj_additional_10pct: e.target.checked,
                        }))
                      }
                    />
                    Incluir adicional de IRPJ (10%) sobre o resultado
                  </label>
                  <label className="checkbox-inline">
                    <input
                      type="checkbox"
                      checked={taxProfile.monophasic_pis_cofins_zero}
                      onChange={(e) =>
                        setTaxProfile((p) => ({
                          ...p,
                          monophasic_pis_cofins_zero: e.target.checked,
                        }))
                      }
                    />
                    Produto Monofásico de PIS/COFINS
                  </label>
                </div>
              </div>
            </div>
          )}

          <div className="card">
            <div className="card-title">
              <span>Tributos Estaduais, Municipais e IPI (alíquota real da operação)</span>
            </div>
            <div className="grid-3">
              {taxProfile.regime !== "SimplesNacional" && (
                <>
                  <div className="field">
                    <label>ICMS na venda (%)</label>
                    <input
                      value={taxProfile.icms_rate_pct ?? ""}
                      onChange={(e) =>
                        setTaxProfile((p) => ({
                          ...p,
                          icms_rate_pct: cleanNumOrNull(e.target.value),
                        }))
                      }
                      placeholder="Não informado"
                    />
                  </div>
                  <div className="field">
                    <label>Redução de base ICMS (%)</label>
                    <input
                      value={taxProfile.icms_reduction_pct ?? ""}
                      onChange={(e) =>
                        setTaxProfile((p) => ({
                          ...p,
                          icms_reduction_pct: cleanNumOrNull(e.target.value),
                        }))
                      }
                      placeholder="0"
                    />
                  </div>
                  <div className="field">
                    <label>Crédito ICMS na compra (%)</label>
                    <input
                      value={taxProfile.icms_purchase_credit_rate_pct ?? ""}
                      onChange={(e) =>
                        setTaxProfile((p) => ({
                          ...p,
                          icms_purchase_credit_rate_pct: cleanNumOrNull(e.target.value),
                        }))
                      }
                      placeholder="0"
                    />
                  </div>
                </>
              )}
              <div className="field">
                <label>ICMS-ST na saída (% por fora)</label>
                <input
                  value={taxProfile.icms_st_rate_pct ?? ""}
                  onChange={(e) =>
                    setTaxProfile((p) => ({
                      ...p,
                      icms_st_rate_pct: cleanNumOrNull(e.target.value),
                    }))
                  }
                  placeholder="Não informado"
                />
              </div>
              <div className="field">
                <label>DIFAL (%)</label>
                <input
                  value={taxProfile.difal_rate_pct ?? ""}
                  onChange={(e) =>
                    setTaxProfile((p) => ({
                      ...p,
                      difal_rate_pct: cleanNumOrNull(e.target.value),
                    }))
                  }
                  placeholder="Não informado"
                />
              </div>
              <div className="field">
                <label>FCP (%)</label>
                <input
                  value={taxProfile.fcp_rate_pct ?? ""}
                  onChange={(e) =>
                    setTaxProfile((p) => ({
                      ...p,
                      fcp_rate_pct: cleanNumOrNull(e.target.value),
                    }))
                  }
                  placeholder="Não informado"
                />
              </div>
              <div className="field">
                <label>IPI na saída (% por fora)</label>
                <input
                  value={taxProfile.ipi_rate_pct ?? ""}
                  onChange={(e) =>
                    setTaxProfile((p) => ({
                      ...p,
                      ipi_rate_pct: cleanNumOrNull(e.target.value),
                    }))
                  }
                  placeholder="Não informado"
                />
              </div>
              {taxProfile.regime !== "SimplesNacional" && (
                <div className="field">
                  <label>ISS municipal (%)</label>
                  <input
                    value={taxProfile.iss_rate_pct ?? ""}
                    onChange={(e) =>
                      setTaxProfile((p) => ({
                        ...p,
                        iss_rate_pct: cleanNumOrNull(e.target.value),
                      }))
                    }
                    placeholder="Não informado"
                  />
                </div>
              )}
            </div>
          </div>
        </div>

        {/* COLUNA DIREITA: PRÉVIA DA APURAÇÃO TRIBUTÁRIA */}
        <div className="card">
          <div className="card-title">
            <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <Landmark size={17} /> Prévia da Estrutura Tributária
            </span>
          </div>
          {plan ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {plan.simples_details && (
                <div className="grid-2" style={{ gap: 10 }}>
                  <div className="kpi-card">
                    <div className="kpi-label">
                      Faixa {plan.simples_details.bracket} — Alíquota Nominal
                    </div>
                    <div className="kpi-value">{plan.simples_details.nominal_rate_pct}%</div>
                    <div className="kpi-sub">
                      Dedução: R$ {plan.simples_details.deduction_amount}
                    </div>
                  </div>
                  <div className="kpi-card">
                    <div className="kpi-label">Alíquota Efetiva Final (DAS)</div>
                    <div className="kpi-value positive">
                      {plan.simples_details.final_das_rate_pct}%
                    </div>
                    <div className="kpi-sub">
                      Bruta: {plan.simples_details.gross_effective_rate_pct}% | Segregado:{" "}
                      {plan.simples_details.segregated_rate_pct}%
                    </div>
                  </div>
                </div>
              )}

              {Number(plan.purchase_recoverable_credit_amount) > 0 && (
                <div className="alert alert-success">
                  <span>
                    Crédito tributário recuperável na compra (base R$ {samplePurchase}):{" "}
                    <strong>R$ {plan.purchase_recoverable_credit_amount}</strong>
                  </span>
                </div>
              )}

              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Tributo</th>
                      <th>Incidência</th>
                      <th style={{ textAlign: "right" }}>Alíquota</th>
                    </tr>
                  </thead>
                  <tbody>
                    {plan.tax_components.map((t, i) => (
                      <tr key={i}>
                        <td>{t.name}</td>
                        <td>
                          {t.calculation_type === "InsideGrossPrice"
                            ? "Por dentro (s/ venda)"
                            : t.calculation_type === "OutsideAddedToPrice"
                              ? "Por fora (soma ao preço)"
                              : "Sobre o lucro"}
                        </td>
                        <td style={{ textAlign: "right", fontWeight: 700 }}>
                          {t.rate_percent ?? "—"}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {plan.legal_notes.length > 0 && (
                <div
                  style={{
                    fontSize: 12,
                    color: "var(--text-secondary)",
                    display: "flex",
                    flexDirection: "column",
                    gap: 4,
                  }}
                >
                  <strong>Fundamentação / Notas:</strong>
                  {plan.legal_notes.map((n, idx) => (
                    <span key={idx}>• {n}</span>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <p style={{ color: "var(--text-muted)" }}>Carregando prévia tributária...</p>
          )}
        </div>
      </div>
      </>
      )}
    </div>
  );
};
