# Tarefas — Spec 035 (Épico 7): Cronogramas

Ordem de dentro para fora (`lib/dominio` → validação → ações → telas → impressão), teste antes do código onde há regra. Um PR.
`[P]` = pode andar em paralelo com a vizinha.

## Fase 1 — leitura do `.xlsx` e domínio puro

> **Estado em 08/12/2026:** T001–T013, T015–T026 e T028–T029 feitas (T018 virou `app/(app)/cronograma/GradeDoCronograma.tsx`,
> folha de cliente da própria tela, e a edição de linha/semana especial ficou em diálogo dentro dela; T028 num arquivo só,
> `tests/e2e/cronograma.spec.ts`, com o xlsx sintético e a impressão; T029 coberta pela guarda existente
> `distribuicao-unica.test.ts`, que varre `lib/dominio/cronograma/`). T014 provada na base limpa; T027 e T030 **não feitas**
> (ver o relatório). T031: `pnpm verificar` (tipos, lint, formatação, unidade 3.422, build), pgTAP `158` (28) e RLS (7) verdes na
> base limpa; e2e `cronograma.spec.ts` 8 de 8 com 1 processo. T033: PR **#116** aberto em 08/12/2026. T032, T034 e T035: ver o
> relatório da entrega e `plano-de-aplicacao-no-remoto.md`.

- [x] T001 `lib/planilha/leitura.ts`: `lerXlsx(bytes)` (ZIP: diretório central, `inflateRawSync`; OOXML: workbook, rels, sharedStrings,
      worksheets com `<c>`, `<is>`, `<mergeCells>`), `dataDaSerie` (inversa de `serieDaData`), `colunaParaIndice`/`indiceParaColuna`.
      Teste `tests/unidade/planilha-leitura.test.ts`: ida e volta com `escreverXlsx` (texto, número, data, mescla, 3 abas), ZIP com
      entrada guardada sem compressão, texto com `&amp;` e `<r>` ricos; **e** o arquivo real quando `docs/fontes/2027/` existe
      (23 abas, A1 da `CRONOS Ap-HN`), `skip` nomeado sem ele.
- [ ] T002 `lib/dominio/cronograma/semanas.ts`: semanas da turma (ISO, `semanaIsoDe`/`datasDaSemanaIso`), cabeçalho de 4 linhas (MÊS,
      «dd–dd», segunda, número), numeração com «---» (importada) e a do DSA sem previsto, fases EAD/presencial. Teste.
- [ ] T003 [P] `grade.ts`: linhas + células + semanas + META → grade com totais, SITUAÇÃO, restante, linhas de total, META, papel de
      cor por célula; `edicao.ts`: recálculo local de uma célula editada. Teste com uma aba sintética na geometria do CRONOS
      (TOTAL GERAL ≠ META numa semana; distribuída ≠ prevista numa linha).
- [ ] T004 [P] `executado.ts`: fatos → células por linha e semana (seg–sáb), futuro em branco, LP/FE por TA/dia × dias, TR/AD/AEC por
      categoria, adicional inteiro no instrutor e uma vez na turma. Teste.
- [ ] T005 [P] `comparacao.ts` (`RN-CRONOS-03`: semana que diverge com total fechando marca atenção), teste nomeado.
- [ ] T006 [P] `por-instrutor.ts`: agregação por instrutor/coletivo, `ordenarPorAntiguidade`, coletivos no fim, faixas com limite
      por parâmetro, «sem instrutor». Teste (16 TA → faixa 4; limite 20 move a fronteira).
- [ ] T007 [P] `por-disciplina.ts` e `calendario-proens.ts` (grupos, barras, «A definir», divergências). Testes.
- [ ] T008 [P] `alocacao-de-salas.ts`: grade por sala, semanas livres e faixas LIVRE, sobreposição = alerta, «sem sala», virtual não
      ocupa. Teste (Lab. Informática sintético com 42 livres).
- [ ] T009 `importacao/cronos.ts` (aba → linhas/células/semanas especiais/pendências de célula), `importacao/proens.ts`,
      `importacao/casamento.ts` (turma, disciplina, instrutor: apelido → posto+guerra → posto+sobrenome → civil; ambíguo é
      pendência; coletivo), `importacao/previa.ts` (entra/muda/sai; idempotente). Testes com pastas sintéticas escritas por
      `escreverXlsx` (um C-Ap sintético com subitens e LHFC mesclado; um expedito com META; «q» numa célula) e o real quando existir.
- [ ] T010 Tokens de cor: 11 papéis da legenda + 5 faixas + 5 categorias em `app/globals.css` (dois temas), `I-4c` verde, auditoria de
      contraste atualizada; `lib/dominio/cronograma/cores.ts` com os nomes (sem cor literal).

## Fase 2 — banco

- [ ] T011 Migration `<ts>_cronograma_previsto_e_salas.sql` conforme `contracts/banco.md`; `pnpm db:tipos`; `carregar.avancar_sequencias`
      com as 6 sequências; `sequencias-apos-restaurar.test.ts` verde.
- [ ] T012 pgTAP `supabase/tests/158_cronograma.sql` (contrato) + defeito deliberado (uma policy `for delete` plantada e retirada;
      a trilha sem o gatilho de `TRUNCATE`).
- [ ] T013 RLS `tests/invariantes/rls/cronograma.test.ts`: `visualizacao` lê; `operador` `42501` ao gravar (linha completa); Admin
      grava; apelidos vazios para não Admin; RPC recusa `operador`.
- [ ] T014 Reversão provada numa base descartável (impressão digital volta a `da3197bf…`).

## Fase 3 — ações e validação

- [ ] T015 `lib/validacao/cronograma.ts` (Zod: célula, linha, semana especial, importação, pendência, alocação) + teste.
- [ ] T016 `lib/acoes/cronograma.ts`: `gravarCelulaDoPrevisto`, `gravarLinhaDoPrevisto`, `inativarLinhaDoPrevisto`,
      `gravarSemanaEspecial`, `preverImportacao`, `confirmarImportacao` (recomputa a prévia no servidor; RPC por turma),
      `resolverPendencia`, `gravarAlocacaoDeSala`, `inativarAlocacaoDeSala`; traduções de recusa; `revalidatePath`.

## Fase 4 — telas

- [ ] T017 `lib/navegacao/contrato.ts`: `/cronograma` e `/print/cronograma`; `menu.ts` *Cronograma* `disponivel: true`; guarda do
      shell verde nos dois sentidos.
- [ ] T018 `components/ciaara/grade-de-cronograma.tsx` (cliente; cabeçalho de 4 linhas e colunas de rótulo presas; `data-tom`; célula
      editável opcional) — declarada em `fronteira-das-telas`/componentes.
- [ ] T019 `app/(app)/cronograma/`: `page.tsx` (despacho por `visao`), `consulta.ts`, `leitura.ts` (previsto, fatos por
      `vw_chd_por_fato` + atividades + feriados + dias parados + view por instrutor, regime por semana, META), `Abas.tsx`,
      `VisaoPorTurma.tsx` (+ `EdicaoDaGrade.tsx`, `DialogoDaLinha.tsx`, `DialogoDaSemanaEspecial.tsx`), estado vazio «não há» × «você
      não vê».
- [ ] T020 [P] `VisaoPorInstrutor.tsx` (+/−, expandir todos, «sem instrutor», o instrutor escolhido).
- [ ] T021 [P] `VisaoPorDisciplina.tsx` (seletor em arquivo próprio).
- [ ] T022 [P] `CalendarioProens.tsx` (grade, lista com filtros e *Limpar filtros*, divergências).
- [ ] T023 [P] `Salas.tsx` + `DialogoDeAlocacao.tsx` (alerta no diálogo, grava mesmo assim) + link em *Administração → Salas*.
- [ ] ~~T024 `Importar.tsx` + `PreviaDaImportacao.tsx` + `Pendencias.tsx` (resolver; apelido lembrado).~~ ⛔ retirada (D-E1).
- [ ] T025 Caminhos por clique: ação *Cronograma* na ficha da turma e na ficha do instrutor; `toda-tela-tem-caminho` verde.
- [ ] T026 `app/print/cronograma/page.tsx` + `documento.css` (A4/A3 paisagem, cabeçalho, legenda, porteiro).

## Fase 5 — provas

- [ ] T027 `tests/invariantes/cronograma-executado-fecha.test.ts` (base carregada: executado por semana = CH executada da ficha).
- [ ] T028 e2e `cronograma.spec.ts` (por clique: menu → turma → modos; editar célula e conferir no banco; por instrutor; disciplina;
      calendário «A definir»; salas com alerta), `cronograma-importacao.spec.ts` (xlsx sintético → prévia → confirmar → grade;
      pendência resolvida lembra; reimportar = zero), `cronograma-print.spec.ts` (A4 e A3).
- [ ] T029 Varredura `RN-DIST-01`: nenhum módulo novo distribui CH por semana (`distribuir` só em `distribuicao-semanal.ts`).
- [ ] T030 Defeitos deliberados: executado contando rascunho; adicional contando duas vezes na turma; comparação pelo total; faixa
      pelo número fixo 15; sobreposição de sala recusando — cada um reprova pelo teste certo.
- [ ] T031 `pnpm verificar` (tipos, lint, unidade, build) + pgTAP + RLS na base limpa; e2e dos arquivos tocados com 1 processo.

## Fase 6 — remoto, carga e entrega

- [ ] T032 Rito do remoto (backup citado → dry-run → `db push` → conferência só de leitura); `plano-de-aplicacao-no-remoto.md`.
- [ ] T033 Commit, push, PR com o template; CI verde nos três blocos.
- [ ] ~~T034~~ ⛔ retirada (D-E1) — no lugar, T041. Importação do CRONOS v13 e do PROENS v10 **pela tela** (Production/preview, Admin, com autorização nominal já dada no
      pedido: «Carga inicial…»); registro das pendências por turma.
- [ ] T035 `roteiro-de-conferencia.md`; `docs/correcoes/plano-de-correcoes-em-blocos.md` (Épico 7, `PEND-035-1..5`); `CLAUDE.md`
      (linha do Épico 7); documento 25 (parâmetros de `/cronograma`); lote final de decisões.

## Fase 7 — emenda de 08/12/2026 (spec §0.1: sem importação; lançamento único; criar e editar na tela)

- [x] T036 Retirar a importação do aplicativo (D-E1): ações, folhas, `?visao=importar`, painel de divergências; `git mv` do leitor
      e do casamento para `scripts/manutencao/lancar_cronograma_2027/leitura/`; testes de unidade redirecionados; guardas da
      fronteira atualizadas.
- [x] T037 `lib/dominio/cronograma/criacao.ts` + `tests/unidade/cronograma/criacao.test.ts` (do currículo; cópia por posição;
      linhagem; disciplina extinta; CH nova; feriado; mãe antes do subitem; juntar).
- [x] T038 Zod (`esquemaDaCriacao`, `esquemaDaDivisao`, `esquemaDaJuncao`, `esquemaDaTurmaDoCronograma`) e as ações
      `criarCronograma`, `excluirCronograma`, `dividirDisciplina`, `juntarSubitens`.
- [x] T039 Folhas `CriarCronograma`, `EditorDoPrevisto`, `DialogoDaLinha`, `DialogoDaNovaLinha`, `DialogoDaSemanaEspecial`;
      ícones *Dividir* e *Semana especial*; e2e: criar do currículo, dividir/juntar e excluir, conferidos no banco.
- [x] T040 Casamento: aba com sufixo de modalidade não casa o curso presencial; «TFM»; radical comum de 6 letras — com o caso que
      discrimina.
- [x] T041 Lançamento único de 2027: gerador, cópia NOVA do remoto, ensaio no local, resumo para Bernardo (refeito na T047; o remoto é a T048).
- [ ] T042 Documentos: roteiro, plano de correções (PEND-035-5/8), `CLAUDE.md`, documento 25, guia de testes.

## Fase 8 — segunda emenda de 08/12/2026 (spec §0.2: o cronograma ligado à ficha da turma)

- [x] T043 Migration `20261208150444_cronograma_ligado_a_ficha` (designação no subitem, com gatilho de coerência; saem
      `instrutor_id`, `responsavel_coletivo` e o de-para; CHECK contra pendência de instrutor; trilha e RPC recriadas), tipos
      regenerados, pgTAP `158` e inventário do `010`; reversão escrita e provada (3.170 `dd39b258…` → 3.200 `e0ac43a7…`).
- [x] T044 `lib/dominio/cronograma/designacoes.ts` (ligar, repartir, lista para a ficha) e a carga fora do período
      (`comSemanasForaDoPeriodo`, papel `fora_do_periodo`) + `tests/unidade/cronograma/designacoes.test.ts`.
- [x] T045 Leitura pela ficha (`lib/cronograma/ler-designacoes.ts`, `lerHabilitados`); ações designando pela ação da ficha com
      habilitação conferida no servidor; a cópia liga o subitem à designação da turma nova.
- [x] T046 Telas: diálogo da linha só com habilitados e sem coletivo (sai `EscolhaDoColetivo.tsx`); a parte na divisão; a coluna
      INSTRUTOR pela ficha; a coluna «fora»; visão por instrutor repartindo pela ficha; RLS e e2e (dividir por instrutor e por
      parte, deixar «a definir» e designar de novo, conferido no banco).
- [x] T047 Gerador: «Prof»/«Profª» = SC NS; casado único e habilitado → designação; a existente prevalece; nada de pendência de
      instrutor nem apelido; relatório com o «a definir» e as divergências. Ensaio na cópia `remoto-20261208-123707.sql`.
- [x] T048 Remoto: backup `remoto-20261208-131021.sql` → dry-run só com a `20261208150444` → `db push` 0 → 108 e 108,
      `dd39b258…` → o lançamento (401/1.262/26/22/39) → conferência (`plano-de-aplicacao-no-remoto.md` §4).

## Fase 9 — terceira emenda de 08/12/2026 (spec §0.3: 2026, arquivadas, layout, APOINST, excluir turma, currículo, datas 2027)

- [x] T049 Extrator do PROENS 2026 (`extrair_proens.py`: grades semanais 4.1–4.5 e diárias 4.6–4.10 → `grades.json` fora do git),
      com a conferência CH lida × soma das células e a lista das semanas especiais.
- [x] T050 Gerador 2026 (`lancar_cronograma_2026/gerar.test.ts`): turma pelo curso/T1/T2 inclusive arquivada, disciplina pelo
      currículo da turma, CH do PROENS com a diferença listada, SQL + relatório fora do git; o item 8 no mesmo SQL (só as datas
      da turma: as células já seguiam o Anexo A, medido no ensaio). Ensaio no local sobre a cópia `remoto-20261208-152236.sql`:
      12 turmas, 213 linhas, 1.348 células, 9.813 TA, 17 semanas especiais; segunda aplicação recusada.
- [x] T051 Migration `apoinst_eventos` + vínculos + colunas + view + matriz; `contagens_da_turma` e `excluir_turma_com_registros`
      com os gatilhos imutáveis aceitando a marca; RC-6 sem justificativa obrigatória e `proteger_arbitrado` pela origem; tipos
      regenerados; pgTAP `159`; reversão escrita e provada.
- [x] T052 Migration de dado das APOINST do PROENS (2026: 6.4 e 6.5; 2027: Anexo C), gerada dos CSV versionados, idempotente.
- [x] T053 Domínio: `gruposDeMes`, `faixasContiguas`, `lib/dominio/apoinst/eventos.ts` + testes de unidade.
- [x] T054 Telas: arquivadas visíveis e marcadas, sem edição; turma sem previsto nas visões do ano; mês mesclado; três linhas por
      turma; faixa mesclada em Salas e no Calendário; impressão.
- [x] T055 `?visao=apoinst` (grade, filtros, impressão) e o catálogo editável em Atividades → APOINST (Admin e Encarregado),
      ações com Zod; RLS e e2e.
- [x] T056 Excluir turma com registros (Admin): diálogo com contagens e nome digitado, ação, rastro; RLS (Operador e Encarregado
      recusados) e e2e conferindo o banco.
- [x] T057 Editar currículo pelos quatro perfis: alerta das turmas com lançamento, histórico; RLS (Operador grava) e e2e.
- [x] T058 Documentos: spec, contracts, quickstart, roteiro, plano de correções (PEND novas), `CLAUDE.md`, regras do currículo
      (RC-6 emendada), guia de testes.
- [x] T059 Remoto, pelo rito: backup → dry-run → `db push` → conferência → o lançamento de 2026 + datas 2027 → conferência.
