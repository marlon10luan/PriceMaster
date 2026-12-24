import type { UserRole } from "./types";

export interface RolePreset {
  id: UserRole;
  label: string;
  description: string;
  permissions: string[];
}

export const ROLE_PRESETS: RolePreset[] = [
  {
    id: "admin",
    label: "Administrador (Acesso Total)",
    description: "Acesso irrestrito a todos os módulos licenciados, usuários, backup e licença.",
    permissions: ["*"],
  },
  {
    id: "sales",
    label: "Vendas / Precificação",
    description: "Dashboard, Calculadora de Preços, Produtos, Histórico e Ajuda.",
    permissions: [
      "core.dashboard.view",
      "pricing.calculator.use",
      "pricing.products.manage",
      "pricing.history.view",
      "core.help.view",
    ],
  },
  {
    id: "finance",
    label: "Financeiro / Gestão",
    description: "Dashboard, Calculadora, ROI & Payback, Equilíbrio, Estoque/Faturamento e Relatórios.",
    permissions: [
      "core.dashboard.view",
      "pricing.calculator.use",
      "pricing.history.view",
      "finance.roi.use",
      "finance.breakeven.use",
      "inventory.stock.manage",
      "enterprise.reports.export",
      "core.help.view",
    ],
  },
  {
    id: "inventory",
    label: "Operacional / Estoque",
    description: "Dashboard, Produtos, Controle de Estoque & Faturamento e Ajuda.",
    permissions: [
      "core.dashboard.view",
      "pricing.products.manage",
      "inventory.stock.manage",
      "core.help.view",
    ],
  },
  {
    id: "fiscal",
    label: "Fiscal / Contábil",
    description: "Dashboard, Identificação Tributária, Gestão Tributária, Reforma e Ajuda.",
    permissions: [
      "core.dashboard.view",
      "tax.fiscal.identify",
      "tax.management.configure",
      "reform.comparator.use",
      "core.help.view",
    ],
  },
  {
    id: "custom",
    label: "Personalizado (por rotina)",
    description: "Escolha manualmente exatamente quais rotinas este funcionário poderá acessar.",
    permissions: ["core.dashboard.view", "core.help.view"],
  },
];

export function getRoleLabel(role: string): string {
  return ROLE_PRESETS.find((r) => r.id === role)?.label ?? role;
}
