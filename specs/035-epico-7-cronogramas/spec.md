# Spec 035 — Épico 7: Cronogramas (por turma, por instrutor, por disciplina, Calendário PROENS e Alocação por sala)

**Ramo:** `feat/EPICO-7-cronogramas` · **Criada em:** 08/12/2026 · **Situação:** em implementação (fluxo `/corrigir`: specify →
clarify → plan → tasks → implement, sem parar; dúvidas decididas pela recomendação e conferidas por Bernardo Villas Boas no fim).

**Pedido:** Bernardo Villas Boas, 08/12/2026 — *"Épico 7 — Cronogramas (substitui o Gantt do plano original). O Épico 7 previa
gráfico Gantt e motor preditivo. Mudança de escopo: SEM Gantt e SEM motor preditivo. O épico passa a entregar os cronogramas no
formato das planilhas que a Divisão já usa — por turma, por instrutor e por disciplina —, nas versões PREVISTO e EXECUTADO, mais
o Calendário PROENS e a Alocação por sala."* O texto integral está na mensagem do pedido; cada item dele aparece abaixo com o
número que ele usou (1 a 5, PREVISTO × EXECUTADO, IMPORTAÇÃO, IMPRESSÃO, PERFIS, FORA DO ESCOPO).

**Fontes (só leitura; nunca editadas; fora do git):** `docs/fontes/2027/CRONOS_2027_v13_todos_os_cursos.xlsx` (23 abas:
PREMISSAS, 21 abas CRONOS — uma por turma — e CARGA POR INSTRUTOR) e `docs/fontes/2027/Calendario_PROENS_2027_v10.xlsx` (4 abas:
Calendário, Calendário escolar, Datas dos cursos, Alocação por sala). ⚠️ **As duas trazem nome de instrutor por disciplina**, e o
repositório é público: `docs/fontes/` entrou no `.gitignore` em 08/12/2026 (decisão C-1). Os arquivos vieram de `Downloads`
(a pasta `docs/fontes/2027/` não existia); `Calendario_PROENS_2027_v10 (1).xlsx` é cópia do mesmo arquivo.

## 0. O que muda no Épico 7 do documento 06 — e o que não entra

O documento 06 (§Épico 7) e o prompt do documento 42 previam **Gantt** (spec `039`) e **motor preditivo multi-ano**
(`RF-2027-01` a `05`, `RN-2027-01` a `09`). Por decisão de Bernardo Villas Boas de 08/12/2026, **nenhum dos dois entra**: o que
o épico entrega é a leitura e a edição dos cronogramas **no formato das planilhas que a Divisão já usa**. Do documento 02 ficam
cobertos `RF-CRONOS-01` (unificação previsto × executado por turma, ano na URL), `RF-CRONOS-02` (visão por disciplina e por
instrutor, com prevista, executada e restante — a granularidade é **semana**, a única das planilhas; mês/trimestre/semestre/ano
ficam no backlog), `RF-CRONOS-03` (previsto × realizado por semana e por disciplina, com a sobrecarga do instrutor somando turmas),
`RF-CRONOS-04` (AEC, TAD, TR e Estudo Individual totalizados à parte), `RF-CRONOS-05` (filtro por disciplina e instrutor,
impressão; a exportação vai para o backlog — item IMPRESSÃO/EXPORTAÇÃO), `RF-CRONOS-06` (linha de feriados descontando
capacidade), `RF-CRONOS-07` (regime vigente por semana), `RF-CRONOS-09` e `RF-CRONOS-10` (ocupação de salas — **planejamento e
leitura, nunca reserva de recurso**), `RF-HOR-07` (sem horários; só o efeito do regime na capacidade) e `RF-PDF-03` (impressão).
`RF-CRONOS-08` (prioridade de disciplina) e `RF-2027-*` **ficam de fora com o motor**. As regras do documento 04 que este épico
consome: `RN-DIST-01/02` (a função única de distribuição, que já existe — **nenhuma segunda implementação**), `RN-CRONOS-01`
(execução só do que foi lançado), `RN-CRONOS-02` (categorias não letivas à parte), `RN-CRONOS-03` (correto/atenção **por semana**),
`RN-CONF-01` (conflito de sala é **alerta**), `RN-ANT-01` (ordem por antiguidade), `RN-2027-06` (faixa, nunca o número do regime),
`RN-DEG-01/02`. **Nenhuma regra `RN-` é alterada.** Paridade (regra 3): a v2.0 tinha Diagrama de Alocação e Cronos; isto é a
paridade deles no formato atual da Divisão. Contenção (regra 2): cronograma e ocupação de salas são da CIAARA-11 (documento 01,
§1.2 e a matriz `cronograma`); **reserva de sala não é** (`RF-CRONOS-10`).

## 0.1 Emenda de 08/12/2026 — sem importação pela tela; lançamento único de 2027; criar e editar na tela

**Pedido:** Bernardo Villas Boas, 08/12/2026, antes do merge do PR #116 — *"NÃO quero a função de importar. Remova a aba
Importar, o leitor de .xlsx e a lógica de reimportação/de-para pela tela (código, testes, docs e a permissão, se for só dela). O
resto do épico fica. Em vez disso, você lança UMA VEZ o cronograma previsto das turmas de 2027 direto no banco, usando o
CRONOS_2027_v13 (abas CRONOS) como modelo e o Calendario_PROENS_2027_v10 como planejamento (períodos e salas). [...] E me dê, na
tela, a criação de cronograma para turmas novas e a edição completa."*

**O que muda (decisões adotadas pela recomendação — Bernardo confere no fim):**

- **D-E1** · **A importação pela tela SAI inteira**: a aba *Importar*, as Server Actions de prévia/confirmação/pendência/de-para,
  as telas de pendências e o leitor de `.xlsx` deixam o aplicativo. **A US7 e os FR-016 a FR-019 e FR-021 ficam retirados**; o
  SC-002 e o SC-003 deixam de valer (não há prévia nem reimportação). **A permissão não muda**: `cronograma:editar` não era só da
  importação (é a da edição do previsto e da alocação), e por isso fica — nenhuma migration.
- **D-E2** · **O lançamento de 2027 é um script versionado** (`scripts/manutencao/lancar_cronograma_2027/`) que lê os dois `.xlsx`
  locais (fora do git) e a cópia do remoto restaurada no local, e **gera** um SQL transacional com guardas (fora do git). O SQL
  aplica-se primeiro no local (ensaio) e, aprovado, no remoto pelo rito. **O leitor de `.xlsx` e o casamento** foram para dentro do
  script (`leitura/`), fora do aplicativo; os testes de unidade deles continuam na suíte.
- **D-E3** · **Nenhum nome de pessoa no git**: o SQL, o relatório e o resumo do lançamento ficam em `docs/fontes/2027/lancamento/`
  (ignorado); o mapa texto → instrutor vai para o banco (`cronograma_apelidos_de_instrutor`), não para o código.
  ⚠️ **SUBSTITUÍDA EM PARTE pela D-E11** (segunda emenda, abaixo): o mapa saiu também do banco — o casamento roda a cada
  execução, só pelo cadastro.
- **D-E4** · **Casamento**: a disciplina casa com o currículo **da turma** (`turmas.curriculo_id`), não com a grade antiga; a aba
  com sufixo de modalidade («…-SP», «…-EAD») **não** casa o curso presencial de mesma raiz (o ensaio mostrou «Exp-METOC-OF-SP»
  casando a C-Exp-Metoc-Of 2027); «TFM» lê-se «Treinamento Físico Militar»; e a mesma palavra em flexão diferente casa
  («HIDRO.» × «Hidrográficos», seis letras de radical comum).
- **D-E5** · **Instrutor ambíguo ou sem par** fica sem instrutor, com a pendência registrada (`cronograma_pendencias`) e listada no
  relatório; o Admin escolhe depois na tela (*Editar a linha*). ⚠️ **SUBSTITUÍDA pela D-E13**: a pendência de instrutor não vai ao
  banco — a lista vai só no relatório.
- **D-E6** · **Turma 2027 sem aba** recebe o cronograma **em branco do currículo** (o mesmo de *Criar cronograma → a partir do
  currículo*); **aba sem turma** não cria turma — só é listada.
- **D-E7** · **Datas**: onde o período da turma diverge do PROENS v10, o lançamento **ajusta ao PROENS** (escrita em `turmas`,
  autorizada nominalmente no pedido), **exceto** turma semipresencial ou EAD (o PROENS mostra só a fase presencial) e turma com
  lançamento no DSA — essas só são listadas.
- **D-E8** · **Criar cronograma** (US9): só para turma sem previsto, só o Admin; *a partir do currículo* (as disciplinas com a CH
  prevista, as cinco linhas não letivas vazias, **nenhuma célula** — `RN-DIST-01`) ou *copiando outra turma do MESMO curso* (qualquer
  ano), semana k → semana k, com instrutores e linhas especiais; a disciplina casa pela linhagem → código → nome; a que não existe
  no currículo novo não vem; a CH é a do currículo novo; avisos para o que cai fora do período e para semana com feriado ou LP.
- **D-E9** · **Excluir o cronograma** é exclusão **lógica** (regra 4): linhas e células ficam inativas, com a trilha; o botão de
  criar volta.
- **D-E10** · **Edição completa** (US10): clicar no nome da linha abre a barra dela — *Editar* (rótulo, sigla, CH, instrutor do
  seletor canônico **ou** responsável coletivo, ou «a definir»), *Dividir em subitens* (2 a 6 partes; a carga vai para a
  primeira, a soma da semana não muda), *Juntar os subitens* (a mãe fica com a soma por semana), *Retirar*; na barra da grade,
  *Incluir linha* (extraclasse, AD, TR, LP, FE) e *Semana especial* (marcar e desmarcar, com rótulo e «conta na numeração»). TR,
  AD, LP e FE da semana mudam na célula, como as demais. Totais, SITUAÇÃO e META continuam **calculados**. ⚠️ **O instrutor da
  linha e o coletivo foram SUBSTITUÍDOS pela D-E11 e pela D-E14** (segunda emenda, abaixo).

**Requisitos novos:**
- **FR-023** O Admin MUST poder criar o cronograma de uma turma sem previsto, a partir do currículo ou copiando outra turma do mesmo
  curso, com os avisos da cópia antes de fechar o diálogo; a gravação é tudo ou nada (a mesma RPC da gravação do previsto).
- **FR-024** O Admin MUST poder excluir o cronograma da turma, com confirmação; exclusão lógica.
- **FR-025** O Admin MUST poder dividir uma disciplina em subitens e juntá-los de volta sem mudar a soma da semana; trocar o
  instrutor de uma linha; incluir e retirar linhas; marcar e desmarcar semana especial. Tudo passa pela trilha imutável.
- **FR-026** O lançamento de 2027 MUST ser feito uma vez, por SQL gerado e revisado, com guardas que abortam se a turma já tiver
  previsto ou se o período ou o currículo dela mudaram desde a cópia; ensaio no local sobre uma cópia NOVA do remoto antes.

## 0.2 Segunda emenda de 08/12/2026 — o cronograma LIGADO à ficha da turma

**Pedido:** Bernardo Villas Boas, 08/12/2026, antes de gravar no remoto — *"O cronograma NÃO guarda instrutor. Cada linha de
disciplina mostra os instrutores DESIGNADOS na ficha da turma para aquela disciplina (a mesma designação que a ficha e o DSA usam),
com a CH de cada um. Sem designação = "a definir". Subitem por instrutor = uma designação da ficha. Subitem por parte (em sala /
Prática / RECON) continua só no cronograma. "Editar a linha → instrutor" e "dividir por instrutor" passam a criar/alterar a
designação na ficha da turma, com as mesmas regras e validações da ficha (habilitação etc.). Uma fonte só [...]. Turma, nome da
turma, curso, período, sala, currículo e regime são sempre lidos do cadastro, nunca copiados. Se o período da turma mudar, a grade
acompanha e marca as células que ficaram fora do período. Remova o que guarda texto de instrutor (os 22 textos e o que mais
houver)."* E, para o lançamento: *"Prof/Profª equivale a SC NS (servidor civil). [...] Os instrutores que casarem de forma única e
forem habilitados para a disciplina viram DESIGNAÇÃO na ficha da turma, com a CH da linha/subitem do CRONOS. NÃO carregue: os
ambíguos, os sem par, os não habilitados. [...] Não grave pendência nem texto com nome de pessoa no banco [...]. Designação que já
exista na ficha (ex.: CAHO 2027) prevalece: não sobrescreva; se divergir do CRONOS, só liste. Coletivos (LHFC – todos os
instrutores, Orientadores): se a ficha já aceitar responsável coletivo para essas disciplinas, use; senão, "a definir"."*

**As decisões (adotadas pela recomendação — Bernardo confere no fim):**

- **D-E11** · **Uma fonte só: a designação da ficha** (`turma_disciplina_instrutor`). O cronograma não tem mais coluna de instrutor:
  saem `cronograma_linhas.instrutor_id` e `responsavel_coletivo` e a tabela `cronograma_apelidos_de_instrutor` (migration
  `20261208150444`, portão 9.4 com a autorização do pedido; as três estavam **vazias** no remoto, medido na cópia
  `remoto-20261208-123707.sql`, e um porteiro recusa a migration se houver dado). O **subitem por instrutor** (o subitem sem
  *parte*) aponta a designação (`turma_disciplina_instrutor_id`, com gatilho que exige a mesma turma e a mesma disciplina); a linha
  de disciplina e a **parte** mostram os designados da disciplina na ficha, com a CH que a ficha dá (`vw_instrutor_carga_prevista`,
  o rateio do `RN-MAT-05` nos cinco casos). Designação desativada na ficha = subitem «a definir».
- **D-E12** · **«Prof»/«Profª» é o servidor civil** — no cadastro, posto «SC» com categoria «SCNS» (e «SC NS» por extenso também).
- **D-E13** · **Nada com nome de pessoa no banco por causa do cronograma**: pendência de instrutor é recusada por `CHECK`
  (`crp_sem_pendencia_de_instrutor`); a lista de quem ficou «a definir» (ambíguo, sem par, não habilitado, coletivo) vai só no
  relatório do lançamento, fora do git.
- **D-E14** · **Coletivo**: a ficha **não** aceita responsável coletivo (a designação exige um instrutor do cadastro) — então LHFC
  «todos os instrutores» e «Orientadores» ficam «a definir»; o campo de coletivo saiu da tela.
- **D-E15** · **O período é sempre o do cadastro**: a grade monta as semanas pelo período da turma a cada leitura; a carga gravada
  em semana que ficou fora dele aparece numa coluna «fora», com a célula marcada (papel *fora do período*) e um aviso no cabeçalho —
  nunca some e continua somando na linha. Turma, curso, currículo, regime e sala já eram lidos do cadastro (nada copiado).
- **D-E16** · **Na tela, escolher o instrutor grava na ficha pela ação da ficha** (`definirInstrutoresDaTurma` → RPC
  `definir_instrutores_da_turma`, com o rateio conferido pelo gatilho adiado do banco), só com instrutor **habilitado** na
  disciplina (a mesma lista que a ficha oferece; conferido também no servidor). A lista que vai à ficha sai de uma função só
  (`listaParaAFicha`): subitens por instrutor que cobrem a CH → cada um com a soma dos seus subitens (caso 4); troca pura → quem
  entra herda a parcela; nos demais casos, sem parcela (divisão igual, caso 3, que sempre fecha) — nunca uma lista que a ficha
  recusaria. Disciplina com mais de um designado e sem subitens: a escolha é na ficha. Juntar os subitens **não** mexe na ficha.
  No lançamento de 2027, a designação que já existe **prevalece** e a divergência com o CRONOS só é listada.

**Requisitos novos:**
- **FR-027** O cronograma MUST NOT guardar instrutor nem texto com nome de pessoa: quem ministra é lido da designação da ficha da
  turma, a mesma da ficha e do DSA.
- **FR-028** Escolher o instrutor de uma linha (editar, dividir por instrutor) MUST criar ou alterar a designação na ficha da turma,
  com a mesma validação dela (habilitação, rateio), e o que muda numa tela MUST aparecer na outra.
- **FR-029** A grade MUST seguir o período do cadastro e marcar a carga que ficou fora dele, sem escondê-la.

## 1. Cenários de uso

### US1 — Cronograma por turma, PREVISTO (espelho da aba CRONOS) — P1

O Encarregado abre **Cronograma → Por turma**, escolhe a turma e vê a grade semanal igual à aba CRONOS da turma: cabeçalho em
quatro linhas (MÊS; faixa seg–sex "10–14"; data da segunda; nº da semana), uma coluna por semana da turma, linhas na ordem da
planilha — disciplinas (código romano/oficial + nome) com subitens «↳» quando a disciplina é dividida por instrutor ou por parte
(em sala / Prática / RECON); TOTAL DAS DISCIPLINAS; o bloco Reserva (LP, Feriados, TR, TOTAL RESERVA); Administração (AD, TOTAL
ADMINISTRAÇÃO); o bloco Extraclasse (palestras por sigla — SEGORG, PN, AZ, RC… —, visitas, monitoria, DOEP, extraclasse; TOTAL
EXTRA-CLASSE); TOTAL GERAL; META (TA disponíveis na semana = dias letivos × TA/dia da turma). À direita: CH prevista, CH
distribuída, SITUAÇÃO (CORRETO/ATENÇÃO), CH restante, INSTRUTOR. As semanas sem aula (TREINAMENTO CIAA, RECON, LHFC, ENCERRAMENTO E
FORMATURA) aparecem como faixa rotulada, com a numeração da planilha (as marcadas «---» não contam). Cores e legenda são as da
planilha; TOTAL GERAL ≠ META e distribuída ≠ prevista ganham destaque. Turma semipresencial/EAD mostra TA/dia próprio e as fases.

**Por que P1:** é a tela que substitui a aba CRONOS no dia a dia; sem ela nada mais tem onde aparecer.
**Teste independente:** com o previsto da C-Ap-HN 2027 gravado (importado ou digitado), a grade reproduz a aba `CRONOS Ap-HN`
linha a linha e semana a semana — 18 disciplinas (I a XVIII), 1.145 TA de disciplinas, TOTAL GERAL 45 em toda semana letiva
(43 na de 06/12), META 45, semanas «---» em 31/05 e 13/12 (medido na planilha em 08/12/2026).

**Aceite:**
1. **Dado** o previsto gravado da turma, **quando** a tela abre, **então** cada célula mostra o TA da semana e cada linha a CH
   prevista, a distribuída (soma das semanas), SITUAÇÃO = CORRETO se iguais e ATENÇÃO se não, e a restante = prevista − distribuída.
2. **Dado** um TOTAL GERAL diferente da META na semana, **quando** a tela abre, **então** a célula do TOTAL GERAL daquela semana
   recebe o destaque da legenda («TOTAL GERAL ≠ meta»), e a legenda está visível na tela e no papel.
3. **Dado** o Admin, **quando** ele edita uma célula do previsto na própria grade, **então** os totais da linha, da semana, do
   TOTAL GERAL e a SITUAÇÃO recalculam na hora e a gravação deixa rastro (quem, quando, valor anterior).
4. **Dado** uma turma sem previsto (C-ESP-GAN/IALA, C-ApA, «a definir», turmas de 2026), **quando** a tela abre em Previsto,
   **então** mostra o aviso «Esta turma não tem cronograma previsto» e oferece o Executado.

### US2 — EXECUTADO e COMPARAÇÃO por turma — P1

O mesmo módulo alterna **Previsto | Executado | Comparação**. Em Executado, cada célula é o que foi **registrado nos DSA** da turma
(aulas, avaliações e sessões, vistas, TA fora do DSA, atividade que conta como TA da disciplina; LP e feriados; TR; AD;
extraclasse), somado por semana de **segunda a sábado** e atribuído ao instrutor que **ministrou**; semanas futuras em branco; só
leitura. Em Comparação, cada célula mostra `previsto/executado` com o desvio destacado por semana (`RN-CRONOS-03`), e as colunas da
direita trazem a CH executada até a data e o saldo.

**Teste independente:** numa turma com aulas lançadas em duas semanas, Executado mostra os TA dessas duas semanas por disciplina
e por instrutor, zero nas outras passadas e branco nas futuras; Comparação marca atenção numa semana cujo total fecha mas duas
disciplinas divergem em sentidos opostos.

**Aceite:**
1. **Dado** aulas salvas e publicadas (só o que `salvo` conta, RP-*), **quando** abre Executado, **então** a célula soma os TA das
   aulas da disciplina na semana; rascunho **não** conta.
2. **Dado** uma aula com dois instrutores (RD-9), **quando** abre o executado por instrutor, **então** cada um recebe os TA
   inteiros, e a linha da disciplina na turma conta a aula **uma vez** (emenda da `RN-INST-04`).
3. **Dado** um feriado de dia inteiro na semana, **quando** abre Executado, **então** a linha FERIADOS mostra TA/dia × dias
   bloqueados, e a META da semana desconta esses dias (`RF-CRONOS-06`).
4. **Dado** Comparação, **quando** uma semana tem previsto 10 e executado 7, **então** a célula mostra `10/7` com o desvio (−3) e o
   tom de atenção; previsto = executado sai no tom neutro.

### US3 — Cronograma por instrutor (espelho da CARGA POR INSTRUTOR) — P2

**Cronograma → Por instrutor**: uma linha por instrutor com o total de TA da semana somando todas as turmas do ano, subitens
«↳ disciplina – curso» expansíveis (+/− por instrutor; expandir/recolher todos), ordem por posto/graduação (`RN-ANT-01`, a
antiguidade do sistema), coletivos (LHFC – todos os instrutores, Orientadores) no fim, coluna TOTAL. O total semanal é colorido
por faixa — 1–4, 5–9, 10–15, 16–20 (acima do limite geral de 15), >20 — com legenda. Ao escolher um instrutor, o cronograma dele
com todas as disciplinas de todas as turmas, semana a semana, com totais. As disciplinas sem instrutor definido ficam numa lista à
parte («sem instrutor»), como na aba PREMISSAS. Alterna Previsto | Executado | Comparação.

**Teste independente:** com o previsto de duas turmas importado, o total da semana de um instrutor que dá aula nas duas é a soma
dos subitens, e um instrutor com 16 TA numa semana sai na faixa «16–20».

**Aceite:**
1. **Dado** o previsto gravado, **quando** abre a visão geral, **então** cada linha-mãe soma os subitens da semana e a coluna TOTAL
   soma o ano; a ordem é a de antiguidade e os coletivos vêm por último.
2. **Dado** o limite geral (dado em parâmetro, 15 por padrão — regra 8), **quando** o total passa dele, **então** a célula sai nas
   faixas «16–20» ou «>20», e a legenda nomeia as cinco faixas.
3. **Dado** uma disciplina do previsto sem instrutor, **quando** abre a visão, **então** ela aparece em «Disciplinas sem
   instrutor» (turma, disciplina, CH) e **não** entra em nenhuma linha de instrutor.

### US4 — Cronograma por disciplina — P3

**Cronograma → Por disciplina**: escolhida a disciplina (pelo nome, agrupando as linhagens dela em todos os cursos), uma linha por
turma/curso em que ela ocorre no ano — carga semanal, instrutor, CH prevista/distribuída —, com o cabeçalho semanal do ano
inteiro. Serve a Meteorologia, Oceanografia, TFM e as demais que aparecem em vários cursos. Alterna Previsto | Executado | Comparação.

**Aceite:**
1. **Dado** «Meteorologia» prevista em três turmas, **quando** a tela abre, **então** há três linhas, cada uma com os TA nas
   semanas da própria turma e vazio fora delas.

### US5 — Calendário PROENS (Calendário + Datas dos cursos) — P2

**Cronograma → Calendário PROENS**: grade anual por semana (do primeiro ao último dia letivo do ano — em 2027, 04/01 a 17/12),
turmas agrupadas por classificação com contagem («CURSOS REGULARES · 5», «CURSOS EXPEDITOS · 7»…), coluna PERÍODO, barra colorida
por categoria nas semanas da turma, legenda; turma «A definir» (sem datas) aparece sem barra. Abaixo, a lista «Datas dos cursos»
com filtro por coluna (classificação, curso, turma, início, fim). **As datas vêm das turmas do sistema**, nunca da planilha.

**Aceite:**
1. **Dado** as 29 turmas de 2027 do sistema (medido na cópia `remoto-20261207-190003.sql`), **quando** a tela abre em 2027,
   **então** cada uma está no grupo da sua classificação, com a barra do primeiro ao último dia e o período em `DD/MM – DD/MM`.
2. **Dado** a C-Exp-BATI T2 2027 sem datas, **quando** a tela abre, **então** ela aparece com «A definir» e sem barra.
3. **Dado** a importação do PROENS v10, **quando** termina, **então** a lista de divergências nomeia cada turma cuja data difere
   (ex.: C-Espc-HN — PROENS 17/11, sistema 12/11; EST-QF-APHID — PROENS 07–18/06, sistema 05–16/07) e cada turma do PROENS sem par
   no sistema (C-Ap-FR 2027, C-Espc-FR 2027, CURSO IALA à parte). **Nada muda nas turmas.**

### US6 — Alocação por sala — P2

**Cronograma → Salas**: uma linha por sala, célula com o nome da turma colorida pela categoria; vazio = livre. Quadro
«Disponibilidade das salas» com o nº de semanas livres e as faixas LIVRE. O Admin cadastra a alocação **turma × sala × período**
(a turma pode trocar de sala no meio); a carga inicial vem da aba *Alocação por sala* do PROENS v10. Duas turmas na mesma sala na
mesma semana: **alerta, não bloqueio** («C-ESP-GAN / IALA» no Lab. Informática é o caso real). As salas já existem no cadastro
(`Administração → Salas`, 14 no remoto, inclusive as 8 da planilha — C-2); não há cadastro novo de sala neste épico.

**Aceite:**
1. **Dado** a alocação importada do PROENS, **quando** a tela abre, **então** cada sala mostra as turmas nas semanas do período
   alocado e o quadro conta as semanas livres (Lab. Informática: 42 na planilha).
2. **Dado** duas alocações da mesma sala com semanas em comum, **quando** a tela abre, **então** a célula mostra as duas turmas com
   o tom de alerta, e o sininho/avisos do módulo lista o conflito; a gravação **não** é recusada.
3. **Dado** uma turma sem alocação, **quando** a tela abre, **então** ela aparece na lista «Turmas sem sala», com a sala padrão
   da ficha (`sala_alocada`) como sugestão.

### US7 — Importação do CRONOS (e do PROENS) com prévia e pendências — ⛔ RETIRADA em 08/12/2026 (D-E1)

> **Retirada pela emenda de 08/12/2026** (§0.1): não há importação pela tela. O 2027 entra por lançamento único (D-E2), e as
> turmas novas ganham cronograma pela US9. O texto abaixo fica como registro do que foi especificado e não será entregue.

### US9 — Criar e excluir o cronograma da turma — P1 (emenda de 08/12/2026)

Na aba *Por turma*, a turma sem previsto mostra o botão **Criar cronograma** (Admin). O diálogo oferece *a partir do currículo*
ou *copiar de outra turma do mesmo curso*. Com previsto, a barra da grade traz **Excluir o cronograma**, com confirmação.

**Aceite:** (1) criar do currículo grava uma linha por disciplina do currículo da turma, com a CH prevista, e as cinco linhas não
letivas, **sem célula**; (2) copiar leva a carga semana k → semana k, avisa o que não coube e o que cai em semana com feriado,
e não traz disciplina ausente do currículo novo; (3) excluir deixa as linhas inativas e o botão de criar volta.

### US10 — Edição completa do previsto — P1 (emenda de 08/12/2026)

O Admin clica no nome de uma linha e a barra dela oferece *Editar*, *Dividir em subitens* / *Juntar os subitens* e *Retirar*; a
barra da grade oferece *Incluir linha* e *Semana especial*. **Aceite:** dividir em duas partes e juntar de volta deixa a soma
de cada semana igual à de antes, conferida no banco; dividir por instrutor liga o subitem à designação da ficha; deixar o subitem
«a definir» tira a designação da ficha (se ninguém mais a usa) e escolher de novo a reativa — conferido no banco (D-E11, D-E16).

### (Registro da US7 retirada)

O Admin, em **Cronograma → Importar**, envia o arquivo CRONOS (`.xlsx`). O sistema casa cada aba com uma turma de 2027 do sistema,
cada linha de disciplina com a disciplina do currículo da turma, cada texto da coluna INSTRUTOR com um instrutor do cadastro
(«CC <sobrenome>», «Prof <primeiro nome>», «CMG (RM1) <sobrenome>»); coletivo (LHFC, Orientadores) vira **responsável coletivo**, sem cadastro.
Antes de gravar, mostra a **prévia das diferenças** (o que entra, o que muda, o que sai — a mesma lógica da prévia do DSA) e a lista
de **pendências** (turma, disciplina ou instrutor sem par; CH do CRONOS ≠ CH do currículo), **sem travar a importação**: disciplina
com instrutor em branco entra como «a definir». As linhas especiais (LP, FE, TR, AD, palestras, visitas, monitoria, DOEP,
extraclasse) entram como linhas do previsto, não como disciplina. Reimportar uma versão nova substitui o previsto importado da
turma, depois da prévia. O mesmo lugar recebe o PROENS (`.xlsx`): a aba *Datas dos cursos* só produz a lista de divergências (US5);
a aba *Alocação por sala* carrega as alocações (US6). **A importação não toca em DSA, turmas nem currículos.**

**Aceite:**
1. **Dado** o CRONOS v13, **quando** o Admin envia, **então** a prévia lista as 21 abas CRONOS: as casadas (turma, nº de linhas,
   total de TA) e as sem par (ex.: `CRONOS Ap-FR` e `CRONOS Espc-FR` — não há C-Ap-FR 2027 nem C-Espc-FR 2027 no sistema).
2. **Dado** «CC <sobrenome>» na coluna INSTRUTOR e dois CC com esse sobrenome no cadastro, **quando** a prévia é montada, **então** o
   texto vai para pendências com os candidatos, e a linha entra «a definir» até o Admin escolher; a escolha é lembrada para a
   próxima importação (de-para guardado no banco, não no repositório).
3. **Dado** uma disciplina do CRONOS com CH 70 e o currículo da turma com 92, **quando** a prévia é montada, **então** a pendência
   «CH do CRONOS ≠ CH do currículo» nomeia turma, disciplina e os dois números, e a linha entra com a CH do CRONOS como prevista.
4. **Dado** a confirmação da prévia, **quando** grava, **então** nenhuma linha de `registros_aula`, `turmas`, `disciplinas` ou
   `curriculos` muda (impressão digital antes = depois), e a importação fica registrada (arquivo, versão, quem, quando, resumo).

### US8 — Impressão — P2

Cada visão imprime em **A4 ou A3 paisagem**, com legenda e cabeçalho (turma, instrutor, disciplina ou sala), por rota `/print/*`
própria, sem a casca da aplicação, com quebra de página controlada e as cores da legenda preservadas (o número vai no texto da
célula, nunca só na cor).

### Casos de borda

- Turma sem período (`data_inicio`/`data_termino` nulos): não tem grade; aparece «A definir» no Calendário e fora das demais visões.
- Turma arquivada: fora das listas (RT-8), mas o executado dela conta na visão por instrutor do ano.
- Semana com feriado de dia inteiro **e** aula lançada no mesmo dia (dado real possível): o executado mostra os dois; o alerta do
  DSA é que trata a incoerência — o cronograma só exibe.
- Instrutor inativo com previsto gravado: continua na linha dele (o passado não é reescrito), marcado «inativo».
- Reimportação que remove uma disciplina editada à mão pelo Admin: a prévia marca «sai» e exige confirmação explícita; o valor
  anterior fica na trilha.
- Célula do CRONOS com texto em vez de número («q» em `CRONOS Ap-HN`!X17): entra como pendência «texto na célula de carga» e a
  célula fica vazia.
- Duas abas CRONOS para a mesma turma do sistema: a segunda vai para pendências e não é importada.
- Semana da turma que ultrapassa o ano letivo (turma de 2027 terminando em 2028): a grade segue as semanas da turma; o Calendário
  corta no último dia letivo do ano.

## 2. Requisitos funcionais

**Previsto (dado):**
- **FR-001** O sistema MUST guardar o cronograma previsto por turma como linhas (disciplina, subitem de disciplina por
  instrutor/parte, LP, feriados, TR, administração, palestra/visita/monitoria/DOEP/extraclasse, semana especial) e células por
  semana (segunda-feira da semana, TA inteiro ≥ 0), com a ordem da planilha, o instrutor (do cadastro ou coletivo ou «a definir»)
  e a CH prevista da linha.
- **FR-002** Toda gravação do previsto (importação ou edição) MUST deixar trilha só de acréscimo: quem, quando, origem (arquivo
  e versão, ou «edição na grade»), valor anterior e novo. Nada é apagado: reimportar inativa o que saiu.
- **FR-003** Só o Admin MUST poder editar o previsto, importar e cadastrar alocação de sala; quem lê turmas lê todas as visões
  (inclusive o perfil `visualizacao`). A visão de salas segue a mesma leitura — emenda ao `RF-CRONOS-09` (decisão C-10, nominal
  no pedido: «Visualização: vê tudo»).
- **FR-004** A edição na grade MUST recalcular na hora totais de linha, de semana, TOTAL GERAL, SITUAÇÃO e restante, e gravar
  por célula.

**Executado (cálculo):**
- **FR-005** O executado MUST ser calculado só do que foi lançado e **salvo** nos DSA (`RN-CRONOS-01`, RP-*): aulas (com UE ou
  sem), avaliações, sessões e vistas, TA fora do DSA e atividade que conta como TA da disciplina — na linha da disciplina; LP,
  feriados e dias parados — nas linhas de reserva; atividades por categoria normativa TR, TAD (AD) e AEC (extraclasse, por tipo)
  — nas linhas correspondentes (`RN-CRONOS-02`); Estudo Individual **fora** da soma, totalizado à parte (`RF-CRONOS-04`).
- **FR-006** A semana do executado MUST ir de segunda a sábado; semanas depois de hoje ficam em branco; a semana corrente mostra
  o que já foi lançado.
- **FR-007** O executado por instrutor MUST atribuir os TA a quem ministrou (instrutor da aula e cada instrutor adicional, cada um
  com os TA inteiros), nunca à atribuição planejada.
- **FR-008** A META da semana MUST ser dias letivos da turma na semana × TA/dia do regime vigente da turma na semana (regime de
  horário da turma; EAD pelo limite diário EAD; semipresencial pela etapa presencial), descontando feriado de dia inteiro e dia
  parado de dia inteiro (`RF-CRONOS-06`, `RF-CRONOS-07`). Semana sem aula (faixa rotulada) tem META 0 e mostra o rótulo.

**Comparação:**
- **FR-009** A comparação MUST ser por semana e por linha (`RN-CRONOS-03`): célula `previsto/executado`, desvio = executado −
  previsto, tom de atenção quando ≠ 0 em semana passada; colunas CH executada até hoje e saldo (prevista − executada).

**Visões:**
- **FR-010** Por turma: as colunas, linhas, cabeçalho de quatro linhas, legenda e cores da aba CRONOS (§1 US1); seletor de turma
  canônico; ano do cabeçalho do sistema (RT-6); a turma e a alternância na URL.
- **FR-011** Por instrutor: visão geral com linha-mãe e subitens expansíveis, ordem por antiguidade, coletivos no fim, coluna
  TOTAL, faixas de cor do total semanal com o limite geral vindo de parâmetro (15 por padrão), lista «sem instrutor»; e o
  cronograma de um instrutor com todas as disciplinas de todas as turmas.
- **FR-012** Por disciplina: seletor de disciplina pelo nome (todas as linhagens), uma linha por turma do ano.
- **FR-013** Calendário PROENS: grade anual por semana, grupos por classificação na ordem canônica (`ordem-de-cursos`) com
  contagem, PERÍODO, barra por categoria, legenda, «A definir» sem barra; lista «Datas dos cursos» com filtro por coluna; datas das
  turmas do sistema.
- **FR-014** Alocação por sala: cadastro turma × sala × período (Admin), grade anual por sala, quadro de disponibilidade,
  sobreposição como **alerta** (`RN-CONF-01`, `RN-DEG-02`), nunca bloqueio; EAD/ambiente virtual não ocupa sala física.
- **FR-015** Toda visão MUST distinguir «não há» de «você não vê» no estado vazio (gotcha 4) e degradar com aviso quando faltar
  insumo (turma sem período, sem regime, sem previsto — `RN-DEG-01`).

**Importação** — ⛔ **FR-016 a FR-019 e FR-021 RETIRADOS em 08/12/2026 (D-E1)**; o FR-020 continua valendo para o lançamento
único, com a exceção nominal das datas de turma (D-E7). Os requisitos que entram no lugar são os FR-023 a FR-026 (§0.1).
- **FR-016** O Admin MUST poder enviar o arquivo CRONOS (`.xlsx`) e o PROENS (`.xlsx`); o sistema MUST ler as abas CRONOS (cabeçalho
  de 4 linhas, colunas de semana até a coluna «CARGA HORÁRIA PREVISTA», linhas até META/legenda), a aba CARGA POR INSTRUTOR **só
  para conferir** (os totais por instrutor recalculados têm de bater com os dela — pendência quando não batem), a aba PREMISSAS
  **não** (texto), a aba *Datas dos cursos* e a aba *Alocação por sala*.
- **FR-017** O casamento MUST ser: aba ↔ turma de 2027 pela sigla do curso e o número da turma; linha ↔ disciplina do currículo da
  turma pelo código romano/oficial quando houver e, se não, pelo nome normalizado tolerante a abreviação; texto INSTRUTOR ↔ instrutor
  por de-para guardado no banco e, na primeira vez, por posto + nome de guerra/último sobrenome normalizado; «LHFC …», «Orientadores»
  e textos sem posto que não casem viram responsável coletivo quando a linha é de fim de curso/orientação, e pendência nos demais.
- **FR-018** O que não casar (turma, disciplina, instrutor, célula com texto, CH ≠ currículo, total de instrutor ≠ CARGA POR
  INSTRUTOR, aba duplicada) MUST ir para a lista de pendências da importação, por turma, **sem travar**; a linha entra «a definir».
- **FR-019** A prévia MUST mostrar, por turma, o que entra, o que muda (célula a célula, com antes → depois) e o que sai, e exigir
  confirmação antes de gravar; a gravação é tudo ou nada por turma.
- **FR-020** A importação MUST NOT escrever em `registros_aula`, `avaliacoes`, `atividades_nao_letivas`, `turmas`, `disciplinas`,
  `curriculos`, `instrutores` nem no calendário; a aba *Datas dos cursos* só gera a lista de divergências.
- **FR-021** As pendências MUST poder ser resolvidas pelo Admin na tela (escolher a turma, a disciplina, o instrutor; marcar «sem
  objeto»), e a resolução de instrutor MUST valer para as próximas importações.

**Impressão:**
- **FR-022** Cada visão MUST ter rota `/print/cronograma/<visão>` em A4 ou A3 paisagem (escolha na URL), com cabeçalho, legenda,
  cores da legenda e o número em toda célula colorida.

**Fora do escopo (declarado):** Gantt; motor preditivo/geração automática; `RF-CRONOS-08`; granularidade mês/trimestre/semestre/
ano; exportação `.xlsx`/CSV (backlog — decisão C-11); escrita nas planilhas do Drive; cadastro de sala (já existe); reserva de
sala como recurso (`RF-CRONOS-10`); sincronização com planilha de controle; qualquer mudança no DSA.

### Entidades

- **Linha do previsto**: turma, tipo (disciplina | subitem | LP | feriados | TR | administracao | extraclasse | semana_especial),
  disciplina do currículo (opcional), rótulo (como na planilha), parte (em sala/Prática/RECON), instrutor do cadastro (opcional),
  responsável coletivo (texto, opcional), «a definir», CH prevista, ordem, situação (ativa/inativa), origem (importação ou edição).
- **Célula do previsto**: linha, segunda-feira da semana, TA.
- **Semana rotulada**: turma, segunda-feira, rótulo (TREINAMENTO CIAA, RECON, LHFC, ENCERRAMENTO E FORMATURA), conta na numeração?
- **Importação**: arquivo (nome, versão, resumo md5), quem, quando, tipo (CRONOS | PROENS), resumo (abas casadas, linhas, TA),
  pendências (lista com situação).
- **De-para de instrutor**: texto da planilha → instrutor do cadastro (ou coletivo), quem decidiu, quando.
- **Alocação de sala**: turma, sala (do cadastro de salas), início, fim, origem (PROENS | tela), situação.
- **Trilha do previsto**: linha/célula, antes, depois, autor, instante, importação (opcional) — só de acréscimo.
- **Executado** (derivado, não gravado): turma × linha × semana, do que está salvo nos DSA.

## 3. Critérios de sucesso

- **SC-001** A grade Previsto da C-Ap-HN 2027 reproduz a aba `CRONOS Ap-HN` do v13: 18 linhas de disciplina, 4 subitens em I,
  TOTAL DAS DISCIPLINAS 1.145, TOTAL GERAL 1.348, META 45 por semana letiva, duas faixas «---» — conferido célula a célula por
  teste sobre o arquivo (fora do git, no local) e à vista por Bernardo.
- **SC-002** A importação do v13 inteiro termina com a prévia em menos de 30 segundos e lista toda aba sem par e toda disciplina
  ou instrutor sem par; nenhuma linha de DSA, turma, disciplina, currículo ou instrutor muda (impressão digital igual).
- **SC-003** Reimportar o mesmo arquivo dá **zero** mudança na prévia (idempotência).
- **SC-004** O executado por semana de uma turma fecha com a CH executada da ficha da turma até a mesma data (mesma base,
  `vw_chd_por_fato`), para toda turma com lançamento — provado por teste sobre a base carregada.
- **SC-005** O total semanal de cada instrutor na visão por instrutor é igual à soma dos subitens dele, e os totais recalculados
  do v13 batem com a aba CARGA POR INSTRUTOR nas linhas com instrutor casado — a diferença vira pendência nomeada.
- **SC-006** O Calendário PROENS mostra as 29 turmas de 2027 do sistema nos 5 grupos, e a lista de divergências com o PROENS v10
  nomeia cada diferença de data e cada turma sem par.
- **SC-007** A alocação por sala importada reproduz a aba *Alocação por sala* (8 salas, as turmas nas semanas) e conta as semanas
  livres iguais às do quadro da planilha (Sala 01: 18; Sala 04: 20; Sala 06: 26; Lab. Informática: 42).
- **SC-008** Toda visão imprime em A4 e A3 paisagem com legenda e cabeçalho, e o número está no texto de toda célula colorida.
- **SC-009** Uma segunda implementação da distribuição semanal **não existe** (`RN-DIST-01`): o módulo novo não calcula
  distribuição — lê o previsto gravado e soma o executado.

## 4. Decisões adotadas por padrão (Clarifications — Bernardo confere no fim)

- **C-1** · **As fontes ficam em `docs/fontes/2027/`, fora do git** (`.gitignore`): o repositório é público e as planilhas trazem
  nome de instrutor por disciplina (regra do repositório público; memória de 22/09/2026). Alternativa: versionar — rejeitada.
- **C-2** · **Nenhum cadastro de sala**: as 8 salas da planilha já existem em `config_listas` (`salas`), medidas na cópia
  `remoto-20261207-190003.sql` (14 salas, inclusive «Sala 05», «Sala 00», «H11», «H36», «H38» e «Biblioteca»); «EAD (Moodle)» é
  `Moodle` e «Lab. Informática» é `Laboratório de Informática` (de-para fixo na importação).
- **C-3** · **O previsto vive em tabelas novas do cronograma**, não em `planejamento_anual` (0 linhas; é a tabela do motor
  preditivo, com `versao`/`status_previa`/`tempos_alocados_motor`, que ficam fora do escopo). Alternativa: estender
  `planejamento_anual` com colunas — rejeitada para não misturar o motor com o previsto da Divisão.
- **C-4** · **A semana é a ISO (segunda a domingo)** como no DSA e na `RN-DIST-01`; a planilha mostra seg–sex no cabeçalho e o
  executado soma seg–sáb (o domingo não tem aula). A numeração da semana no cronograma é a **da planilha** quando importada (as
  semanas «---» não contam) e a do DSA (`semanaDoCurso`, D-COR-1) quando não há previsto. ⚠️ São duas numerações possíveis para a
  mesma turma; registrado como `PEND-035-1`, para Bernardo decidir se o DSA passa a pular as semanas especiais.
- **C-5** · **Mapeamento das linhas especiais para o executado:** LP = dias parados/feriados cujo tipo é LP; FERIADOS = feriados
  (`impacto = dia_inteiro`) e paradas de outros tipos; TR = atividades `TR`; AD = atividades `TAD`; extraclasse = atividades `AEC`
  por tipo (palestra por sigla quando o nome casa, senão «EXTRA-CLASSE»); Estudo Individual à parte. O valor em TA de LP/feriado é
  TA/dia do regime da turma × dias (a planilha faz o mesmo: 9 por dia no Ap-HN).
- **C-6** · **Semipresencial/EAD:** TA/dia da fase presencial pelo regime da turma e da fase a distância por `limite_diario_ead_horas`
  do regime do curso; as fases são as da ficha (`inicio/termino_etapa_presencial`). Sem etapa cadastrada: aviso e tudo presencial.
- **C-7** · **Importação pela tela, com o arquivo `.xlsx` lido pelo próprio sistema** (sem pacote novo; o repositório já escreve
  `.xlsx` sem pacote em `lib/planilha/`, e a leitura usa o mesmo ZIP/XML). Alternativa: script Python gerando JSON — rejeitada,
  porque Bernardo reimporta versões novas pela tela.
- **C-8** · **Casamento de instrutor:** de-para no **banco** (não no git — nome é dado pessoal); primeira tentativa por posto +
  nome de guerra, depois posto + último sobrenome; **ambíguo é pendência** (medido na cópia do remoto: um «CC <sobrenome>» da
  planilha casa dois CC do cadastro — um com o sobrenome como nome de guerra e outro com ele no nome completo). O texto sem posto
  («Prof <primeiro nome>», «Profª <primeiro nome>») casa por primeiro nome entre os civis; ambíguo é pendência.
- **C-9** · **Casamento de disciplina:** código romano (coluna CÓD.) quando a turma segue currículo com romanos; senão nome
  normalizado (sem acento, caixa, pontuação, «INFO.» ≈ «INFORMÁTICA») contra nome, nome no DSA e código; a CH do CRONOS prevalece
  como CH **prevista do cronograma** e a diferença é pendência (o currículo não muda — item IMPORTAÇÃO do pedido).
- **C-10** · **Perfis:** leitura de todas as visões para quem lê turmas (os nove perfis têm `turmas:ler`), inclusive salas —
  emenda ao `RF-CRONOS-09` (que restringia salas a Admin, Encarregado e Ajudante), nominal no pedido. Escrita só do Admin, por
  recurso `cronograma` (`editar`) na matriz, com a RLS no banco.
- **C-11** · **Exportação `.xlsx` vai para o backlog** (`PEND-035-2`): reproduzir cinco layouts com cor por célula e fórmulas é
  custo alto; a impressão atende o pedido («senão, só impressão»).
- **C-12** · **O limite geral de 15 TA/semana por instrutor é parâmetro** (`cronograma.limite_semanal_instrutor`, 15), regra 8;
  as faixas 1–4, 5–9, 10–15, 16–20, >20 são as do pedido e o limite recorta a terceira e a quarta.
- **C-13** · **Reimportação substitui o previsto importado da turma, depois da prévia**, inativando o que saiu e gravando o que
  mudou; célula editada à mão e depois reimportada aparece na prévia como «muda» e exige confirmação. O previsto de turma **não**
  presente no arquivo não é tocado.
- **C-14** · **Linha «TOTAL DAS DISCIPLINAS», «TOTAL RESERVA», «TOTAL ADMINISTRAÇÃO», «TOTAL EXTRA-CLASSE», «TOTAL GERAL» e
  «META» não são gravadas** — são calculadas; a META vem do calendário e do regime (FR-008), e a importação confere a META da
  planilha com a calculada (diferença é pendência, informativa).
- **C-15** · **Semana especial** é linha do previsto (tipo `semana_especial`, com rótulo e as semanas), importada do texto da
  célula mesclada; o Admin pode criar/mudar pela grade.
- **C-16** · **Turmas de 2026 e sem previsto** mostram só o Executado, com aviso; a alternância fica em Executado.
- **C-17** · **Alocação por sala importada do PROENS**: cada célula colorida vira um período contínuo (semanas consecutivas da
  mesma turma); «C-ESP-GAN / IALA» vira duas alocações (C-Esp-GAN-IALA 2027 nas 4 semanas; CURSO IALA sem turma no sistema →
  pendência). «C-EXP-OBS-ME-PR» casa C-Exp-Obs-ME; «C-ApA-OcOp-PR-SP» em duas semanas distintas casa T1 e T2 pela data.
- **C-18** · **Cores:** tokens do tema (`@theme`), um por papel da legenda (disciplina, linha-mãe, semana especial, reserva,
  administração, extraclasse, sem aula, encerramento, texto a verificar, fecha, não fecha; e as 5 faixas do instrutor; e as 5
  categorias de curso), nos dois temas e auditados em contraste (I-4c); nunca a cor literal da planilha.
- **C-19** · **Ordem dos instrutores** pela antiguidade do sistema (`RN-ANT-01`, `ordenarPorAntiguidade`), nunca por texto.
- **C-20** · **Executado por instrutor em atividade** (TR/AD/extraclasse): pelo `instrutor_id` da atividade; sem instrutor, só na
  linha da turma.
- **C-21** · **Ano:** o seletor do cabeçalho (RT-6); as turmas do ano são as com `ano_letivo` = ano; a grade do Calendário vai do
  primeiro ao último dia letivo (menor início e maior término das turmas do ano; em 2027, 04/01–17/12 vem do PROENS e do CAHO).

## 5. Pressupostos

- CAHO 2027, C-Ap-HN 2027 e C-Ap-FR 2027 seguem o **Currículo 3** (vigência 2027); C-Espc-HN 2027 e C-Espc-FR 2027 o Currículo 1
  (conferido por Bernardo Villas Boas em produção em 08/12/2026, e medido na cópia `remoto-20261208-080650.sql`). O casamento das
  disciplinas usa o currículo **da turma** no dia da importação; se a turma trocar de currículo depois, a reimportação o refaz.
  ⚠️ A primeira rodada do ensaio (cópia `remoto-20261207-190003.sql`, desatualizada) dizia o contrário — ficou registrado em
  `ensaio-da-importacao.md`.
- C-Ap-FR 2027 e C-Espc-FR 2027 **existem** no sistema (mesma cópia): as 21 abas do v13 casam turma.
- O CRONOS v13 é a versão de referência; versões novas vêm pela mesma importação.
- `nome_guerra` está preenchido em 37 dos 180 instrutores ativos (medido): o casamento por sobrenome é o caminho comum, e as
  pendências de instrutor da primeira importação serão muitas — é esperado, e a tela de resolução existe por isso.

## 6. O que fica registrado, não corrigido (regras 1 e 3)

- O documento 06 e o 42 continuam prevendo Gantt e motor; não são emendados neste épico (texto de referência histórica); o `CLAUDE.md`
  e o plano de correções registram a mudança de escopo.
- A planilha v13 traz pontos abertos («PONTOS PARA VOCÊ DECIDIR/CONFIRMAR») que são decisão de Bernardo e viram pendências da
  importação quando afetam o casamento; o sistema não os resolve.
- O PROENS v10 e o sistema divergem em datas de turma (US5): só listado.
