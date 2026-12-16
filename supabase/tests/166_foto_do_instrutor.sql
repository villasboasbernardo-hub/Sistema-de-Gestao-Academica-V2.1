-- =====================================================================================
-- 166_foto_do_instrutor.sql — Bloco 30 (spec 046), item 4: a coluna, o bucket e as três policies.
-- Quem escreve e quem lê, com sessão de verdade, é `tests/invariantes/rls/foto-do-instrutor.test.ts`.
-- =====================================================================================
begin;
select plan(5);

select results_eq(
  $$select public, file_size_limit, allowed_mime_types from storage.buckets where id = 'fotos-de-instrutor'$$,
  $$values (false, 2097152::bigint, array['image/jpeg', 'image/png'])$$,
  'o bucket é privado, com 2 MB, JPG e PNG');
select set_eq(
  $$select policyname::text from pg_policies where schemaname = 'storage' and policyname like 'fotos_de_instrutor%'$$,
  array['fotos_de_instrutor_ler', 'fotos_de_instrutor_escrever', 'fotos_de_instrutor_trocar'],
  'ler, escrever e trocar');
select is(
  (select count(*)::int from pg_policies where schemaname = 'storage' and cmd = 'DELETE'), 0, 'nenhuma apaga (regra 4)');
select ok(
  has_column_privilege('authenticated', 'public.instrutores', 'foto_caminho', 'SELECT')
  and has_column_privilege('authenticated', 'public.instrutores', 'foto_caminho', 'UPDATE')
  and not has_column_privilege('anon', 'public.instrutores', 'foto_caminho', 'SELECT'),
  'a tela lê e grava a coluna, e quem não entrou não');
select ok('foto_do_instrutor' = any (public.capacidades_do_banco()), 'o banco diz à tela que tem a foto');

select * from finish();
rollback;
