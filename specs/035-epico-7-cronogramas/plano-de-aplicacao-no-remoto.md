# Aplicação no remoto — Épico 7 (spec 035)

Migration `20261208044147_cronograma_previsto_e_salas.sql` — **só acrescenta** (3 tipos, 6 sequências e geradores, 7 tabelas,
1 view, 1 RPC, 2 recursos na matriz, 1 parâmetro; regra 9.4, emenda de 19/10/2026): segue com o rito completo, sem parar.
Nenhuma tabela, view ou função existente muda. Datas e horas locais de 08/12/2026.

## 1. A aplicação

Aplicada em **08/12/2026, das 04:33 às 04:36 (hora local)**, depois do CI verde nos três blocos sobre `352ac19` (run
`48007485828`). Tudo abaixo foi medido na hora, só por leitura (`supabase migration list --linked`, `supabase db query
--linked` com `conferir-remoto.sql` e `scripts/provas/impressao_digital_do_esquema.sql`).

| Passo | Resultado |
|---|---|
| Backup (`--somente-copia`) | **`remoto-20261208-043304.sql`** (5.686 KB, fora do git) — tirado imediatamente antes do push |
| Dry-run | listou **só** `20261208044147_cronograma_previsto_e_salas.sql` |
| `supabase db push --linked` | saída **0**, com a aprovação de Bernardo no pedido de permissão |
| Migrations | **107 e 107**, nenhuma só de um lado; a última, `20261208044147`, dos dois |
| Impressão digital do esquema | **3.200 objetos, `e0ac43a7…`, igual nos dois bancos** (antes da migration: `da3197bf…`, 2.929). ⚠️ A primeira medida local foi `6417aa20…`: a versão em que só o `criar` do previsto tinha a condição de oferta — o CI a pegou pelo FR-017.5 (`105_curso_inativo.sql`) e a migration foi corrigida **antes** de ir ao remoto |
| `security_invoker` em `vw_cronograma_fatos_por_instrutor` | `security_invoker=true` |
| Policies de `DELETE` no catálogo | **0** |
| As 7 tabelas novas | **0** linhas em todas (`cronograma_importacoes`, `_linhas`, `_celulas`, `_alteracoes`, `_pendencias`, `_apelidos_de_instrutor`, `alocacoes_de_sala`); a matriz com `cronograma:ler` em **9** perfis e `cronograma:editar` em **1** (`admin`); o parâmetro `cronograma.limite_semanal_instrutor` = **15**; a RPC `gravar_previsto_da_turma` presente, `SECURITY INVOKER` |
| O que já existia | 59 turmas e 8 usuários — a migration não toca em linha nenhuma |
| Production | `/login` **200**; `/cronograma` e `/inicio` **307** para o login (Production serve a `main`, que ainda não tem a tela — a rota responde pelo redirecionamento da casca) |

## 2. Reversão

`reversao.sql` — **provada em 08/12/2026** numa base limpa (`pnpm db:reset:limpo`, que aplica a migration): dentro de uma
transação, a reversão inteira e a impressão digital, depois `rollback`. Medido: antes **3.200 objetos** (`6417aa20…` na
primeira versão da migration; `e0ac43a7…` na final — só as policies de escrita mudaram, e policy sai com a tabela); com a
reversão aplicada **2.929 objetos, `da3197bf…`** — a mesma impressão do remoto antes desta migration (Bloco 19); depois do
`rollback`, de volta a **3.200**. O bloco 0 recusa se houver qualquer linha nas sete tabelas (inclusive na trilha,
que é imutável): com dado, reverter é decisão de Bernardo.

## 3. O que NÃO faz parte deste rito

~~A importação do CRONOS v13 e do PROENS v10 é **pela tela** (aba *Importar*, Admin), depois do merge.~~ ⚠️ *Superado pela
emenda de 08/12/2026 (D-E1, D-E2): o previsto de 2027 entrou pelo lançamento único — §4.*

## 4. Segunda emenda (08/12/2026): a migration `20261208150444` e o lançamento único de 2027

Pedido de Bernardo Villas Boas de 08/12/2026 (spec §0.2): *"Pode carregar no remoto ao fim, sem nova parada, se o ensaio sair
limpo."* Aplicado em **08/12/2026, das 13:10 às 13:35 (hora local)**, depois do CI verde nos três blocos sobre `338e095` (run
`48095634641`: pgTAP 1.281 em 78 arquivos · RLS 517 + 1 pulado · ponta a ponta 654 + 7 pulados, sem instável).

**Ensaio** na cópia NOVA `remoto-20261208-123707.sql`, restaurada no local com a migration: 30 turmas (20 da planilha, 10 em branco
do currículo), 401 linhas, 1.262 células, 2 ajustes de data (EST-QF-APHID 2027), 26 alocações, **22** pendências (as 38 de
instrutor do ensaio anterior não vão mais ao banco — D-E13), **39** designações na ficha em 5 turmas, **6** subitens ligados à
designação; md5 de `registros_aula`, `disciplinas`, `curriculos` e `instrutor_disciplina` iguais antes e depois; a segunda
aplicação recusada (*"lancamento_recusado: uma das turmas já tem cronograma previsto"*).

| Passo | Resultado |
|---|---|
| Backup (`--somente-copia`) | **`remoto-20261208-131021.sql`** — tirado imediatamente antes do push; as 6 tabelas do cronograma com **0** linhas, e o conteúdo **idêntico** ao da cópia do ensaio (o `diff` dos dois retratos só acusa o token de `
estrict`) |
| Dry-run | listou **só** `20261208150444_cronograma_ligado_a_ficha.sql` |
| `supabase db push --linked` | saída **0**, com a aprovação de Bernardo no pedido de permissão |
| Migrations | **108 e 108**; a última, `20261208150444`, dos dois lados |
| Impressão digital do esquema | **3.170 objetos, `dd39b258…`, igual nos dois bancos** (antes: `e0ac43a7…`, 3.200) |
| Estrutura | a coluna `turma_disciplina_instrutor_id` presente; `instrutor_id` e `responsavel_coletivo` **ausentes**; `cronograma_apelidos_de_instrutor` **ausente**; o CHECK `crp_sem_pendencia_de_instrutor` e o gatilho `trg_crl_designacao_coerente` presentes; **0** policies de `DELETE` |
| O lançamento (`supabase db query --linked -f lancamento.sql`, uma transação com guardas) | aplicado; conferido só por leitura: **401** linhas e **1.262** células ativas, **6** subitens ligados, **26** alocações, **22** pendências (**0** de instrutor), **39** designações do lançamento e **200** ativas no total (eram **161** no backup), EST-QF-APHID 2027 em **07/06–18/06/2027**, **3.959** aulas (as mesmas do backup) e **59** turmas |
| Production | `/login` **200**; `/inicio` **307** para o login (Production serve a `main`, que não lê o cronograma) |

**Reversão** da migration: `reversao-ligado-a-ficha.sql`, **provada** numa base limpa — com ela 3.170 `dd39b258…`; revertida
3.200 `e0ac43a7…`. Com o lançamento aplicado, ela **recusa** (há subitem apontando designação): reverter exigiria antes decidir o
que fazer com o previsto lançado — decisão de Bernardo.

## 5. Terceira emenda (08/12/2026): `20261208185033`, `20261208185035`, o lançamento do previsto de 2026 e as datas de 2027

Pedido de Bernardo Villas Boas de 08/12/2026 (spec §0.3): *"Remoto pelo rito (cópia nova, ensaio, backup, aplicação, conferência);
pode aplicar sem nova parada se o ensaio sair limpo, EXCETO exclusão de dados (item 7), que só com meu ok."* O item 7 ficou **só
leitura** (nada a apagar — spec §6); o que foi ao remoto é o que segue.

**Ensaio** na cópia NOVA `remoto-20261208-152236.sql`, restaurada no local com as duas migrations: o previsto de 2026 para **12**
turmas (CAHO, C-Ap-FR, C-Ap-HN, C-Espc-FR, C-Espc-HN, C-ApA-AuxNav T1/T2, C-ApA-PCN T1/T2, C-ApA-PrevMe T1/T2 e
C-Exp-Metoc-OF-SP), **213** linhas (**17** semanas especiais), **1.348** células, **9.813** TA; grades sem turma: C-ApA-OcOp T1 e T2
(**canceladas** no sistema); as diferenças de CH e as linhas sem par em `relatorio-2026.json` (fora do repositório) e na spec §6;
`registros_aula` com o mesmo md5 antes e depois (**3.959** aulas); as datas das duas EST-QF EAD mudadas (PROC-MF 04/05–02/06 e
NAVFLU 18/10–29/10) com **todas** as células do previsto dentro do período novo; a segunda aplicação recusada
(*"lancamento_recusado: uma das turmas já tem cronograma previsto"*). Reversão das migrations **provada** numa base limpa
(`reversao-terceira-emenda.sql`): com elas **3.293** objetos `84f7c380…`; revertidas, **3.170** `dd39b258…` (a do §4) — ⚠️ a
impressão digital só voltou quando os corpos das cinco funções restauradas passaram a ser extraídos **literalmente** das migrations
de origem (a primeira redação, «copiada», dava 3.170 objetos com outro md5). pgTAP inteiro na base limpa: **1.302** asserções em
**79** arquivos, todas verdes (11 asserções de 127, 145, 146, 148 e 156 que codificavam a RC-6 anterior e a lista nominal do RP-8
foram atualizadas para a regra emendada — o caso que discrimina da D-E22).

| Passo | Resultado |
|---|---|
| CI | verde nos três blocos sobre `3a8bc57` (run `48160208575`, do PR): pgTAP **1.302** em 79 arquivos · RLS **523** + 1 pulado em 36 · ponta a ponta **655** passados, sem instável. ⚠️ O run do *push* do mesmo commit (`48160195568`) reprovou no bloco `banco` **antes de qualquer teste**: o Docker do runner não conseguiu criar a rede do contêiner (`failed to set up container network`) — infraestrutura, não código. Antes dele, dois commits reprovaram **por teste**: 6 casos de RLS e 11 asserções de pgTAP que codificavam a RC-6 anterior, e 6 casos de ponta a ponta (4 que esperavam o diálogo de justificativa, a barra da ficha com dois Excluir, e o `inicio.spec.ts:369` da `PEND-022-1`) — todos ajustados à regra emendada, nenhum por regra |
| Backup (`--somente-copia`) | **`remoto-20261208-182750.sql`** — tirado imediatamente antes do push |
| Dry-run | listou **só** `20261208185033_apoinst_eventos_exclusao_de_turma_e_curriculo.sql` e `20261208185035_apoinst_proens_2026_2027.sql` |
| `supabase db push --linked` | saída **0**, com a aprovação de Bernardo no pedido de permissão (08/12/2026, ~18:30, hora local) |
| Migrations | **110 e 110**; a última, `20261208185035`, dos dois lados |
| Impressão digital do esquema | **3.293 objetos, `84f7c380…`, igual nos dois bancos** (antes: `dd39b258…`, 3.170) |
| Estrutura | `vw_apoinst_eventos_execucao` com `security_invoker=true`; **0** policies de `DELETE` no catálogo inteiro; os **4** gatilhos das trilhas por linha; as **6** funções novas; `correcoes_de_curriculo.justificativa` nulável; matriz: `apoinst_eventos:editar` = admin, encarregado; `exclusao_de_turma_com_registros:editar` = admin; `correcao_de_curriculo:editar` = admin, encarregado, ajudante, **operador** |
| O catálogo das APOINST | **62** eventos (2026: **32** — 29 do item 6.4 + 3 apoios diversos do 6.5; 2027: **30** do Anexo C), **68** vínculos, **0** eventos sem turma, **28** com dia exato |
| O lançamento de 2026 (`supabase db query --linked -f lancamento-2026.sql`, uma transação com guardas) | aplicado, saída 0; conferido só por leitura: **213** linhas ativas (**17** semanas especiais), **1.348** células, **9.813** TA, **12** turmas — por turma, os mesmos números do ensaio (CAHO 2026 2.000 TA, C-Espc-FR/HN 1.470, C-Ap-FR/HN 1.400, PrevMe 365, PCN 325, AuxNav 268/269, Metoc-OF-SP 156); no total, **614** linhas e **2.610** células ativas; **3.959** aulas (as mesmas do backup) e **59** turmas |
| As datas de 2027 | EST-QF-PROC-MF-EAD 2027 em **04/05–02/06/2027** (células 03/05 a 31/05, alocação 03/05–06/06); EST-QF-NAVFLU-EAD 2027 em **18/10–29/10/2027** (células 18/10 e 25/10, alocação 18/10–31/10) — as células já estavam ali |
| Production | `/login` **200**; `/inicio` e `/cronograma` **307** para o login (Production serve a `main`, que não lê o cronograma) |
