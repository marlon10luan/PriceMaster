import type { ModuleId } from "../../core/modules/types";

export interface ModulePreviewInfo {
  headline: string;
  benefits: string[];
  sampleTitle: string;
  sampleRows: Array<{ label: string; value: string; highlight?: boolean }>;
  ctaHint: string;
}

export const MODULE_PREVIEWS: Record<ModuleId, ModulePreviewInfo> = {
  core: {
    headline: "Base segura com gestão de empresa, backups e controle de equipe",
    benefits: [
      "Dashboard consolidado com indicadores de produtos e histórico.",
      "Backup completo e restauração transacional do banco SQLite.",
      "Níveis de acesso por funcionário e Central de Ajuda passo a passo.",
    ],
    sampleTitle: "Incluso em todos os planos",
    sampleRows: [
      { label: "Banco local 100% offline", value: "SQLite criptografável", highlight: true },
      { label: "Controle de funcionários", value: "Perfis + permissões por rotina" },
    ],
    ctaHint: "Este módulo é a plataforma base e está sempre liberado.",
  },
  pricing: {
    headline: "Formação de preços exata sem achismo e sem prejuízo oculto",
    benefits: [
      "Calcule por Margem Desejada, Preço Praticado (Reversa) ou Markup em 1 tela.",
      "Considera frete, IPI/ICMS-ST recuperável, comissão, taxa de cartão e rateio fixo.",
      "Catálogo local de produtos e histórico auditável para reabrir cálculos.",
    ],
    sampleTitle: "Preview: Precificação de Camiseta (Custo R$ 55,00)",
    sampleRows: [
      { label: "Despesas variáveis + Simples", value: "14,00%" },
      { label: "Margem líquida desejada", value: "25,00%" },
      { label: "Preço de Venda Sugerido", value: "R$ 90,16", highlight: true },
      { label: "Lucro Líquido Garantido", value: "R$ 22,54 / un.", highlight: true },
    ],
    ctaHint: "Ideal para empresas que querem eliminar erros de precificação no dia a dia.",
  },
  tax: {
    headline: "Inteligência tributária brasileira + Configurador livre para o futuro",
    benefits: [
      "Simples Nacional (alíquota efetiva LC 123), Lucro Presumido e Lucro Real.",
      "Identificação automática offline de NCM, CEST, ICMS-ST e Monofásico.",
      "Configurador Livre de Tributos para criar e salvar alíquotas próprias.",
    ],
    sampleTitle: "Preview: Simples Nacional Anexo I (RBT12 R$ 300 mil)",
    sampleRows: [
      { label: "Alíquota nominal da faixa", value: "7,30% (dedução R$ 5.940)" },
      { label: "Alíquota efetiva real", value: "5,32%", highlight: true },
      { label: "Integração com Calculadora", value: "1 clique (com créditos)" },
    ],
    ctaHint: "Economize impostos evitando pagar tributo em duplicidade em itens ST/monofásicos.",
  },
  reform: {
    headline: "Antecipe o impacto da Reforma Tributária (2026–2033) nos seus preços",
    benefits: [
      "Simulação completa de CBS, IBS e Imposto Seletivo com reduções setoriais.",
      "Comparativo lado a lado: Sistema Atual × Reforma (Manter Preço ou Preservar Margem).",
      "Linha do tempo ano a ano de 2026 até 2033 para planejamento financeiro.",
    ],
    sampleTitle: "Preview: Transição 2026 → 2033 (Custo R$ 100)",
    sampleRows: [
      { label: "2026 (Ano-teste)", value: "CBS 0,9% + IBS 0,1%" },
      { label: "2033 (IVA Dual Pleno)", value: "CBS 8,8% + IBS 17,7% c/ crédito", highlight: true },
      { label: "Visão estratégica", value: "Mostra o reajuste exato por ano" },
    ],
    ctaHint: "Diferencial competitivo enorme para consultorias, contadores e indústrias.",
  },
  finance: {
    headline: "Decisões de investimento e metas mensais baseadas em números reais",
    benefits: [
      "ROI Unitário (1 produto) com retorno para cada R$ 1,00 investido.",
      "ROI por Lote com controle de capital recuperado e estoque imobilizado.",
      "Payback (prazo de retorno) e Ponto de Equilíbrio para metas da equipe.",
    ],
    sampleTitle: "Preview: ROI Unitário + Break-even",
    sampleRows: [
      { label: "Investimento unitário", value: "R$ 55,00 → Receita líq. R$ 88,00" },
      { label: "ROI Unitário", value: "+60,00% (R$ 1,60 / R$ 1)", highlight: true },
      { label: "Ponto de Equilíbrio (Fixo R$ 8 mil)", value: "200 un./mês", highlight: true },
    ],
    ctaHint: "Perfeito para gestores que querem saber exatamente quanto e quando vão lucrar.",
  },
  inventory: {
    headline: "Controle de entradas, saídas e faturamento mensal/anual em um só lugar",
    benefits: [
      "Registro rápido de compras (entradas), vendas (saídas) e baixas/ajustes.",
      "Atualização automática de saldo, alerta de estoque baixo e estorno seguro.",
      "Gráfico de faturamento mês a mês, CMV, lucro bruto e ranking Top Produtos.",
    ],
    sampleTitle: "Preview: Faturamento Mensal & Anual",
    sampleRows: [
      { label: "Faturamento Anual", value: "R$ 485.200,00", highlight: true },
      { label: "CMV (Custo Mercadorias)", value: "R$ 266.860,00" },
      { label: "Lucro Bruto & Margem", value: "R$ 218.340,00 (45,0%)", highlight: true },
    ],
    ctaHint: "Transforme o PriceMaster na central operacional e financeira da sua empresa.",
  },
  enterprise: {
    headline: "Relatórios gerenciais profissionais e personalização White-Label",
    benefits: [
      "Exportação profissional em PDF, Excel (.xls) e CSV com cabeçalho da empresa.",
      "Personalização completa de marca (.pmbrand): logotipo, cores e tipografia.",
      "Ideal para consultorias e revendas que entregam relatórios aos seus clientes.",
    ],
    sampleTitle: "Preview: Pacote Enterprise & White-Label",
    sampleRows: [
      { label: "Relatórios PDF / Excel", value: "Com sua logo e cores", highlight: true },
      { label: "White-Label (.pmbrand)", value: "Tema personalizado completo" },
    ],
    ctaHint: "Eleve o nível visual das suas entregas comerciais e consultivas.",
  },
};
