-- =====================================================================================
-- 170_posto_e_funcao_no_cadastro.sql — Bloco 32 (Bernardo, 17/12/2026): posto e função no cadastro da conta, e o DSA
-- assina por eles. O que discrimina: o posto da conta vale sobre o do instrutor; vazio, volta o do instrutor.
-- =====================================================================================
begin;
select plan(9);

select has_column('public', 'usuarios', 'posto_graduacao', 'a conta tem posto ou graduação');
select has_column('public', 'usuarios', 'funcao', 'a conta tem função');
select ok('posto_e_funcao_da_conta' = any (public.capacidades_do_banco()), 'o banco diz à tela que a conta tem assinatura');

insert into auth.users (id, email) values ('a1700000-0000-0000-0000-000000000001', 't170@ciaara.teste');
-- Um segundo Admin com acesso: no banco limpo, rebaixar a única conta Admin é recusado (`ultimo_admin`).
insert into auth.users (id, email) values ('a1700000-0000-0000-0000-000000000002', 't170b@ciaara.teste');
insert into public.usuarios (codigo, auth_user_id, email, nome, perfil, escopo_curso)
values ('T170-ADM', 'a1700000-0000-0000-0000-000000000002', 't170b@ciaara.teste', 'Prova 170 B', 'admin', 'geral');
insert into public.instrutores (id, codigo, posto_graduacao, esp_hab_obs, nome_completo, categoria, om) values
  ('c1700000-0000-0000-0000-000000000001', 'T170-INS', 'CT', 'AA', 'Instrutor T170', 'Militar', 'CIAARA');
insert into public.usuarios (codigo, auth_user_id, email, nome, perfil, escopo_curso, instrutor_id)
values ('T170-USR', 'a1700000-0000-0000-0000-000000000001', 't170@ciaara.teste', 'Prova 170', 'admin', 'geral',
        'c1700000-0000-0000-0000-000000000001');
select public.criar_curso_com_regime(
  '{"codigo":"T170-CUR","nome_curso":"Curso 170","classificacao":"especial","modalidade":"presencial","duracao_dias":100}'::jsonb,
  '{"regime_tempos":8,"ta_duracao_min":45,"intervalo_manha_min":10,"intervalo_tarde_min":10,"hora_inicio_manha":"07:30","hora_inicio_tarde":"13:30","vigente_de":"2020-01-01"}'::jsonb);
insert into public.turmas (curso_id, ano_letivo, turma, modalidade, status, data_inicio, data_termino, codigo)
select id, 2046, 'T1', 'presencial', 'ativa', date '2046-02-01', date '2046-11-30', 'T170-CUR T1 2046'
  from public.cursos where codigo = 'T170-CUR';
create temporary table _t as select id as turma from public.turmas where codigo = 'T170-CUR T1 2046';
grant select on _t to authenticated;

select set_config('request.jwt.claim.sub', 'a1700000-0000-0000-0000-000000000001', true);
set local role authenticated;
select results_eq(
  $$select posto, especialidade, funcao from public.assinantes_do_dsa((select turma from _t), 2046::smallint, 10::smallint)
     where papel = 'sessao'$$,
  $$values ('CT'::text, 'AA'::text, null::text)$$,
  'sem posto na conta, assina pelo instrutor ligado a ela, como antes');
reset role;

update public.usuarios set posto_graduacao = 'Primeiro-Tenente', funcao = 'Encarregado da Divisão de Administração Acadêmica'
 where codigo = 'T170-USR';
set local role authenticated;
select results_eq(
  $$select posto, especialidade, funcao from public.assinantes_do_dsa((select turma from _t), 2046::smallint, 10::smallint)
     where papel = 'sessao'$$,
  $$values ('Primeiro-Tenente'::text, null::text, 'Encarregado da Divisão de Administração Acadêmica'::text)$$,
  'com posto e função na conta, o DSA assina por eles');
reset role;

-- SG-01: quem não é admin não grava posto, função nem instrutor ligado na própria conta.
update public.usuarios set perfil = 'operador' where codigo = 'T170-USR';
set local role authenticated;
select throws_ok(
  $$update public.usuarios set funcao = 'Comandante' where auth_user_id = 'a1700000-0000-0000-0000-000000000001'$$,
  '42501', null, 'o operador não grava função na própria conta');
select lives_ok(
  $$update public.usuarios set nome_exibicao = 'Prova' where auth_user_id = 'a1700000-0000-0000-0000-000000000001'$$,
  'o nome de exibição continua da pessoa');
reset role;

-- O primeiro login liga a credencial à conta (`app.vincular_credencial`, security definer, com a sessão da pessoa no
-- JWT): o porteiro deixa o vínculo do nulo, e recusa trocar um vínculo que já existe.
select set_config('request.jwt.claim.sub', '', true);
update public.usuarios set auth_user_id = null where codigo = 'T170-USR';
select set_config('request.jwt.claim.sub', 'a1700000-0000-0000-0000-000000000001', true);
select results_eq(
  $$with feito as (update public.usuarios set auth_user_id = 'a1700000-0000-0000-0000-000000000001'
                    where codigo = 'T170-USR' returning 1) select count(*)::int from feito$$,
  array[1], 'o primeiro vínculo da credencial continua livre');
select throws_ok(
  $$update public.usuarios set auth_user_id = 'a1700000-0000-0000-0000-000000000009' where codigo = 'T170-USR'$$,
  '42501', null, 'trocar um vínculo que já existe é do Admin');

select * from finish();
rollback;
