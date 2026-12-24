import type { ReactNode } from "react";
import type { CalculatorDraft } from "../../modules/calculator/draft";
import type { LicenseStatus } from "../../modules/licensing/types";
import type { AuthStatus } from "../../modules/users/types";
import type {
  AppSettings,
  BrandTheme,
  CalculationHistoryRecord,
  ProductRecord,
  ResolvedTaxPlan,
  TaxProfileConfig,
} from "../../types/pricing";

/**
 * Identificadores oficiais dos módulos comerciais e de squad do PriceMaster.
 * Cada squad trabalha de forma isolada dentro do seu domínio, e o motor de
 * licenciamento/permissões usa esses IDs para habilitar ou bloquear recursos.
 */
export type ModuleId =
  | "core"
  | "pricing"
  | "tax"
  | "reform"
  | "finance"
  | "inventory"
  | "enterprise";

export type RouteId =
  | "dashboard"
  | "calculator"
  | "fiscal"
  | "tax"
  | "reform"
  | "roi"
  | "breakeven"
  | "products"
  | "inventory"
  | "history"
  | "reports"
  | "backup"
  | "settings"
  | "users"
  | "license"
  | "help";

export type NavSectionId =
  | "principal"
  | "tributacao"
  | "rentabilidade"
  | "operacao"
  | "sistema";

export type CommercialTier = "core" | "essential" | "addon";

export interface AppModuleContext {
  settings: AppSettings;
  setSettings: React.Dispatch<React.SetStateAction<AppSettings>>;
  brandTheme: BrandTheme | null;
  onBrandUpdated: (nextBrand: BrandTheme | null) => void;
  licenseStatus: LicenseStatus | null;
  onLicenseUpdated: (next: LicenseStatus) => void;
  authStatus: AuthStatus | null;
  onAuthChanged: () => Promise<void>;
  taxProfile: TaxProfileConfig;
  setTaxProfile: React.Dispatch<React.SetStateAction<TaxProfileConfig>>;
  uiMode: "simplified" | "advanced";
  products: ProductRecord[];
  history: CalculationHistoryRecord[];
  draft: CalculatorDraft;
  setDraft: React.Dispatch<React.SetStateAction<CalculatorDraft>>;
  navigateTo: (route: RouteId) => void;
  refreshProducts: () => void;
  refreshHistory: () => void;
  reloadAll: () => Promise<void>;
  onSendToCalculator: (prod: ProductRecord) => void;
  onReopenDraft: (rec: CalculationHistoryRecord) => void;
  onApplyTaxesToCalculator: (
    plan: ResolvedTaxPlan,
    cfg: TaxProfileConfig,
    productName?: string
  ) => void;
}

export interface ModuleRouteDefinition {
  id: RouteId;
  moduleId: ModuleId;
  section: NavSectionId;
  order: number;
  label: string;
  title: string;
  subtitle: string;
  /** Chave de permissão usada futuramente pelo controle de níveis de acesso (RBAC). */
  permissionKey: string;
  /** Chaves de permissão de rotinas sinérgicas/recomendadas para funcionar em conjunto. */
  synergyPermissions?: string[];
  /** Indica rotina administrativa sensível (ex: Backup, Usuários, Licença). */
  sensitiveAdmin?: boolean;
  icon: ReactNode;
  getBadge?: (ctx: AppModuleContext) => number | string | null;
  render: (ctx: AppModuleContext) => ReactNode;
}

export interface AppModuleManifest {
  id: ModuleId;
  name: string;
  description: string;
  commercialTier: CommercialTier;
  /** Módulos marcados como alwaysEnabled não podem ser desativados por licença. */
  alwaysEnabled?: boolean;
  routes: ModuleRouteDefinition[];
}
