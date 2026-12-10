-- =====================================================================================================================
-- REVERSÃO da spec 035 (Épico 7): a migration `20261208044147_cronograma_previsto_e_salas.sql`, que SÓ ACRESCENTA.
-- ⚠️ Só numa base em que nenhuma linha use o cronograma — o bloco 0 confere e PARA. Com dado, a decisão é de Bernardo
--    (regra 4: nada é apagado; a reversão com dado seria perder o previsto importado e a trilha).
-- Rodar inteiro, numa transação:  begin; \i reversao.sql; (conferir a impressão digital) commit;
-- A matriz e o parâmetro NÃO são apagados (regra 4): a permissão vira `permitido = false` e o parâmetro `inativo`, como
-- o cabeçalho da migration declara. A impressão digital do esquema (`scripts/provas/impressao_digital_do_esquema.sql`)
-- volta à de antes porque ela mede estrutura, não dado.
-- =====================================================================================================================
do $$
begin
  if exists (select 1 from public.cronograma_linhas)
     or exists (select 1 from public.cronograma_celulas)
     or exists (select 1 from public.cronograma_importacoes)
     or exists (select 1 from public.cronograma_pendencias)
     or exists (select 1 from public.cronograma_apelidos_de_instrutor)
     or exists (select 1 from public.alocacoes_de_sala)
     or exists (select 1 from public.cronograma_alteracoes) then
    raise exception 'Reversão do Épico 7: há dado nas tabelas do cronograma. PARE e decida o que fazer com ele.';
  end if;
end;
$$;

-- 10. a RPC e 9. a view
drop function public.gravar_previsto_da_turma(uuid, jsonb, uuid);
drop view public.vw_cronograma_fatos_por_instrutor;

-- 7. a alocação de sala
drop table public.alocacoes_de_sala;
drop function app.guardar_alocacao_de_sala();

-- 6. as pendências e o de-para (as pendências referenciam a importação: saem antes dela)
drop table public.cronograma_pendencias;
drop table public.cronograma_apelidos_de_instrutor;

-- 4. e 3. as células antes das linhas; 5. a trilha por último (ela não tem FK — o gatilho de TRUNCATE não barra o DROP)
drop table public.cronograma_celulas;
drop table public.cronograma_linhas;
drop table public.cronograma_alteracoes;
drop function app.guardar_celula_do_cronograma();
drop function app.registrar_alteracao_do_cronograma();
drop function app.cronograma_alteracoes_imutavel();

-- 2. a importação (depois das tabelas que a referenciam)
drop table public.cronograma_importacoes;

-- 1. os geradores de código e as sequências
drop function app.proximo_codigo_cronograma_linha();
drop function app.proximo_codigo_cronograma_celula();
drop function app.proximo_codigo_cronograma_importacao();
drop function app.proximo_codigo_cronograma_pendencia();
drop function app.proximo_codigo_cronograma_apelido();
drop function app.proximo_codigo_alocacao_de_sala();
drop sequence app.cronograma_linhas_codigo_seq;
drop sequence app.cronograma_celulas_codigo_seq;
drop sequence app.cronograma_importacoes_codigo_seq;
drop sequence app.cronograma_pendencias_codigo_seq;
drop sequence app.cronograma_apelidos_codigo_seq;
drop sequence app.alocacoes_de_sala_codigo_seq;

-- 0. os tipos
drop type public.tipo_linha_cronograma;
drop type public.tipo_importacao_cronograma;
drop type public.situacao_pendencia_cronograma;

-- 11. a matriz e o parâmetro — SEM delete (regra 4)
update public.perfil_permissao set permitido = false where recurso = 'cronograma';
update public.config_parametros set status = 'inativo' where chave = 'cronograma.limite_semanal_instrutor';
