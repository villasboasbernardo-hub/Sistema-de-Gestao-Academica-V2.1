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
