# Pesquisa — Spec 035 (Épico 7): o que foi medido antes de desenhar

_Tudo medido em 08/12/2026: as duas planilhas (`docs/fontes/2027/`, dumps em texto no scratchpad), a cópia do remoto
`remoto-20261207-190003.sql` restaurada no Docker local (`supabase_db_ciaara-11-v2-1`), e o repositório na `main` `6675d06`._

## R-1 · A geometria da aba CRONOS (as 21 abas têm o mesmo desenho)

- L1: título «C-Ap-HN 2027 — CRONOS (10/05 a 16/12/2027) — 45 TA por semana»; L2: instruções.
- L3: MÊS por fórmula sobre a segunda; L4: `CÓD.` (A), `DISCIPLINAS` (B), «dd–dd» por semana (C…), depois **CARGA HORÁRIA PREVISTA ·
  CARGA HORÁRIA DISTRIBUÍDA · SITUAÇÃO · CARGA HORÁRIA RESTANTE · INSTRUTOR (p/ planilhão)**; L5: a segunda-feira de cada semana
  (data); L6: o número da semana ou «---» (Treinamento CIAA em 31/05; Encerramento em 13/12 no Ap-HN).
- L7+: disciplinas — A = código (romano no Ap-HN e no CAHO; `AV`/`I` nos estágios), B = nome; **subitens** com B começando por
  «↳ Matemática – 2ºTen (RM2-T) <nome>» e a linha-mãe com a soma por fórmula (`IF(SUM(D8:D11)=0,"",…)`); célula de texto
  em colunas mescladas = semana especial («TREINAMENTO CIAA» em F7, «LHFC» em AC7:AF7, «ENCERRAMENTO E FORMATURA» em AH7).
- Linhas de total por código em A: `RE` TOTAL DAS DISCIPLINAS, `LP`, `FE`, `TR`, (sem código) TOTAL RESERVA, `TA` TEMPO PARA
  ADMINISTRAÇÃO, TOTAL ADMINISTRAÇÃO, `SO`/`PN`/`AZ`/`RC`/`EX`/`MO`/`DO` extraclasse, `TEC` TOTAL EXTRA-CLASSE, `GE` TOTAL GERAL,
  `META` TA DISPONÍVEIS NA SEMANA. ⚠️ No Ap-HN a META **não existe como linha** (a conferência é «cada semana fecha em 45»); nos
  expeditos/estágios ela existe. A grade calcula a META sempre (FR-008) e, se a planilha a trouxer, confere.
- Legenda (11 papéis): disciplina `D4ECDC`, linha-mãe `BDE3C9`, semana especial/LHFC `E3EDB5`, reserva `B7DFD8`, administração
  `BEDFE6`, extraclasse `D9D4EE`, sem aula `EEF3F0`, encerramento `E3E8E5`, texto a verificar `FBE3CF`, fecha `BDE3C9`, não fecha
  `F4B9A0`. → **tokens novos do tema**, um por papel (C-18), nos dois temas.
- Uma célula com texto numa linha de disciplina **numa coluna só**: `CRONOS Ap-HN`!X17 = «q» → pendência «texto na célula».
- Instrutor da linha-mãe é vazio quando há subitens; o da linha simples é o texto da coluna INSTRUTOR («CC <sobrenome>», «Prof <primeiro nome>»,
  «LHFC (Ap-HN) – todos os instrutores»).

## R-2 · A aba CARGA POR INSTRUTOR

Linha 5 = segundas do ano inteiro (04/01 a 13/12, 50 colunas B…AY) e `AZ` TOTAL; linha por instrutor (A em negrito, total por
`SUMIF` sobre a coluna INSTRUTOR de cada aba) seguida de subitens «↳ DISCIPLINA – curso» com `N('CRONOS X'!celula)`; 120 linhas
agrupadas (outline nível 1 — o «+/−»); legenda das faixas 1–4, 5–9, 10–15, 16–20 (acima do limite geral de 15), >20; «Total em
vermelho = total ≠ soma dos subitens». **Não é fonte**: é derivada das abas CRONOS. Serve de **conferência** da importação (SC-005).

## R-3 · O Calendário PROENS

- *Calendário*: B2 título; L4 meses (mesclados), L5 «dd–dd» de 04/01 a 13/12 (50 semanas, E…BB); grupos «CURSOS REGULARES · 5»,
  «CURSOS EXPEDITOS · 7», «CURSOS ESPECIAIS · 6», «CURSOS DE APERFEIÇOAMENTO AVANÇADO · 4», «ESTÁGIOS DE QUALIFICAÇÃO · 7»; coluna A
  colorida por categoria (`97CAD5`, `EDC29E`, `E39A7F`, `8FCBC0`, `BDB5E0`), barra na cor clara da categoria (`BEDFE6`, `FBE3CF`,
  `F4B9A0`, `B7DFD8`, `D9D4EE`); «A definir» sem barra.
- *Datas dos cursos*: L5 títulos CLASSIFICAÇÃO · CURSO · TURMA · INÍCIO · FIM; L6–L34 as 29 linhas, datas como data.
- *Alocação por sala*: L4/L5 o mesmo cabeçalho; L9, 11, 13, 15, 17, 19, 21, 23 = Sala CAHO, Sala 01, 02, 03, 04, 06, Lab. Informática,
  EAD (Moodle); célula com o nome da turma e mescla pelas semanas; «C-ESP-GAN / IALA» numa célula; quadro «DISPONIBILIDADE DAS
  SALAS» com «18 semanas» etc. Legenda: LIVRE, REGULARES, EXPEDITOS, ESPECIAIS, APERFEIÇOAMENTO AVANÇADO, ESTÁGIOS.

## R-4 · O que o sistema já tem (medido na cópia do remoto)

- **29 turmas de 2027**, todas `planejada`; `turma_disciplina` ativas: C-Ap-HN 18 (segue o Currículo 3), CAHO 21, C-Espc-HN 14,
  C-Esp-ME 12, C-Esp-ALH 9, C-ApA 16/22/16/16, estágios 1–5. **Não existem** C-Ap-FR 2027 nem C-Espc-FR 2027 (duas abas do v13 sem
  par); existe `C-Esp-GAN-IALA 2027` (uma turma para as duas linhas do PROENS); C-Exp-BATI T2 2027 sem datas.
- **Datas divergentes** PROENS v10 × sistema (amostra): C-Ap-HN 16/12 × 17/12; C-Espc-HN 17/11 × 12/11; EST-QF-APHID 07–18/06 ×
  05–16/07; EST-QF-NAVFLU-EAD 18–29/10 × 13–24/09; EST-QF-PROC-MF-EAD 04/05–02/06 × 10/05–04/06; os C-ApA são de 3 meses no sistema
  (semipresenciais) e de 1 semana no PROENS (a etapa presencial do sistema coincide: 26/04, 10/05, 04/10, 18/10).
- **Salas:** 14 em `config_listas` (`salas`), as 8 da planilha incluídas; `turmas.sala_alocada` preenchida na maioria.
- **Instrutores:** 180 ativos; `nome_guerra` em 37. Um «CC <sobrenome>» da planilha casa 2 CC do cadastro (um com o sobrenome como nome de guerra; outro com ele no nome completo) — nome fora do git, repositório público.
- **Matriz:** `turmas:ler` nos 9 perfis; não existe recurso `cronograma`. `planejamento_anual` existe (motor), com 0 linhas.
- **Parâmetros:** `alocacao.limite_ta_dia_padrao` 8, `alocacao.teto_geral_recomendado` 25, tetos TFM inertes. Não há limite semanal
  por instrutor → `cronograma.limite_semanal_instrutor` = 15 (operacional).
- **Regimes:** `regimes_de_horario` (TA/dia por regime do curso/currículo), `turma_regime_vigencia`, `dsa_regime_da_semana` (o regime
  escolhido por semana no DSA, RD-*); `regimeDaSemana` resolve a cadeia (semana → desde → turma → curso).
- **Fatos:** `vw_chd_por_fato` (turma, disciplina, data, tempos, origem, sem_posicao — só `salvo`); `vw_ocupacao_ta` (com
  `instrutor_id` do fato, sem os adicionais); `registros_aula.instrutores_adicionais uuid[]`; `atividades_nao_letivas` (categoria,
  `tipo_atividade_id`, `instrutor_id`, `conta_como`, `salvo`); `feriados` + `feriado_turma`; `dias_parados` (tipo em
  `config_listas.tipos_parada`: FR, LA, LP, NT, RC, PF); `ta_fora_do_dsa` (com `instrutor_id`).
- **Componentes:** `GradeAlocacao` (matriz densa, cabeçalhos presos, roving tabindex, `data-tom`), `SeletorTurma`,
  `SeletorInstrutor`, `BotaoDeIcone`, `PaineisDaPagina`, `DialogoDeFormulario`, `EstadoVazio`, `EmBreve`.
- **Planilha:** `lib/planilha/` escreve `.xlsx` sem pacote (`zip.ts` `montarZip`/`crc32`, `ooxml.ts` `escreverXlsx`, `pasta.ts`
  `serieDaData`). Não há leitor. Route Handlers existentes: 3 (`dsa/planilha`, `curriculo`, `avisos/resumo`).
- **Impressão:** `app/print/dsa/` (rota só o documento, mesma leitura da tela, porteiro da permissão).

## R-5 · Decisões de pesquisa

| Decisão | Razão | Alternativa rejeitada |
|---|---|---|
| Ler `.xlsx` com `node:zlib` + XML mínimo em `lib/planilha/leitura.ts` | sem pacote novo (CLAUDE.md); o escritor já é artesanal e dá a prova de ida e volta | `exceljs`/`xlsx` (pacote novo — exige perguntar; e o `xlsx` tem CVE conhecida) |
| Previsto em tabelas novas `cronograma_*` | `planejamento_anual` é do motor (versão/prévia do gerador), fora do escopo | estender `planejamento_anual` |
| Executado por instrutor numa view nova (`vw_cronograma_fatos_por_instrutor`) | `vw_ocupacao_ta` não abre `instrutores_adicionais`; recriar view existente seria portão | recriar `vw_ocupacao_ta` |
| Executado da turma **sobre `vw_chd_por_fato`** | é a base da ficha e do DSA (PEND-016-1): o cronograma não pode virar o 4º lugar que soma CHD | somar `registros_aula` direto |
| Importação grava por RPC `gravar_previsto_da_turma(jsonb)` (`SECURITY INVOKER`) | tudo ou nada por turma; gatilhos preenchem código e trilha (gotcha 5: inserir por cliente tipado exigiria mandar o que o banco gera) | várias Server Actions |
| Carga inicial pela tela, não por migration de dado | é funcionalidade do produto; grava com sessão (autor na trilha); reimportação é o mesmo caminho | migration de dado gerada do xlsx (nomes de instrutor no repositório) |
| Limite semanal do instrutor em `config_parametros` | regra 8 | constante 15 |
| Casamento de instrutor com de-para no banco | nome é dado pessoal; o Admin resolve uma vez e vale para sempre | CSV de de-para no git |
| Tokens de cor novos para os 11 papéis da legenda | I-4c; cor literal da planilha é proibida em componente | reusar `planejado/executado/...` (não cobrem 11 papéis + 5 faixas + 5 categorias) |
| Numeração da semana: a da planilha quando importada; a do DSA sem previsto | o pedido manda «a mesma numeração da planilha» | uma só (`PEND-035-1` para Bernardo) |
