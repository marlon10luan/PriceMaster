import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Plus,
  Save,
  Sparkles,
  Trash2,
} from "lucide-react";
import type {
  ResolvedTaxPlan,
  TaxCalculationType,
  TaxComponentInput,
  TaxIncidenceScope,
  TaxProfileConfig,
} from "../../types/pricing";
import {
  type CustomTaxPresetRecord,
  deleteCustomTaxPreset,
  listCustomTaxPresets,
  upsertCustomTaxPreset,
} from "./customTaxApi";

interface Props {
  taxProfile: TaxProfileConfig;
  onApplyToCalculator: (plan: ResolvedTaxPlan, cfg: TaxProfileConfig) => void;
}

const STARTER_TEMPLATES: Array<{
  name: string;
  description: string;
  purchase_credit_rate_pct: string;
  components: TaxComponentInput[];
}> = [
  {
    name: "Transição 2026 (Teste CBS + IBS)",
    description: "Alíquotas teste de 2026 (0,9% CBS + 0,1% IBS) somadas ao regime atual.",
    purchase_credit_rate_pct: "1",
    components: [
      {
        name: "CBS (Federal — Teste 2026)",
        rate_percent: "0.9",
        fixed_amount: null,
        calculation_type: "OutsideAddedToPrice",
        scope: "OnOperation",
        active: true,
      },
      {
        name: "IBS (Estados/Municípios — Teste 2026)",
        rate_percent: "0.1",
        fixed_amount: null,
        calculation_type: "OutsideAddedToPrice",
        scope: "OnOperation",
        active: true,
      },
    ],
  },
  {
    name: "Reforma Plena Padrão (CBS 8,8% + IBS 17,7%)",
    description: "Alíquota de referência estimada (26,5%) por fora com crédito pleno na compra.",
    purchase_credit_rate_pct: "26.5",
    components: [
      {
        name: "CBS (Federal)",
        rate_percent: "8.8",
        fixed_amount: null,
        calculation_type: "OutsideAddedToPrice",
        scope: "OnOperation",
        active: true,
      },
      {
        name: "IBS (Estadual + Municipal)",
        rate_percent: "17.7",
        fixed_amount: null,
        calculation_type: "OutsideAddedToPrice",
        scope: "OnOperation",
        active: true,
      },
    ],
  },
  {
    name: "Reforma Redução 60% (Saúde / Educação / Agro)",
    description: "Regime diferenciado com redução de 60% sobre CBS e IBS.",
    purchase_credit_rate_pct: "10.6",
    components: [
      {
        name: "CBS (-60%)",
        rate_percent: "3.52",
        fixed_amount: null,
        calculation_type: "OutsideAddedToPrice",
        scope: "OnOperation",
        active: true,
      },
      {
        name: "IBS (-60%)",
        rate_percent: "7.08",
        fixed_amount: null,
        calculation_type: "OutsideAddedToPrice",
        scope: "OnOperation",
        active: true,
      },
    ],
  },
  {
    name: "Personalizado (ICMS + PIS/COFINS + Seletivo)",
    description: "Modelo misto totalmente editável para cenários específicos.",
    purchase_credit_rate_pct: "12",
    components: [
      {
        name: "ICMS",
        rate_percent: "18",
        fixed_amount: null,
        calculation_type: "InsideGrossPrice",
        scope: "OnOperation",
        active: true,
      },
      {
        name: "PIS / COFINS",
        rate_percent: "3.65",
        fixed_amount: null,
        calculation_type: "InsideGrossPrice",
        scope: "OnOperation",
        active: true,
      },
      {
        name: "Imposto Seletivo (IS)",
        rate_percent: "0",
        fixed_amount: null,
        calculation_type: "OutsideAddedToPrice",
        scope: "OnOperation",
        active: false,
      },
    ],
  },
];

export const CustomTaxConfigurator: React.FC<Props> = ({
  taxProfile,
  onApplyToCalculator,
}) => {
  const [presets, setPresets] = useState<CustomTaxPresetRecord[]>([]);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [name, setName] = useState("Meu Perfil Tributário");
  const [description, setDescription] = useState("");
  const [purchaseCreditPct, setPurchaseCreditPct] = useState("0");
  const [samplePurchase, setSamplePurchase] = useState("100");
  const [components, setComponents] = useState<TaxComponentInput[]>(
    STARTER_TEMPLATES[0].components
  );
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const loadPresets = async () => {
    try {
      const list = await listCustomTaxPresets();
      setPresets(list);
    } catch (err) {
      setFeedback({ type: "error", text: String(err) });
    }
  };

  useEffect(() => {
    loadPresets();
  }, []);

  const addTaxRow = () => {
    setComponents((prev) => [
      ...prev,
      {
        name: "Novo Tributo",
        rate_percent: "0",
        fixed_amount: null,
        calculation_type: "OutsideAddedToPrice",
        scope: "OnOperation",
        active: true,
      },
    ]);
  };

  const updateRow = (idx: number, patch: Partial<TaxComponentInput>) => {
    setComponents((prev) => prev.map((c, i) => (i === idx ? { ...c, ...patch } : c)));
  };

  const removeRow = (idx: number) => {
    setComponents((prev) => prev.filter((_, i) => i !== idx));
  };

  const loadTemplate = (tpl: (typeof STARTER_TEMPLATES)[number]) => {
    setEditingId(null);
    setName(tpl.name);
    setDescription(tpl.description);
    setPurchaseCreditPct(tpl.purchase_credit_rate_pct);
    setComponents(tpl.components.map((c) => ({ ...c })));
    setFeedback(null);
  };

  const loadSavedPreset = (p: CustomTaxPresetRecord) => {
    setEditingId(p.id);
    setName(p.name);
    setDescription(p.description);
    setPurchaseCreditPct(p.purchase_credit_rate_pct || "0");
    try {
      const parsed = JSON.parse(p.components_json) as TaxComponentInput[];
      setComponents(Array.isArray(parsed) ? parsed : []);
    } catch {
      setComponents([]);
    }
    setFeedback(null);
  };

  const handleSavePreset = async () => {
    setFeedback(null);
    try {
      const savedId = await upsertCustomTaxPreset({
        id: editingId,
        name,
        description,
        purchase_credit_rate_pct: purchaseCreditPct.replace(",", ".") || "0",
        components_json: JSON.stringify(components),
      });
      setEditingId(savedId);
      await loadPresets();
      setFeedback({ type: "success", text: `Perfil "${name}" salvo no banco local!` });
    } catch (err) {
      setFeedback({ type: "error", text: String(err) });
    }
  };

  const handleDeletePreset = async (id: number) => {
    try {
      await deleteCustomTaxPreset(id);
      if (editingId === id) setEditingId(null);
      await loadPresets();
      setFeedback({ type: "success", text: "Perfil personalizado removido." });
    } catch (err) {
      setFeedback({ type: "error", text: String(err) });
    }
  };

  const activeComponents = components.filter((c) => c.active);
  const totalRateInside = activeComponents
    .filter((c) => c.calculation_type === "InsideGrossPrice")
    .reduce((acc, c) => acc + (Number((c.rate_percent || "0").replace(",", ".")) || 0), 0);
  const totalRateOutside = activeComponents
    .filter((c) => c.calculation_type === "OutsideAddedToPrice")
    .reduce((acc, c) => acc + (Number((c.rate_percent || "0").replace(",", ".")) || 0), 0);
  const purchaseVal = Number(samplePurchase.replace(",", ".")) || 0;
  const creditPct = Number(purchaseCreditPct.replace(",", ".")) || 0;
  const creditAmount = (purchaseVal * creditPct) / 100;

  const handleApplyToCalc = () => {
    const cleanedComponents: TaxComponentInput[] = components.map((c) => ({
      ...c,
      rate_percent:
        c.rate_percent && c.rate_percent.trim() !== ""
          ? c.rate_percent.trim().replace(",", ".")
          : null,
      fixed_amount:
        c.fixed_amount && c.fixed_amount.trim() !== ""
          ? c.fixed_amount.trim().replace(",", ".")
          : null,
    }));

    const resolvedPlan: ResolvedTaxPlan = {
      regime: taxProfile.regime,
      purchase_recoverable_credit_amount: creditAmount.toFixed(2),
      tax_components: cleanedComponents,
      simples_details: null,
      legal_notes: [
        `Perfil customizado "${name}" aplicado diretamente na calculadora.`,
        `Crédito na compra configurado: ${creditPct.toFixed(2)}% (R$ ${creditAmount.toFixed(2)} sobre R$ ${purchaseVal.toFixed(2)}).`,
      ],
    };
    onApplyToCalculator(resolvedPlan, taxProfile);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      {/* Modelos Prontos */}
      <div className="card">
        <div className="card-title">
          <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
            <Sparkles size={16} /> Modelos Rápidos (Base para Editar conforme a Legislação Evoluir)
          </span>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          {STARTER_TEMPLATES.map((tpl) => (
            <button
              key={tpl.name}
              type="button"
              className="btn btn-secondary"
              onClick={() => loadTemplate(tpl)}
            >
              {tpl.name}
            </button>
          ))}
        </div>
      </div>

      {feedback && (
        <div
          className={`alert ${feedback.type === "error" ? "alert-error" : "alert-success"}`}
          style={{ display: "flex", alignItems: "center", gap: 8 }}
        >
          {feedback.type === "success" ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Editor do Perfil */}
      <div className="card">
        <div
          className="card-title"
          style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}
        >
          <span>Montar Cesta de Tributos Personalizada</span>
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" className="btn btn-secondary" onClick={handleSavePreset}>
              <Save size={15} /> Salvar Perfil
            </button>
            <button type="button" className="btn btn-primary" onClick={handleApplyToCalc}>
              <ArrowRight size={15} /> Aplicar na Calculadora
            </button>
          </div>
        </div>

        <div className="grid-3" style={{ marginBottom: 14 }}>
          <div className="field">
            <label>Nome do Perfil Tributário</label>
            <input value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="field">
            <label>Crédito Recuperável na Compra (%)</label>
            <input
              value={purchaseCreditPct}
              onChange={(e) => setPurchaseCreditPct(e.target.value)}
              placeholder="Ex: 26,5 (não-cumulatividade)"
            />
          </div>
          <div className="field">
            <label>Compra de referência p/ simular crédito (R$)</label>
            <input
              value={samplePurchase}
              onChange={(e) => setSamplePurchase(e.target.value)}
            />
          </div>
        </div>

        <div className="field" style={{ marginBottom: 14 }}>
          <label>Observação / Base Legal (opcional)</label>
          <input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Ex: Lei Complementar 214/2025 — Alíquota reduzida setor X"
          />
        </div>

        {/* Tabela de tributos editáveis */}
        <div style={{ overflowX: "auto", marginBottom: 12 }}>
          <table className="table">
            <thead>
              <tr>
                <th>Ativo</th>
                <th>Nome do Tributo</th>
                <th>Alíquota (%)</th>
                <th>Fixo/Un (R$)</th>
                <th>Cálculo</th>
                <th>Escopo</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {components.map((comp, idx) => (
                <tr key={idx}>
                  <td>
                    <input
                      type="checkbox"
                      checked={comp.active}
                      onChange={(e) => updateRow(idx, { active: e.target.checked })}
                      style={{ width: "auto" }}
                    />
                  </td>
                  <td>
                    <input
                      value={comp.name}
                      onChange={(e) => updateRow(idx, { name: e.target.value })}
                    />
                  </td>
                  <td style={{ width: 100 }}>
                    <input
                      value={comp.rate_percent ?? ""}
                      onChange={(e) => updateRow(idx, { rate_percent: e.target.value })}
                      placeholder="0"
                    />
                  </td>
                  <td style={{ width: 100 }}>
                    <input
                      value={comp.fixed_amount ?? ""}
                      onChange={(e) => updateRow(idx, { fixed_amount: e.target.value })}
                      placeholder="0"
                    />
                  </td>
                  <td>
                    <select
                      value={comp.calculation_type}
                      onChange={(e) =>
                        updateRow(idx, {
                          calculation_type: e.target.value as TaxCalculationType,
                        })
                      }
                    >
                      <option value="InsideGrossPrice">Por Dentro (ICMS/Simples/ISS)</option>
                      <option value="OutsideAddedToPrice">Por Fora (CBS/IBS/IPI/IS)</option>
                      <option value="OnProfit">Sobre o Lucro (IRPJ/CSLL)</option>
                    </select>
                  </td>
                  <td>
                    <select
                      value={comp.scope}
                      onChange={(e) =>
                        updateRow(idx, { scope: e.target.value as TaxIncidenceScope })
                      }
                    >
                      <option value="OnOperation">Na Operação</option>
                      <option value="OnCompanyResult">No Resultado</option>
                    </select>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => removeRow(idx)}
                    >
                      <Trash2 size={14} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
          <button type="button" className="btn btn-secondary" onClick={addTaxRow}>
            <Plus size={15} /> Adicionar Tributo
          </button>
          <div style={{ fontSize: 13, opacity: 0.9 }}>
            Por dentro: <strong>{totalRateInside.toFixed(2)}%</strong> • Por fora:{" "}
            <strong>{totalRateOutside.toFixed(2)}%</strong> • Crédito estimado:{" "}
            <strong>R$ {creditAmount.toFixed(2).replace(".", ",")}</strong>
          </div>
        </div>
      </div>

      {/* Perfis Salvos */}
      {presets.length > 0 && (
        <div className="card">
          <div className="card-title">Perfis Tributários Salvos ({presets.length})</div>
          <div className="grid-2">
            {presets.map((p) => (
              <div
                key={p.id}
                style={{
                  padding: 12,
                  borderRadius: 8,
                  border:
                    editingId === p.id
                      ? "1px solid var(--brand-accent, #0f766e)"
                      : "1px solid var(--border-color, rgba(148,163,184,0.3))",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 10,
                }}
              >
                <div>
                  <div style={{ fontWeight: 600 }}>{p.name}</div>
                  <div style={{ fontSize: 12, opacity: 0.75 }}>
                    {p.description || "Perfil customizado"} • Crédito compra: {p.purchase_credit_rate_pct}%
                  </div>
                </div>
                <div style={{ display: "flex", gap: 6 }}>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => loadSavedPreset(p)}
                  >
                    Carregar
                  </button>
                  {p.id != null && (
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => handleDeletePreset(p.id!)}
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
