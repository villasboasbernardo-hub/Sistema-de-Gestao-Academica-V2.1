-- =================================================================================
-- Spec 035 · Épico 7 — o cronograma LIGADO à ficha da turma (emenda de 08/12/2026, D-E11 a D-E16).
--
-- > *"O cronograma NÃO guarda instrutor. Cada linha de disciplina mostra os instrutores DESIGNADOS na ficha da turma para
-- > aquela disciplina (a mesma designação que a ficha e o DSA usam), com a CH de cada um. […] Subitem por instrutor = uma
-- > designação da ficha. […] Remova o que guarda texto de instrutor (os 22 textos e o que mais houver). Se precisar de
-- > migration, siga o rito do remoto."* — Bernardo Villas Boas, 08/12/2026
--
-- O que faz:
--   1. `cronograma_linhas.turma_disciplina_instrutor_id` (nulável, FK para `turma_disciplina_instrutor`) — o subitem POR
--      INSTRUTOR aponta a designação da ficha; o nome sai do cadastro, nunca do cronograma. Só subitem tem (CHECK), e a
--      designação tem de ser da MESMA turma e da MESMA disciplina da linha-mãe (gatilho `crl_designacao_coerente`).
--   2. SAEM `cronograma_linhas.instrutor_id` e `cronograma_linhas.responsavel_coletivo`, e a tabela
--      `cronograma_apelidos_de_instrutor` inteira (com a sequência `CRN-` e a função do código). ⚠️ **AUTORIZAÇÃO NOMINAL**
--      («Remova») e **SEM HISTÓRICO**: no remoto as três estão VAZIAS desde a criação (medido só de leitura antes do push) — a
--      regra «nunca `drop column`/`drop table` em tabela com histórico» protege histórico, e aqui não há. Um porteiro abaixo
--      RECUSA a migration se houver uma linha só com instrutor, coletivo ou apelido: nada guardado é perdido em silêncio.
--   3. `cronograma_pendencias` passa a recusar pendência de instrutor (`tipo` começando por «instrutor»): a lista de quem
--      ficou «a definir» não vai para o banco (traz nome de pessoa) — vai só no relatório do lançamento.
--   4. Recria a trilha (`app.registrar_alteracao_do_cronograma`) e a RPC `gravar_previsto_da_turma` sem as colunas que
--      saíram e com a designação. Mesmas assinaturas, mesmos privilégios.
--
-- Regra 9.4: ALTERA o que existe (apaga coluna e tabela) — portão, com a autorização do pedido acima e o rito completo.
--
-- Reversão (plano; a coluna e a tabela voltam VAZIAS, que é o estado de antes no remoto):
--   alter table public.cronograma_linhas drop column turma_disciplina_instrutor_id;
--   drop trigger trg_crl_designacao_coerente on public.cronograma_linhas; drop function app.crl_designacao_coerente();
--   alter table public.cronograma_pendencias drop constraint crp_sem_pendencia_de_instrutor;
--   add column instrutor_id / responsavel_coletivo, a constraint `crl_instrutor_ou_coletivo` e o índice; recriar a tabela,
--   a sequência, a função do código, as policies e os grants de `cronograma_apelidos_de_instrutor` como em
--   `20261208044147`; recriar a trilha e a RPC de `20261208044147` (corpo literal). Ver `specs/035-…/reversao-ligado-a-ficha.sql`.
-- =================================================================================

-- ---------------------------------------------------------------- 0. o porteiro: nada guardado se perde
do $$
begin
  if exists (select 1 from public.cronograma_linhas where instrutor_id is not null or responsavel_coletivo is not null) then
    raise exception 'Há linha do cronograma com instrutor ou coletivo gravado; a migration recusa apagá-los.'
      using errcode = '23514', hint = 'cronograma_com_instrutor_gravado';
  end if;
  if exists (select 1 from public.cronograma_apelidos_de_instrutor) then
    raise exception 'Há de-para de instrutor gravado; a migration recusa apagá-lo.'
      using errcode = '23514', hint = 'cronograma_com_apelido_gravado';
  end if;
  if exists (select 1 from public.cronograma_pendencias where tipo like 'instrutor%') then
    raise exception 'Há pendência de instrutor gravada; a migration recusa seguir.'
      using errcode = '23514', hint = 'cronograma_com_pendencia_de_instrutor';
  end if;
end $$;

-- ---------------------------------------------------------------- 1. a designação no subitem
alter table public.cronograma_linhas
  add column turma_disciplina_instrutor_id uuid references public.turma_disciplina_instrutor(id) on delete restrict;
alter table public.cronograma_linhas
  add constraint crl_designacao_so_em_subitem
  check (turma_disciplina_instrutor_id is null or tipo = 'subitem');
create index cronograma_linhas_designacao_idx on public.cronograma_linhas (turma_disciplina_instrutor_id);
comment on column public.cronograma_linhas.turma_disciplina_instrutor_id is
  'Spec 035, emenda de 08/12/2026 (D-E11): o subitem POR INSTRUTOR é uma designação da ficha da turma '
  '(`turma_disciplina_instrutor`). O nome e a CH de quem ministra são LIDOS da ficha; designação inativa = «a definir».';

create or replace function app.crl_designacao_coerente()
returns trigger language plpgsql security definer set search_path = pg_catalog, public as $$
declare
  v_disciplina uuid;
begin
  if new.turma_disciplina_instrutor_id is null then
    return new;
  end if;
  v_disciplina := coalesce(new.disciplina_id,
                           (select m.disciplina_id from public.cronograma_linhas m where m.id = new.linha_mae_id));
  if not exists (
    select 1
      from public.turma_disciplina_instrutor tdi
      join public.turma_disciplina td on td.id = tdi.turma_disciplina_id
     where tdi.id = new.turma_disciplina_instrutor_id
       and td.turma_id = new.turma_id
       and td.disciplina_id = v_disciplina
  ) then
    raise exception 'A designação não é desta turma e desta disciplina.'
      using errcode = '23514', hint = 'cronograma_designacao_de_outra_linha';
  end if;
  return new;
end;
$$;
comment on function app.crl_designacao_coerente() is
  'O subitem por instrutor só aponta designação da MESMA turma e da MESMA disciplina da linha (D-E11). SECURITY DEFINER: '
  'confere a designação mesmo quando a RLS de quem grava não a alcança.';
revoke all on function app.crl_designacao_coerente() from public, anon, authenticated;
create trigger trg_crl_designacao_coerente
  before insert or update of turma_disciplina_instrutor_id, disciplina_id, linha_mae_id on public.cronograma_linhas
  for each row execute function app.crl_designacao_coerente();

-- ---------------------------------------------------------------- 2. o que guardava instrutor sai
alter table public.cronograma_linhas drop constraint crl_instrutor_ou_coletivo;
alter table public.cronograma_linhas drop column instrutor_id;
alter table public.cronograma_linhas drop column responsavel_coletivo;

drop table public.cronograma_apelidos_de_instrutor;
drop function app.proximo_codigo_cronograma_apelido();
drop sequence app.cronograma_apelidos_codigo_seq;

-- ---------------------------------------------------------------- 3. pendência de instrutor não entra no banco
alter table public.cronograma_pendencias
  add constraint crp_sem_pendencia_de_instrutor check (tipo not like 'instrutor%');
comment on constraint crp_sem_pendencia_de_instrutor on public.cronograma_pendencias is
  'Emenda de 08/12/2026 (D-E13): quem ficou «a definir» (ambíguo, sem par, não habilitado) não é gravado — a lista traz nome '
  'de pessoa e vai só no relatório do lançamento. A linha fica «a definir» na grade, derivado da ficha.';

-- ---------------------------------------------------------------- 4. a trilha e a RPC, sem as colunas que saíram
create or replace function app.registrar_alteracao_do_cronograma()
returns trigger language plpgsql security definer set search_path = pg_catalog, public as $$
declare
  v_campo text;
  v_antes jsonb;
  v_depois jsonb;
begin
  if tg_table_name = 'cronograma_linhas' then
    if tg_op = 'INSERT' then
      insert into public.cronograma_alteracoes (turma_id, linha_id, campo, antes, depois, importacao_id, autor_id)
      values (new.turma_id, new.id, 'linha', null,
              jsonb_build_object('tipo', new.tipo, 'rotulo', new.rotulo, 'sigla', new.sigla, 'disciplina_id', new.disciplina_id,
                                 'turma_disciplina_instrutor_id', new.turma_disciplina_instrutor_id,
                                 'ch_prevista', new.ch_prevista, 'ordem', new.ordem),
              new.importacao_id, auth.uid());
      return null;
    end if;
    for v_campo, v_antes, v_depois in
      select * from (values
        ('rotulo', to_jsonb(old.rotulo), to_jsonb(new.rotulo)),
        ('disciplina_id', to_jsonb(old.disciplina_id), to_jsonb(new.disciplina_id)),
        ('turma_disciplina_instrutor_id', to_jsonb(old.turma_disciplina_instrutor_id), to_jsonb(new.turma_disciplina_instrutor_id)),
        ('ch_prevista', to_jsonb(old.ch_prevista), to_jsonb(new.ch_prevista)),
        ('ordem', to_jsonb(old.ordem), to_jsonb(new.ordem)),
        ('conta_na_numeracao', to_jsonb(old.conta_na_numeracao), to_jsonb(new.conta_na_numeracao)),
        ('status', to_jsonb(old.status), to_jsonb(new.status))) as v(campo, antes, depois)
      where v.antes is distinct from v.depois
    loop
      insert into public.cronograma_alteracoes (turma_id, linha_id, campo, antes, depois, importacao_id, autor_id)
      values (new.turma_id, new.id, v_campo, v_antes, v_depois, new.importacao_id, auth.uid());
    end loop;
    return null;
  end if;

  -- cronograma_celulas
  if tg_op = 'INSERT' then
    insert into public.cronograma_alteracoes (turma_id, linha_id, celula_id, semana, campo, antes, depois, importacao_id, autor_id)
    values (new.turma_id, new.linha_id, new.id, new.semana, 'ta', null, to_jsonb(new.ta), new.importacao_id, auth.uid());
    return null;
  end if;
  if new.ta is distinct from old.ta then
    insert into public.cronograma_alteracoes (turma_id, linha_id, celula_id, semana, campo, antes, depois, importacao_id, autor_id)
    values (new.turma_id, new.linha_id, new.id, new.semana, 'ta', to_jsonb(old.ta), to_jsonb(new.ta), new.importacao_id, auth.uid());
  end if;
  if new.status is distinct from old.status then
    insert into public.cronograma_alteracoes (turma_id, linha_id, celula_id, semana, campo, antes, depois, importacao_id, autor_id)
    values (new.turma_id, new.linha_id, new.id, new.semana, 'status', to_jsonb(old.status), to_jsonb(new.status), new.importacao_id, auth.uid());
  end if;
  return null;
end;
$$;

create or replace function public.gravar_previsto_da_turma(p_turma uuid, p_linhas jsonb, p_importacao uuid default null)
returns jsonb
language plpgsql
security invoker
set search_path = pg_catalog, public
as $$
declare
  v_linha jsonb;
  v_celula record;
  v_id uuid;
  v_mae uuid;
  v_chaves jsonb := '{}'::jsonb;   -- chave natural → id gravado (as mães vêm antes dos subitens)
  v_mantidas uuid[] := '{}';
  v_inseridas int := 0;
  v_alteradas int := 0;
  v_inativadas int := 0;
  v_celulas_gravadas int := 0;
  v_celulas_inativadas int := 0;
  v_existente uuid;
begin
  -- Gotcha 15: a forma que não falha aberto.
  if coalesce(app.pode('cronograma', 'editar'), false) is not true then
    raise exception 'Sem permissao para gravar o cronograma previsto.' using errcode = '42501', hint = 'cronograma_sem_permissao';
  end if;
  if p_turma is null or p_linhas is null or jsonb_typeof(p_linhas) <> 'array' then
    raise exception 'Lote invalido.' using errcode = '22023', hint = 'cronograma_lote_invalido';
  end if;

  for v_linha in select * from jsonb_array_elements(p_linhas) loop
    v_existente := nullif(v_linha ->> 'id_existente', '')::uuid;
    v_mae := case when (v_linha ->> 'chave_da_mae') is null then null
                  else (v_chaves ->> (v_linha ->> 'chave_da_mae'))::uuid end;
    if (v_linha ->> 'tipo') = 'subitem' and v_mae is null then
      raise exception 'Subitem sem a linha-mae no lote (%).', v_linha ->> 'rotulo'
        using errcode = '22023', hint = 'cronograma_subitem_sem_mae';
    end if;

    if v_existente is null then
      insert into public.cronograma_linhas
        (turma_id, tipo, linha_mae_id, disciplina_id, rotulo, sigla, parte, turma_disciplina_instrutor_id, ch_prevista,
         conta_na_numeracao, ordem, importacao_id)
      values
        (p_turma, (v_linha ->> 'tipo')::public.tipo_linha_cronograma, v_mae,
         nullif(v_linha ->> 'disciplina_id', '')::uuid, v_linha ->> 'rotulo', nullif(v_linha ->> 'sigla', ''),
         nullif(v_linha ->> 'parte', ''), nullif(v_linha ->> 'turma_disciplina_instrutor_id', '')::uuid,
         nullif(v_linha ->> 'ch_prevista', '')::integer,
         coalesce((v_linha ->> 'conta_na_numeracao')::boolean, true), (v_linha ->> 'ordem')::integer, p_importacao)
      returning id into v_id;
      v_inseridas := v_inseridas + 1;
    else
      update public.cronograma_linhas l
         set linha_mae_id = v_mae,
             disciplina_id = nullif(v_linha ->> 'disciplina_id', '')::uuid,
             rotulo = v_linha ->> 'rotulo',
             sigla = nullif(v_linha ->> 'sigla', ''),
             parte = nullif(v_linha ->> 'parte', ''),
             turma_disciplina_instrutor_id = nullif(v_linha ->> 'turma_disciplina_instrutor_id', '')::uuid,
             ch_prevista = nullif(v_linha ->> 'ch_prevista', '')::integer,
             conta_na_numeracao = coalesce((v_linha ->> 'conta_na_numeracao')::boolean, true),
             ordem = (v_linha ->> 'ordem')::integer,
             importacao_id = coalesce(p_importacao, l.importacao_id),
             status = 'ativo'
       where l.id = v_existente and l.turma_id = p_turma
       returning id into v_id;
      if v_id is null then
        raise exception 'A linha % nao e desta turma.', v_existente using errcode = '22023', hint = 'cronograma_linha_de_outra_turma';
      end if;
      v_alteradas := v_alteradas + 1;
    end if;
    v_chaves := v_chaves || jsonb_build_object(v_linha ->> 'chave', v_id);
    v_mantidas := v_mantidas || v_id;

    -- As células: inativa as que saíram, grava as do lote (valor novo na mesma célula).
    update public.cronograma_celulas c
       set status = 'inativo', importacao_id = coalesce(p_importacao, c.importacao_id)
     where c.linha_id = v_id and c.status = 'ativo'
       and not (coalesce(v_linha -> 'celulas', '{}'::jsonb) ? to_char(c.semana, 'YYYY-MM-DD'));
    get diagnostics v_celulas_inativadas = row_count;
    for v_celula in select key as semana, value as ta from jsonb_each_text(coalesce(v_linha -> 'celulas', '{}'::jsonb)) loop
      update public.cronograma_celulas c
         set ta = v_celula.ta::integer, importacao_id = coalesce(p_importacao, c.importacao_id)
       where c.linha_id = v_id and c.semana = v_celula.semana::date and c.status = 'ativo';
      if not found then
        insert into public.cronograma_celulas (linha_id, turma_id, semana, ta, importacao_id)
        values (v_id, p_turma, v_celula.semana::date, v_celula.ta::integer, p_importacao);
      end if;
      v_celulas_gravadas := v_celulas_gravadas + 1;
    end loop;
  end loop;

  -- O que saiu: as linhas IMPORTADAS da turma que não estão no lote (as criadas na grade ficam — C-13).
  update public.cronograma_linhas l
     set status = 'inativo'
   where l.turma_id = p_turma and l.status = 'ativo' and l.importacao_id is not null
     and not (l.id = any (v_mantidas))
     and p_importacao is not null;
  get diagnostics v_inativadas = row_count;
  update public.cronograma_celulas c
     set status = 'inativo'
   where c.turma_id = p_turma and c.status = 'ativo'
     and exists (select 1 from public.cronograma_linhas l where l.id = c.linha_id and l.status = 'inativo');

  return jsonb_build_object('inseridas', v_inseridas, 'alteradas', v_alteradas, 'inativadas', v_inativadas,
                            'celulas_gravadas', v_celulas_gravadas);
end;
$$;
comment on function public.gravar_previsto_da_turma(uuid, jsonb, uuid) is
  'Spec 035 (Épico 7), FR-019: grava o lote do previsto de UMA turma — linhas (com `id_existente` para atualizar, `chave` e '
  '`chave_da_mae` para ligar o subitem, `turma_disciplina_instrutor_id` no subitem por instrutor) e as células de cada uma — '
  'tudo ou nada. SECURITY INVOKER: a RLS vale; porteiro `cronograma:editar`. Instrutor não é gravado aqui: é a designação da '
  'ficha (D-E11). Nada é apagado.';
