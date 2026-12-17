import React, { useState } from "react";
import { Calculator, Copy, Edit3, Plus, Search, Trash2 } from "lucide-react";
import { deleteProduct, upsertProduct } from "../../services/tauriApi";
import type { ProductRecord } from "../../types/pricing";

const EMPTY_PRODUCT: ProductRecord = {
  id: null,
  name: "",
  sku: "",
  ean: "",
  category: "",
  brand: "",
  supplier: "",
  unit: "UN",
  ncm: "",
  cest: "",
  fiscal_classification: "",
  purchase_cost: "0",
  other_costs: "0",
  desired_margin: "20",
  desired_markup: "2.0",
  current_price: "0",
  suggested_price: "0",
  stock_qty: "0",
  notes: "",
};

interface Props {
  products: ProductRecord[];
  onRefresh: () => void;
  onSendToCalculator: (product: ProductRecord) => void;
}

export const ProductsView: React.FC<Props> = ({
  products,
  onRefresh,
  onSendToCalculator,
}) => {
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<ProductRecord | null>(null);
  const [error, setError] = useState<string | null>(null);

  const filtered = products.filter((p) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      p.name.toLowerCase().includes(q) ||
      p.sku.toLowerCase().includes(q) ||
      p.ean.toLowerCase().includes(q) ||
      p.category.toLowerCase().includes(q) ||
      p.ncm.toLowerCase().includes(q)
    );
  });

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    try {
      setError(null);
      await upsertProduct(editing);
      setEditing(null);
      onRefresh();
    } catch (err) {
      setError(String(err));
    }
  };

  const handleDuplicate = async (p: ProductRecord) => {
    await upsertProduct({
      ...p,
      id: null,
      name: `${p.name} (Cópia)`,
      sku: p.sku ? `${p.sku}-COPIA` : "",
    });
    onRefresh();
  };

  const handleDelete = async (id: number) => {
    await deleteProduct(id);
    onRefresh();
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div
        className="card"
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
          flexWrap: "wrap",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8, flex: 1, minWidth: 240 }}>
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
            placeholder="Pesquisar por nome, SKU, EAN, categoria ou NCM..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <button
          className="btn btn-primary"
          onClick={() => setEditing({ ...EMPTY_PRODUCT })}
        >
          <Plus size={15} /> Novo Produto
        </button>
      </div>

      {editing && (
        <form className="card" onSubmit={handleSave}>
          <div className="card-title">
            <span>{editing.id ? "Editar Produto" : "Cadastrar Produto"}</span>
          </div>
          {error && (
            <div className="alert alert-error" style={{ marginBottom: 12 }}>
              {error}
            </div>
          )}
          <div className="grid-3">
            <div className="field">
              <label>Nome do produto *</label>
              <input
                required
                value={editing.name}
                onChange={(e) => setEditing({ ...editing, name: e.target.value })}
              />
            </div>
            <div className="field">
              <label>SKU</label>
              <input
                value={editing.sku}
                onChange={(e) => setEditing({ ...editing, sku: e.target.value })}
              />
            </div>
            <div className="field">
              <label>EAN / Código de barras</label>
              <input
                value={editing.ean}
                onChange={(e) => setEditing({ ...editing, ean: e.target.value })}
              />
            </div>
            <div className="field">
              <label>Categoria</label>
              <input
                value={editing.category}
                onChange={(e) => setEditing({ ...editing, category: e.target.value })}
              />
            </div>
            <div className="field">
              <label>Fornecedor</label>
              <input
                value={editing.supplier}
                onChange={(e) => setEditing({ ...editing, supplier: e.target.value })}
              />
            </div>
            <div className="field">
              <label>NCM</label>
              <input
                value={editing.ncm}
                onChange={(e) => setEditing({ ...editing, ncm: e.target.value })}
                placeholder="Ex: 6109.10.00"
              />
            </div>
            <div className="field">
              <label>Custo de compra (R$)</label>
              <input
                value={editing.purchase_cost}
                onChange={(e) =>
                  setEditing({ ...editing, purchase_cost: e.target.value })
                }
              />
            </div>
            <div className="field">
              <label>Outros custos (R$)</label>
              <input
                value={editing.other_costs}
                onChange={(e) => setEditing({ ...editing, other_costs: e.target.value })}
              />
            </div>
            <div className="field">
              <label>Margem desejada (%)</label>
              <input
                value={editing.desired_margin}
                onChange={(e) =>
                  setEditing({ ...editing, desired_margin: e.target.value })
                }
              />
            </div>
            <div className="field">
              <label>Preço atual (R$)</label>
              <input
                value={editing.current_price}
                onChange={(e) =>
                  setEditing({ ...editing, current_price: e.target.value })
                }
              />
            </div>
            <div className="field">
              <label>Estoque disponível</label>
              <input
                value={editing.stock_qty}
                onChange={(e) => setEditing({ ...editing, stock_qty: e.target.value })}
              />
            </div>
            <div className="field">
              <label>Unidade</label>
              <input
                value={editing.unit}
                onChange={(e) => setEditing({ ...editing, unit: e.target.value })}
              />
            </div>
          </div>
          <div style={{ display: "flex", gap: 8, marginTop: 14, justifyContent: "flex-end" }}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setEditing(null)}
            >
              Cancelar
            </button>
            <button type="submit" className="btn btn-primary">
              Salvar Produto
            </button>
          </div>
        </form>
      )}

      <div className="card">
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Produto</th>
                <th>SKU / NCM</th>
                <th>Categoria</th>
                <th style={{ textAlign: "right" }}>Compra (R$)</th>
                <th style={{ textAlign: "right" }}>Preço Atual</th>
                <th style={{ textAlign: "right" }}>Estoque</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: "center", color: "var(--text-muted)" }}>
                    Nenhum produto cadastrado ainda.
                  </td>
                </tr>
              ) : (
                filtered.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <strong>{p.name}</strong>
                    </td>
                    <td>
                      {p.sku || "—"} {p.ncm ? `• NCM ${p.ncm}` : ""}
                    </td>
                    <td>{p.category || "—"}</td>
                    <td style={{ textAlign: "right" }}>R$ {p.purchase_cost}</td>
                    <td style={{ textAlign: "right" }}>R$ {p.current_price}</td>
                    <td style={{ textAlign: "right" }}>
                      {p.stock_qty} {p.unit}
                    </td>
                    <td>
                      <div className="row-actions">
                        <button
                          className="btn btn-primary"
                          style={{ padding: "5px 9px", fontSize: 12 }}
                          onClick={() => onSendToCalculator(p)}
                          title="Enviar para Calculadora"
                        >
                          <Calculator size={13} /> Calcular
                        </button>
                        <button
                          className="btn btn-secondary"
                          style={{ padding: "5px 8px" }}
                          onClick={() => setEditing(p)}
                          title="Editar"
                        >
                          <Edit3 size={13} />
                        </button>
                        <button
                          className="btn btn-secondary"
                          style={{ padding: "5px 8px" }}
                          onClick={() => handleDuplicate(p)}
                          title="Duplicar"
                        >
                          <Copy size={13} />
                        </button>
                        {p.id && (
                          <button
                            className="btn btn-danger"
                            style={{ padding: "5px 8px" }}
                            onClick={() => handleDelete(p.id!)}
                            title="Excluir"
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
