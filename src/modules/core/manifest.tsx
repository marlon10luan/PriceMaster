import { lazy } from "react";
import {
  DatabaseBackup,
  HelpCircle,
  KeyRound,
  LayoutDashboard,
  Settings,
  Users,
} from "lucide-react";
import type { AppModuleManifest } from "../../core/modules/types";

const DashboardView = lazy(() =>
  import("../dashboard/DashboardView").then((m) => ({ default: m.DashboardView }))
);
const BackupView = lazy(() =>
  import("../backup/BackupView").then((m) => ({ default: m.BackupView }))
);
const SettingsView = lazy(() =>
  import("../settings/SettingsView").then((m) => ({ default: m.SettingsView }))
);
const HelpView = lazy(() =>
  import("../help/HelpView").then((m) => ({ default: m.HelpView }))
);
const LicenseView = lazy(() =>
  import("../licensing/LicenseView").then((m) => ({ default: m.LicenseView }))
);
const UsersView = lazy(() =>
  import("../users/UsersView").then((m) => ({ default: m.UsersView }))
);

export const coreModule: AppModuleManifest = {
  id: "core",
  name: "Plataforma Base (Core)",
  description: "Dashboard geral, configurações da empresa, backup local e central de ajuda.",
  commercialTier: "core",
  alwaysEnabled: true,
  routes: [
    {
      id: "dashboard",
      moduleId: "core",
      section: "principal",
      order: 10,
      label: "Dashboard",
      title: "Dashboard Geral",
      subtitle: "Indicadores consolidados de produtos, margens e rentabilidade",
      permissionKey: "core.dashboard.view",
      icon: <LayoutDashboard size={16} />,
      render: (ctx) => (
        <DashboardView
          products={ctx.products}
          history={ctx.history}
          onGoToCalculator={() => ctx.navigateTo("calculator")}
        />
      ),
    },
    {
      id: "backup",
      moduleId: "core",
      section: "sistema",
      order: 40,
      label: "Backup e Restauração",
      title: "Backup e Restauração",
      subtitle: "Exportação e restauração atômica completa do banco SQLite",
      permissionKey: "core.backup.manage",
      sensitiveAdmin: true,
      icon: <DatabaseBackup size={16} />,
      render: (ctx) => <BackupView onRestored={ctx.reloadAll} />,
    },
    {
      id: "settings",
      moduleId: "core",
      section: "sistema",
      order: 50,
      label: "Configurações",
      title: "Configurações do Sistema",
      subtitle: "Empresa, preferências de cálculo e banco de dados local",
      permissionKey: "core.settings.manage",
      sensitiveAdmin: true,
      icon: <Settings size={16} />,
      render: (ctx) => (
        <SettingsView
          settings={ctx.settings}
          onUpdated={(next) => {
            ctx.setSettings(next);
            document.documentElement.setAttribute("data-theme", next.theme);
          }}
          brandTheme={ctx.brandTheme}
          onBrandUpdated={ctx.onBrandUpdated}
        />
      ),
    },
    {
      id: "users",
      moduleId: "core",
      section: "sistema",
      order: 52,
      label: "Usuários & Acessos",
      title: "Usuários e Níveis de Acesso",
      subtitle: "Cadastre funcionários e defina quais rotinas cada perfil pode acessar",
      permissionKey: "core.users.manage",
      sensitiveAdmin: true,
      icon: <Users size={16} />,
      render: (ctx) => (
        <UsersView
          authStatus={ctx.authStatus}
          onAuthChanged={ctx.onAuthChanged}
        />
      ),
    },
    {
      id: "license",
      moduleId: "core",
      section: "sistema",
      order: 55,
      label: "Licença & Plano",
      title: "Licença Comercial e Módulos Contratados",
      subtitle: "Ativação vinculada à máquina, assinatura Ed25519 e módulos liberados",
      permissionKey: "core.license.manage",
      sensitiveAdmin: true,
      icon: <KeyRound size={16} />,
      render: (ctx) => (
        <LicenseView
          licenseStatus={ctx.licenseStatus}
          onLicenseUpdated={ctx.onLicenseUpdated}
        />
      ),
    },
    {
      id: "help",
      moduleId: "core",
      section: "sistema",
      order: 60,
      label: "Como Funciona",
      title: "Central de Ajuda — Como Funciona",
      subtitle: "Significado, fórmulas e exemplos práticos de cada indicador",
      permissionKey: "core.help.view",
      icon: <HelpCircle size={16} />,
      render: () => <HelpView />,
    },
  ],
};
