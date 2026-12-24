use base64::{engine::general_purpose::STANDARD, Engine as _};
use chrono::Utc;
use ring::pbkdf2;
use ring::rand::{SecureRandom, SystemRandom};
use rusqlite::{params, Connection, Result as SqlResult};
use serde::{Deserialize, Serialize};
use std::num::NonZeroU32;
use std::sync::Mutex;

const PBKDF2_ITERATIONS: u32 = 100_000;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UserPublic {
    pub id: i64,
    pub name: String,
    pub username: String,
    pub role: String,
    pub permissions: Vec<String>,
    pub active: bool,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AuthStatus {
    pub access_control_enabled: bool,
    pub current_user: Option<UserPublic>,
    pub total_users: usize,
    pub max_users: Option<u32>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct UpsertUserInput {
    pub id: Option<i64>,
    pub name: String,
    pub username: String,
    pub password: Option<String>,
    pub role: String,
    pub permissions: Vec<String>,
    pub active: bool,
}

pub struct AuthState {
    pub current_user: Mutex<Option<UserPublic>>,
}

impl Default for AuthState {
    fn default() -> Self {
        Self {
            current_user: Mutex::new(None),
        }
    }
}

pub fn hash_password(password: &str) -> Result<String, String> {
    let rng = SystemRandom::new();
    let mut salt = [0u8; 16];
    rng.fill(&mut salt)
        .map_err(|_| "Falha ao gerar salt criptográfico.".to_string())?;
    let mut dk = [0u8; 32];
    pbkdf2::derive(
        pbkdf2::PBKDF2_HMAC_SHA256,
        NonZeroU32::new(PBKDF2_ITERATIONS).unwrap(),
        &salt,
        password.as_bytes(),
        &mut dk,
    );
    Ok(format!(
        "pbkdf2${}${}${}",
        PBKDF2_ITERATIONS,
        STANDARD.encode(salt),
        STANDARD.encode(dk)
    ))
}

pub fn verify_password(password: &str, stored_hash: &str) -> bool {
    let parts: Vec<&str> = stored_hash.split('$').collect();
    if parts.len() != 4 || parts[0] != "pbkdf2" {
        return false;
    }
    let iters = match parts[1].parse::<u32>().ok().and_then(NonZeroU32::new) {
        Some(v) => v,
        None => return false,
    };
    let salt = match STANDARD.decode(parts[2]) {
        Ok(b) => b,
        Err(_) => return false,
    };
    let expected = match STANDARD.decode(parts[3]) {
        Ok(b) => b,
        Err(_) => return false,
    };
    pbkdf2::verify(
        pbkdf2::PBKDF2_HMAC_SHA256,
        iters,
        &salt,
        password.as_bytes(),
        &expected,
    )
    .is_ok()
}

pub fn count_users(conn: &Connection) -> SqlResult<usize> {
    let c: i64 = conn.query_row("SELECT COUNT(*) FROM app_users", [], |r| r.get(0))?;
    Ok(c.max(0) as usize)
}

pub fn list_users(conn: &Connection) -> SqlResult<Vec<UserPublic>> {
    let mut stmt = conn.prepare(
        "SELECT id, name, username, role, permissions_json, active, created_at
         FROM app_users
         ORDER BY CASE WHEN role = 'admin' THEN 0 ELSE 1 END, name ASC",
    )?;
    let rows = stmt.query_map([], |row| {
        let perms_json: String = row.get(4)?;
        let permissions: Vec<String> = serde_json::from_str(&perms_json).unwrap_or_default();
        let active_int: i64 = row.get(5)?;
        Ok(UserPublic {
            id: row.get(0)?,
            name: row.get(1)?,
            username: row.get(2)?,
            role: row.get(3)?,
            permissions,
            active: active_int != 0,
            created_at: row.get(6)?,
        })
    })?;
    let mut out = Vec::new();
    for r in rows {
        out.push(r?);
    }
    Ok(out)
}

pub fn authenticate_user(
    conn: &Connection,
    username: &str,
    password: &str,
) -> Result<UserPublic, String> {
    let uname = username.trim().to_lowercase();
    let mut stmt = conn
        .prepare(
            "SELECT id, name, username, password_hash, role, permissions_json, active, created_at
             FROM app_users WHERE LOWER(username) = ?1",
        )
        .map_err(|e| e.to_string())?;
    let mut rows = stmt.query(params![uname]).map_err(|e| e.to_string())?;
    let row = match rows.next().map_err(|e| e.to_string())? {
        Some(r) => r,
        None => return Err("Usuário ou senha inválidos.".to_string()),
    };

    let active_int: i64 = row.get(6).map_err(|e| e.to_string())?;
    if active_int == 0 {
        return Err("Este usuário está desativado. Procure o administrador.".to_string());
    }

    let stored_hash: String = row.get(3).map_err(|e| e.to_string())?;
    if !verify_password(password, &stored_hash) {
        return Err("Usuário ou senha inválidos.".to_string());
    }

    let perms_json: String = row.get(5).map_err(|e| e.to_string())?;
    let permissions: Vec<String> = serde_json::from_str(&perms_json).unwrap_or_default();

    Ok(UserPublic {
        id: row.get(0).map_err(|e| e.to_string())?,
        name: row.get(1).map_err(|e| e.to_string())?,
        username: row.get(2).map_err(|e| e.to_string())?,
        role: row.get(4).map_err(|e| e.to_string())?,
        permissions,
        active: true,
        created_at: row.get(7).map_err(|e| e.to_string())?,
    })
}

pub fn upsert_user(
    conn: &Connection,
    input: &UpsertUserInput,
    max_users: Option<u32>,
) -> Result<UserPublic, String> {
    let name = input.name.trim();
    let username = input.username.trim().to_lowercase();
    if name.is_empty() {
        return Err("Informe o nome completo do usuário.".to_string());
    }
    if username.len() < 3 || !username.chars().all(|c| c.is_ascii_alphanumeric() || matches!(c, '.' | '_' | '-')) {
        return Err("O login deve ter pelo menos 3 caracteres (letras, números, '.', '_' ou '-').".to_string());
    }

    let perms = if input.role == "admin" {
        vec!["*".to_string()]
    } else {
        input.permissions.clone()
    };
    let perms_json = serde_json::to_string(&perms).map_err(|e| e.to_string())?;

    if let Some(id) = input.id {
        // Impede desativar ou remover papel admin do último administrador ativo
        if input.role != "admin" || !input.active {
            let other_admins: i64 = conn
                .query_row(
                    "SELECT COUNT(*) FROM app_users WHERE role = 'admin' AND active = 1 AND id != ?1",
                    params![id],
                    |r| r.get(0),
                )
                .map_err(|e| e.to_string())?;
            if other_admins == 0 {
                return Err("É obrigatório manter pelo menos 1 administrador ativo no sistema.".to_string());
            }
        }

        if let Some(pwd) = &input.password {
            if !pwd.trim().is_empty() {
                if pwd.trim().len() < 4 {
                    return Err("A senha deve ter pelo menos 4 caracteres.".to_string());
                }
                let hash = hash_password(pwd.trim())?;
                conn.execute(
                    "UPDATE app_users SET name = ?1, username = ?2, password_hash = ?3, role = ?4, permissions_json = ?5, active = ?6 WHERE id = ?7",
                    params![name, username, hash, input.role, perms_json, if input.active { 1 } else { 0 }, id],
                )
                .map_err(|e| format!("Erro ao atualizar usuário (login já existe?): {}", e))?;
            } else {
                conn.execute(
                    "UPDATE app_users SET name = ?1, username = ?2, role = ?3, permissions_json = ?4, active = ?5 WHERE id = ?6",
                    params![name, username, input.role, perms_json, if input.active { 1 } else { 0 }, id],
                )
                .map_err(|e| format!("Erro ao atualizar usuário (login já existe?): {}", e))?;
            }
        } else {
            conn.execute(
                "UPDATE app_users SET name = ?1, username = ?2, role = ?3, permissions_json = ?4, active = ?5 WHERE id = ?6",
                params![name, username, input.role, perms_json, if input.active { 1 } else { 0 }, id],
            )
            .map_err(|e| format!("Erro ao atualizar usuário (login já existe?): {}", e))?;
        }

        let created_at: String = conn
            .query_row("SELECT created_at FROM app_users WHERE id = ?1", params![id], |r| r.get(0))
            .map_err(|e| e.to_string())?;

        Ok(UserPublic {
            id,
            name: name.to_string(),
            username,
            role: input.role.clone(),
            permissions: perms,
            active: input.active,
            created_at,
        })
    } else {
        // Novo usuário: checa limite da licença
        let current_total = count_users(conn).map_err(|e| e.to_string())?;
        if let Some(limit) = max_users {
            if current_total >= limit as usize {
                return Err(format!(
                    "Limite de usuários da sua licença atingido ({}/{}). Faça upgrade da licença para cadastrar mais funcionários.",
                    current_total, limit
                ));
            }
        }

        let pwd = input.password.as_deref().unwrap_or("").trim();
        if pwd.len() < 4 {
            return Err("Informe uma senha com pelo menos 4 caracteres para o novo usuário.".to_string());
        }
        let hash = hash_password(pwd)?;
        let now = Utc::now().to_rfc3339();
        conn.execute(
            "INSERT INTO app_users (name, username, password_hash, role, permissions_json, active, created_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
            params![name, username, hash, input.role, perms_json, if input.active { 1 } else { 0 }, now],
        )
        .map_err(|e| format!("Não foi possível criar o usuário (verifique se o login já existe): {}", e))?;

        let id = conn.last_insert_rowid();
        Ok(UserPublic {
            id,
            name: name.to_string(),
            username,
            role: input.role.clone(),
            permissions: perms,
            active: input.active,
            created_at: now,
        })
    }
}

pub fn delete_user(conn: &Connection, id: i64) -> Result<(), String> {
    let other_admins: i64 = conn
        .query_row(
            "SELECT COUNT(*) FROM app_users WHERE role = 'admin' AND active = 1 AND id != ?1",
            params![id],
            |r| r.get(0),
        )
        .map_err(|e| e.to_string())?;
    let total = count_users(conn).map_err(|e| e.to_string())?;
    // Só permite excluir o último admin se estiver excluindo o único usuário (para desativar controle de acesso)
    if other_admins == 0 && total > 1 {
        return Err("Não é possível excluir o único administrador enquanto existirem outros usuários cadastrados.".to_string());
    }
    conn.execute("DELETE FROM app_users WHERE id = ?1", params![id])
        .map_err(|e| e.to_string())?;
    Ok(())
}
