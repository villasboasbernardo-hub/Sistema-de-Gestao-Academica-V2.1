-- =====================================================================================================================
-- REVERSÃO de `20261208150444_cronograma_ligado_a_ficha.sql` (spec 035, emenda de 08/12/2026, D-E11 a D-E14).
-- ⚠️ Só numa base em que nenhum subitem aponte designação — o bloco 0 confere e PARA. As colunas e a tabela que voltam
--    voltam VAZIAS (era o estado do remoto antes da migration, medido na cópia `remoto-20261208-123707.sql`).
-- Rodar inteiro, numa transação:  begin; \i reversao-ligado-a-ficha.sql; (conferir a impressão digital) commit;
-- Os corpos da trilha e da RPC são os de `20261208044147`, copiados literalmente.
-- =====================================================================================================================
do $$
begin
  if exists (select 1 from public.cronograma_linhas where turma_disciplina_instrutor_id is not null) then
    raise exception 'Reversão da ligação com a ficha: há subitem apontando designação. PARE e decida o que fazer com ele.';
  end if;
end;
$$;

-- 1. a designação no subitem sai
drop trigger trg_crl_designacao_coerente on public.cronograma_linhas;
drop function app.crl_designacao_coerente();
alter table public.cronograma_linhas drop constraint crl_designacao_so_em_subitem;
alter table public.cronograma_linhas drop column turma_disciplina_instrutor_id;
alter table public.cronograma_pendencias drop constraint crp_sem_pendencia_de_instrutor;

-- 2. o instrutor e o coletivo voltam (vazios)
alter table public.cronograma_linhas add column instrutor_id uuid references public.instrutores(id) on delete restrict;
alter table public.cronograma_linhas add column responsavel_coletivo text
  check (responsavel_coletivo is null or length(btrim(responsavel_coletivo)) between 1 and 120);
alter table public.cronograma_linhas
  add constraint crl_instrutor_ou_coletivo check (instrutor_id is null or responsavel_coletivo is null);
create index cronograma_linhas_instrutor_idx on public.cronograma_linhas (instrutor_id);

-- 3. o de-para de instrutor volta (vazio)
create sequence app.cronograma_apelidos_codigo_seq as bigint;
create or replace function app.proximo_codigo_cronograma_apelido()
returns text language sql security definer set search_path = pg_catalog, public as $$
  select 'CRN-' || lpad(nextval('app.cronograma_apelidos_codigo_seq')::text, 6, '0');
$$;
revoke all on function app.proximo_codigo_cronograma_apelido() from public, anon;
grant execute on function app.proximo_codigo_cronograma_apelido() to authenticated, service_role;
create table public.cronograma_apelidos_de_instrutor (
  id                 uuid primary key default gen_random_uuid(),
  codigo             text not null unique default app.proximo_codigo_cronograma_apelido(),
  texto              text not null check (length(btrim(texto)) between 1 and 160),
  texto_original     text not null check (length(btrim(texto_original)) between 1 and 160),
  instrutor_id       uuid references public.instrutores(id) on delete restrict,
  coletivo           text check (coletivo is null or length(btrim(coletivo)) between 1 and 120),
  status             public.status_registro not null default 'ativo',
  origem_migracao_v1 text,
  criado_por         uuid,
  criado_em          timestamptz not null default now(),
  editado_por        uuid,
  editado_em         timestamptz,
  constraint crn_um_destino check ((instrutor_id is null) <> (coletivo is null))
);
comment on table public.cronograma_apelidos_de_instrutor is
  'Spec 035 (Épico 7), FR-017/FR-021, C-8: o de-para «texto da coluna INSTRUTOR da planilha (normalizado) → instrutor do '
  'cadastro, ou responsável coletivo», decidido pelo Admin ao resolver a pendência e reaproveitado nas importações '
  'seguintes. ⚠️ NOME É DADO PESSOAL: a tabela vive no banco (nunca no repositório, que é público) e só o Admin a lê.';
create unique index cronograma_apelidos_texto_unico on public.cronograma_apelidos_de_instrutor (texto) where status = 'ativo';
create trigger trg_cronograma_apelidos_auditoria before insert or update on public.cronograma_apelidos_de_instrutor
  for each row execute function app.set_auditoria();
alter table public.cronograma_apelidos_de_instrutor enable row level security;
create policy cronograma_apelidos_ler on public.cronograma_apelidos_de_instrutor for select to authenticated
  using (coalesce(app.pode('cronograma', 'editar'), false));
create policy cronograma_apelidos_criar on public.cronograma_apelidos_de_instrutor for insert to authenticated
  with check (coalesce(app.pode('cronograma', 'editar'), false));
create policy cronograma_apelidos_editar on public.cronograma_apelidos_de_instrutor for update to authenticated
  using (coalesce(app.pode('cronograma', 'editar'), false)) with check (coalesce(app.pode('cronograma', 'editar'), false));
revoke delete, truncate on public.cronograma_apelidos_de_instrutor from authenticated, anon;

-- 4. a trilha e a RPC de `20261208044147`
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
                                 'instrutor_id', new.instrutor_id, 'responsavel_coletivo', new.responsavel_coletivo,
                                 'ch_prevista', new.ch_prevista, 'ordem', new.ordem),
              new.importacao_id, auth.uid());
      return null;
    end if;
    for v_campo, v_antes, v_depois in
      select * from (values
        ('rotulo', to_jsonb(old.rotulo), to_jsonb(new.rotulo)),
        ('disciplina_id', to_jsonb(old.disciplina_id), to_jsonb(new.disciplina_id)),
        ('instrutor_id', to_jsonb(old.instrutor_id), to_jsonb(new.instrutor_id)),
        ('responsavel_coletivo', to_jsonb(old.responsavel_coletivo), to_jsonb(new.responsavel_coletivo)),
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
        (turma_id, tipo, linha_mae_id, disciplina_id, rotulo, sigla, parte, instrutor_id, responsavel_coletivo, ch_prevista,
         conta_na_numeracao, ordem, importacao_id)
      values
        (p_turma, (v_linha ->> 'tipo')::public.tipo_linha_cronograma, v_mae,
         nullif(v_linha ->> 'disciplina_id', '')::uuid, v_linha ->> 'rotulo', nullif(v_linha ->> 'sigla', ''),
         nullif(v_linha ->> 'parte', ''), nullif(v_linha ->> 'instrutor_id', '')::uuid,
         nullif(v_linha ->> 'responsavel_coletivo', ''), nullif(v_linha ->> 'ch_prevista', '')::integer,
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
             instrutor_id = nullif(v_linha ->> 'instrutor_id', '')::uuid,
             responsavel_coletivo = nullif(v_linha ->> 'responsavel_coletivo', ''),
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
  '`chave_da_mae` para ligar o subitem) e as células de cada uma — tudo ou nada. SECURITY INVOKER: a RLS vale; porteiro '
  '`cronograma:editar`. Com `p_importacao`, as linhas importadas que não estão no lote são inativadas; as criadas na grade '
  'ficam (C-13). Nada é apagado.';
