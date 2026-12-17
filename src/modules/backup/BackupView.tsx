import React, { useState } from "react";
import { AlertTriangle, CheckCircle2, DatabaseBackup, Download, Upload } from "lucide-react";
import { exportBackupJson, restoreBackupJson } from "../../services/tauriApi";

interface Props {
  onRestored: () => void;
}

export const BackupView: React.FC<Props> = ({ onRestored }) => {
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleExport = async () => {
    try {
      setErrorMsg(null);
      const json = await exportBackupJson();
      const blob = new Blob([json], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `pricemaster-backup-${new Date().toISOString().slice(0, 10)}.pmbak`;
      a.click();
      URL.revokeObjectURL(url);
      setStatusMsg("Backup completo exportado com sucesso!");
    } catch (e) {
      setErrorMsg(String(e));
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setErrorMsg(null);
      const text = await file.text();
      const msg = await restoreBackupJson(text);
      setStatusMsg(msg);
      onRestored();
    } catch (err) {
      setErrorMsg(String(err));
    } finally {
      e.target.value = "";
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      {statusMsg && (
        <div className="alert alert-success">
          <CheckCircle2 size={16} />
          <span>{statusMsg}</span>
        </div>
      )}
      {errorMsg && (
        <div className="alert alert-error">
          <AlertTriangle size={16} />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="grid-2">
        <div className="card">
          <div className="card-title">
            <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <Download size={17} /> Exportar Backup Completo
            </span>
          </div>
          <p style={{ fontSize: 13, color: "var(--text-secondary)" }}>
            Gera um arquivo portátil (<code>.pmbak</code>) contendo todas as configurações da
            empresa, perfil tributário, produtos, histórico de cálculos e regras fiscais locais.
            Ideal para levar seus dados do PC de casa para o PC da empresa!
          </p>
          <button className="btn btn-primary" onClick={handleExport}>
            <DatabaseBackup size={15} /> Baixar Arquivo de Backup
          </button>
        </div>

        <div className="card">
          <div className="card-title">
            <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <Upload size={17} /> Restaurar Backup
            </span>
          </div>
          <p style={{ fontSize: 13, color: "var(--text-secondary)" }}>
            Selecione um arquivo <code>.pmbak</code> exportado anteriormente. A restauração é
            executada em transação atômica no SQLite (protegida contra falha parcial).
          </p>
          <label className="btn btn-secondary" style={{ cursor: "pointer" }}>
            <Upload size={15} /> Selecionar Arquivo (.pmbak)
            <input
              type="file"
              accept=".pmbak,.json"
              style={{ display: "none" }}
              onChange={handleFileChange}
            />
          </label>
        </div>
      </div>
    </div>
  );
};
