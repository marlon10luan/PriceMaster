import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Database,
  HelpCircle,
  Search,
  ShieldCheck,
  Upload,
} from "lucide-react";
import {
  getFiscalBaseInfo,
  identifyFiscalClassification,
  importFiscalRulesJson,
  listFiscalRules,
} from "../../services/tauriApi";
import type {
  AppSettings,
  ConfidenceLevel,
  CustomerType,
  FiscalBaseMetadata,
  FiscalIdentificationResult,
  FiscalRuleEntry,
  OperationContext,
  OperationPurpose,
  ProductLookupQuery,
  ResolvedTaxPlan,
  TaxProfileConfig,
} from "../../types/pricing";

interface Props {
  settings: AppSettings;
  taxProfile: TaxProfileConfig;
  onApplyPlanToCalculator: (
    plan: ResolvedTaxPlan,
    cfg: TaxProfileConfig,
    productName?: string
  ) => void;
}

const CONFIDENCE_META: Record<
  ConfidenceLevel,
  { label: string; className: string }
> = {
  Confirmed: { label: "Identificação confirmada", className: "alert-success" },
  Suggested: { label: "Identificação sugerida", className: "alert-warning" },
  NeedsValidation: { label: "Necessita de validação", className: "alert-warning" },
  InsufficientInfo: { label: "Informação insuficiente", className: "alert-warning" },
  RuleNotFound: { label: "Regra não encontrada", className: "alert-error" },
};

export const FiscalIdentificationView: React.FC<Props> = ({
  settings,
  taxProfile,
  onApplyPlanToCalculator,
}) => {
  const [query, setQuery] = useState<ProductLookupQuery>({
    name: "",
    description: "",
    sku: "",
    ean: "",
    ncm: "",
  });
  const [operation, setOperation] = useState<OperationContext>({
    origin_uf: settings.state || "SP",
    destination_uf: settings.state || "SP",
    customer_type: "PessoaFisica",
    is_icms_taxpayer: false,
    purpose: "ConsumidorFinal",
    is_import: false,
  });
  const [eligiblePurchase, setEligiblePurchase] = useState("100");
  const [result, setResult] = useState<FiscalIdentificationResult | null>(null);
  const [baseInfo, setBaseInfo] = useState<FiscalBaseMetadata | null>(null);
  const [rules, setRules] = useState<FiscalRuleEntry[]>([]);
  const [importJson, setImportJson] = useState("");
  const [importVersion, setImportVersion] = useState("2026.2-manual");
  const [showImport, setShowImport] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const loadMeta = () => {
    getFiscalBaseInfo().then(setBaseInfo).catch(() => {});
    listFiscalRules().then(setRules).catch(() => {});
  };

  useEffect(() => {
    loadMeta();
  }, []);

  const handleLookup = async (confirmedNcm?: string) => {
    const res = await identifyFiscalClassification(
      query,
      taxProfile,
      operation,
      eligiblePurchase,
      confirmedNcm ?? null
    );
    setResult(res);
  };

  const handleImport = async () => {
    if (!importJson.trim()) return;
    const count = await importFiscalRulesJson(importJson, importVersion);
    setNotice(`${count} regra(s) fiscal(is) importada(s) para a base local.`);
    setImportJson("");
    setShowImport(false);
    loadMeta();
    setTimeout(() => setNotice(null), 4000);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      {/* Barra de Status da Base Offline */}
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
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <Database size={18} color="var(--brand-accent)" />
          <div>
            <strong>Base Fiscal Local (Modo Offline)</strong>
            <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
              {baseInfo
                ? `Versão ${baseInfo.version} • ${baseInfo.rules_count} regras • Atualizada em ${new Date(baseInfo.updated_at).toLocaleDateString("pt-BR")}`
                : "Carregando metadados..."}
            </div>
          </div>
        </div>
        <button
          className="btn btn-secondary"
          onClick={() => setShowImport((v) => !v)}
        >
          <Upload size={15} /> Atualizar / Importar Regras (JSON)
        </button>
      </div>

      {notice && (
        <div className="alert alert-success">
          <CheckCircle2 size={16} />
          <span>{notice}</span>
        </div>
      )}

      {showImport && (
        <div className="card">
          <div className="card-title">
            <span>Importação Manual de Pacote Fiscal (Offline)</span>
          </div>
          <div className="grid-2">
            <div className="field">
              <label>Versão do pacote</label>
              <input
                value={importVersion}
                onChange={(e) => setImportVersion(e.target.value)}
              />
            </div>
          </div>
          <div className="field" style={{ marginTop: 10 }}>
            <label>Cole o JSON de regras fiscais (array de FiscalRuleEntry)</label>
            <textarea
              rows={4}
              value={importJson}
              onChange={(e) => setImportJson(e.target.value)}
              placeholder='[{"ncm":"6403.99.90","cest":"28.058.00","description":"Calçados...","keywords":"calcado tenis sapato",...}]'
            />
          </div>
          <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 10 }}>
            <button className="btn btn-primary" onClick={handleImport}>
              Importar para SQLite
            </button>
          </div>
        </div>
      )}

      <div className="calc-layout">
        {/* COLUNA ESQUERDA: BUSCA + CONTEXTO DA OPERAÇÃO */}
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div className="card">
            <div className="card-title">
              <span>1. Identificação do Produto</span>
            </div>
            <div className="grid-2">
              <div className="field">
                <label>Nome do produto</label>
                <input
                  value={query.name}
                  onChange={(e) => setQuery({ ...query, name: e.target.value })}
                  placeholder="Ex: Camiseta, Autopeça, Perfume, Refrigerante..."
                />
              </div>
              <div className="field">
                <label>Código de barras EAN/GTIN</label>
                <input
                  value={query.ean}
                  onChange={(e) => setQuery({ ...query, ean: e.target.value })}
                  placeholder="Ex: 7891000200202"
                />
              </div>
              <div className="field">
                <label>NCM (quando conhecido)</label>
                <input
                  value={query.ncm}
                  onChange={(e) => setQuery({ ...query, ncm: e.target.value })}
                  placeholder="Ex: 8708.99.90"
                />
              </div>
              <div className="field">
                <label>Valor de compra base (R$) p/ créditos</label>
                <input
                  value={eligiblePurchase}
                  onChange={(e) => setEligiblePurchase(e.target.value)}
                />
              </div>
            </div>
            <div className="field" style={{ marginTop: 10 }}>
              <label>Descrição detalhada (ajuda a desambiguar)</label>
              <input
                value={query.description}
                onChange={(e) => setQuery({ ...query, description: e.target.value })}
                placeholder="Ex: filtro de óleo automotivo, camiseta de algodão..."
              />
            </div>
          </div>

          <div className="card">
            <div className="card-title">
              <span>2. Características da Operação</span>
            </div>
            <div className="grid-3">
              <div className="field">
                <label>UF Origem</label>
                <input
                  maxLength={2}
                  value={operation.origin_uf}
                  onChange={(e) =>
                    setOperation({
                      ...operation,
                      origin_uf: e.target.value.toUpperCase(),
                    })
                  }
                />
              </div>
              <div className="field">
                <label>UF Destino</label>
                <input
                  maxLength={2}
                  value={operation.destination_uf}
                  onChange={(e) =>
                    setOperation({
                      ...operation,
                      destination_uf: e.target.value.toUpperCase(),
                    })
                  }
                />
              </div>
              <div className="field">
                <label>Destinatário</label>
                <select
                  value={operation.customer_type}
                  onChange={(e) =>
                    setOperation({
                      ...operation,
                      customer_type: e.target.value as CustomerType,
                    })
                  }
                >
                  <option value="PessoaFisica">Pessoa Física</option>
                  <option value="PessoaJuridica">Pessoa Jurídica</option>
                </select>
              </div>
              <div className="field">
                <label>Finalidade</label>
                <select
                  value={operation.purpose}
                  onChange={(e) =>
                    setOperation({
                      ...operation,
                      purpose: e.target.value as OperationPurpose,
                    })
                  }
                >
                  <option value="ConsumidorFinal">Consumidor Final</option>
                  <option value="Revenda">Revenda</option>
                </select>
              </div>
              <div style={{ display: "flex", alignItems: "end", paddingBottom: 8 }}>
                <label className="checkbox-inline">
                  <input
                    type="checkbox"
                    checked={operation.is_icms_taxpayer}
                    onChange={(e) =>
                      setOperation({
                        ...operation,
                        is_icms_taxpayer: e.target.checked,
                      })
                    }
                  />
                  Destinatário contribuinte ICMS
                </label>
              </div>
            </div>

            <div style={{ marginTop: 14, display: "flex", justifyContent: "flex-end" }}>
              <button className="btn btn-primary" onClick={() => handleLookup()}>
                <Search size={15} /> Identificar Tributação
              </button>
            </div>
          </div>

          <div className="card">
            <div className="card-title">
              <span>Catálogo Local Disponível ({rules.length} NCMs)</span>
            </div>
            <div className="table-wrap" style={{ maxHeight: 220, overflowY: "auto" }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>NCM</th>
                    <th>Descrição</th>
                    <th>Regime</th>
                  </tr>
                </thead>
                <tbody>
                  {rules.map((r) => (
                    <tr
                      key={r.ncm}
                      style={{ cursor: "pointer" }}
                      onClick={() => {
                        setQuery({
                          ...query,
                          ncm: r.ncm,
                          name: r.description,
                        });
                      }}
                    >
                      <td>
                        <strong>{r.ncm}</strong>
                      </td>
                      <td>{r.description}</td>
                      <td>
                        {r.is_monophasic_pis_cofins ? "Monofásico " : ""}
                        {r.has_icms_st_regime ? "ICMS-ST" : "Normal"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* COLUNA DIREITA: CONFERÊNCIA TRIBUTÁRIA */}
        <div className="card">
          <div className="card-title">
            <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <ShieldCheck size={17} /> Conferência Tributária
            </span>
          </div>

          {!result ? (
            <p style={{ color: "var(--text-muted)" }}>
              Informe os dados do produto ao lado e clique em{" "}
              <strong>Identificar Tributação</strong>.
            </p>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div className={`alert ${CONFIDENCE_META[result.confidence].className}`}>
                {result.confidence === "Confirmed" ? (
                  <CheckCircle2 size={16} />
                ) : result.confidence === "NeedsValidation" ? (
                  <HelpCircle size={16} />
                ) : (
                  <AlertTriangle size={16} />
                )}
                <div>
                  <strong>{CONFIDENCE_META[result.confidence].label}:</strong>{" "}
                  {result.message}
                </div>
              </div>

              {/* Candidatos para desambiguação */}
              {result.confidence === "NeedsValidation" &&
                result.candidates.length > 0 && (
                  <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    <strong>Selecione a classificação correta:</strong>
                    {result.candidates.map((c) => (
                      <div
                        key={c.rule.ncm}
                        className="card"
                        style={{
                          padding: 10,
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          gap: 10,
                        }}
                      >
                        <div>
                          <strong>NCM {c.rule.ncm}</strong> — {c.rule.description}
                          <div style={{ fontSize: 11, color: "var(--text-muted)" }}>
                            {c.match_reason} • CEST {c.rule.cest || "—"}
                          </div>
                        </div>
                        <button
                          className="btn btn-primary"
                          style={{ padding: "6px 10px", fontSize: 12 }}
                          onClick={() => handleLookup(c.rule.ncm)}
                        >
                          Confirmar
                        </button>
                      </div>
                    ))}
                  </div>
                )}

              {result.selected_rule && (
                <>
                  <div className="grid-2" style={{ gap: 10 }}>
                    <div className="kpi-card">
                      <div className="kpi-label">NCM / CEST</div>
                      <div className="kpi-value" style={{ fontSize: 16 }}>
                        {result.selected_rule.ncm}
                      </div>
                      <div className="kpi-sub">
                        CEST: {result.selected_rule.cest || "Não aplicável"}
                      </div>
                    </div>
                    <div className="kpi-card">
                      <div className="kpi-label">CFOP Sugerido / Códigos</div>
                      <div className="kpi-value" style={{ fontSize: 16 }}>
                        CFOP {result.suggested_cfop}
                      </div>
                      <div className="kpi-sub">
                        CST ICMS {result.selected_rule.cst_icms} | CSOSN{" "}
                        {result.selected_rule.csosn} | PIS/COFINS{" "}
                        {result.selected_rule.cst_pis_cofins}
                      </div>
                    </div>
                  </div>

                  <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>
                    <div>
                      <strong>cClassTrib (Reforma):</strong>{" "}
                      {result.selected_rule.cclass_trib}
                    </div>
                    <div>
                      <strong>Enquadramento:</strong>{" "}
                      {result.selected_rule.is_monophasic_pis_cofins
                        ? "Monofásico/Alíquota Zero PIS/COFINS"
                        : "Tributação padrão PIS/COFINS"}{" "}
                      •{" "}
                      {result.selected_rule.has_icms_st_regime
                        ? "Sujeito a ICMS-ST"
                        : "Sem ICMS-ST"}
                      {result.difal_applicable ? " • DIFAL aplicável" : ""}
                    </div>
                    <div>
                      <strong>Fonte legal:</strong> {result.selected_rule.legal_source} (
                      Vigência: {result.selected_rule.effective_from})
                    </div>
                  </div>

                  {result.pending_info.length > 0 && (
                    <div className="alert alert-warning">
                      <AlertTriangle size={16} />
                      <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
                        <strong>Informações pendentes para cálculo completo:</strong>
                        {result.pending_info.map((p, i) => (
                          <span key={i}>• {p}</span>
                        ))}
                      </div>
                    </div>
                  )}

                  {result.resolved_tax_plan && (
                    <>
                      <div className="table-wrap">
                        <table className="data-table">
                          <thead>
                            <tr>
                              <th>Tributo Identificado</th>
                              <th style={{ textAlign: "right" }}>Alíquota</th>
                            </tr>
                          </thead>
                          <tbody>
                            {result.resolved_tax_plan.tax_components.map((t, i) => (
                              <tr key={i}>
                                <td>{t.name}</td>
                                <td style={{ textAlign: "right", fontWeight: 700 }}>
                                  {t.rate_percent ?? "—"}%
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
                        {result.confidence !== "Confirmed" && (
                          <button
                            className="btn btn-secondary"
                            onClick={() => handleLookup(result.selected_rule!.ncm)}
                          >
                            Confirmar Classificação
                          </button>
                        )}
                        <button
                          className="btn btn-primary"
                          onClick={() =>
                            onApplyPlanToCalculator(
                              result.resolved_tax_plan!,
                              taxProfile,
                              query.name || result.selected_rule!.description
                            )
                          }
                        >
                          Confirmar e Aplicar na Calculadora <ArrowRight size={15} />
                        </button>
                      </div>
                    </>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
