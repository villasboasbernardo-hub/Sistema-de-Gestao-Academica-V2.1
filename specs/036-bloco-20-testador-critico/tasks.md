# Tarefas — Spec 036 (Bloco 20)

- [x] T001 Procurar os arquivos do agente e o `testador-critico.zip` (repo, `main`, perfil do usuário, `C:\sis11`, Drive, Gmail) — **não existem**; registrar (spec §0)
- [x] T002 Ramo `feat/BLOCO-20-testador-critico` da `main`
- [x] T003 Levantar os nove perfis e as permissões reais (`perfil_permissao`, `lib/dominio/perfis.ts`, documento 01 §2) — spec §5
- [x] T004 `scripts/critico/ambiente.mjs` — porteiro, senha do `.env.local`, API local
- [x] T005 `scripts/critico/semear_usuarios_locais.mjs` — 9 contas idempotentes
- [x] T006 `dado_do_remoto.py` — modos `--copia-mais-recente`, `--da-copia`, `--qual-copia`; filtro por esquema local
- [x] T007 `scripts/critico/preparar_rodada.mjs` e `encerrar_rodada.mjs`
- [x] T008 `scripts/critico/navegador.mjs` — rede bloqueada e registrada, tema, cliques, tempo até usável, listas, axe, capturas
- [x] T009 `scripts/critico/percorrer.mjs` — roteiro JSON → medições
- [x] T010 `pnpm add -D @axe-core/playwright`
- [x] T011 `.gitignore` (`docs/critica/**/capturas/`, `/.critico/`), `.env.local.example`, `.mcp.json`
- [x] T012 `tests/unidade/critico-so-local.test.ts` — 21 asserções verdes
- [x] T013 Rodada de preparação de verdade (reset para a `main`, cópia do Épico 7 filtrada, semente ×2, build, servidor 3200) — números na spec §7
- [x] T014 Roteiro de amostra no DSA com `percorrer.mjs` (`--larguras`, `--tema escuro`) — números na spec §7
- [x] T015 `docs/agentes/testador-critico/infraestrutura.md`, plano de correções (Bloco 20), `CLAUDE.md`
- [ ] T016 `pnpm verificar` (tipos, lint, formatação, unidade, build) · pgTAP e RLS não tocados (sem banco) · commit · push · PR
- [ ] T017 **BLOQUEADAS até os arquivos do agente chegarem:** editar `personas.md` (item 1), frontmatter (item 7), rodada piloto `/testar-critico dsa` (item 8)
