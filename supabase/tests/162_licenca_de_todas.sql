-- =====================================================================================
-- 162_licenca_de_todas.sql — Bloco 28 (spec 044), item 2: o que é licença de todas as turmas e o porteiro do desfazer.
-- Quem pode o quê se prova com sessão, em `tests/invariantes/rls/calendario.test.ts` (DoD 4).
-- =====================================================================================
begin;
select plan(7);

select set_eq(
  $$select perfil::text || '.' || acao from public.perfil_permissao
     where recurso = 'licenca_de_todas_as_turmas' and permitido$$,
  $$select p || '.' || a
      from unnest(array['admin', 'encarregado_administracao_academica', 'ajudante_administracao_academica', 'operador']) p,
           unnest(array['criar', 'editar']) a$$,
  'Spec 044 · param e desfazem: Admin, Encarregado, Ajudante e Operador');
-- Desde 17/12/2026 (Bernardo, Bloco 32) o Ajudante da Administração Acadêmica pode o mesmo que o Encarregado.
select set_eq(
  $$select perfil::text from public.perfil_permissao where recurso = 'calendario' and acao = 'criar' and permitido$$,
  $$values ('admin'), ('encarregado_administracao_academica'), ('ajudante_administracao_academica')$$,
  'Spec 044 · o calendário não foi aberto a mais ninguém');
select ok(app.efeito_fora_da_turma('licenca_de_todas_as_turmas', 'criar'),
  'Spec 044 · quem é restrito a EAD não para todas as turmas');
select set_eq(
  $$select valor from public.config_listas where lista = 'tipos_parada' and app.tipo_e_licenca_de_todas(id)$$,
  $$values ('LA'), ('LP'), ('RC'), ('PF')$$,
  'Spec 044 · são licença de todas LA, LP, RC e PF; FR é feriado e NT é só de turma');
select is(app.tipo_e_licenca_de_todas(null), false, 'Spec 044 · linha sem tipo não é licença (falso, nunca NULL)');
select throws_ok($$select public.desfazer_licenca_de_todas('feriado', 'X')$$, '42501', null,
  'Spec 044 · sem sessão, o porteiro do desfazer recusa');
select ok(not has_function_privilege('anon', 'public.desfazer_licenca_de_todas(text, text)', 'EXECUTE'),
  'Spec 044 · anon não executa');

select * from finish();
rollback;
