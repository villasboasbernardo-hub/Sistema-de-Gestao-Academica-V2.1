# Testador crítico — a infraestrutura local (spec 036, Bloco 20)

*Escrito em 09/12/2026. Este arquivo descreve o que o código dá ao agente `testador-critico`: contas, banco, sistema,
navegador e medições — tudo **só no stack local**. O comportamento do agente (personas, critérios, roteiros, modelo de
relatório) é dos arquivos do próprio agente nesta pasta, que o referenciam.*

## 1. O que existe, em uma olhada

| Peça | Arquivo | Para quê |
|---|---|---|
| Porteiro e ambiente | `scripts/critico/ambiente.mjs` | Lê o `supabase status`; **recusa** endereço que não seja `127.0.0.1`/`localhost` (saída 3); lê `CRITICO_SENHA_LOCAL` do `.env.local` |
| Contas de teste | `scripts/critico/semear_usuarios_locais.mjs` | 9 contas, uma por perfil, `critico.<perfil>@teste.local`, idempotente |
| Preparar rodada | `scripts/critico/preparar_rodada.mjs` | Local conferido → cópia do remoto no banco local → contas → build → sistema na **3200** |
| Encerrar rodada | `scripts/critico/encerrar_rodada.mjs` | Derruba o servidor e devolve o banco local ao estado da cópia |
| Navegador | `scripts/critico/navegador.mjs` | Chromium com a rede **bloqueada fora do local**, tema, larguras, cliques, tempo, listas, axe, fotos |
| Percorrer | `scripts/critico/percorrer.mjs` | Executa um roteiro **JSON** e escreve a medição em `medicoes/*.{json,md}`, **anonimizada** |
| Medir consulta | `scripts/critico/medir_consulta.mjs` | `EXPLAIN ANALYZE` no banco **local**, como a conta de teste de um perfil (RLS valendo) ou como dono, com o mesmo limite de tempo do papel `authenticated`, sempre em `begin … rollback`; separa lentidão do sistema da lentidão da máquina (calibração 1) |
| Anonimizar | `scripts/critico/anonimizar.mjs` | Troca nome de instrutor e de conta (lidos do banco LOCAL) por `«instrutor <codigo>»`/`«conta <codigo>»`, e e-mail por `«e-mail»`; é o padrão do `percorrer.mjs` e reescreve qualquer `.md`/`.json` no lugar (PEND-036-1) |
| Restauração | `scripts/manutencao/dado_do_remoto.py` `--copia-mais-recente` · `--da-copia <arq>` · `--qual-copia` | Restaurar uma cópia **já guardada**, sem ler o remoto |
| MCP | `.mcp.json` → servidor `playwright-critico` | O Playwright pelo MCP, com `--allowed-origins` só nas portas locais, para o agente olhar e clicar |
| Guarda | `tests/unidade/critico-so-local.test.ts` | Prova a recusa fora do local e que nada aqui fala com o remoto |

## 2. Preparar e encerrar uma rodada

```powershell
node scripts/critico/preparar_rodada.mjs [--sem-build] [--copia <arquivo.sql>]
node scripts/critico/encerrar_rodada.mjs [--so-servidor]
```

**Preparar**, nesta ordem: **(a)** confere que o `supabase status` aponta para o Docker desta máquina e que há um só
contêiner `supabase_db_*`; **(b)** restaura no banco local a cópia **mais recente** de
`%LOCALAPPDATA%\ciaara-11\copias-do-remoto` (ou a de `--copia`) — pelo `dado_do_remoto`, **sem** `--linked`: a cópia já
está no disco; **(c)** semeia as nove contas; **(d)** apaga a `.next`, constrói o sistema **contra o Supabase local** e o
sobe com `next start` na porta `PORTA_CRITICO` (3200) em segundo plano, esperando `/login` responder. O estado (pid, porta,
cópia usada, log) fica em `.critico/rodada.json`, fora do git.

**Encerrar**: derruba o servidor da rodada e restaura **a mesma cópia** — o que o agente lançou, editou ou excluiu sai do
banco local. O que ele escreveu em `docs/critica/` fica **no disco** (é o produto da rodada) — a pasta inteira está no
`.gitignore` desde a calibração 1 (10/12/2026): relatório e achados são locais; o PR leva só a ferramenta.

⚠️ **Nada aqui lê ou escreve o remoto.** A única operação que lê o remoto é guardar uma cópia nova
(`python -m scripts.manutencao.dado_do_remoto --somente-copia`), que **não** faz parte da rodada — roda-se quando se quer
dado mais fresco, e é só leitura.

⚠️ **A cópia pode ser de um esquema mais novo que o da `main`** (a de 08/12/2026 é do Épico 7). A restauração **pula e
lista** as seções de tabela que o esquema local não tem — a rodada segue com tudo o que o esquema conhece.

⚠️ **Porta 3200, build de produção.** A 3000 é de quem confere (`pnpm dev:local`), a 3100 é da ponta a ponta. O agente mede
tempo até a tela usável; `next dev` mediria o compilador. `--sem-build` reaproveita a `.next` quando o código não mudou.

## 3. As contas de teste

`critico.<perfil>@teste.local`, uma para cada valor do enum `perfil_usuario`; a senha é `CRITICO_SENHA_LOCAL` do
`.env.local` (gerada na primeira semente; **nunca** no git nem impressa). Elas nascem **sem** a troca obrigatória de senha
(`app_metadata.trocar_senha = false`) — o primeiro acesso de uma pessoa continua testado pela ponta a ponta. O
**Encarregado de Curso** é ligado a **um** curso (o de `CRITICO_CURSO_DO_ENCARREGADO` ou o primeiro regular ativo em
ordem de código; na cópia de 08/12/2026, `C-Ap-FR`); o **Operador** fica com escopo `geral`. Os nove perfis, com o que cada
um alcança, estão em `specs/036-bloco-20-testador-critico/spec.md` §5.

## 4. Como o agente percorre e mede

**Caminho principal — por script.** O agente escreve o roteiro em JSON dentro da pasta da rodada
(`docs/critica/<rodada>/roteiros/<nome>.json`) e manda executar:

```powershell
node scripts/critico/percorrer.mjs --roteiro docs/critica/<rodada>/roteiros/dsa.json --saida docs/critica/<rodada> [--perfil operador] [--largura 1366 | --larguras] [--tema claro|escuro] [--visivel]
node scripts/critico/percorrer.mjs --url /turmas --perfil visualizacao --saida docs/critica/<rodada>      # uma tela só
node scripts/critico/anonimizar.mjs docs/critica/<rodada>/relatorio.md docs/critica/<rodada>/achados.json  # antes de encerrar
node scripts/critico/medir_consulta.mjs --sql "select * from chd_da_turma_ate(current_date)" --perfil operador --saida docs/critica/<rodada>
```

Duas ações de roteiro para a cobertura da calibração 1: **`imprimir`** (`{ "acao": "imprimir", "nome": "papel-do-dsa" }`)
gera a prévia em PDF A4 da página atual pela mídia `print`, com o número de páginas e o transbordo, em `capturas/`; e
**`teclado`** (`{ "acao": "teclado", "maximo": 40 }`) aperta Tab e registra cada parada, se o foco é visível e quantas
vezes a ordem volta para cima na tela.

**`medir_consulta.mjs`** é o instrumento da `causa_provavel` (`criterios.md` §5.1). Medido em 10/12/2026 sobre a cópia
`remoto-20261208-182750.sql`: `select count(*) from vw_instrutor_carga_anual` leva **173 ms como dono** e **esgota os 8 s
como Operador** (8.209 ms sem limite); `chd_da_turma_ate(current_date)` leva **21 ms como dono** e **3.530 ms como
Operador**. Com o dado igual ao de produção e o mesmo limite, a lentidão é do **sistema** (o custo é da RLS), não da
máquina.

**Nomes de pessoa saem anonimizados por padrão** (PEND-036-1): o `percorrer.mjs` lê `instrutores` e `usuarios` do
banco local e troca nome inteiro, nome de guerra e cada sobrenome por `«instrutor <codigo>»`/`«conta <codigo>»`
em tudo o que grava em `medicoes/`; a linha "Base" do `.md` diz se saiu anonimizado. `--sem-anonimizar` desliga,
**só para leitura na máquina** — nada do que vai para `docs/critica/` pode ser gerado assim. O que o agente
escreve à mão (`relatorio.md`, `achados.json`) passa por `anonimizar.mjs` antes de a rodada encerrar.

O roteiro:

```json
{
  "nome": "abrir-o-dsa",
  "perfil": "operador",
  "passos": [
    { "acao": "tarefa", "nome": "Chegar ao DSA da CAHO 2026" },
    { "acao": "ir", "url": "/turmas" },
    { "acao": "medir", "nome": "turmas" },
    { "acao": "clicar", "papel": "link", "nome": "CAHO 2026" },
    { "acao": "clicar", "papel": "link", "nome": "Abrir o DSA" },
    { "acao": "esperar", "url": "/dsa" },
    { "acao": "medir", "nome": "dsa" },
    { "acao": "capturar", "nome": "dsa-semana" }
  ]
}
```

Ações: `tarefa` (abre uma tarefa — cliques e segundos contam por tarefa) · `ir` · `medir` · `clicar` (por `papel`+`nome`,
`texto`, `rotulo` ou `seletor`; `exato: true` para casar inteiro) · `preencher` · `selecionar` · `tecla` · `esperar`
(`texto`, `seletor` ou `url`) · `capturar` · `anotar`. **Falha de passo é registrada com foto e o roteiro continua.**

Cada `medir` grava, para a tela: tempo até **usável** (documento completo, `main` visível, sem `aria-busy`, rede parada) e
TTFB/DCL/load/LCP; **textos < 14 px**; **parágrafos explicativos** (≥ 20 palavras); **botões com texto**; transbordo
horizontal; tema efetivo; violações do **axe-core**; a foto. A sessão registra cliques reais (por tarefa), erros de console,
exceções, respostas 4xx/5xx, pedidos falhos e **toda requisição fora do local, bloqueada**. `--larguras` repete em
**1920, 1366 e 390**; `--tema escuro` liga o noturno antes do primeiro quadro (`localStorage["ciaara-tema"]`).

Saída: `docs/critica/<rodada>/medicoes/<roteiro>--<perfil>--<largura>--<tema>.md` (resumo legível) e `.json` (tudo);
fotos em `docs/critica/<rodada>/capturas/` — **fora do git** (`.gitignore`).

**Caminho auxiliar — pelo MCP.** `.mcp.json` declara `playwright-critico` (`@playwright/mcp`, `--isolated`, `--headless`,
`--allowed-origins` só `localhost:3200`, `127.0.0.1:3200`, `localhost:3000` e `127.0.0.1:3000`). É para o agente **olhar**
(snapshot), clicar e decidir o que vale medir; os números saem do script. Os nomes das ferramentas, para o frontmatter do
agente, são `mcp__playwright-critico__browser_*`. ⚠️ O servidor `playwright` do perfil do usuário **não tem** bloqueio de
rede e não entra na lista do agente.

## 5. O que o agente pode e não pode

- **Escreve só em `docs/critica/`** — relatórios, roteiros JSON, medições, consultas, fotos e PDFs; **tudo fora do git**.
- **Grava no banco local de verdade** — lança, corrige, publica, exclui; o `encerrar_rodada.mjs` devolve a cópia.
- **Não corrige nada**: achado é relatório, nunca edição em `app/`, `lib/`, `components/` ou `supabase/`.
- **Não toca o remoto**: os scripts recusam; o navegador bloqueia; não há `--linked` em lugar nenhum desta pasta
  (guardado por `critico-so-local.test.ts`).
- **Dado real na tela**: a cópia do remoto traz os cadastros de verdade (instrutores inclusive). O relatório cita
  **código** de instrutor, nunca nome — o repositório é público. A mecânica é `anonimizar.mjs` (§4); a regra é a 2
  do agente.

## 6. Pré-requisitos

Docker Desktop aberto; `pnpm db:start`; ao menos uma cópia em `copias-do-remoto` (ver §2); `pnpm install` (traz
`@axe-core/playwright` e o Chromium do Playwright). Para repetir uma medição sem rodada nova: `--sem-build` no preparar.
