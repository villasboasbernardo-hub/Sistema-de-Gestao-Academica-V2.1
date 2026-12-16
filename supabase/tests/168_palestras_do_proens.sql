-- =====================================================================================
-- 168_palestras_do_proens.sql — Bloco 30 (spec 046), item 9.
-- O que discrimina: a palestra do PROENS só se vincula na turma ligada, e não vai para o currículo novo.
-- =====================================================================================
begin;
select plan(6);

select ok('palestras_do_proens' = any (public.capacidades_do_banco()), 'o banco diz à tela que tem as palestras do PROENS');
select ok(not has_table_privilege('authenticated', 'public.palestras_do_proens', 'DELETE'), 'ninguém apaga pela API');

insert into auth.users (id, email) values ('a1680000-0000-0000-0000-000000000001', 't168@ciaara.teste');
insert into public.usuarios (codigo, auth_user_id, email, nome, perfil, escopo_curso)
values ('T168-USR', 'a1680000-0000-0000-0000-000000000001', 't168@ciaara.teste', 'Prova 168',
        'encarregado_administracao_academica', 'geral');
select public.criar_curso_com_regime(
  '{"codigo":"T168-CUR","nome_curso":"Curso 168","classificacao":"especial","modalidade":"presencial","duracao_dias":100}'::jsonb,
  '{"regime_tempos":8,"ta_duracao_min":45,"intervalo_manha_min":10,"intervalo_tarde_min":10,"hora_inicio_manha":"07:30","hora_inicio_tarde":"13:30","vigente_de":"2020-01-01"}'::jsonb);
insert into public.turmas (curso_id, ano_letivo, turma, modalidade, status, data_inicio, data_termino, codigo)
select c.id, 2046, x.t, 'presencial', 'ativa', date '2046-02-01', date '2046-11-30', 'T168-CUR ' || x.t || ' 2046'
  from public.cursos c, (values ('T1'), ('T2')) x(t) where c.codigo = 'T168-CUR';
insert into public.aec_previstas_curriculo (curso_id, curriculo_id, nome, tipo_atividade_id, do_proens)
select t.curso_id, t.curriculo_id, x.nome, l.id, x.proens
  from public.turmas t, public.config_listas l, (values ('T168 currículo', false), ('T168 PROENS', true)) x(nome, proens)
 where t.codigo = 'T168-CUR T1 2046' and l.lista = 'tipos_atividade' and l.valor = 'Palestra';
insert into public.palestras_do_proens (prevista_id, turma_id, secao)
select p.id, t.id, '6.1' from public.aec_previstas_curriculo p, public.turmas t
 where p.nome = 'T168 PROENS' and t.codigo = 'T168-CUR T1 2046';

create function pg_temp.marcar(p_turma text, p_prevista text) returns void language sql as $$
  insert into public.marcacoes_de_atividade (turma_id, atividade_prevista_id, situacao, justificativa)
  select t.id, p.id, 'cumprida', 'prova do teste 168' from public.turmas t, public.aec_previstas_curriculo p
   where t.codigo = p_turma and p.nome = p_prevista;
$$;
select lives_ok($$select pg_temp.marcar('T168-CUR T1 2046', 'T168 PROENS')$$, 'na turma ligada, marca');
select throws_ok($$select pg_temp.marcar('T168-CUR T2 2046', 'T168 PROENS')$$, '23514', null,
                 'na outra turma do mesmo currículo, o banco recusa');
select lives_ok($$select pg_temp.marcar('T168-CUR T2 2046', 'T168 currículo')$$, 'a do currículo vale para as duas');

select set_config('request.jwt.claims', '{"sub":"a1680000-0000-0000-0000-000000000001","role":"authenticated"}', true);
create temporary table _novo as
  select public.criar_curriculo((select id from public.cursos where codigo = 'T168-CUR'),
                                date '2047-01-01', 'novo', date '2046-12-01') as id;
select results_eq(
  $$select p.nome from public.aec_previstas_curriculo p join _novo n on n.id = p.curriculo_id$$,
  $$values ('T168 currículo'::text)$$, 'o currículo novo não herda a do PROENS');

select * from finish();
rollback;
