-- =====================================================================================
-- 169_antiguidade_lida_uma_vez.sql — Bloco 31 (spec 047), TD-001 do agente de desempenho.
-- O que discrimina: as três views leem a escala de antiguidade UMA vez, sem mudar a ordem (`RN-ANT-01`), e continuam
-- lendo com quem consulta (`security_invoker`), que `create or replace` sem a opção apagaria.
-- =====================================================================================
begin;
select plan(5);

select is(
  (select count(*)::int from pg_class c
    where c.relname in ('vw_instrutores', 'vw_instrutor_carga_prevista', 'vw_instrutor_carga_anual')
      and c.reloptions && array['security_invoker=on', 'security_invoker=true']),
  3, 'as três views leem com quem consulta (security_invoker)');

select is(
  (select count(*)::int from pg_class c
    where c.relname in ('vw_instrutores', 'vw_instrutor_carga_prevista', 'vw_instrutor_carga_anual')
      and pg_get_viewdef(c.oid) like '%fn_antiguidade_ordem%'),
  0, 'nenhuma das três chama a função por linha');

-- Posto da escala, posto fora dela, sem antiguidade declarada e posto escrito de outro jeito: os quatro casos da conta.
insert into public.instrutores (codigo, posto_graduacao, esp_hab_obs, nome_completo, categoria, om, antiguidade_declarada)
values ('T169-A', 'CMG', '(T)', 'Prova 169 A', 'Militar da ativa', 'CIAARA', '7'),
       ('T169-B', 'Posto que não existe', '(T)', 'Prova 169 B', 'Militar da ativa', 'CIAARA', '3'),
       ('T169-C', 'CF', '(T)', 'Prova 169 C', 'Militar da ativa', 'CIAARA', null),
       ('T169-D', ' cmg ', '(T)', 'Prova 169 D', 'Militar da ativa', 'CIAARA', '8');

select is(
  (select count(*)::int from public.vw_instrutores v
    where v.ordem_antiguidade is distinct from app.fn_antiguidade_ordem(v.id)),
  0, 'vw_instrutores: a ordem é a mesma da função, em todo instrutor');

select results_eq(
  $$select codigo from public.vw_instrutores where codigo like 'T169-%' order by ordem_antiguidade, codigo$$,
  $$values ('T169-A'::text), ('T169-D'), ('T169-C'), ('T169-B')$$,
  'a escala manda, a antiguidade desempata, o desconhecido vai para o fim');

select is(
  (select count(*)::int from public.vw_instrutor_carga_anual v
    where v.ordem_antiguidade is distinct from app.fn_antiguidade_ordem(v.instrutor_id)),
  0, 'vw_instrutor_carga_anual: a mesma ordem da função');

select * from finish();
rollback;
