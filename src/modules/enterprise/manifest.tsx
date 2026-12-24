import { lazy } from "react";
import { FileSpreadsheet } from "lucide-react";
import type { AppModuleManifest } from "../../core/modules/types";

const ReportsView = lazy(() =>
  import("../reports/ReportsView").then((m) => ({ default: m.ReportsView }))
);

export const enterpriseModule: AppModuleManifest = {
  id: "enterprise",
  name: "Relatórios & Enterprise",
  description: "Exportações gerenciais (CSV, Excel, PDF personalizado) e recursos White-Label.",
  commercialTier: "addon",
  routes: [
    {
      id: "reports",
      moduleId: "enterprise",
      section: "sistema",
      order: 30,
      label: "Relatórios",
      title: "Relatórios e Exportações",
      subtitle: "CSV, Excel (.xls) e Impressão / PDF com cabeçalho da empresa",
      permissionKey: "enterprise.reports.export",
      icon: <FileSpreadsheet size={16} />,
      render: (ctx) => (
        <ReportsView
          settings={ctx.settings}
          brandTheme={ctx.brandTheme}
          products={ctx.products}
          history={ctx.history}
        />
      ),
    },
  ],
};
