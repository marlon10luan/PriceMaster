# Manual do Usuário — PriceMaster v0.1.0

Bem-vindo ao **PriceMaster — Gestão Inteligente de Preços e Rentabilidade**. Este guia explica como utilizar cada módulo no dia a dia, sem precisar de conhecimentos avançados de contabilidade.

---

## 1. Modos de Uso e Aparência
- **Simplificado vs. Avançado (barra superior):** comece no modo **Simplificado** para formar preços rapidamente com os campos essenciais. Quando precisar detalhar IPI/ICMS-ST recuperáveis, base de cálculo de despesas variáveis ou critérios de rateio de despesas fixas, mude para **Avançado**.
- **Tema Claro e Escuro:** alterne a qualquer momento no botão da barra superior; sua escolha fica salva no computador.

---

## 2. Como Formar um Preço de Venda Passo a Passo
1. **Configure sua empresa:** acesse **Configurações** e informe nome, UF e regime tributário padrão.
2. **Configure a tributação (Gestão Tributária):**
   - **Simples Nacional:** selecione o Anexo (I a V) e informe o faturamento dos últimos 12 meses (**RBT12**). O sistema calcula automaticamente a **alíquota efetiva** e permite segregar **ICMS-ST** e **PIS/COFINS Monofásico**.
   - **Lucro Presumido / Lucro Real:** escolha a atividade e informe as alíquotas reais da sua UF/operação (ICMS, IPI, ISS, DIFAL, FCP). O sistema nunca inventa alíquotas desconhecidas.
   - Clique em **Aplicar na Calculadora**.
3. **Ou use a Identificação Tributária Automática:**
   - Digite o nome, descrição, código de barras (EAN) ou NCM e as características da operação (UF origem/destino, PF/PJ, contribuinte ICMS).
   - Confira o **Nível de Confiabilidade** (`Confirmada`, `Sugerida`, `Necessita de validação`) e clique em **Confirmar e Aplicar na Calculadora**.
4. **Calcule na Calculadora de Preços:**
   - Escolha a modalidade: **A. Descobrir Preço**, **B. Descobrir Margem**, **C. Preço por Markup** ou **D. Calculadora Reversa**.
   - Você pode alternar entre as modalidades sem perder os números digitados.
   - Clique em **Salvar no Histórico** para guardar os parâmetros exatos daquela data.

---

## 3. Reforma Tributária (2026–2033) e Comparador
- Acesse **Reforma & Comparador**.
- Ajuste as alíquotas de referência de **CBS**, **IBS Estadual**, **IBS Municipal** e **Imposto Seletivo (IS)**, além de reduções (30%, 60%, Alíquota Zero) ou exceção da Zona Franca de Manaus.
- Escolha comparar mantendo o **Mesmo Preço de Venda** (impacto no lucro) ou a **Mesma Margem Desejada** (quanto reajustar o preço).
- Clique nos anos **2026 a 2033** no gráfico para ver a transição ano a ano.

---

## 4. ROI, Payback e Ponto de Equilíbrio
- **ROI (Produto e Lote):** informe a quantidade comprada, a quantidade já vendida e os custos/despesas. O sistema separa **ROI Realizado** de **ROI Projetado** e nunca conta estoque parado como lucro realizado.
- **Payback:** simule fluxo mensal constante ou variável mês a mês para saber em quantos meses e dias o investimento retorna.
- **Equilíbrio & Simulador:** descubra quantas unidades precisa vender para empatar e duplique cenários (+10% custo, margem 30%, etc.) lado a lado.

---

## 5. Como Levar seus Dados para Outro Computador (PC da Empresa)
1. No PC atual, abra **Backup e Restauração** e clique em **Baixar Arquivo de Backup** (`.pmbak`).
2. Copie o instalador (ou `pricemaster.exe` portátil) e o arquivo `.pmbak` para um pendrive ou nuvem.
3. No PC da empresa, abra o PriceMaster, vá em **Backup e Restauração** $\rightarrow$ **Selecionar Arquivo (.pmbak)**. Todos os seus produtos, configurações e histórico serão restaurados instantaneamente.
