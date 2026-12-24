import { lazy } from "react";
import { Calculator, History, Package } from "lucide-react";
import type { AppModuleManifest } from "../../core/modules/types";

const CalculatorView = lazy(() =>
  import("../calculator/CalculatorView").then((m) => ({ default: m.CalculatorView }))
);
const ProductsView = lazy(() =>
  import("../products/ProductsView").then((m) => ({ default: m.ProductsView }))
);
const HistoryView = lazy(() =>
  import("../history/HistoryView").then((m) => ({ default: m.HistoryView }))
);

export const pricingModule: AppModuleManifest = {
  id: "pricing",
  name: "Precificação & Catálogo",
  description: "Calculadora de preços (margem, markup, reversa, recorrente), produtos e histórico.",
  commercialTier: "essential",
  routes: [
    {
      id: "calculator",
      moduleId: "pricing",
      section: "principal",
      order: 20,
      label: "Calculadora de Preços",
      title: "Calculadora de Formação de Preços",
      subtitle: "Motor decimal exato em Rust — Margem, Markup e Calculadora Reversa",
      permissionKey: "pricing.calculator.use",
      icon: <Calculator size={16} />,
      render: (ctx) => (
        <CalculatorView
          settings={ctx.settings}
          uiMode={ctx.uiMode}
          draft={ctx.draft}
          setDraft={ctx.setDraft}
          products={ctx.products}
          onSavedHistory={ctx.refreshHistory}
        />
      ),
    },
    {
      id: "products",
      moduleId: "pricing",
      section: "sistema",
      order: 10,
      label: "Produtos",
      title: "Cadastro e Gerenciamento de Produtos",
      subtitle: "Base local persistida em SQLite",
      permissionKey: "pricing.products.manage",
      synergyPermissions: ["pricing.calculator.use"],
      icon: <Package size={16} />,
      getBadge: (ctx) => ctx.products.length,
      render: (ctx) => (
        <ProductsView
          products={ctx.products}
          onRefresh={ctx.refreshProducts}
          onSendToCalculator={ctx.onSendToCalculator}
        />
      ),
    },
    {
      id: "history",
      moduleId: "pricing",
      section: "sistema",
      order: 20,
      label: "Histórico",
      title: "Histórico de Cálculos",
      subtitle: "Parâmetros originais preservados para auditoria e reabertura",
      permissionKey: "pricing.history.view",
      synergyPermissions: ["pricing.calculator.use"],
      icon: <History size={16} />,
      getBadge: (ctx) => ctx.history.length,
      render: (ctx) => (
        <HistoryView
          history={ctx.history}
          onRefresh={ctx.refreshHistory}
          onReopenDraft={ctx.onReopenDraft}
        />
      ),
    },
  ],
};
