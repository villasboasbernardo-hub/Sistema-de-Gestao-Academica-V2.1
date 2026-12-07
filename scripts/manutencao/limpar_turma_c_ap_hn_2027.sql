-- =====================================================================================================================
-- Limpeza dos registros da turma "C-Ap-HN 2027" no banco REMOTO, para relançá-la com o Currículo 3 (vigência 2027).
-- Pedido de Bernardo Villas Boas, 07/12/2026, pelo /corrigir. Correção de DADO, não de esquema: nada de migration.
--
-- AS DUAS GUARDAS, lidas no banco (as definições em vigor):
--   * Excluir a turma — `app.registros_da_turma(p_turma_id)` (chamada por `public.impedimentos_de_exclusao_da_turma`):
--     registros_aula, avaliacoes, atividades_nao_letivas, dias_parados (QUALQUER status), ta_fora_do_dsa,
--     dsa_eventos_da_semana, turma_trocas_de_situacao, turma_arquivamentos, previstos_proens_turma,
--     previstos_proens_alteracoes, planejamento_anual (turma_prevista_id), avaliacoes_curriculo_turma,
--     avaliacoes_curriculo_arbitragens, feriado_turma (só ativa), arquivo_avaliacoes_v1 (pelo código da turma); e, por
--     `app.referencias_por_fk`, toda tabela com FK para turmas / turma_disciplina / turma_disciplina_instrutor fora da
--     estrutura — hoje: dsa_regime_da_semana, turma_regime_vigencia, ajustes_de_avaliacao, apoinst_planejadas,
--     marcacoes_de_atividade.
--   * "A turma já tem lançamento" no Editar (o currículo trava) — `app.turma_tem_lancamento_no_dsa(p_turma)`:
--     registros_aula (ativo e salvo), avaliacoes (vivas e salvas), atividades_nao_letivas (ativa e salva, da turma ou
--     GLOBAL no período dela) e dias_parados ATIVOS (da turma ou globais no período dela).
--
-- ⚠️ O QUE ESTE SCRIPT NÃO APAGA, e por quê:
--   * dsa_eventos_da_semana, turma_trocas_de_situacao, turma_arquivamentos, avaliacoes_curriculo_arbitragens e
--     previstos_proens_alteracoes são TRILHAS IMUTÁVEIS: um gatilho recusa DELETE (regras 4 e 5). Tentar apagar faria
--     a transação inteira falhar. Enquanto existirem, o Excluir da turma continua indisponível (PEND-025-4).
--   * turma_disciplina, turma_disciplina_instrutor e turma_disciplina_unidade são a ESTRUTURA da turma (as linhas da
--     grade), que a troca de currículo refaz sozinha; turma_regime_vigencia é configuração da turma. Só contadas.
--   * A turma em si.
--
-- USO
--   (a) só leitura — as contagens: rodar SÓ a seção (a).
--   (b)+(c) — backup e DELETE: a transação abaixo só age com a confirmação na MESMA sessão:
--         set limpeza.confirmar = 'C-Ap-HN 2027';
--       sem ela, avisa e não grava nada. Antes: o backup do remoto (`python -m scripts.manutencao.dado_do_remoto
--       --somente-copia`), citado no relatório.
--   As cópias de (b) vão para o esquema `backup_manutencao`, NÃO exposto pela API (o PostgREST só expõe `public`), com
--   o acesso de `anon` e `authenticated` revogado — uma tabela de backup em `public` ficaria legível pela API.
-- =====================================================================================================================

-- ---------------------------------------------------------------- (a) CONTAGENS — só leitura
with turma as (
  select t.id, t.codigo from public.turmas t where t.codigo = 'C-Ap-HN 2027' and t.ano_letivo = 2027
), confere as (
  select case when (select count(*) from turma) = 1 then 1
              else 1 / 0 end as uma_so   -- aborta se não houver EXATAMENTE uma turma
)
select tabela, linhas, destino from confere, (
  select 'registros_aula' as tabela, (select count(*) from public.registros_aula x, turma where x.turma_id = turma.id) as linhas, 'apaga' as destino
  union all select 'avaliacoes', (select count(*) from public.avaliacoes x, turma where x.turma_id = turma.id), 'apaga'
  union all select 'atividades_nao_letivas', (select count(*) from public.atividades_nao_letivas x, turma where x.turma_id = turma.id), 'apaga'
  union all select 'dias_parados', (select count(*) from public.dias_parados x, turma where x.turma_id = turma.id), 'apaga'
  union all select 'ta_fora_do_dsa', (select count(*) from public.ta_fora_do_dsa x, turma where x.turma_id = turma.id), 'apaga'
  union all select 'dsa_regime_da_semana', (select count(*) from public.dsa_regime_da_semana x, turma where x.turma_id = turma.id), 'apaga'
  union all select 'previstos_proens_turma', (select count(*) from public.previstos_proens_turma x, turma where x.turma_id = turma.id), 'apaga'
  union all select 'planejamento_anual', (select count(*) from public.planejamento_anual x, turma where x.turma_prevista_id = turma.id), 'apaga'
  union all select 'avaliacoes_curriculo_turma', (select count(*) from public.avaliacoes_curriculo_turma x, turma where x.turma_id = turma.id), 'apaga'
  union all select 'feriado_turma', (select count(*) from public.feriado_turma x, turma where x.turma_id = turma.id), 'apaga'
  union all select 'ajustes_de_avaliacao', (select count(*) from public.ajustes_de_avaliacao x, turma where x.turma_id = turma.id), 'apaga'
  union all select 'apoinst_planejadas', (select count(*) from public.apoinst_planejadas x, turma where x.turma_id = turma.id), 'apaga'
  union all select 'marcacoes_de_atividade', (select count(*) from public.marcacoes_de_atividade x, turma where x.turma_id = turma.id), 'apaga'
  union all select 'dsa_eventos_da_semana', (select count(*) from public.dsa_eventos_da_semana x, turma where x.turma_id = turma.id), 'FICA (trilha imutável)'
  union all select 'turma_trocas_de_situacao', (select count(*) from public.turma_trocas_de_situacao x, turma where x.turma_id = turma.id), 'FICA (trilha imutável)'
  union all select 'turma_arquivamentos', (select count(*) from public.turma_arquivamentos x, turma where x.turma_id = turma.id), 'FICA (trilha imutável)'
  union all select 'avaliacoes_curriculo_arbitragens', (select count(*) from public.avaliacoes_curriculo_arbitragens x, turma where x.turma_id = turma.id), 'FICA (trilha imutável)'
  union all select 'previstos_proens_alteracoes', (select count(*) from public.previstos_proens_alteracoes x, turma where x.turma_id = turma.id), 'FICA (trilha imutável)'
  union all select 'arquivo_avaliacoes_v1', (select count(*) from public.arquivo_avaliacoes_v1 x, turma where x.turma_codigo_v1 = turma.codigo), 'FICA (arquivo da v1)'
  union all select 'turma_disciplina', (select count(*) from public.turma_disciplina x, turma where x.turma_id = turma.id), 'FICA (estrutura)'
  union all select 'turma_disciplina_instrutor', (select count(*) from public.turma_disciplina_instrutor x join public.turma_disciplina td on td.id = x.turma_disciplina_id, turma where td.turma_id = turma.id), 'FICA (estrutura)'
  union all select 'turma_disciplina_unidade', (select count(*) from public.turma_disciplina_unidade x join public.turma_disciplina td on td.id = x.turma_disciplina_id, turma where td.turma_id = turma.id), 'FICA (estrutura)'
  union all select 'turma_regime_vigencia', (select count(*) from public.turma_regime_vigencia x, turma where x.turma_id = turma.id), 'FICA (configuração)'
  union all select 'GUARDA Excluir: ' || coalesce(array_to_string(app.registros_da_turma(turma.id), ', '), '(nenhuma)'), null, '' from turma
  union all select 'GUARDA Editar (tem lançamento): ' || app.turma_tem_lancamento_no_dsa(turma.id)::text, null, '' from turma
) contagem;
-- ---------------------------------------------------------------- fim da seção (a)

-- ---------------------------------------------------------------- (b) BACKUP e (c) DELETE — só com a confirmação
begin;
do $limpeza$
declare
  v_turma  uuid;
  v_n      integer;
  t        text;
  v_tabelas constant text[] := array['registros_aula', 'avaliacoes', 'atividades_nao_letivas', 'dias_parados',
    'ta_fora_do_dsa', 'dsa_regime_da_semana', 'previstos_proens_turma', 'avaliacoes_curriculo_turma', 'feriado_turma',
    'ajustes_de_avaliacao', 'apoinst_planejadas', 'marcacoes_de_atividade'];
begin
  if current_setting('limpeza.confirmar', true) is distinct from 'C-Ap-HN 2027' then
    raise notice 'limpeza: SEM a confirmação (set limpeza.confirmar = ''C-Ap-HN 2027'') — nada foi gravado.';
    return;
  end if;
  select count(*) into v_n from public.turmas where codigo = 'C-Ap-HN 2027' and ano_letivo = 2027;
  if v_n <> 1 then
    raise exception 'limpeza: esperava exatamente 1 turma "C-Ap-HN 2027" de 2027, há %.', v_n;
  end if;
  select id into v_turma from public.turmas where codigo = 'C-Ap-HN 2027' and ano_letivo = 2027;

  -- (b) o backup, num esquema NÃO exposto pela API
  create schema if not exists backup_manutencao;
  revoke all on schema backup_manutencao from public, anon, authenticated;
  foreach t in array v_tabelas || array['planejamento_anual'] loop
    execute format('create table if not exists backup_manutencao.%I as select * from public.%I where false',
                   'backup_c_ap_hn_2027_' || t, t);
    execute format('insert into backup_manutencao.%I select * from public.%I where %I = $1',
                   'backup_c_ap_hn_2027_' || t, t,
                   case when t = 'planejamento_anual' then 'turma_prevista_id' else 'turma_id' end) using v_turma;
    get diagnostics v_n = row_count;
    raise notice 'backup: % — % linha(s)', t, v_n;
  end loop;

  -- (c) o DELETE, com a contagem antes e depois. A ordem respeita as FKs (`restrict`).
  foreach t in array v_tabelas || array['planejamento_anual'] loop
    execute format('select count(*) from public.%I where %I = $1', t,
                   case when t = 'planejamento_anual' then 'turma_prevista_id' else 'turma_id' end)
      into v_n using v_turma;
    raise notice 'antes: % — %', t, v_n;
    execute format('delete from public.%I where %I = $1', t,
                   case when t = 'planejamento_anual' then 'turma_prevista_id' else 'turma_id' end) using v_turma;
    execute format('select count(*) from public.%I where %I = $1', t,
                   case when t = 'planejamento_anual' then 'turma_prevista_id' else 'turma_id' end)
      into v_n using v_turma;
    raise notice 'depois: % — %', t, v_n;
  end loop;
  raise notice 'guarda do Editar depois da limpeza (tem lançamento): %', app.turma_tem_lancamento_no_dsa(v_turma);
  raise notice 'guarda do Excluir depois da limpeza: %', app.registros_da_turma(v_turma);
end;
$limpeza$;
commit;
