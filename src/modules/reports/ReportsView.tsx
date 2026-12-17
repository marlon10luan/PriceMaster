import React, { useState } from "react";
import { Download, FileSpreadsheet, Printer } from "lucide-react";
import type {
  AppSettings,
  CalculationHistoryRecord,
  ProductRecord,
} from "../../types/pricing";

interface Props {
  settings: AppSettings;
  products: ProductRecord[];
  history: CalculationHistoryRecord[];
}

function downloadTextFile(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const ReportsView: React.FC<Props> = ({ settings, products, history }) => {
  const [reportType, setReportType] = useState<"history" | "products">("history");

  const handleExportCsv = () => {
    const bom = "\uFEFF";
    if (reportType === "history") {
      const header =
        "Data;Produto;Modalidade;Custo Efetivo;Preco Base;Preco Final;Lucro Estimado;Margem (%);Markup;Regime\n";
      const rows = history
        .map(
          (h) =>
            `${new Date(h.created_at).toLocaleString("pt-BR")};"${h.product_name}";"${h.mode_label}";${h.effective_cost};${h.selling_price_base};${h.final_price};${h.estimated_profit};${h.profit_margin_percent};${h.markup_multiplier};"${h.tax_regime}"`
        )
        .join("\n");
      downloadTextFile(
        `pricemaster-historico-${new Date().toISOString().slice(0, 10)}.csv`,
        bom + header + rows,
        "text/csv;charset=utf-8;"
      );
    } else {
      const header =
        "Nome;SKU;EAN;Categoria;NCM;Compra;Outros Custos;Margem Desejada;Preco Atual;Estoque\n";
      const rows = products
        .map(
          (p) =>
            `"${p.name}";"${p.sku}";"${p.ean}";"${p.category}";"${p.ncm}";${p.purchase_cost};${p.other_costs};${p.desired_margin};${p.current_price};${p.stock_qty}`
        )
        .join("\n");
      downloadTextFile(
        `pricemaster-produtos-${new Date().toISOString().slice(0, 10)}.csv`,
        bom + header + rows,
        "text/csv;charset=utf-8;"
      );
    }
  };

  const handleExportExcelXml = () => {
    const esc = (s: string) =>
      s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const rowsXml =
      reportType === "history"
        ? [
            ["Data", "Produto", "Modalidade", "Custo Efetivo", "Preço Base", "Lucro", "Margem %", "Markup"],
            ...history.map((h) => [
              new Date(h.created_at).toLocaleString("pt-BR"),
              h.product_name,
              h.mode_label,
              h.effective_cost,
              h.selling_price_base,
              h.estimated_profit,
              h.profit_margin_percent,
              h.markup_multiplier,
            ]),
          ]
        : [
            ["Produto", "SKU", "NCM", "Categoria", "Compra", "Preço Atual", "Estoque"],
            ...products.map((p) => [
              p.name,
              p.sku,
              p.ncm,
              p.category,
              p.purchase_cost,
              p.current_price,
              p.stock_qty,
            ]),
          ];

    const xml = `<?xml version="1.0"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
  <Worksheet ss:Name="PriceMaster">
    <Table>
      ${rowsXml
        .map(
          (row) =>
            `<Row>${row
              .map((cell) => `<Cell><Data ss:Type="String">${esc(String(cell))}</Data></Cell>`)
              .join("")}</Row>`
        )
        .join("\n")}
    </Table>
  </Worksheet>
</Workbook>`;

    downloadTextFile(
      `pricemaster-${reportType}-${new Date().toISOString().slice(0, 10)}.xls`,
      xml,
      "application/vnd.ms-excel"
    );
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div
        className="card no-print"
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
            className={reportType === "history" ? "active" : ""}
            onClick={() => setReportType("history")}
          >
            Relatório de Cálculos & Rentabilidade
          </button>
          <button
            className={reportType === "products" ? "active" : ""}
            onClick={() => setReportType("products")}
          >
            Relatório de Produtos Cadastrados
          </button>
        </div>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button className="btn btn-secondary" onClick={handleExportCsv}>
            <Download size={15} /> Exportar CSV
          </button>
          <button className="btn btn-secondary" onClick={handleExportExcelXml}>
            <FileSpreadsheet size={15} /> Exportar Excel (.xls)
          </button>
          <button className="btn btn-primary" onClick={() => window.print()}>
            <Printer size={15} /> Imprimir / Salvar PDF
          </button>
        </div>
      </div>

      {/* Área Imprimível com Cabeçalho da Empresa */}
      <div className="card print-area">
        <div
          style={{
            borderBottom: "2px solid var(--brand-primary)",
            paddingBottom: 12,
            marginBottom: 16,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-end",
          }}
        >
          <div>
            <h2 style={{ margin: 0 }}>{settings.company_name}</h2>
            <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
              {settings.cnpj ? `CNPJ: ${settings.cnpj} • ` : ""}
              {settings.state} • Regime: {settings.tax_regime}
            </div>
          </div>
          <div style={{ textAlign: "right", fontSize: 12, color: "var(--text-muted)" }}>
            <strong>PriceMaster — Relatório Gerencial</strong>
            <div>Emitido em {new Date().toLocaleString("pt-BR")}</div>
          </div>
        </div>

        <div className="table-wrap">
          {reportType === "history" ? (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Data</th>
                  <th>Produto</th>
                  <th>Modalidade</th>
                  <th style={{ textAlign: "right" }}>Custo</th>
                  <th style={{ textAlign: "right" }}>Preço Base</th>
                  <th style={{ textAlign: "right" }}>Lucro</th>
                  <th style={{ textAlign: "right" }}>Margem</th>
                  <th style={{ textAlign: "right" }}>Markup</th>
                </tr>
              </thead>
              <tbody>
                {history.length === 0 ? (
                  <tr>
                    <td colSpan={8} style={{ textAlign: "center", color: "var(--text-muted)" }}>
                      Nenhum cálculo salvo para exibir.
                    </td>
                  </tr>
                ) : (
                  history.map((h) => (
                    <tr key={h.id}>
                      <td>{new Date(h.created_at).toLocaleDateString("pt-BR")}</td>
                      <td>{h.product_name}</td>
                      <td>{h.mode_label}</td>
                      <td style={{ textAlign: "right" }}>R$ {h.effective_cost}</td>
                      <td style={{ textAlign: "right" }}>R$ {h.selling_price_base}</td>
                      <td style={{ textAlign: "right" }}>R$ {h.estimated_profit}</td>
                      <td style={{ textAlign: "right" }}>{h.profit_margin_percent}%</td>
                      <td style={{ textAlign: "right" }}>{h.markup_multiplier}x</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Produto</th>
                  <th>SKU</th>
                  <th>NCM</th>
                  <th>Categoria</th>
                  <th style={{ textAlign: "right" }}>Compra</th>
                  <th style={{ textAlign: "right" }}>Preço Atual</th>
                  <th style={{ textAlign: "right" }}>Estoque</th>
                </tr>
              </thead>
              <tbody>
                {products.length === 0 ? (
                  <tr>
                    <td colSpan={7} style={{ textAlign: "center", color: "var(--text-muted)" }}>
                      Nenhum produto cadastrado para exibir.
                    </td>
                  </tr>
                ) : (
                  products.map((p) => (
                    <tr key={p.id}>
                      <td>{p.name}</td>
                      <td>{p.sku || "—"}</td>
                      <td>{p.ncm || "—"}</td>
                      <td>{p.category || "—"}</td>
                      <td style={{ textAlign: "right" }}>R$ {p.purchase_cost}</td>
                      <td style={{ textAlign: "right" }}>R$ {p.current_price}</td>
                      <td style={{ textAlign: "right" }}>
                        {p.stock_qty} {p.unit}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};
