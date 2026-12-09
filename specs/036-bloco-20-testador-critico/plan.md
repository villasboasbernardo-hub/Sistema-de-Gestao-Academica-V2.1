# Plano — Spec 036 (Bloco 20): a infraestrutura do `testador-critico`

**Sem banco, sem remoto, sem tela.** Tudo é script de desenvolvimento (`scripts/critico/`, Node ESM, sem pacote novo além
de `@axe-core/playwright`), uma emenda ao `scripts/manutencao/dado_do_remoto.py`, uma guarda de unidade e documentação.

## 1. Contexto técnico

- Node 24 (ESM nativo); `@playwright/test` 1.62 já instalado (traz `chromium` e `devices`); `@axe-core/playwright` 4.14.1
  **novo**, de desenvolvimento.
- O `.env.local` aponta para o **remoto** (achado 3 do Épico 3): nenhum script desta pasta lê URL ou chave dele — só
  `CRITICO_SENHA_LOCAL`. Endereço e chaves vêm do `supabase status -o env`, como `dev-local.mjs` e `playwright.config.ts`.
- Cópias do remoto: `%LOCALAPPDATA%\ciaara-11\copias-do-remoto\remoto-*.sql`, dados de `public` por `INSERT`, em seções
  `-- Data for Name: <tabela>; Type: TABLE DATA; Schema: public`. A mais recente (`remoto-20261208-182750.sql`) é do ramo
  do Épico 7 e traz tabelas que a `main` não tem (`cronograma_*`, `alocacoes_de_sala`, `previstos_proens_*`).
- O tema é `next-themes` com `storageKey="ciaara-tema"` e `attribute="class"` (`components/ciaara/provedor-de-tema.tsx`).
- O login: `input[name=email]`, `input[name=senha]`, botão *Entrar*; a casca pronta = `navigation[name="Navegação
  principal"]` (o mesmo que `tests/e2e/conta-de-teste.ts` usa).
- MCP do Playwright: configurado no **perfil do usuário** para este projeto (`@playwright/mcp@latest`, sem restrição).
  `@playwright/mcp` aceita `--allowed-origins`, `--isolated`, `--headless`, `--viewport-size`, `--output-dir` (medido com
  `--help` em 09/12/2026).

## 2. Constituição

Princípio XI (a fronteira é o banco; nada aqui a contorna — a chave de serviço local é o uso autorizado "script de
manutenção versionado"); regra 9.1.1 (a varredura da guarda lê sem comentário); regra 9.3 (números só depois da medição);
repositório público (nenhum nome, e-mail real ou chave em código; o e-mail do responsável não aparece — as contas são
`critico.<perfil>@teste.local`).

## 3. Desenho

```
scripts/critico/
  ambiente.mjs               porteiro (ehEnderecoLocal, lerStackLocal), senha do .env.local, api local, PERFIS
  ambiente.d.mts             tipos para a guarda de unidade
  semear_usuarios_locais.mjs 9 contas idempotentes (FR-001..004)
  preparar_rodada.mjs        (a) local (b) cópia (c) semente (d) build + start 3200 → .critico/rodada.json
  encerrar_rodada.mjs        taskkill/SIGTERM + dado_do_remoto --da-copia <a mesma>
  navegador.mjs              abrirNavegador (rede bloqueada, tema, LCP, cliques), entrar, medições, axe, capturar
  percorrer.mjs              CLI: roteiro JSON → medicoes/*.{json,md} + capturas/
scripts/manutencao/dado_do_remoto.py   + --copia-mais-recente | --da-copia <arq> | --qual-copia [arq]; filtro por esquema
tests/unidade/critico-so-local.test.ts guarda: ehEnderecoLocal (±), recusa da semente (saída 3) + controle positivo, varredura
.mcp.json                              playwright-critico (allowed-origins só local, isolated, headless)
.gitignore                             docs/critica/**/capturas/ · /.critico/
.env.local.example                     CRITICO_SENHA_LOCAL documentada
docs/agentes/testador-critico/infraestrutura.md   como preparar/encerrar, como medir, o formato do roteiro
```

**Fluxo de uma rodada:** `preparar_rodada` → o agente (quando existir) percorre com `percorrer.mjs` (roteiros em
`docs/critica/<rodada>/roteiros/*.json`) e/ou com o MCP, escreve o relatório em `docs/critica/<rodada>/` → `encerrar_rodada`.

## 4. O que se prova, e como

| Prova | Instrumento |
|---|---|
| Recusa fora do local, antes de escrever | `critico-so-local.test.ts` (status falso por `CRITICO_SUPABASE_STATUS`; saída 3) e o controle positivo (local sem stack → `[ABORTADO]`, não `[RECUSADO]`) |
| Nenhum script fala com o remoto | varredura sem comentário: `--linked`, `db push`, ref do projeto, `supabase.co`, `vercel.app` |
| Idempotência da semente | rodar duas vezes seguidas; contagem de `usuarios` com `USR-CRITICO-%` = 9 nas duas |
| Restauração sem ler o remoto | `--copia-mais-recente` na `main` (106 migrations) com a cópia do Épico 7: seções puladas listadas, restauração completa |
| O navegador não sai do local | `bloqueadas` no relatório do roteiro de amostra (zero esperado no sistema; qualquer entrada é achado) |
| As medições saem | roteiro de amostra no DSA, com `--larguras` e `--tema escuro` |

## 5. Riscos

- **Build no OneDrive** (`EPERM`): `.next` apagada antes; `--sem-build` para repetir.
- **Porta 3200 ocupada por rodada anterior**: `preparar_rodada` chama `encerrar_rodada --so-servidor` antes.
- **Cópia mais nova que o esquema**: filtro por seção (D-7); a lista de puladas sai no terminal.
- **CHECK que a cópia nova fere** (`exclusoes_registradas.tabela`, p. ex.): o `psql` aborta e o script diz onde; não
  observado na rodada de 09/12/2026 (ver §7 da spec).

## 6. Fora do plano

Os arquivos do agente (bloqueio registrado na spec §0).
