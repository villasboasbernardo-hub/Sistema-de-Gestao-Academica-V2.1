-- =====================================================================================================================
-- Spec 035 (Épico 7), terceira emenda de 08/12/2026 — D-E20: O CATÁLOGO DAS APOINST DO PROENS (migration de DADO).
-- Data local: 08/12/2026 (o carimbo do nome é UTC; não renomear).
--
-- ⚠️ GERADA, NÃO ESCRITA À MÃO. Refaça com:
--      python -X utf8 -I scripts/etl/gerar_migration_apoinst.py supabase/migrations/20261208185035_apoinst_proens_2026_2027.sql
--    a partir de scripts/etl/dados/apoinst/proens-2026.csv (itens 6.4 e 6.5 do PROENS 2026: 29 eventos + 3 apoios diversos)
--    e proens-2027.csv (Anexo C da minuta v5 do PROENS 2027: 30 eventos).
--
-- ⚠️ SÓ ACRESCENTA (regra 9.4): eventos novos em `apoinst_eventos` e os vínculos com as turmas do ano em
--    `apoinst_eventos_turmas`. Nada existente muda.
-- ⚠️ ABSTÉM-SE numa base sem cursos (o `db reset`); no LOCAL quem aplica é a ETAPA 6e do ETL, com ESTE arquivo.
-- ⚠️ IDEMPOTENTE: o evento que já existe (ano + tipo + nº) é pulado; o vínculo que já existe também.
-- ⚠️ O VÍNCULO É PELO CÓDIGO DA TURMA (`<curso> T1 <ano>`, ou `<curso> <ano>`); o que não casa fica sem vínculo e sai
--    num `raise notice` — a lista vai ao resumo do lançamento, não ao banco.
-- ⚠️ O DIA EXATO sugerido (lista do TickTick, 2027) entrou SÓ onde cabe na época do PROENS; o resto ficou com a época.
--    Descartadas pelo gerador: 0 — nenhuma.
--
-- REVERSÃO: delete from apoinst_eventos_turmas / apoinst_eventos where origem_migracao_v1 = '20261208185035_apoinst_proens_2026_2027.sql' (só enquanto nenhum
-- lançamento do DSA apontar o evento — a FK é restrict).
-- =====================================================================================================================
do $carga$
declare
  v_sem_turma text[] := array[]::text[];
begin
  if (select count(*) from public.cursos) = 0 then
    raise notice 'catálogo das APOINST (spec 035): base sem cursos, a carga não se aplica aqui (db reset). No local ela vem pela ETAPA 6e do ETL.';
    return;
  end if;

  insert into public.apoinst_eventos (ano, numero, tipo, comissao, atividade, curso_proens, epoca_texto, epoca_inicio, epoca_fim, dias, dias_de_mar, pernoite, meios, diretiva, prioridade, clg_m3, custo_reais, conjugada_com, observacoes, fonte, inicio_planejado, fim_planejado, origem_migracao_v1)
  select 2026, 1, 'evento', 'APOINST I', 'Prática de oceanografia', 'EST-QF-APOC', 'FEV', '2026-02-01', '2026-02-28', 3, null, false, '1 AvPqHo', null, null, null, null, null, null, 'PROENS-2026 itens 6.4 e 6.5 (anexo do Of. 145/2025 do CIAARA)', null, null, '20261208185035_apoinst_proens_2026_2027.sql'
  where not exists (select 1 from public.apoinst_eventos e where e.ano = 2026 and e.tipo = 'evento' and e.numero = 1);
  insert into public.apoinst_eventos (ano, numero, tipo, comissao, atividade, curso_proens, epoca_texto, epoca_inicio, epoca_fim, dias, dias_de_mar, pernoite, meios, diretiva, prioridade, clg_m3, custo_reais, conjugada_com, observacoes, fonte, inicio_planejado, fim_planejado, origem_migracao_v1)
  select 2026, 2, 'evento', 'APOINST II', 'Lançamento de XBT', 'C-Exp-BATI', 'MAR', '2026-03-01', '2026-03-31', 1, null, false, '1 AvPqHo / Aviso balizador', null, null, null, null, null, null, 'PROENS-2026 itens 6.4 e 6.5 (anexo do Of. 145/2025 do CIAARA)', null, null, '20261208185035_apoinst_proens_2026_2027.sql'
  where not exists (select 1 from public.apoinst_eventos e where e.ano = 2026 and e.tipo = 'evento' and e.numero = 2);
  insert into public.apoinst_eventos (ano, numero, tipo, comissao, atividade, curso_proens, epoca_texto, epoca_inicio, epoca_fim, dias, dias_de_mar, pernoite, meios, diretiva, prioridade, clg_m3, custo_reais, conjugada_com, observacoes, fonte, inicio_planejado, fim_planejado, origem_migracao_v1)
  select 2026, 3, 'evento', 'APOINST III', 'Prática de compensação de agulha magnética', 'C-Exp-Ag-Mag', 'ABR', '2026-04-01', '2026-04-30', 2, null, false, '1 NOc / NHo / NHoF / NPqHo / AvPqHo', null, null, null, null, null, null, 'PROENS-2026 itens 6.4 e 6.5 (anexo do Of. 145/2025 do CIAARA)', null, null, '20261208185035_apoinst_proens_2026_2027.sql'
  where not exists (select 1 from public.apoinst_eventos e where e.ano = 2026 and e.tipo = 'evento' and e.numero = 3);
  insert into public.apoinst_eventos (ano, numero, tipo, comissao, atividade, curso_proens, epoca_texto, epoca_inicio, epoca_fim, dias, dias_de_mar, pernoite, meios, diretiva, prioridade, clg_m3, custo_reais, conjugada_com, observacoes, fonte, inicio_planejado, fim_planejado, origem_migracao_v1)
  select 2026, 4, 'evento', 'APOINST IV', 'Visita ao Farol Macaé', 'C-Espc-FR', 'ABR', '2026-04-01', '2026-04-30', 5, null, true, '1 NHoF / Aviso balizador', null, null, null, null, null, null, 'PROENS-2026 itens 6.4 e 6.5 (anexo do Of. 145/2025 do CIAARA)', null, null, '20261208185035_apoinst_proens_2026_2027.sql'
  where not exists (select 1 from public.apoinst_eventos e where e.ano = 2026 and e.tipo = 'evento' and e.numero = 4);
  insert into public.apoinst_eventos (ano, numero, tipo, comissao, atividade, curso_proens, epoca_texto, epoca_inicio, epoca_fim, dias, dias_de_mar, pernoite, meios, diretiva, prioridade, clg_m3, custo_reais, conjugada_com, observacoes, fonte, inicio_planejado, fim_planejado, origem_migracao_v1)
  select 2026, 5, 'evento', 'APOINST V', 'Apoio à sondagem', 'EST-QF-APHID', 'JUN', '2026-06-01', '2026-06-30', 4, null, false, '1 AvPqHo / Aviso balizador', null, null, null, null, null, null, 'PROENS-2026 itens 6.4 e 6.5 (anexo do Of. 145/2025 do CIAARA)', null, null, '20261208185035_apoinst_proens_2026_2027.sql'
  where not exists (select 1 from public.apoinst_eventos e where e.ano = 2026 and e.tipo = 'evento' and e.numero = 5);
  insert into public.apoinst_eventos (ano, numero, tipo, comissao, atividade, curso_proens, epoca_texto, epoca_inicio, epoca_fim, dias, dias_de_mar, pernoite, meios, diretiva, prioridade, clg_m3, custo_reais, conjugada_com, observacoes, fonte, inicio_planejado, fim_planejado, origem_migracao_v1)
  select 2026, 6, 'evento', 'APOINST VI', 'Prática de oceanografia física descritiva', 'C-ApA-OcOp-PR-SP', 'JUN', '2026-06-01', '2026-06-30', 1, null, false, '1 NOc / NHo / NPqHo / AvPqHo', null, null, null, null, null, null, 'PROENS-2026 itens 6.4 e 6.5 (anexo do Of. 145/2025 do CIAARA)', null, null, '20261208185035_apoinst_proens_2026_2027.sql'
  where not exists (select 1 from public.apoinst_eventos e where e.ano = 2026 and e.tipo = 'evento' and e.numero = 6);
  insert into public.apoinst_eventos (ano, numero, tipo, comissao, atividade, curso_proens, epoca_texto, epoca_inicio, epoca_fim, dias, dias_de_mar, pernoite, meios, diretiva, prioridade, clg_m3, custo_reais, conjugada_com, observacoes, fonte, inicio_planejado, fim_planejado, origem_migracao_v1)
  select 2026, 7, 'evento', 'APOINST VII', 'Prática de navegação I', 'C-Espc-HN', 'JUN', '2026-06-01', '2026-06-30', 2, null, false, '1 NOc / NHo / NHoF / NPqHo / AvPqHo / Aviso balizador', null, null, null, null, null, null, 'PROENS-2026 itens 6.4 e 6.5 (anexo do Of. 145/2025 do CIAARA)', null, null, '20261208185035_apoinst_proens_2026_2027.sql'
  where not exists (select 1 from public.apoinst_eventos e where e.ano = 2026 and e.tipo = 'evento' and e.numero = 7);
  insert into public.apoinst_eventos (ano, numero, tipo, comissao, atividade, curso_proens, epoca_texto, epoca_inicio, epoca_fim, dias, dias_de_mar, pernoite, meios, diretiva, prioridade, clg_m3, custo_reais, conjugada_com, observacoes, fonte, inicio_planejado, fim_planejado, origem_migracao_v1)
  select 2026, 8, 'evento', 'APOINST VIII', 'Prática de oceanografia', 'CAHO', 'JUL', '2026-07-01', '2026-07-31', 1, null, false, '1 NHo / AvPqHo', null, null, null, null, null, null, 'PROENS-2026 itens 6.4 e 6.5 (anexo do Of. 145/2025 do CIAARA)', null, null, '20261208185035_apoinst_proens_2026_2027.sql'
  where not exists (select 1 from public.apoinst_eventos e where e.ano = 2026 and e.tipo = 'evento' and e.numero = 8);
  insert into public.apoinst_eventos (ano, numero, tipo, comissao, atividade, curso_proens, epoca_texto, epoca_inicio, epoca_fim, dias, dias_de_mar, pernoite, meios, diretiva, prioridade, clg_m3, custo_reais, conjugada_com, observacoes, fonte, inicio_planejado, fim_planejado, origem_migracao_v1)
  select 2026, 9, 'evento', 'APOINST IX', 'Semana oceanográfica', 'CAHO', 'JUL', '2026-07-01', '2026-07-31', 4, null, true, '1 NOc / NHo / NPqHo', null, null, null, null, null, null, 'PROENS-2026 itens 6.4 e 6.5 (anexo do Of. 145/2025 do CIAARA)', null, null, '20261208185035_apoinst_proens_2026_2027.sql'
  where not exists (select 1 from public.apoinst_eventos e where e.ano = 2026 and e.tipo = 'evento' and e.numero = 9);
  insert into public.apoinst_eventos (ano, numero, tipo, comissao, atividade, curso_proens, epoca_texto, epoca_inicio, epoca_fim, dias, dias_de_mar, pernoite, meios, diretiva, prioridade, clg_m3, custo_reais, conjugada_com, observacoes, fonte, inicio_planejado, fim_planejado, origem_migracao_v1)
  select 2026, 10, 'evento', 'APOINST X', 'Prática de navegação II', 'C-Espc-HN', 'JUN', '2026-06-01', '2026-06-30', 2, null, false, '1 NOc / NHo / NHoF / NPqHo / AvPqHo / Aviso balizador', null, null, null, null, null, null, 'PROENS-2026 itens 6.4 e 6.5 (anexo do Of. 145/2025 do CIAARA)', null, null, '20261208185035_apoinst_proens_2026_2027.sql'
  where not exists (select 1 from public.apoinst_eventos e where e.ano = 2026 and e.tipo = 'evento' and e.numero = 10);
  insert into public.apoinst_eventos (ano, numero, tipo, comissao, atividade, curso_proens, epoca_texto, epoca_inicio, epoca_fim, dias, dias_de_mar, pernoite, meios, diretiva, prioridade, clg_m3, custo_reais, conjugada_com, observacoes, fonte, inicio_planejado, fim_planejado, origem_migracao_v1)
  select 2026, 11, 'evento', 'APOINST XI', 'Prática de navegação I', 'C-Espc-FR', 'JUN', '2026-06-01', '2026-06-30', 2, null, false, '1 NOc / NHo / NHoF / NPqHo / AvPqHo / Aviso balizador', null, null, null, null, null, null, 'PROENS-2026 itens 6.4 e 6.5 (anexo do Of. 145/2025 do CIAARA)', null, null, '20261208185035_apoinst_proens_2026_2027.sql'
  where not exists (select 1 from public.apoinst_eventos e where e.ano = 2026 and e.tipo = 'evento' and e.numero = 11);
  insert into public.apoinst_eventos (ano, numero, tipo, comissao, atividade, curso_proens, epoca_texto, epoca_inicio, epoca_fim, dias, dias_de_mar, pernoite, meios, diretiva, prioridade, clg_m3, custo_reais, conjugada_com, observacoes, fonte, inicio_planejado, fim_planejado, origem_migracao_v1)
  select 2026, 12, 'evento', 'APOINST XII', 'Prática de navegação III', 'C-Espc-HN', 'SET', '2026-09-01', '2026-09-30', 2, null, false, '1 NOc / NHo / NHoF / NPqHo / AvPqHo / Aviso balizador', null, null, null, null, null, null, 'PROENS-2026 itens 6.4 e 6.5 (anexo do Of. 145/2025 do CIAARA)', null, null, '20261208185035_apoinst_proens_2026_2027.sql'
  where not exists (select 1 from public.apoinst_eventos e where e.ano = 2026 and e.tipo = 'evento' and e.numero = 12);
  insert into public.apoinst_eventos (ano, numero, tipo, comissao, atividade, curso_proens, epoca_texto, epoca_inicio, epoca_fim, dias, dias_de_mar, pernoite, meios, diretiva, prioridade, clg_m3, custo_reais, conjugada_com, observacoes, fonte, inicio_planejado, fim_planejado, origem_migracao_v1)
  select 2026, 13, 'evento', 'APOINST XIII', 'Prática de navegação IV', 'C-Espc-HN', 'JUL', '2026-07-01', '2026-07-31', 2, null, false, '1 NOc / NHo / NHoF / NPqHo / AvPqHo / Aviso balizador', null, null, null, null, null, null, 'PROENS-2026 itens 6.4 e 6.5 (anexo do Of. 145/2025 do CIAARA)', null, null, '20261208185035_apoinst_proens_2026_2027.sql'
  where not exists (select 1 from public.apoinst_eventos e where e.ano = 2026 and e.tipo = 'evento' and e.numero = 13);
  insert into public.apoinst_eventos (ano, numero, tipo, comissao, atividade, curso_proens, epoca_texto, epoca_inicio, epoca_fim, dias, dias_de_mar, pernoite, meios, diretiva, prioridade, clg_m3, custo_reais, conjugada_com, observacoes, fonte, inicio_planejado, fim_planejado, origem_migracao_v1)
  select 2026, 14, 'evento', 'APOINST XIV', 'Prática de navegação II', 'C-Espc-FR', 'JUN', '2026-06-01', '2026-06-30', 2, null, false, '1 NOc / NHo / NHoF / NPqHo / AvPqHo / Aviso balizador', null, null, null, null, null, null, 'PROENS-2026 itens 6.4 e 6.5 (anexo do Of. 145/2025 do CIAARA)', null, null, '20261208185035_apoinst_proens_2026_2027.sql'
  where not exists (select 1 from public.apoinst_eventos e where e.ano = 2026 and e.tipo = 'evento' and e.numero = 14);
  insert into public.apoinst_eventos (ano, numero, tipo, comissao, atividade, curso_proens, epoca_texto, epoca_inicio, epoca_fim, dias, dias_de_mar, pernoite, meios, diretiva, prioridade, clg_m3, custo_reais, conjugada_com, observacoes, fonte, inicio_planejado, fim_planejado, origem_migracao_v1)
  select 2026, 15, 'evento', 'APOINST XV', 'Prática de Oceanografia', 'C-Espc-HN', 'JUL', '2026-07-01', '2026-07-31', 4, null, false, '1 NOc / NHo / NPqHo / AvPqHo', null, null, null, null, null, null, 'PROENS-2026 itens 6.4 e 6.5 (anexo do Of. 145/2025 do CIAARA)', null, null, '20261208185035_apoinst_proens_2026_2027.sql'
  where not exists (select 1 from public.apoinst_eventos e where e.ano = 2026 and e.tipo = 'evento' and e.numero = 15);
  insert into public.apoinst_eventos (ano, numero, tipo, comissao, atividade, curso_proens, epoca_texto, epoca_inicio, epoca_fim, dias, dias_de_mar, pernoite, meios, diretiva, prioridade, clg_m3, custo_reais, conjugada_com, observacoes, fonte, inicio_planejado, fim_planejado, origem_migracao_v1)
  select 2026, 16, 'evento', 'APOINST XVI', 'Prática de navegação III', 'C-Espc-FR', 'JUN', '2026-06-01', '2026-06-30', 1, null, false, '1 NOc / NHo / NHoF / NPqHo / AvPqHo / Aviso balizador', null, null, null, null, null, null, 'PROENS-2026 itens 6.4 e 6.5 (anexo do Of. 145/2025 do CIAARA)', null, null, '20261208185035_apoinst_proens_2026_2027.sql'
  where not exists (select 1 from public.apoinst_eventos e where e.ano = 2026 and e.tipo = 'evento' and e.numero = 16);
  insert into public.apoinst_eventos (ano, numero, tipo, comissao, atividade, curso_proens, epoca_texto, epoca_inicio, epoca_fim, dias, dias_de_mar, pernoite, meios, diretiva, prioridade, clg_m3, custo_reais, conjugada_com, observacoes, fonte, inicio_planejado, fim_planejado, origem_migracao_v1)
  select 2026, 17, 'evento', 'APOINST XVII', 'Apoio ao reconhecimento do levantamento hidroceanográfico de fim de curso (RECON)', 'CAHO', 'SET', '2026-09-01', '2026-09-30', 7, null, true, '1 NOc / NHo / NHoF / NPqHo', null, null, null, null, null, null, 'PROENS-2026 itens 6.4 e 6.5 (anexo do Of. 145/2025 do CIAARA)', null, null, '20261208185035_apoinst_proens_2026_2027.sql'
  where not exists (select 1 from public.apoinst_eventos e where e.ano = 2026 and e.tipo = 'evento' and e.numero = 17);
  insert into public.apoinst_eventos (ano, numero, tipo, comissao, atividade, curso_proens, epoca_texto, epoca_inicio, epoca_fim, dias, dias_de_mar, pernoite, meios, diretiva, prioridade, clg_m3, custo_reais, conjugada_com, observacoes, fonte, inicio_planejado, fim_planejado, origem_migracao_v1)
  select 2026, 18, 'evento', 'APOINST XVIII', 'Prática de compensação de agulha magnética', 'CAHO', 'SET', '2026-09-01', '2026-09-30', 1, null, false, '1 NOc / NHo / NHoF / NPqHo / AvPqHo / Aviso balizador', null, null, null, null, null, null, 'PROENS-2026 itens 6.4 e 6.5 (anexo do Of. 145/2025 do CIAARA)', null, null, '20261208185035_apoinst_proens_2026_2027.sql'
  where not exists (select 1 from public.apoinst_eventos e where e.ano = 2026 and e.tipo = 'evento' and e.numero = 18);
  insert into public.apoinst_eventos (ano, numero, tipo, comissao, atividade, curso_proens, epoca_texto, epoca_inicio, epoca_fim, dias, dias_de_mar, pernoite, meios, diretiva, prioridade, clg_m3, custo_reais, conjugada_com, observacoes, fonte, inicio_planejado, fim_planejado, origem_migracao_v1)
  select 2026, 19, 'evento', 'XIX', 'Prática de navegação V', 'C-Espc-HN', 'SET', '2026-09-01', '2026-09-30', 2, null, false, '1 NOc / NHo / NHoF / NPqHo / AvPqHo / Aviso balizador', null, null, null, null, null, null, 'PROENS-2026 itens 6.4 e 6.5 (anexo do Of. 145/2025 do CIAARA)', null, null, '20261208185035_apoinst_proens_2026_2027.sql'
  where not exists (select 1 from public.apoinst_eventos e where e.ano = 2026 and e.tipo = 'evento' and e.numero = 19);
  insert into public.apoinst_eventos (ano, numero, tipo, comissao, atividade, curso_proens, epoca_texto, epoca_inicio, epoca_fim, dias, dias_de_mar, pernoite, meios, diretiva, prioridade, clg_m3, custo_reais, conjugada_com, observacoes, fonte, inicio_planejado, fim_planejado, origem_migracao_v1)
  select 2026, 20, 'evento', 'XX', 'Prática de navegação IV', 'C-Espc-FR', 'SET', '2026-09-01', '2026-09-30', 2, null, false, '1 NOc / NHo / NHoF / NPqHo / AvPqHo / Aviso balizador', null, null, null, null, null, null, 'PROENS-2026 itens 6.4 e 6.5 (anexo do Of. 145/2025 do CIAARA)', null, null, '20261208185035_apoinst_proens_2026_2027.sql'
  where not exists (select 1 from public.apoinst_eventos e where e.ano = 2026 and e.tipo = 'evento' and e.numero = 20);
  insert into public.apoinst_eventos (ano, numero, tipo, comissao, atividade, curso_proens, epoca_texto, epoca_inicio, epoca_fim, dias, dias_de_mar, pernoite, meios, diretiva, prioridade, clg_m3, custo_reais, conjugada_com, observacoes, fonte, inicio_planejado, fim_planejado, origem_migracao_v1)
  select 2026, 21, 'evento', 'XXI', 'Posicionamento de sinais náuticos', 'C-Espc-FR', 'SET', '2026-09-01', '2026-09-30', 1, null, false, '1 Aviso balizador', null, null, null, null, null, null, 'PROENS-2026 itens 6.4 e 6.5 (anexo do Of. 145/2025 do CIAARA)', null, null, '20261208185035_apoinst_proens_2026_2027.sql'
  where not exists (select 1 from public.apoinst_eventos e where e.ano = 2026 and e.tipo = 'evento' and e.numero = 21);
  insert into public.apoinst_eventos (ano, numero, tipo, comissao, atividade, curso_proens, epoca_texto, epoca_inicio, epoca_fim, dias, dias_de_mar, pernoite, meios, diretiva, prioridade, clg_m3, custo_reais, conjugada_com, observacoes, fonte, inicio_planejado, fim_planejado, origem_migracao_v1)
  select 2026, 22, 'evento', 'XXII', 'Prática de oceanografia física descritiva', 'C-ApA-OcOp-PR-SP', 'NOV', '2026-11-01', '2026-11-30', 1, null, false, '1 NOc / NHo / NPqHo / AvPqHo', null, null, null, null, null, null, 'PROENS-2026 itens 6.4 e 6.5 (anexo do Of. 145/2025 do CIAARA)', null, null, '20261208185035_apoinst_proens_2026_2027.sql'
  where not exists (select 1 from public.apoinst_eventos e where e.ano = 2026 and e.tipo = 'evento' and e.numero = 22);
  insert into public.apoinst_eventos (ano, numero, tipo, comissao, atividade, curso_proens, epoca_texto, epoca_inicio, epoca_fim, dias, dias_de_mar, pernoite, meios, diretiva, prioridade, clg_m3, custo_reais, conjugada_com, observacoes, fonte, inicio_planejado, fim_planejado, origem_migracao_v1)
  select 2026, 23, 'evento', 'XXIII', 'Semana hidrográfica', 'CAHO', 'OUT', '2026-10-01', '2026-10-31', 4, null, false, '1 AvPqHo', null, null, null, null, null, null, 'PROENS-2026 itens 6.4 e 6.5 (anexo do Of. 145/2025 do CIAARA)', null, null, '20261208185035_apoinst_proens_2026_2027.sql'
  where not exists (select 1 from public.apoinst_eventos e where e.ano = 2026 and e.tipo = 'evento' and e.numero = 23);
  insert into public.apoinst_eventos (ano, numero, tipo, comissao, atividade, curso_proens, epoca_texto, epoca_inicio, epoca_fim, dias, dias_de_mar, pernoite, meios, diretiva, prioridade, clg_m3, custo_reais, conjugada_com, observacoes, fonte, inicio_planejado, fim_planejado, origem_migracao_v1)
  select 2026, 24, 'evento', 'XXIV', 'Balizamento, corrida diurna e corrida noturna', 'C-Ap-FR', 'OUT', '2026-10-01', '2026-10-31', 1, null, false, '1 Lancha / Aviso balizador', null, null, null, null, null, null, 'PROENS-2026 itens 6.4 e 6.5 (anexo do Of. 145/2025 do CIAARA)', null, null, '20261208185035_apoinst_proens_2026_2027.sql'
  where not exists (select 1 from public.apoinst_eventos e where e.ano = 2026 and e.tipo = 'evento' and e.numero = 24);
  insert into public.apoinst_eventos (ano, numero, tipo, comissao, atividade, curso_proens, epoca_texto, epoca_inicio, epoca_fim, dias, dias_de_mar, pernoite, meios, diretiva, prioridade, clg_m3, custo_reais, conjugada_com, observacoes, fonte, inicio_planejado, fim_planejado, origem_migracao_v1)
  select 2026, 25, 'evento', 'XXV', 'Visita ao Farol da Ilha Rasa', 'CAHO', 'OUT', '2026-10-01', '2026-10-31', 1, null, false, '1 Aviso balizador', null, null, null, null, null, null, 'PROENS-2026 itens 6.4 e 6.5 (anexo do Of. 145/2025 do CIAARA)', null, null, '20261208185035_apoinst_proens_2026_2027.sql'
  where not exists (select 1 from public.apoinst_eventos e where e.ano = 2026 and e.tipo = 'evento' and e.numero = 25);
  insert into public.apoinst_eventos (ano, numero, tipo, comissao, atividade, curso_proens, epoca_texto, epoca_inicio, epoca_fim, dias, dias_de_mar, pernoite, meios, diretiva, prioridade, clg_m3, custo_reais, conjugada_com, observacoes, fonte, inicio_planejado, fim_planejado, origem_migracao_v1)
  select 2026, 26, 'evento', 'XXVI', 'Balizamento, corrida diurna e corrida noturna', 'CAHO', 'OUT', '2026-10-01', '2026-10-31', 1, null, false, '1 Lancha / Aviso balizador', null, null, null, null, null, null, 'PROENS-2026 itens 6.4 e 6.5 (anexo do Of. 145/2025 do CIAARA)', null, null, '20261208185035_apoinst_proens_2026_2027.sql'
  where not exists (select 1 from public.apoinst_eventos e where e.ano = 2026 and e.tipo = 'evento' and e.numero = 26);
  insert into public.apoinst_eventos (ano, numero, tipo, comissao, atividade, curso_proens, epoca_texto, epoca_inicio, epoca_fim, dias, dias_de_mar, pernoite, meios, diretiva, prioridade, clg_m3, custo_reais, conjugada_com, observacoes, fonte, inicio_planejado, fim_planejado, origem_migracao_v1)
  select 2026, 27, 'evento', 'XXVII', 'Apoio ao levantamento hidroceanográfico de fim de curso (LHFC)', 'CAHO', 'NOV a DEZ', '2026-11-01', '2026-12-31', 32, null, true, '1 NHoF / 1 NPqHo / 1 AvPqHo / 1 Aviso balizador', null, null, null, null, null, null, 'PROENS-2026 itens 6.4 e 6.5 (anexo do Of. 145/2025 do CIAARA)', null, null, '20261208185035_apoinst_proens_2026_2027.sql'
  where not exists (select 1 from public.apoinst_eventos e where e.ano = 2026 and e.tipo = 'evento' and e.numero = 27);
  insert into public.apoinst_eventos (ano, numero, tipo, comissao, atividade, curso_proens, epoca_texto, epoca_inicio, epoca_fim, dias, dias_de_mar, pernoite, meios, diretiva, prioridade, clg_m3, custo_reais, conjugada_com, observacoes, fonte, inicio_planejado, fim_planejado, origem_migracao_v1)
  select 2026, 28, 'evento', 'XXVIII', 'Apoio ao levantamento hidroceanográfico de fim de curso (LHFC)', 'C-Ap-HN', 'NOV a DEZ', '2026-11-01', '2026-12-31', 25, null, true, '1 NHoF / 1 NPqHo / 1 AvPqHo / 1 Aviso balizador', null, null, null, null, null, null, 'PROENS-2026 itens 6.4 e 6.5 (anexo do Of. 145/2025 do CIAARA)', null, null, '20261208185035_apoinst_proens_2026_2027.sql'
  where not exists (select 1 from public.apoinst_eventos e where e.ano = 2026 and e.tipo = 'evento' and e.numero = 28);
  insert into public.apoinst_eventos (ano, numero, tipo, comissao, atividade, curso_proens, epoca_texto, epoca_inicio, epoca_fim, dias, dias_de_mar, pernoite, meios, diretiva, prioridade, clg_m3, custo_reais, conjugada_com, observacoes, fonte, inicio_planejado, fim_planejado, origem_migracao_v1)
  select 2026, 29, 'evento', 'XXIX', 'Apoio à prática de fim de curso em manutenção de auxílios à navegação', 'C-Ap-FR', 'NOV a DEZ', '2026-11-01', '2026-12-31', 25, null, true, '1 NHoF / 1 NPqHo / 1 AvPqHo / 1 Aviso balizador', null, null, null, null, null, null, 'PROENS-2026 itens 6.4 e 6.5 (anexo do Of. 145/2025 do CIAARA)', null, null, '20261208185035_apoinst_proens_2026_2027.sql'
  where not exists (select 1 from public.apoinst_eventos e where e.ano = 2026 and e.tipo = 'evento' and e.numero = 29);
  insert into public.apoinst_eventos (ano, numero, tipo, comissao, atividade, curso_proens, epoca_texto, epoca_inicio, epoca_fim, dias, dias_de_mar, pernoite, meios, diretiva, prioridade, clg_m3, custo_reais, conjugada_com, observacoes, fonte, inicio_planejado, fim_planejado, origem_migracao_v1)
  select 2026, 1, 'apoio_diverso', 'Apoio diverso 01', 'Treinamento Físico Militar (Natação)', 'CAHO, C-Ap-HN, C-Ap-FR, C-Espc-HN e C-Espc-FR', 'JAN a NOV', '2026-01-01', '2026-11-30', 30, null, null, 'VTR', null, null, null, null, null, null, 'PROENS-2026 itens 6.4 e 6.5 (anexo do Of. 145/2025 do CIAARA)', null, null, '20261208185035_apoinst_proens_2026_2027.sql'
  where not exists (select 1 from public.apoinst_eventos e where e.ano = 2026 and e.tipo = 'apoio_diverso' and e.numero = 1);
  insert into public.apoinst_eventos (ano, numero, tipo, comissao, atividade, curso_proens, epoca_texto, epoca_inicio, epoca_fim, dias, dias_de_mar, pernoite, meios, diretiva, prioridade, clg_m3, custo_reais, conjugada_com, observacoes, fonte, inicio_planejado, fim_planejado, origem_migracao_v1)
  select 2026, 5, 'apoio_diverso', 'Apoio diverso 05', 'Reconhecimento para o Levantamento Hidroceanográfico de Fim de Curso', 'CAHO', 'SET', '2026-09-01', '2026-09-30', 7, null, null, 'VTR / lancha / flexboat / equipamentos', null, null, null, null, null, null, 'PROENS-2026 itens 6.4 e 6.5 (anexo do Of. 145/2025 do CIAARA)', null, null, '20261208185035_apoinst_proens_2026_2027.sql'
  where not exists (select 1 from public.apoinst_eventos e where e.ano = 2026 and e.tipo = 'apoio_diverso' and e.numero = 5);
  insert into public.apoinst_eventos (ano, numero, tipo, comissao, atividade, curso_proens, epoca_texto, epoca_inicio, epoca_fim, dias, dias_de_mar, pernoite, meios, diretiva, prioridade, clg_m3, custo_reais, conjugada_com, observacoes, fonte, inicio_planejado, fim_planejado, origem_migracao_v1)
  select 2026, 6, 'apoio_diverso', 'Apoio diverso 06', 'Levantamento Hidroceanográfico de Fim de Curso', 'CAHO, C-Ap-HN e C-Ap-FR', 'NOV a DEZ', '2026-11-01', '2026-12-31', 35, null, null, 'VTR / lancha / flexboat / equipamentos', null, null, null, null, null, null, 'PROENS-2026 itens 6.4 e 6.5 (anexo do Of. 145/2025 do CIAARA)', null, null, '20261208185035_apoinst_proens_2026_2027.sql'
  where not exists (select 1 from public.apoinst_eventos e where e.ano = 2026 and e.tipo = 'apoio_diverso' and e.numero = 6);
  insert into public.apoinst_eventos (ano, numero, tipo, comissao, atividade, curso_proens, epoca_texto, epoca_inicio, epoca_fim, dias, dias_de_mar, pernoite, meios, diretiva, prioridade, clg_m3, custo_reais, conjugada_com, observacoes, fonte, inicio_planejado, fim_planejado, origem_migracao_v1)
  select 2027, 1, 'evento', 'PRÁTICA DE OCEANOGRAFIA (EST-QF-APOC)', 'Prática de Oceanografia para o Estágio de Qualificação em Aquisição e Processamento de Dados Oceanográficos (EST-QF-APOC)', 'EST-QF-APOC', 'FEV', '2027-02-01', '2027-02-28', null, 3.0, false, '1 NHo / NOc', 'GNHo', 1, 22.800, 14000.00, null, 'Área: Litoral Sudeste · cumprir dentro do período do estágio.', 'PROENS-2027 Anexo C (minuta v5)', '2027-02-02', '2027-02-04', '20261208185035_apoinst_proens_2026_2027.sql'
  where not exists (select 1 from public.apoinst_eventos e where e.ano = 2027 and e.tipo = 'evento' and e.numero = 1);
  insert into public.apoinst_eventos (ano, numero, tipo, comissao, atividade, curso_proens, epoca_texto, epoca_inicio, epoca_fim, dias, dias_de_mar, pernoite, meios, diretiva, prioridade, clg_m3, custo_reais, conjugada_com, observacoes, fonte, inicio_planejado, fim_planejado, origem_migracao_v1)
  select 2027, 2, 'evento', 'PRÁTICA DE XBT (C-EXP-BATI)', 'Lançamento de XBT para o Curso Expedito de Batitermografia (C-Exp-BATI)', 'C-Exp-BATI', 'MAR', '2027-03-01', '2027-03-31', null, 1.0, false, '1 AvPqHo / AvB', 'GNHo', 1, 2.820, 0.00, null, 'Área: Litoral Sudeste · comissão condicionada à previsão do C-Exp-BATI no PGI-2027.', 'PROENS-2027 Anexo C (minuta v5)', '2027-03-02', '2027-03-02', '20261208185035_apoinst_proens_2026_2027.sql'
  where not exists (select 1 from public.apoinst_eventos e where e.ano = 2027 and e.tipo = 'evento' and e.numero = 2);
  insert into public.apoinst_eventos (ano, numero, tipo, comissao, atividade, curso_proens, epoca_texto, epoca_inicio, epoca_fim, dias, dias_de_mar, pernoite, meios, diretiva, prioridade, clg_m3, custo_reais, conjugada_com, observacoes, fonte, inicio_planejado, fim_planejado, origem_migracao_v1)
  select 2027, 3, 'evento', 'COMPENSAÇÃO DE AGULHA MAGNÉTICA (C-EXP-AG-MAG)', 'Prática de Compensação de Agulha Magnética para o Curso Expedito de Compensação de Agulhas Magnéticas (C-Exp-Ag-Mag)', 'C-Exp-Ag-Mag', 'ABR', '2027-04-01', '2027-04-30', null, 2.0, false, '1 AvPqHo / NHo / NHoF / NOc', 'GNHo', 1, 5.640, 0.00, null, 'Área: Baía de Guanabara · comissão condicionada à previsão do C-Exp-Ag-Mag no PGI-2027.', 'PROENS-2027 Anexo C (minuta v5)', '2027-04-06', '2027-04-07', '20261208185035_apoinst_proens_2026_2027.sql'
  where not exists (select 1 from public.apoinst_eventos e where e.ano = 2027 and e.tipo = 'evento' and e.numero = 3);
  insert into public.apoinst_eventos (ano, numero, tipo, comissao, atividade, curso_proens, epoca_texto, epoca_inicio, epoca_fim, dias, dias_de_mar, pernoite, meios, diretiva, prioridade, clg_m3, custo_reais, conjugada_com, observacoes, fonte, inicio_planejado, fim_planejado, origem_migracao_v1)
  select 2027, 4, 'evento', 'VISITA AO FAROL DE MACAÉ (C-ESPC-FR)', 'Visita ao Farol de Macaé para o Curso de Especialização de Faroleiro (C-Espc-FR)', 'C-Espc-FR', 'MAI', '2027-05-01', '2027-05-31', null, 5.0, true, '1 AvB / Lancha', 'CAMR', 2, 6.000, 0.00, null, 'Área: Litoral Sudeste (Macaé-RJ) · em 2026 a atividade foi cumprida com meios orgânicos (VTR e bote), com apoio do CAMR · o meio naval é requerido, porém pode ser substituído por meios orgânicos.', 'PROENS-2027 Anexo C (minuta v5)', '2027-05-04', '2027-05-08', '20261208185035_apoinst_proens_2026_2027.sql'
  where not exists (select 1 from public.apoinst_eventos e where e.ano = 2027 and e.tipo = 'evento' and e.numero = 4);
  insert into public.apoinst_eventos (ano, numero, tipo, comissao, atividade, curso_proens, epoca_texto, epoca_inicio, epoca_fim, dias, dias_de_mar, pernoite, meios, diretiva, prioridade, clg_m3, custo_reais, conjugada_com, observacoes, fonte, inicio_planejado, fim_planejado, origem_migracao_v1)
  select 2027, 5, 'evento', 'INSTRUÇÃO DE BALIZAMENTO (C-ESPC-FR)', 'Balizamento, Corrida Diurna e Corrida Noturna para o Curso de Especialização de Faroleiro (C-Espc-FR)', 'C-Espc-FR', 'MAI', '2027-05-01', '2027-05-31', null, 2.0, false, '1 AvB / Lancha', 'CAMR', 2, 2.400, 0.00, null, 'Área: Baía de Guanabara ou Litoral Sudeste (Macaé-RJ).', 'PROENS-2027 Anexo C (minuta v5)', '2027-05-10', '2027-05-11', '20261208185035_apoinst_proens_2026_2027.sql'
  where not exists (select 1 from public.apoinst_eventos e where e.ano = 2027 and e.tipo = 'evento' and e.numero = 5);
  insert into public.apoinst_eventos (ano, numero, tipo, comissao, atividade, curso_proens, epoca_texto, epoca_inicio, epoca_fim, dias, dias_de_mar, pernoite, meios, diretiva, prioridade, clg_m3, custo_reais, conjugada_com, observacoes, fonte, inicio_planejado, fim_planejado, origem_migracao_v1)
  select 2027, 6, 'evento', 'PRÁTICA DE OCEANOGRAFIA (C-APA-OCOP-PR-SP) – TURMA 01', 'Prática de Oceanografia Física Descritiva para o Curso de Aperfeiçoamento Avançado em Oceanografia Operacional para Praças Semipresencial (C-ApA-OcOp-PR-SP) – Turma 01', 'C-ApA-OcOp-PR-SP (Turma 01)', 'MAI', '2027-05-01', '2027-05-31', null, 1.0, false, '1 NHo / NOc / AvPqHo', 'GNHo', 3, 7.600, 14000.00, null, 'Área: Litoral Sudeste · condicionada à confirmação da turma pela DPM · as duas turmas de 2026 foram canceladas por ausência de indicações.', 'PROENS-2027 Anexo C (minuta v5)', '2027-05-13', '2027-05-13', '20261208185035_apoinst_proens_2026_2027.sql'
  where not exists (select 1 from public.apoinst_eventos e where e.ano = 2027 and e.tipo = 'evento' and e.numero = 6);
  insert into public.apoinst_eventos (ano, numero, tipo, comissao, atividade, curso_proens, epoca_texto, epoca_inicio, epoca_fim, dias, dias_de_mar, pernoite, meios, diretiva, prioridade, clg_m3, custo_reais, conjugada_com, observacoes, fonte, inicio_planejado, fim_planejado, origem_migracao_v1)
  select 2027, 7, 'evento', 'PRÁTICA DE NAVEGAÇÃO I (C-ESPC-HN)', 'Prática de Navegação I para o Curso de Especialização em Hidrografia e Navegação (C-Espc-HN)', 'C-Espc-HN', 'JUN', '2027-06-01', '2027-06-30', null, 2.0, false, '1 NHo', 'GNHo', 1, 15.200, 14000.00, 08, 'Área: Litoral Sudeste · pode, por oportunidade, ser conjugada com a PRÁTICA DE NAVEGAÇÃO I (C-ESPC-FR).', 'PROENS-2027 Anexo C (minuta v5)', '2027-06-01', '2027-06-02', '20261208185035_apoinst_proens_2026_2027.sql'
  where not exists (select 1 from public.apoinst_eventos e where e.ano = 2027 and e.tipo = 'evento' and e.numero = 7);
  insert into public.apoinst_eventos (ano, numero, tipo, comissao, atividade, curso_proens, epoca_texto, epoca_inicio, epoca_fim, dias, dias_de_mar, pernoite, meios, diretiva, prioridade, clg_m3, custo_reais, conjugada_com, observacoes, fonte, inicio_planejado, fim_planejado, origem_migracao_v1)
  select 2027, 8, 'evento', 'PRÁTICA DE NAVEGAÇÃO I (C-ESPC-FR)', 'Prática de Navegação I para o Curso de Especialização de Faroleiro (C-Espc-FR)', 'C-Espc-FR', 'JUN', '2027-06-01', '2027-06-30', null, 2.0, false, '1 NHo', 'GNHo', 1, 15.200, 14000.00, 07, 'Área: Litoral Sudeste · pode, por oportunidade, ser conjugada com a PRÁTICA DE NAVEGAÇÃO I (C-ESPC-HN).', 'PROENS-2027 Anexo C (minuta v5)', '2027-06-01', '2027-06-02', '20261208185035_apoinst_proens_2026_2027.sql'
  where not exists (select 1 from public.apoinst_eventos e where e.ano = 2027 and e.tipo = 'evento' and e.numero = 8);
  insert into public.apoinst_eventos (ano, numero, tipo, comissao, atividade, curso_proens, epoca_texto, epoca_inicio, epoca_fim, dias, dias_de_mar, pernoite, meios, diretiva, prioridade, clg_m3, custo_reais, conjugada_com, observacoes, fonte, inicio_planejado, fim_planejado, origem_migracao_v1)
  select 2027, 9, 'evento', 'APOIO À SONDAGEM (EST-QF-APHID)', 'Apoio à sondagem para o Estágio de Qualificação em Aquisição e Processamento de Dados Hidrográficos (EST-QF-APHID)', 'EST-QF-APHID', 'JUN', '2027-06-01', '2027-06-30', null, 4.0, false, '1 AvPqHo / AvB', 'GNHo', 1, 11.280, 0.00, null, 'Área: Baía de Guanabara · cumprir dentro do período do estágio (07 a 18/06/2027, conforme o Calendário PROENS 2027).', 'PROENS-2027 Anexo C (minuta v5)', null, null, '20261208185035_apoinst_proens_2026_2027.sql'
  where not exists (select 1 from public.apoinst_eventos e where e.ano = 2027 and e.tipo = 'evento' and e.numero = 9);
  insert into public.apoinst_eventos (ano, numero, tipo, comissao, atividade, curso_proens, epoca_texto, epoca_inicio, epoca_fim, dias, dias_de_mar, pernoite, meios, diretiva, prioridade, clg_m3, custo_reais, conjugada_com, observacoes, fonte, inicio_planejado, fim_planejado, origem_migracao_v1)
  select 2027, 10, 'evento', 'PRÁTICA DE NAVEGAÇÃO II (C-ESPC-HN)', 'Prática de Navegação II para o Curso de Especialização em Hidrografia e Navegação (C-Espc-HN)', 'C-Espc-HN', 'JUL', '2027-07-01', '2027-07-31', null, 2.0, false, '1 NHo', 'GNHo', 1, 15.200, 14000.00, 11, 'Área: Litoral Sudeste · pode, por oportunidade, ser conjugada com a PRÁTICA DE NAVEGAÇÃO II (C-ESPC-FR).', 'PROENS-2027 Anexo C (minuta v5)', '2027-07-12', '2027-07-13', '20261208185035_apoinst_proens_2026_2027.sql'
  where not exists (select 1 from public.apoinst_eventos e where e.ano = 2027 and e.tipo = 'evento' and e.numero = 10);
  insert into public.apoinst_eventos (ano, numero, tipo, comissao, atividade, curso_proens, epoca_texto, epoca_inicio, epoca_fim, dias, dias_de_mar, pernoite, meios, diretiva, prioridade, clg_m3, custo_reais, conjugada_com, observacoes, fonte, inicio_planejado, fim_planejado, origem_migracao_v1)
  select 2027, 11, 'evento', 'PRÁTICA DE NAVEGAÇÃO II (C-ESPC-FR)', 'Prática de Navegação II para o Curso de Especialização de Faroleiro (C-Espc-FR)', 'C-Espc-FR', 'JUL', '2027-07-01', '2027-07-31', null, 2.0, false, '1 NHo', 'GNHo', 1, 15.200, 14000.00, 10, 'Área: Litoral Sudeste · pode, por oportunidade, ser conjugada com a PRÁTICA DE NAVEGAÇÃO II (C-ESPC-HN).', 'PROENS-2027 Anexo C (minuta v5)', '2027-07-12', '2027-07-13', '20261208185035_apoinst_proens_2026_2027.sql'
  where not exists (select 1 from public.apoinst_eventos e where e.ano = 2027 and e.tipo = 'evento' and e.numero = 11);
  insert into public.apoinst_eventos (ano, numero, tipo, comissao, atividade, curso_proens, epoca_texto, epoca_inicio, epoca_fim, dias, dias_de_mar, pernoite, meios, diretiva, prioridade, clg_m3, custo_reais, conjugada_com, observacoes, fonte, inicio_planejado, fim_planejado, origem_migracao_v1)
  select 2027, 12, 'evento', 'INSTRUÇÃO DE BALIZAMENTO (C-AP-FR)', 'Balizamento, Corrida Diurna e Corrida Noturna para o Curso de Aperfeiçoamento de Faroleiro (C-Ap-FR)', 'C-Ap-FR', 'JUL', '2027-07-01', '2027-07-31', null, 1.0, false, '1 AvB / Lancha', 'CAMR', 2, 1.200, 0.00, null, 'Área: Baía de Guanabara.', 'PROENS-2027 Anexo C (minuta v5)', '2027-07-14', '2027-07-14', '20261208185035_apoinst_proens_2026_2027.sql'
  where not exists (select 1 from public.apoinst_eventos e where e.ano = 2027 and e.tipo = 'evento' and e.numero = 12);
  insert into public.apoinst_eventos (ano, numero, tipo, comissao, atividade, curso_proens, epoca_texto, epoca_inicio, epoca_fim, dias, dias_de_mar, pernoite, meios, diretiva, prioridade, clg_m3, custo_reais, conjugada_com, observacoes, fonte, inicio_planejado, fim_planejado, origem_migracao_v1)
  select 2027, 13, 'evento', 'VISITA AO FAROL DA ILHA RASA (CAHO)', 'Visita ao Farol da Ilha Rasa para o Curso de Aperfeiçoamento de Hidrografia para Oficiais (CAHO)', 'CAHO', 'JUL', '2027-07-01', '2027-07-31', null, 1.0, false, '1 AvB / Lancha', 'CAMR', 3, 1.200, 0.00, null, 'Área: Litoral Sudeste (Ilha Rasa-RJ).', 'PROENS-2027 Anexo C (minuta v5)', '2027-07-16', '2027-07-16', '20261208185035_apoinst_proens_2026_2027.sql'
  where not exists (select 1 from public.apoinst_eventos e where e.ano = 2027 and e.tipo = 'evento' and e.numero = 13);
  insert into public.apoinst_eventos (ano, numero, tipo, comissao, atividade, curso_proens, epoca_texto, epoca_inicio, epoca_fim, dias, dias_de_mar, pernoite, meios, diretiva, prioridade, clg_m3, custo_reais, conjugada_com, observacoes, fonte, inicio_planejado, fim_planejado, origem_migracao_v1)
  select 2027, 14, 'evento', 'VISITA A FAROL (C-AP-FR)', 'Visita a Farol Guarnecido para o Curso de Aperfeiçoamento de Faroleiro (C-Ap-FR)', 'C-Ap-FR', 'JUL', '2027-07-01', '2027-07-31', null, 1.0, false, '1 AvB / Lancha', 'CAMR', 3, 1.200, 0.00, null, 'Área: Litoral Sudeste.', 'PROENS-2027 Anexo C (minuta v5)', '2027-07-19', '2027-07-19', '20261208185035_apoinst_proens_2026_2027.sql'
  where not exists (select 1 from public.apoinst_eventos e where e.ano = 2027 and e.tipo = 'evento' and e.numero = 14);
  insert into public.apoinst_eventos (ano, numero, tipo, comissao, atividade, curso_proens, epoca_texto, epoca_inicio, epoca_fim, dias, dias_de_mar, pernoite, meios, diretiva, prioridade, clg_m3, custo_reais, conjugada_com, observacoes, fonte, inicio_planejado, fim_planejado, origem_migracao_v1)
  select 2027, 15, 'evento', 'PRÁTICA DE OCEANOGRAFIA (C-ESPC-HN)', 'Prática de Oceanografia para o Curso de Especialização em Hidrografia e Navegação (C-Espc-HN)', 'C-Espc-HN', 'AGO a SET', '2027-08-01', '2027-09-30', null, 1.0, false, '1 NOc / NHo / NPqHo', 'GNHo', 1, 7.600, 14000.00, 16, 'Área: Litoral Sudeste · pode ser realizada com a SEMANA OCEANOGRÁFICA (CAHO), preferencialmente no mesmo meio e período, com a observação de ser realizada primeiro.', 'PROENS-2027 Anexo C (minuta v5)', '2027-08-03', '2027-08-03', '20261208185035_apoinst_proens_2026_2027.sql'
  where not exists (select 1 from public.apoinst_eventos e where e.ano = 2027 and e.tipo = 'evento' and e.numero = 15);
  insert into public.apoinst_eventos (ano, numero, tipo, comissao, atividade, curso_proens, epoca_texto, epoca_inicio, epoca_fim, dias, dias_de_mar, pernoite, meios, diretiva, prioridade, clg_m3, custo_reais, conjugada_com, observacoes, fonte, inicio_planejado, fim_planejado, origem_migracao_v1)
  select 2027, 16, 'evento', 'SEMANA OCEANOGRÁFICA (CAHO)', 'Prática de Oceanografia para o Curso de Aperfeiçoamento de Hidrografia para Oficiais (CAHO)', 'CAHO', 'AGO a SET', '2027-08-01', '2027-09-30', null, 4.0, true, '1 NOc / NHo / NPqHo', 'GNHo', 1, 30.400, 14000.00, 15, 'Área: Litoral Sudeste.', 'PROENS-2027 Anexo C (minuta v5)', '2027-08-05', '2027-08-08', '20261208185035_apoinst_proens_2026_2027.sql'
  where not exists (select 1 from public.apoinst_eventos e where e.ano = 2027 and e.tipo = 'evento' and e.numero = 16);
  insert into public.apoinst_eventos (ano, numero, tipo, comissao, atividade, curso_proens, epoca_texto, epoca_inicio, epoca_fim, dias, dias_de_mar, pernoite, meios, diretiva, prioridade, clg_m3, custo_reais, conjugada_com, observacoes, fonte, inicio_planejado, fim_planejado, origem_migracao_v1)
  select 2027, 17, 'evento', 'POSICIONAMENTO DE SINAIS NÁUTICOS (C-ESPC-FR)', 'Posicionamento de Sinais Náuticos para o Curso de Especialização de Faroleiro (C-Espc-FR)', 'C-Espc-FR', 'AGO', '2027-08-01', '2027-08-31', null, 1.0, false, '1 AvB', 'CAMR', 2, 1.200, 0.00, null, 'Área: Baía de Guanabara ou Litoral Sudeste.', 'PROENS-2027 Anexo C (minuta v5)', '2027-08-10', '2027-08-10', '20261208185035_apoinst_proens_2026_2027.sql'
  where not exists (select 1 from public.apoinst_eventos e where e.ano = 2027 and e.tipo = 'evento' and e.numero = 17);
  insert into public.apoinst_eventos (ano, numero, tipo, comissao, atividade, curso_proens, epoca_texto, epoca_inicio, epoca_fim, dias, dias_de_mar, pernoite, meios, diretiva, prioridade, clg_m3, custo_reais, conjugada_com, observacoes, fonte, inicio_planejado, fim_planejado, origem_migracao_v1)
  select 2027, 18, 'evento', 'PRÁTICA DE NAVEGAÇÃO III (C-ESPC-HN)', 'Prática de Navegação III para o Curso de Especialização em Hidrografia e Navegação (C-Espc-HN)', 'C-Espc-HN', 'AGO', '2027-08-01', '2027-08-31', null, 2.0, false, '1 NHo', 'GNHo', 1, 15.200, 14000.00, 19, 'Área: Litoral Sudeste · pode, por oportunidade, ser conjugada com a PRÁTICA DE NAVEGAÇÃO III (C-ESPC-FR).', 'PROENS-2027 Anexo C (minuta v5)', '2027-08-12', '2027-08-13', '20261208185035_apoinst_proens_2026_2027.sql'
  where not exists (select 1 from public.apoinst_eventos e where e.ano = 2027 and e.tipo = 'evento' and e.numero = 18);
  insert into public.apoinst_eventos (ano, numero, tipo, comissao, atividade, curso_proens, epoca_texto, epoca_inicio, epoca_fim, dias, dias_de_mar, pernoite, meios, diretiva, prioridade, clg_m3, custo_reais, conjugada_com, observacoes, fonte, inicio_planejado, fim_planejado, origem_migracao_v1)
  select 2027, 19, 'evento', 'PRÁTICA DE NAVEGAÇÃO III (C-ESPC-FR)', 'Prática de Navegação III para o Curso de Especialização de Faroleiro (C-Espc-FR)', 'C-Espc-FR', 'AGO', '2027-08-01', '2027-08-31', null, 2.0, false, '1 NHo', 'GNHo', 1, 15.200, 14000.00, 18, 'Área: Litoral Sudeste · pode, por oportunidade, ser conjugada com a PRÁTICA DE NAVEGAÇÃO III (C-ESPC-HN).', 'PROENS-2027 Anexo C (minuta v5)', '2027-08-12', '2027-08-13', '20261208185035_apoinst_proens_2026_2027.sql'
  where not exists (select 1 from public.apoinst_eventos e where e.ano = 2027 and e.tipo = 'evento' and e.numero = 19);
  insert into public.apoinst_eventos (ano, numero, tipo, comissao, atividade, curso_proens, epoca_texto, epoca_inicio, epoca_fim, dias, dias_de_mar, pernoite, meios, diretiva, prioridade, clg_m3, custo_reais, conjugada_com, observacoes, fonte, inicio_planejado, fim_planejado, origem_migracao_v1)
  select 2027, 20, 'evento', 'PRÁTICA DE NAVEGAÇÃO IV (C-ESPC-HN)', 'Prática de Navegação IV para o Curso de Especialização em Hidrografia e Navegação (C-Espc-HN)', 'C-Espc-HN', 'SET', '2027-09-01', '2027-09-30', null, 2.0, false, '1 NHo', 'GNHo', 1, 15.200, 14000.00, 21, 'Área: Litoral Sudeste · pode, por oportunidade, ser conjugada com a PRÁTICA DE NAVEGAÇÃO IV (C-ESPC-FR).', 'PROENS-2027 Anexo C (minuta v5)', '2027-09-01', '2027-09-02', '20261208185035_apoinst_proens_2026_2027.sql'
  where not exists (select 1 from public.apoinst_eventos e where e.ano = 2027 and e.tipo = 'evento' and e.numero = 20);
  insert into public.apoinst_eventos (ano, numero, tipo, comissao, atividade, curso_proens, epoca_texto, epoca_inicio, epoca_fim, dias, dias_de_mar, pernoite, meios, diretiva, prioridade, clg_m3, custo_reais, conjugada_com, observacoes, fonte, inicio_planejado, fim_planejado, origem_migracao_v1)
  select 2027, 21, 'evento', 'PRÁTICA DE NAVEGAÇÃO IV (C-ESPC-FR)', 'Prática de Navegação IV para o Curso de Especialização de Faroleiro (C-Espc-FR)', 'C-Espc-FR', 'SET', '2027-09-01', '2027-09-30', null, 2.0, false, '1 NHo', 'GNHo', 1, 15.200, 14000.00, 20, 'Área: Litoral Sudeste · pode, por oportunidade, ser conjugada com a PRÁTICA DE NAVEGAÇÃO IV (C-ESPC-HN).', 'PROENS-2027 Anexo C (minuta v5)', '2027-09-01', '2027-09-02', '20261208185035_apoinst_proens_2026_2027.sql'
  where not exists (select 1 from public.apoinst_eventos e where e.ano = 2027 and e.tipo = 'evento' and e.numero = 21);
  insert into public.apoinst_eventos (ano, numero, tipo, comissao, atividade, curso_proens, epoca_texto, epoca_inicio, epoca_fim, dias, dias_de_mar, pernoite, meios, diretiva, prioridade, clg_m3, custo_reais, conjugada_com, observacoes, fonte, inicio_planejado, fim_planejado, origem_migracao_v1)
  select 2027, 22, 'evento', 'PRÁTICA DE NAVEGAÇÃO V (C-ESPC-HN)', 'Prática de Navegação V para o Curso de Especialização em Hidrografia e Navegação (C-Espc-HN)', 'C-Espc-HN', 'SET', '2027-09-01', '2027-09-30', null, 2.0, false, '1 NHo', 'GNHo', 1, 15.200, 14000.00, null, 'Área: Litoral Sudeste.', 'PROENS-2027 Anexo C (minuta v5)', '2027-09-08', '2027-09-09', '20261208185035_apoinst_proens_2026_2027.sql'
  where not exists (select 1 from public.apoinst_eventos e where e.ano = 2027 and e.tipo = 'evento' and e.numero = 22);
  insert into public.apoinst_eventos (ano, numero, tipo, comissao, atividade, curso_proens, epoca_texto, epoca_inicio, epoca_fim, dias, dias_de_mar, pernoite, meios, diretiva, prioridade, clg_m3, custo_reais, conjugada_com, observacoes, fonte, inicio_planejado, fim_planejado, origem_migracao_v1)
  select 2027, 23, 'evento', 'RECON', 'Apoio ao Reconhecimento do Levantamento Hidroceanográfico de Fim de Curso (LHFC) do Curso de Aperfeiçoamento de Hidrografia para Oficiais (CAHO)', 'CAHO', 'SET', '2027-09-01', '2027-09-30', null, 7.0, true, '1 NOc / NHo / NHoF / AvPqHo', 'GNHo', 1, 53.200, 14000.00, 25, 'Área: Litoral Sudeste · pode, por oportunidade, ser conjugada com o PFCMAN, respeitando os períodos de cada comissão.', 'PROENS-2027 Anexo C (minuta v5)', '2027-09-13', '2027-09-19', '20261208185035_apoinst_proens_2026_2027.sql'
  where not exists (select 1 from public.apoinst_eventos e where e.ano = 2027 and e.tipo = 'evento' and e.numero = 23);
  insert into public.apoinst_eventos (ano, numero, tipo, comissao, atividade, curso_proens, epoca_texto, epoca_inicio, epoca_fim, dias, dias_de_mar, pernoite, meios, diretiva, prioridade, clg_m3, custo_reais, conjugada_com, observacoes, fonte, inicio_planejado, fim_planejado, origem_migracao_v1)
  select 2027, 24, 'evento', 'COMPENSAÇÃO DE AGULHA MAGNÉTICA (CAHO)', 'Prática de Compensação de Agulha Magnética para o Curso de Aperfeiçoamento de Hidrografia para Oficiais (CAHO)', 'CAHO', 'SET', '2027-09-01', '2027-09-30', null, 1.0, false, '1 AvHo / AvPqHo / NHo', 'GNHo', 1, 2.820, 0.00, null, 'Área: Litoral Sudeste.', 'PROENS-2027 Anexo C (minuta v5)', '2027-09-21', '2027-09-21', '20261208185035_apoinst_proens_2026_2027.sql'
  where not exists (select 1 from public.apoinst_eventos e where e.ano = 2027 and e.tipo = 'evento' and e.numero = 24);
  insert into public.apoinst_eventos (ano, numero, tipo, comissao, atividade, curso_proens, epoca_texto, epoca_inicio, epoca_fim, dias, dias_de_mar, pernoite, meios, diretiva, prioridade, clg_m3, custo_reais, conjugada_com, observacoes, fonte, inicio_planejado, fim_planejado, origem_migracao_v1)
  select 2027, 25, 'evento', 'PFCMAN', 'Apoio à Prática de Fim de Curso em Manutenção de Auxílios à Navegação do Curso de Aperfeiçoamento de Faroleiro (C-Ap-FR)', 'C-Ap-FR', 'SET', '2027-09-01', '2027-09-30', null, 20.0, true, '1 AvB / Lancha', 'CAMR', 1, 24.000, 0.00, 23, 'Área: Litoral Sudeste · comissão de 25 dias corridos, dos quais 20,0 DM, considerado apenas o trânsito do meio · pode, por oportunidade, ser conjugada com o RECON, respeitando os períodos de cada comissão.', 'PROENS-2027 Anexo C (minuta v5)', null, null, '20261208185035_apoinst_proens_2026_2027.sql'
  where not exists (select 1 from public.apoinst_eventos e where e.ano = 2027 and e.tipo = 'evento' and e.numero = 25);
  insert into public.apoinst_eventos (ano, numero, tipo, comissao, atividade, curso_proens, epoca_texto, epoca_inicio, epoca_fim, dias, dias_de_mar, pernoite, meios, diretiva, prioridade, clg_m3, custo_reais, conjugada_com, observacoes, fonte, inicio_planejado, fim_planejado, origem_migracao_v1)
  select 2027, 26, 'evento', 'SEMANA HIDROGRÁFICA (CAHO)', 'Prática de Sondagem Monofeixe e Multifeixe para o Curso de Aperfeiçoamento de Hidrografia para Oficiais (CAHO) – Semana Hidrográfica', 'CAHO', 'OUT', '2027-10-01', '2027-10-31', null, 5.0, false, '1 AvPqHo / NHo / NHoF', 'GNHo', 1, 11.280, 0.00, null, 'Área: Litoral Sudeste.', 'PROENS-2027 Anexo C (minuta v5)', '2027-10-18', '2027-10-22', '20261208185035_apoinst_proens_2026_2027.sql'
  where not exists (select 1 from public.apoinst_eventos e where e.ano = 2027 and e.tipo = 'evento' and e.numero = 26);
  insert into public.apoinst_eventos (ano, numero, tipo, comissao, atividade, curso_proens, epoca_texto, epoca_inicio, epoca_fim, dias, dias_de_mar, pernoite, meios, diretiva, prioridade, clg_m3, custo_reais, conjugada_com, observacoes, fonte, inicio_planejado, fim_planejado, origem_migracao_v1)
  select 2027, 27, 'evento', 'INSTRUÇÃO DE BALIZAMENTO (CAHO)', 'Balizamento, Corrida Diurna e Corrida Noturna para o Curso de Aperfeiçoamento de Hidrografia para Oficiais (CAHO)', 'CAHO', 'OUT', '2027-10-01', '2027-10-31', null, 1.0, false, '1 Lancha / Lancha Balizadora', 'CAMR', null, 2.400, 0.00, null, 'Área: Baía de Guanabara.', 'PROENS-2027 Anexo C (minuta v5)', '2027-10-25', '2027-10-25', '20261208185035_apoinst_proens_2026_2027.sql'
  where not exists (select 1 from public.apoinst_eventos e where e.ano = 2027 and e.tipo = 'evento' and e.numero = 27);
  insert into public.apoinst_eventos (ano, numero, tipo, comissao, atividade, curso_proens, epoca_texto, epoca_inicio, epoca_fim, dias, dias_de_mar, pernoite, meios, diretiva, prioridade, clg_m3, custo_reais, conjugada_com, observacoes, fonte, inicio_planejado, fim_planejado, origem_migracao_v1)
  select 2027, 28, 'evento', 'PRÁTICA DE OCEANOGRAFIA (C-APA-OCOP-PR-SP) – TURMA 02', 'Prática de Oceanografia Física Descritiva para o Curso de Aperfeiçoamento Avançado em Oceanografia Operacional para Praças Semipresencial (C-ApA-OcOp-PR-SP) – Turma 02', 'C-ApA-OcOp-PR-SP (Turma 02)', 'NOV', '2027-11-01', '2027-11-30', null, 1.0, false, '1 NHo / NOc / AvPqHo', 'GNHo', 3, 7.600, 14000.00, null, 'Área: Litoral Sudeste · condicionada à confirmação da turma pela DPM · as duas turmas de 2026 foram canceladas por ausência de indicações.', 'PROENS-2027 Anexo C (minuta v5)', '2027-11-03', '2027-11-03', '20261208185035_apoinst_proens_2026_2027.sql'
  where not exists (select 1 from public.apoinst_eventos e where e.ano = 2027 and e.tipo = 'evento' and e.numero = 28);
  insert into public.apoinst_eventos (ano, numero, tipo, comissao, atividade, curso_proens, epoca_texto, epoca_inicio, epoca_fim, dias, dias_de_mar, pernoite, meios, diretiva, prioridade, clg_m3, custo_reais, conjugada_com, observacoes, fonte, inicio_planejado, fim_planejado, origem_migracao_v1)
  select 2027, 29, 'evento', 'LHFC (CAHO)', 'Apoio logístico e instrucional ao Levantamento Hidroceanográfico de Fim de Curso (LHFC) do Curso de Aperfeiçoamento de Hidrografia para Oficiais (CAHO)', 'CAHO', 'NOV a DEZ', '2027-11-01', '2027-12-31', null, 30.0, true, '2 NPqHo / NHo / NOc / NHoF / AvPqHo', 'GNHo', 1, 481.650, 28000.00, 30, 'Área: Litoral Sudeste.', 'PROENS-2027 Anexo C (minuta v5)', '2027-11-08', '2027-12-07', '20261208185035_apoinst_proens_2026_2027.sql'
  where not exists (select 1 from public.apoinst_eventos e where e.ano = 2027 and e.tipo = 'evento' and e.numero = 29);
  insert into public.apoinst_eventos (ano, numero, tipo, comissao, atividade, curso_proens, epoca_texto, epoca_inicio, epoca_fim, dias, dias_de_mar, pernoite, meios, diretiva, prioridade, clg_m3, custo_reais, conjugada_com, observacoes, fonte, inicio_planejado, fim_planejado, origem_migracao_v1)
  select 2027, 30, 'evento', 'LHFC (C-AP-HN)', 'Apoio logístico, instrucional e à sondagem ao Levantamento Hidroceanográfico de Fim de Curso (LHFC) do Curso de Aperfeiçoamento em Hidrografia e Navegação (C-Ap-HN)', 'C-Ap-HN', 'NOV a DEZ', '2027-11-01', '2027-12-31', null, 30.0, true, '2 NPqHo / NHo / NOc / NHoF / AvPqHo / 1 AvB', 'GNHo', 1, 24.000, 0.00, 29, 'Área: Litoral Sudeste.', 'PROENS-2027 Anexo C (minuta v5)', '2027-11-08', '2027-12-07', '20261208185035_apoinst_proens_2026_2027.sql'
  where not exists (select 1 from public.apoinst_eventos e where e.ano = 2027 and e.tipo = 'evento' and e.numero = 30);

  insert into public.apoinst_eventos_turmas (evento_id, turma_id, origem_migracao_v1)
  select e.id, t.id, '20261208185035_apoinst_proens_2026_2027.sql' from public.apoinst_eventos e
    join lateral (select t.id from public.turmas t where t.codigo in ('EST-QF-APOC 2026', 'EST-QF-APOC T1 2026') and t.ano_letivo = 2026 order by t.codigo limit 1) t on true
   where e.ano = 2026 and e.tipo = 'evento' and e.numero = 1
     and not exists (select 1 from public.apoinst_eventos_turmas v where v.evento_id = e.id and v.turma_id = t.id);
  if not found then v_sem_turma := v_sem_turma || '2026 nº 01 (EST-QF-APOC 2026)'; end if;
  insert into public.apoinst_eventos_turmas (evento_id, turma_id, origem_migracao_v1)
  select e.id, t.id, '20261208185035_apoinst_proens_2026_2027.sql' from public.apoinst_eventos e
    join lateral (select t.id from public.turmas t where t.codigo in ('C-Exp-BATI T1 2026', 'C-Exp-BATI 2026') and t.ano_letivo = 2026 order by t.codigo limit 1) t on true
   where e.ano = 2026 and e.tipo = 'evento' and e.numero = 2
     and not exists (select 1 from public.apoinst_eventos_turmas v where v.evento_id = e.id and v.turma_id = t.id);
  if not found then v_sem_turma := v_sem_turma || '2026 nº 02 (C-Exp-BATI T1 2026)'; end if;
  insert into public.apoinst_eventos_turmas (evento_id, turma_id, origem_migracao_v1)
  select e.id, t.id, '20261208185035_apoinst_proens_2026_2027.sql' from public.apoinst_eventos e
    join lateral (select t.id from public.turmas t where t.codigo in ('C-Exp-Ag-Mag 2026', 'C-Exp-Ag-Mag T1 2026') and t.ano_letivo = 2026 order by t.codigo limit 1) t on true
   where e.ano = 2026 and e.tipo = 'evento' and e.numero = 3
     and not exists (select 1 from public.apoinst_eventos_turmas v where v.evento_id = e.id and v.turma_id = t.id);
  if not found then v_sem_turma := v_sem_turma || '2026 nº 03 (C-Exp-Ag-Mag 2026)'; end if;
  insert into public.apoinst_eventos_turmas (evento_id, turma_id, origem_migracao_v1)
  select e.id, t.id, '20261208185035_apoinst_proens_2026_2027.sql' from public.apoinst_eventos e
    join lateral (select t.id from public.turmas t where t.codigo in ('C-Espc-FR 2026', 'C-Espc-FR T1 2026') and t.ano_letivo = 2026 order by t.codigo limit 1) t on true
   where e.ano = 2026 and e.tipo = 'evento' and e.numero = 4
     and not exists (select 1 from public.apoinst_eventos_turmas v where v.evento_id = e.id and v.turma_id = t.id);
  if not found then v_sem_turma := v_sem_turma || '2026 nº 04 (C-Espc-FR 2026)'; end if;
  insert into public.apoinst_eventos_turmas (evento_id, turma_id, origem_migracao_v1)
  select e.id, t.id, '20261208185035_apoinst_proens_2026_2027.sql' from public.apoinst_eventos e
    join lateral (select t.id from public.turmas t where t.codigo in ('EST-QF-APHID 2026', 'EST-QF-APHID T1 2026') and t.ano_letivo = 2026 order by t.codigo limit 1) t on true
   where e.ano = 2026 and e.tipo = 'evento' and e.numero = 5
     and not exists (select 1 from public.apoinst_eventos_turmas v where v.evento_id = e.id and v.turma_id = t.id);
  if not found then v_sem_turma := v_sem_turma || '2026 nº 05 (EST-QF-APHID 2026)'; end if;
  insert into public.apoinst_eventos_turmas (evento_id, turma_id, origem_migracao_v1)
  select e.id, t.id, '20261208185035_apoinst_proens_2026_2027.sql' from public.apoinst_eventos e
    join lateral (select t.id from public.turmas t where t.codigo in ('C-ApA-OcOp-PR-SP T1 2026', 'C-ApA-OcOp-PR-SP 2026') and t.ano_letivo = 2026 order by t.codigo limit 1) t on true
   where e.ano = 2026 and e.tipo = 'evento' and e.numero = 6
     and not exists (select 1 from public.apoinst_eventos_turmas v where v.evento_id = e.id and v.turma_id = t.id);
  if not found then v_sem_turma := v_sem_turma || '2026 nº 06 (C-ApA-OcOp-PR-SP T1 2026)'; end if;
  insert into public.apoinst_eventos_turmas (evento_id, turma_id, origem_migracao_v1)
  select e.id, t.id, '20261208185035_apoinst_proens_2026_2027.sql' from public.apoinst_eventos e
    join lateral (select t.id from public.turmas t where t.codigo in ('C-Espc-HN 2026', 'C-Espc-HN T1 2026') and t.ano_letivo = 2026 order by t.codigo limit 1) t on true
   where e.ano = 2026 and e.tipo = 'evento' and e.numero = 7
     and not exists (select 1 from public.apoinst_eventos_turmas v where v.evento_id = e.id and v.turma_id = t.id);
  if not found then v_sem_turma := v_sem_turma || '2026 nº 07 (C-Espc-HN 2026)'; end if;
  insert into public.apoinst_eventos_turmas (evento_id, turma_id, origem_migracao_v1)
  select e.id, t.id, '20261208185035_apoinst_proens_2026_2027.sql' from public.apoinst_eventos e
    join lateral (select t.id from public.turmas t where t.codigo in ('CAHO 2026', 'CAHO T1 2026') and t.ano_letivo = 2026 order by t.codigo limit 1) t on true
   where e.ano = 2026 and e.tipo = 'evento' and e.numero = 8
     and not exists (select 1 from public.apoinst_eventos_turmas v where v.evento_id = e.id and v.turma_id = t.id);
  if not found then v_sem_turma := v_sem_turma || '2026 nº 08 (CAHO 2026)'; end if;
  insert into public.apoinst_eventos_turmas (evento_id, turma_id, origem_migracao_v1)
  select e.id, t.id, '20261208185035_apoinst_proens_2026_2027.sql' from public.apoinst_eventos e
    join lateral (select t.id from public.turmas t where t.codigo in ('CAHO 2026', 'CAHO T1 2026') and t.ano_letivo = 2026 order by t.codigo limit 1) t on true
   where e.ano = 2026 and e.tipo = 'evento' and e.numero = 9
     and not exists (select 1 from public.apoinst_eventos_turmas v where v.evento_id = e.id and v.turma_id = t.id);
  if not found then v_sem_turma := v_sem_turma || '2026 nº 09 (CAHO 2026)'; end if;
  insert into public.apoinst_eventos_turmas (evento_id, turma_id, origem_migracao_v1)
  select e.id, t.id, '20261208185035_apoinst_proens_2026_2027.sql' from public.apoinst_eventos e
    join lateral (select t.id from public.turmas t where t.codigo in ('C-Espc-HN 2026', 'C-Espc-HN T1 2026') and t.ano_letivo = 2026 order by t.codigo limit 1) t on true
   where e.ano = 2026 and e.tipo = 'evento' and e.numero = 10
     and not exists (select 1 from public.apoinst_eventos_turmas v where v.evento_id = e.id and v.turma_id = t.id);
  if not found then v_sem_turma := v_sem_turma || '2026 nº 10 (C-Espc-HN 2026)'; end if;
  insert into public.apoinst_eventos_turmas (evento_id, turma_id, origem_migracao_v1)
  select e.id, t.id, '20261208185035_apoinst_proens_2026_2027.sql' from public.apoinst_eventos e
    join lateral (select t.id from public.turmas t where t.codigo in ('C-Espc-FR 2026', 'C-Espc-FR T1 2026') and t.ano_letivo = 2026 order by t.codigo limit 1) t on true
   where e.ano = 2026 and e.tipo = 'evento' and e.numero = 11
     and not exists (select 1 from public.apoinst_eventos_turmas v where v.evento_id = e.id and v.turma_id = t.id);
  if not found then v_sem_turma := v_sem_turma || '2026 nº 11 (C-Espc-FR 2026)'; end if;
  insert into public.apoinst_eventos_turmas (evento_id, turma_id, origem_migracao_v1)
  select e.id, t.id, '20261208185035_apoinst_proens_2026_2027.sql' from public.apoinst_eventos e
    join lateral (select t.id from public.turmas t where t.codigo in ('C-Espc-HN 2026', 'C-Espc-HN T1 2026') and t.ano_letivo = 2026 order by t.codigo limit 1) t on true
   where e.ano = 2026 and e.tipo = 'evento' and e.numero = 12
     and not exists (select 1 from public.apoinst_eventos_turmas v where v.evento_id = e.id and v.turma_id = t.id);
  if not found then v_sem_turma := v_sem_turma || '2026 nº 12 (C-Espc-HN 2026)'; end if;
  insert into public.apoinst_eventos_turmas (evento_id, turma_id, origem_migracao_v1)
  select e.id, t.id, '20261208185035_apoinst_proens_2026_2027.sql' from public.apoinst_eventos e
    join lateral (select t.id from public.turmas t where t.codigo in ('C-Espc-HN 2026', 'C-Espc-HN T1 2026') and t.ano_letivo = 2026 order by t.codigo limit 1) t on true
   where e.ano = 2026 and e.tipo = 'evento' and e.numero = 13
     and not exists (select 1 from public.apoinst_eventos_turmas v where v.evento_id = e.id and v.turma_id = t.id);
  if not found then v_sem_turma := v_sem_turma || '2026 nº 13 (C-Espc-HN 2026)'; end if;
  insert into public.apoinst_eventos_turmas (evento_id, turma_id, origem_migracao_v1)
  select e.id, t.id, '20261208185035_apoinst_proens_2026_2027.sql' from public.apoinst_eventos e
    join lateral (select t.id from public.turmas t where t.codigo in ('C-Espc-FR 2026', 'C-Espc-FR T1 2026') and t.ano_letivo = 2026 order by t.codigo limit 1) t on true
   where e.ano = 2026 and e.tipo = 'evento' and e.numero = 14
     and not exists (select 1 from public.apoinst_eventos_turmas v where v.evento_id = e.id and v.turma_id = t.id);
  if not found then v_sem_turma := v_sem_turma || '2026 nº 14 (C-Espc-FR 2026)'; end if;
  insert into public.apoinst_eventos_turmas (evento_id, turma_id, origem_migracao_v1)
  select e.id, t.id, '20261208185035_apoinst_proens_2026_2027.sql' from public.apoinst_eventos e
    join lateral (select t.id from public.turmas t where t.codigo in ('C-Espc-HN 2026', 'C-Espc-HN T1 2026') and t.ano_letivo = 2026 order by t.codigo limit 1) t on true
   where e.ano = 2026 and e.tipo = 'evento' and e.numero = 15
     and not exists (select 1 from public.apoinst_eventos_turmas v where v.evento_id = e.id and v.turma_id = t.id);
  if not found then v_sem_turma := v_sem_turma || '2026 nº 15 (C-Espc-HN 2026)'; end if;
  insert into public.apoinst_eventos_turmas (evento_id, turma_id, origem_migracao_v1)
  select e.id, t.id, '20261208185035_apoinst_proens_2026_2027.sql' from public.apoinst_eventos e
    join lateral (select t.id from public.turmas t where t.codigo in ('C-Espc-FR 2026', 'C-Espc-FR T1 2026') and t.ano_letivo = 2026 order by t.codigo limit 1) t on true
   where e.ano = 2026 and e.tipo = 'evento' and e.numero = 16
     and not exists (select 1 from public.apoinst_eventos_turmas v where v.evento_id = e.id and v.turma_id = t.id);
  if not found then v_sem_turma := v_sem_turma || '2026 nº 16 (C-Espc-FR 2026)'; end if;
  insert into public.apoinst_eventos_turmas (evento_id, turma_id, origem_migracao_v1)
  select e.id, t.id, '20261208185035_apoinst_proens_2026_2027.sql' from public.apoinst_eventos e
    join lateral (select t.id from public.turmas t where t.codigo in ('CAHO 2026', 'CAHO T1 2026') and t.ano_letivo = 2026 order by t.codigo limit 1) t on true
   where e.ano = 2026 and e.tipo = 'evento' and e.numero = 17
     and not exists (select 1 from public.apoinst_eventos_turmas v where v.evento_id = e.id and v.turma_id = t.id);
  if not found then v_sem_turma := v_sem_turma || '2026 nº 17 (CAHO 2026)'; end if;
  insert into public.apoinst_eventos_turmas (evento_id, turma_id, origem_migracao_v1)
  select e.id, t.id, '20261208185035_apoinst_proens_2026_2027.sql' from public.apoinst_eventos e
    join lateral (select t.id from public.turmas t where t.codigo in ('CAHO 2026', 'CAHO T1 2026') and t.ano_letivo = 2026 order by t.codigo limit 1) t on true
   where e.ano = 2026 and e.tipo = 'evento' and e.numero = 18
     and not exists (select 1 from public.apoinst_eventos_turmas v where v.evento_id = e.id and v.turma_id = t.id);
  if not found then v_sem_turma := v_sem_turma || '2026 nº 18 (CAHO 2026)'; end if;
  insert into public.apoinst_eventos_turmas (evento_id, turma_id, origem_migracao_v1)
  select e.id, t.id, '20261208185035_apoinst_proens_2026_2027.sql' from public.apoinst_eventos e
    join lateral (select t.id from public.turmas t where t.codigo in ('C-Espc-HN 2026', 'C-Espc-HN T1 2026') and t.ano_letivo = 2026 order by t.codigo limit 1) t on true
   where e.ano = 2026 and e.tipo = 'evento' and e.numero = 19
     and not exists (select 1 from public.apoinst_eventos_turmas v where v.evento_id = e.id and v.turma_id = t.id);
  if not found then v_sem_turma := v_sem_turma || '2026 nº 19 (C-Espc-HN 2026)'; end if;
  insert into public.apoinst_eventos_turmas (evento_id, turma_id, origem_migracao_v1)
  select e.id, t.id, '20261208185035_apoinst_proens_2026_2027.sql' from public.apoinst_eventos e
    join lateral (select t.id from public.turmas t where t.codigo in ('C-Espc-FR 2026', 'C-Espc-FR T1 2026') and t.ano_letivo = 2026 order by t.codigo limit 1) t on true
   where e.ano = 2026 and e.tipo = 'evento' and e.numero = 20
     and not exists (select 1 from public.apoinst_eventos_turmas v where v.evento_id = e.id and v.turma_id = t.id);
  if not found then v_sem_turma := v_sem_turma || '2026 nº 20 (C-Espc-FR 2026)'; end if;
  insert into public.apoinst_eventos_turmas (evento_id, turma_id, origem_migracao_v1)
  select e.id, t.id, '20261208185035_apoinst_proens_2026_2027.sql' from public.apoinst_eventos e
    join lateral (select t.id from public.turmas t where t.codigo in ('C-Espc-FR 2026', 'C-Espc-FR T1 2026') and t.ano_letivo = 2026 order by t.codigo limit 1) t on true
   where e.ano = 2026 and e.tipo = 'evento' and e.numero = 21
     and not exists (select 1 from public.apoinst_eventos_turmas v where v.evento_id = e.id and v.turma_id = t.id);
  if not found then v_sem_turma := v_sem_turma || '2026 nº 21 (C-Espc-FR 2026)'; end if;
  insert into public.apoinst_eventos_turmas (evento_id, turma_id, origem_migracao_v1)
  select e.id, t.id, '20261208185035_apoinst_proens_2026_2027.sql' from public.apoinst_eventos e
    join lateral (select t.id from public.turmas t where t.codigo in ('C-ApA-OcOp-PR-SP T2 2026') and t.ano_letivo = 2026 order by t.codigo limit 1) t on true
   where e.ano = 2026 and e.tipo = 'evento' and e.numero = 22
     and not exists (select 1 from public.apoinst_eventos_turmas v where v.evento_id = e.id and v.turma_id = t.id);
  if not found then v_sem_turma := v_sem_turma || '2026 nº 22 (C-ApA-OcOp-PR-SP T2 2026)'; end if;
  insert into public.apoinst_eventos_turmas (evento_id, turma_id, origem_migracao_v1)
  select e.id, t.id, '20261208185035_apoinst_proens_2026_2027.sql' from public.apoinst_eventos e
    join lateral (select t.id from public.turmas t where t.codigo in ('CAHO 2026', 'CAHO T1 2026') and t.ano_letivo = 2026 order by t.codigo limit 1) t on true
   where e.ano = 2026 and e.tipo = 'evento' and e.numero = 23
     and not exists (select 1 from public.apoinst_eventos_turmas v where v.evento_id = e.id and v.turma_id = t.id);
  if not found then v_sem_turma := v_sem_turma || '2026 nº 23 (CAHO 2026)'; end if;
  insert into public.apoinst_eventos_turmas (evento_id, turma_id, origem_migracao_v1)
  select e.id, t.id, '20261208185035_apoinst_proens_2026_2027.sql' from public.apoinst_eventos e
    join lateral (select t.id from public.turmas t where t.codigo in ('C-Ap-FR 2026', 'C-Ap-FR T1 2026') and t.ano_letivo = 2026 order by t.codigo limit 1) t on true
   where e.ano = 2026 and e.tipo = 'evento' and e.numero = 24
     and not exists (select 1 from public.apoinst_eventos_turmas v where v.evento_id = e.id and v.turma_id = t.id);
  if not found then v_sem_turma := v_sem_turma || '2026 nº 24 (C-Ap-FR 2026)'; end if;
  insert into public.apoinst_eventos_turmas (evento_id, turma_id, origem_migracao_v1)
  select e.id, t.id, '20261208185035_apoinst_proens_2026_2027.sql' from public.apoinst_eventos e
    join lateral (select t.id from public.turmas t where t.codigo in ('CAHO 2026', 'CAHO T1 2026') and t.ano_letivo = 2026 order by t.codigo limit 1) t on true
   where e.ano = 2026 and e.tipo = 'evento' and e.numero = 25
     and not exists (select 1 from public.apoinst_eventos_turmas v where v.evento_id = e.id and v.turma_id = t.id);
  if not found then v_sem_turma := v_sem_turma || '2026 nº 25 (CAHO 2026)'; end if;
  insert into public.apoinst_eventos_turmas (evento_id, turma_id, origem_migracao_v1)
  select e.id, t.id, '20261208185035_apoinst_proens_2026_2027.sql' from public.apoinst_eventos e
    join lateral (select t.id from public.turmas t where t.codigo in ('CAHO 2026', 'CAHO T1 2026') and t.ano_letivo = 2026 order by t.codigo limit 1) t on true
   where e.ano = 2026 and e.tipo = 'evento' and e.numero = 26
     and not exists (select 1 from public.apoinst_eventos_turmas v where v.evento_id = e.id and v.turma_id = t.id);
  if not found then v_sem_turma := v_sem_turma || '2026 nº 26 (CAHO 2026)'; end if;
  insert into public.apoinst_eventos_turmas (evento_id, turma_id, origem_migracao_v1)
  select e.id, t.id, '20261208185035_apoinst_proens_2026_2027.sql' from public.apoinst_eventos e
    join lateral (select t.id from public.turmas t where t.codigo in ('CAHO 2026', 'CAHO T1 2026') and t.ano_letivo = 2026 order by t.codigo limit 1) t on true
   where e.ano = 2026 and e.tipo = 'evento' and e.numero = 27
     and not exists (select 1 from public.apoinst_eventos_turmas v where v.evento_id = e.id and v.turma_id = t.id);
  if not found then v_sem_turma := v_sem_turma || '2026 nº 27 (CAHO 2026)'; end if;
  insert into public.apoinst_eventos_turmas (evento_id, turma_id, origem_migracao_v1)
  select e.id, t.id, '20261208185035_apoinst_proens_2026_2027.sql' from public.apoinst_eventos e
    join lateral (select t.id from public.turmas t where t.codigo in ('C-Ap-HN 2026', 'C-Ap-HN T1 2026') and t.ano_letivo = 2026 order by t.codigo limit 1) t on true
   where e.ano = 2026 and e.tipo = 'evento' and e.numero = 28
     and not exists (select 1 from public.apoinst_eventos_turmas v where v.evento_id = e.id and v.turma_id = t.id);
  if not found then v_sem_turma := v_sem_turma || '2026 nº 28 (C-Ap-HN 2026)'; end if;
  insert into public.apoinst_eventos_turmas (evento_id, turma_id, origem_migracao_v1)
  select e.id, t.id, '20261208185035_apoinst_proens_2026_2027.sql' from public.apoinst_eventos e
    join lateral (select t.id from public.turmas t where t.codigo in ('C-Ap-FR 2026', 'C-Ap-FR T1 2026') and t.ano_letivo = 2026 order by t.codigo limit 1) t on true
   where e.ano = 2026 and e.tipo = 'evento' and e.numero = 29
     and not exists (select 1 from public.apoinst_eventos_turmas v where v.evento_id = e.id and v.turma_id = t.id);
  if not found then v_sem_turma := v_sem_turma || '2026 nº 29 (C-Ap-FR 2026)'; end if;
  insert into public.apoinst_eventos_turmas (evento_id, turma_id, origem_migracao_v1)
  select e.id, t.id, '20261208185035_apoinst_proens_2026_2027.sql' from public.apoinst_eventos e
    join lateral (select t.id from public.turmas t where t.codigo in ('CAHO 2026', 'CAHO T1 2026') and t.ano_letivo = 2026 order by t.codigo limit 1) t on true
   where e.ano = 2026 and e.tipo = 'apoio_diverso' and e.numero = 1
     and not exists (select 1 from public.apoinst_eventos_turmas v where v.evento_id = e.id and v.turma_id = t.id);
  if not found then v_sem_turma := v_sem_turma || '2026 nº 01 (CAHO 2026)'; end if;
  insert into public.apoinst_eventos_turmas (evento_id, turma_id, origem_migracao_v1)
  select e.id, t.id, '20261208185035_apoinst_proens_2026_2027.sql' from public.apoinst_eventos e
    join lateral (select t.id from public.turmas t where t.codigo in ('C-Ap-HN 2026', 'C-Ap-HN T1 2026') and t.ano_letivo = 2026 order by t.codigo limit 1) t on true
   where e.ano = 2026 and e.tipo = 'apoio_diverso' and e.numero = 1
     and not exists (select 1 from public.apoinst_eventos_turmas v where v.evento_id = e.id and v.turma_id = t.id);
  if not found then v_sem_turma := v_sem_turma || '2026 nº 01 (C-Ap-HN 2026)'; end if;
  insert into public.apoinst_eventos_turmas (evento_id, turma_id, origem_migracao_v1)
  select e.id, t.id, '20261208185035_apoinst_proens_2026_2027.sql' from public.apoinst_eventos e
    join lateral (select t.id from public.turmas t where t.codigo in ('C-Ap-FR 2026', 'C-Ap-FR T1 2026') and t.ano_letivo = 2026 order by t.codigo limit 1) t on true
   where e.ano = 2026 and e.tipo = 'apoio_diverso' and e.numero = 1
     and not exists (select 1 from public.apoinst_eventos_turmas v where v.evento_id = e.id and v.turma_id = t.id);
  if not found then v_sem_turma := v_sem_turma || '2026 nº 01 (C-Ap-FR 2026)'; end if;
  insert into public.apoinst_eventos_turmas (evento_id, turma_id, origem_migracao_v1)
  select e.id, t.id, '20261208185035_apoinst_proens_2026_2027.sql' from public.apoinst_eventos e
    join lateral (select t.id from public.turmas t where t.codigo in ('C-Espc-HN 2026', 'C-Espc-HN T1 2026') and t.ano_letivo = 2026 order by t.codigo limit 1) t on true
   where e.ano = 2026 and e.tipo = 'apoio_diverso' and e.numero = 1
     and not exists (select 1 from public.apoinst_eventos_turmas v where v.evento_id = e.id and v.turma_id = t.id);
  if not found then v_sem_turma := v_sem_turma || '2026 nº 01 (C-Espc-HN 2026)'; end if;
  insert into public.apoinst_eventos_turmas (evento_id, turma_id, origem_migracao_v1)
  select e.id, t.id, '20261208185035_apoinst_proens_2026_2027.sql' from public.apoinst_eventos e
    join lateral (select t.id from public.turmas t where t.codigo in ('C-Espc-FR 2026', 'C-Espc-FR T1 2026') and t.ano_letivo = 2026 order by t.codigo limit 1) t on true
   where e.ano = 2026 and e.tipo = 'apoio_diverso' and e.numero = 1
     and not exists (select 1 from public.apoinst_eventos_turmas v where v.evento_id = e.id and v.turma_id = t.id);
  if not found then v_sem_turma := v_sem_turma || '2026 nº 01 (C-Espc-FR 2026)'; end if;
  insert into public.apoinst_eventos_turmas (evento_id, turma_id, origem_migracao_v1)
  select e.id, t.id, '20261208185035_apoinst_proens_2026_2027.sql' from public.apoinst_eventos e
    join lateral (select t.id from public.turmas t where t.codigo in ('CAHO 2026', 'CAHO T1 2026') and t.ano_letivo = 2026 order by t.codigo limit 1) t on true
   where e.ano = 2026 and e.tipo = 'apoio_diverso' and e.numero = 5
     and not exists (select 1 from public.apoinst_eventos_turmas v where v.evento_id = e.id and v.turma_id = t.id);
  if not found then v_sem_turma := v_sem_turma || '2026 nº 05 (CAHO 2026)'; end if;
  insert into public.apoinst_eventos_turmas (evento_id, turma_id, origem_migracao_v1)
  select e.id, t.id, '20261208185035_apoinst_proens_2026_2027.sql' from public.apoinst_eventos e
    join lateral (select t.id from public.turmas t where t.codigo in ('CAHO 2026', 'CAHO T1 2026') and t.ano_letivo = 2026 order by t.codigo limit 1) t on true
   where e.ano = 2026 and e.tipo = 'apoio_diverso' and e.numero = 6
     and not exists (select 1 from public.apoinst_eventos_turmas v where v.evento_id = e.id and v.turma_id = t.id);
  if not found then v_sem_turma := v_sem_turma || '2026 nº 06 (CAHO 2026)'; end if;
  insert into public.apoinst_eventos_turmas (evento_id, turma_id, origem_migracao_v1)
  select e.id, t.id, '20261208185035_apoinst_proens_2026_2027.sql' from public.apoinst_eventos e
    join lateral (select t.id from public.turmas t where t.codigo in ('C-Ap-HN 2026', 'C-Ap-HN T1 2026') and t.ano_letivo = 2026 order by t.codigo limit 1) t on true
   where e.ano = 2026 and e.tipo = 'apoio_diverso' and e.numero = 6
     and not exists (select 1 from public.apoinst_eventos_turmas v where v.evento_id = e.id and v.turma_id = t.id);
  if not found then v_sem_turma := v_sem_turma || '2026 nº 06 (C-Ap-HN 2026)'; end if;
  insert into public.apoinst_eventos_turmas (evento_id, turma_id, origem_migracao_v1)
  select e.id, t.id, '20261208185035_apoinst_proens_2026_2027.sql' from public.apoinst_eventos e
    join lateral (select t.id from public.turmas t where t.codigo in ('C-Ap-FR 2026', 'C-Ap-FR T1 2026') and t.ano_letivo = 2026 order by t.codigo limit 1) t on true
   where e.ano = 2026 and e.tipo = 'apoio_diverso' and e.numero = 6
     and not exists (select 1 from public.apoinst_eventos_turmas v where v.evento_id = e.id and v.turma_id = t.id);
  if not found then v_sem_turma := v_sem_turma || '2026 nº 06 (C-Ap-FR 2026)'; end if;
  insert into public.apoinst_eventos_turmas (evento_id, turma_id, origem_migracao_v1)
  select e.id, t.id, '20261208185035_apoinst_proens_2026_2027.sql' from public.apoinst_eventos e
    join lateral (select t.id from public.turmas t where t.codigo in ('EST-QF-APOC 2027', 'EST-QF-APOC T1 2027') and t.ano_letivo = 2027 order by t.codigo limit 1) t on true
   where e.ano = 2027 and e.tipo = 'evento' and e.numero = 1
     and not exists (select 1 from public.apoinst_eventos_turmas v where v.evento_id = e.id and v.turma_id = t.id);
  if not found then v_sem_turma := v_sem_turma || '2027 nº 01 (EST-QF-APOC 2027)'; end if;
  insert into public.apoinst_eventos_turmas (evento_id, turma_id, origem_migracao_v1)
  select e.id, t.id, '20261208185035_apoinst_proens_2026_2027.sql' from public.apoinst_eventos e
    join lateral (select t.id from public.turmas t where t.codigo in ('C-Exp-BATI T1 2027', 'C-Exp-BATI 2027') and t.ano_letivo = 2027 order by t.codigo limit 1) t on true
   where e.ano = 2027 and e.tipo = 'evento' and e.numero = 2
     and not exists (select 1 from public.apoinst_eventos_turmas v where v.evento_id = e.id and v.turma_id = t.id);
  if not found then v_sem_turma := v_sem_turma || '2027 nº 02 (C-Exp-BATI T1 2027)'; end if;
  insert into public.apoinst_eventos_turmas (evento_id, turma_id, origem_migracao_v1)
  select e.id, t.id, '20261208185035_apoinst_proens_2026_2027.sql' from public.apoinst_eventos e
    join lateral (select t.id from public.turmas t where t.codigo in ('C-Exp-Ag-Mag 2027', 'C-Exp-Ag-Mag T1 2027') and t.ano_letivo = 2027 order by t.codigo limit 1) t on true
   where e.ano = 2027 and e.tipo = 'evento' and e.numero = 3
     and not exists (select 1 from public.apoinst_eventos_turmas v where v.evento_id = e.id and v.turma_id = t.id);
  if not found then v_sem_turma := v_sem_turma || '2027 nº 03 (C-Exp-Ag-Mag 2027)'; end if;
  insert into public.apoinst_eventos_turmas (evento_id, turma_id, origem_migracao_v1)
  select e.id, t.id, '20261208185035_apoinst_proens_2026_2027.sql' from public.apoinst_eventos e
    join lateral (select t.id from public.turmas t where t.codigo in ('C-Espc-FR 2027', 'C-Espc-FR T1 2027') and t.ano_letivo = 2027 order by t.codigo limit 1) t on true
   where e.ano = 2027 and e.tipo = 'evento' and e.numero = 4
     and not exists (select 1 from public.apoinst_eventos_turmas v where v.evento_id = e.id and v.turma_id = t.id);
  if not found then v_sem_turma := v_sem_turma || '2027 nº 04 (C-Espc-FR 2027)'; end if;
  insert into public.apoinst_eventos_turmas (evento_id, turma_id, origem_migracao_v1)
  select e.id, t.id, '20261208185035_apoinst_proens_2026_2027.sql' from public.apoinst_eventos e
    join lateral (select t.id from public.turmas t where t.codigo in ('C-Espc-FR 2027', 'C-Espc-FR T1 2027') and t.ano_letivo = 2027 order by t.codigo limit 1) t on true
   where e.ano = 2027 and e.tipo = 'evento' and e.numero = 5
     and not exists (select 1 from public.apoinst_eventos_turmas v where v.evento_id = e.id and v.turma_id = t.id);
  if not found then v_sem_turma := v_sem_turma || '2027 nº 05 (C-Espc-FR 2027)'; end if;
  insert into public.apoinst_eventos_turmas (evento_id, turma_id, origem_migracao_v1)
  select e.id, t.id, '20261208185035_apoinst_proens_2026_2027.sql' from public.apoinst_eventos e
    join lateral (select t.id from public.turmas t where t.codigo in ('C-ApA-OcOp-PR-SP T1 2027', 'C-ApA-OcOp-PR-SP 2027') and t.ano_letivo = 2027 order by t.codigo limit 1) t on true
   where e.ano = 2027 and e.tipo = 'evento' and e.numero = 6
     and not exists (select 1 from public.apoinst_eventos_turmas v where v.evento_id = e.id and v.turma_id = t.id);
  if not found then v_sem_turma := v_sem_turma || '2027 nº 06 (C-ApA-OcOp-PR-SP T1 2027)'; end if;
  insert into public.apoinst_eventos_turmas (evento_id, turma_id, origem_migracao_v1)
  select e.id, t.id, '20261208185035_apoinst_proens_2026_2027.sql' from public.apoinst_eventos e
    join lateral (select t.id from public.turmas t where t.codigo in ('C-Espc-HN 2027', 'C-Espc-HN T1 2027') and t.ano_letivo = 2027 order by t.codigo limit 1) t on true
   where e.ano = 2027 and e.tipo = 'evento' and e.numero = 7
     and not exists (select 1 from public.apoinst_eventos_turmas v where v.evento_id = e.id and v.turma_id = t.id);
  if not found then v_sem_turma := v_sem_turma || '2027 nº 07 (C-Espc-HN 2027)'; end if;
  insert into public.apoinst_eventos_turmas (evento_id, turma_id, origem_migracao_v1)
  select e.id, t.id, '20261208185035_apoinst_proens_2026_2027.sql' from public.apoinst_eventos e
    join lateral (select t.id from public.turmas t where t.codigo in ('C-Espc-FR 2027', 'C-Espc-FR T1 2027') and t.ano_letivo = 2027 order by t.codigo limit 1) t on true
   where e.ano = 2027 and e.tipo = 'evento' and e.numero = 8
     and not exists (select 1 from public.apoinst_eventos_turmas v where v.evento_id = e.id and v.turma_id = t.id);
  if not found then v_sem_turma := v_sem_turma || '2027 nº 08 (C-Espc-FR 2027)'; end if;
  insert into public.apoinst_eventos_turmas (evento_id, turma_id, origem_migracao_v1)
  select e.id, t.id, '20261208185035_apoinst_proens_2026_2027.sql' from public.apoinst_eventos e
    join lateral (select t.id from public.turmas t where t.codigo in ('EST-QF-APHID 2027', 'EST-QF-APHID T1 2027') and t.ano_letivo = 2027 order by t.codigo limit 1) t on true
   where e.ano = 2027 and e.tipo = 'evento' and e.numero = 9
     and not exists (select 1 from public.apoinst_eventos_turmas v where v.evento_id = e.id and v.turma_id = t.id);
  if not found then v_sem_turma := v_sem_turma || '2027 nº 09 (EST-QF-APHID 2027)'; end if;
  insert into public.apoinst_eventos_turmas (evento_id, turma_id, origem_migracao_v1)
  select e.id, t.id, '20261208185035_apoinst_proens_2026_2027.sql' from public.apoinst_eventos e
    join lateral (select t.id from public.turmas t where t.codigo in ('C-Espc-HN 2027', 'C-Espc-HN T1 2027') and t.ano_letivo = 2027 order by t.codigo limit 1) t on true
   where e.ano = 2027 and e.tipo = 'evento' and e.numero = 10
     and not exists (select 1 from public.apoinst_eventos_turmas v where v.evento_id = e.id and v.turma_id = t.id);
  if not found then v_sem_turma := v_sem_turma || '2027 nº 10 (C-Espc-HN 2027)'; end if;
  insert into public.apoinst_eventos_turmas (evento_id, turma_id, origem_migracao_v1)
  select e.id, t.id, '20261208185035_apoinst_proens_2026_2027.sql' from public.apoinst_eventos e
    join lateral (select t.id from public.turmas t where t.codigo in ('C-Espc-FR 2027', 'C-Espc-FR T1 2027') and t.ano_letivo = 2027 order by t.codigo limit 1) t on true
   where e.ano = 2027 and e.tipo = 'evento' and e.numero = 11
     and not exists (select 1 from public.apoinst_eventos_turmas v where v.evento_id = e.id and v.turma_id = t.id);
  if not found then v_sem_turma := v_sem_turma || '2027 nº 11 (C-Espc-FR 2027)'; end if;
  insert into public.apoinst_eventos_turmas (evento_id, turma_id, origem_migracao_v1)
  select e.id, t.id, '20261208185035_apoinst_proens_2026_2027.sql' from public.apoinst_eventos e
    join lateral (select t.id from public.turmas t where t.codigo in ('C-Ap-FR 2027', 'C-Ap-FR T1 2027') and t.ano_letivo = 2027 order by t.codigo limit 1) t on true
   where e.ano = 2027 and e.tipo = 'evento' and e.numero = 12
     and not exists (select 1 from public.apoinst_eventos_turmas v where v.evento_id = e.id and v.turma_id = t.id);
  if not found then v_sem_turma := v_sem_turma || '2027 nº 12 (C-Ap-FR 2027)'; end if;
  insert into public.apoinst_eventos_turmas (evento_id, turma_id, origem_migracao_v1)
  select e.id, t.id, '20261208185035_apoinst_proens_2026_2027.sql' from public.apoinst_eventos e
    join lateral (select t.id from public.turmas t where t.codigo in ('CAHO 2027', 'CAHO T1 2027') and t.ano_letivo = 2027 order by t.codigo limit 1) t on true
   where e.ano = 2027 and e.tipo = 'evento' and e.numero = 13
     and not exists (select 1 from public.apoinst_eventos_turmas v where v.evento_id = e.id and v.turma_id = t.id);
  if not found then v_sem_turma := v_sem_turma || '2027 nº 13 (CAHO 2027)'; end if;
  insert into public.apoinst_eventos_turmas (evento_id, turma_id, origem_migracao_v1)
  select e.id, t.id, '20261208185035_apoinst_proens_2026_2027.sql' from public.apoinst_eventos e
    join lateral (select t.id from public.turmas t where t.codigo in ('C-Ap-FR 2027', 'C-Ap-FR T1 2027') and t.ano_letivo = 2027 order by t.codigo limit 1) t on true
   where e.ano = 2027 and e.tipo = 'evento' and e.numero = 14
     and not exists (select 1 from public.apoinst_eventos_turmas v where v.evento_id = e.id and v.turma_id = t.id);
  if not found then v_sem_turma := v_sem_turma || '2027 nº 14 (C-Ap-FR 2027)'; end if;
  insert into public.apoinst_eventos_turmas (evento_id, turma_id, origem_migracao_v1)
  select e.id, t.id, '20261208185035_apoinst_proens_2026_2027.sql' from public.apoinst_eventos e
    join lateral (select t.id from public.turmas t where t.codigo in ('C-Espc-HN 2027', 'C-Espc-HN T1 2027') and t.ano_letivo = 2027 order by t.codigo limit 1) t on true
   where e.ano = 2027 and e.tipo = 'evento' and e.numero = 15
     and not exists (select 1 from public.apoinst_eventos_turmas v where v.evento_id = e.id and v.turma_id = t.id);
  if not found then v_sem_turma := v_sem_turma || '2027 nº 15 (C-Espc-HN 2027)'; end if;
  insert into public.apoinst_eventos_turmas (evento_id, turma_id, origem_migracao_v1)
  select e.id, t.id, '20261208185035_apoinst_proens_2026_2027.sql' from public.apoinst_eventos e
    join lateral (select t.id from public.turmas t where t.codigo in ('CAHO 2027', 'CAHO T1 2027') and t.ano_letivo = 2027 order by t.codigo limit 1) t on true
   where e.ano = 2027 and e.tipo = 'evento' and e.numero = 16
     and not exists (select 1 from public.apoinst_eventos_turmas v where v.evento_id = e.id and v.turma_id = t.id);
  if not found then v_sem_turma := v_sem_turma || '2027 nº 16 (CAHO 2027)'; end if;
  insert into public.apoinst_eventos_turmas (evento_id, turma_id, origem_migracao_v1)
  select e.id, t.id, '20261208185035_apoinst_proens_2026_2027.sql' from public.apoinst_eventos e
    join lateral (select t.id from public.turmas t where t.codigo in ('C-Espc-FR 2027', 'C-Espc-FR T1 2027') and t.ano_letivo = 2027 order by t.codigo limit 1) t on true
   where e.ano = 2027 and e.tipo = 'evento' and e.numero = 17
     and not exists (select 1 from public.apoinst_eventos_turmas v where v.evento_id = e.id and v.turma_id = t.id);
  if not found then v_sem_turma := v_sem_turma || '2027 nº 17 (C-Espc-FR 2027)'; end if;
  insert into public.apoinst_eventos_turmas (evento_id, turma_id, origem_migracao_v1)
  select e.id, t.id, '20261208185035_apoinst_proens_2026_2027.sql' from public.apoinst_eventos e
    join lateral (select t.id from public.turmas t where t.codigo in ('C-Espc-HN 2027', 'C-Espc-HN T1 2027') and t.ano_letivo = 2027 order by t.codigo limit 1) t on true
   where e.ano = 2027 and e.tipo = 'evento' and e.numero = 18
     and not exists (select 1 from public.apoinst_eventos_turmas v where v.evento_id = e.id and v.turma_id = t.id);
  if not found then v_sem_turma := v_sem_turma || '2027 nº 18 (C-Espc-HN 2027)'; end if;
  insert into public.apoinst_eventos_turmas (evento_id, turma_id, origem_migracao_v1)
  select e.id, t.id, '20261208185035_apoinst_proens_2026_2027.sql' from public.apoinst_eventos e
    join lateral (select t.id from public.turmas t where t.codigo in ('C-Espc-FR 2027', 'C-Espc-FR T1 2027') and t.ano_letivo = 2027 order by t.codigo limit 1) t on true
   where e.ano = 2027 and e.tipo = 'evento' and e.numero = 19
     and not exists (select 1 from public.apoinst_eventos_turmas v where v.evento_id = e.id and v.turma_id = t.id);
  if not found then v_sem_turma := v_sem_turma || '2027 nº 19 (C-Espc-FR 2027)'; end if;
  insert into public.apoinst_eventos_turmas (evento_id, turma_id, origem_migracao_v1)
  select e.id, t.id, '20261208185035_apoinst_proens_2026_2027.sql' from public.apoinst_eventos e
    join lateral (select t.id from public.turmas t where t.codigo in ('C-Espc-HN 2027', 'C-Espc-HN T1 2027') and t.ano_letivo = 2027 order by t.codigo limit 1) t on true
   where e.ano = 2027 and e.tipo = 'evento' and e.numero = 20
     and not exists (select 1 from public.apoinst_eventos_turmas v where v.evento_id = e.id and v.turma_id = t.id);
  if not found then v_sem_turma := v_sem_turma || '2027 nº 20 (C-Espc-HN 2027)'; end if;
  insert into public.apoinst_eventos_turmas (evento_id, turma_id, origem_migracao_v1)
  select e.id, t.id, '20261208185035_apoinst_proens_2026_2027.sql' from public.apoinst_eventos e
    join lateral (select t.id from public.turmas t where t.codigo in ('C-Espc-FR 2027', 'C-Espc-FR T1 2027') and t.ano_letivo = 2027 order by t.codigo limit 1) t on true
   where e.ano = 2027 and e.tipo = 'evento' and e.numero = 21
     and not exists (select 1 from public.apoinst_eventos_turmas v where v.evento_id = e.id and v.turma_id = t.id);
  if not found then v_sem_turma := v_sem_turma || '2027 nº 21 (C-Espc-FR 2027)'; end if;
  insert into public.apoinst_eventos_turmas (evento_id, turma_id, origem_migracao_v1)
  select e.id, t.id, '20261208185035_apoinst_proens_2026_2027.sql' from public.apoinst_eventos e
    join lateral (select t.id from public.turmas t where t.codigo in ('C-Espc-HN 2027', 'C-Espc-HN T1 2027') and t.ano_letivo = 2027 order by t.codigo limit 1) t on true
   where e.ano = 2027 and e.tipo = 'evento' and e.numero = 22
     and not exists (select 1 from public.apoinst_eventos_turmas v where v.evento_id = e.id and v.turma_id = t.id);
  if not found then v_sem_turma := v_sem_turma || '2027 nº 22 (C-Espc-HN 2027)'; end if;
  insert into public.apoinst_eventos_turmas (evento_id, turma_id, origem_migracao_v1)
  select e.id, t.id, '20261208185035_apoinst_proens_2026_2027.sql' from public.apoinst_eventos e
    join lateral (select t.id from public.turmas t where t.codigo in ('CAHO 2027', 'CAHO T1 2027') and t.ano_letivo = 2027 order by t.codigo limit 1) t on true
   where e.ano = 2027 and e.tipo = 'evento' and e.numero = 23
     and not exists (select 1 from public.apoinst_eventos_turmas v where v.evento_id = e.id and v.turma_id = t.id);
  if not found then v_sem_turma := v_sem_turma || '2027 nº 23 (CAHO 2027)'; end if;
  insert into public.apoinst_eventos_turmas (evento_id, turma_id, origem_migracao_v1)
  select e.id, t.id, '20261208185035_apoinst_proens_2026_2027.sql' from public.apoinst_eventos e
    join lateral (select t.id from public.turmas t where t.codigo in ('CAHO 2027', 'CAHO T1 2027') and t.ano_letivo = 2027 order by t.codigo limit 1) t on true
   where e.ano = 2027 and e.tipo = 'evento' and e.numero = 24
     and not exists (select 1 from public.apoinst_eventos_turmas v where v.evento_id = e.id and v.turma_id = t.id);
  if not found then v_sem_turma := v_sem_turma || '2027 nº 24 (CAHO 2027)'; end if;
  insert into public.apoinst_eventos_turmas (evento_id, turma_id, origem_migracao_v1)
  select e.id, t.id, '20261208185035_apoinst_proens_2026_2027.sql' from public.apoinst_eventos e
    join lateral (select t.id from public.turmas t where t.codigo in ('C-Ap-FR 2027', 'C-Ap-FR T1 2027') and t.ano_letivo = 2027 order by t.codigo limit 1) t on true
   where e.ano = 2027 and e.tipo = 'evento' and e.numero = 25
     and not exists (select 1 from public.apoinst_eventos_turmas v where v.evento_id = e.id and v.turma_id = t.id);
  if not found then v_sem_turma := v_sem_turma || '2027 nº 25 (C-Ap-FR 2027)'; end if;
  insert into public.apoinst_eventos_turmas (evento_id, turma_id, origem_migracao_v1)
  select e.id, t.id, '20261208185035_apoinst_proens_2026_2027.sql' from public.apoinst_eventos e
    join lateral (select t.id from public.turmas t where t.codigo in ('CAHO 2027', 'CAHO T1 2027') and t.ano_letivo = 2027 order by t.codigo limit 1) t on true
   where e.ano = 2027 and e.tipo = 'evento' and e.numero = 26
     and not exists (select 1 from public.apoinst_eventos_turmas v where v.evento_id = e.id and v.turma_id = t.id);
  if not found then v_sem_turma := v_sem_turma || '2027 nº 26 (CAHO 2027)'; end if;
  insert into public.apoinst_eventos_turmas (evento_id, turma_id, origem_migracao_v1)
  select e.id, t.id, '20261208185035_apoinst_proens_2026_2027.sql' from public.apoinst_eventos e
    join lateral (select t.id from public.turmas t where t.codigo in ('CAHO 2027', 'CAHO T1 2027') and t.ano_letivo = 2027 order by t.codigo limit 1) t on true
   where e.ano = 2027 and e.tipo = 'evento' and e.numero = 27
     and not exists (select 1 from public.apoinst_eventos_turmas v where v.evento_id = e.id and v.turma_id = t.id);
  if not found then v_sem_turma := v_sem_turma || '2027 nº 27 (CAHO 2027)'; end if;
  insert into public.apoinst_eventos_turmas (evento_id, turma_id, origem_migracao_v1)
  select e.id, t.id, '20261208185035_apoinst_proens_2026_2027.sql' from public.apoinst_eventos e
    join lateral (select t.id from public.turmas t where t.codigo in ('C-ApA-OcOp-PR-SP T2 2027') and t.ano_letivo = 2027 order by t.codigo limit 1) t on true
   where e.ano = 2027 and e.tipo = 'evento' and e.numero = 28
     and not exists (select 1 from public.apoinst_eventos_turmas v where v.evento_id = e.id and v.turma_id = t.id);
  if not found then v_sem_turma := v_sem_turma || '2027 nº 28 (C-ApA-OcOp-PR-SP T2 2027)'; end if;
  insert into public.apoinst_eventos_turmas (evento_id, turma_id, origem_migracao_v1)
  select e.id, t.id, '20261208185035_apoinst_proens_2026_2027.sql' from public.apoinst_eventos e
    join lateral (select t.id from public.turmas t where t.codigo in ('CAHO 2027', 'CAHO T1 2027') and t.ano_letivo = 2027 order by t.codigo limit 1) t on true
   where e.ano = 2027 and e.tipo = 'evento' and e.numero = 29
     and not exists (select 1 from public.apoinst_eventos_turmas v where v.evento_id = e.id and v.turma_id = t.id);
  if not found then v_sem_turma := v_sem_turma || '2027 nº 29 (CAHO 2027)'; end if;
  insert into public.apoinst_eventos_turmas (evento_id, turma_id, origem_migracao_v1)
  select e.id, t.id, '20261208185035_apoinst_proens_2026_2027.sql' from public.apoinst_eventos e
    join lateral (select t.id from public.turmas t where t.codigo in ('C-Ap-HN 2027', 'C-Ap-HN T1 2027') and t.ano_letivo = 2027 order by t.codigo limit 1) t on true
   where e.ano = 2027 and e.tipo = 'evento' and e.numero = 30
     and not exists (select 1 from public.apoinst_eventos_turmas v where v.evento_id = e.id and v.turma_id = t.id);
  if not found then v_sem_turma := v_sem_turma || '2027 nº 30 (C-Ap-HN 2027)'; end if;

  if cardinality(v_sem_turma) > 0 then
    raise notice 'catálogo das APOINST: % evento(s) sem turma no sistema (só listados): %', cardinality(v_sem_turma), array_to_string(v_sem_turma, '; ');
  end if;
  raise notice 'catálogo das APOINST: % eventos e % vínculos desta carga', (select count(*) from public.apoinst_eventos where origem_migracao_v1 = '20261208185035_apoinst_proens_2026_2027.sql'), (select count(*) from public.apoinst_eventos_turmas where origem_migracao_v1 = '20261208185035_apoinst_proens_2026_2027.sql');
end;
$carga$;
