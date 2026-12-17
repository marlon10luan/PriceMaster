import React, { useState } from "react";
import { FolderOpen, Search, Trash2 } from "lucide-react";
import { deleteHistory } from "../../services/tauriApi";
import { formatBRL, formatDecimalBR, formatPercentBR } from "../../utils/format";
import type { CalculationHistoryRecord } from "../../types/pricing";

interface Props {
  history: CalculationHistoryRecord[];
  onRefresh: () => void;
  onReopenDraft: (record: CalculationHistoryRecord) => void;
}

export const HistoryView: React.FC<Props> = ({
  history,
  onRefresh,
  onReopenDraft,
}) => {
  const [search, setSearch] = useState("");

  const filtered = history.filter((h) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      h.product_name.toLowerCase().includes(q) ||
      h.mode_label.toLowerCase().includes(q) ||
      h.tax_regime.toLowerCase().includes(q)
    );
  });

  const handleDelete = async (id: number) => {
    await deleteHistory(id);
    onRefresh();
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div className="card" style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <Search size={16} color="var(--text-muted)" />
        <input
          style={{
            width: "100%",
            maxWidth: 420,
            padding: "8px 10px",
            borderRadius: 7,
            border: "1px solid var(--border-strong)",
            background: "var(--bg-surface)",
            color: "var(--text-primary)",
          }}
          placeholder="Filtrar histórico por produto, modalidade ou regime..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="card">
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Data / Hora</th>
                <th>Produto</th>
                <th>Modalidade</th>
                <th style={{ textAlign: "right" }}>Custo Efetivo</th>
                <th style={{ textAlign: "right" }}>Preço Base</th>
                <th style={{ textAlign: "right" }}>Lucro</th>
                <th style={{ textAlign: "right" }}>Margem</th>
                <th style={{ textAlign: "right" }}>Markup</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={9} style={{ textAlign: "center", color: "var(--text-muted)" }}>
                    Nenhum cálculo salvo no histórico ainda.
                  </td>
                </tr>
              ) : (
                filtered.map((h) => (
                  <tr key={h.id}>
                    <td>{new Date(h.created_at).toLocaleString("pt-BR")}</td>
                    <td>
                      <strong>{h.product_name}</strong>
                    </td>
                    <td>{h.mode_label}</td>
                    <td style={{ textAlign: "right" }}>{formatBRL(h.effective_cost)}</td>
                    <td style={{ textAlign: "right" }}>{formatBRL(h.selling_price_base)}</td>
                    <td
                      style={{
                        textAlign: "right",
                        color:
                          Number(h.estimated_profit) >= 0
                            ? "var(--positive)"
                            : "var(--negative)",
                        fontWeight: 700,
                      }}
                    >
                      {formatBRL(h.estimated_profit)}
                    </td>
                    <td style={{ textAlign: "right" }}>{formatPercentBR(h.profit_margin_percent)}</td>
                    <td style={{ textAlign: "right" }}>{formatDecimalBR(h.markup_multiplier)}x</td>
                    <td>
                      <div className="row-actions">
                        <button
                          className="btn btn-primary"
                          style={{ padding: "5px 9px", fontSize: 12 }}
                          onClick={() => onReopenDraft(h)}
                        >
                          <FolderOpen size={13} /> Reabrir
                        </button>
                        {h.id && (
                          <button
                            className="btn btn-danger"
                            style={{ padding: "5px 8px" }}
                            onClick={() => handleDelete(h.id!)}
                          >
                            <Trash2 size={13} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
