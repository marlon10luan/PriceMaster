import { lazy } from "react";
import { GitCompare } from "lucide-react";
import type { AppModuleManifest } from "../../core/modules/types";

const ReformComparatorView = lazy(() =>
  import("./ReformComparatorView").then((m) => ({
    default: m.ReformComparatorView,
  }))
);

export const reformModule: AppModuleManifest = {
  id: "reform",
  name: "Reforma Tributária (2026–2033)",
  description: "Simulador de transição CBS, IBS e Imposto Seletivo com comparador anual.",
  commercialTier: "addon",
  routes: [
    {
      id: "reform",
      moduleId: "reform",
      section: "tributacao",
      order: 30,
      label: "Reforma & Comparador",
      title: "Reforma Tributária & Comparador (2026–2033)",
      subtitle: "CBS, IBS, Imposto Seletivo e Comparativo Sistema Atual × Reforma",
      permissionKey: "reform.comparator.use",
      synergyPermissions: ["tax.management.configure"],
      icon: <GitCompare size={16} />,
      render: (ctx) => (
        <ReformComparatorView
          taxProfile={ctx.taxProfile}
          defaultPurchaseValue={ctx.draft.purchaseValue}
          defaultTargetMargin={ctx.draft.targetMarginPercent}
          defaultSellingPrice={ctx.draft.informedSellingPrice}
        />
      ),
    },
  ],
};
