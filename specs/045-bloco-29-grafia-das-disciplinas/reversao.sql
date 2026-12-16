-- Spec 045 — desfaz a migration 20261216190000. NÃO é migration: roda à mão, só com a ordem de Bernardo Villas Boas.
-- Cada linha só volta se ainda tiver o nome novo. O evento da migration não é apagado (a trilha é só de acréscimo).
begin;
create temporary table _volta on commit drop as
  select destino_chave as codigo, valor_antes as antes, valor_depois as depois
    from public.migracao_log where codigo like 'MLOG-045-GRAFIA-%';
alter table public.disciplinas disable trigger trg_disciplinas_auditoria;
alter table public.cronograma_linhas disable trigger trg_cronograma_linhas_auditoria;
-- Só o rótulo que a migration mudou: a trilha do cronograma guarda o antes de cada um.
update public.cronograma_linhas l set rotulo = v.antes
  from _volta v join public.disciplinas d on d.codigo = v.codigo
 where l.disciplina_id = d.id and l.rotulo = v.depois
   and exists (select 1 from public.cronograma_alteracoes a
                where a.linha_id = l.id and a.campo = 'rotulo' and a.antes = to_jsonb(v.antes) and a.depois = to_jsonb(v.depois));
update public.disciplinas d set nome_disciplina = v.antes
  from _volta v where d.codigo = v.codigo and d.nome_disciplina = v.depois;
alter table public.cronograma_linhas enable trigger trg_cronograma_linhas_auditoria;
alter table public.disciplinas enable trigger trg_disciplinas_auditoria;
commit;
