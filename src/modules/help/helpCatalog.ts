export interface HelpFieldDoc {
  field: string;
  meaning: string;
  tip?: string;
}

export interface HelpExample {
  title: string;
  filledInputs: Array<{ label: string; value: string }>;
  expectedResult: Array<{ label: string; value: string }>;
  explanation: string;
}

export interface HelpModuleGuide {
  id: string;
  moduleName: string;
  summary: string;
  whenToUse: string;
  formula?: string;
  fields: HelpFieldDoc[];
  example: HelpExample;
}

export const HELP_GUIDES: HelpModuleGuide[] = [
  {
    id: "calculator",
    moduleName: "1. Calculadora de Preços (Margem, Markup e Reversa)",
    summary:
      "Define o preço ideal de venda ou descobre a margem real de um preço já praticado, considerando custos de aquisição, despesas variáveis, rateio de custos fixos e tributos.",
    whenToUse:
      "Use 'Descobrir Preço' quando sabe a margem (%) desejada e quer achar o preço. Use 'Descobrir Margem' quando já tem um preço de venda (ou preço do concorrente) e quer saber quanto realmente sobra de lucro.",
    formula:
      "Margem (%) = (Lucro Líquido ÷ Preço de Venda) × 100  |  Markup Multiplicador = Preço de Venda ÷ Custo Efetivo",
    fields: [
      {
        field: "Valor de Compra / Aquisição (R$)",
        meaning: "Preço unitário pago ao fornecedor na nota fiscal antes de frete e extras.",
        tip: "Se preferir informar um custo fechado já pronto, ative 'Usar custo total manual'.",
      },
      {
        field: "Frete, Seguro e Despesas de Compra (R$)",
        meaning: "Gastos diretos para o produto chegar até a sua empresa (por unidade).",
      },
      {
        field: "IPI e ICMS-ST na Compra (Recuperável ou Não)",
        meaning:
          "Impostos pagos na entrada. Se a caixa 'Recuperável' estiver desmarcada, somam ao custo. Se marcada, geram crédito e não encarecem o custo.",
      },
      {
        field: "Descontos Obtidos / Créditos Tributários (R$)",
        meaning:
          "Valores que reduzem o custo efetivo do produto (ex: crédito de ICMS, PIS/COFINS no Lucro Real ou CBS/IBS).",
      },
      {
        field: "Despesas Variáveis (% ou R$)",
        meaning:
          "Custos que só acontecem quando a venda é realizada: comissão de vendedor, taxa de cartão/maquininha, taxa de marketplace, embalagem e frete de entrega.",
      },
      {
        field: "Rateio de Custos Fixos",
        meaning:
          "Parte das contas fixas da empresa (aluguel, energia, folha) absorvida por cada unidade vendida. Pode ser valor fixo por unidade, % da venda ou dividido pelo volume mensal.",
      },
      {
        field: "Tributos sobre Venda (Por Dentro vs. Por Fora)",
        meaning:
          "'Por Dentro' (Simples, ICMS, ISS) já está embutido no preço bruto. 'Por Fora' (CBS, IBS, IPI) é somado sobre a base líquida.",
      },
    ],
    example: {
      title: "Exemplo prático: Descobrir Preço de uma Camiseta no Simples Nacional",
      filledInputs: [
        { label: "Modo", value: "A. Descobrir Preço" },
        { label: "Valor de Compra + Frete", value: "R$ 50,00 + R$ 5,00 = R$ 55,00" },
        { label: "Despesas Variáveis", value: "Comissão 5% + Taxa Cartão 3% = 8%" },
        { label: "Tributo (Simples Nacional — Por Dentro)", value: "6%" },
        { label: "Margem Líquida Desejada", value: "25%" },
      ],
      expectedResult: [
        { label: "Soma das deduções (%)", value: "8% + 6% + 25% = 39% (Divisor = 0,61)" },
        { label: "Preço de Venda Sugerido", value: "R$ 90,16 (55,00 ÷ 0,61)" },
        { label: "Lucro Líquido por Unidade", value: "R$ 22,54 (exatamente 25% de R$ 90,16)" },
        { label: "Markup Equivalente", value: "1,64x sobre o custo efetivo" },
      ],
      explanation:
        "Note que aplicar +25% direto sobre R$ 55,00 daria R$ 68,75 — o que causaria lucro muito menor após pagar comissão, cartão e imposto. O divisor exato garante 25% líquidos reais.",
    },
  },
  {
    id: "tax",
    moduleName: "2. Gestão Tributária & Configurador Livre de Tributos",
    summary:
      "Configura o regime tributário brasileiro atual (Simples Nacional, Lucro Presumido ou Lucro Real) ou permite montar cestas 100% personalizadas para acompanhar mudanças da Reforma Tributária.",
    whenToUse:
      "Configure uma única vez os dados fiscais da empresa e clique em 'Aplicar na Calculadora'. Sempre que a legislação ou a Reforma mudar, use a aba 'Configurador Livre de Tributos'.",
    formula:
      "Alíquota Efetiva Simples Nacional = ((RBT12 × Alíquota Nominal) − Parcela a Deduzir) ÷ RBT12",
    fields: [
      {
        field: "Regime Tributário",
        meaning: "Enquadramento fiscal da empresa: Simples Nacional, Lucro Presumido ou Lucro Real.",
      },
      {
        field: "Anexo do Simples (I a V) e RBT12",
        meaning:
          "Anexo conforme atividade (I Comércio, II Indústria, III–V Serviços) e Receita Bruta acumulada nos últimos 12 meses (RBT12).",
      },
      {
        field: "ICMS, Redução de Base, DIFAL, FCP, IPI e ISS (%)",
        meaning:
          "Alíquotas específicas da operação no Lucro Presumido/Real ou em vendas interestaduais.",
      },
      {
        field: "Configurador Livre — Nome, Alíquota (%) e Fixo (R$)",
        meaning:
          "Permite criar qualquer tributo futuro (CBS, IBS, Imposto Seletivo, taxas setoriais) sem esperar atualização do software.",
      },
      {
        field: "Crédito Recuperável na Compra (%)",
        meaning:
          "Percentual de imposto pago na compra que gera crédito para abater do custo (ex: 26,5% na não-cumulatividade plena da Reforma).",
      },
    ],
    example: {
      title: "Exemplo prático: Simples Nacional Anexo I (Comércio)",
      filledInputs: [
        { label: "Regime", value: "Simples Nacional — Anexo I" },
        { label: "RBT12 (Faturamento 12 meses)", value: "R$ 300.000,00 (Faixa 2)" },
        { label: "Alíquota Nominal / Dedução", value: "7,30% / R$ 5.940,00 (automático)" },
      ],
      expectedResult: [
        { label: "Alíquota Efetiva Calculada", value: "5,32%" },
        { label: "Aplicação na Calculadora", value: "Preenche 5,32% automaticamente na linha de tributos" },
      ],
      explanation:
        "Usar a alíquota nominal (7,30%) em vez da efetiva (5,32%) deixaria seu preço artificialmente caro. O sistema calcula a fórmula oficial da LC 123/2006 automaticamente.",
    },
  },
  {
    id: "fiscal",
    moduleName: "3. Identificação Tributária Automática (NCM / CEST)",
    summary:
      "Consulta a base fiscal offline local para sugerir NCM, CEST, incidência de ICMS-ST ou PIS/COFINS monofásico conforme o produto e a operação.",
    whenToUse:
      "Ao cadastrar produtos novos ou conferir se um item tem Substituição Tributária (ST) ou tributação monofásica antes de precificar.",
    fields: [
      {
        field: "Descrição / NCM / CEST / EAN",
        meaning: "Termos usados para localizar a regra fiscal do produto na base local.",
      },
      {
        field: "UF de Origem e UF de Destino",
        meaning: "Define se a operação é interna (mesmo estado) ou interestadual (sujeita a DIFAL/alíquota interestadual).",
      },
      {
        field: "Tipo de Cliente e Finalidade",
        meaning: "Consumidor Final, Revenda ou Indústria — altera incidência de ST e DIFAL.",
      },
      {
        field: "Nível de Confiabilidade",
        meaning:
          "'Confirmado' (NCM exato validado), 'Sugerido' (encontrado por descrição, confira com contador) ou 'Necessita Validação'.",
      },
    ],
    example: {
      title: "Exemplo prático: Identificação de Bebida com Monofásico / ST",
      filledInputs: [
        { label: "Busca", value: "Refrigerante ou NCM 2202.10.00" },
        { label: "Operação", value: "SP → SP • Revenda para Consumidor Final" },
      ],
      expectedResult: [
        { label: "Classificação", value: "Sinaliza PIS/COFINS Monofásico e ICMS-ST" },
        { label: "Benefício", value: "Evita pagar imposto em duplicidade no Simples Nacional" },
      ],
      explanation:
        "Produtos monofásicos ou com ST já tiveram o imposto recolhido na indústria; segregá-los corretamente reduz a carga tributária na venda.",
    },
  },
  {
    id: "reform",
    moduleName: "4. Reforma Tributária & Comparador (2026–2033)",
    summary:
      "Simula lado a lado o impacto da transição do sistema atual (PIS/COFINS/ICMS/ISS) para o novo IVA Dual (CBS + IBS + Imposto Seletivo) ano a ano de 2026 até 2033.",
    whenToUse:
      "Para planejamento estratégico de preços, renegociação com fornecedores e apresentações gerenciais sobre o impacto da Reforma.",
    fields: [
      {
        field: "Alíquota CBS (%) e IBS (%)",
        meaning: "Alíquotas de referência federal (CBS) e estadual/municipal (IBS), totalmente ajustáveis.",
      },
      {
        field: "Perfil de Redução Setorial",
        meaning: "Padrão (0%), Redução de 30% (profissões), Redução de 60% (saúde/educação/agro) ou Alíquota Zero (cesta básica).",
      },
      {
        field: "Estratégia de Comparação",
        meaning:
          "'Manter Preço Atual' mostra quanto sua margem cai ou sobe; 'Preservar Margem' mostra qual será o novo preço necessário.",
      },
    ],
    example: {
      title: "Exemplo prático: Comparar Lucro Presumido atual vs. Reforma 2033",
      filledInputs: [
        { label: "Custo de Compra", value: "R$ 100,00" },
        { label: "Preço Atual de Referência", value: "R$ 180,00" },
        { label: "CBS + IBS (Padrão)", value: "8,8% + 17,7% = 26,5% (com crédito na compra)" },
        { label: "Estratégia", value: "Preservar Margem Atual" },
      ],
      expectedResult: [
        { label: "Linha do Tempo 2026–2033", value: "Mostra preço, carga tributária e margem ano a ano" },
        { label: "Decisão", value: "Indica exatamente quantos % reajustar (ou reduzir) o preço em cada ano" },
      ],
      explanation:
        "Como o novo sistema dá crédito amplo sobre compras e insumos, o impacto real varia muito entre comércio, indústria e serviços.",
    },
  },
  {
    id: "roi",
    moduleName: "5. ROI (Unitário e Lote) & Payback",
    summary:
      "Mede o retorno percentual sobre o dinheiro investido (em 1 unidade ou em um lote inteiro) e em quantos meses o capital volta para o caixa (Payback).",
    whenToUse:
      "Use 'ROI Unitário' para analisar rapidamente 1 produto. Use 'ROI por Lote' ao comprar um lote fechado com marketing/armazenagem. Use 'Payback' para avaliar investimentos (máquinas, reformas, estoque inicial).",
    formula:
      "ROI (%) = ((Receita Líquida − Capital Investido) ÷ Capital Investido) × 100  |  Payback = Investimento Inicial ÷ Caixa Líquido Mensal",
    fields: [
      {
        field: "Custo de Aquisição, Frete e Embalagem Unit. (R$)",
        meaning: "Todo o dinheiro desembolsado para colocar 1 unidade pronta para venda.",
      },
      {
        field: "Preço de Venda Unitário (R$)",
        meaning: "Valor bruto cobrado do cliente por unidade.",
      },
      {
        field: "Despesas na Venda / Comercialização (R$)",
        meaning: "Soma em reais de comissão, taxa de cartão e impostos pagos ao vender 1 unidade.",
      },
      {
        field: "Quantidade Adquirida e Vendida (somente no ROI por Lote)",
        meaning: "Permite acompanhar quanto do capital do lote já voltou e quanto ainda está parado em estoque.",
      },
      {
        field: "Investimento Inicial e Fluxo Mensal (Payback)",
        meaning: "Valor total investido no projeto e quanto sobra líquido no caixa por mês.",
      },
    ],
    example: {
      title: "Exemplo prático: ROI Unitário de 1 Produto",
      filledInputs: [
        { label: "Custo + Frete + Embalagem", value: "R$ 50,00 + R$ 3,00 + R$ 2,00 = R$ 55,00" },
        { label: "Preço de Venda Unitário", value: "R$ 100,00" },
        { label: "Despesas na Venda (comissão/cartão/imposto)", value: "R$ 12,00" },
      ],
      expectedResult: [
        { label: "Receita Líquida", value: "R$ 88,00 (100,00 − 12,00)" },
        { label: "Lucro Líquido Unitário", value: "R$ 33,00 (88,00 − 55,00)" },
        { label: "ROI Unitário", value: "60,00% (33,00 ÷ 55,00 × 100)" },
        { label: "Retorno por R$ 1,00 investido", value: "R$ 1,60 (R$ 0,60 de lucro por real)" },
      ],
      explanation:
        "Enquanto a Margem olha o lucro sobre o Preço de Venda (33%), o ROI olha o lucro sobre o Capital Investido (60%).",
    },
  },
  {
    id: "breakeven",
    moduleName: "6. Ponto de Equilíbrio & Simulador de Cenários",
    summary:
      "Calcula quantas unidades (e quanto faturamento) você precisa vender no mês para empatar as contas da empresa (lucro zero) e simula cenários de desconto ou aumento de custo.",
    whenToUse:
      "Para definir metas mensais de vendas da equipe e descobrir o volume mínimo seguro antes de dar descontos.",
    formula:
      "Ponto de Equilíbrio (un.) = Custos Fixos Mensais ÷ (Preço Unitário − Custos/Despesas Variáveis Unitárias)",
    fields: [
      {
        field: "Custos Fixos Mensais (R$)",
        meaning: "Soma de aluguel, salários fixos, internet, contador, softwares e despesas que existem vendendo ou não.",
      },
      {
        field: "Preço de Venda Unitário (R$)",
        meaning: "Ticket médio ou preço do produto analisado.",
      },
      {
        field: "Custo e Despesas Variáveis Unitárias (R$)",
        meaning: "Tudo que varia por venda (custo do produto + imposto + comissão + taxa de cartão).",
      },
    ],
    example: {
      title: "Exemplo prático: Meta Mínima Mensal da Loja",
      filledInputs: [
        { label: "Custos Fixos Mensais", value: "R$ 8.000,00" },
        { label: "Preço Médio de Venda", value: "R$ 100,00" },
        { label: "Custos + Despesas Variáveis por Venda", value: "R$ 60,00" },
      ],
      expectedResult: [
        { label: "Margem de Contribuição Unitária", value: "R$ 40,00 por venda" },
        { label: "Ponto de Equilíbrio em Unidades", value: "200 unidades/mês (8.000 ÷ 40)" },
        { label: "Faturamento Mínimo (Empate)", value: "R$ 20.000,00/mês" },
      ],
      explanation:
        "A partir da unidade nº 201 vendida no mês, cada R$ 40,00 de margem de contribuição vira lucro líquido direto para a empresa.",
    },
  },
  {
    id: "inventory",
    moduleName: "7. Controle de Estoque & Faturamento Mensal/Anual",
    summary:
      "Registra entradas (compras), saídas por venda e ajustes de estoque dos produtos cadastrados, calculando automaticamente o faturamento mensal, anual, CMV e lucro bruto.",
    whenToUse:
      "No dia a dia operacional para controlar saldos de mercadorias e acompanhar o faturamento e a margem real da empresa mês a mês.",
    fields: [
      {
        field: "Tipo: Entrada (Compra / Reposição)",
        meaning: "Soma unidades ao estoque do produto e registra o total investido em compras no mês.",
      },
      {
        field: "Tipo: Saída por Venda",
        meaning: "Abate o estoque do produto e soma automaticamente no Faturamento Bruto, CMV e Lucro Bruto do mês/ano.",
      },
      {
        field: "Tipo: Saída por Perda / Consumo / Ajuste",
        meaning: "Abate o estoque sem inflar falsamente o faturamento da empresa.",
      },
      {
        field: "Data da Movimentação",
        meaning: "Define em qual mês e ano a venda ou compra será contabilizada nos gráficos anuais.",
      },
      {
        field: "Estornar Movimentação (ícone lixeira)",
        meaning: "Cancela um lançamento feito por engano e recompõe o saldo do produto automaticamente.",
      },
    ],
    example: {
      title: "Exemplo prático: Compra de Reposição e Venda no Mês",
      filledInputs: [
        { label: "1º Lançamento (Entrada)", value: "20 un. • Custo R$ 50,00 = R$ 1.000,00 em compras" },
        { label: "2º Lançamento (Saída por Venda)", value: "8 un. • Preço R$ 120,00 (Custo R$ 50,00)" },
      ],
      expectedResult: [
        { label: "Saldo Atual em Estoque", value: "12 unidades (R$ 600,00 imobilizados)" },
        { label: "Faturamento do Mês", value: "R$ 960,00 (8 × R$ 120,00)" },
        { label: "CMV / Lucro Bruto", value: "CMV R$ 400,00 • Lucro Bruto R$ 560,00 (58,3%)" },
      ],
      explanation:
        "Lançando todas as vendas por aqui, o empresário acompanha o crescimento mês a mês e identifica os produtos que mais geram faturamento e lucro.",
    },
  },
  {
    id: "admin",
    moduleName: "8. Licença Comercial, Usuários & Níveis de Acesso",
    summary:
      "Controla a ativação oficial do software na máquina do cliente, quais módulos estão contratados e quais rotinas cada funcionário pode acessar com login e senha.",
    whenToUse:
      "Na implantação inicial (ativação da licença) e sempre que contratar ou alterar permissões de um funcionário.",
    fields: [
      {
        field: "Código Único da Máquina (PM-XXXX-...)",
        meaning: "Identificador exclusivo do computador. Envie ao fornecedor para gerar sua chave oficial.",
      },
      {
        field: "Chave de Licença (PMLIC1...)",
        meaning: "Token assinado criptograficamente que libera os módulos contratados e o limite de usuários.",
      },
      {
        field: "Perfil de Funcionário & Checkboxes por Rotina",
        meaning:
          "Permite escolher perfis prontos (Vendas, Financeiro, Estoque, Fiscal) ou marcar rotinas individuais, com aviso automático de rotinas sinérgicas.",
      },
    ],
    example: {
      title: "Exemplo prático: Liberar apenas Estoque e Produtos para o Estoquista",
      filledInputs: [
        { label: "Usuário", value: "carlos.estoque (Perfil: Operacional / Estoque)" },
        { label: "Rotinas liberadas", value: "Dashboard, Produtos, Estoque & Faturamento e Como Funciona" },
      ],
      expectedResult: [
        { label: "Ao logar como Carlos", value: "Vê apenas as 4 telas permitidas; Relatórios, Backup e Licença ficam ocultos" },
        { label: "Segurança", value: "Senhas salvas com criptografia PBKDF2-HMAC-SHA256 no banco local" },
      ],
      explanation:
        "O controle opera em duas camadas: primeiro o sistema valida o que a Licença da empresa contratou; depois filtra o que o funcionário logado tem permissão para ver.",
    },
  },
];
