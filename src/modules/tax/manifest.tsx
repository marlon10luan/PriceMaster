import { lazy } from "react";
import { Landmark, ShieldCheck } from "lucide-react";
import type { AppModuleManifest } from "../../core/modules/types";

const FiscalIdentificationView = lazy(() =>
  import("../fiscal/FiscalIdentificationView").then((m) => ({
    default: m.FiscalIdentificationView,
  }))
);
const TaxManagementView = lazy(() =>
  import("./TaxManagementView").then((m) => ({ default: m.TaxManagementView }))
);

export const taxModule: AppModuleManifest = {
  id: "tax",
  name: "Inteligência Tributária",
  description: "Identificação tributária automática (NCM/CEST) e gestão de regimes brasileiros.",
  commercialTier: "addon",
  routes: [
    {
      id: "fiscal",
      moduleId: "tax",
      section: "tributacao",
      order: 10,
      label: "Identificação Tributária",
      title: "Identificação Tributária Automática",
      subtitle: "Classificação fiscal offline, níveis de confiabilidade e conferência",
      permissionKey: "tax.fiscal.identify",
      synergyPermissions: ["tax.management.configure", "pricing.calculator.use"],
      icon: <ShieldCheck size={16} />,
      render: (ctx) => (
        <FiscalIdentificationView
          settings={ctx.settings}
          taxProfile={ctx.taxProfile}
          onApplyPlanToCalculator={ctx.onApplyTaxesToCalculator}
        />
      ),
    },
    {
      id: "tax",
      moduleId: "tax",
      section: "tributacao",
      order: 20,
      label: "Gestão Tributária",
      title: "Gestão Tributária (Sistema Brasileiro Atual)",
      subtitle: "Simples Nacional (LC 123), Lucro Presumido e Lucro Real",
      permissionKey: "tax.management.configure",
      synergyPermissions: ["pricing.calculator.use"],
      icon: <Landmark size={16} />,
      render: (ctx) => (
        <TaxManagementView
          taxProfile={ctx.taxProfile}
          setTaxProfile={ctx.setTaxProfile}
          onApplyToCalculator={ctx.onApplyTaxesToCalculator}
        />
      ),
    },
  ],
};
