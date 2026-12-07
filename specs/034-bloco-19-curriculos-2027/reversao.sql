-- Bloco 19 (spec 034) — REVERSÃO da migration de dado `20261207200144_curriculos_2027.sql`.
--
-- ⚠️ SÓ VALE ENQUANTO NENHUMA TURMA SEGUIR OS CURRÍCULOS DE 2027: a turma aponta o currículo por FK `restrict`, e a
--    partir do primeiro lançamento a turma nem troca mais de currículo (RF-HOR-05). Este roteiro recusa, sem apagar nada,
--    se houver turma num deles. Depois disso, a reversão é ARQUIVAR o currículo (RC-10), nunca apagar (regra 4).
-- ⚠️ O EVENTO EM `migracao_log` NÃO SAI (regra 5, imutável inclusive para a service_role): a reversão é registrada como
--    evento NOVO, no fim.
-- ⚠️ Apagar é exceção da prova de reversão, numa base descartável — o remoto só é tocado com decisão expressa.
--
-- Uso (base descartável): docker exec -i <conteiner> psql -U postgres -d postgres -v ON_ERROR_STOP=1 < este arquivo
begin;
do $reversao$
declare
  v_arquivo constant text := '20261207200144_curriculos_2027.sql';
begin
  if exists (select 1 from public.turmas t join public.curriculos c on c.id = t.curriculo_id
              where c.origem_migracao_v1 = v_arquivo) then
    raise exception 'Reversão recusada: há turma seguindo um currículo de 2027 — arquive o currículo (RC-10), não apague.';
  end if;
  delete from public.instrutor_disciplina where origem_migracao_v1 = v_arquivo;
  delete from public.aec_previstas_curriculo where origem_migracao_v1 = v_arquivo;
  delete from public.avaliacoes_curriculo where origem_migracao_v1 = v_arquivo;
  delete from public.limites_curriculo where origem_migracao_v1 = v_arquivo;
  delete from public.unidades_ensino where origem_migracao_v1 = v_arquivo;
  delete from public.disciplinas where origem_migracao_v1 = v_arquivo;
  delete from public.curriculos where origem_migracao_v1 = v_arquivo;
  insert into public.migracao_log (codigo, origem_tabela, destino_tabela, acao, regra_aplicada, observacao)
  values ('MLOG-034-REVERSAO-' || to_char(clock_timestamp(), 'YYYYMMDDHH24MISSMS'), 'curriculo_oficial', 'curriculos',
          'descartado'::public.acao_migracao, 'Bloco 19 — reversão provada',
          'Reversão da carga dos currículos de 2027 numa base descartável.');
end;
$reversao$;
commit;
