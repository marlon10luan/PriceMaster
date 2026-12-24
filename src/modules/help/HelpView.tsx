import React, { useMemo, useState } from "react";
import { BookOpen, CheckCircle2, HelpCircle, Search } from "lucide-react";
import { HELP_GUIDES } from "./helpCatalog";

export const HelpView: React.FC = () => {
  const [search, setSearch] = useState("");
  const [selectedGuideId, setSelectedGuideId] = useState<string>("all");

  const filteredGuides = useMemo(() => {
    const q = search.trim().toLowerCase();
    return HELP_GUIDES.filter((g) => {
      if (selectedGuideId !== "all" && g.id !== selectedGuideId) return false;
      if (!q) return true;
      const haystack = [
        g.moduleName,
        g.summary,
        g.whenToUse,
        g.formula ?? "",
        ...g.fields.flatMap((f) => [f.field, f.meaning, f.tip ?? ""]),
        g.example.title,
        g.example.explanation,
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [search, selectedGuideId]);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      {/* Cabeçalho + Busca + Filtro */}
      <div className="card">
        <div className="card-title">
          <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
            <HelpCircle size={18} /> Central de Ajuda Completa — Manual Campo a Campo & Exemplos
          </span>
        </div>
        <p style={{ margin: "0 0 12px", fontSize: 13, color: "var(--text-secondary)" }}>
          Entenda exatamente o que preencher em cada campo, como os cálculos funcionam e confira exemplos práticos de preenchimento e resultado esperado.
        </p>

        <div className="grid-2" style={{ gap: 10 }}>
          <div className="field">
            <label style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <Search size={13} /> Buscar por campo, fórmula ou dúvida
            </label>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Ex: markup, RBT12, ROI, CMV, CBS, ponto de equilíbrio..."
            />
          </div>
          <div className="field">
            <label style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <BookOpen size={13} /> Filtrar por módulo
            </label>
            <select
              value={selectedGuideId}
              onChange={(e) => setSelectedGuideId(e.target.value)}
            >
              <option value="all">Todos os módulos ({HELP_GUIDES.length})</option>
              {HELP_GUIDES.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.moduleName}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {filteredGuides.length === 0 && (
        <div className="card" style={{ textAlign: "center", padding: 24, opacity: 0.75 }}>
          Nenhum tópico encontrado para "{search}". Tente outro termo.
        </div>
      )}

      {/* Cards detalhados por módulo */}
      {filteredGuides.map((guide) => (
        <div key={guide.id} className="card" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div>
            <div className="card-title" style={{ marginBottom: 6 }}>
              {guide.moduleName}
            </div>
            <p style={{ margin: "0 0 6px", fontSize: 13 }}>{guide.summary}</p>
            <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>
              <strong>Quando usar:</strong> {guide.whenToUse}
            </div>
          </div>

          {guide.formula && (
            <div
              style={{
                padding: "8px 12px",
                borderRadius: 6,
                background: "var(--bg-subtle, rgba(148,163,184,0.1))",
                fontFamily: "monospace",
                fontSize: 12,
              }}
            >
              <strong>Fórmula:</strong> {guide.formula}
            </div>
          )}

          {/* Explicação campo a campo */}
          <div>
            <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 8 }}>
              O que significa cada campo preenchível:
            </div>
            <div style={{ overflowX: "auto" }}>
              <table className="table">
                <thead>
                  <tr>
                    <th style={{ width: "32%" }}>Campo / Item</th>
                    <th>Explicação Prática</th>
                  </tr>
                </thead>
                <tbody>
                  {guide.fields.map((f) => (
                    <tr key={f.field}>
                      <td style={{ fontWeight: 600 }}>{f.field}</td>
                      <td>
                        <div>{f.meaning}</div>
                        {f.tip && (
                          <div style={{ fontSize: 11, opacity: 0.75, marginTop: 2 }}>
                            Dica: {f.tip}
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Exemplo prático de preenchimento e resultado */}
          <div
            style={{
              padding: 14,
              borderRadius: 8,
              border: "1px solid rgba(22,163,74,0.35)",
              background: "rgba(22,163,74,0.06)",
            }}
          >
            <div
              style={{
                fontWeight: 700,
                fontSize: 13,
                marginBottom: 10,
                display: "flex",
                alignItems: "center",
                gap: 6,
              }}
            >
              <CheckCircle2 size={15} color="#16a34a" />
              {guide.example.title}
            </div>
            <div className="grid-2" style={{ gap: 12 }}>
              <div>
                <div style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase", opacity: 0.75, marginBottom: 6 }}>
                  Como preencher (Entrada)
                </div>
                {guide.example.filledInputs.map((item) => (
                  <div key={item.label} style={{ fontSize: 12, marginBottom: 4 }}>
                    <strong>{item.label}:</strong> {item.value}
                  </div>
                ))}
              </div>
              <div>
                <div style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase", opacity: 0.75, marginBottom: 6 }}>
                  Resultado esperado (Saída)
                </div>
                {guide.example.expectedResult.map((item) => (
                  <div key={item.label} style={{ fontSize: 12, marginBottom: 4 }}>
                    <strong>{item.label}:</strong> {item.value}
                  </div>
                ))}
              </div>
            </div>
            <div style={{ fontSize: 12, opacity: 0.85, marginTop: 8, borderTop: "1px solid rgba(148,163,184,0.2)", paddingTop: 8 }}>
              <strong>Por que isso importa:</strong> {guide.example.explanation}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};
