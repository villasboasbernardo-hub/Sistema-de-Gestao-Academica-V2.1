# Ensaio da importação — CRONOS v13 e PROENS v10 sobre a cópia do remoto (spec 035)

**Medido em 08/12/2026** com `scripts/provas/medir_epico_7/ensaio-da-importacao.test.ts` (a MESMA função pura da tela,
`montarImportacaoCronos` / `montarImportacaoProens`, sem gravar nada), sobre a cópia **`remoto-20261207-190003.sql`** restaurada
no banco local, com a migration `20261208044147` aplicada, e os arquivos `docs/fontes/2027/CRONOS_2027_v13_todos_os_cursos.xlsx`
e `Calendario_PROENS_2027_v10.xlsx`. O JSON completo (com o texto da coluna INSTRUTOR, que é nome de pessoa) fica **fora do git**;
aqui entram só contagens e o que não é nome.

**No banco:** 28 turmas de 2027 · 180 instrutores ativos · 0 apelidos (primeira importação).

## 1. CRONOS v13 — 21 abas de turma, 19 casadas

| Aba | Turma no sistema | Linhas (disc · «↳») | TA distribuído | Semanas | Especiais | Pendências |
|---|---|---|---|---|---|---|
| CRONOS Ap-HN | C-Ap-HN 2027 | 34 (18 · 4) | 1.348 | 32 | TREINAMENTO CIAA, LHFC ×4, ENCERRAMENTO E FORMATURA | ch_diferente 13 · instrutor_ambiguo 5 · instrutor_sem_par 2 · celula_com_texto 1 (o «q» de X17) |
| CRONOS Ap-FR | **sem par** | — | — | 17 | — | turma_sem_par (não há C-Ap-FR 2027 no sistema) |
| CRONOS Espc-HN | C-Espc-HN 2027 | 32 (14 · 2) | 1.505 | 44 | RECON, ENCERRAMENTO E FORMATURA | disciplina_sem_par 1 («TREINAMENTO FÍSICO MILITAR» III) · instrutor_ambiguo 5 · instrutor_sem_par 2 |
| CRONOS Espc-FR | **sem par** | — | — | 44 | — | turma_sem_par (não há C-Espc-FR 2027) |
| CRONOS CAHO | CAHO 2027 | 44 (21 · 11) | 2.000 | 50 | RECON, LHFC ×5, ENCERRAMENTO E FORMATURA | ch_diferente 3 (Topografia 140 × 148, Geodésia 99 × 107, Hidrografia 255 × 239) · instrutor_sem_par 12 · instrutor_ambiguo 1 |
| Exp-OBS-ME 1 | C-Exp-Obs-ME T1 2027 | 7 (2 · 0) | 140 | 4 | — | — |
| Exp-BATI | C-Exp-BATI T1 2027 | 6 (1 · 0) | 49 | 1 | — | instrutor_sem_par 1 |
| Exp-AgMag | C-Exp-Ag-Mag 2027 | 7 (2 · 0) | 160 | 4 | — | — |
| Exp-METOC-OF-SP | C-Exp-Metoc-Of 2027 | 8 (5 · 0) | 200 | 9 | — | disciplina_sem_par 1 («AMBIENTAÇÃO VIRTUAL (AVA)») · ch_diferente 2 (Meteorologia… 66 × 30; Estágio prático 40 × 50) · instrutor_sem_par 2 |
| Exp-METOC-OF | C-Exp-Metoc-Of 2027 | **não importada** | — | 5 | — | aba_duplicada (repete a turma da aba acima) |
| Exp-OBS-ME 2 | C-Exp-Obs-ME T2 2027 | 7 (2 · 0) | 140 | 4 | — | — |
| Esp-OpAP | C-Esp-OpAP 2027 | 8 (4 · 0) | 85 | 2 | — | disciplina_sem_par 4 (OPAP I a IV: o currículo da turma tem outros nomes) |
| Esp-ME | C-Esp-ME 2027 | 19 (12 · 0) | 700 | 20 | — | — |
| Esp-ALH | C-Esp-ALH 2027 | 13 (9 · 0) | 534 | 13 | — | — |
| EST-APOC | EST-QF-APOC 2027 | 6 (1 · 2) | 80 | 2 | — | — |
| EST-PGRS100 | EST-QF-PGRS100 2027 | 5 (2 · 0) | 35 | 1 | — | — |
| EST-EM2040PHS | EST-QF-EM2040PHS 2027 | 6 (3 · 0) | 32 | 1 | — | — |
| EST-APHID | EST-QF-APHID 2027 | 8 (5 · 0) | 80 | 2 | — | — |
| EST-MAREFLU | EST-QF-MAREFLU 2027 | 6 (1 · 2) | 64 | 2 | — | — |
| EST-PROC-MF-EAD | EST-QF-PROC-MF-EAD 2027 | 5 (2 · 0) | 66 | 5 | — | disciplina_sem_par 1 («AMBIENTAÇÃO (AVA)») |
| EST-NAVFLU-EAD | EST-QF-NAVFLU-EAD 2027 | 5 (2 · 0) | 40 | 2 | — | disciplina_sem_par 1 («AMBIENTAÇÃO (AVA)») |

**Total por tipo (as 21 abas):** ch_diferente 18 · instrutor_sem_par 19 · instrutor_ambiguo 11 · disciplina_sem_par 8 ·
turma_sem_par 2 · aba_duplicada 1 · celula_com_texto 1. **Nenhuma trava a importação** (FR-018): a linha entra com a CH do CRONOS
e sem instrutor («a definir») onde não casou; o Admin resolve na aba Importar, e a escolha vira de-para para a próxima versão.

### O que o ensaio mostrou, e o que decorre

1. **A C-Ap-HN 2027 e a CAHO 2027 ainda seguem o Currículo 1 (2026)** no remoto de 07/12/2026 (a troca para o Currículo 3 é de
   Bernardo, pela tela — D-11 da spec 034, `PEND-034-2`). É por isso que 13 das 18 disciplinas da Ap-HN dão `ch_diferente` (o
   CRONOS 2027 segue o currículo de 2027: Matemática e Física 114 × 126, Navegação 70 × 92, …). ⚠️ **Ordem recomendada:** trocar o
   currículo das duas turmas **antes** de importar — ou reimportar depois da troca: a reimportação casa de novo a disciplina pelo
   currículo da turma e atualiza a linha (a chave natural é tipo + sigla + rótulo + parte, não o `disciplina_id`).
2. **«RECON» e «LHFC» numa célula só, no subitem** (CAHO, linha 18): a primeira versão do leitor só aceitava o rótulo mesclado na
   linha da disciplina e os devolvia como `celula_com_texto` (3 na primeira rodada). Corrigido no leitor; agora são semanas
   especiais (contam na numeração — a coluna tem número). Sobrou **1** `celula_com_texto`: o «q» de X17 da Ap-HN.
3. **Duas abas para a mesma turma** (`Exp-METOC-OF-SP` e `Exp-METOC-OF`, 9 e 5 semanas): o sistema tem **uma** C-Exp-Metoc-Of 2027
   (02/08 a 03/09); a segunda aba fica como `aba_duplicada`. Se forem duas turmas, é cadastro.
4. **Sem turma no sistema:** C-Ap-FR 2027 e C-Espc-FR 2027 (também no PROENS). É cadastro.
5. **Disciplinas sem par (8):** TFM da Espc-HN, «AMBIENTAÇÃO (AVA)» dos três EAD, as quatro OPAP. Entram como linha de disciplina
   sem `disciplina_id` (o executado por disciplina não liga a elas até alguém casar — hoje só por reimportação com o currículo
   ajustado; o casamento manual de disciplina é `PEND-035-6`).
6. **Instrutor:** 19 sem par e 11 ambíguos nas 19 abas — resolvem-se um a um na aba Importar (de-para lembrado).

## 2. PROENS v10

| Medida | Antes do desempate pelo período | Depois |
|---|---|---|
| Alocações a gravar | 17 | **24** (Sala CAHO 1 · Sala 01 1 · Sala 03 1 · Sala 04 5 · Sala 06 5 · Laboratório de Informática 9 · Moodle 2) |
| `sala_sem_turma` | 9 | **2** (C-Espc-FR em Sala 02; C-Ap-FR em Sala 06 — as turmas que não existem) |
| `turma_sem_par` (Datas dos cursos) | 3 | 3 (C-Espc-FR 01/2027, C-Ap-FR 01/2027, CURSO IALA 01/2027) |
| `data_diverge` | 20 | 20 |

**A diferença dos 7:** a planilha escreve «C-EXP-OBS-ME-PR», «C-EXP-BATI», «C-ApA-AuxNav-PR-SP», «C-ApA-OcOp-PR-SP» sem o número da
turma, e o sistema tem T1 e T2 de cada — a primeira versão devolvia «sem par» por ambiguidade. Agora o período da alocação
desempata (a única turma cujo período toca o da alocação casa); com nenhuma ou mais de uma, continua pendência.

**As 20 divergências de data (só listadas — nada muda nas turmas, FR-020):** C-Espc-HN 2027 fim 17/11 × 12/11; C-Ap-HN 2027 fim
16/12 × 17/12; C-Exp-Metoc-Of 2027 05/04–09/04 × 02/08–03/09; C-Esp-OpAP 2027 «a definir» × 15/03–26/03; C-ApA-AuxNav-PR-SP T1
26/04–30/04 × 01/03–31/05; C-ApA-OcOp-PR-SP 10/05–14/05 × 01/03–08/06; C-ApA-AuxNav-PR-SP T2 04/10–08/10 × 09/08–09/11;
C-ApA-OcOp-PR-SP T2 18/10–22/10 × 09/08–17/11; EST-QF-APHID 07/06–18/06 × 05/07–16/07; EST-QF-PROC-MF-EAD 04/05–02/06 ×
10/05–04/06; EST-QF-NAVFLU-EAD 18/10–29/10 × 13/09–24/09. ⚠️ Nos C-ApA, o PROENS marca a **semana presencial** e o sistema o
curso inteiro (semipresencial) — não é erro de nenhum dos dois; a lista é para Bernardo decidir o que ajustar.
