import React, { useState } from "react";
import { AlertTriangle, Lock, LogIn } from "lucide-react";
import logoImg from "../../assets/pricemaster-logo.png";
import type { BrandTheme } from "../../types/pricing";
import { loginUser } from "./api";
import type { UserPublic } from "./types";

interface Props {
  companyName: string;
  brandTheme: BrandTheme | null;
  onLoggedIn: (user: UserPublic) => void;
}

export const LoginOverlay: React.FC<Props> = ({
  companyName,
  brandTheme,
  onLoggedIn,
}) => {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password) {
      setError("Informe seu usuário e senha.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const user = await loginUser(username.trim(), password);
      onLoggedIn(user);
    } catch (err) {
      setError(String(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 900,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "var(--bg-app, #0f172a)",
        padding: 20,
      }}
    >
      <div
        className="card"
        style={{
          width: "100%",
          maxWidth: 400,
          padding: 28,
          boxShadow: "0 20px 50px rgba(0,0,0,0.35)",
        }}
      >
        <div style={{ textAlign: "center", marginBottom: 20 }}>
          <img
            src={brandTheme?.logo_data_url || logoImg}
            alt={brandTheme?.brand_name || "PriceMaster"}
            style={{
              width: 56,
              height: 56,
              objectFit: "contain",
              borderRadius: 12,
              marginBottom: 10,
            }}
          />
          <h2 style={{ margin: 0, fontSize: 20 }}>
            {brandTheme?.brand_name || "PriceMaster"}
          </h2>
          <p style={{ margin: "4px 0 0", fontSize: 13, opacity: 0.75 }}>
            {companyName} • Acesso Restrito
          </p>
        </div>

        {error && (
          <div
            className="alert alert-error"
            style={{ marginBottom: 14, display: "flex", alignItems: "center", gap: 8 }}
          >
            <AlertTriangle size={16} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div className="field">
            <label>Usuário (login)</label>
            <input
              autoFocus
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="ex: admin"
            />
          </div>
          <div className="field">
            <label>Senha</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Digite sua senha"
            />
          </div>
          <button
            type="submit"
            className="btn btn-primary"
            disabled={loading}
            style={{ marginTop: 6, justifyContent: "center" }}
          >
            {loading ? <Lock size={15} /> : <LogIn size={15} />}
            {loading ? "Validando..." : "Entrar no Sistema"}
          </button>
        </form>
      </div>
    </div>
  );
};
