-- =====================================================================================
-- 167_publicacao_pelo_encarregado.sql — Bloco 30 (spec 046), item 7.
-- O que discrimina: a alteração SALVA não muda a CH; publicada, muda. Quem publica, com sessão de verdade, é
-- `tests/invariantes/rls/publicacao-do-dsa.test.ts`.
-- =====================================================================================
begin;
select plan(13);

select results_eq(
  $$select perfil::text from public.perfil_permissao where recurso = 'publicacao_do_dsa' and acao = 'editar' and permitido
     order by 1$$,
  $$values ('admin'), ('ajudante_administracao_academica'), ('encarregado_administracao_academica'),
           ('encarregado_ensino_a_distancia')$$,
  'publicam o Encarregado e o Ajudante da Adm. Acadêmica, o Encarregado de EAD e o Admin');
select ok('publicacao_pelo_encarregado' = any (public.capacidades_do_banco()), 'o banco diz à tela que a regra mudou');

-- A turma, montada fora de sessão.
insert into auth.users (id, email) values ('a1670000-0000-0000-0000-000000000001', 't167@ciaara.teste');
insert into public.usuarios (codigo, auth_user_id, email, nome, perfil, escopo_curso)
values ('T167-USR', 'a1670000-0000-0000-0000-000000000001', 't167@ciaara.teste', 'Prova 167',
        'encarregado_administracao_academica', 'geral');
select public.criar_curso_com_regime(
  '{"codigo":"T167-CUR","nome_curso":"Curso 167","classificacao":"especial","modalidade":"presencial","duracao_dias":100}'::jsonb,
  '{"regime_tempos":8,"ta_duracao_min":45,"intervalo_manha_min":10,"intervalo_tarde_min":10,"hora_inicio_manha":"07:30","hora_inicio_tarde":"13:30","vigente_de":"2020-01-01"}'::jsonb);
insert into public.turmas (curso_id, ano_letivo, turma, modalidade, status, data_inicio, data_termino, codigo)
select id, 2046, 'T1', 'presencial', 'ativa', date '2046-02-01', date '2046-11-30', 'T167-CUR T1 2046'
  from public.cursos where codigo = 'T167-CUR';
insert into public.disciplinas (curso_id, cod_disciplina, nome_disciplina, carga_horaria_tempos)
select id, 'I', 'Disciplina I', 40 from public.cursos where codigo = 'T167-CUR';
insert into public.instrutores (id, codigo, posto_graduacao, esp_hab_obs, nome_completo, categoria, om) values
  ('c1670000-0000-0000-0000-000000000001', 'T167-INS', 'CT', 'AA', 'Instrutor T167', 'Militar', 'CIAARA');
create temporary table _t as
  select t.id as turma, t.curso_id as curso, d.id as disc from public.turmas t join public.disciplinas d on d.curso_id = t.curso_id
   where t.codigo = 'T167-CUR T1 2046';
create function pg_temp.ch() returns bigint language sql as
  $$select ta_aula::bigint from public.vw_carga_horaria_turma where turma_id = (select turma from _t)$$;
create function pg_temp.por_salvar() returns integer language sql as
  $$select public.rascunhos_por_salvar_na_semana((select turma from _t), 2046::smallint, 10::smallint, '2046-03-05', '2046-03-10')$$;

select set_config('request.jwt.claim.sub', 'a1670000-0000-0000-0000-000000000001', true);
select public.gravar_rascunho_do_dsa(jsonb_build_array(jsonb_build_object(
  'acao', 'inserir', 'tabela', 'registros_aula', 'campos', jsonb_build_object(
    'id', 'b1670000-0000-0000-0000-000000000001', 'codigo', 'T167-AULA-1', 'turma_id', (select turma from _t),
    'curso_id', (select curso from _t), 'disciplina_id', (select disc from _t),
    'instrutor_id', 'c1670000-0000-0000-0000-000000000001', 'data', '2046-03-07',
    'ta_inicial', 1, 'tempos_consumidos', 2, 'categoria_normativa', 'aula', 'conteudo_resumo', 'Tópico T167'))));
select public.salvar_semana_do_dsa((select turma from _t), 2046::smallint, 10::smallint, '2046-03-05', '2046-03-10');
select is(pg_temp.ch(), 2::bigint, 'a minuta da semana nunca publicada conta ao salvar (RP-0)');
select public.publicar_semana_do_dsa((select turma from _t), 2046::smallint, 10::smallint, '2046-03-05', '2046-03-10', '{"dados":{}}');

select public.iniciar_alteracao_do_dsa((select turma from _t), 2046::smallint, 10::smallint);
select public.gravar_rascunho_do_dsa(jsonb_build_array(jsonb_build_object(
  'acao', 'atualizar', 'tabela', 'registros_aula', 'id', 'b1670000-0000-0000-0000-000000000001',
  'campos', jsonb_build_object('tempos_consumidos', 4))));
select is(public.salvar_semana_do_dsa((select turma from _t), 2046::smallint, 10::smallint, '2046-03-05', '2046-03-10'), 1,
  'salvar a alteração diz quantas mudanças esperam a publicação');
select is(pg_temp.ch(), 2::bigint, '⚠️ a alteração SALVA não conta');
select is(pg_temp.por_salvar(), 0, 'depois de salvar, nada está por salvar');
select is(public.registrar_alteracao_do_dsa((select turma from _t), 2046::smallint, 10::smallint, '2046-03-05', '2046-03-10'), 1,
  'quem publica registra a alteração');
select is(
  public.publicar_semana_do_dsa((select turma from _t), 2046::smallint, 10::smallint, '2046-03-05', '2046-03-10', '{"dados":{}}',
    'Mudança de quatro tempos')::int, 1, 'publica a ALT 1');
select is(pg_temp.ch(), 4::bigint, '⚠️ publicada, a alteração conta');

-- Desistir: a semana volta a Publicado, o que foi salvo na alteração sai, e publicar depois é recusado.
select public.iniciar_alteracao_do_dsa((select turma from _t), 2046::smallint, 10::smallint);
select public.gravar_rascunho_do_dsa(jsonb_build_array(jsonb_build_object(
  'acao', 'atualizar', 'tabela', 'registros_aula', 'id', 'b1670000-0000-0000-0000-000000000001',
  'campos', jsonb_build_object('tempos_consumidos', 6))));
select public.salvar_semana_do_dsa((select turma from _t), 2046::smallint, 10::smallint, '2046-03-05', '2046-03-10');
select is(public.descartar_rascunho_do_dsa((select turma from _t), 2046::smallint, 10::smallint, '2046-03-05', '2046-03-10'), 1,
  'desistir da alteração desfaz a mudança salva');
select ok(public.dsa_travado_na_data((select turma from _t), '2046-03-07'), '⚠️ e a semana volta a publicada');
select is(pg_temp.ch(), 4::bigint, 'a CH fica a da ALT 1');
select throws_ok(
  $$select public.publicar_semana_do_dsa((select turma from _t), 2046::smallint, 10::smallint, '2046-03-05', '2046-03-10', '{"dados":{}}',
    'Publicar depois de desistir')$$, '23514', null, 'publicar depois de desistir é recusado');

select * from finish();
rollback;
