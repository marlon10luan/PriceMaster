import { Suspense, useEffect, useMemo, useState } from "react";
import logoImg from "./assets/pricemaster-logo.png";
import { SplashScreen } from "./components/SplashScreen";
import { KeyRound, LogOut, Moon, Sun, User } from "lucide-react";
import {
  getVisibleRoutes,
  groupRoutesBySection,
} from "./core/modules/registry";
import type {
  AppModuleContext,
  ModuleId,
  RouteId,
} from "./core/modules/types";
import { getLicenseStatus } from "./modules/licensing/api";
import type { LicenseStatus } from "./modules/licensing/types";
import { getAuthStatus, logoutUser } from "./modules/users/api";
import { LoginOverlay } from "./modules/users/LoginOverlay";
import type { AuthStatus } from "./modules/users/types";
import {
  type CalculatorDraft,
  createDefaultDraft,
} from "./modules/calculator/draft";
import {
  getBrandTheme,
  getSettings,
  getTaxProfile,
  listHistory,
  listProducts,
  saveSettings,
} from "./services/tauriApi";
import type {
  AppSettings,
  BrandTheme,
  CalculationHistoryRecord,
  ProductRecord,
  ResolvedTaxPlan,
  TaxProfileConfig,
} from "./types/pricing";

const DEFAULT_SETTINGS: AppSettings = {
  company_name: "Minha Empresa",
  cnpj: "",
  state: "SP",
  city: "",
  tax_regime: "Simples Nacional",
  cnae: "",
  currency: "BRL",
  currency_decimals: 2,
  default_margin: "20",
  default_markup: "2.0",
  theme: "light",
  ui_mode: "simplified",
};

const DEFAULT_TAX_PROFILE: TaxProfileConfig = {
  regime: "SimplesNacional",
  simples_anexo: "AnexoI",
  rbt12: "180000",
  simples_manual_effective_rate_pct: null,
  simples_icms_st_segregation: false,
  simples_monophasic_pis_cofins: false,
  presumido_activity: "CommerceOrIndustry",
  presumido_include_irpj_additional_10pct: false,
  real_credit_pis_cofins_on_purchase: true,
  real_include_irpj_additional_10pct: false,
  icms_rate_pct: null,
  icms_reduction_pct: null,
  icms_purchase_credit_rate_pct: null,
  icms_st_rate_pct: null,
  difal_rate_pct: null,
  fcp_rate_pct: null,
  ipi_rate_pct: null,
  iss_rate_pct: null,
  monophasic_pis_cofins_zero: false,
};

function isHexColor(v: string): boolean {
  return /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(v.trim());
}

function applyBrandToCss(brand: BrandTheme | null) {
  const root = document.documentElement.style;
  if (!brand) {
    root.removeProperty("--brand-primary");
    root.removeProperty("--brand-accent");
    root.removeProperty("--brand-accent-hover");
    root.removeProperty("--bg-sidebar");
    root.removeProperty("--bg-sidebar-active");
    root.removeProperty("--brand-font");
    return;
  }
  if (isHexColor(brand.primary_color)) {
    root.setProperty("--brand-primary", brand.primary_color);
    root.setProperty("--brand-accent-hover", brand.primary_color);
  }
  if (isHexColor(brand.accent_color || brand.primary_color)) {
    root.setProperty("--brand-accent", brand.accent_color || brand.primary_color);
  }
  if (isHexColor(brand.sidebar_bg)) {
    root.setProperty("--bg-sidebar", brand.sidebar_bg);
  }
  if (isHexColor(brand.sidebar_active_bg || brand.primary_color)) {
    root.setProperty("--bg-sidebar-active", brand.sidebar_active_bg || brand.primary_color);
  }
  if (brand.font_family && /^[a-zA-Z0-9 ,'"_-]{1,120}$/.test(brand.font_family)) {
    root.setProperty("--brand-font", `${brand.font_family}, "Segoe UI", sans-serif`);
  }
}

export function App() {
  const [showSplash, setShowSplash] = useState(true);
  const [brandTheme, setBrandTheme] = useState<BrandTheme | null>(null);
  const [licenseStatus, setLicenseStatus] = useState<LicenseStatus | null>(null);
  const [demoPlanOverride, setDemoPlanOverride] = useState<string | null>(null);
  const [authStatus, setAuthStatus] = useState<AuthStatus | null>(null);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [taxProfile, setTaxProfile] = useState<TaxProfileConfig>(DEFAULT_TAX_PROFILE);
  const [activeRouteId, setActiveRouteId] = useState<RouteId>("dashboard");
  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [history, setHistory] = useState<CalculationHistoryRecord[]>([]);
  const [draft, setDraft] = useState<CalculatorDraft>(() =>
    createDefaultDraft(DEFAULT_SETTINGS)
  );

  const isSalesDemo = Boolean(
    licenseStatus?.state === "Valid" && licenseStatus.payload?.is_sales_demo
  );

  const DEMO_PLANS: Record<string, { label: string; modules: ModuleId[] }> = {
    none: { label: "Sem Licença", modules: ["core"] },
    essential: { label: "Essencial", modules: ["core", "pricing"] },
    pro: { label: "Pro Tributário", modules: ["core", "pricing", "tax", "reform"] },
    gestao: { label: "Gestão + Estoque", modules: ["core", "pricing", "finance", "inventory"] },
    enterprise: {
      label: "Enterprise Completo",
      modules: ["core", "pricing", "tax", "reform", "finance", "inventory", "enterprise"],
    },
  };

  // Controlado pela licença assinada validada no backend Rust (ou seletor de Apresentação Comercial).
  const enabledModules = useMemo<Set<ModuleId>>(() => {
    if (isSalesDemo && demoPlanOverride && DEMO_PLANS[demoPlanOverride]) {
      return new Set<ModuleId>(DEMO_PLANS[demoPlanOverride].modules);
    }
    const mods = (licenseStatus?.enabled_modules ?? ["core"]) as ModuleId[];
    return new Set<ModuleId>(mods);
  }, [licenseStatus, isSalesDemo, demoPlanOverride]);

  // Controlado pelas permissões do usuário logado (quando RBAC estiver ativo).
  const allowedPermissions = useMemo<Set<string> | null>(() => {
    if (!authStatus?.access_control_enabled) return null;
    const user = authStatus.current_user;
    if (!user) return new Set<string>();
    if (user.role === "admin" || user.permissions.includes("*")) return null;
    return new Set<string>(user.permissions);
  }, [authStatus]);

  const visibleRoutes = useMemo(
    () => getVisibleRoutes(enabledModules, allowedPermissions),
    [enabledModules, allowedPermissions]
  );

  const navSections = useMemo(
    () => groupRoutesBySection(visibleRoutes),
    [visibleRoutes]
  );

  const activeRoute = useMemo(
    () => visibleRoutes.find((r) => r.id === activeRouteId) ?? visibleRoutes[0],
    [visibleRoutes, activeRouteId]
  );

  const refreshAuth = async () => {
    const status = await getAuthStatus().catch(() => null);
    if (status) setAuthStatus(status);
  };

  const loadAll = async () => {
    try {
      const [s, tp, prods, hist, brandJson, lic, auth] = await Promise.all([
        getSettings(),
        getTaxProfile(),
        listProducts(),
        listHistory(),
        getBrandTheme(),
        getLicenseStatus(),
        getAuthStatus(),
      ]);
      setSettings(s);
      setTaxProfile(tp);
      setProducts(prods);
      setHistory(hist);
      setLicenseStatus(lic);
      setAuthStatus(auth);
      if (brandJson) {
        const parsed = JSON.parse(brandJson) as BrandTheme;
        setBrandTheme(parsed);
        applyBrandToCss(parsed);
      } else {
        setBrandTheme(null);
        applyBrandToCss(null);
      }
      document.documentElement.setAttribute("data-theme", s.theme || "light");
    } catch {
      document.documentElement.setAttribute("data-theme", "light");
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const toggleTheme = async () => {
    const nextTheme = settings.theme === "dark" ? "light" : "dark";
    const next = { ...settings, theme: nextTheme };
    setSettings(next);
    document.documentElement.setAttribute("data-theme", nextTheme);
    await saveSettings(next).catch(() => {});
  };

  const toggleUiMode = async (mode: "simplified" | "advanced") => {
    const next = { ...settings, ui_mode: mode };
    setSettings(next);
    await saveSettings(next).catch(() => {});
  };

  const uiMode: "simplified" | "advanced" =
    settings.ui_mode === "advanced" ? "advanced" : "simplified";

  const handleSendToCalculator = (prod: ProductRecord) => {
    setDraft((d) => ({
      ...d,
      productId: prod.id ?? null,
      productName: prod.name,
      sku: prod.sku,
      purchaseValue: prod.purchase_cost || d.purchaseValue,
      additionalCosts: prod.other_costs || "",
      targetMarginPercent: prod.desired_margin || d.targetMarginPercent,
      informedSellingPrice: prod.current_price || d.informedSellingPrice,
    }));
    setActiveRouteId("calculator");
  };

  const handleReopenDraft = (rec: CalculationHistoryRecord) => {
    try {
      const parsed = JSON.parse(rec.input_json) as CalculatorDraft;
      setDraft(parsed);
      setActiveRouteId("calculator");
    } catch {
      // Se não for um draft JSON compatível, mantém o atual
    }
  };

  const handleApplyTaxesToCalculator = (
    plan: ResolvedTaxPlan,
    cfg: TaxProfileConfig,
    productName?: string
  ) => {
    setDraft((d) => ({
      ...d,
      productName: productName && productName.trim() ? productName : d.productName,
      taxes: plan.tax_components,
      explicitCredits:
        Number(plan.purchase_recoverable_credit_amount) > 0
          ? plan.purchase_recoverable_credit_amount
          : d.explicitCredits,
    }));
    const regimeLabel =
      cfg.regime === "SimplesNacional"
        ? "Simples Nacional"
        : cfg.regime === "LucroPresumido"
          ? "Lucro Presumido"
          : "Lucro Real";
    setSettings((s) => ({ ...s, tax_regime: regimeLabel }));
    setActiveRouteId("calculator");
  };

  const moduleContext: AppModuleContext = {
    settings,
    setSettings,
    brandTheme,
    onBrandUpdated: (nextBrand) => {
      setBrandTheme(nextBrand);
      applyBrandToCss(nextBrand);
    },
    licenseStatus,
    onLicenseUpdated: (nextLic) => {
      setLicenseStatus(nextLic);
      refreshAuth();
    },
    authStatus,
    onAuthChanged: refreshAuth,
    taxProfile,
    setTaxProfile,
    uiMode,
    products,
    history,
    draft,
    setDraft,
    navigateTo: (route) => setActiveRouteId(route),
    refreshProducts: () => listProducts().then(setProducts).catch(() => {}),
    refreshHistory: () => listHistory().then(setHistory).catch(() => {}),
    reloadAll: loadAll,
    onSendToCalculator: handleSendToCalculator,
    onReopenDraft: handleReopenDraft,
    onApplyTaxesToCalculator: handleApplyTaxesToCalculator,
  };

  const mustLogin = Boolean(
    authStatus?.access_control_enabled && !authStatus.current_user
  );

  const handleLogout = async () => {
    await logoutUser().catch(() => {});
    await refreshAuth();
  };

  return (
    <>
      {showSplash && (
        <SplashScreen brandTheme={brandTheme} onDone={() => setShowSplash(false)} />
      )}
      {!showSplash && mustLogin && (
        <LoginOverlay
          companyName={settings.company_name}
          brandTheme={brandTheme}
          onLoggedIn={() => {
            refreshAuth();
          }}
        />
      )}
      <div className="app-shell">
        <aside className="sidebar">
          <div className="sidebar-brand">
            <img
              src={brandTheme?.logo_data_url || logoImg}
              alt={brandTheme?.brand_name || "PriceMaster"}
              className="brand-logo-img"
              style={{ objectFit: "contain", background: "rgba(255,255,255,0.06)" }}
            />
            <div style={{ minWidth: 0 }}>
              <p
                className="brand-title"
                style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}
              >
                {brandTheme?.brand_name || "PriceMaster"}
              </p>
              <p
                className="brand-subtitle"
                style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}
              >
                {brandTheme?.brand_name ? "Powered by PriceMaster" : "Inteligência de Margem"}
              </p>
            </div>
          </div>

          <nav className="sidebar-nav">
            {navSections.map((section) => (
              <div key={section.id}>
                <div className="nav-section-label">{section.label}</div>
                {section.routes.map((route) => {
                  const badge = route.getBadge ? route.getBadge(moduleContext) : null;
                  return (
                    <button
                      key={route.id}
                      className={`nav-item ${activeRoute?.id === route.id ? "active" : ""}`}
                      onClick={() => setActiveRouteId(route.id)}
                    >
                      <span className="nav-item-left">
                        {route.icon} {route.label}
                      </span>
                      {badge !== null && <span className="nav-badge">{badge}</span>}
                    </button>
                  );
                })}
              </div>
            ))}
          </nav>
        </aside>

        <div className="main-area">
          <header className="topbar">
            <div className="topbar-left">
              <h2>{activeRoute?.title}</h2>
              <p>
                {settings.company_name} • {settings.tax_regime} • {activeRoute?.subtitle}
              </p>
            </div>
            <div className="topbar-actions">
              {authStatus?.current_user && (
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    padding: "4px 10px",
                    borderRadius: 8,
                    border: "1px solid var(--border-color, rgba(148,163,184,0.3))",
                    fontSize: 12,
                  }}
                >
                  <User size={14} />
                  <strong>{authStatus.current_user.name}</strong>
                  <button
                    className="btn btn-secondary"
                    onClick={handleLogout}
                    title="Trocar de usuário / Sair"
                    style={{ padding: "3px 8px", fontSize: 11 }}
                  >
                    <LogOut size={13} /> Sair
                  </button>
                </div>
              )}
              <div className="segmented">
                <button
                  className={uiMode === "simplified" ? "active" : ""}
                  onClick={() => toggleUiMode("simplified")}
                >
                  Simplificado
                </button>
                <button
                  className={uiMode === "advanced" ? "active" : ""}
                  onClick={() => toggleUiMode("advanced")}
                >
                  Avançado
                </button>
              </div>
              <button
                className="btn btn-secondary"
                onClick={toggleTheme}
                title="Alternar tema claro/escuro"
              >
                {settings.theme === "dark" ? <Sun size={15} /> : <Moon size={15} />}
                {settings.theme === "dark" ? "Claro" : "Escuro"}
              </button>
            </div>
          </header>

          <main className="content-scroll">
            {isSalesDemo && (
              <div
                style={{
                  marginBottom: 14,
                  padding: "8px 12px",
                  borderRadius: 8,
                  border: "1px solid rgba(59,130,246,0.4)",
                  background: "rgba(59,130,246,0.1)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  flexWrap: "wrap",
                  gap: 8,
                  fontSize: 12,
                }}
              >
                <div>
                  <strong>Modo Apresentação Comercial:</strong> simule planos ao vivo para seu cliente:
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  {Object.entries(DEMO_PLANS).map(([key, plan]) => {
                    const active = (demoPlanOverride ?? "enterprise") === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        className={`btn ${active ? "btn-primary" : "btn-secondary"}`}
                        onClick={() => setDemoPlanOverride(key)}
                        style={{ padding: "4px 9px", fontSize: 11 }}
                      >
                        {plan.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
            {licenseStatus && licenseStatus.state !== "Valid" && activeRoute?.id !== "license" && (
              <div
                className="alert"
                style={{
                  marginBottom: 16,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 12,
                  background: "rgba(217,119,6,0.12)",
                  border: "1px solid rgba(217,119,6,0.35)",
                  padding: "10px 14px",
                  borderRadius: 8,
                }}
              >
                <div style={{ fontSize: 13 }}>
                  <strong>Licença não ativada:</strong> apenas os recursos base estão liberados. Ative sua licença para desbloquear os módulos contratados.
                </div>
                <button
                  className="btn btn-primary"
                  onClick={() => setActiveRouteId("license")}
                  style={{ whiteSpace: "nowrap" }}
                >
                  <KeyRound size={14} /> Ativar Licença
                </button>
              </div>
            )}
            <Suspense
              fallback={
                <div className="card" style={{ padding: 24, textAlign: "center" }}>
                  Carregando módulo...
                </div>
              }
            >
              {activeRoute?.render(moduleContext)}
            </Suspense>
          </main>
        </div>
      </div>
    </>
  );
}

export default App;
