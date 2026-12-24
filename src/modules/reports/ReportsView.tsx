import React, { useState } from "react";
import { Download, FileSpreadsheet, FileText, Printer } from "lucide-react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import defaultLogoImg from "../../assets/pricemaster-logo.png";
import { formatBRL, formatDecimalBR, formatPercentBR } from "../../utils/format";
import type {
  AppSettings,
  BrandTheme,
  CalculationHistoryRecord,
  ProductRecord,
} from "../../types/pricing";

interface Props {
  settings: AppSettings;
  brandTheme: BrandTheme | null;
  products: ProductRecord[];
  history: CalculationHistoryRecord[];
}

function sanitizeCsvFormula(val: string): string {
  const s = String(val ?? "");
  return /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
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

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return [30, 58, 138];
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return [Number.isNaN(r) ? 30 : r, Number.isNaN(g) ? 58 : g, Number.isNaN(b) ? 138 : b];
}

async function imageUrlToPngDataUrl(url: string): Promise<string | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const size = 256;
      const pad = 20;
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(null);
        return;
      }
      const iw = img.naturalWidth || size;
      const ih = img.naturalHeight || size;
      const maxDim = size - pad * 2;
      const scale = Math.min(maxDim / iw, maxDim / ih);
      const dw = iw * scale;
      const dh = ih * scale;
      const dx = (size - dw) / 2;
      const dy = (size - dh) / 2;
      ctx.drawImage(img, dx, dy, dw, dh);
      resolve(canvas.toDataURL("image/png"));
    };
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

export const ReportsView: React.FC<Props> = ({
  settings,
  brandTheme,
  products,
  history,
}) => {
  const [reportType, setReportType] = useState<"history" | "products">("history");

  const displayBrandName =
    brandTheme?.brand_name || settings.company_name || "PriceMaster";
  const displayLogo = brandTheme?.logo_data_url || defaultLogoImg;
  const primaryHex = brandTheme?.primary_color || "#0D1B2A";

  const handleDownloadPdf = async () => {
    const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    const rgb = hexToRgb(primaryHex);

    // Cabeçalho institucional limpo (sem localhost!)
    doc.setFillColor(rgb[0], rgb[1], rgb[2]);
    doc.rect(0, 0, 210, 26, "F");

    const logoPng = await imageUrlToPngDataUrl(displayLogo);
    if (logoPng) {
      doc.setFillColor(255, 255, 255);
      doc.roundedRect(12, 4, 18, 18, 2.5, 2.5, "F");
      doc.addImage(logoPng, "PNG", 12, 4, 18, 18);
    }

    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(15);
    doc.text(displayBrandName, logoPng ? 34 : 14, 12);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    const companyMeta = [
      settings.cnpj ? `CNPJ: ${settings.cnpj}` : null,
      settings.state ? `UF: ${settings.state}` : null,
      `Regime: ${settings.tax_regime}`,
    ]
      .filter(Boolean)
      .join("  •  ");
    doc.text(companyMeta, logoPng ? 34 : 14, 19);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.text(
      reportType === "history"
        ? "Relatório de Cálculos & Rentabilidade"
        : "Relatório de Produtos Cadastrados",
      196,
      12,
      { align: "right" }
    );
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.text(`Emitido em: ${new Date().toLocaleString("pt-BR")}`, 196, 19, {
      align: "right",
    });

    const head =
      reportType === "history"
        ? [
            [
              "Data",
              "Produto",
              "Modalidade",
              "Custo",
              "Preço Base",
              "Lucro",
              "Margem",
              "Markup",
            ],
          ]
        : [["Produto", "SKU", "NCM", "Categoria", "Compra", "Preço Atual", "Estoque"]];

    const decimals = settings.currency_decimals ?? 2;
    const body =
      reportType === "history"
        ? history.map((h) => [
            new Date(h.created_at).toLocaleDateString("pt-BR"),
            h.product_name,
            h.mode_label,
            formatBRL(h.effective_cost, decimals),
            formatBRL(h.selling_price_base, decimals),
            formatBRL(h.estimated_profit, decimals),
            formatPercentBR(h.profit_margin_percent, 2),
            `${formatDecimalBR(h.markup_multiplier, 2)}x`,
          ])
        : products.map((p) => [
            p.name,
            p.sku || "—",
            p.ncm || "—",
            p.category || "—",
            formatBRL(p.purchase_cost, decimals),
            formatBRL(p.current_price, decimals),
            `${formatDecimalBR(p.stock_qty, 0)} ${p.unit}`,
          ]);

    autoTable(doc, {
      startY: 32,
      head,
      body: body.length > 0 ? body : [["Nenhum registro encontrado para exibir."]],
      headStyles: {
        fillColor: rgb,
        textColor: 255,
        fontSize: 8.5,
        fontStyle: "bold",
      },
      bodyStyles: {
        fontSize: 8.5,
        textColor: [30, 41, 59],
      },
      alternateRowStyles: {
        fillColor: [248, 250, 252],
      },
      margin: { left: 12, right: 12 },
      didDrawPage: (data) => {
        const pageCount = doc.getNumberOfPages();
        doc.setFontSize(8);
        doc.setTextColor(100, 116, 139);
        doc.text(
          `${displayBrandName} — Documento gerado offline via PriceMaster`,
          12,
          289
        );
        doc.text(`Página ${data.pageNumber} de ${pageCount}`, 198, 289, {
          align: "right",
        });
      },
    });

    doc.save(`pricemaster-${reportType}-${new Date().toISOString().slice(0, 10)}.pdf`);
  };

  const handleExportCsv = () => {
    const bom = "\uFEFF";
    if (reportType === "history") {
      const header =
        "Data;Produto;Modalidade;Custo Efetivo;Preco Base;Preco Final;Lucro Estimado;Margem (%);Markup;Regime\n";
      const rows = history
        .map(
          (h) =>
            `${new Date(h.created_at).toLocaleString("pt-BR")};"${sanitizeCsvFormula(h.product_name).replace(/"/g, '""')}";"${sanitizeCsvFormula(h.mode_label).replace(/"/g, '""')}";${h.effective_cost};${h.selling_price_base};${h.final_price};${h.estimated_profit};${h.profit_margin_percent};${h.markup_multiplier};"${sanitizeCsvFormula(h.tax_regime).replace(/"/g, '""')}"`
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
            `"${sanitizeCsvFormula(p.name).replace(/"/g, '""')}";"${sanitizeCsvFormula(p.sku).replace(/"/g, '""')}";"${sanitizeCsvFormula(p.ean).replace(/"/g, '""')}";"${sanitizeCsvFormula(p.category).replace(/"/g, '""')}";"${sanitizeCsvFormula(p.ncm).replace(/"/g, '""')}";${p.purchase_cost};${p.other_costs};${p.desired_margin};${p.current_price};${p.stock_qty}`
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
      sanitizeCsvFormula(s)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
    const rowsXml =
      reportType === "history"
        ? [
            [
              "Data",
              "Produto",
              "Modalidade",
              "Custo Efetivo",
              "Preço Base",
              "Lucro",
              "Margem %",
              "Markup",
            ],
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
            Relatório de Cálculos &amp; Rentabilidade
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
          <button className="btn btn-secondary" onClick={() => window.print()}>
            <Printer size={15} /> Imprimir
          </button>
          <button className="btn btn-primary" onClick={handleDownloadPdf}>
            <FileText size={15} /> Baixar PDF (.pdf)
          </button>
        </div>
      </div>

      {/* Área Imprimível com Cabeçalho e Logotipo da Empresa */}
      <div className="card print-area">
        <div
          style={{
            borderBottom: "2px solid var(--brand-primary)",
            paddingBottom: 12,
            marginBottom: 16,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 12,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <img
              src={displayLogo}
              alt={displayBrandName}
              style={{ width: 42, height: 42, borderRadius: 8, objectFit: "contain" }}
            />
            <div>
              <h2 style={{ margin: 0 }}>{displayBrandName}</h2>
              <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                {settings.cnpj ? `CNPJ: ${settings.cnpj} • ` : ""}
                {settings.state} • Regime: {settings.tax_regime}
              </div>
            </div>
          </div>
          <div style={{ textAlign: "right", fontSize: 12, color: "var(--text-muted)" }}>
            <strong>
              {reportType === "history"
                ? "Relatório de Cálculos & Rentabilidade"
                : "Relatório de Produtos Cadastrados"}
            </strong>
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
                      <td style={{ textAlign: "right" }}>{formatBRL(h.effective_cost, settings.currency_decimals ?? 2)}</td>
                      <td style={{ textAlign: "right" }}>{formatBRL(h.selling_price_base, settings.currency_decimals ?? 2)}</td>
                      <td style={{ textAlign: "right" }}>{formatBRL(h.estimated_profit, settings.currency_decimals ?? 2)}</td>
                      <td style={{ textAlign: "right" }}>{formatPercentBR(h.profit_margin_percent, 2)}</td>
                      <td style={{ textAlign: "right" }}>{formatDecimalBR(h.markup_multiplier, 2)}x</td>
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
                      <td style={{ textAlign: "right" }}>{formatBRL(p.purchase_cost, settings.currency_decimals ?? 2)}</td>
                      <td style={{ textAlign: "right" }}>{formatBRL(p.current_price, settings.currency_decimals ?? 2)}</td>
                      <td style={{ textAlign: "right" }}>
                        {formatDecimalBR(p.stock_qty, 0)} {p.unit}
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
