-- Bloco 19 (spec 034) — a impressão digital do que JÁ EXISTE nas tabelas que a carga dos currículos de 2027 toca, e
-- das que leem delas. Rodada antes e depois da migration sobre a cópia do remoto: os md5 têm de ser IGUAIS, porque a
-- carga só acrescenta. As linhas da própria carga (`origem_migracao_v1` = o arquivo dela) ficam fora da conta.
-- Uso: docker exec -i <conteiner> psql -U postgres -d postgres -At < este arquivo
with carga as (select '20261207200144_curriculos_2027.sql'::text as arquivo)
select 'curriculos', count(*), md5(string_agg(to_jsonb(t)::text, '|' order by t.id))
  from public.curriculos t, carga where t.origem_migracao_v1 is distinct from carga.arquivo
union all
select 'disciplinas', count(*), md5(string_agg((to_jsonb(t) - 'nome_normalizado')::text, '|' order by t.id))
  from public.disciplinas t, carga where t.origem_migracao_v1 is distinct from carga.arquivo
union all
select 'unidades_ensino', count(*), md5(string_agg(to_jsonb(t)::text, '|' order by t.id))
  from public.unidades_ensino t, carga where t.origem_migracao_v1 is distinct from carga.arquivo
union all
select 'avaliacoes_curriculo', count(*), md5(string_agg(to_jsonb(t)::text, '|' order by t.id))
  from public.avaliacoes_curriculo t, carga where t.origem_migracao_v1 is distinct from carga.arquivo
union all
select 'limites_curriculo', count(*), md5(string_agg(to_jsonb(t)::text, '|' order by t.id))
  from public.limites_curriculo t, carga where t.origem_migracao_v1 is distinct from carga.arquivo
union all
select 'aec_previstas_curriculo', count(*), md5(string_agg(to_jsonb(t)::text, '|' order by t.id))
  from public.aec_previstas_curriculo t, carga where t.origem_migracao_v1 is distinct from carga.arquivo
union all
select 'instrutor_disciplina', count(*), md5(string_agg(to_jsonb(t)::text, '|' order by t.id))
  from public.instrutor_disciplina t, carga where t.origem_migracao_v1 is distinct from carga.arquivo
union all
select 'turmas', count(*), md5(string_agg(to_jsonb(t)::text, '|' order by t.id)) from public.turmas t
union all
select 'turma_disciplina', count(*), md5(string_agg(to_jsonb(t)::text, '|' order by t.id)) from public.turma_disciplina t
union all
select 'turma_disciplina_instrutor', count(*), md5(string_agg(to_jsonb(t)::text, '|' order by t.id))
  from public.turma_disciplina_instrutor t
union all
select 'avaliacoes_planejadas', count(*), md5(string_agg(to_jsonb(t)::text, '|' order by t.id))
  from public.avaliacoes_planejadas t
union all
select 'vw_carga_horaria_turma', count(*), md5(string_agg(to_jsonb(v)::text, '|' order by v.turma_id))
  from public.vw_carga_horaria_turma v
union all
select 'vw_disciplinas_execucao', count(*), md5(string_agg(to_jsonb(v)::text, '|' order by to_jsonb(v)::text))
  from public.vw_disciplinas_execucao v
union all
select 'vw_instrutor_carga_prevista', count(*), md5(string_agg(to_jsonb(v)::text, '|' order by to_jsonb(v)::text))
  from public.vw_instrutor_carga_prevista v
order by 1;
