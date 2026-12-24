use crate::auth::{
    authenticate_user, count_users, delete_user, list_users, upsert_user, AuthState, AuthStatus,
    UpsertUserInput, UserPublic,
};
use crate::db::DbState;
use crate::licensing::current_license_status;
use tauri::State;

fn ensure_admin_or_bootstrap(
    conn: &rusqlite::Connection,
    auth: &AuthState,
) -> Result<(), String> {
    let total = count_users(conn).map_err(|e| e.to_string())?;
    if total == 0 {
        return Ok(());
    }
    let guard = auth.current_user.lock().map_err(|e| e.to_string())?;
    match guard.as_ref() {
        Some(u) if u.role == "admin" || u.permissions.iter().any(|p| p == "*" || p == "core.users.manage") => Ok(()),
        _ => Err("Apenas administradores podem gerenciar usuários e níveis de acesso.".to_string()),
    }
}

#[tauri::command]
pub fn cmd_get_auth_status(
    db: State<DbState>,
    auth: State<AuthState>,
) -> Result<AuthStatus, String> {
    let conn = db.conn.lock().map_err(|e| e.to_string())?;
    let total_users = count_users(&conn).map_err(|e| e.to_string())?;
    let lic = current_license_status(&conn);
    let max_users = lic.payload.and_then(|p| p.max_users);
    let current_user = auth
        .current_user
        .lock()
        .map_err(|e| e.to_string())?
        .clone();

    Ok(AuthStatus {
        access_control_enabled: total_users > 0,
        current_user,
        total_users,
        max_users,
    })
}

#[tauri::command]
pub fn cmd_login(
    db: State<DbState>,
    auth: State<AuthState>,
    username: String,
    password: String,
) -> Result<UserPublic, String> {
    let conn = db.conn.lock().map_err(|e| e.to_string())?;
    let user = authenticate_user(&conn, &username, &password)?;
    let mut guard = auth.current_user.lock().map_err(|e| e.to_string())?;
    *guard = Some(user.clone());
    Ok(user)
}

#[tauri::command]
pub fn cmd_logout(auth: State<AuthState>) -> Result<(), String> {
    let mut guard = auth.current_user.lock().map_err(|e| e.to_string())?;
    *guard = None;
    Ok(())
}

#[tauri::command]
pub fn cmd_list_users(
    db: State<DbState>,
    auth: State<AuthState>,
) -> Result<Vec<UserPublic>, String> {
    let conn = db.conn.lock().map_err(|e| e.to_string())?;
    ensure_admin_or_bootstrap(&conn, &auth)?;
    list_users(&conn).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn cmd_upsert_user(
    db: State<DbState>,
    auth: State<AuthState>,
    input: UpsertUserInput,
) -> Result<UserPublic, String> {
    let conn = db.conn.lock().map_err(|e| e.to_string())?;
    let total_before = count_users(&conn).map_err(|e| e.to_string())?;
    ensure_admin_or_bootstrap(&conn, &auth)?;

    if total_before == 0 && input.role != "admin" {
        return Err("O primeiro usuário cadastrado precisa ter perfil Administrador.".to_string());
    }

    let lic = current_license_status(&conn);
    let max_users = lic.payload.and_then(|p| p.max_users);
    let saved = upsert_user(&conn, &input, max_users)?;

    // Se acabou de criar o primeiro admin (ativando o controle de acesso), já faz login automático nele
    if total_before == 0 {
        let mut guard = auth.current_user.lock().map_err(|e| e.to_string())?;
        *guard = Some(saved.clone());
    } else {
        // Se editou o próprio usuário logado, atualiza a sessão em memória
        let mut guard = auth.current_user.lock().map_err(|e| e.to_string())?;
        if let Some(curr) = guard.as_ref() {
            if curr.id == saved.id {
                *guard = Some(saved.clone());
            }
        }
    }

    Ok(saved)
}

#[tauri::command]
pub fn cmd_delete_user(
    db: State<DbState>,
    auth: State<AuthState>,
    id: i64,
) -> Result<(), String> {
    let conn = db.conn.lock().map_err(|e| e.to_string())?;
    ensure_admin_or_bootstrap(&conn, &auth)?;
    delete_user(&conn, id)?;
    let mut guard = auth.current_user.lock().map_err(|e| e.to_string())?;
    if let Some(curr) = guard.as_ref() {
        if curr.id == id {
            *guard = None;
        }
    }
    Ok(())
}
