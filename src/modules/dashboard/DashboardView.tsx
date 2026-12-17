import React from "react";
import { AlertTriangle, BarChart3, Package, TrendingUp } from "lucide-react";
import { formatBRL, formatDecimalBR, formatPercentBR } from "../../utils/format";
import type { CalculationHistoryRecord, ProductRecord } from "../../types/pricing";

interface Props {
  products: ProductRecord[];
  history: CalculationHistoryRecord[];
  onGoToCalculator: () => void;
}

export const DashboardView: React.FC<Props> = ({
  products,
  history,
  onGoToCalculator,
}) => {
  const totalProducts = products.length;
  const stockValue = products.reduce(
    (acc, p) => acc + (Number(p.purchase_cost) || 0) * (Number(p.stock_qty) || 0),
    0
  );
  const avgProductCost =
    totalProducts > 0
      ? products.reduce((a, p) => a + (Number(p.purchase_cost) || 0), 0) / totalProducts
      : 0;
  const avgProductPrice =
    totalProducts > 0
      ? products.reduce((a, p) => a + (Number(p.current_price) || 0), 0) / totalProducts
      : 0;

  const avgHistoryMargin =
    history.length > 0
      ? history.reduce((a, h) => a + (Number(h.profit_margin_percent) || 0), 0) / history.length
      : 0;
  const avgHistoryMarkup =
    history.length > 0
      ? history.reduce((a, h) => a + (Number(h.markup_multiplier) || 0), 0) / history.length
      : 0;
  const totalEstimatedProfit = history.reduce(
    (a, h) => a + (Number(h.estimated_profit) || 0),
    0
  );

  const negativeMarginCalcs = history.filter((h) => Number(h.profit_margin_percent) < 0);
  const topMargins = [...history]
    .sort((a, b) => Number(b.profit_margin_percent) - Number(a.profit_margin_percent))
    .slice(0, 6);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div className="grid-4">
        <div className="kpi-card">
          <div className="kpi-label">Produtos Cadastrados</div>
          <div className="kpi-value">{totalProducts}</div>
          <div className="kpi-sub">Valor em estoque: {formatBRL(stockValue)}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Custo / Preço Médio (Cadastro)</div>
          <div className="kpi-value">{formatBRL(avgProductPrice)}</div>
          <div className="kpi-sub">Custo médio: {formatBRL(avgProductCost)}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Margem Média (Cálculos)</div>
          <div className={`kpi-value ${avgHistoryMargin >= 0 ? "positive" : "negative"}`}>
            {formatPercentBR(avgHistoryMargin)}
          </div>
          <div className="kpi-sub">Markup médio: {formatDecimalBR(avgHistoryMarkup)}x</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Lucro Unit. Somado (Histórico)</div>
          <div className={`kpi-value ${totalEstimatedProfit >= 0 ? "positive" : "negative"}`}>
            {formatBRL(totalEstimatedProfit)}
          </div>
          <div className="kpi-sub">{history.length} cálculo(s) salvos</div>
        </div>
      </div>

      {negativeMarginCalcs.length > 0 && (
        <div className="alert alert-warning">
          <AlertTriangle size={16} />
          <span>
            Atenção: existem <strong>{negativeMarginCalcs.length}</strong> cálculo(s) no histórico
            com margem negativa. Revise seus custos e preços na Calculadora.
          </span>
        </div>
      )}

      <div className="grid-2">
        <div className="card">
          <div className="card-title">
            <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <BarChart3 size={17} /> Comparativo de Margens (Últimos Cálculos)
            </span>
          </div>
          {topMargins.length === 0 ? (
            <div style={{ color: "var(--text-muted)", fontSize: 13 }}>
              Salve cálculos na Calculadora para visualizar os gráficos reais de desempenho.{" "}
              <button className="btn btn-primary" style={{ marginLeft: 8 }} onClick={onGoToCalculator}>
                Ir para Calculadora
              </button>
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {topMargins.map((h) => {
                const m = Math.max(0, Math.min(100, Number(h.profit_margin_percent) || 0));
                return (
                  <div key={h.id}>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        fontSize: 12,
                        marginBottom: 4,
                      }}
                    >
                      <strong>{h.product_name}</strong>
                      <span>
                        {formatPercentBR(h.profit_margin_percent)} ({formatBRL(h.selling_price_base)})
                      </span>
                    </div>
                    <div
                      style={{
                        height: 10,
                        borderRadius: 999,
                        background: "var(--bg-surface-alt)",
                        overflow: "hidden",
                      }}
                    >
                      <div
                        style={{
                          width: `${m}%`,
                          height: "100%",
                          background:
                            Number(h.profit_margin_percent) >= 0
                              ? "var(--positive)"
                              : "var(--negative)",
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-title">
            <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <Package size={17} /> Resumo do Catálogo & Indicadores
            </span>
          </div>
          {products.length === 0 ? (
            <p style={{ color: "var(--text-muted)", fontSize: 13 }}>
              Nenhum produto cadastrado ainda. Cadastre em <strong>Produtos</strong> para
              acompanhar estoque e rentabilidade.
            </p>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Produto</th>
                    <th style={{ textAlign: "right" }}>Compra</th>
                    <th style={{ textAlign: "right" }}>Preço Atual</th>
                    <th style={{ textAlign: "right" }}>Estoque</th>
                  </tr>
                </thead>
                <tbody>
                  {products.slice(0, 6).map((p) => (
                    <tr key={p.id}>
                      <td>
                        <strong>{p.name}</strong>
                      </td>
                      <td style={{ textAlign: "right" }}>R$ {p.purchase_cost}</td>
                      <td style={{ textAlign: "right" }}>R$ {p.current_price}</td>
                      <td style={{ textAlign: "right" }}>
                        {p.stock_qty} {p.unit}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <div className="card" style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <TrendingUp size={18} color="var(--brand-accent)" />
        <span style={{ fontSize: 13, color: "var(--text-secondary)" }}>
          Todos os números exibidos neste painel são apurados exclusivamente a partir dos seus
          produtos cadastrados e cálculos salvos no banco SQLite local.
        </span>
      </div>
    </div>
  );
};
