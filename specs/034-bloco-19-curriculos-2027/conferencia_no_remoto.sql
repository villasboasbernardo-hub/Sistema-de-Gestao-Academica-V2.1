-- Bloco 19 (spec 034) — conferência SÓ DE LEITURA da carga dos currículos de 2027 no remoto.
-- Uso: supabase db query --linked -f specs/034-bloco-19-curriculos-2027/conferencia_no_remoto.sql
select c.codigo as curso, cr.codigo, cr.versao, cr.vigente_de, cr.status, cr.curriculo_modelo, cr.duracao_semanas,
       cr.duracao_dias, a.codigo as copiada_de,
       (select count(*) from public.disciplinas d where d.curriculo_id = cr.id) as disciplinas,
       (select sum(d.carga_horaria_tempos) from public.disciplinas d where d.curriculo_id = cr.id) as ch,
       (select count(*) from public.unidades_ensino u join public.disciplinas d on d.id = u.disciplina_id
         where d.curriculo_id = cr.id) as ues,
       (select count(*) from public.avaliacoes_curriculo x join public.disciplinas d on d.id = x.disciplina_id
         where d.curriculo_id = cr.id) as avaliacoes,
       (select string_agg(l.categoria || '=' || l.tempos, ' ' order by l.categoria) from public.limites_curriculo l
         where l.curriculo_id = cr.id) as limites,
       (select count(*) from public.aec_previstas_curriculo p where p.curriculo_id = cr.id) as aec,
       (select count(*) from public.instrutor_disciplina v join public.disciplinas d on d.id = v.disciplina_id
         where d.curriculo_id = cr.id) as habilitacoes,
       (select count(*) from public.disciplinas d where d.curriculo_id = cr.id
           and d.linhagem_id in (select o.linhagem_id from public.disciplinas o where o.curriculo_id = a.id)) as disc_linhagem,
       (select count(*) from public.unidades_ensino u join public.disciplinas d on d.id = u.disciplina_id
         where d.curriculo_id = cr.id and u.linhagem_id in (select u2.linhagem_id from public.unidades_ensino u2
           join public.disciplinas d2 on d2.id = u2.disciplina_id where d2.curriculo_id = a.id)) as ue_linhagem,
       (select count(*) from public.avaliacoes_curriculo x join public.disciplinas d on d.id = x.disciplina_id
         where d.curriculo_id = cr.id and x.linhagem_id in (select x2.linhagem_id from public.avaliacoes_curriculo x2
           join public.disciplinas d2 on d2.id = x2.disciplina_id where d2.curriculo_id = a.id)) as av_linhagem,
       (select count(*) from public.aec_previstas_curriculo p where p.curriculo_id = cr.id
           and p.linhagem_id in (select linhagem_id from public.aec_previstas_curriculo where curriculo_id = a.id)) as aec_linhagem,
       (select count(*) from public.turmas t where t.curriculo_id = cr.id) as turmas,
       (select count(*) from public.migracao_log m where m.codigo like 'MLOG-034-' || c.codigo || '-%') as eventos,
       (select count(*) from pg_policy where polcmd = 'd') as policies_de_delete
  from public.curriculos cr
  join public.cursos c on c.id = cr.curso_id
  left join public.curriculos a on a.id = cr.copiada_de
 where cr.origem_migracao_v1 = '20261207200144_curriculos_2027.sql'
 order by c.codigo;
