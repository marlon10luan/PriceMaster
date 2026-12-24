use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine as _};
use chrono::Utc;
use pricemaster_lib::licensing::{get_machine_id, LicensePayload};
use ring::rand::SystemRandom;
use ring::signature::{Ed25519KeyPair, KeyPair};
use std::env;
use std::fs;
use std::path::PathBuf;

fn default_key_path() -> PathBuf {
    PathBuf::from(".secrets").join("license_private.key")
}

fn usage() {
    println!("PriceMaster — Gerador Oficial de Licenças (Uso Interno da Empresa)");
    println!();
    println!("Comandos:");
    println!("  init-keys                     Gera um novo par de chaves Ed25519 (.secrets/license_private.key)");
    println!("  machine-id                    Exibe o Código da Máquina atual (PM-XXXX-...)");
    println!("  issue [opções]                Emite uma chave de licença assinada (PMLIC1....)");
    println!();
    println!("Opções do comando 'issue':");
    println!("  --customer \"Nome do Cliente\"  (obrigatório)");
    println!("  --doc \"00.000.000/0001-00\"    (opcional)");
    println!("  --plan \"Enterprise\"           (padrão: Completo)");
    println!("  --machine \"PM-XXXX-...\"       (padrão: máquina atual; use \"*\" para multi-máquina)");
    println!("  --modules \"pricing,tax,...\"   (padrão: pricing,tax,reform,finance,inventory,enterprise)");
    println!("  --expires \"YYYY-MM-DD\"        (opcional; omitir para perpétua)");
    println!("  --max-users 10                (opcional; omitir para ilimitado)");
    println!("  --sales-demo                  (opcional; habilita barra de Apresentacao Comercial)");
    println!("  --id \"LIC-2026-0001\"          (opcional; gerado automaticamente)");
}

fn cmd_init_keys() -> Result<(), String> {
    let rng = SystemRandom::new();
    let pkcs8 = Ed25519KeyPair::generate_pkcs8(&rng)
        .map_err(|_| "Falha ao gerar par de chaves Ed25519.".to_string())?;
    let key_pair = Ed25519KeyPair::from_pkcs8(pkcs8.as_ref())
        .map_err(|_| "Falha ao carregar chave gerada.".to_string())?;

    let key_path = default_key_path();
    if let Some(parent) = key_path.parent() {
        fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }
    let priv_b64 = URL_SAFE_NO_PAD.encode(pkcs8.as_ref());
    fs::write(&key_path, &priv_b64).map_err(|e| e.to_string())?;

    let pub_b64 = URL_SAFE_NO_PAD.encode(key_pair.public_key().as_ref());

    println!("Chave privada salva em: {}", key_path.display());
    println!("NUNCA envie esse arquivo ao cliente!");
    println!();
    println!("CHAVE PUBLICA (cole em LICENSE_PUBLIC_KEY_B64 no src-tauri/src/licensing/mod.rs):");
    println!("{}", pub_b64);
    Ok(())
}

fn cmd_issue(args: &[String]) -> Result<(), String> {
    let mut customer = String::new();
    let mut doc = String::new();
    let mut plan = "Completo".to_string();
    let mut machine = get_machine_id();
    let mut modules_csv = "pricing,tax,reform,finance,inventory,enterprise".to_string();
    let mut expires: Option<String> = None;
    let mut max_users: Option<u32> = None;
    let mut is_sales_demo = false;
    let mut license_id = format!("LIC-{}", Utc::now().format("%Y%m%d-%H%M%S"));

    let mut i = 0;
    while i < args.len() {
        match args[i].as_str() {
            "--customer" if i + 1 < args.len() => {
                customer = args[i + 1].clone();
                i += 2;
            }
            "--doc" if i + 1 < args.len() => {
                doc = args[i + 1].clone();
                i += 2;
            }
            "--plan" if i + 1 < args.len() => {
                plan = args[i + 1].clone();
                i += 2;
            }
            "--machine" if i + 1 < args.len() => {
                machine = args[i + 1].clone();
                i += 2;
            }
            "--modules" if i + 1 < args.len() => {
                modules_csv = args[i + 1].clone();
                i += 2;
            }
            "--expires" if i + 1 < args.len() => {
                expires = Some(args[i + 1].clone());
                i += 2;
            }
            "--max-users" if i + 1 < args.len() => {
                max_users = Some(
                    args[i + 1]
                        .parse::<u32>()
                        .map_err(|_| "--max-users deve ser um número inteiro.".to_string())?,
                );
                i += 2;
            }
            "--sales-demo" => {
                is_sales_demo = true;
                i += 1;
            }
            "--id" if i + 1 < args.len() => {
                license_id = args[i + 1].clone();
                i += 2;
            }
            other => {
                return Err(format!("Argumento desconhecido ou sem valor: {}", other));
            }
        }
    }

    if customer.trim().is_empty() {
        return Err("Informe --customer \"Nome do Cliente\".".to_string());
    }

    let key_path = default_key_path();
    let priv_b64 = fs::read_to_string(&key_path).map_err(|_| {
        format!(
            "Chave privada não encontrada em {}. Rode primeiro: license_gen init-keys",
            key_path.display()
        )
    })?;
    let pkcs8 = URL_SAFE_NO_PAD
        .decode(priv_b64.trim())
        .map_err(|_| "Chave privada corrompida.".to_string())?;
    let key_pair = Ed25519KeyPair::from_pkcs8(&pkcs8)
        .map_err(|_| "Falha ao carregar chave privada Ed25519.".to_string())?;

    let mut modules: Vec<String> = modules_csv
        .split(',')
        .map(|s| s.trim().to_lowercase())
        .filter(|s| !s.is_empty())
        .collect();
    if !modules.iter().any(|m| m == "core") {
        modules.insert(0, "core".to_string());
    }

    let payload = LicensePayload {
        license_id,
        customer_name: customer,
        customer_document: doc,
        plan_name: plan,
        machine_id: machine,
        modules,
        issued_at: Utc::now().format("%Y-%m-%d").to_string(),
        expires_at: expires,
        max_users,
        is_sales_demo,
    };

    let payload_json = serde_json::to_string(&payload).map_err(|e| e.to_string())?;
    let payload_b64 = URL_SAFE_NO_PAD.encode(payload_json.as_bytes());
    let sig = key_pair.sign(payload_b64.as_bytes());
    let sig_b64 = URL_SAFE_NO_PAD.encode(sig.as_ref());

    let token = format!("PMLIC1.{}.{}", payload_b64, sig_b64);

    println!("=== LICENCA GERADA COM SUCESSO ===");
    println!("Cliente:   {}", payload.customer_name);
    println!("Plano:     {}", payload.plan_name);
    println!("Maquina:   {}", payload.machine_id);
    println!("Modulos:   {}", payload.modules.join(", "));
    println!(
        "Validade:  {}",
        payload.expires_at.as_deref().unwrap_or("Perpetua")
    );
    println!();
    println!("CHAVE DE ATIVACAO (envie ao cliente):");
    println!("{}", token);
    Ok(())
}

fn main() {
    let args: Vec<String> = env::args().skip(1).collect();
    if args.is_empty() {
        usage();
        return;
    }

    let res = match args[0].as_str() {
        "init-keys" => cmd_init_keys(),
        "machine-id" => {
            println!("{}", get_machine_id());
            Ok(())
        }
        "issue" => cmd_issue(&args[1..]),
        _ => {
            usage();
            Ok(())
        }
    };

    if let Err(err) = res {
        eprintln!("Erro: {}", err);
        std::process::exit(1);
    }
}
