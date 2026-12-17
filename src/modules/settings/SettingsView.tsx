import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  Database,
  DownloadCloud,
  Palette,
  RefreshCw,
  RotateCcw,
  Save,
  Upload,
} from "lucide-react";
import { check } from "@tauri-apps/plugin-updater";
import { relaunch } from "@tauri-apps/plugin-process";
import {
  getDbInfo,
  resetBrandTheme,
  saveBrandTheme,
  saveSettings,
} from "../../services/tauriApi";
import type { AppSettings, BrandTheme } from "../../types/pricing";

interface Props {
  settings: AppSettings;
  onUpdated: (next: AppSettings) => void;
  brandTheme: BrandTheme | null;
  onBrandUpdated: (next: BrandTheme | null) => void;
}

export const SettingsView: React.FC<Props> = ({
  settings,
  onUpdated,
  brandTheme,
  onBrandUpdated,
}) => {
  const [form, setForm] = useState<AppSettings>(settings);
  const [dbPath, setDbPath] = useState<string>("");
  const [savedMsg, setSavedMsg] = useState(false);
  const [brandMsg, setBrandMsg] = useState<string | null>(null);
  const [updateStatus, setUpdateStatus] = useState<string | null>(null);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [downloadingUpdate, setDownloadingUpdate] = useState(false);

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  useEffect(() => {
    getDbInfo()
      .then(setDbPath)
      .catch(() => setDbPath("Local AppData"));
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveSettings(form);
    onUpdated(form);
    setSavedMsg(true);
    setTimeout(() => setSavedMsg(false), 3000);
  };

  const handleCheckUpdate = async () => {
    try {
      setCheckingUpdate(true);
      setUpdateStatus("Verificando atualizações no GitHub Releases...");
      const update = await check();
      if (!update) {
        setUpdateStatus("Você já está na versão mais recente (v0.1.0).");
        return;
      }
      setUpdateStatus(`Nova versão disponível: v${update.version}. Baixando...`);
      setDownloadingUpdate(true);
      await update.downloadAndInstall();
      setUpdateStatus("Atualização instalada! Reiniciando o PriceMaster...");
      await relaunch();
    } catch (err) {
      setUpdateStatus(
        `Não foi possível verificar atualizações (modo offline ou repositório GitHub ainda não configurado): ${String(err)}`
      );
    } finally {
      setCheckingUpdate(false);
      setDownloadingUpdate(false);
    }
  };

  const handleImportBrand = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as BrandTheme;
      if (!parsed.brand_name || !parsed.primary_color) {
        throw new Error("Arquivo .pmbrand inválido.");
      }
      await saveBrandTheme(text);
      onBrandUpdated(parsed);
      setBrandMsg(`Identidade visual "${parsed.brand_name}" aplicada e salva no SQLite!`);
      setTimeout(() => setBrandMsg(null), 4000);
    } catch (err) {
      setBrandMsg(`Erro ao importar marca: ${String(err)}`);
    } finally {
      e.target.value = "";
    }
  };

  const handleResetBrand = async () => {
    await resetBrandTheme();
    onBrandUpdated(null);
    setBrandMsg("Identidade visual restaurada para o padrão PriceMaster.");
    setTimeout(() => setBrandMsg(null), 4000);
  };

  return (
    <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      {savedMsg && (
        <div className="alert alert-success">
          <CheckCircle2 size={16} />
          <span>Configurações salvas localmente no banco SQLite.</span>
        </div>
      )}

      <div className="card">
        <div className="card-title">
          <span>Perfil da Empresa & Preferências Gerais</span>
        </div>
        <div className="grid-3">
          <div className="field">
            <label>Nome da empresa</label>
            <input
              value={form.company_name}
              onChange={(e) => setForm({ ...form, company_name: e.target.value })}
            />
          </div>
          <div className="field">
            <label>CNPJ (opcional)</label>
            <input
              value={form.cnpj}
              onChange={(e) => setForm({ ...form, cnpj: e.target.value })}
              placeholder="00.000.000/0000-00"
            />
          </div>
          <div className="field">
            <label>Regime tributário padrão</label>
            <select
              value={form.tax_regime}
              onChange={(e) => setForm({ ...form, tax_regime: e.target.value })}
            >
              <option value="Simples Nacional">Simples Nacional</option>
              <option value="Lucro Presumido">Lucro Presumido</option>
              <option value="Lucro Real">Lucro Real</option>
            </select>
          </div>
          <div className="field">
            <label>Estado (UF)</label>
            <input
              value={form.state}
              maxLength={2}
              onChange={(e) => setForm({ ...form, state: e.target.value.toUpperCase() })}
            />
          </div>
          <div className="field">
            <label>Município</label>
            <input
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
            />
          </div>
          <div className="field">
            <label>CNAE principal (opcional)</label>
            <input
              value={form.cnae}
              onChange={(e) => setForm({ ...form, cnae: e.target.value })}
            />
          </div>
          <div className="field">
            <label>Margem padrão (%)</label>
            <input
              value={form.default_margin}
              onChange={(e) => setForm({ ...form, default_margin: e.target.value })}
            />
          </div>
          <div className="field">
            <label>Markup multiplicador padrão</label>
            <input
              value={form.default_markup}
              onChange={(e) => setForm({ ...form, default_markup: e.target.value })}
            />
          </div>
          <div className="field">
            <label>Casas decimais (moeda)</label>
            <select
              value={form.currency_decimals}
              onChange={(e) =>
                setForm({ ...form, currency_decimals: Number(e.target.value) })
              }
            >
              <option value={2}>2 casas (R$ 0,00)</option>
              <option value={3}>3 casas (R$ 0,000)</option>
              <option value={4}>4 casas (R$ 0,0000)</option>
            </select>
          </div>
        </div>

        <div style={{ marginTop: 16, display: "flex", justifyContent: "flex-end" }}>
          <button type="submit" className="btn btn-primary">
            <Save size={15} /> Salvar Configurações
          </button>
        </div>
      </div>

      <div className="card">
        <div className="card-title">
          <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Palette size={16} /> Identidade Visual da Empresa (White-Label .pmbrand)
          </span>
        </div>
        <p style={{ margin: "0 0 12px", color: "var(--text-secondary)", fontSize: 13 }}>
          Importe um arquivo <code>.pmbrand</code> para personalizar logotipo, cores, fontes e
          slogan do sistema com a identidade visual da sua empresa ou cliente.
        </p>

        {brandMsg && (
          <div className="alert alert-success" style={{ marginBottom: 12 }}>
            <CheckCircle2 size={16} />
            <span>{brandMsg}</span>
          </div>
        )}

        {brandTheme && (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 14,
              padding: "10px 14px",
              borderRadius: 8,
              background: "var(--bg-surface-alt)",
              border: "1px solid var(--border-color)",
              marginBottom: 12,
            }}
          >
            {brandTheme.logo_data_url && (
              <img
                src={brandTheme.logo_data_url}
                alt={brandTheme.brand_name}
                style={{ width: 38, height: 38, borderRadius: 8, objectFit: "contain" }}
              />
            )}
            <div style={{ flex: 1 }}>
              <strong>{brandTheme.brand_name}</strong>
              <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                {brandTheme.slogan} • Fonte: {brandTheme.font_family}
              </div>
            </div>
            <div style={{ display: "flex", gap: 6 }}>
              <span
                style={{
                  width: 22,
                  height: 22,
                  borderRadius: 6,
                  background: brandTheme.primary_color,
                  border: "1px solid var(--border-strong)",
                }}
                title={`Primária: ${brandTheme.primary_color}`}
              />
              <span
                style={{
                  width: 22,
                  height: 22,
                  borderRadius: 6,
                  background: brandTheme.accent_color,
                  border: "1px solid var(--border-strong)",
                }}
                title={`Destaque: ${brandTheme.accent_color}`}
              />
              <span
                style={{
                  width: 22,
                  height: 22,
                  borderRadius: 6,
                  background: brandTheme.sidebar_bg,
                  border: "1px solid var(--border-strong)",
                }}
                title={`Sidebar: ${brandTheme.sidebar_bg}`}
              />
            </div>
          </div>
        )}

        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <label className="btn btn-primary" style={{ cursor: "pointer" }}>
            <Upload size={15} /> Importar Identidade Visual (.pmbrand)
            <input
              type="file"
              accept=".pmbrand,.json"
              style={{ display: "none" }}
              onChange={handleImportBrand}
            />
          </label>
          {brandTheme && (
            <button type="button" className="btn btn-secondary" onClick={handleResetBrand}>
              <RotateCcw size={15} /> Restaurar Padrão PriceMaster
            </button>
          )}
        </div>
      </div>

      <div className="card">
        <div className="card-title">
          <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Database size={16} /> Banco de Dados Local (SQLite)
          </span>
        </div>
        <p style={{ margin: 0, color: "var(--text-secondary)", fontSize: 13 }}>
          Armazenamento seguro fora da pasta de instalação: <code>{dbPath}</code>
        </p>
      </div>

      <div className="card">
        <div className="card-title">
          <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <DownloadCloud size={16} /> Atualizações Automáticas (GitHub Releases)
          </span>
        </div>
        <p style={{ margin: "0 0 12px", color: "var(--text-secondary)", fontSize: 13 }}>
          Versão instalada: <strong>v0.1.0</strong>. Quando houver conexão com a internet e uma nova
          release assinada no GitHub, o PriceMaster baixa e instala preservando seu banco SQLite.
        </p>
        <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          <button
            type="button"
            className="btn btn-secondary"
            disabled={checkingUpdate || downloadingUpdate}
            onClick={handleCheckUpdate}
          >
            <RefreshCw size={15} />
            {checkingUpdate
              ? "Verificando..."
              : downloadingUpdate
                ? "Baixando e Instalando..."
                : "Verificar Atualizações Agora"}
          </button>
          {updateStatus && (
            <span style={{ fontSize: 12.5, color: "var(--text-secondary)" }}>{updateStatus}</span>
          )}
        </div>
      </div>
    </form>
  );
};
