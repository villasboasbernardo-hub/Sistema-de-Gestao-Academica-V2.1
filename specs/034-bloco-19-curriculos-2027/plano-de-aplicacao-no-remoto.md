# Aplicação no remoto — Bloco 19 (spec 034)

Migration de dado `20261207200144_curriculos_2027.sql` (só acrescenta — regra 9.4, emenda de 19/10/2026) e os PDFs dos três
currículos de 2027 (item 5, autorização nominal de Bernardo Villas Boas, 07/12/2026). Datas e horas locais de 07/12/2026.

## 1. A primeira tentativa — PARADA antes do `db push`

- **18:11** — backup `remoto-20261207-181105.sql`. O ensaio sobre ele **recusou**: *"C-Ap-HN já tem outro currículo ativo de
  01/01/2027 em diante (RC-2)"*. Entre 14:36 e 16:04 tinham sido criados pela tela os Currículos 2 do CAHO (`CRV-000025`),
  do C-Ap-FR (`CRV-000026`) e do C-Ap-HN (`CRV-000029`, vigência 10/05/2027) — e mais o do C-Espc-HN (`CRV-000028`) e um
  curso novo, C-Esp-GAN-IALA, que a carga não toca. **Nada foi aplicado.** Decisão de Bernardo: descartar os três pela tela.
- Conferido por leitura no remoto (consulta leve): `CRV-000025`, `CRV-000026` e `CRV-000029` **inativos**, **0** turmas.

## 2. A aplicação

| Passo | Resultado |
|---|---|
| Backup | **`remoto-20261207-190003.sql`** (`--somente-copia`) |
| Ensaio sobre o backup (local) | os três currículos como **versão 3**; linhagem antiga não achada: **0** em tudo; impressão digital do existente (`impressao_digital_do_existente.sql`, 14 tabelas e views) **idêntica** antes e depois; segunda execução: os três **pulados** |
| Dry-run | **só** `20261207200144_curriculos_2027.sql` |
| `supabase db push --linked` | saída **0** |
| Migrations | **106 e 106**, nenhuma só de um lado; a última, `20261207200144`, dos dois |
| Impressão digital do esquema | **2.929 objetos, `da3197bf…`, igual nos dois bancos** (a mesma de antes: a migration é só de dado) |
| Os três currículos (`conferencia_no_remoto.sql`) | C-Ap-HN `CRV-000031` v3, 01/01/2027, competências, 18/1.145 TA, 0 UE, 25 avaliações, AEC 40 · TAD 27 · TR 28, 4 AEC, 145 habilitações · C-Ap-FR `CRV-000032` v3, competências, 9/535, 0 UE, 14, AEC 45 · TAD 30 · TR 30, 4, 9 · CAHO `CRV-000033` v3, UE, 21/1.668, **131** UEs, 39, AEC 166 · TR 166, 10, 59 |
| Linhagens reaproveitadas | disciplinas 18 / 5 / 21 · UEs 110 · avaliações 22 / 5 / 35 · AEC 4 / 4 / 9 — as do pareamento aprovado |
| Turmas nos currículos de 2027 | **0** |
| Eventos em `migracao_log` | 1 por curso |
| Policies de DELETE | **0** |
| Production | `/login` 200; `/cursos` e `/inicio` 307 |

## 3. Os PDFs

`python -X utf8 -m scripts.manutencao.carregar_pdfs_dos_curriculos --destino remoto --curriculos-2027 --pasta "<pasta das
fontes>" "<pasta temporária do PDF do CAHO>" --gravar` — **3 objetos** no balde `curriculos`, cada um em
`<curso>/<currículo de 2027>/<instante>.pdf`, sem substituir, e **3 currículos apontados**; os C-Espc **pulados** (sem
currículo de 2027; o PDF deles já estava no currículo em uso, Bloco 18). `--conferir C-Ap-HN C-Ap-FR CAHO`: o download pelo
link assinado — o do *Baixar PDF* — tem **md5 igual** ao arquivo nos três:

| Curso | Arquivo | Bytes | md5 |
|---|---|---|---|
| C-Ap-HN | `19 - ANEXO - ANX-A-OF-11-12-2026-CURRÍCULO-C-AP-HN.PDF` | 759.852 | `42d7cded7b311e842b49a55fa01865a9` |
| C-Ap-FR | `51 - ANEXO - ANX-B-OF-11-12-2026-CURRÍCULO-C-AP-FR.PDF` | 400.481 | `e021baa5bcab3e22902db3f66e73cf42` |
| CAHO | `Anexo A - Currículo do Curso de Aperfeiçoamento em Hidrografia para Oficiais.pdf` (do ODT, LibreOffice) | 487.599 | `f7e2f5decbc89b610b92870c393f9321` |

## 4. Reversão

`reversao.sql` — provada numa base descartável com a cópia `remoto-20261207-135033.sql` (a impressão digital voltou à de
antes). Recusa se alguma turma seguir um currículo de 2027; depois disso, a reversão é arquivar (RC-10). Os objetos do balde
não saem (sem policy de DELETE — `STORAGE-1`); o `pdf_caminho` sai com a linha.
