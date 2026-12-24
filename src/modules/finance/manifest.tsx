import { lazy } from "react";
import { Sliders, TrendingUp } from "lucide-react";
import type { AppModuleManifest } from "../../core/modules/types";

const RoiPaybackView = lazy(() =>
  import("../roi/RoiPaybackView").then((m) => ({ default: m.RoiPaybackView }))
);
const BreakevenSimulatorView = lazy(() =>
  import("../breakeven/BreakevenSimulatorView").then((m) => ({
    default: m.BreakevenSimulatorView,
  }))
);

export const financeModule: AppModuleManifest = {
  id: "finance",
  name: "Rentabilidade & Viabilidade",
  description: "ROI (unitário e lote), Payback, Ponto de Equilíbrio e Simulador de Cenários.",
  commercialTier: "addon",
  routes: [
    {
      id: "roi",
      moduleId: "finance",
      section: "rentabilidade",
      order: 10,
      label: "ROI e Payback",
      title: "ROI (Produto & Lote) e Payback",
      subtitle: "Retorno sobre capital investido e prazo de recuperação de caixa",
      permissionKey: "finance.roi.use",
      icon: <TrendingUp size={16} />,
      render: () => <RoiPaybackView />,
    },
    {
      id: "breakeven",
      moduleId: "finance",
      section: "rentabilidade",
      order: 20,
      label: "Equilíbrio & Simulador",
      title: "Ponto de Equilíbrio & Simulador de Cenários",
      subtitle: "Break-even operacional e simulação lado a lado sem alterar a base",
      permissionKey: "finance.breakeven.use",
      icon: <Sliders size={16} />,
      render: () => <BreakevenSimulatorView />,
    },
  ],
};
