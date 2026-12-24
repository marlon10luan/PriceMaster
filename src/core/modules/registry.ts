import { coreModule } from "../../modules/core/manifest";
import { enterpriseModule } from "../../modules/enterprise/manifest";
import { financeModule } from "../../modules/finance/manifest";
import { inventoryModule } from "../../modules/inventory/manifest";
import { pricingModule } from "../../modules/pricing/manifest";
import { reformModule } from "../../modules/reform/manifest";
import { taxModule } from "../../modules/tax/manifest";
import type {
  AppModuleManifest,
  ModuleId,
  ModuleRouteDefinition,
  NavSectionId,
  RouteId,
} from "./types";

export const NAV_SECTIONS: Array<{ id: NavSectionId; label: string }> = [
  { id: "principal", label: "Principal" },
  { id: "tributacao", label: "Tributação & Reforma" },
  { id: "rentabilidade", label: "Rentabilidade & Análise" },
  { id: "operacao", label: "Operação & Estoque" },
  { id: "sistema", label: "Dados & Sistema" },
];

/**
 * Registro central de módulos do PriceMaster.
 * Para plugar um novo módulo (ex: Estoque & Faturamento), basta criar o
 * manifest.tsx daquele squad e adicioná-lo nesta lista.
 */
export const REGISTERED_MODULES: AppModuleManifest[] = [
  coreModule,
  pricingModule,
  taxModule,
  reformModule,
  financeModule,
  inventoryModule,
  enterpriseModule,
];

export const ALL_MODULE_IDS: ModuleId[] = REGISTERED_MODULES.map((m) => m.id);

export function getModuleById(id: ModuleId): AppModuleManifest | undefined {
  return REGISTERED_MODULES.find((m) => m.id === id);
}

export function getAllRoutes(): ModuleRouteDefinition[] {
  return REGISTERED_MODULES.flatMap((m) => m.routes);
}

export function getRouteById(routeId: RouteId): ModuleRouteDefinition | undefined {
  return getAllRoutes().find((r) => r.id === routeId);
}

/**
 * Filtra as rotas visíveis considerando:
 * 1) Módulos habilitados pela licença comercial (enabledModules)
 * 2) Permissões do usuário logado (allowedPermissions — quando RBAC estiver ativo)
 */
export function getVisibleRoutes(
  enabledModules: Set<ModuleId>,
  allowedPermissions?: Set<string> | null
): ModuleRouteDefinition[] {
  return REGISTERED_MODULES.filter(
    (m) => m.alwaysEnabled || enabledModules.has(m.id)
  ).flatMap((m) =>
    m.routes.filter(
      (r) => !allowedPermissions || allowedPermissions.has(r.permissionKey)
    )
  );
}

export function groupRoutesBySection(routes: ModuleRouteDefinition[]) {
  return NAV_SECTIONS.map((sec) => ({
    ...sec,
    routes: routes
      .filter((r) => r.section === sec.id)
      .sort((a, b) => a.order - b.order),
  })).filter((group) => group.routes.length > 0);
}
