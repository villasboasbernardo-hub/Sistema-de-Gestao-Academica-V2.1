-- =====================================================================================
-- 164_disponibilidade_semanal.sql — Bloco 28 (spec 044), item 14: a grade de preferências aceita só o que a tela sabe ler.
-- =====================================================================================
begin;
select plan(11);

create function pg_temp.gravar(p_grade text) returns void language sql as $$
  insert into public.instrutores (codigo, posto_graduacao, esp_hab_obs, nome_completo, categoria, om, disponibilidade_semanal)
  values ('T164-' || gen_random_uuid(), 'CT', '(T)', 'Prova 164', 'Militar da ativa', 'CIAARA', p_grade::jsonb);
$$;

select lives_ok($$select pg_temp.gravar('{}')$$, 'a grade vazia é indiferente em tudo');
select lives_ok($$select pg_temp.gravar('{"segunda_manha": "preferencia", "sexta_tarde": "nunca"}')$$, 'preferência e nunca');
select throws_ok(format('select pg_temp.gravar(%L)', g), '23514', null, 'recusa ' || g)
  from unnest(array['{"sabado_manha": "nunca"}', '{"segunda_noite": "nunca"}', '{"segunda_manha": "talvez"}',
                    '{"segunda_manha": null}', '{"segunda_manha": 1}', '{"segunda_manha": ["nunca"]}', '["nunca"]']) g;

select ok(
  has_column_privilege('authenticated', 'public.instrutores', 'disponibilidade_semanal', 'SELECT')
  and has_column_privilege('authenticated', 'public.instrutores', 'disponibilidade_semanal', 'INSERT')
  and has_column_privilege('authenticated', 'public.instrutores', 'disponibilidade_semanal', 'UPDATE')
  and not has_column_privilege('anon', 'public.instrutores', 'disponibilidade_semanal', 'SELECT'),
  'a tela lê e grava a coluna, e quem não entrou não');
select ok('disponibilidade_semanal' = any (public.capacidades_do_banco()), 'o banco diz à tela que tem a grade');

select * from finish();
rollback;
