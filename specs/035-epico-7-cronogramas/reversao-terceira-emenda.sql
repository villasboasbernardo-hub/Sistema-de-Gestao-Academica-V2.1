-- =====================================================================================================================
-- REVERSÃO de `20261208185033_apoinst_eventos_exclusao_de_turma_e_curriculo.sql` e de
-- `20261208185035_apoinst_proens_2026_2027.sql` (spec 035, terceira emenda de 08/12/2026, D-E20 a D-E22).
-- ⚠️ Só numa base em que nenhum lançamento do DSA nem APOINST planejada aponte um evento (o bloco 0 confere e PARA).
--    A linha de `exclusoes_registradas` gravada por uma exclusão com registros FICA (apagar rastro é o que a regra 4
--    impede), e a turma que saiu não volta por aqui — a reversão é da ESTRUTURA.
-- Rodar inteiro, numa transação:  begin; \i reversao-terceira-emenda.sql; (conferir a impressão digital) commit;
-- Os corpos das funções são os anteriores, extraídos LITERALMENTE (por script) de `20261023161631`, `20261019114234`,
-- `20260829232840`, `20261021124838` (RC-6) e `20261014151553` (proteger_arbitrado) — a impressão digital só volta com o literal.
-- =====================================================================================================================
do $$
begin
  if exists (select 1 from public.atividades_nao_letivas where apoinst_evento_id is not null)
     or exists (select 1 from public.apoinst_planejadas where evento_id is not null) then
    raise exception 'Reversão da terceira emenda: há lançamento ou APOINST planejada apontando evento. PARE e decida.';
  end if;
end;
$$;

-- 1. a carga de dado e o catálogo
delete from public.apoinst_eventos_turmas;
delete from public.apoinst_eventos;
drop function public.vincular_apoinst_ao_evento(uuid, uuid);
drop view public.vw_apoinst_eventos_execucao;
alter table public.atividades_nao_letivas drop column apoinst_evento_id;
alter table public.apoinst_planejadas drop column evento_id;
drop table public.apoinst_eventos_turmas;
drop table public.apoinst_eventos;
drop function app.proximo_codigo_apoinst_evento();
drop sequence app.apoinst_eventos_codigo_seq;
delete from public.perfil_permissao where recurso in ('apoinst_eventos', 'exclusao_de_turma_com_registros');

-- 2. a exclusão com registros
drop function public.excluir_turma_com_registros(uuid, text);
drop function app.excluir_turma_com_registros(uuid, text);
drop function public.contagens_da_turma(uuid);
drop function app.contagens_da_turma(uuid);
drop function app.exclusao_de_turma_em_curso(uuid);

create or replace function app.dsa_eventos_imutaveis()
returns trigger language plpgsql set search_path = pg_catalog, public as $$
begin
  raise exception 'dsa_eventos_da_semana e so de acrescimo: % nao e permitido', tg_op
    using errcode = '42501', hint = 'rastro_imutavel',
          detail = 'Publicação e alteração nunca se apagam (RP-7).';
end;
$$;
create or replace function app.trilha_da_turma_imutavel()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
begin
  raise exception '% e so de acrescimo: % nao e permitido', tg_table_name, tg_op
    using errcode = '42501',
          hint = 'rastro_imutavel',
          detail = 'Corrigir a historia da turma e registrar evento novo, nunca reescrever o antigo '
                   '(Principio IV, regra 4 do CLAUDE.md).';
end;
$$;
create or replace function app.bloquear_reescrita()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
begin
  raise exception
    'A tabela %.% é somente-inclusão: linhas já gravadas não podem ser alteradas nem removidas (operação recusada: %).',
    tg_table_schema, tg_table_name, tg_op
    using
      errcode = 'P0001',
      hint    = 'Para corrigir um registro histórico, INSIRA um novo evento descrevendo a correção. Origem: BRIEF v2.1 §9 (integridade do histórico); v2.0 §6.7.';
end;
$$;
drop trigger trg_dsa_eventos_imutaveis on public.dsa_eventos_da_semana;
create trigger trg_dsa_eventos_imutaveis before delete or update on public.dsa_eventos_da_semana
  for each statement execute function app.dsa_eventos_imutaveis();
drop trigger trg_turma_arquivamentos_imutaveis on public.turma_arquivamentos;
create trigger trg_turma_arquivamentos_imutaveis before delete or update on public.turma_arquivamentos
  for each statement execute function app.trilha_da_turma_imutavel();
drop trigger trg_turma_trocas_imutaveis on public.turma_trocas_de_situacao;
create trigger trg_turma_trocas_imutaveis before delete or update on public.turma_trocas_de_situacao
  for each statement execute function app.trilha_da_turma_imutavel();
drop trigger trg_arquivo_avaliacoes_imutavel on public.arquivo_avaliacoes_v1;
create trigger trg_arquivo_avaliacoes_imutavel before delete or update on public.arquivo_avaliacoes_v1
  for each statement execute function app.bloquear_reescrita();

-- 3. a RC-6 e o arbitrado (os corpos anteriores)
update public.perfil_permissao set permitido = false where recurso = 'correcao_de_curriculo' and acao = 'editar' and perfil = 'operador';
alter table public.correcoes_de_curriculo alter column justificativa set not null;
comment on column public.correcoes_de_curriculo.justificativa is null;

create or replace function app.guardar_curriculo_em_uso()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  -- O que não é conteúdo: a auditoria, as colunas GERADAS (no BEFORE elas ainda não foram calculadas) e o arquivamento,
  -- que tem função e porteiro próprios (RC-10).
  v_fora           text[] := array['criado_por', 'criado_em', 'editado_por', 'editado_em', 'nome_normalizado',
                                   'semanas', 'ch_semanal', 'arquivado_em', 'arquivado_por'];
  v_procedencia    text[] := array['origem_item', 'origem_ta_aplicacao', 'origem_ta_vista', 'origem_ue',
                                   'ue_decidida_em'];
  v_novo           jsonb := to_jsonb(new) - v_fora;
  v_velho          jsonb;
  v_curriculo      uuid;
  v_curriculo_velho uuid;
  v_campos         text[];
  v_acao           text;
  v_justificativa  text;
begin
  if auth.uid() is null then
    return new;
  end if;
  if tg_op = 'UPDATE' then
    v_velho := to_jsonb(old) - v_fora;
  end if;
  -- A SITUAÇÃO DO CURRÍCULO tem regra própria (`app.guardar_situacao_da_versao`, PR 1: o currículo seguido por turma não
  -- se inativa, D-19) — aqui ela não é correção. Sem isto, a recusa certa (`versao_em_uso`) chegaria disfarçada de
  -- pedido de justificativa, e a justificativa só adiaria a mesma recusa.
  if tg_table_name = 'curriculos' then
    v_novo := v_novo - 'status';
    v_velho := v_velho - 'status';
  end if;

  -- O currículo da linha: o próprio; o da coluna; ou, na UE e na avaliação do currículo, o da disciplina.
  if tg_table_name = 'curriculos' then
    v_curriculo := new.id;
  elsif tg_table_name in ('unidades_ensino', 'avaliacoes_curriculo') then
    select d.curriculo_id into v_curriculo from public.disciplinas d where d.id = (v_novo ->> 'disciplina_id')::uuid;
    if tg_op = 'UPDATE' then
      select d.curriculo_id into v_curriculo_velho
        from public.disciplinas d where d.id = (v_velho ->> 'disciplina_id')::uuid;
    end if;
  else
    v_curriculo := (v_novo ->> 'curriculo_id')::uuid;
    v_curriculo_velho := (v_velho ->> 'curriculo_id')::uuid;
    -- ⚠️ A LINHA QUE CHEGA SEM CURRÍCULO: o gatilho `versao` o preenche (o único ativo do curso), mas os gatilhos rodam em
    --    ordem ALFABÉTICA e este vem antes ("curriculo_em_uso" < "versao"). Sem resolver aqui, a disciplina, o limite e a
    --    regra gravados sem `curriculo_id` passariam pela RC-6 sem justificativa (medido no pgTAP 145).
    if v_curriculo is null and tg_op = 'INSERT' then
      select (array_agg(c.id))[1] into v_curriculo
        from public.curriculos c
       where c.curso_id = (v_novo ->> 'curso_id')::uuid and c.status = 'ativo'
      having count(*) = 1;
    end if;
  end if;

  if not (coalesce(app.curriculo_em_uso_com_lancamento(v_curriculo), false)
          or coalesce(app.curriculo_em_uso_com_lancamento(v_curriculo_velho), false)) then
    return new;
  end if;

  if tg_op = 'UPDATE' then
    select array_agg(k order by k) into v_campos
      from jsonb_object_keys(v_novo) k where (v_velho -> k) is distinct from (v_novo -> k);
    if v_campos is null then
      return new;   -- nada do conteúdo mudou
    end if;
    -- D-24: COMPLETAR o que estava vazio é livre — todo campo de CONTEÚDO que mudou era nulo. A PROCEDÊNCIA que acompanha
    -- o valor (de onde ele veio: currículo, arbitrado, sugestão da planilha, decisão da CIAARA-11) não conta como
    -- conteúdo: definir o tempo "não definido" muda o tempo E a origem dele, e confirmar uma sugestão muda só a origem.
    if not exists (select 1 from unnest(v_campos) k
                    where not (k = any (v_procedencia))
                      and jsonb_typeof(v_velho -> k) is distinct from 'null') then
      return new;
    end if;
    v_acao := case
      when v_velho ->> 'status' = 'ativo' and v_novo ->> 'status' = 'inativo' then 'inativar'
      when v_velho ->> 'status' = 'inativo' and v_novo ->> 'status' = 'ativo' then 'reativar'
      else 'alterar' end;
  else
    v_acao := 'incluir';
    select array_agg(k order by k) into v_campos
      from jsonb_object_keys(v_novo) k where jsonb_typeof(v_novo -> k) <> 'null';
  end if;

  if coalesce(app.pode('correcao_de_curriculo', 'editar'), false) is not true then
    raise exception 'Este currículo é seguido por turma que já tem lançamento: só o Admin, o Encarregado e o Ajudante '
                    'da Administração Acadêmica o corrigem, com justificativa. Completar o que estava vazio é livre.'
      using errcode = '42501', hint = 'curriculo_em_uso';
  end if;
  v_justificativa := app.justificativa_de_correcao();
  if v_justificativa is null or length(v_justificativa) < 5 then
    raise exception 'Corrigir um currículo seguido por turma com lançamento exige justificativa (ao menos 5 letras).'
      using errcode = '23514', hint = 'justificativa_obrigatoria';
  end if;

  -- A trilha ANTES de a linha mudar: se a escrita falhar depois, a transação desfaz as duas.
  insert into public.correcoes_de_curriculo (curriculo_id, curso_id, tabela, registro_id, acao, campos, antes, depois,
                                             justificativa, autor_id)
  values (v_curriculo, (v_novo ->> 'curso_id')::uuid, tg_table_name, (v_novo ->> 'id')::uuid, v_acao, v_campos,
          case when v_velho is null then null
               else (select jsonb_object_agg(k, v_velho -> k) from unnest(v_campos) k) end,
          (select jsonb_object_agg(k, v_novo -> k) from unnest(v_campos) k),
          v_justificativa, auth.uid());
  return new;
end;
$$;

create or replace function app.proteger_arbitrado()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_toca boolean := false;
begin
  -- A carga (ETL, migration, sincronização) roda sem sessão, como dono: não é afetada.
  if auth.uid() is null then
    return new;
  end if;

  if tg_table_name = 'avaliacoes_curriculo_turma' then
    v_toca := true;   -- todo ajuste por turma é arbitrado ou sugestão
  elsif tg_op = 'INSERT' then
    v_toca := new.origem_item = 'arbitrado'
              or new.origem_ta_aplicacao in ('arbitrado', 'sugestao_planilha')
              or new.origem_ta_vista in ('arbitrado', 'sugestao_planilha')
              or new.origem_ue = 'decisao_ciaara';
  else
    v_toca := new.origem_item is distinct from old.origem_item
              or (new.ta_aplicacao is distinct from old.ta_aplicacao
                  or new.origem_ta_aplicacao is distinct from old.origem_ta_aplicacao)
              or (new.ta_vista is distinct from old.ta_vista
                  or new.origem_ta_vista is distinct from old.origem_ta_vista)
              or (new.origem_ue = 'decisao_ciaara'
                  and (old.origem_ue is distinct from 'decisao_ciaara'
                       or new.unidade_ensino_id is distinct from old.unidade_ensino_id
                       or new.ue_decidida_em is distinct from old.ue_decidida_em))
              or (old.origem_ue = 'decisao_ciaara' and new.origem_ue is distinct from old.origem_ue);
  end if;

  -- Gotcha 15: `coalesce(…, false) is not true` — a forma que não falha aberto quando `app.pode` devolve nulo.
  if v_toca and coalesce(app.pode('avaliacoes_curriculo_arbitrado', 'editar'), false) is not true then
    raise exception 'Só o Admin e o Encarregado definem o arbitrado ou nomeiam a UE de uma avaliação do currículo.'
      using errcode = '42501', hint = 'arbitrado_sem_permissao';
  end if;
  return new;
end;
$$;
