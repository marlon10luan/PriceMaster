# PriceMaster — Guia de Arquitetura e Trabalho Simultâneo em Equipe

Este documento define como a equipe de desenvolvimento trabalha **em paralelo** no PriceMaster sem gerar conflitos de código, mantendo a separação comercial por módulos.

---

## 1. Mapa de Responsabilidades (Squads × Pastas)

Cada segmento da ferramenta tem suas pastas próprias no **Frontend (React/TS)** e no **Backend (Rust/Tauri)**:

| Módulo (ID) | Frontend (Telas, API, Tipos) | Backend Rust (Comandos & Banco) |
|---|---|---|
| **Plataforma Base (`core`)** | `src/core/modules/`, `src/modules/core/`, `dashboard/`, `settings/`, `backup/`, `help/`, `licensing/`, `users/` | `src-tauri/src/commands/core.rs`, `licensing.rs`, `auth.rs`, `src-tauri/src/licensing/`, `auth/` |
| **Precificação (`pricing`)** | `src/modules/pricing/`, `calculator/`, `products/`, `history/` | `src-tauri/src/commands/pricing.rs` |
| **Tributação (`tax`)** | `src/modules/tax/`, `fiscal/` | `src-tauri/src/commands/tax.rs` |
| **Reforma 2026–33 (`reform`)** | `src/modules/reform/` | `src-tauri/src/commands/reform.rs` |
| **Rentabilidade (`finance`)** | `src/modules/finance/`, `roi/`, `breakeven/` | `src-tauri/src/commands/finance.rs` |
| **Estoque & Faturamento (`inventory`)** | `src/modules/inventory/` | `src-tauri/src/commands/inventory.rs`, `src-tauri/src/db/inventory.rs` |
| **Relatórios & Enterprise (`enterprise`)** | `src/modules/enterprise/`, `reports/` | `src-tauri/src/commands/enterprise.rs` |

### Regra de Ouro para Zero Conflitos
- Cada desenvolvedor altera **apenas os arquivos do seu módulo**.
- O `src/App.tsx` é apenas o *Shell* — os devs **não precisam mexer nele** para evoluir suas telas.
- O `src-tauri/src/lib.rs` só é tocado quando um módulo cria um comando Tauri novo (1 linha no `invoke_handler`).

---

## 2. Fluxo Diário no Git (Desenvolvimento Paralelo)

1. **Branch `main` sempre protegida e funcional:** ninguém faz `push` direto na `main`.
2. **Uma branch por tarefa/módulo:**
   - Dev de Estoque: `git checkout -b feat/inventory-alerta-minimo`
   - Dev de Tributação: `git checkout -b feat/tax-nova-aliquota-ibs`
   - Dev de ROI: `git checkout -b fix/finance-payback-label`
3. **Desenvolvimento simultâneo:** os 3 devs trabalham ao mesmo tempo em pastas diferentes (`src/modules/inventory/`, `src/modules/tax/`, `src/modules/roi/`).
4. **Pull Request (PR) + Revisão:** ao terminar, cada dev abre um PR para `main`. Como não mexeram nos mesmos arquivos, o merge acontece sem conflito.
5. **Sincronização diária:** antes de começar o dia, cada dev atualiza sua branch com `git pull origin main`.

---

## 3. Como Criar um Novo Módulo Comercial (4 Passos)

1. Criar a pasta `src/modules/<novo_modulo>/` com `types.ts`, `api.ts`, `View.tsx` e `manifest.tsx` (com `React.lazy` e `permissionKey`).
2. Registrar o manifesto em `src/core/modules/registry.ts` (1 linha).
3. Criar `src-tauri/src/commands/<novo_modulo>.rs` (com `require_module_enabled(&conn, "<novo_modulo>")?`) e registrar no `src-tauri/src/lib.rs`.
4. Pronto: o novo módulo passa a aparecer automaticamente na sidebar, na tela de **Licença & Plano** e nos checkboxes de **Usuários & Acessos**.

---

## 4. Checklist Obrigatório Antes de Cada Merge (PR)

Todo desenvolvedor deve rodar estes 3 comandos antes de entregar sua tarefa:

```powershell
# 1. Valida TypeScript e build modular do Frontend
npm.cmd run build

# 2. Valida compilação do Backend Rust
cargo check --manifest-path src-tauri/Cargo.toml --offline

# 3. Roda todos os testes unitários dos motores financeiros e tributários
cargo test --manifest-path src-tauri/crates/price_master_core/Cargo.toml --target-dir src-tauri/target --offline
```

---

## 5. Segurança Comercial (Chave de Licenças)

- A pasta `.secrets/` (onde fica `license_private.key`) está no `.gitignore` e **nunca deve ser enviada ao GitHub nem compartilhada com toda a equipe**.
- Os desenvolvedores só precisam da **chave pública** (já embutida em `src-tauri/src/licensing/mod.rs`) e de uma **chave de licença de teste** gerada por você para a máquina de cada dev.
- Somente a diretoria/gestão da empresa mantém a chave privada para emitir licenças oficiais para clientes.
