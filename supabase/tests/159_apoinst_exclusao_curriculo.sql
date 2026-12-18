-- =====================================================================================
-- 159_apoinst_exclusao_curriculo.sql — Spec 035, terceira emenda de 08/12/2026 (D-E20, D-E21, D-E22).
-- -------------------------------------------------------------------------------------
-- Estrutura e regra de banco (DoD 3): o catálogo das APOINST, a exclusão de turma COM registros (a marca de transação
-- e os gatilhos imutáveis) e a RC-6 emendada. Permissão NÃO mora aqui (DoD 4): quem prova «quem pode o quê» é
-- `tests/invariantes/rls/apoinst-e-exclusao.test.ts`, com sessão. O que se prova do porteiro da RPC é que ela levanta
-- exceção por conta própria sem sessão (gotcha 15).
-- =====================================================================================
begin;
select plan(20);

-- ── (a) o catálogo das APOINST ──
select has_table('public', 'apoinst_eventos', 'D-E20 · apoinst_eventos existe');
select has_table('public', 'apoinst_eventos_turmas', 'D-E20 · apoinst_eventos_turmas existe');
select has_column('public', 'atividades_nao_letivas', 'apoinst_evento_id', 'D-E20 · o lançamento aponta o evento');
select has_column('public', 'apoinst_planejadas', 'evento_id', 'D-E20 · a APOINST planejada aponta o evento');
select ok(
  (select bool_and(relrowsecurity) from pg_class
    where oid in ('public.apoinst_eventos'::regclass, 'public.apoinst_eventos_turmas'::regclass)),
  'D-E20 · as duas tabelas têm RLS');
select is((select count(*)::int from pg_policy where polcmd = 'd'), 0,
  'Regra 4 · ZERO policies FOR DELETE no catálogo inteiro — a emenda não acrescentou nenhuma');
select ok(
  not has_table_privilege('authenticated', 'public.apoinst_eventos', 'DELETE')
  and not has_table_privilege('authenticated', 'public.apoinst_eventos_turmas', 'DELETE'),
  'Regra 4 · authenticated não apaga evento nem vínculo (revoke)');
select ok(
  (select reloptions @> array['security_invoker=true'] from pg_class
    where oid = 'public.vw_apoinst_eventos_execucao'::regclass),
  'Gotcha 10 · vw_apoinst_eventos_execucao com security_invoker');
-- Desde 17/12/2026 (Bernardo, Bloco 32) o Ajudante da Administração Acadêmica pode o mesmo que o Encarregado.
select set_eq(
  $$select perfil::text from public.perfil_permissao where recurso = 'apoinst_eventos' and acao = 'editar' and permitido$$,
  $$values ('admin'), ('encarregado_administracao_academica'), ('ajudante_administracao_academica'),
          ('encarregado_ensino_a_distancia')$$,
  'D-E20 · apoinst_eventos:editar no Admin, no Encarregado e no Ajudante');
select ok(
  (select count(*) from public.cursos) > 0 or (select count(*) from public.apoinst_eventos) = 0,
  'D-E20 · a migration de dado se abstém na base limpa (sem cursos) — o catálogo vem pela ETAPA 6e no local');

-- ── (b) excluir turma com registros ──
select set_eq(
  $$select perfil::text from public.perfil_permissao where recurso = 'exclusao_de_turma_com_registros' and acao = 'editar' and permitido$$,
  $$values ('admin')$$,
  'D-E21 · exclusao_de_turma_com_registros:editar só no Admin');
select throws_ok(
  $$select public.excluir_turma_com_registros('00000000-0000-0000-0000-000000000001', 'X')$$,
  '42501', null,
  'D-E21 / gotcha 15 · sem sessão a RPC recusa por conta própria (não falha aberto)');
select ok(not has_function_privilege('anon', 'public.excluir_turma_com_registros(uuid, text)', 'EXECUTE'),
  'D-E21 · anon não executa a RPC');

-- a amostra: turma com um evento do DSA (trilha imutável) e um arquivamento
insert into public.cursos (id, codigo, nome_curso, classificacao, modalidade, duracao_dias) values
  ('d1590000-0000-0000-0000-000000000001', 'T159-CR', 'Curso do 159', 'regular', 'presencial', 30);
insert into public.turmas (id, curso_id, turma, ano_letivo, status, modalidade, data_inicio, data_termino) values
  ('d1595000-0000-0000-0000-000000000001', 'd1590000-0000-0000-0000-000000000001', null, 2049, 'planejada', 'presencial',
   '2049-03-01', '2049-06-30');
insert into public.dsa_eventos_da_semana (turma_id, ano, semana, tipo)
  values ('d1595000-0000-0000-0000-000000000001', 2049, 10, 'salvo');
insert into public.turma_arquivamentos (turma_id, acao, observacao, autor_id)
  values ('d1595000-0000-0000-0000-000000000001', 'arquivar', 'amostra do 159', null);

select throws_ok(
  $$delete from public.dsa_eventos_da_semana where turma_id = 'd1595000-0000-0000-0000-000000000001'$$,
  '42501', null,
  'RP-7 · fora da exclusão, a trilha do DSA continua recusando o DELETE (inclusive para o dono)');
select throws_ok(
  $$delete from public.turma_arquivamentos where turma_id = 'd1595000-0000-0000-0000-000000000001'$$,
  '42501', null,
  'D-COR-5 · fora da exclusão, a trilha da turma continua recusando o DELETE');
select throws_ok(
  $$select set_config('app.exclusao_de_turma', 'd1595000-0000-0000-0000-000000000002', true);
    delete from public.dsa_eventos_da_semana where turma_id = 'd1595000-0000-0000-0000-000000000001'$$,
  '42501', null,
  'D-E21 · a marca de OUTRA turma não libera o DELETE desta');
select lives_ok(
  $$select set_config('app.exclusao_de_turma', 'd1595000-0000-0000-0000-000000000001', true);
    delete from public.dsa_eventos_da_semana where turma_id = 'd1595000-0000-0000-0000-000000000001';
    delete from public.turma_arquivamentos where turma_id = 'd1595000-0000-0000-0000-000000000001'$$,
  'D-E21 · com a marca da própria turma, as trilhas aceitam o DELETE (o caso que discrimina)');
select is(
  (select count(*)::int from public.dsa_eventos_da_semana where turma_id = 'd1595000-0000-0000-0000-000000000001'), 0,
  'D-E21 · a linha da trilha saiu com a marca');

-- ── (c) a RC-6 emendada ──
select col_is_null('public', 'correcoes_de_curriculo', 'justificativa',
  'D-E22 · a justificativa da correção do currículo passou a ser opcional');
select set_eq(
  $$select perfil::text from public.perfil_permissao where recurso = 'correcao_de_curriculo' and acao = 'editar' and permitido$$,
  $$values ('admin'), ('encarregado_administracao_academica'), ('ajudante_administracao_academica'), ('operador'),
           ('encarregado_ensino_a_distancia'), ('operador_ensino_a_distancia')$$,
  'D-E22 · correcao_de_curriculo:editar nos quatro perfis (o Operador entrou)');

select * from finish();
rollback;
