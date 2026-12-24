use crate::db::get_stored_license_key;
use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine as _};
use chrono::{NaiveDate, Utc};
use ring::{digest, signature};
use rusqlite::Connection;
use serde::{Deserialize, Serialize};

/// Chave pública Ed25519 (Base64 URL-safe sem padding) usada para validar
/// assinaturas de licenças emitidas exclusivamente pela sua empresa.
/// A chave privada correspondente fica apenas em `.secrets/license_private.key`
/// (nunca distribuída no instalador do cliente).
pub const LICENSE_PUBLIC_KEY_B64: &str = "vL7JcOrlV-ENJarjUynqLysbIhA29hRSnwlKpcQJraY";

const LICENSE_PREFIX: &str = "PMLIC1";

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LicensePayload {
    pub license_id: String,
    pub customer_name: String,
    pub customer_document: String,
    pub plan_name: String,
    /// Código da máquina autorizada (`PM-XXXX-XXXX-XXXX-XXXX`) ou `"*"` para licença corporativa multi-máquina.
    pub machine_id: String,
    /// Lista de módulos liberados (ex: `["core", "pricing", "tax", "reform", "finance", "inventory", "enterprise"]`).
    pub modules: Vec<String>,
    /// Data de emissão no formato YYYY-MM-DD.
    pub issued_at: String,
    /// Data de validade no formato YYYY-MM-DD, ou `None` para licença perpétua.
    pub expires_at: Option<String>,
    /// Limite de usuários/funcionários cadastráveis (Etapa 3), ou `None` para ilimitado.
    pub max_users: Option<u32>,
    /// Quando true, libera a barra de Apresentação Comercial (alternar planos ao vivo em reuniões de venda).
    #[serde(default)]
    pub is_sales_demo: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub enum LicenseState {
    Valid,
    NotActivated,
    Expired,
    InvalidMachine,
    InvalidSignature,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LicenseStatus {
    pub state: LicenseState,
    pub message: String,
    pub machine_id: String,
    pub enabled_modules: Vec<String>,
    pub payload: Option<LicensePayload>,
}

/// Gera o identificador único e determinístico desta máquina (Machine Fingerprint).
/// No Windows lê `HKLM\SOFTWARE\Microsoft\Cryptography\MachineGuid`, que sobrevive
/// a renomeação do PC e reinicializações.
pub fn get_machine_id() -> String {
    let mut raw = String::from("PRICEMASTER-HWID-V1|");

    #[cfg(target_os = "windows")]
    {
        use winreg::enums::HKEY_LOCAL_MACHINE;
        use winreg::RegKey;
        let hklm = RegKey::predef(HKEY_LOCAL_MACHINE);
        if let Ok(crypto) = hklm.open_subkey("SOFTWARE\\Microsoft\\Cryptography") {
            if let Ok(guid) = crypto.get_value::<String, _>("MachineGuid") {
                raw.push_str(guid.trim());
            }
        }
    }

    if raw == "PRICEMASTER-HWID-V1|" {
        let host = std::env::var("COMPUTERNAME")
            .or_else(|_| std::env::var("HOSTNAME"))
            .unwrap_or_else(|_| "UNKNOWN-HOST".to_string());
        raw.push_str(host.trim());
    }

    let hash = digest::digest(&digest::SHA256, raw.as_bytes());
    let bytes = hash.as_ref();
    let hex: String = bytes[..8].iter().map(|b| format!("{:02X}", b)).collect();
    format!(
        "PM-{}-{}-{}-{}",
        &hex[0..4],
        &hex[4..8],
        &hex[8..12],
        &hex[12..16]
    )
}

fn core_only_modules() -> Vec<String> {
    vec!["core".to_string()]
}

pub fn verify_license_token(token: &str, current_machine_id: &str) -> LicenseStatus {
    let trimmed = token.trim();
    let parts: Vec<&str> = trimmed.split('.').collect();
    if parts.len() != 3 || parts[0] != LICENSE_PREFIX {
        return LicenseStatus {
            state: LicenseState::InvalidSignature,
            message: "Formato de chave inválido. A chave deve iniciar com PMLIC1.".to_string(),
            machine_id: current_machine_id.to_string(),
            enabled_modules: core_only_modules(),
            payload: None,
        };
    }

    let payload_b64 = parts[1];
    let sig_b64 = parts[2];

    let pub_key_bytes = match URL_SAFE_NO_PAD.decode(LICENSE_PUBLIC_KEY_B64) {
        Ok(b) if b.len() == 32 => b,
        _ => {
            return LicenseStatus {
                state: LicenseState::InvalidSignature,
                message: "Chave pública de validação não configurada corretamente no binário."
                    .to_string(),
                machine_id: current_machine_id.to_string(),
                enabled_modules: core_only_modules(),
                payload: None,
            };
        }
    };

    let sig_bytes = match URL_SAFE_NO_PAD.decode(sig_b64) {
        Ok(b) => b,
        Err(_) => {
            return LicenseStatus {
                state: LicenseState::InvalidSignature,
                message: "Assinatura criptográfica malformada.".to_string(),
                machine_id: current_machine_id.to_string(),
                enabled_modules: core_only_modules(),
                payload: None,
            };
        }
    };

    let public_key = signature::UnparsedPublicKey::new(&signature::ED25519, &pub_key_bytes);
    if public_key.verify(payload_b64.as_bytes(), &sig_bytes).is_err() {
        return LicenseStatus {
            state: LicenseState::InvalidSignature,
            message:
                "Assinatura digital inválida. Esta licença foi adulterada ou não foi emitida oficialmente."
                    .to_string(),
            machine_id: current_machine_id.to_string(),
            enabled_modules: core_only_modules(),
            payload: None,
        };
    }

    let payload_bytes = match URL_SAFE_NO_PAD.decode(payload_b64) {
        Ok(b) => b,
        Err(_) => {
            return LicenseStatus {
                state: LicenseState::InvalidSignature,
                message: "Conteúdo da licença corrompido.".to_string(),
                machine_id: current_machine_id.to_string(),
                enabled_modules: core_only_modules(),
                payload: None,
            };
        }
    };

    let payload: LicensePayload = match serde_json::from_slice(&payload_bytes) {
        Ok(p) => p,
        Err(_) => {
            return LicenseStatus {
                state: LicenseState::InvalidSignature,
                message: "Estrutura de dados da licença inválida.".to_string(),
                machine_id: current_machine_id.to_string(),
                enabled_modules: core_only_modules(),
                payload: None,
            };
        }
    };

    // Verifica vínculo com a máquina
    let expected_machine = payload.machine_id.trim();
    if expected_machine != "*" && !expected_machine.eq_ignore_ascii_case(current_machine_id) {
        return LicenseStatus {
            state: LicenseState::InvalidMachine,
            message: format!(
                "Esta licença pertence a outra máquina ({}) e não pode ser usada neste computador ({}).",
                expected_machine, current_machine_id
            ),
            machine_id: current_machine_id.to_string(),
            enabled_modules: core_only_modules(),
            payload: Some(payload),
        };
    }

    // Verifica data de expiração
    if let Some(exp_str) = &payload.expires_at {
        if !exp_str.trim().is_empty() {
            match NaiveDate::parse_from_str(exp_str.trim(), "%Y-%m-%d") {
                Ok(exp_date) => {
                    let today = Utc::now().date_naive();
                    if today > exp_date {
                        return LicenseStatus {
                            state: LicenseState::Expired,
                            message: format!(
                                "Licença expirada em {}. Entre em contato para renovação.",
                                exp_str
                            ),
                            machine_id: current_machine_id.to_string(),
                            enabled_modules: core_only_modules(),
                            payload: Some(payload),
                        };
                    }
                }
                Err(_) => {
                    return LicenseStatus {
                        state: LicenseState::InvalidSignature,
                        message: "Data de validade inválida na licença.".to_string(),
                        machine_id: current_machine_id.to_string(),
                        enabled_modules: core_only_modules(),
                        payload: Some(payload),
                    };
                }
            }
        }
    }

    let mut modules = payload.modules.clone();
    if !modules.iter().any(|m| m == "core") {
        modules.insert(0, "core".to_string());
    }

    LicenseStatus {
        state: LicenseState::Valid,
        message: format!(
            "Licença ativa para {} ({}).",
            payload.customer_name, payload.plan_name
        ),
        machine_id: current_machine_id.to_string(),
        enabled_modules: modules,
        payload: Some(payload),
    }
}

pub fn current_license_status(conn: &Connection) -> LicenseStatus {
    let machine_id = get_machine_id();
    match get_stored_license_key(conn) {
        Ok(Some(token)) if !token.trim().is_empty() => verify_license_token(&token, &machine_id),
        _ => LicenseStatus {
            state: LicenseState::NotActivated,
            message: "Nenhuma licença ativada neste computador. Envie o Código da Máquina abaixo para receber sua chave de ativação.".to_string(),
            machine_id,
            enabled_modules: core_only_modules(),
            payload: None,
        },
    }
}

/// Trava de segurança no backend Rust: impede que um comando Tauri de um módulo
/// comercial seja executado sem licença válida que inclua aquele módulo.
pub fn require_module_enabled(conn: &Connection, module_id: &str) -> Result<(), String> {
    if module_id == "core" {
        return Ok(());
    }
    let status = current_license_status(conn);
    if status.state != LicenseState::Valid {
        return Err(format!(
            "Acesso bloqueado ({}): {}",
            module_id, status.message
        ));
    }
    if !status.enabled_modules.iter().any(|m| m == module_id) {
        return Err(format!(
            "O módulo '{}' não está incluído na sua licença atual ({}).",
            module_id,
            status
                .payload
                .as_ref()
                .map(|p| p.plan_name.as_str())
                .unwrap_or("Sem plano")
        ));
    }
    Ok(())
}
