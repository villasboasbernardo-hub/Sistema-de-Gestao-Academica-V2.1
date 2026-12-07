# Plano — Spec 034 (Bloco 19): os currículos de 2027

## Desenho

1. **Leitura** (`scripts/etl/leitura_de_documento.py`): o único que abre o documento — PDF (PyMuPDF) ou ODT (biblioteca
   padrão: `content.xml`). Os extratores de UE e de avaliação passam a usá-lo, sem mudar a saída sobre os PDFs de 2026.
2. **Extração** (`extrair_curriculos_novos.py <pasta>`): quadro-resumo (CHT, semanas, dias, CH das disciplinas, AEC, TR, TAD,
   propósito), tabela de cargas, planos de disciplina (código, sigla, CH, aula inicial, indicadores T/P por competência,
   TOTAL DE TA, CH da avaliação), UEs (CAHO, pelo leitor das 587), avaliações (pelo leitor da spec 014) e palestras dos
   anexos. Saída em `scripts/etl/dados/curriculos_novos/` com procedência. As fontes ficam fora do repositório.
3. **Conferência** (`conferir_curriculos_novos.py`): C1 a C5 contra o próprio documento; divergência nova reprova; as do
   documento ficam registradas com página (`divergencias_do_documento.csv`).
4. **Pareamento** (`parear_curriculos_novos.py --copia <arquivo>`): documento × sistema na cópia restaurada.
5. **Geração** (`gerar_carga_de_curriculos_novos.py`): a migration de dado `20261207200144_curriculos_2027.sql`, das linhas
   revisadas, e a lista `avaliacoes_em_duvida.csv` (D-7).
6. **Migration** (só acrescenta): por curso — `curriculos` (N+1, vigência 01/01/2027, `copiada_de` = vigente na véspera),
   `disciplinas`, `unidades_ensino` (CAHO), `avaliacoes_curriculo`, `limites_curriculo`, `aec_previstas_curriculo`,
   `instrutor_disciplina` (D-5) e um evento em `migracao_log`; asserções com os números do documento. Abstém-se sem os
   cursos; idempotente pela procedência; recusa um segundo futuro (RC-2). Informa `curriculo_id` em toda linha
   (`app.versao_unica_do_curso` recusa a linha sem ele quando o curso tem dois currículos ativos).
7. **ETL local**: ETAPA 6d em `scripts/etl/executar.py`, a última (pelo mesmo motivo).
8. **PDFs**: `scripts/manutencao/carregar_pdfs_dos_curriculos.py --curriculos-2027` — o caminho da tela
   (`<curso>/<currículo>/<instante>.pdf`, sem substituir), no currículo achado pela procedência.

## Testes

- `supabase/tests/157_curriculos_2027.sql` — a carga inteira ou ausente; e o DSA sem UE na turma do currículo por
  competências (com a carga, o C-Ap-HN de 2027 de verdade).
- `tests/unidade/curriculos-2027-carga.test.ts` — o arquivo versionado: modelos, números do documento, nenhuma UE nos C-Ap,
  nenhum C-Espc, só `insert`.
- Defeitos deliberados nos dois (reprovam pelo caso certo).

## Remoto (rito, regra 9.4)

Backup `--somente-copia` citado → dry-run listando só `20261207200144` → `supabase db push --linked` (pedido de permissão) →
conferência só de leitura (106 e 106; impressão digital do esquema igual nos dois bancos; os três currículos com os números
do SC-1; linhagens não achadas = 0; nenhuma turma num currículo de 2027; zero policy de DELETE; Production respondendo) →
PDFs (`--gravar`, depois `--conferir`). Registro em `plano-de-aplicacao-no-remoto.md`.
