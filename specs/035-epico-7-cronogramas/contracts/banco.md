# Contrato do banco — Spec 035 (uma migration, só acréscimo)

`supabase/migrations/<carimbo UTC>_cronograma_previsto_e_salas.sql`

1. Enums `tipo_linha_cronograma`, `tipo_importacao_cronograma`, `situacao_pendencia`.
2. Sequências `app.seq_cronograma_linha` … e funções `app.proximo_codigo_cronograma_linha()` (`CRL-NNNNNN`) etc., com `grant execute
   … to authenticated, service_role` (gotcha 5.1).
3. Tabelas de [data-model.md](../data-model.md), cada uma com RLS, policies (`ler` por `app.alcanca_turma`; `criar`/`editar` por
   `coalesce(app.pode('cronograma','editar'), false)`; apelidos/importações/pendências: ler e escrever só com `cronograma:editar`),
   índices, `app.set_auditoria()`, `revoke delete, truncate`.
4. Trilha `cronograma_alteracoes` + gatilhos (`AFTER` nas duas tabelas; imutabilidade por gatilho de comando).
5. View `vw_cronograma_fatos_por_instrutor with (security_invoker = true)`; `revoke insert, update, delete, truncate`; `revoke all
   from anon`; `grant select to authenticated`.
6. RPC `public.gravar_previsto_da_turma(uuid, jsonb, uuid)` (`SECURITY INVOKER`, `set search_path`), porteiro
   `coalesce(app.pode('cronograma','editar'), false) is not true → 42501` (gotcha 15), tudo numa transação.
7. Matriz: `cronograma:ler` (9 × `true`), `cronograma:editar` (só `admin`), `on conflict do update`.
8. Parâmetro `cronograma.limite_semanal_instrutor` = 15 (`operacional`), `on conflict do nothing`.
9. Comentários de catálogo em toda tabela/coluna/função.

**Reversão** (base descartável): `drop function`, `drop view`, `drop table` (6), `drop type` (3), `delete` das 2 linhas da matriz e
do parâmetro, `drop function/sequence` em `app`. Impressão digital volta a `da3197bf…` (2.929 objetos — medido em 07/12/2026).

**pgTAP `158_cronograma.sql`:** tabelas e colunas; RLS ligada e `FORCE` desligado; zero policy `FOR DELETE` no catálogo inteiro (a
asserção do `107` continua em zero); trilha recusa `UPDATE`/`DELETE`/`TRUNCATE`; `extract(isodow from semana) = 1` recusa terça;
subitem exige linha-mãe; ~~`instrutor_id` × `responsavel_coletivo` exclusivos~~ (as duas colunas saíram — ver abaixo); RPC sem sessão → `42501`; view com `security_invoker`;
matriz com os dois recursos; parâmetro presente; `fim >= inicio` na alocação; **nenhuma `EXCLUDE` em `alocacoes_de_sala`**.


## Emenda de 08/12/2026 — `20261208150444_cronograma_ligado_a_ficha.sql` (D-E11 a D-E14)

Portão 9.4 (altera o que existe), com a autorização do pedido. Acrescenta `cronograma_linhas.turma_disciplina_instrutor_id` (FK
`restrict` para `turma_disciplina_instrutor`; CHECK só no subitem; gatilho `crl_designacao_coerente`, `SECURITY DEFINER`, recusa
com `23514`/`cronograma_designacao_de_outra_linha` a designação de outra turma ou disciplina); **apaga** `instrutor_id`,
`responsavel_coletivo` e `cronograma_apelidos_de_instrutor` (com a sequência e a função do código) — um porteiro recusa a
migration se houver dado nelas (no remoto as três estavam vazias, medido na cópia `remoto-20261208-123707.sql`); acrescenta o
CHECK `crp_sem_pendencia_de_instrutor`; recria a trilha e a RPC sem as colunas que saíram (mesmas assinaturas e privilégios).
pgTAP `158`: `hasnt_column` × 2, `hasnt_table`, o CHECK presente, o gatilho recusando e a pendência de instrutor recusada. Reversão
em `reversao-ligado-a-ficha.sql`, **provada** numa base limpa: com ela, 3.170 objetos `dd39b258…`; revertida, 3.200 `e0ac43a7…`
(a de antes).

## Terceira emenda de 08/12/2026 — `20261208185033_apoinst_eventos_exclusao_de_turma_e_curriculo.sql` e `20261208185035_apoinst_proens_2026_2027.sql` (D-E20 a D-E22)

**(a) O catálogo das APOINST (só acrescenta).** Sequência `app.apoinst_eventos_codigo_seq` e `app.proximo_codigo_apoinst_evento()`
(`APE-NNNNNN`, `security definer` — gotcha 5.1); `apoinst_eventos` (ano, nº, tipo `evento|apoio_diverso`, comissão, atividade, curso
do PROENS, época em texto e em datas, dias, dias de mar, pernoite, meios, diretiva, prioridade, CLG, custo, conjugação, observações,
fonte, `inicio_planejado`/`fim_planejado` opcionais — o dia exato do Admin —, `situacao_manual` `cancelada|nao_realizada` com
justificativa ≥ 5, status, auditoria; `unique (ano, tipo, numero)`); `apoinst_eventos_turmas` (evento × turma, status);
`atividades_nao_letivas.apoinst_evento_id` e `apoinst_planejadas.evento_id` (nuláveis, FK `restrict`); a view
`vw_apoinst_eventos_execucao` (`security_invoker`: lançamentos, TA, primeira e última data por evento × turma, pelo vínculo direto
e pela APOINST planejada); RLS: ler = `app.pode('atividades_nao_letivas','ler')`, escrever = `app.pode('apoinst_eventos','editar')`
(+ `app.alcanca_turma` no vínculo); a matriz ganha `apoinst_eventos:editar` para Admin e Encarregado; a RPC
`public.vincular_apoinst_ao_evento(uuid, uuid)` (`security invoker`, porteiro, marca `app.escrita_fora_do_dsa` — muda SÓ a coluna
do vínculo de um lançamento já salvo, que a guarda da publicação recusaria por UPDATE direto).

**(b) Excluir turma com registros (D-E21).** Matriz `exclusao_de_turma_com_registros:editar` só para o Admin;
`app.exclusao_de_turma_em_curso(uuid)` lê a marca de transação `app.exclusao_de_turma`; os quatro gatilhos das trilhas imutáveis
(`dsa_eventos_da_semana`, `turma_arquivamentos`, `turma_trocas_de_situacao`, `arquivo_avaliacoes_v1`) deixam passar o DELETE da
linha da turma marcada — ⚠️ **e passaram de por instrução a POR LINHA**, porque gatilho por instrução não vê `old` e a marca nunca
casaria (medido no pgTAP 159); os de TRUNCATE ficam como eram. `app.contagens_da_turma(uuid)` + `public.contagens_da_turma`
(jsonb com ~30 contagens; `P0002` se a turma não é alcançada); `app.excluir_turma_com_registros(uuid, text)` + `public.` (porteiro,
`auth.uid()` obrigatório, código digitado `22023/codigo_nao_confere`, rastro em `exclusoes_registradas` com `modo: 'com_registros'`
e as contagens **antes** de tocar a linha, cascata explícita sobre toda FK filha, conferência `app.referencias_por_fk`, delete da
turma). **Continua sem policy de DELETE** (o pgTAP que conta `polcmd = 'd'` segue em zero): tudo acontece dentro da função.

**(c) A RC-6 emendada (D-E22).** `correcoes_de_curriculo.justificativa` passa a nulável; a matriz `correcao_de_curriculo:editar`
ganha o **Operador** (com Admin, Encarregado e Ajudante); `app.guardar_curriculo_em_uso()` deixa de exigir justificativa (a trilha
continua, com `justificativa` nula quando não dada); `app.proteger_arbitrado()` no UPDATE só barra quem muda a **origem** para
arbitrado/sugestão/decisão — o Operador corrige o TA de um item de origem `curriculo` sem esbarrar nele.

**A migration de dado** `20261208185035`: gerada de `scripts/etl/dados/apoinst/proens-2026.csv` (29 eventos do item 6.4 + 3 apoios
diversos do 6.5) e `proens-2027.csv` (30 eventos do Anexo C) por `scripts/etl/gerar_migration_apoinst.py`; idempotente
(`on conflict (ano, tipo, numero)`), abstém-se em base sem cursos, vínculo pela turma do código (`T1`/`T2` do PROENS); no ETL local
entra pela **ETAPA 6e**. Medido no local: **62** eventos, **68** vínculos, todos com ao menos uma turma, **28** com dia exato (os
que o TickTick confirmava dentro da época do PROENS).

pgTAP `159_apoinst_exclusao_curriculo.sql` (**20** asserções): estrutura, matriz, `security_invoker` da view, a recusa sem marca
(`42501`) e a aceitação com a marca (bloco `DO`), as colunas novas, a justificativa nulável, o Operador na matriz. RLS
`tests/invariantes/rls/apoinst-e-exclusao.test.ts` (**6** casos): operador não inclui evento (42501) e admin inclui e vincula;
visualização lê; o UPDATE direto do lançamento salvo é recusado (`lancamento_salvo_so_pelo_salvar`) e a RPC vincula; Operador e
Encarregado recusados na exclusão com registros e o Admin exclui (rastro conferido); o Operador corrige o currículo em uso (o caso
que discrimina a RC-6 emendada). Reversão em `reversao-terceira-emenda.sql` (para se houver lançamento apontando evento).
