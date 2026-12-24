import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Edit3,
  Plus,
  Shield,
  Trash2,
  UserCheck,
  Users,
} from "lucide-react";
import { getAllRoutes, REGISTERED_MODULES } from "../../core/modules/registry";
import { deleteUser, listUsers, upsertUser } from "./api";
import { getRoleLabel, ROLE_PRESETS } from "./presets";
import type { AuthStatus, UserPublic, UserRole } from "./types";

interface Props {
  authStatus: AuthStatus | null;
  onAuthChanged: () => Promise<void>;
}

export const UsersView: React.FC<Props> = ({ authStatus, onAuthChanged }) => {
  const [users, setUsers] = useState<UserPublic[]>([]);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<UserRole>("admin");
  const [permissions, setPermissions] = useState<string[]>(["*"]);
  const [active, setActive] = useState(true);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);

  const allRoutes = getAllRoutes();
  const routeByPerm = new Map(allRoutes.map((r) => [r.permissionKey, r]));
  const isFirstSetup = !authStatus?.access_control_enabled;

  // Detecta rotinas sinérgicas recomendadas que ainda não foram marcadas
  const missingSynergies = React.useMemo(() => {
    if (role === "admin") return [];
    const selected = new Set(permissions);
    const missing = new Set<string>();
    for (const perm of selected) {
      const route = routeByPerm.get(perm);
      for (const syn of route?.synergyPermissions ?? []) {
        if (!selected.has(syn) && routeByPerm.has(syn)) {
          missing.add(syn);
        }
      }
    }
    return Array.from(missing)
      .map((k) => routeByPerm.get(k)!)
      .filter(Boolean);
  }, [permissions, role, routeByPerm]);

  const applyMissingSynergies = () => {
    setRole("custom");
    setPermissions((prev) => {
      const next = new Set(prev.filter((p) => p !== "*"));
      for (const r of missingSynergies) {
        next.add(r.permissionKey);
      }
      return Array.from(next);
    });
  };

  const loadUsers = async () => {
    try {
      const list = await listUsers();
      setUsers(list);
    } catch (err) {
      setFeedback({ type: "error", text: String(err) });
    }
  };

  useEffect(() => {
    loadUsers();
  }, []);

  const resetForm = (defaultRole: UserRole = isFirstSetup ? "admin" : "sales") => {
    setEditingId(null);
    setName("");
    setUsername("");
    setPassword("");
    setRole(defaultRole);
    const preset = ROLE_PRESETS.find((p) => p.id === defaultRole);
    setPermissions(preset ? [...preset.permissions] : ["core.dashboard.view"]);
    setActive(true);
  };

  const handleRoleChange = (nextRole: UserRole) => {
    setRole(nextRole);
    const preset = ROLE_PRESETS.find((p) => p.id === nextRole);
    if (preset) {
      setPermissions([...preset.permissions]);
    }
  };

  const togglePermission = (permKey: string) => {
    setRole("custom");
    setPermissions((prev) => {
      const cleaned = prev.filter((p) => p !== "*");
      return cleaned.includes(permKey)
        ? cleaned.filter((p) => p !== permKey)
        : [...cleaned, permKey];
    });
  };

  const handleEdit = (u: UserPublic) => {
    setEditingId(u.id);
    setName(u.name);
    setUsername(u.username);
    setPassword("");
    setRole(u.role);
    setPermissions(u.permissions);
    setActive(u.active);
    setFeedback(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      await upsertUser({
        id: editingId,
        name,
        username,
        password: password.trim() ? password.trim() : null,
        role: isFirstSetup ? "admin" : role,
        permissions: (isFirstSetup ? "admin" : role) === "admin" ? ["*"] : permissions,
        active,
      });
      await loadUsers();
      await onAuthChanged();
      resetForm("sales");
      setFeedback({
        type: "success",
        text: editingId
          ? "Usuário atualizado com sucesso."
          : isFirstSetup
            ? "Administrador criado! O controle de níveis de acesso agora está ativo."
            : "Funcionário cadastrado com sucesso.",
      });
    } catch (err) {
      setFeedback({ type: "error", text: String(err) });
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (u: UserPublic) => {
    setBusy(true);
    setFeedback(null);
    try {
      await deleteUser(u.id);
      await loadUsers();
      await onAuthChanged();
      if (editingId === u.id) resetForm();
      setFeedback({ type: "success", text: `Usuário "${u.name}" removido.` });
    } catch (err) {
      setFeedback({ type: "error", text: String(err) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      {/* Resumo de status */}
      <div className="card" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
        <div>
          <div style={{ fontWeight: 600, display: "flex", alignItems: "center", gap: 8 }}>
            <Shield size={18} />
            {isFirstSetup
              ? "Controle de Acesso ainda não ativado"
              : "Controle de Níveis de Acesso Ativo"}
          </div>
          <div style={{ fontSize: 13, opacity: 0.8, marginTop: 4 }}>
            {isFirstSetup
              ? "Cadastre o primeiro Administrador abaixo para ativar login com senha e restringir rotinas por funcionário."
              : `Usuários cadastrados: ${users.length}${authStatus?.max_users ? ` / ${authStatus.max_users} (limite da licença)` : " (ilimitado)"}`}
          </div>
        </div>
        {!isFirstSetup && (
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => resetForm("sales")}
          >
            <Plus size={15} /> Novo Funcionário
          </button>
        )}
      </div>

      {feedback && (
        <div
          className={`alert ${feedback.type === "error" ? "alert-error" : "alert-success"}`}
          style={{ display: "flex", alignItems: "center", gap: 8 }}
        >
          {feedback.type === "success" ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Formulário de cadastro / edição */}
      <div className="card">
        <div className="card-title">
          {editingId
            ? "Editar Funcionário e Permissões"
            : isFirstSetup
              ? "Passo 1: Criar Administrador Principal"
              : "Cadastrar Novo Funcionário"}
        </div>
        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div className="grid-3">
            <div className="field">
              <label>Nome completo</label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex: Maria Oliveira"
              />
            </div>
            <div className="field">
              <label>Usuário (login)</label>
              <input
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Ex: maria.vendas"
              />
            </div>
            <div className="field">
              <label>{editingId ? "Nova senha (opcional)" : "Senha (mín. 4 caracteres)"}</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={editingId ? "Deixe vazio para manter" : "Digite uma senha"}
              />
            </div>
          </div>

          {!isFirstSetup && (
            <div className="grid-2">
              <div className="field">
                <label>Perfil / Nível de Acesso</label>
                <select
                  value={role}
                  onChange={(e) => handleRoleChange(e.target.value as UserRole)}
                >
                  {ROLE_PRESETS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field" style={{ justifyContent: "flex-end" }}>
                <label style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer", marginTop: 22 }}>
                  <input
                    type="checkbox"
                    checked={active}
                    onChange={(e) => setActive(e.target.checked)}
                    style={{ width: "auto" }}
                  />
                  Usuário ativo (pode fazer login)
                </label>
              </div>
            </div>
          )}

          {/* Checkboxes de rotinas agrupados por módulo (quando não for Admin) */}
          {!isFirstSetup && role !== "admin" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div style={{ fontSize: 13, fontWeight: 600 }}>
                Rotinas liberadas para este funcionário (agrupadas por módulo):
              </div>

              {missingSynergies.length > 0 && (
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    flexWrap: "wrap",
                    gap: 10,
                    padding: "10px 12px",
                    borderRadius: 8,
                    background: "rgba(217,119,6,0.12)",
                    border: "1px solid rgba(217,119,6,0.35)",
                    fontSize: 12,
                  }}
                >
                  <div>
                    <strong>Dica de sinergia:</strong> as rotinas marcadas funcionam melhor em conjunto com:{" "}
                    <strong>{missingSynergies.map((r) => r.label).join(", ")}</strong>.
                  </div>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={applyMissingSynergies}
                    style={{ fontSize: 12, padding: "5px 10px" }}
                  >
                    Marcar rotinas sinérgicas
                  </button>
                </div>
              )}

              {REGISTERED_MODULES.map((mod) => (
                <div
                  key={mod.id}
                  style={{
                    padding: 12,
                    borderRadius: 8,
                    border: "1px solid var(--border-color, rgba(148,163,184,0.25))",
                    background: "var(--bg-subtle, rgba(148,163,184,0.04))",
                  }}
                >
                  <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 8, opacity: 0.85 }}>
                    {mod.name}
                  </div>
                  <div className="grid-3">
                    {mod.routes.map((route) => {
                      const checked = permissions.includes(route.permissionKey);
                      const synergyLabels = (route.synergyPermissions ?? [])
                        .map((k) => routeByPerm.get(k)?.label)
                        .filter(Boolean);
                      return (
                        <label
                          key={route.id}
                          style={{
                            display: "flex",
                            flexDirection: "column",
                            gap: 4,
                            padding: "8px 10px",
                            borderRadius: 6,
                            border: checked
                              ? "1px solid var(--brand-accent, #0f766e)"
                              : "1px solid var(--border-color, rgba(148,163,184,0.28))",
                            cursor: "pointer",
                            fontSize: 13,
                          }}
                        >
                          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
                            <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => togglePermission(route.permissionKey)}
                                style={{ width: "auto" }}
                              />
                              <span>{route.label}</span>
                            </span>
                            {route.sensitiveAdmin && (
                              <span
                                style={{
                                  fontSize: 10,
                                  fontWeight: 700,
                                  padding: "1px 6px",
                                  borderRadius: 999,
                                  background: "rgba(239,68,68,0.16)",
                                  color: "#f87171",
                                }}
                              >
                                Admin
                              </span>
                            )}
                          </div>
                          {synergyLabels.length > 0 && (
                            <span style={{ fontSize: 11, opacity: 0.65, paddingLeft: 22 }}>
                              Sinergia: {synergyLabels.join(", ")}
                            </span>
                          )}
                        </label>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}

          <div style={{ display: "flex", gap: 10 }}>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              <UserCheck size={15} />
              {editingId ? "Salvar Alterações" : isFirstSetup ? "Ativar Controle de Acesso" : "Cadastrar Funcionário"}
            </button>
            {editingId && (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => resetForm("sales")}
              >
                Cancelar Edição
              </button>
            )}
          </div>
        </form>
      </div>

      {/* Lista de usuários */}
      {users.length > 0 && (
        <div className="card">
          <div className="card-title">
            <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
              <Users size={17} /> Usuários Cadastrados ({users.length})
            </span>
          </div>
          <div style={{ overflowX: "auto" }}>
            <table className="table">
              <thead>
                <tr>
                  <th>Nome</th>
                  <th>Login</th>
                  <th>Perfil</th>
                  <th>Status</th>
                  <th style={{ textAlign: "right" }}>Ações</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}>
                    <td style={{ fontWeight: 600 }}>{u.name}</td>
                    <td><code>{u.username}</code></td>
                    <td>{getRoleLabel(u.role)}</td>
                    <td>
                      <span
                        style={{
                          fontSize: 11,
                          fontWeight: 600,
                          padding: "2px 8px",
                          borderRadius: 999,
                          background: u.active
                            ? "rgba(22,163,74,0.16)"
                            : "rgba(239,68,68,0.16)",
                          color: u.active ? "#15803d" : "#b91c1c",
                        }}
                      >
                        {u.active ? "Ativo" : "Inativo"}
                      </span>
                    </td>
                    <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={() => handleEdit(u)}
                        style={{ marginRight: 6 }}
                      >
                        <Edit3 size={14} /> Editar
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={() => handleDelete(u)}
                      >
                        <Trash2 size={14} /> Remover
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
