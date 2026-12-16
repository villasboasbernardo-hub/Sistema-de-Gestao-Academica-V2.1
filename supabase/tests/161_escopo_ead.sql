-- =====================================================================================
-- 161_escopo_ead.sql — Bloco 25 (spec 041): os dois perfis da Divisão de EAD e o escopo por modalidade.
-- -------------------------------------------------------------------------------------
-- Estrutura e regra de banco (DoD 3). Quem vê e escreve o quê se prova com sessão em
-- `tests/invariantes/rls/escopo-ead.test.ts` (DoD 4).
-- =====================================================================================
begin;
select plan(15);

select ok(
  enum_range(null::public.perfil_usuario)::text[]
    @> array['encarregado_ensino_a_distancia', 'operador_ensino_a_distancia'],
  'Bloco 25 · os dois perfis existem');

-- ── a matriz é o espelho, menos o que alcança turma fora do escopo ──
select is_empty(
  $$select e.recurso || '.' || e.acao
      from public.perfil_permissao e
      full join public.perfil_permissao d
        on d.perfil = 'encarregado_ensino_a_distancia' and d.recurso = e.recurso and d.acao = e.acao
     where e.perfil = 'encarregado_administracao_academica'
       and d.permitido is distinct from (e.permitido and not app.negado_ao_escopo_ead('encarregado_ensino_a_distancia', e.recurso, e.acao))$$,
  'Bloco 25 · Encarregado de EAD = Encarregado da Administração Acadêmica, menos o de efeito geral');
select is_empty(
  $$select e.recurso || '.' || e.acao
      from public.perfil_permissao e
      full join public.perfil_permissao d
        on d.perfil = 'operador_ensino_a_distancia' and d.recurso = e.recurso and d.acao = e.acao
     where e.perfil = 'operador'
       and d.permitido is distinct from (e.permitido and not app.negado_ao_escopo_ead('operador_ensino_a_distancia', e.recurso, e.acao))$$,
  'Bloco 25 · Operador de EAD = Operador, menos o de efeito geral e a ficha do instrutor (spec 044, item 10)');
select results_eq(
  $$select distinct recurso from public.perfil_permissao p
     where p.perfil = 'encarregado_administracao_academica' and p.permitido
       and app.efeito_fora_da_turma(p.recurso, p.acao) order by 1$$,
  $$values ('atividades_globais'), ('auditoria'), ('calendario'), ('cronograma'), ('licenca_de_todas_as_turmas'), ('parametros')$$,
  'Bloco 25 · o que o Encarregado de EAD não herda, nomeado');
select ok(
  not app.efeito_fora_da_turma('cronograma', 'ler') and app.efeito_fora_da_turma('cronograma', 'editar'),
  'Bloco 25 · do cronograma, só a importação tem efeito geral');

select results_eq(
  $$select p::text from unnest(enum_range(null::public.perfil_usuario)) p
     where app.negado_ao_escopo_ead(p, 'instrutores', 'editar') order by 1$$,
  $$values ('operador'), ('operador_ensino_a_distancia')$$,
  'spec 044, item 10 · a ficha do instrutor sai só dos dois perfis de Operador restritos a EAD');

-- ── o escopo dos dois perfis é obrigatório ──
select throws_ok(
  $$insert into public.usuarios (codigo, email, nome, perfil, escopo_curso)
    values ('USR-161-1', 'p161-1@ciaara.teste', 'Prova 161', 'operador_ensino_a_distancia', 'geral')$$,
  '23514', null, 'Bloco 25 · perfil de EAD com escopo geral é recusado');
select lives_ok(
  $$insert into public.usuarios (codigo, email, nome, perfil, escopo_curso)
    values ('USR-161-3', 'p161-3@ciaara.teste', 'Prova 161', 'operador_ensino_a_distancia', 'ead_semipresencial')$$,
  'Bloco 25 · com o escopo EAD, entra');

-- ── sem sessão: falso, nunca NULL (gotcha 15) ──
select is(app.so_ead(), false, 'Bloco 25 · sem sessão, so_ead() é falso');
select is(app.usuario_ve_turma(gen_random_uuid()), false, 'Bloco 25 · turma inexistente, sem sessão: falso');
select is(app.usuario_ve_turma(null), false, 'Bloco 25 · turma nula: falso (quem trata o global é alcanca_turma)');

select is_empty($$select * from public.ocupacao_de_salas_fora_do_alcance(2027)$$,
  'Bloco 25 · sem sessão, a ocupação anônima das salas vem vazia');
select is_empty($$select * from public.permissoes_negadas_pelo_escopo()$$,
  'Bloco 25 · sem sessão, nenhuma permissão negada a dizer');

-- ── as funções de dono perguntam pela TURMA, e não só pelo curso ──
select is_empty(
  $$select p.proname::text from pg_proc p
     where p.pronamespace = 'app'::regnamespace
       and p.proname in ('contagens_da_turma', 'excluir_turma', 'impedimentos_de_exclusao_da_turma',
                         'impedimentos_de_exclusao_das_turmas')
       and (p.prosrc not like '%app.usuario_ve_turma(%' or p.prosrc like '%app.alcanca_curso(%')$$,
  'Bloco 25 · contagens e exclusão conferem a turma');

-- ⚠️ GUARDA: tabela com turma_id cuja leitura não passe pelo alcance da turma volta a vazar. `cronograma_pendencias`
--    só se lê com `cronograma.editar`, que `app.pode` nega a quem é restrito.
select is_empty(
  $$select p.tablename::text || '.' || c.column_name
      from pg_policies p
      join information_schema.columns c
        on c.table_schema = 'public' and c.table_name = p.tablename and c.column_name like '%turma%id'
     where p.schemaname = 'public' and p.cmd = 'SELECT'
       and p.qual not like '%turmas_alcancadas%'
       and p.tablename <> 'cronograma_pendencias'$$,
  'Bloco 25 · toda leitura de tabela com turma passa por turmas_alcancadas()');

select * from finish();
rollback;
