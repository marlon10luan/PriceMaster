import { useEffect, useState } from "react";
import logoImg from "./assets/pricemaster-logo.png";
import { SplashScreen } from "./components/SplashScreen";
import {
  Calculator,
  DatabaseBackup,
  FileSpreadsheet,
  GitCompare,
  HelpCircle,
  History,
  Landmark,
  LayoutDashboard,
  Moon,
  Package,
  Settings,
  ShieldCheck,
  Sliders,
  Sun,
  TrendingUp,
} from "lucide-react";
import {
  CalculatorDraft,
  CalculatorView,
  createDefaultDraft,
} from "./modules/calculator/CalculatorView";
import { BackupView } from "./modules/backup/BackupView";
import { BreakevenSimulatorView } from "./modules/breakeven/BreakevenSimulatorView";
import { DashboardView } from "./modules/dashboard/DashboardView";
import { FiscalIdentificationView } from "./modules/fiscal/FiscalIdentificationView";
import { HelpView } from "./modules/help/HelpView";
import { HistoryView } from "./modules/history/HistoryView";
import { ProductsView } from "./modules/products/ProductsView";
import { ReformComparatorView } from "./modules/reform/ReformComparatorView";
import { ReportsView } from "./modules/reports/ReportsView";
import { RoiPaybackView } from "./modules/roi/RoiPaybackView";
import { SettingsView } from "./modules/settings/SettingsView";
import { TaxManagementView } from "./modules/tax/TaxManagementView";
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

type ActiveTab =
  | "dashboard"
  | "calculator"
  | "fiscal"
  | "tax"
  | "reform"
  | "roi"
  | "breakeven"
  | "products"
  | "history"
  | "reports"
  | "backup"
  | "settings"
  | "help";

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
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [taxProfile, setTaxProfile] = useState<TaxProfileConfig>(DEFAULT_TAX_PROFILE);
  const [activeTab, setActiveTab] = useState<ActiveTab>("dashboard");
  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [history, setHistory] = useState<CalculationHistoryRecord[]>([]);
  const [draft, setDraft] = useState<CalculatorDraft>(() =>
    createDefaultDraft(DEFAULT_SETTINGS)
  );

  const loadAll = async () => {
    try {
      const [s, tp, prods, hist, brandJson] = await Promise.all([
        getSettings(),
        getTaxProfile(),
        listProducts(),
        listHistory(),
        getBrandTheme(),
      ]);
      setSettings(s);
      setTaxProfile(tp);
      setProducts(prods);
      setHistory(hist);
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
    setActiveTab("calculator");
  };

  const handleReopenDraft = (rec: CalculationHistoryRecord) => {
    try {
      const parsed = JSON.parse(rec.input_json) as CalculatorDraft;
      setDraft(parsed);
      setActiveTab("calculator");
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
    setActiveTab("calculator");
  };

  const tabMeta: Record<ActiveTab, { title: string; subtitle: string }> = {
    dashboard: {
      title: "Dashboard Geral",
      subtitle: "Indicadores consolidados de produtos, margens e rentabilidade",
    },
    calculator: {
      title: "Calculadora de Formação de Preços",
      subtitle: "Motor decimal exato em Rust — Margem, Markup e Calculadora Reversa",
    },
    fiscal: {
      title: "Identificação Tributária Automática",
      subtitle: "Classificação fiscal offline, níveis de confiabilidade e conferência",
    },
    tax: {
      title: "Gestão Tributária (Sistema Brasileiro Atual)",
      subtitle: "Simples Nacional (LC 123), Lucro Presumido e Lucro Real",
    },
    reform: {
      title: "Reforma Tributária & Comparador (2026–2033)",
      subtitle: "CBS, IBS, Imposto Seletivo e Comparativo Sistema Atual × Reforma",
    },
    roi: {
      title: "ROI (Produto & Lote) e Payback",
      subtitle: "Retorno sobre capital investido e prazo de recuperação de caixa",
    },
    breakeven: {
      title: "Ponto de Equilíbrio & Simulador de Cenários",
      subtitle: "Break-even operacional e simulação lado a lado sem alterar a base",
    },
    products: {
      title: "Cadastro e Gerenciamento de Produtos",
      subtitle: "Base local persistida em SQLite",
    },
    history: {
      title: "Histórico de Cálculos",
      subtitle: "Parâmetros originais preservados para auditoria e reabertura",
    },
    reports: {
      title: "Relatórios e Exportações",
      subtitle: "CSV, Excel (.xls) e Impressão / PDF com cabeçalho da empresa",
    },
    backup: {
      title: "Backup e Restauração",
      subtitle: "Exportação e restauração atômica completa do banco SQLite",
    },
    settings: {
      title: "Configurações do Sistema",
      subtitle: "Empresa, preferências de cálculo e banco de dados local",
    },
    help: {
      title: "Central de Ajuda — Como Funciona",
      subtitle: "Significado, fórmulas e exemplos práticos de cada indicador",
    },
  };

  return (
    <>
      {showSplash && (
        <SplashScreen brandTheme={brandTheme} onDone={() => setShowSplash(false)} />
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
              <p className="brand-title" style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                {brandTheme?.brand_name || "PriceMaster"}
              </p>
              <p className="brand-subtitle" style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                {brandTheme?.brand_name ? "Powered by PriceMaster" : "Preços & Rentabilidade"}
              </p>
            </div>
          </div>

        <nav className="sidebar-nav">
          <div className="nav-section-label">Principal</div>
          <button
            className={`nav-item ${activeTab === "dashboard" ? "active" : ""}`}
            onClick={() => setActiveTab("dashboard")}
          >
            <span className="nav-item-left">
              <LayoutDashboard size={16} /> Dashboard
            </span>
          </button>
          <button
            className={`nav-item ${activeTab === "calculator" ? "active" : ""}`}
            onClick={() => setActiveTab("calculator")}
          >
            <span className="nav-item-left">
              <Calculator size={16} /> Calculadora de Preços
            </span>
          </button>

          <div className="nav-section-label">Tributação & Reforma</div>
          <button
            className={`nav-item ${activeTab === "fiscal" ? "active" : ""}`}
            onClick={() => setActiveTab("fiscal")}
          >
            <span className="nav-item-left">
              <ShieldCheck size={16} /> Identificação Tributária
            </span>
          </button>
          <button
            className={`nav-item ${activeTab === "tax" ? "active" : ""}`}
            onClick={() => setActiveTab("tax")}
          >
            <span className="nav-item-left">
              <Landmark size={16} /> Gestão Tributária
            </span>
          </button>
          <button
            className={`nav-item ${activeTab === "reform" ? "active" : ""}`}
            onClick={() => setActiveTab("reform")}
          >
            <span className="nav-item-left">
              <GitCompare size={16} /> Reforma & Comparador
            </span>
          </button>

          <div className="nav-section-label">Rentabilidade & Análise</div>
          <button
            className={`nav-item ${activeTab === "roi" ? "active" : ""}`}
            onClick={() => setActiveTab("roi")}
          >
            <span className="nav-item-left">
              <TrendingUp size={16} /> ROI e Payback
            </span>
          </button>
          <button
            className={`nav-item ${activeTab === "breakeven" ? "active" : ""}`}
            onClick={() => setActiveTab("breakeven")}
          >
            <span className="nav-item-left">
              <Sliders size={16} /> Equilíbrio & Simulador
            </span>
          </button>

          <div className="nav-section-label">Dados & Sistema</div>
          <button
            className={`nav-item ${activeTab === "products" ? "active" : ""}`}
            onClick={() => setActiveTab("products")}
          >
            <span className="nav-item-left">
              <Package size={16} /> Produtos
            </span>
            <span className="nav-badge">{products.length}</span>
          </button>
          <button
            className={`nav-item ${activeTab === "history" ? "active" : ""}`}
            onClick={() => setActiveTab("history")}
          >
            <span className="nav-item-left">
              <History size={16} /> Histórico
            </span>
            <span className="nav-badge">{history.length}</span>
          </button>
          <button
            className={`nav-item ${activeTab === "reports" ? "active" : ""}`}
            onClick={() => setActiveTab("reports")}
          >
            <span className="nav-item-left">
              <FileSpreadsheet size={16} /> Relatórios
            </span>
          </button>
          <button
            className={`nav-item ${activeTab === "backup" ? "active" : ""}`}
            onClick={() => setActiveTab("backup")}
          >
            <span className="nav-item-left">
              <DatabaseBackup size={16} /> Backup e Restauração
            </span>
          </button>
          <button
            className={`nav-item ${activeTab === "settings" ? "active" : ""}`}
            onClick={() => setActiveTab("settings")}
          >
            <span className="nav-item-left">
              <Settings size={16} /> Configurações
            </span>
          </button>
          <button
            className={`nav-item ${activeTab === "help" ? "active" : ""}`}
            onClick={() => setActiveTab("help")}
          >
            <span className="nav-item-left">
              <HelpCircle size={16} /> Como Funciona
            </span>
          </button>
        </nav>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <h2>{tabMeta[activeTab].title}</h2>
            <p>
              {settings.company_name} • {settings.tax_regime} • {tabMeta[activeTab].subtitle}
            </p>
          </div>
          <div className="topbar-actions">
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
          {activeTab === "dashboard" && (
            <DashboardView
              products={products}
              history={history}
              onGoToCalculator={() => setActiveTab("calculator")}
            />
          )}
          {activeTab === "calculator" && (
            <CalculatorView
              settings={settings}
              uiMode={uiMode}
              draft={draft}
              setDraft={setDraft}
              products={products}
              onSavedHistory={() => listHistory().then(setHistory).catch(() => {})}
            />
          )}
          {activeTab === "fiscal" && (
            <FiscalIdentificationView
              settings={settings}
              taxProfile={taxProfile}
              onApplyPlanToCalculator={handleApplyTaxesToCalculator}
            />
          )}
          {activeTab === "tax" && (
            <TaxManagementView
              taxProfile={taxProfile}
              setTaxProfile={setTaxProfile}
              onApplyToCalculator={handleApplyTaxesToCalculator}
            />
          )}
          {activeTab === "reform" && (
            <ReformComparatorView
              taxProfile={taxProfile}
              defaultPurchaseValue={draft.purchaseValue}
              defaultTargetMargin={draft.targetMarginPercent}
              defaultSellingPrice={draft.informedSellingPrice}
            />
          )}
          {activeTab === "roi" && <RoiPaybackView />}
          {activeTab === "breakeven" && <BreakevenSimulatorView />}
          {activeTab === "products" && (
            <ProductsView
              products={products}
              onRefresh={() => listProducts().then(setProducts).catch(() => {})}
              onSendToCalculator={handleSendToCalculator}
            />
          )}
          {activeTab === "history" && (
            <HistoryView
              history={history}
              onRefresh={() => listHistory().then(setHistory).catch(() => {})}
              onReopenDraft={handleReopenDraft}
            />
          )}
          {activeTab === "settings" && (
            <SettingsView
              settings={settings}
              onUpdated={(next) => {
                setSettings(next);
                document.documentElement.setAttribute("data-theme", next.theme);
              }}
              brandTheme={brandTheme}
              onBrandUpdated={(nextBrand) => {
                setBrandTheme(nextBrand);
                applyBrandToCss(nextBrand);
              }}
            />
          )}
          {activeTab === "reports" && (
            <ReportsView
              settings={settings}
              brandTheme={brandTheme}
              products={products}
              history={history}
            />
          )}
          {activeTab === "backup" && <BackupView onRestored={loadAll} />}
          {activeTab === "help" && <HelpView />}
        </main>
      </div>
    </div>
    </>
  );
}

export default App;
