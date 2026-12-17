-- =====================================================================================
-- 165_matriz_editavel.sql — Bloco 28 (spec 044), item 11: a matriz editada pela tela.
-- -------------------------------------------------------------------------------------
-- O CASO QUE DISCRIMINA (DoD 8): o Admin concede ao Operador, e a mesma sessão é recusada ao mexer na linha do próprio Admin, ao dar
-- `usuarios` a outro perfil e ao dar ao perfil de EAD o que o alcance dele nega. E cada interruptor da tela é um par que alguma
-- policy ou função de fato consulta.
-- ⚠️ A unidade `matriz-de-permissoes.test.ts` confere as duas listas abaixo com as do código.
-- =====================================================================================
begin;
select plan(26);

create temporary table telas(par text);
insert into telas select unnest(array[
-- chaves da tela
  'apoinst_eventos:editar',
  'arquivamento_de_curriculo:editar',
  'arquivamento_de_turma:editar',
  'atividades_globais:criar',
  'atividades_nao_letivas:criar',
  'atividades_nao_letivas:editar',
  'atividades_nao_letivas:ler',
  'auditoria:ler',
  'avaliacoes:criar',
  'avaliacoes:editar',
  'avaliacoes:ler',
  'avaliacoes_curriculo_arbitrado:editar',
  'avaliacoes_juntar_sessao:editar',
  'calendario:criar',
  'calendario:editar',
  'correcao_de_curriculo:editar',
  'cronograma:editar',
  'cronograma:ler',
  'cursos:criar',
  'cursos:desativar',
  'cursos:editar',
  'cursos:ler',
  'disciplinas:criar',
  'disciplinas:editar',
  'disciplinas:ler',
  'exclusao_de_turma_com_registros:editar',
  'habilitacao_pela_turma:criar',
  'horarios:criar',
  'horarios:desativar',
  'horarios:editar',
  'instrutores:criar',
  'instrutores:editar',
  'instrutores:ler',
  'licenca_de_todas_as_turmas:criar',
  'licenca_de_todas_as_turmas:editar',
  'parametros:criar',
  'parametros:editar',
  'planejamento_de_atividades:editar',
  'previsto_proens:editar',
  'publicacao_do_dsa:editar',
  'registros_aula:criar',
  'registros_aula:editar',
  'registros_aula:ler',
  'ta_fora_do_dsa:editar',
  'turmas:criar',
  'turmas:editar',
  'turmas:ler',
  'usuarios:ler'
-- fim
]);
create temporary table sem_celula(par text);
insert into sem_celula select unnest(array[
-- pares sem celula
  'horarios:ler',
  'planejamento_anual:criar',
  'planejamento_anual:editar',
  'planejamento_anual:ler',
  'usuarios:criar',
  'usuarios:desativar',
  'usuarios:editar'
-- fim
]);
create temporary table consultados as
  select m[1] || ':' || m[2] as par
    from (select coalesce(qual, '') || ' ' || coalesce(with_check, '') as txt from pg_policies where schemaname in ('public', 'storage')
          union all
          select regexp_replace(p.prosrc, '--[^\n]*', '', 'g') from pg_proc p
           where p.pronamespace in ('public'::regnamespace, 'app'::regnamespace)) f,
         regexp_matches(f.txt, 'app\.pode\(''([a-z_]+)''(?:::text)?, *''([a-z]+)''', 'g') m;

-- ── nenhum interruptor é enfeite ──
select is_empty($$select par from telas except select par from consultados$$,
  'toda célula editável é um par que policy ou função consulta');
select is_empty(
  $$select distinct recurso || ':' || acao from public.perfil_permissao
    except (select par from telas union select par from sem_celula)$$,
  'todo par da matriz tem célula ou está declarado sem ela');
select is_empty(
  $$select par from consultados except (select par from telas union select par from sem_celula)$$,
  'toda permissão que o banco consulta aparece na tela ou está declarada sem ela');

-- ── a permissão que só vale com outra (TC-001) ──
create temporary table depende(par text, de text);
insert into depende values
  ('habilitacao_pela_turma:criar', 'disciplinas:editar'),
  ('correcao_de_curriculo:editar', 'disciplinas:editar'),
  ('avaliacoes_curriculo_arbitrado:editar', 'disciplinas:editar'),
  ('avaliacoes_juntar_sessao:editar', 'avaliacoes:editar'),
  ('cursos:criar', 'horarios:criar'),
  ('cursos:desativar', 'cursos:editar'),
  ('horarios:desativar', 'horarios:editar'),
  ('atividades_globais:criar', 'atividades_nao_letivas:criar'),
  ('atividades_globais:criar', 'atividades_nao_letivas:editar');
select is_empty(
  $$select p.perfil::text || ' · ' || d.par || ' sem ' || d.de
      from depende d join public.perfil_permissao p on p.recurso || ':' || p.acao = d.par and p.permitido
     where not exists (select 1 from public.perfil_permissao q
                        where q.perfil = p.perfil and q.recurso || ':' || q.acao = d.de and q.permitido)$$,
  'nenhum perfil nasce com uma permissão sem a de que ela depende');

-- ── as sessões ──
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-000000016501', 'p165-adm@ciaara.teste'),
  ('00000000-0000-4000-8000-000000016502', 'p165-enc@ciaara.teste');
insert into public.usuarios (codigo, email, nome, perfil, escopo_curso, auth_user_id) values
  ('USR-165-1', 'p165-adm@ciaara.teste', 'Prova 165', 'admin', 'geral', '00000000-0000-4000-8000-000000016501'),
  ('USR-165-2', 'p165-enc@ciaara.teste', 'Prova 165', 'encarregado_administracao_academica', 'geral',
   '00000000-0000-4000-8000-000000016502');

create function pg_temp.dar(p_perfil public.perfil_usuario, p_recurso text, p_acao text, p_sim boolean) returns integer
language sql as $$
  with g as (
    insert into public.perfil_permissao (perfil, recurso, acao, permitido) values (p_perfil, p_recurso, p_acao, p_sim)
    on conflict (perfil, recurso, acao) do update set permitido = excluded.permitido returning 1)
  select count(*)::integer from g;
$$;
grant execute on function pg_temp.dar(public.perfil_usuario, text, text, boolean) to authenticated;

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000016502', true);
set local role authenticated;
select throws_ok($$select pg_temp.dar('operador', 'cursos', 'criar', true)$$, '42501', null,
  'o Encarregado não grava a matriz');
select isnt_empty($$select 1 from public.travas_da_matriz() where perfil = 'admin'$$, 'e vê as travas');
reset role;

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000016501', true);
set local role authenticated;
select is(pg_temp.dar('operador', 'cursos', 'criar', true), 1, 'o Admin concede ao Operador');
select throws_ok($$select pg_temp.dar('admin', 'cursos', 'criar', false)$$, '42501', null, 'a linha do Admin não se desliga');
select throws_ok($$update public.perfil_permissao set perfil = 'operador' where perfil = 'admin' and recurso = 'cursos' and acao = 'ler'$$,
  '42501', null, 'nem troca de perfil');
select throws_ok($$select pg_temp.dar('operador', 'usuarios', 'ler', true)$$, '42501', null, 'usuários não passam a outro perfil');
select throws_ok($$select pg_temp.dar('operador', 'usuarios', 'editar', true)$$, '42501', null, 'nem por linha nova');
select throws_ok($$select pg_temp.dar('encarregado_administracao_academica', 'exclusao_de_turma_com_registros', 'editar', true)$$,
  '42501', null, 'excluir turma com registros continua só do Admin');
select throws_ok($$select pg_temp.dar('operador_ensino_a_distancia', 'calendario', 'criar', true)$$, '42501', null,
  'o perfil de EAD não recebe o que vale para todas as turmas');
select is(pg_temp.dar('operador', 'calendario', 'criar', true), 1, 'e o Operador, com a mesma permissão, recebe');
select throws_ok($$delete from public.perfil_permissao where perfil = 'operador'$$, '42501', null, 'não há exclusão de linha');

-- ── a trilha ──
select results_eq(
  $$select perfil::text, recurso, acao, de, para, autor_id from public.permissoes_alteracoes
     where autor_id = '00000000-0000-4000-8000-000000016501' order by registrado_em$$,
  $$values ('operador', 'cursos', 'criar', false, true, '00000000-0000-4000-8000-000000016501'::uuid),
           ('operador', 'calendario', 'criar', false, true, '00000000-0000-4000-8000-000000016501'::uuid)$$,
  'cada mudança fica na trilha, com quem; a recusada, não');
select is(pg_temp.dar('operador', 'cursos', 'criar', true), 1, 'gravar o mesmo valor');
select is((select count(*)::int from public.permissoes_alteracoes where autor_id = '00000000-0000-4000-8000-000000016501'), 2,
  'não acrescenta linha à trilha');
select throws_ok($$insert into public.permissoes_alteracoes (perfil, recurso, acao, de, para) values ('operador', 'x', 'ler', false, true)$$,
  '42501', null, 'ninguém escreve na trilha à mão');
reset role;
select throws_ok($$update public.permissoes_alteracoes set para = false$$, '42501', null, 'a trilha não se reescreve, nem pelo dono');
select throws_ok($$delete from public.perfil_permissao where perfil = 'admin'$$, '42501', null, 'nem o dono apaga linha do Admin');

-- ── a gravação da tela: só sobre o que se viu, tudo ou nada ──
create function pg_temp.ligadas() returns text[] language sql as $$
  select array_agg(recurso || ':' || acao) from public.perfil_permissao where perfil = 'visualizacao' and permitido;
$$;
grant execute on function pg_temp.ligadas() to authenticated;
set local role authenticated;
select is(public.gravar_permissoes('visualizacao', pg_temp.ligadas(), '[{"chave": "turmas:criar", "permitido": true}]'), 1,
  'o Admin grava sobre o que está no banco');
select throws_ok(
  $$select public.gravar_permissoes('visualizacao', array_remove(pg_temp.ligadas(), 'turmas:criar'),
                                    '[{"chave": "turmas:editar", "permitido": true}]')$$,
  '23514', 'as permissoes do perfil mudaram desde a leitura', 'e é recusado sobre a leitura antiga');
select throws_ok(
  $$select public.gravar_permissoes('visualizacao', pg_temp.ligadas(),
      '[{"chave": "turmas:editar", "permitido": true}, {"chave": "usuarios:editar", "permitido": true}]')$$,
  '42501', null, 'um lote com permissão travada é recusado inteiro');
reset role;
select is((select count(*)::int from public.perfil_permissao where perfil = 'visualizacao' and recurso = 'turmas' and acao = 'editar'
            and permitido), 0, 'e nada dele fica');

select set_config('request.jwt.claim.sub', '', true);
select is_empty($$select * from public.travas_da_matriz()$$, 'sem sessão, travas_da_matriz vem vazia');

select * from finish();
rollback;
