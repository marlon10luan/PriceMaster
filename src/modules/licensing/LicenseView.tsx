import React, { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Eye,
  KeyRound,
  Lock,
  ShieldCheck,
  Trash2,
  Unlock,
  X,
} from "lucide-react";
import { REGISTERED_MODULES } from "../../core/modules/registry";
import type { AppModuleManifest } from "../../core/modules/types";
import { activateLicense, deactivateLicense } from "./api";
import { MODULE_PREVIEWS } from "./modulePreviews";
import type { LicenseStatus } from "./types";

interface Props {
  licenseStatus: LicenseStatus | null;
  onLicenseUpdated: (next: LicenseStatus) => void;
}

export const LicenseView: React.FC<Props> = ({
  licenseStatus,
  onLicenseUpdated,
}) => {
  const [keyInput, setKeyInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [previewMod, setPreviewMod] = useState<AppModuleManifest | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const isValid = licenseStatus?.state === "Valid";
  const enabledSet = new Set(licenseStatus?.enabled_modules ?? ["core"]);

  const handleCopyMachineId = async () => {
    if (!licenseStatus?.machine_id) return;
    try {
      await navigator.clipboard.writeText(licenseStatus.machine_id);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback silencioso
    }
  };

  const handleActivate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!keyInput.trim()) {
      setFeedback({ type: "error", text: "Cole uma chave de licença válida (PMLIC1...)." });
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      const next = await activateLicense(keyInput.trim());
      onLicenseUpdated(next);
      setKeyInput("");
      setFeedback({
        type: "success",
        text: `Licença ativada com sucesso para ${next.payload?.customer_name ?? "este computador"}!`,
      });
    } catch (err) {
      setFeedback({ type: "error", text: String(err) });
    } finally {
      setBusy(false);
    }
  };

  const handleDeactivate = async () => {
    setBusy(true);
    setFeedback(null);
    try {
      const next = await deactivateLicense();
      onLicenseUpdated(next);
      setFeedback({
        type: "success",
        text: "Licença removida deste computador. Os módulos comerciais foram bloqueados.",
      });
    } catch (err) {
      setFeedback({ type: "error", text: String(err) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      {/* Status atual */}
      <div className="card">
        <div className="card-title" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
          <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
            {isValid ? (
              <ShieldCheck size={18} color="#16a34a" />
            ) : (
              <AlertTriangle size={18} color="#d97706" />
            )}
            Status da Licença Comercial
          </span>
          <span
            style={{
              padding: "4px 10px",
              borderRadius: 999,
              fontSize: 12,
              fontWeight: 600,
              background: isValid ? "rgba(22,163,74,0.14)" : "rgba(217,119,6,0.16)",
              color: isValid ? "#15803d" : "#b45309",
            }}
          >
            {isValid ? "ATIVA" : licenseStatus?.state === "Expired" ? "EXPIRADA" : "NÃO ATIVADA"}
          </span>
        </div>

        <p style={{ margin: "0 0 14px", opacity: 0.9 }}>
          {licenseStatus?.message ?? "Verificando licença local..."}
        </p>

        {/* Código da Máquina */}
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
            padding: 12,
            borderRadius: 8,
            border: "1px solid var(--border-color, rgba(148,163,184,0.3))",
            background: "var(--bg-subtle, rgba(148,163,184,0.08))",
          }}
        >
          <div>
            <div style={{ fontSize: 12, opacity: 0.75 }}>
              Código Único desta Máquina (envie ao fornecedor para gerar sua licença)
            </div>
            <div style={{ fontFamily: "monospace", fontSize: 18, fontWeight: 700, letterSpacing: 1 }}>
              {licenseStatus?.machine_id ?? "Carregando..."}
            </div>
          </div>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={handleCopyMachineId}
          >
            <Copy size={15} />
            {copied ? "Copiado!" : "Copiar Código"}
          </button>
        </div>

        {/* Detalhes da licença ativa */}
        {licenseStatus?.payload && (
          <div className="grid-3" style={{ marginTop: 14 }}>
            <div>
              <div style={{ fontSize: 12, opacity: 0.7 }}>Cliente Licenciado</div>
              <div style={{ fontWeight: 600 }}>{licenseStatus.payload.customer_name}</div>
              {licenseStatus.payload.customer_document && (
                <div style={{ fontSize: 12, opacity: 0.75 }}>
                  Doc: {licenseStatus.payload.customer_document}
                </div>
              )}
            </div>
            <div>
              <div style={{ fontSize: 12, opacity: 0.7 }}>Plano / Contrato</div>
              <div style={{ fontWeight: 600 }}>{licenseStatus.payload.plan_name}</div>
              <div style={{ fontSize: 12, opacity: 0.75 }}>
                ID: {licenseStatus.payload.license_id}
              </div>
            </div>
            <div>
              <div style={{ fontSize: 12, opacity: 0.7 }}>Validade & Usuários</div>
              <div style={{ fontWeight: 600 }}>
                {licenseStatus.payload.expires_at
                  ? `Válida até ${licenseStatus.payload.expires_at}`
                  : "Licença Perpétua"}
              </div>
              <div style={{ fontSize: 12, opacity: 0.75 }}>
                Usuários:{" "}
                {licenseStatus.payload.max_users
                  ? `até ${licenseStatus.payload.max_users}`
                  : "Ilimitados"}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Formulário de ativação */}
      <div className="card">
        <div className="card-title">
          <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
            <KeyRound size={17} /> Ativar ou Atualizar Chave de Licença
          </span>
        </div>

        {feedback && (
          <div
            className={`alert ${feedback.type === "error" ? "alert-error" : "alert-success"}`}
            style={{ marginBottom: 12, display: "flex", alignItems: "center", gap: 8 }}
          >
            {feedback.type === "success" ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}
            <span>{feedback.text}</span>
          </div>
        )}

        <form onSubmit={handleActivate} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <div className="field">
            <label>Chave de Licença Oficial (inicia com PMLIC1.)</label>
            <textarea
              rows={3}
              value={keyInput}
              onChange={(e) => setKeyInput(e.target.value)}
              placeholder="Cole aqui a chave fornecida para este computador: PMLIC1.eyJ..."
              style={{ fontFamily: "monospace", fontSize: 12 }}
            />
          </div>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              <KeyRound size={15} />
              {busy ? "Validando assinatura..." : "Ativar Licença"}
            </button>
            {isValid && (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleDeactivate}
                disabled={busy}
              >
                <Trash2 size={15} />
                Remover Licença deste Computador
              </button>
            )}
          </div>
        </form>
      </div>

      {/* Mapa de Módulos Contratados */}
      <div className="card">
        <div className="card-title">
          <span>Módulos do PriceMaster neste Contrato</span>
          <span style={{ fontSize: 12, fontWeight: 400, color: "var(--text-muted)" }}>
            Clique em qualquer módulo para ver preview e exemplos
          </span>
        </div>
        <div className="grid-2">
          {REGISTERED_MODULES.map((mod) => {
            const active = mod.alwaysEnabled || enabledSet.has(mod.id);
            return (
              <div
                key={mod.id}
                role="button"
                tabIndex={0}
                onClick={() => setPreviewMod(mod)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") setPreviewMod(mod);
                }}
                style={{
                  padding: 14,
                  borderRadius: 10,
                  cursor: "pointer",
                  border: active
                    ? "1px solid rgba(22,163,74,0.45)"
                    : "1px solid var(--border-color)",
                  background: active
                    ? "rgba(22,163,74,0.06)"
                    : "var(--bg-surface-alt)",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "flex-start",
                  gap: 10,
                  transition: "border-color 0.15s ease, transform 0.15s ease",
                }}
              >
                <div>
                  <div style={{ fontWeight: 600, display: "flex", alignItems: "center", gap: 6 }}>
                    {active ? (
                      <Unlock size={15} color="#16a34a" />
                    ) : (
                      <Lock size={15} color="#94a3b8" />
                    )}
                    {mod.name}
                  </div>
                  <div style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 4 }}>
                    {mod.description}
                  </div>
                  <div style={{ fontSize: 11, color: "var(--brand-primary)", marginTop: 6, display: "flex", alignItems: "center", gap: 4, fontWeight: 600 }}>
                    <Eye size={12} /> Ver preview do módulo
                  </div>
                </div>
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 600,
                    padding: "3px 8px",
                    borderRadius: 999,
                    whiteSpace: "nowrap",
                    background: active ? "rgba(22,163,74,0.16)" : "rgba(148,163,184,0.2)",
                    color: active ? "#15803d" : "inherit",
                  }}
                >
                  {active ? "Liberado" : "Bloqueado"}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Modal de Preview do Módulo */}
      {previewMod && (() => {
        const info = MODULE_PREVIEWS[previewMod.id];
        const isModActive = previewMod.alwaysEnabled || enabledSet.has(previewMod.id);
        return (
          <div
            onClick={() => setPreviewMod(null)}
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 1000,
              background: "rgba(2,6,23,0.7)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: 20,
            }}
          >
            <div
              className="card"
              onClick={(e) => e.stopPropagation()}
              style={{
                width: "100%",
                maxWidth: 560,
                maxHeight: "90vh",
                overflowY: "auto",
                padding: 24,
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, marginBottom: 12 }}>
                <div>
                  <div style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase", color: "var(--brand-primary)" }}>
                    Preview do Módulo • {previewMod.id}
                  </div>
                  <h3 style={{ margin: "4px 0 0", fontSize: 18 }}>{previewMod.name}</h3>
                </div>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setPreviewMod(null)}
                  style={{ padding: "6px 8px" }}
                >
                  <X size={16} />
                </button>
              </div>

              <p style={{ margin: "0 0 14px", fontSize: 13, color: "var(--text-secondary)" }}>
                {info.headline}
              </p>

              <div style={{ marginBottom: 14 }}>
                <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 6 }}>
                  Principais recursos incluídos:
                </div>
                {info.benefits.map((b) => (
                  <div key={b} style={{ display: "flex", alignItems: "flex-start", gap: 8, fontSize: 13, marginBottom: 5 }}>
                    <CheckCircle2 size={15} color="#16a34a" style={{ marginTop: 2, flexShrink: 0 }} />
                    <span>{b}</span>
                  </div>
                ))}
              </div>

              <div
                style={{
                  padding: 14,
                  borderRadius: 8,
                  border: "1px solid var(--border-color)",
                  background: "var(--bg-surface-alt)",
                  marginBottom: 14,
                }}
              >
                <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 8 }}>
                  {info.sampleTitle}
                </div>
                {info.sampleRows.map((row) => (
                  <div
                    key={row.label}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      gap: 12,
                      fontSize: 13,
                      padding: "5px 0",
                      borderBottom: "1px solid var(--border-color)",
                    }}
                  >
                    <span style={{ color: "var(--text-secondary)" }}>{row.label}</span>
                    <strong style={{ color: row.highlight ? "var(--positive)" : "var(--text-primary)" }}>
                      {row.value}
                    </strong>
                  </div>
                ))}
              </div>

              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: 10,
                }}
              >
                <span style={{ fontSize: 12, color: "var(--text-secondary)" }}>
                  {isModActive ? "Este módulo já está ativo na sua licença." : info.ctaHint}
                </span>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => setPreviewMod(null)}
                >
                  Fechar Preview
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
