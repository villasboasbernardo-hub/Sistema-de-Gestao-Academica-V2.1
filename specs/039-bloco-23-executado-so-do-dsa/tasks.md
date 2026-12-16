# Tarefas — Spec 039 (Bloco 23)

- [x] T001 Domínio: `fatos-de-avaliacao`, `ministrado`, `carga-do-instrutor`; `executado`, `por-instrutor`, `por-disciplina`
  (teste vermelho → verde)
- [x] T002 Leitura única `ler-fatos-por-instrutor` (TC-004), com a paginação em ordem total
- [x] T003 Visões do ano: as duas contas (TC-001, TC-002, TC-003), Comparação (TC-006), instrutor sem tempo (TC-007), avisos
- [x] T004 Visão por turma e impressão: coluna Instrutor (TC-008), avisos nomeados (TC-009), nota do Previsto (TC-005)
- [x] T005 Ficha do instrutor: Previsto e Ministrado lado a lado (TC-010); o link com ano e Comparação (TC-013, TC-005)
- [x] T006 `tests/invariantes/executado-do-instrutor.test.ts`: o total do instrutor contra `vw_instrutor_carga_anual`; a aula
  a dois uma vez na turma. Na primeira execução achou 1 TA perdido — a aula sem disciplina não ia para a linha dela —, consertado
- [x] T007 Ponta a ponta por clique: da ficha do instrutor ao cronograma, e a coluna Instrutor na turma
- [x] T008 Conferência só de leitura na cópia local do remoto (15/12/2026, antes do `db:reset:limpo`): no LHFC do CAHO, os
  instrutores 18, 19, 20, 21, 40 e 60 com 64, 40, 24, 72, 168 e 104 TA; no da C-Ap-HN, 15, 55 e 60 com 90, 180 e 180
- [x] T009 Defeitos deliberados, todos vermelhos e desfeitos: só os designados no executado; Comparação só com as semanas dadas;
  vista sem quem a conduz; a conta da turma pelos fatos por instrutor
- [x] T010 Verificação local (15/12/2026, base limpa por `pnpm db:reset:limpo`): tipos, lint, formatação e build 0; tipos do
  banco conferidos; unidade 3.523 passados, 40 pulados; pgTAP 80 arquivos, 1.309 asserções, PASS; RLS 526 passados, 1
  pulado (na primeira volta sobre a base recém-recriada, `ajustes-de-avaliacao.test.ts` reprovou — a `PEND-037-4`, ordem dos
  arquivos); ponta a ponta com 1 processo: `cronograma` 12/12, `instrutores` e `bloco-10` 45/45
- [x] T011 Portão do reteste, volta 1 (15/12/2026, sobre `8fc790e`): números certos; TC-020 a TC-024 voltaram
- [x] T011.1 TC-020 a TC-024 consertados (spec §2.1); TC-019 registrado como `PEND-039-10`. Na cópia local do remoto: a coluna de
  nomes mede 297 px nos três modos (137 px em 390 px de tela, com 4 a 6 semanas à vista); o PDF em A3 do instrutor 18, do 162 e
  da visão geral, nos três modos, traz DEZ e TOTAL dentro da margem. Defeito deliberado (a coluna numa linha só): o caso do A3
  reprova, 2.783 px contra o limite de 2.268
- [x] T011.2 Verificação (base limpa): tipos, lint, formatação e build 0; unidade 3.530 passados, 40 pulados; ponta a ponta com 1
  processo: `cronograma` 14/14, `instrutores` e `bloco-10` 45/45. Nada de banco mudou: pgTAP e RLS não repetidos
- [x] T011.3 Portão do reteste, volta 2 (15/12/2026)
- [x] T011.4 O caso do A3 reprovou no CI do PR 121 (2.441,5 e 2.765,5 px contra 2.267,7). Causa medida no local (15/12/2026): turma
  de outros arquivos da suíte que termina em hoje + 60 (58 semanas, 2.441,5 px) ou em hoje + 120 dias (67 semanas, 2.765,5 px);
  isolado, 50 semanas e 2.153,5 px. O caso passou a fazer a conta de um ano de 53 semanas com as larguras medidas (2.261,5 px).
  O risco em uso real é a `PEND-039-12`
- [x] T012 Push, PR #121, CI, preview e entrega: squash `385c383` em 15/12/2026
