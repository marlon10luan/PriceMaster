import { lazy } from "react";
import { Boxes } from "lucide-react";
import type { AppModuleManifest } from "../../core/modules/types";

const InventoryView = lazy(() =>
  import("./InventoryView").then((m) => ({ default: m.InventoryView }))
);

export const inventoryModule: AppModuleManifest = {
  id: "inventory",
  name: "Estoque & Faturamento",
  description: "Controle de entradas, saídas por venda e faturamento mensal/anual.",
  commercialTier: "addon",
  routes: [
    {
      id: "inventory",
      moduleId: "inventory",
      section: "operacao",
      order: 10,
      label: "Estoque & Faturamento",
      title: "Controle de Estoque e Faturamento Mensal/Anual",
      subtitle: "Entradas, saídas por venda, CMV, lucro bruto e evolução mensal",
      permissionKey: "inventory.stock.manage",
      synergyPermissions: ["pricing.products.manage"],
      icon: <Boxes size={16} />,
      render: (ctx) => (
        <InventoryView
          products={ctx.products}
          onRefreshProducts={ctx.refreshProducts}
          onGoToProducts={() => ctx.navigateTo("products")}
        />
      ),
    },
  ],
};
