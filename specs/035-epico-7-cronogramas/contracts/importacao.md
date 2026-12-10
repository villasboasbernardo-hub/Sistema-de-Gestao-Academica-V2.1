# Contrato da importação — Spec 035

> ⛔ **RETIRADO em 08/12/2026 (D-E1, spec §0.1)**: não há importação pela tela. O leitor e o casamento descritos aqui vivem agora
> em `scripts/manutencao/lancar_cronograma_2027/leitura/` e servem só ao lançamento único de 2027 (D-E2). O texto abaixo é registro.


## Entrada

Um `.xlsx`. Reconhecimento pelas abas: tem `CRONOS *`/`Exp-*`/`Esp-*`/`EST-*` e `CARGA POR INSTRUTOR` → **CRONOS**; tem `Datas dos
cursos` e `Alocação por sala` → **PROENS**. Nenhum dos dois → recusa com frase («O arquivo não é o CRONOS nem o Calendário PROENS»).

## Leitura de uma aba CRONOS (`lib/dominio/cronograma/importacao/cronos.ts`)

1. **Título** (A1): `"<turma> — CRONOS (<dd/mm> a <dd/mm/aaaa>) — <N> TA por semana"` → nome da turma e TA/dia declarado (só
   para conferir a META).
2. **Colunas de semana:** da coluna C até a coluna cujo título (L4) contém «PREVISTA» (exclusive). L5 = data (série) da segunda;
   L6 = número ou «---».
3. **Linhas** de L7 até a linha cujo A ou B é «META» ou «LEGENDA» (exclusive, a META é lida à parte quando existe):
   - `A ∈ {RE, TEC, GE}` ou B começa com «TOTAL» → **total**: ignorado e recalculado; o valor lido fica para conferir (pendência
     `total_diverge`, informativa).
   - `A = LP` → `lp`; `A = FE` → `feriados`; `A = TR` → `tr`; `A ∈ {TA, AD}` → `administracao`; `A ∈ {SO, PN, AZ, RC, EX, MO, DO, VI,
     …}` ou a linha está entre TOTAL ADMINISTRAÇÃO e TOTAL EXTRA-CLASSE → `extraclasse` (sigla em `sigla`, rótulo em `rotulo`).
   - B começa com «↳» → `subitem` da última linha de disciplina: `"↳ <rótulo> – <instrutor>"` (o separador é «–» com espaços);
     `parte` quando o rótulo é «em sala», «Prática…», «RECON» ou vem entre parênteses.
   - caso contrário → `disciplina`: `sigla` = A, `rotulo` = B, `ch_prevista` = coluna PREVISTA, instrutor = coluna INSTRUTOR.
   - **Células:** número inteiro ≥ 0 → `ta`; vazio → sem célula; **texto** numa linha de disciplina: se a célula está numa mescla
     horizontal de ≥ 1 colunas e o texto está em MAIÚSCULAS com ≥ 4 letras → `semana_especial` (rótulo = texto, semanas = colunas da
     mescla, `conta_na_numeracao` = L6 ≠ «---»); senão → pendência `celula_com_texto` e célula vazia.
4. **META** (linha `A = META`): valores lidos só para conferir com a calculada → `meta_diverge` (informativa).

## Casamento (`casamento.ts`)

- **Turma:** do nome da aba e do título. Sigla do curso normalizada (sem hífens, caixa, acentos; «Ap-HN» ≈ «C-Ap-HN», «Exp-OBS-ME»
  ≈ «C-Exp-Obs-ME», «METOC-OF» ≈ «Metoc-Of», «EST-APOC» ≈ «EST-QF-APOC») + número («1», «01/2027» → T1; sem número → a única turma do
  curso no ano). Sem par ou mais de um → `turma_sem_par` (a aba não é importada).
- **Disciplina:** o código romano/sigla (A) contra `cod_disciplina` e o romano do nome; senão o nome normalizado (sem acento, caixa,
  pontuação; «INFO.» → «INFORMATICA», «NAV.» → «NAVEGACAO», «HIDROG.» → «HIDROGRAFIA», «APLIC.» → «APLICADA», «REM.»/«AER.» tolerados por
  prefixo) contra `nome_disciplina`, `nome_no_dsa` e `cod_disciplina` das `turma_disciplina` ativas da turma. Sem par →
  `disciplina_sem_par` (a linha entra com `disciplina_id` nulo). CH lida ≠ `carga_horaria_tempos` → `ch_diferente` (a linha entra
  com a CH lida).
- ⚠️ *(Superado pela segunda emenda de 08/12/2026, D-E11 a D-E13: não há mais apelido no banco nem instrutor no cronograma; o
  gerador do lançamento transforma o instrutor casado e habilitado em designação na ficha.)* **Instrutor:** texto normalizado → `cronograma_apelidos_de_instrutor`; senão: (a) posto + nome de guerra; (b) posto + último
  sobrenome do nome completo; (c) sem posto («Prof», «Profª», «Professor») → civis pelo primeiro nome; exatamente 1 candidato →
  casa **e** cria o apelido; 0 → `instrutor_sem_par`; > 1 → `instrutor_ambiguo` com os candidatos (código, posto, nome). «LHFC …»,
  «todos os instrutores», «Orientadores», «oficiais-monitores» → `responsavel_coletivo`. Vazio → «a definir» (sem pendência; é o
  que a planilha chama XXX).
- **CARGA POR INSTRUTOR:** para cada instrutor casado, o total recalculado por semana × o lido → `total_instrutor_diverge`.

## Prévia (`previa.ts`) e gravação

- Por turma: linhas do previsto ativo (importadas e editadas) × linhas lidas, casadas por `(tipo, sigla, rotulo normalizado,
  parte)`; células por semana. Saída: `entra[]`, `muda[]` (`{linha, semana, antes, depois}`), `sai[]`, `pendencias[]`, resumo.
- Idempotência: o mesmo arquivo sobre o previsto que ele gerou → `entra = muda = sai = []`.
- Confirmação: o servidor **relê o arquivo** (guardado só na requisição — não há upload persistido) ou recebe a prévia serializada e
  a recomputa contra o banco; grava por `gravar_previsto_da_turma` (tudo ou nada por turma); cria `cronograma_importacoes` e as
  `cronograma_pendencias`. ⚠️ A prévia **não grava nada** — nem a importação.

## PROENS (`proens.ts`)

- *Datas dos cursos*: linhas 6+ (CLASSIFICAÇÃO, CURSO, TURMA, INÍCIO, FIM); casa a turma como acima; «A definir» → sem data; produz
  `divergencias[] {turma, campo, proens, sistema}` e `sem_par[]` → pendências `data_diverge`/`turma_sem_par` **informativas**. Nada
  é gravado nas turmas.
- *Alocação por sala*: a linha da sala (B) e, em cada célula com texto, a turma (texto; «A / B» divide em duas) e as semanas (mescla
  horizontal; sem mescla = 1 semana) → `alocacoes[] {sala, turma, inicio = segunda da 1ª semana, fim = domingo da última}`; sala por
  de-para fixo («Lab. Informática» → «Laboratório de Informática», «EAD (Moodle)» → «Moodle»); turma sem par → `sala_sem_turma`.
  Gravação: inativa as alocações de origem `proens` da sala/turma que saíram; insere as novas; as de origem `tela` não são tocadas.
