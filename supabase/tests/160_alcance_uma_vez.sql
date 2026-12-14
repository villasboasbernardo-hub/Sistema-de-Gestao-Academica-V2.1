-- =====================================================================================
-- 160_alcance_uma_vez.sql — Bloco 21 (spec 037), achados TC-001/TC-006 do teste crítico de 09/12/2026.
-- -------------------------------------------------------------------------------------
-- Estrutura (DoD 3): as policies de LEITURA calculam o alcance UMA vez por consulta. Quem pode o quê NÃO se prova
-- aqui (DoD 4): a prova de que nenhum perfil passou a ver mais nem menos é a contagem por perfil antes e depois sobre
-- a cópia do remoto (`specs/037-…/antes-depois.md`) e a suíte `tests/invariantes/rls/`, com sessão.
-- =====================================================================================
begin;
select plan(7);

select has_function('app', 'cursos_alcancados', 'TC-001 · app.cursos_alcancados() existe');
select has_function('app', 'turmas_alcancadas', 'TC-001 · app.turmas_alcancadas() existe');

select ok(
  (select bool_and(p.prosecdef and p.provolatile = 's') from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'app' and p.proname in ('cursos_alcancados', 'turmas_alcancadas')),
  'TC-001 · as duas são SECURITY DEFINER e STABLE, como alcanca_curso/alcanca_turma');

-- Sem sessão: lista VAZIA, nunca NULL (gotcha 15 — `x = any(NULL)` daria NULL, e NULL numa policy é negar; vazio
-- diz o mesmo sem depender de onde o NULL cai na expressão).
select is(app.cursos_alcancados(), '{}'::uuid[], 'TC-001 · sem sessão, nenhum curso (vazio, não NULL)');
select is(app.turmas_alcancadas(), '{}'::uuid[], 'TC-001 · sem sessão, nenhuma turma (vazio, não NULL)');

-- ⚠️ A GUARDA CONTRA REINCIDÊNCIA: nenhuma policy de LEITURA de `public` chama função de `app` fora de um
--    `( SELECT app.f(…) AS f)` — a forma que o planejador calcula uma vez por consulta. Uma policy nova escrita
--    como `app.pode(…) AND app.alcanca_turma(turma_id)` volta a custar uma chamada por linha e reprova aqui.
select is(
  (select count(*)::int from pg_policies
    where schemaname = 'public' and cmd = 'SELECT'
      and regexp_replace(coalesce(qual, ''), '\( SELECT app\.[a-z_]+\([^)]*\) AS [a-z_]+\)', '', 'g') ~ 'app\.'),
  0,
  'TC-001 · nenhuma policy de leitura chama app.* por linha');

-- Controle positivo da guarda: a forma é a que o catálogo devolve (se o texto mudasse, a guarda ficaria cega).
select ok(
  (select qual like '%( SELECT app.turmas_alcancadas() AS turmas_alcancadas)%' from pg_policies
    where schemaname = 'public' and tablename = 'registros_aula' and policyname = 'registros_aula_ler'),
  'TC-001 · controle positivo: registros_aula_ler usa a forma por consulta');

select * from finish();
rollback;
