# PriceMaster — Gestão Inteligente de Preços e Rentabilidade

Aplicativo desktop independente para Windows desenvolvido com **Tauri 2 + Rust + React + TypeScript + SQLite**, 100% offline e sem dependência de `localhost` ou servidor externo na versão final.

## Arquitetura Modular

- `src-tauri/crates/price_master_core/`: Motor matemático, tributário, identificação fiscal, Reforma Tributária, ROI, Payback e Ponto de Equilíbrio em **aritmética decimal exata (`rust_decimal`)**, totalmente desacoplado da interface.
- `src-tauri/src/db/`: Persistência local **SQLite** em `%APPDATA%\com.pricemaster.desktop\pricemaster.db`, com migrações e backup/restauração transacional.
- `src-tauri/src/lib.rs`: Comandos Tauri ligando a interface aos motores Rust e ao SQLite.
- `src/modules/`: Telas modulares (Dashboard, Calculadora, Identificação Tributária, Gestão Tributária, Reforma & Comparador, ROI & Payback, Equilíbrio & Simulador, Produtos, Histórico, Relatórios, Backup, Configurações e Central de Ajuda).

## Como Testar os Motores Independentemente

```powershell
cd src-tauri\crates\price_master_core
cargo test --offline
```

## Como Compilar o Executável e os Instaladores Windows

Pré-requisitos na máquina de desenvolvimento:
- Node.js 20+ e npm
- Rust (`rustup`)
- Visual Studio Build Tools 2022 (workload C++)

```powershell
npm.cmd install
.\node_modules\.bin\tauri.cmd build
```

Os artefatos finais são gerados em `target\release\` (executável portátil `pricemaster.exe`) e `target\release\bundle\nsis\` / `msi\` (instaladores Windows).
