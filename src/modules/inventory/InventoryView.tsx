import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowDownCircle,
  ArrowUpCircle,
  BarChart3,
  Boxes,
  CheckCircle2,
  PackagePlus,
  Trash2,
} from "lucide-react";
import type { ProductRecord } from "../../types/pricing";
import {
  deleteStockMovement,
  getAnnualRevenueSummary,
  listStockMovements,
  recordStockMovement,
} from "./api";
import type {
  AnnualRevenueSummary,
  StockMovementRecord,
  StockMovementType,
} from "./types";

interface Props {
  products: ProductRecord[];
  onRefreshProducts: () => void;
  onGoToProducts: () => void;
}

function fmtMoney(v: number): string {
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function parseNum(v: string): number {
  const n = Number(v.trim().replace(",", "."));
  return Number.isFinite(n) ? n : 0;
}

function todayIso(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export const InventoryView: React.FC<Props> = ({
  products,
  onRefreshProducts,
  onGoToProducts,
}) => {
  const currentYear = new Date().getFullYear();
  const [subTab, setSubTab] = useState<"movements" | "stock" | "revenue">("movements");
  const [selectedYear, setSelectedYear] = useState<number>(currentYear);
  const [filterType, setFilterType] = useState<"" | StockMovementType>("");

  const [movements, setMovements] = useState<StockMovementRecord[]>([]);
  const [summary, setSummary] = useState<AnnualRevenueSummary | null>(null);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  // Formulário de lançamento
  const [productId, setProductId] = useState<string>("");
  const [movementType, setMovementType] = useState<StockMovementType>("IN");
  const [quantity, setQuantity] = useState<string>("1");
  const [unitCost, setUnitCost] = useState<string>("0");
  const [unitPrice, setUnitPrice] = useState<string>("0");
  const [movementDate, setMovementDate] = useState<string>(todayIso());
  const [notes, setNotes] = useState<string>("");

  const loadData = async () => {
    try {
      const [movs, rev] = await Promise.all([
        listStockMovements({
          year: selectedYear,
          movementType: filterType || null,
        }),
        getAnnualRevenueSummary(selectedYear),
      ]);
      setMovements(movs);
      setSummary(rev);
    } catch (err) {
      setFeedback({ type: "error", text: String(err) });
    }
  };

  useEffect(() => {
    loadData();
  }, [selectedYear, filterType]);

  // Seleciona o primeiro produto automaticamente quando a lista carrega
  useEffect(() => {
    if (!productId && products.length > 0 && products[0].id != null) {
      handleSelectProduct(String(products[0].id));
    }
  }, [products]);

  const handleSelectProduct = (idStr: string) => {
    setProductId(idStr);
    const found = products.find((p) => String(p.id) === idStr);
    if (found) {
      setUnitCost(found.purchase_cost || "0");
      setUnitPrice(found.current_price || found.suggested_price || "0");
    }
  };

  const handleQuickAction = (prod: ProductRecord, type: StockMovementType) => {
    if (prod.id != null) {
      handleSelectProduct(String(prod.id));
    }
    setMovementType(type);
    setQuantity("1");
    setSubTab("movements");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!productId) {
      setFeedback({ type: "error", text: "Selecione um produto primeiro." });
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      await recordStockMovement({
        product_id: Number(productId),
        movement_type: movementType,
        quantity: parseNum(quantity),
        unit_cost: parseNum(unitCost),
        unit_price: parseNum(unitPrice),
        movement_date: movementDate,
        notes,
      });
      setNotes("");
      onRefreshProducts();
      await loadData();
      setFeedback({
        type: "success",
        text:
          movementType === "IN"
            ? "Entrada registrada e saldo de estoque atualizado!"
            : movementType === "OUT_SALE"
              ? "Venda registrada! Estoque e faturamento atualizados."
              : "Baixa/ajuste de estoque registrado.",
      });
    } catch (err) {
      setFeedback({ type: "error", text: String(err) });
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteMovement = async (id: number) => {
    setBusy(true);
    setFeedback(null);
    try {
      await deleteStockMovement(id);
      onRefreshProducts();
      await loadData();
      setFeedback({
        type: "success",
        text: "Movimentação estornada e saldo do produto recomposto.",
      });
    } catch (err) {
      setFeedback({ type: "error", text: String(err) });
    } finally {
      setBusy(false);
    }
  };

  const stockStats = useMemo(() => {
    let totalUnits = 0;
    let totalCapital = 0;
    let lowStockCount = 0;
    for (const p of products) {
      const qty = parseNum(p.stock_qty || "0");
      const cost = parseNum(p.purchase_cost || "0");
      totalUnits += qty;
      totalCapital += qty * cost;
      if (qty <= 5) lowStockCount += 1;
    }
    return { totalUnits, totalCapital, lowStockCount };
  }, [products]);

  const maxMonthlyRevenue = useMemo(() => {
    if (!summary) return 1;
    return Math.max(1, ...summary.monthly.map((m) => m.gross_revenue));
  }, [summary]);

  if (products.length === 0) {
    return (
      <div className="card" style={{ padding: 28, textAlign: "center" }}>
        <Boxes size={36} style={{ opacity: 0.6, marginBottom: 10 }} />
        <h3 style={{ margin: "0 0 8px" }}>Nenhum produto cadastrado ainda</h3>
        <p style={{ opacity: 0.8, marginBottom: 16 }}>
          Cadastre pelo menos 1 produto no catálogo para registrar entradas, saídas e acompanhar o faturamento mensal e anual.
        </p>
        <button className="btn btn-primary" onClick={onGoToProducts}>
          <PackagePlus size={15} /> Ir para Cadastro de Produtos
        </button>
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      {/* Sub-navegação + Seletor de Ano */}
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
            className={subTab === "movements" ? "active" : ""}
            onClick={() => setSubTab("movements")}
          >
            Entradas & Saídas
          </button>
          <button
            className={subTab === "stock" ? "active" : ""}
            onClick={() => setSubTab("stock")}
          >
            Posição de Estoque ({products.length})
          </button>
          <button
            className={subTab === "revenue" ? "active" : ""}
            onClick={() => setSubTab("revenue")}
          >
            Faturamento Mensal & Anual
          </button>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ fontSize: 12, opacity: 0.75 }}>Ano de referência:</span>
          <select
            value={selectedYear}
            onChange={(e) => setSelectedYear(Number(e.target.value))}
            style={{ width: 96 }}
          >
            {[currentYear - 2, currentYear - 1, currentYear, currentYear + 1].map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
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

      {/* ABA 1: MOVIMENTAÇÕES */}
      {subTab === "movements" && (
        <>
          <div className="card">
            <div className="card-title">Lançar Movimentação de Estoque</div>
            <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div className="grid-3">
                <div className="field">
                  <label>Tipo de Movimentação</label>
                  <select
                    value={movementType}
                    onChange={(e) => setMovementType(e.target.value as StockMovementType)}
                  >
                    <option value="IN">Entrada (Compra / Reposição)</option>
                    <option value="OUT_SALE">Saída por Venda (Soma no Faturamento)</option>
                    <option value="OUT_ADJUST">Saída por Perda / Consumo / Ajuste</option>
                  </select>
                </div>
                <div className="field">
                  <label>Produto</label>
                  <select
                    value={productId}
                    onChange={(e) => handleSelectProduct(e.target.value)}
                  >
                    {products.map((p) => (
                      <option key={p.id} value={String(p.id)}>
                        {p.name} (Saldo: {p.stock_qty || "0"} {p.unit || "un"})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>Data da Movimentação</label>
                  <input
                    type="date"
                    value={movementDate}
                    onChange={(e) => setMovementDate(e.target.value)}
                  />
                </div>
              </div>

              <div className="grid-3">
                <div className="field">
                  <label>Quantidade</label>
                  <input
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    placeholder="Ex: 10"
                  />
                </div>
                <div className="field">
                  <label>Custo Unitário (R$)</label>
                  <input
                    value={unitCost}
                    onChange={(e) => setUnitCost(e.target.value)}
                    placeholder="Ex: 50,00"
                  />
                </div>
                <div className="field">
                  <label>
                    {movementType === "OUT_SALE"
                      ? "Preço Unitário de Venda (R$)"
                      : "Preço de Venda (opcional)"}
                  </label>
                  <input
                    value={unitPrice}
                    onChange={(e) => setUnitPrice(e.target.value)}
                    disabled={movementType !== "OUT_SALE"}
                    placeholder="Ex: 100,00"
                  />
                </div>
              </div>

              <div className="field">
                <label>Observação / Nota Fiscal / Cliente (opcional)</label>
                <input
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Ex: Pedido #1042, Reposição fornecedor X..."
                />
              </div>

              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 10 }}>
                <div style={{ fontSize: 13, opacity: 0.85 }}>
                  Total do lançamento:{" "}
                  <strong>
                    {fmtMoney(
                      parseNum(quantity) *
                        (movementType === "OUT_SALE" ? parseNum(unitPrice) : parseNum(unitCost))
                    )}
                  </strong>
                </div>
                <button type="submit" className="btn btn-primary" disabled={busy}>
                  {movementType === "IN" ? (
                    <ArrowDownCircle size={15} />
                  ) : (
                    <ArrowUpCircle size={15} />
                  )}
                  {movementType === "IN"
                    ? "Registrar Entrada"
                    : movementType === "OUT_SALE"
                      ? "Registrar Venda"
                      : "Registrar Baixa"}
                </button>
              </div>
            </form>
          </div>

          <div className="card">
            <div
              className="card-title"
              style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}
            >
              <span>Histórico de Movimentações ({selectedYear})</span>
              <select
                value={filterType}
                onChange={(e) => setFilterType(e.target.value as "" | StockMovementType)}
                style={{ width: 200 }}
              >
                <option value="">Todos os tipos</option>
                <option value="IN">Somente Entradas</option>
                <option value="OUT_SALE">Somente Vendas</option>
                <option value="OUT_ADJUST">Somente Ajustes/Perdas</option>
              </select>
            </div>
            {movements.length === 0 ? (
              <p style={{ opacity: 0.75, margin: 0 }}>
                Nenhuma movimentação registrada em {selectedYear}.
              </p>
            ) : (
              <div style={{ overflowX: "auto" }}>
                <table className="table">
                  <thead>
                    <tr>
                      <th>Data</th>
                      <th>Tipo</th>
                      <th>Produto</th>
                      <th>Qtd.</th>
                      <th>Unitário</th>
                      <th>Total</th>
                      <th>Observação</th>
                      <th style={{ textAlign: "right" }}>Estornar</th>
                    </tr>
                  </thead>
                  <tbody>
                    {movements.map((m) => (
                      <tr key={m.id}>
                        <td>{m.movement_date}</td>
                        <td>
                          <span
                            style={{
                              fontSize: 11,
                              fontWeight: 600,
                              padding: "2px 8px",
                              borderRadius: 999,
                              background:
                                m.movement_type === "IN"
                                  ? "rgba(59,130,246,0.16)"
                                  : m.movement_type === "OUT_SALE"
                                    ? "rgba(22,163,74,0.16)"
                                    : "rgba(217,119,6,0.16)",
                              color:
                                m.movement_type === "IN"
                                  ? "#0f766e"
                                  : m.movement_type === "OUT_SALE"
                                    ? "#16a34a"
                                    : "#d97706",
                            }}
                          >
                            {m.movement_type === "IN"
                              ? "Entrada"
                              : m.movement_type === "OUT_SALE"
                                ? "Venda"
                                : "Ajuste"}
                          </span>
                        </td>
                        <td style={{ fontWeight: 600 }}>{m.product_name}</td>
                        <td>{m.quantity}</td>
                        <td>
                          {fmtMoney(m.movement_type === "OUT_SALE" ? m.unit_price : m.unit_cost)}
                        </td>
                        <td style={{ fontWeight: 600 }}>{fmtMoney(m.total_value)}</td>
                        <td style={{ fontSize: 12, opacity: 0.8 }}>{m.notes || "—"}</td>
                        <td style={{ textAlign: "right" }}>
                          <button
                            type="button"
                            className="btn btn-secondary"
                            onClick={() => handleDeleteMovement(m.id)}
                            title="Estornar movimentação e recompor estoque"
                          >
                            <Trash2 size={14} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {/* ABA 2: POSIÇÃO DE ESTOQUE */}
      {subTab === "stock" && (
        <>
          <div className="grid-3">
            <div className="card">
              <div style={{ fontSize: 12, opacity: 0.75 }}>Total em Estoque</div>
              <div style={{ fontSize: 22, fontWeight: 700, marginTop: 4 }}>
                {stockStats.totalUnits.toLocaleString("pt-BR")} un.
              </div>
            </div>
            <div className="card">
              <div style={{ fontSize: 12, opacity: 0.75 }}>Capital Imobilizado (a Custo)</div>
              <div style={{ fontSize: 22, fontWeight: 700, marginTop: 4 }}>
                {fmtMoney(stockStats.totalCapital)}
              </div>
            </div>
            <div className="card">
              <div style={{ fontSize: 12, opacity: 0.75 }}>Produtos com Estoque Baixo (≤ 5)</div>
              <div style={{ fontSize: 22, fontWeight: 700, marginTop: 4, color: stockStats.lowStockCount > 0 ? "#d97706" : "#16a34a" }}>
                {stockStats.lowStockCount}
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-title">Saldo Atual por Produto</div>
            <div style={{ overflowX: "auto" }}>
              <table className="table">
                <thead>
                  <tr>
                    <th>Produto</th>
                    <th>SKU</th>
                    <th>Saldo Atual</th>
                    <th>Custo Unit.</th>
                    <th>Valor em Estoque</th>
                    <th style={{ textAlign: "right" }}>Ações Rápidas</th>
                  </tr>
                </thead>
                <tbody>
                  {products.map((p) => {
                    const qty = parseNum(p.stock_qty || "0");
                    const cost = parseNum(p.purchase_cost || "0");
                    return (
                      <tr key={p.id}>
                        <td style={{ fontWeight: 600 }}>{p.name}</td>
                        <td>{p.sku || "—"}</td>
                        <td>
                          <span
                            style={{
                              fontWeight: 700,
                              color: qty <= 5 ? "#d97706" : "#16a34a",
                            }}
                          >
                            {qty} {p.unit || "un"}
                          </span>
                        </td>
                        <td>{fmtMoney(cost)}</td>
                        <td>{fmtMoney(qty * cost)}</td>
                        <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                          <button
                            type="button"
                            className="btn btn-secondary"
                            onClick={() => handleQuickAction(p, "IN")}
                            style={{ marginRight: 6 }}
                          >
                            + Entrada
                          </button>
                          <button
                            type="button"
                            className="btn btn-primary"
                            onClick={() => handleQuickAction(p, "OUT_SALE")}
                          >
                            - Venda
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* ABA 3: FATURAMENTO MENSAL & ANUAL */}
      {subTab === "revenue" && summary && (
        <>
          <div className="grid-4">
            <div className="card">
              <div style={{ fontSize: 12, opacity: 0.75 }}>Faturamento Anual ({summary.year})</div>
              <div style={{ fontSize: 22, fontWeight: 700, marginTop: 4, color: "#16a34a" }}>
                {fmtMoney(summary.annual_gross_revenue)}
              </div>
              <div style={{ fontSize: 11, opacity: 0.7, marginTop: 2 }}>
                {summary.annual_sales_count} vendas • {summary.annual_units_sold} un.
              </div>
            </div>
            <div className="card">
              <div style={{ fontSize: 12, opacity: 0.75 }}>Lucro Bruto Anual</div>
              <div style={{ fontSize: 22, fontWeight: 700, marginTop: 4 }}>
                {fmtMoney(summary.annual_gross_profit)}
              </div>
              <div style={{ fontSize: 11, opacity: 0.7, marginTop: 2 }}>
                CMV: {fmtMoney(summary.annual_cmv)}
              </div>
            </div>
            <div className="card">
              <div style={{ fontSize: 12, opacity: 0.75 }}>Margem Bruta Média</div>
              <div style={{ fontSize: 22, fontWeight: 700, marginTop: 4 }}>
                {summary.annual_margin_percent.toFixed(1)}%
              </div>
              <div style={{ fontSize: 11, opacity: 0.7, marginTop: 2 }}>
                Sobre vendas realizadas
              </div>
            </div>
            <div className="card">
              <div style={{ fontSize: 12, opacity: 0.75 }}>Compras / Reposições ({summary.year})</div>
              <div style={{ fontSize: 22, fontWeight: 700, marginTop: 4 }}>
                {fmtMoney(summary.annual_purchases_total)}
              </div>
              <div style={{ fontSize: 11, opacity: 0.7, marginTop: 2 }}>
                Total de entradas de estoque
              </div>
            </div>
          </div>

          {/* Gráfico de barras mensal */}
          <div className="card">
            <div className="card-title">
              <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                <BarChart3 size={17} /> Evolução Mensal de Faturamento ({summary.year})
              </span>
            </div>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(12, 1fr)",
                gap: 8,
                alignItems: "end",
                height: 180,
                paddingTop: 16,
              }}
            >
              {summary.monthly.map((m) => {
                const heightPct = Math.round((m.gross_revenue / maxMonthlyRevenue) * 100);
                return (
                  <div
                    key={m.month}
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      height: "100%",
                      justifyContent: "flex-end",
                      gap: 6,
                    }}
                    title={`${m.month_label}: Faturamento ${fmtMoney(m.gross_revenue)} | Lucro ${fmtMoney(m.gross_profit)}`}
                  >
                    <div
                      style={{
                        width: "100%",
                        maxWidth: 34,
                        height: `${Math.max(4, heightPct)}%`,
                        borderRadius: "6px 6px 0 0",
                        background:
                          m.gross_revenue > 0
                            ? "var(--brand-accent, #0f766e)"
                            : "rgba(148,163,184,0.2)",
                        transition: "height 0.25s ease",
                      }}
                    />
                    <span style={{ fontSize: 11, opacity: 0.8 }}>{m.month_label}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Tabela mensal detalhada */}
          <div className="card">
            <div className="card-title">Detalhamento Mês a Mês ({summary.year})</div>
            <div style={{ overflowX: "auto" }}>
              <table className="table">
                <thead>
                  <tr>
                    <th>Mês</th>
                    <th>Unidades Vendidas</th>
                    <th>Faturamento Bruto</th>
                    <th>CMV (Custo)</th>
                    <th>Lucro Bruto</th>
                    <th>Margem %</th>
                    <th>Compras (Entradas)</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.monthly.map((m) => (
                    <tr key={m.month} style={{ opacity: m.gross_revenue === 0 && m.purchases_total === 0 ? 0.55 : 1 }}>
                      <td style={{ fontWeight: 600 }}>{m.month_label}</td>
                      <td>{m.units_sold}</td>
                      <td style={{ fontWeight: 600 }}>{fmtMoney(m.gross_revenue)}</td>
                      <td>{fmtMoney(m.cmv)}</td>
                      <td style={{ color: m.gross_profit >= 0 ? "#16a34a" : "#dc2626", fontWeight: 600 }}>
                        {fmtMoney(m.gross_profit)}
                      </td>
                      <td>{m.margin_percent.toFixed(1)}%</td>
                      <td>{fmtMoney(m.purchases_total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Ranking Top Produtos */}
          {summary.top_products.length > 0 && (
            <div className="card">
              <div className="card-title">Top Produtos por Faturamento ({summary.year})</div>
              <div style={{ overflowX: "auto" }}>
                <table className="table">
                  <thead>
                    <tr>
                      <th>Produto</th>
                      <th>Qtd. Vendida</th>
                      <th>Faturamento</th>
                      <th>Lucro Bruto</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summary.top_products.map((tp) => (
                      <tr key={tp.product_id}>
                        <td style={{ fontWeight: 600 }}>{tp.product_name}</td>
                        <td>{tp.units_sold}</td>
                        <td style={{ fontWeight: 600 }}>{fmtMoney(tp.gross_revenue)}</td>
                        <td style={{ color: "#16a34a", fontWeight: 600 }}>
                          {fmtMoney(tp.gross_profit)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
