-- =====================================================================================================
-- Spec 044, item 17 — PROPOSTA de carga única: quem é habilitado numa versão da disciplina passa a ser habilitado nas outras
-- versões dela, no mesmo curso.
--
-- ⚠️ NÃO É MIGRATION E NÃO FOI APLICADA. Espera a decisão de Bernardo Villas Boas (`banco.md` §5). Precisa da migration
--    `20261216043410_mesma_disciplina_do_curso.sql`, que traz `app.versoes_da_disciplina`.
-- ⚠️ Só soma, e só onde nunca houve vínculo: a habilitação que alguém tirou continua tirada. Currículo desativado e curso
--    fora de oferta não dão nem recebem.
-- Reversão: `update … set status = 'inativo'` nos códigos que o `returning` imprime (guardar a saída).
-- =====================================================================================================
begin;

with em_uso as (
  select d.id, c.versao
    from public.disciplinas d
    join public.curriculos c on c.id = d.curriculo_id and c.status = 'ativo'
    join public.cursos k on k.id = d.curso_id and k.status = 'ativo'
   where d.status = 'ativo'
)
insert into public.instrutor_disciplina (instrutor_id, disciplina_id, modo_atribuicao)
select distinct on (v.instrutor_id, alvo.id) v.instrutor_id, alvo.id, v.modo_atribuicao
  from em_uso alvo
 cross join lateral app.versoes_da_disciplina(alvo.id) as o(id)
  join em_uso origem on origem.id = o.id and origem.id <> alvo.id
  join public.instrutor_disciplina v on v.disciplina_id = origem.id and v.status = 'ativo'
  join public.instrutores i on i.id = v.instrutor_id and i.status = 'ativo'
 where not exists (select 1 from public.instrutor_disciplina j
                    where j.instrutor_id = v.instrutor_id and j.disciplina_id = alvo.id)
 order by v.instrutor_id, alvo.id, origem.versao desc
returning codigo, instrutor_id, disciplina_id;

commit;
