import React from "react";
import { HelpCircle } from "lucide-react";

const HELP_TOPICS = [
  {
    title: "Margem de Lucro vs. Markup",
    meaning:
      "A Margem de Lucro mede quanto do Preço de Venda sobra como lucro (% sobre a venda). O Markup é o índice aplicado sobre o custo para chegar ao preço.",
    formula:
      "Margem (%) = (Lucro / Preço de Venda) × 100 | Markup Multiplicador = Preço de Venda / Custo | Markup Divisor = 1 − (% Tributos + % Desp. Variáveis + % Margem Desejada)",
    example:
      "Produto de custo R$ 80,00 vendido a R$ 100,00: Lucro = R$ 20,00. Margem = 20%. Markup = 1,25x (25% sobre o custo).",
  },
  {
    title: "Margem de Contribuição vs. Resultado Operacional",
    meaning:
      "Margem de Contribuição é o quanto cada unidade vendida gera para pagar as despesas fixas da empresa e formar o lucro. Resultado Operacional é o que sobra após o rateio das despesas fixas.",
    formula:
      "Margem de Contribuição = Receita Bruta − Tributos s/ Venda − Custo de Aquisição − Despesas Variáveis",
    example:
      "Venda R$ 200 − Custo R$ 80 − Variável R$ 20 = R$ 100 de Margem de Contribuição. Com R$ 30 de custo fixo rateado, o Resultado é R$ 70.",
  },
  {
    title: "Simples Nacional (Alíquota Nominal vs. Efetiva)",
    meaning:
      "No Simples Nacional (LC 123/2006), a alíquota nominal da tabela só vale na 1ª faixa. Da 2ª faixa em diante aplica-se a fórmula com parcela a deduzir sobre o RBT12.",
    formula:
      "Alíquota Efetiva = ((RBT12 × Alíquota Nominal) − Parcela a Deduzir) / RBT12",
    example:
      "Anexo I com RBT12 de R$ 300.000 (Faixa 2: 7,30% e dedução R$ 5.940): ((300.000 × 7,30%) − 5.940) / 300.000 = 5,32% efetiva.",
  },
  {
    title: "ROI Realizado vs. ROI Projetado (Lote)",
    meaning:
      "Mede o retorno financeiro sobre o capital investido. Estoque ainda não vendido NÃO é contado como lucro realizado.",
    formula:
      "ROI Realizado (%) = ((Receita Líquida Realizada − Investimento Total) / Investimento Total) × 100",
    example:
      "Se você investiu R$ 6.000 em 100 unidades e vendeu 50 por R$ 4.500 líquidos, recuperou R$ 4.500, ainda tem R$ 1.500 investidos e 50 unidades em estoque.",
  },
  {
    title: "Payback (Prazo de Retorno)",
    meaning:
      "Tempo necessário para o fluxo de caixa líquido acumulado recuperar 100% do investimento inicial.",
    formula: "Payback Simples = Investimento Inicial / Fluxo de Caixa Líquido Mensal",
    example:
      "Investimento de R$ 10.000 com caixa líquido de R$ 2.500/mês recupera o capital em 4,00 meses (~120 dias).",
  },
  {
    title: "Ponto de Equilíbrio (Break-even)",
    meaning:
      "Quantidade mínima de vendas necessária para cobrir todos os custos fixos e variáveis (lucro = zero).",
    formula:
      "Ponto de Equilíbrio (un.) = Custos Fixos Totais / Margem de Contribuição Unitária",
    example:
      "Custos fixos de R$ 5.000 e margem de contribuição de R$ 40/un.: precisa vender 125 unidades (R$ 12.500 de faturamento) para empatar.",
  },
  {
    title: "Reforma Tributária (CBS, IBS e IS — 2026 a 2033)",
    meaning:
      "Substituição gradual de PIS/COFINS pela CBS e de ICMS/ISS pelo IBS, com cálculo por fora e não-cumulatividade plena.",
    formula:
      "2026: Ano-teste | 2027–2028: CBS + IS (extinção PIS/COFINS) | 2029–2032: Transição 10% a 40% para IBS | 2033: Sistema 100% novo.",
    example:
      "Use a aba Reforma & Comparador para simular o impacto ano a ano no mesmo preço ou preservando sua margem.",
  },
];

export const HelpView: React.FC = () => {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <div className="card">
        <div className="card-title">
          <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <HelpCircle size={18} /> Central de Ajuda — Como Funciona o PriceMaster
          </span>
        </div>
        <p style={{ margin: 0, fontSize: 13, color: "var(--text-secondary)" }}>
          Guia rápido dos indicadores financeiros, fórmulas auditadas e regras tributárias
          utilizadas pelo sistema.
        </p>
      </div>

      <div className="grid-2">
        {HELP_TOPICS.map((item) => (
          <div key={item.title} className="card" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <h3 style={{ margin: 0, fontSize: 15, color: "var(--brand-primary)" }}>
              {item.title}
            </h3>
            <div style={{ fontSize: 13 }}>
              <strong>Significado:</strong> {item.meaning}
            </div>
            <div
              style={{
                fontSize: 12,
                padding: "8px 10px",
                borderRadius: 7,
                background: "var(--bg-surface-alt)",
                border: "1px solid var(--border-color)",
                fontFamily: "Consolas, monospace",
              }}
            >
              {item.formula}
            </div>
            <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>
              <strong>Exemplo:</strong> {item.example}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
