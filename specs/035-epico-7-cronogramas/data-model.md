# Modelo de dados — Spec 035 (Épico 7)

Todas as tabelas: `id uuid pk`, `codigo text unique not null` (sequência em `app`, `DEFAULT` com `grant execute` — gotcha 5.1),
`status` (`ativo`/`inativo`), `origem_migracao_v1 text`, quarteto de auditoria por `app.set_auditoria()`, RLS ligada, `revoke
delete, truncate` de `authenticated`/`anon`. **Só acréscimo** (regra 9.4).

## `cronograma_linhas` — uma linha do previsto de uma turma

| coluna | tipo | regra |
|---|---|---|
| `turma_id` | uuid → `turmas` restrict, not null | |
| `tipo` | enum `tipo_linha_cronograma`: `disciplina`, `subitem`, `lp`, `feriados`, `tr`, `administracao`, `extraclasse`, `semana_especial` | domínio normativo fechado (as linhas da planilha) |
| `linha_mae_id` | uuid → `cronograma_linhas` null | obrigatória quando `tipo = 'subitem'`; nula nos demais (CHECK) |
| `disciplina_id` | uuid → `disciplinas` null | permitida só em `disciplina`/`subitem`; nula = «sem disciplina do currículo» (pendência) |
| `rotulo` | text not null | como na planilha («MAT E FÍSICA APLICADAS À HIDROGRAFIA», «↳ Matemática», «SEGORG», «TREINAMENTO CIAA») |
| `sigla` | text null | a coluna CÓD. («I», «LP», «SO»…) |
| `parte` | text null | «em sala», «Prática», «RECON» (subitem por parte) |
| ~~`instrutor_id`~~, ~~`responsavel_coletivo`~~ | — | **saíram em 08/12/2026** (`20261208150444`, D-E11/D-E14): o cronograma não guarda instrutor |
| `turma_disciplina_instrutor_id` | uuid → `turma_disciplina_instrutor` null | só no **subitem por instrutor** (CHECK `crl_designacao_so_em_subitem`): a designação da ficha da turma; o gatilho `crl_designacao_coerente` exige a mesma turma e a mesma disciplina da linha (D-E11) |
| `ch_prevista` | integer null, ≥ 0 | nula na `semana_especial` e na linha-mãe com subitens (calculada) |
| `conta_na_numeracao` | boolean not null default true | `false` na `semana_especial` cujas semanas são «---» |
| `ordem` | integer not null | a ordem da planilha; única por turma entre ativas |
| `importacao_id` | uuid → `cronograma_importacoes` null | nula = criada/editada na grade |

**Quem ministra** (D-E11) é LIDO da ficha, nunca gravado aqui: o subitem por instrutor (sem `parte`) mostra a designação que
aponta (ativa); a linha de disciplina e a parte mostram as designações ativas da disciplina na turma, com a CH de
`vw_instrutor_carga_prevista`. **«A definir»** = disciplina ou subitem sem ninguém assim — derivado, nunca coluna.

## `cronograma_celulas` — o TA de uma linha numa semana

| coluna | regra |
|---|---|
| `linha_id` uuid → `cronograma_linhas` restrict, not null | |
| `semana` date not null | a **segunda-feira** (CHECK `extract(isodow from semana) = 1`) |
| `ta` integer not null, ≥ 0 | |
| `importacao_id` uuid null | |
| índice único parcial `(linha_id, semana) where status = 'ativo'` | editar grava o valor novo na mesma linha; a trilha guarda o anterior |

## `cronograma_alteracoes` — trilha, SÓ DE ACRÉSCIMO

`id, turma_id, linha_id, celula_id null, semana null, campo text, antes jsonb, depois jsonb, importacao_id null, autor_id (auth.uid()),
registrado_em`. Sem FK para a linha (como `previstos_proens_alteracoes`). Alimentada por gatilho `AFTER INSERT OR UPDATE` nas duas
tabelas (`SECURITY DEFINER`); `UPDATE`/`DELETE`/`TRUNCATE` recusados por gatilho de comando **inclusive para a `service_role`**
(`42501`, hint `trilha_do_cronograma_imutavel`). Leitura por `app.alcanca_turma`.

## `cronograma_importacoes` — cada arquivo recebido

`tipo` enum `tipo_importacao_cronograma` (`cronos`, `proens`), `nome_arquivo text`, `md5 text`, `versao text null` («v13», lida do nome),
`resumo jsonb` (abas casadas, linhas, TA, divergências do PROENS), `status`. Leitura e escrita: Admin (`cronograma:editar`).

## `cronograma_pendencias` — o que não casou

`importacao_id`, `turma_id null`, `aba text`, `tipo text` (`turma_sem_par`, `disciplina_sem_par`, `instrutor_sem_par`,
`instrutor_ambiguo`, `ch_diferente`, `celula_com_texto`, `total_instrutor_diverge`, `aba_duplicada`, `meta_diverge`, `data_diverge`,
`sala_sem_turma`), `descricao text`, `dados jsonb` (candidatos, números, célula), `situacao` enum `situacao_pendencia`
(`aberta`, `resolvida`, `sem_objeto`), `resolvida_por`, `resolvida_em`, `resolucao jsonb`. Admin lê e resolve.

## ~~`cronograma_apelidos_de_instrutor`~~ — saiu em 08/12/2026 (D-E11)

Era o de-para texto → instrutor, com nome de pessoa. Saiu com a sequência `CRN-` (`20261208150444`; vazia no remoto). E
`cronograma_pendencias` recusa pendência de instrutor (`crp_sem_pendencia_de_instrutor`, D-E13).

## `alocacoes_de_sala` — turma × sala × período

`turma_id` → `turmas`, `sala_id` → `config_listas` (lista `salas`, conferido por gatilho de domínio existente com a chave estável),
`inicio date`, `fim date` (CHECK `fim >= inicio`), `origem` text (`proens` | `tela`), `importacao_id null`, `observacao`.
**Nenhuma `EXCLUDE`** (`RN-CONF-01`, `RF-CRONOS-10`): sobreposição é alerta calculado na leitura. Leitura: quem alcança a turma;
escrita: `cronograma:editar`.

## View nova `vw_cronograma_fatos_por_instrutor` (`security_invoker`)

`turma_id, disciplina_id, data, tempos, origem, categoria_normativa, instrutor_id` — `registros_aula` salvos (o `instrutor_id` e
cada elemento de `instrutores_adicionais`, cada um com os TA inteiros — RD-9), `ta_fora_do_dsa`, `atividades_nao_letivas` salvas
(`instrutor_id`; `conta_como` e `categoria_normativa` para a linha), sessões/vistas pelo responsável quando houver. **Não substitui
`vw_chd_por_fato`**: o total da turma continua vindo dela.

## RPC `public.gravar_previsto_da_turma(p_turma uuid, p_linhas jsonb, p_importacao uuid) returns jsonb`

`SECURITY INVOKER` (a RLS vale), porteiro `cronograma:editar`: inativa as linhas ativas da turma com `importacao_id` não nulo que
não estão no lote, insere/atualiza as linhas do lote (chave: `ordem` + `rotulo` + `tipo`) e as células; devolve contagens
(`inseridas`, `alteradas`, `inativadas`). Tudo ou nada.

## Matriz e parâmetro

- `perfil_permissao`: `cronograma:ler` = `true` nos nove perfis; `cronograma:editar` = `true` só em `admin`.
- `config_parametros`: `cronograma.limite_semanal_instrutor` = `15`, natureza `operacional`, com a origem («CRONOS 2027 v13,
  PREMISSAS: limite por instrutor 15 TA/semana»).

## Sequências (`app`)

`CRL-` (`cronograma_linhas`), `CRC-` (`cronograma_celulas`), `CRI-` (importações), `CRP-` (pendências), `ASL-` (alocações) — o
`CRN-` (apelidos) saiu em 08/12/2026 — — declaradas em `carregar.avancar_sequencias` (ETL) e cobertas por `sequencias-apos-restaurar.test.ts`.

## Estados

- Linha/célula: `ativo` → `inativo` (reimportação que remove; edição que apaga) — nunca `DELETE`.
- Pendência: `aberta` → `resolvida` | `sem_objeto`.
- Importação: `ativo` (gravada) — a prévia **não** grava nada; só a confirmação cria a importação e as pendências.
