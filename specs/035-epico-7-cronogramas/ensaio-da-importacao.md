# Ensaio da importação — CRONOS v13 e PROENS v10 sobre a cópia do remoto (spec 035)

**Refeito em 08/12/2026** sobre a cópia **`remoto-20261208-080650.sql`** (`--somente-copia`, só leitura; restaurada no banco
local pelos mesmos passos do `dado_do_remoto`), com `scripts/provas/medir_epico_7/ensaio-da-importacao.test.ts` — a MESMA
função pura da tela (`montarImportacaoCronos` / `montarImportacaoProens`), sem gravar nada — e os arquivos
`docs/fontes/2027/CRONOS_2027_v13_todos_os_cursos.xlsx` e `Calendario_PROENS_2027_v10.xlsx`. O JSON completo (com o texto da
coluna INSTRUTOR, que é nome de pessoa) fica **fora do git**; aqui entram só contagens e o que não é nome.

⚠️ **A primeira rodada (mais cedo no mesmo dia) usou a cópia `remoto-20261207-190003.sql`, que estava desatualizada**: nela
não existiam C-Ap-FR 2027 nem C-Espc-FR 2027, e a C-Ap-HN 2027 e a CAHO 2027 ainda seguiam o Currículo 1. Bernardo Villas
Boas conferiu em produção em 08/12/2026: as duas turmas existem; CAHO 2027, C-Ap-HN 2027 e C-Ap-FR 2027 estão no **Currículo
3** (vigência 2027), C-Espc-HN 2027 e C-Espc-FR 2027 no Currículo 1, e as CH batem com o CRONOS v13. **O resultado abaixo é o
da cópia nova e confirma isso**: `PEND-035-4` fechada, e os 13 `ch_diferente` da Ap-HN sumiram.

**No banco:** 30 turmas de 2027 · 180 instrutores ativos · 0 apelidos (primeira importação).

## 1. CRONOS v13 — 21 abas de turma, **21 casam**

| Aba | Turma no sistema | Linhas (disc · «↳») | TA distribuído | Semanas | Especiais | Pendências |
|---|---|---|---|---|---|---|
| CRONOS Ap-HN | C-Ap-HN 2027 | 34 (18 · 4) | 1.348 | 32 | TREINAMENTO CIAA, LHFC ×4, ENCERRAMENTO E FORMATURA | disciplina_sem_par 3 (XIV «GERENCIAMENTO DE DADOS HIDRO.», XVII «TFM», XVIII «LEVAN. HIDROG. FIM DE CURSO») · instrutor_ambiguo 5 · instrutor_sem_par 2 · celula_com_texto 1 (o «q» de X17) |
| CRONOS Ap-FR | C-Ap-FR 2027 | 19 (9 · 0) | 640 | 17 | ENCERRAMENTO E FORMATURA | instrutor_ambiguo 2 · instrutor_sem_par 2 |
| CRONOS Espc-HN | C-Espc-HN 2027 | 32 (14 · 2) | 1.505 | 44 | RECON, ENCERRAMENTO E FORMATURA | disciplina_sem_par 1 («TREINAMENTO FÍSICO MILITAR» III) · instrutor_ambiguo 5 · instrutor_sem_par 2 |
| CRONOS Espc-FR | C-Espc-FR 2027 | 32 (17 · 0) | 1.470 | 44 | RECON, ENCERRAMENTO E FORMATURA | disciplina_sem_par 1 («TREINAMENTO FÍSICO MILITAR» I) · instrutor_ambiguo 3 |
| CRONOS CAHO | CAHO 2027 | 44 (21 · 11) | 2.000 | 50 | RECON, LHFC ×5, ENCERRAMENTO E FORMATURA | instrutor_sem_par 12 · instrutor_ambiguo 1 |
| Exp-OBS-ME 1 | C-Exp-Obs-ME T1 2027 | 7 (2 · 0) | 140 | 4 | — | — |
| Exp-BATI | C-Exp-BATI T1 2027 | 6 (1 · 0) | 49 | 1 | — | instrutor_sem_par 1 |
| Exp-AgMag | C-Exp-Ag-Mag 2027 | 7 (2 · 0) | 160 | 4 | — | — |
| Exp-METOC-OF-SP | C-Exp-Metoc-Of 2027 | 8 (5 · 0) | 200 | 9 | — | disciplina_sem_par 1 («AMBIENTAÇÃO VIRTUAL (AVA)») · ch_diferente 2 (Meteorologia e efeitos atmosféricos… 66 × 30; Estágio prático 40 × 50) · instrutor_sem_par 2 |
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

**Total por tipo (as 21 abas):** instrutor_sem_par 21 · instrutor_ambiguo 16 · disciplina_sem_par 12 · ch_diferente 2 ·
aba_duplicada 1 · celula_com_texto 1. **Nenhuma trava a importação** (FR-018): a linha entra com a CH do CRONOS, sem
`disciplina_id` e sem instrutor («a definir») onde não casou; o Admin resolve na aba Importar, e a escolha de instrutor vira
de-para para a próxima versão.

### O que o ensaio mostrou, e o que decorre

1. **Currículos certos, CH que fecham.** Com as turmas no currículo em que estão hoje, `ch_diferente` caiu de 18 para **2**, as
   duas na C-Exp-Metoc-Of 2027 (66 × 30 e 40 × 50) — a linha entra com a CH do CRONOS e a diferença fica listada.
2. **12 disciplinas sem par**, todas por **nome**: na Ap-HN, três do Currículo 3 que o CRONOS abrevia de um jeito que a
   normalização não alcança («GERENCIAMENTO DE DADOS HIDRO.» × *Gerenciamento de Dados Hidrográficos*, «TFM» × *Treinamento
   Físico Militar*, «LEVAN. HIDROG. FIM DE CURSO» × *Levantamento Hidrográfico de Fim de Curso*); o TFM dos dois C-Espc; a
   «AMBIENTAÇÃO (AVA)» dos EAD; as quatro OPAP. Entram como linha de disciplina **sem `disciplina_id`**, e o executado por
   disciplina não liga a elas até alguém casar — hoje só por reimportação; o casamento manual é a **`PEND-035-6`** (as
   abreviações «TFM», «LEVAN.», «HIDROG.» são o caso mais barato de resolver no leitor, numa fatia própria).
3. **Instrutor:** 21 sem par e 16 ambíguos nas 21 abas — resolvem-se um a um na aba Importar (de-para lembrado). É o esperado
   com `nome_guerra` em 37 dos 180 (spec §5).
4. **Duas abas para a mesma turma** (`Exp-METOC-OF-SP` e `Exp-METOC-OF`, 9 e 5 semanas): o sistema tem **uma** C-Exp-Metoc-Of
   2027 (02/08 a 03/09); a segunda aba fica como `aba_duplicada`. Se forem duas turmas, é cadastro.
5. **«RECON»/«LHFC» numa célula só** (CAHO) viram semana especial; sobrou **1** `celula_com_texto`: o «q» de X17 da Ap-HN.

## 2. PROENS v10

| Medida | Cópia de 07/12 (1ª rodada) | **Cópia de 08/12** |
|---|---|---|
| Alocações a gravar | 24 | **26** (Sala CAHO 1 · Sala 01 1 · Sala 02 1 · Sala 03 1 · Sala 04 5 · Sala 06 6 · Laboratório de Informática 9 · Moodle 2) |
| `sala_sem_turma` | 2 | **0** (as duas eram C-Espc-FR e C-Ap-FR, que agora existem) |
| `turma_sem_par` (Datas dos cursos) | 3 | **1** — CURSO IALA 01/2027 (no sistema o curso é C-Esp-GAN-IALA, uma turma só) |
| `data_diverge` | 20 | **18** |

**As 18 divergências de data (só listadas — nada muda nas turmas, FR-020):** C-Exp-Metoc-Of 2027 05/04–09/04 × 02/08–03/09;
C-Esp-OpAP 2027 «a definir» × 15/03–26/03; C-ApA-AuxNav-PR-SP T1 26/04–30/04 × 01/03–31/05; C-ApA-OcOp-PR-SP 10/05–14/05 ×
01/03–08/06; C-ApA-AuxNav-PR-SP T2 04/10–08/10 × 09/08–09/11; C-ApA-OcOp-PR-SP T2 18/10–22/10 × 09/08–17/11; EST-QF-APHID
07/06–18/06 × 05/07–16/07; EST-QF-PROC-MF-EAD 04/05–02/06 × 10/05–04/06; EST-QF-NAVFLU-EAD 18/10–29/10 × 13/09–24/09. As de
C-Espc-HN (fim) e C-Ap-HN (fim) da primeira rodada **sumiram**: as datas foram ajustadas na tela entre as duas cópias. ⚠️ Nos
C-ApA, o PROENS marca a **semana presencial** e o sistema o curso inteiro (semipresencial) — não é erro de nenhum dos dois; a
lista é para Bernardo decidir o que ajustar (`PEND-035-5`).
