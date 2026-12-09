# Spec 036 — Bloco 20: a infraestrutura do subagente `testador-critico` (só ambiente local)

**Pedido:** Bernardo Villas Boas, 09/12/2026, pelo `/corrigir` — *"Infraestrutura do subagente testador-critico (só
ambiente local). [...] Um PR com a infraestrutura e a documentação. Dúvidas pela recomendação."*
**Ramo:** `feat/BLOCO-20-testador-critico`, saído da `main` (`6675d06`). **Sem migration, nada no remoto** (o pedido
proíbe: sem `--linked`, sem `db push`, sem conta no Supabase remoto).
**Dependência nova (de desenvolvimento):** `@axe-core/playwright`, autorizada no pedido (item 4).

## 0. O que faltou para começar — e o que foi feito mesmo assim

⚠️ **Os arquivos do agente NÃO estão no repositório, e o `testador-critico.zip` NÃO está na raiz** — nem em lugar
nenhum alcançável desta máquina. Medido em 09/12/2026: `.claude/agents/`, `.claude/commands/testar-critico.md` e
`docs/agentes/` não existem no ramo nem na `main` (`git ls-tree origin/main`); nenhum arquivo `*testador*` no perfil do
usuário (busca por nome até 6 níveis), no clone `C:\sis11`, no Google Drive nem no Gmail do responsável. O pedido manda
*"leia todos antes de começar"* e *"não mude o comportamento descrito neles"* — sem os arquivos, escrever as personas, o
roteiro e o relatório seria **inventar o agente**, não completar o que depende do código.

**Decisão (pela recomendação):** entregar inteira a parte que depende do código (itens 2 a 6 e a base dos itens 1 e 7), com
a documentação da infraestrutura em arquivo PRÓPRIO (`docs/agentes/testador-critico/infraestrutura.md`), que o README do
agente passa a referenciar quando chegar; e **parar antes dos itens 1 (edição de `personas.md`), 7 (frontmatter) e 8 (a
rodada piloto)**, que exigem os arquivos. O levantamento que esses itens precisam — os nove perfis com as permissões
reais, lidas do banco — já está feito e escrito na §5, para ser colado em `personas.md`.

## 1. O problema

O agente `testador-critico` vai entrar no sistema com cada perfil, cumprir tarefas e julgar o que vê — cliques, tempo,
texto, acessibilidade, três larguras, tema noturno. Para isso ele precisa de (a) contas de teste por perfil, (b) um banco
local com dado real e um jeito de voltar ao ponto de partida, (c) um sistema de pé contra esse banco, (d) um navegador
instrumentado que **não saia do local** e (e) um lugar onde escrever. Nada disso existia; o que existia eram as peças —
`dado_do_remoto.py`, `conta_local.py`, `dev-local.mjs`, a ponta a ponta — cada uma para outro uso.

## 2. Paridade ou novidade (regra 3)

**Ferramenta de desenvolvimento**, não funcionalidade de negócio: nenhuma tela, ação, regra ou dado de produção muda.
Contenção (regra 2): não se aplica — nada do domínio.

## 3. A triagem — o pedido, item a item

| # | Item | Situação |
|---|---|---|
| 1 | Conferir os 9 perfis reais e ajustar `personas.md` (coluna Perfil, persona do "Coordenador de curso"; persona para perfil sem persona; citar o Regimento se estiver na pasta) | **Levantamento feito** (§5: os nove perfis e as permissões, lidas de `perfil_permissao` no banco local recriado pela `main`). **Edição de `personas.md` BLOQUEADA**: o arquivo não existe (§0). O Regimento Interno do CIAARA **não está na pasta do projeto** (busca por nome); o que existe é a transcrição da estrutura regimental em `docs/fase-1/01-Stakeholders-e-Perfis-de-Usuario.md` §1 e §2 — é isso que `personas.md` pode citar. "Coordenador de Curso" é o nome antigo de **Encarregado de Curso** (`encarregado_curso`), renomeado pela P-13 em 01/08/2026 |
| 2 | Semente de usuários LOCAIS, um por perfil, senha de `CRITICO_SENHA_LOCAL` do `.env.local`, recusa fora do local, idempotente | **Feito** — `scripts/critico/semear_usuarios_locais.mjs` (§4, FR-001 a FR-004) |
| 3 | "Preparar rodada" (tudo local → cópia mais recente do remoto no local → semente → sistema de pé) e "encerrar rodada" (banco de volta à cópia), documentados | **Feito** — `preparar_rodada.mjs` e `encerrar_rodada.mjs`; o `dado_do_remoto.py` ganhou os modos `--copia-mais-recente`/`--da-copia` (restauram **sem ler o remoto**) e `--qual-copia`; documentado em `infraestrutura.md` e no `CLAUDE.md` |
| 4 | Playwright: confirmar o caminho (MCP ou `@playwright/test` por script); helpers para cliques por tarefa, tempo até usável, console e rede, textos < 14 px, parágrafos explicativos, botões com texto, larguras 1920/1366/390, tema noturno; instalar `@axe-core/playwright` | **Feito** — caminho decidido (D-1): **script** (`navegador.mjs` + `percorrer.mjs`, roteiro em JSON) como caminho principal, e o MCP do Playwright (`.mcp.json`, servidor `playwright-critico`) para exploração; `@axe-core/playwright` 4.14.1 instalado |
| 5 | Bloqueio de rede: no contexto do Playwright do agente, bloquear o que não for localhost/127.0.0.1 e registrar a tentativa | **Feito** — `abrirNavegador` (`context.route`, aborta com `blockedbyclient` e grava em `bloqueadas`, que vai ao relatório); no MCP, `--allowed-origins` só com as portas locais |
| 6 | `.gitignore`: `docs/critica/**/capturas/` | **Feito** (mais `/.critico/`, o estado da rodada) |
| 7 | Frontmatter do agente com os nomes reais das ferramentas; só escreve em `docs/critica/` | **BLOQUEADO** (o arquivo não existe). O que ele deve conter está na §6 |
| 8 | Rodada piloto `/testar-critico dsa` com o resumo | **BLOQUEADO** (o comando não existe). A infraestrutura foi exercitada com um roteiro de amostra no DSA (§7) |

## 4. Requisitos funcionais

- **FR-001** · A semente cria, para cada um dos nove valores de `perfil_usuario`, a credencial `critico.<perfil>@teste.local`
  no Auth **local**, a linha de `usuarios` (código `USR-CRITICO-NN`, nome *"Testador crítico — <rótulo>"*, escopo `geral`) e
  o vínculo; e, para `encarregado_curso`, UM vínculo em `usuario_curso` (o curso de `CRITICO_CURSO_DO_ENCARREGADO` ou o
  primeiro regular ativo).
- **FR-002** · A senha é `CRITICO_SENHA_LOCAL` do `.env.local`; ausente, a semente **gera** uma (20 caracteres) e a **grava
  lá**, nunca no git nem na saída.
- **FR-003** · A semente, o preparar, o encerrar e o navegador **recusam** qualquer endereço que não seja
  `127.0.0.1`/`localhost` (saída 3), antes de qualquer escrita — guardado por `tests/unidade/critico-so-local.test.ts`.
- **FR-004** · Rodar a semente de novo **não duplica**: credencial, cadastro e vínculo são conferidos antes de escrever, e
  a conta que existe é posta no estado esperado (senha, perfil, ativa, `trocar_senha = false`).
- **FR-005** · *Preparar rodada*: confere local → restaura a cópia **mais recente** da pasta `copias-do-remoto` (sem ler o
  remoto; seções de tabela que o esquema local não tem são puladas e listadas) → semente → `.next` apagada, build contra o
  Supabase local, `next start` na porta `PORTA_CRITICO` (3200) em segundo plano → espera `/login` responder 200. Estado em
  `.critico/rodada.json`.
- **FR-006** · *Encerrar rodada*: derruba o servidor e restaura **a mesma cópia** que a rodada usou.
- **FR-007** · `percorrer.mjs` executa um roteiro JSON (`tarefa · ir · medir · clicar · preencher · selecionar · tecla ·
  esperar · capturar · anotar`) com login pela tela, e escreve `medicoes/<nome>--<perfil>--<largura>--<tema>.{json,md}`
  com: cliques reais por tarefa, tempo até usável por tela (mais TTFB/DCL/load/LCP), textos < 14 px, parágrafos
  explicativos (≥ 20 palavras), botões com texto, transbordo horizontal, tema efetivo, violações do axe, console/exceções/
  respostas 4xx-5xx/pedidos falhos, e as requisições **bloqueadas**. `--larguras` repete em 1920, 1366 e 390; `--tema escuro`
  liga o noturno antes do primeiro quadro.
- **FR-008** · Falha de passo é **registrada** (com foto) e o roteiro continua — falha é achado, não fim da medição.

## 5. Os nove perfis — o que a semente cria e o que cada um alcança

Lido de `perfil_permissao` **no banco local recriado pela `main`** (migrations `20260829235410` em diante; medido em
09/12/2026, §7). Permissão ausente = negada (padrão do sistema). "Coordenador de Curso" **não existe** no enum: é o nome que
a P-13 trocou por **Encarregado de Curso**.

| Perfil (enum) | Rótulo na tela | Divisão | Lê | Escreve |
|---|---|---|---|---|
| `admin` | Administrador do sistema | Técnico | tudo | tudo, inclusive usuários, parâmetros, exclusão de turma com registros |
| `chefe_departamento_ensino` | Chefe do Departamento de Ensino | CIAARA-10 | tudo (inclusive auditoria e usuários) | nada |
| `encarregado_administracao_academica` | Encarregado da Administração Acadêmica | CIAARA-11 | tudo | cursos, turmas, disciplinas, instrutores, horários, calendário, DSA, avaliações, atividades, parâmetros, arquivamentos, correção de currículo, arbitragem e junção de sessão — **não** usuários |
| `ajudante_administracao_academica` | Ajudante da Administração Acadêmica | CIAARA-11 | tudo | como o Encarregado, **menos** parâmetros, arbitragem e junção de sessão |
| `encarregado_orientacao_pedagogica` | Encarregado da Orientação Pedagógica | CIAARA-12 | cursos, turmas, disciplinas, instrutores, horários, DSA, avaliações, atividades | só `instrutores.editar` |
| `ajudante_orientacao_pedagogica` | Ajudante da Orientação Pedagógica | CIAARA-12 | idem | só `instrutores.editar` |
| `operador` | Operador | Operação | cursos, turmas, disciplinas, instrutores, horários, DSA, avaliações, atividades | turmas, disciplinas, horários, DSA, avaliações, atividades, correção de currículo (RC-6 emendada) — no **escopo** (`geral` na semente) |
| `encarregado_curso` | Encarregado de Curso | Operação | o mesmo conjunto, **só dos cursos vinculados** (`usuario_curso`) | nada |
| `visualizacao` | Visualização | Operação | o mesmo conjunto | nada |

## 6. O que o frontmatter do agente deve dizer (para quando o arquivo chegar)

```yaml
tools: Read, Grep, Glob, Bash, Write,
  mcp__playwright-critico__browser_navigate, mcp__playwright-critico__browser_snapshot,
  mcp__playwright-critico__browser_click, mcp__playwright-critico__browser_type,
  mcp__playwright-critico__browser_fill_form, mcp__playwright-critico__browser_press_key,
  mcp__playwright-critico__browser_select_option, mcp__playwright-critico__browser_hover,
  mcp__playwright-critico__browser_take_screenshot, mcp__playwright-critico__browser_console_messages,
  mcp__playwright-critico__browser_network_requests, mcp__playwright-critico__browser_resize,
  mcp__playwright-critico__browser_emulate_media, mcp__playwright-critico__browser_wait_for,
  mcp__playwright-critico__browser_navigate_back, mcp__playwright-critico__browser_tabs,
  mcp__playwright-critico__browser_close
```

E, no corpo: **Write só dentro de `docs/critica/`** (o texto do agente diz; a guarda mecânica é o `Bash` do agente usar os
scripts de `scripts/critico/`, que só escrevem em `--saida`). Os nomes `mcp__playwright-critico__*` são os do servidor
declarado em `.mcp.json`; o servidor `playwright` do perfil do usuário (sem bloqueio de rede) **não** entra na lista.

## 7. Medições desta entrega (09/12/2026, nesta máquina)

- **Guarda** `critico-so-local.test.ts`: **21** asserções, verde (`pnpm exec vitest run tests/unidade/critico-so-local.test.ts`).
- **Preparar rodada** (`node scripts/critico/preparar_rodada.mjs`, saída 0): `supabase db reset` deixou o local com **106**
  migrations (a `main`); a cópia **`remoto-20261208-182750.sql`** (do ramo do Épico 7) entrou com **6 seções puladas** —
  `cronograma_importacoes`, `alocacoes_de_sala`, `cronograma_alteracoes`, `cronograma_linhas`, `cronograma_celulas`,
  `cronograma_pendencias` —, e o retrato ficou **25 cursos · 59 turmas · 181 instrutores · 293 disciplinas · 3.959
  registros de aula** (lido no banco local depois); o build terminou e `/login` respondeu em **2.912 ms** na porta 3200.
- **Semente**: 9 contas `USR-CRITICO-01..09`, todas ativas e com credencial, `trocar_senha = false` no Auth; o
  Encarregado de Curso ligado a **`C-Ap-FR`**. **Segunda execução: nenhuma linha nova** (as nove *"já existia"*; contagem
  de `USR-CRITICO-%` continua **9**).
- **Roteiro de amostra** `abrir-o-dsa` (operador; Turmas → CAHO 2026 → Abrir o DSA → Início), com `percorrer.mjs`:
  - nas **três larguras** (1920, 1366, 390) e no **tema noturno** a 1366: **13 passos, 0 falhas**, 4 telas medidas por
    execução, **4 cliques reais** (1 para entrar, 1 por tarefa); **0 requisições fora do local** (nenhuma bloqueada — o
    sistema não sai do local); tema efetivo `escuro` confirmado na execução noturna; **transbordo horizontal 0 px** nas
    três larguras.
  - tempo até usável a 1366 (claro): Turmas **12,7 s** (DCL 8,3 s), ficha da turma **19,9 s** (DCL 18,8 s), DSA
    **22,6 s** (LCP **14,7 s**), Início **16,9 s** — medidos com o `next start` e o stack na mesma máquina, em sequência;
    são números para o crítico ler como sintoma, não para esta spec corrigir.
  - as listas saem: textos < 14 px (Turmas 50 · ficha 200, o teto · DSA 89 · Início 18), botões com texto (as abas
    *Ficha · Avaliações · Atividades · APOINST · Palestras*), axe (`label-content-name-mismatch` em todas; na ficha,
    `aria-conditional-attr`, `color-contrast`, `definition-list`, `dlitem`; no DSA, `color-contrast`); 2 avisos de console
    (CSS pré-carregado sem uso); **0** respostas 4xx/5xx; os 72 `net::ERR_ABORTED` eram pré-buscas canceladas pelo
    navegador — passaram a ser contados **à parte** (`abortadosPeloNavegador`).
  - **A medição ficou FORA do git** (`.critico/amostra/`): as listas copiam texto da tela, e a ficha e o DSA mostram
    **nome de instrutor** (`PEND-036-1`).
- **Encerrar rodada** (saída 0, 66 s): servidor da 3200 fora do ar (`curl` sem resposta), banco restaurado da mesma cópia,
  **0** contas `USR-CRITICO-%` (a cópia não as tem), 3.959 registros de aula, 106 migrations.
- Dois ajustes que a amostra ensinou, feitos na ferramenta: o login vai com `?destino=/inicio` (sem ele cai na raiz, que é
  só a moeda, sem `main` para esperar) e o clique **centraliza** o alvo antes (a lição do Bloco 2); e um do roteiro: o nome
  acessível do link da turma é *"CAHO 2026 · Ativa"*, não *"CAHO 2026"*.

## 8. Decisões adotadas pela recomendação — Bernardo confere no fim

- **D-1** · **Playwright por script é o caminho principal**; o MCP é auxiliar. Razão: cliques por tarefa, tempo até usável,
  bloqueio de rede, três larguras e tema noturno são medições que exigem o contexto do navegador sob controle do código;
  o MCP serve para o agente olhar e clicar enquanto escolhe o que medir. **Alternativa:** só MCP, com os números tirados
  à mão dos snapshots (menos repetível).
- **D-2** · **Roteiro em JSON**, não em código: o agente só escreve em `docs/critica/`, e código ali seria código fora de
  `scripts/`. **Alternativa:** o agente escrever `.mjs` em `docs/critica/<rodada>/roteiros/`.
- **D-3** · O **servidor da rodada é build de produção na porta 3200** (não `next dev`, não a 3000 nem a 3100).
  **Alternativa:** `pnpm dev:local` na 3000 (mede o compilador, não a tela; e colide com quem confere).
- **D-4** · As contas de teste nascem **sem a troca obrigatória de senha**. **Alternativa:** nascer obrigadas e o agente
  trocar a senha a cada rodada (ruído em toda medição de login).
- **D-5** · O Encarregado de Curso é ligado a **um** curso (o primeiro regular ativo, ou `CRITICO_CURSO_DO_ENCARREGADO`).
  **Alternativa:** a todos os cursos (deixaria de exercitar o recorte que define o perfil).
- **D-6** · `dado_do_remoto.py` ganha os modos `--copia-mais-recente`/`--da-copia` (restaurar sem ler o remoto) em vez de
  um segundo script de restauração. **Alternativa:** copiar os passos 2 a 6 para `scripts/critico/` (duas implementações
  da mesma restauração, que divergiriam).
- **D-7** · Seção de tabela que o esquema local **não tem** é **pulada e listada** na restauração (a cópia pode vir de um
  ramo com migrations a mais, como a de 08/12/2026, do Épico 7). **Alternativa:** abortar — tornaria a rodada impossível
  enquanto o Épico 7 não for mesclado.
- **D-8** · `.mcp.json` declara `playwright-critico` com `--allowed-origins` só nas portas locais e `--isolated`.
  **Alternativa:** nenhum MCP de projeto (o do perfil do usuário, sem bloqueio, seria o único à mão).
- **D-9** · A documentação da infraestrutura vai em `docs/agentes/testador-critico/infraestrutura.md`, para o README do
  agente (que não chegou) referenciar — e não num README escrito por mim que o zip sobrescreveria.

## 9. Fora do escopo

Corrigir qualquer achado de rodada (o pedido proíbe); criar os arquivos do agente (personas, critérios, roteiros, modelo
de relatório, o comando `/testar-critico`) — são de Bernardo; qualquer coisa no remoto.
