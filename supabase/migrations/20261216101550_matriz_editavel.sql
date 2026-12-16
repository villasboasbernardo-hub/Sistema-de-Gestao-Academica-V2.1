-- =====================================================================================================
-- Bloco 28 (spec 044), item 11 — a matriz de permissões passa a ser editada pela tela. ALTERA PERMISSÃO E FUNÇÃO
-- Data local do responsável: 16/12/2026.
--
-- ⚠️ PORTÃO 9.4: não vai ao remoto sem o "aprovado" de Bernardo Villas Boas. Desenho, caso que discrimina e reversão:
--    `specs/044-…/banco.md` §9. Nenhuma permissão muda de valor aqui.
--
-- Quem grava a matriz já era só o Admin (policies com `app.eh_admin()`, doc 22 §6.4), e continua. O que entra:
--   1. a trava: as linhas do Admin não mudam; o que é só do Admin não passa a outro perfil; e aos perfis de EAD não se concede o que
--      o alcance deles nega;
--   2. a trilha `permissoes_alteracoes`, só de acréscimo;
--   3. `travas_da_matriz()`, para a tela mostrar travado o que o banco recusa, com o mesmo motivo;
--   4. `gravar_permissoes`, que recusa a gravação feita sobre uma leitura antiga.
-- =====================================================================================================

-- ------------------------------------------------------------------------------------------------ 1. a regra da trava, num lugar só
create or replace function app.trava_da_permissao(p_perfil public.perfil_usuario, p_recurso text, p_acao text)
returns text
language sql immutable set search_path to 'pg_catalog', 'public'
as $$
  select case
    when p_perfil = 'admin' then 'admin'
    when p_recurso in ('usuarios', 'exclusao_de_turma_com_registros') then 'so_admin'
    when p_perfil in ('encarregado_ensino_a_distancia', 'operador_ensino_a_distancia')
         and app.negado_ao_escopo_ead(p_perfil, p_recurso, p_acao) then 'escopo_ead'
  end;
$$;
revoke all on function app.trava_da_permissao(public.perfil_usuario, text, text) from public, anon, authenticated;

create or replace function app.guardar_matriz()
returns trigger
language plpgsql security definer set search_path to 'pg_catalog', 'public'
as $$
declare
  v_trava text;
begin
  if tg_op = 'DELETE' then
    if old.perfil = 'admin' then
      raise exception 'as permissoes do Admin nao mudam' using errcode = '42501', hint = 'permissao_travada', detail = 'admin';
    end if;
    return old;
  end if;

  if tg_op = 'UPDATE' and (new.perfil, new.recurso, new.acao) is distinct from (old.perfil, old.recurso, old.acao) then
    raise exception 'a linha da matriz nao troca de perfil, recurso ou acao' using errcode = '42501', hint = 'permissao_travada';
  end if;

  v_trava := app.trava_da_permissao(new.perfil, new.recurso, new.acao);
  -- O que está travado fica como está. Linha nova travada nasce concedida ao Admin e negada aos demais.
  if v_trava is not null
     and new.permitido is distinct from (case when tg_op = 'UPDATE' then old.permitido else v_trava = 'admin' end) then
    raise exception 'permissao travada: %.% de %', new.recurso, new.acao, new.perfil
      using errcode = '42501', hint = 'permissao_travada', detail = v_trava;
  end if;
  return new;
end;
$$;
revoke all on function app.guardar_matriz() from public, anon, authenticated;

create trigger trg_perfil_permissao_trava
  before insert or update or delete on public.perfil_permissao
  for each row execute function app.guardar_matriz();

-- ------------------------------------------------------------------------------------------------ 2. a trilha, só de acréscimo
create table public.permissoes_alteracoes (
  id            uuid primary key default gen_random_uuid(),
  perfil        public.perfil_usuario not null,
  recurso       text not null,
  acao          text not null,
  de            boolean not null,
  para          boolean not null,
  -- Sem FK, como as outras trilhas: o rastro não pode prender nem perder a conta. NULL = fora de sessão (migration).
  autor_id      uuid,
  registrado_em timestamptz not null default clock_timestamp()
);
comment on table public.permissoes_alteracoes is
  'Spec 044, item 11: cada mudança de valor da matriz de permissões, com quem e quando. Só de acréscimo, gravada por gatilho.';
create index permissoes_alteracoes_perfil_idx on public.permissoes_alteracoes (perfil, registrado_em desc);

alter table public.permissoes_alteracoes enable row level security;
create policy permissoes_alteracoes_ler on public.permissoes_alteracoes
  for select to authenticated using ((select app.pode('auditoria', 'ler')));
revoke all on public.permissoes_alteracoes from anon, authenticated;
grant select on public.permissoes_alteracoes to authenticated;

create or replace function app.permissoes_alteracoes_imutavel()
returns trigger
language plpgsql set search_path to 'pg_catalog', 'public'
as $$
begin
  raise exception 'permissoes_alteracoes e so de acrescimo: % nao e permitido', tg_op
    using errcode = '42501', hint = 'auditoria_imutavel';
end;
$$;
revoke all on function app.permissoes_alteracoes_imutavel() from public, anon, authenticated;
create trigger trg_permissoes_alteracoes_imutavel
  before update or delete on public.permissoes_alteracoes
  for each statement execute function app.permissoes_alteracoes_imutavel();
create trigger trg_permissoes_alteracoes_sem_truncate
  before truncate on public.permissoes_alteracoes
  for each statement execute function app.permissoes_alteracoes_imutavel();

create or replace function app.registrar_mudanca_da_matriz()
returns trigger
language plpgsql security definer set search_path to 'pg_catalog', 'public'
as $$
declare
  v_de   boolean := case when tg_op = 'INSERT' then false else old.permitido end;
  v_para boolean := case when tg_op = 'DELETE' then false else new.permitido end;
  v_l    public.perfil_permissao := case when tg_op = 'DELETE' then old else new end;
begin
  if v_de is distinct from v_para then
    insert into public.permissoes_alteracoes (perfil, recurso, acao, de, para, autor_id)
    values (v_l.perfil, v_l.recurso, v_l.acao, v_de, v_para, app.uid_atual());
  end if;
  return null;
end;
$$;
revoke all on function app.registrar_mudanca_da_matriz() from public, anon, authenticated;
create trigger trg_perfil_permissao_trilha
  after insert or update or delete on public.perfil_permissao
  for each row execute function app.registrar_mudanca_da_matriz();

-- ------------------------------------------------------------------------------------------------ 3. o que a tela mostra travado
create or replace function public.travas_da_matriz()
returns table (perfil public.perfil_usuario, recurso text, acao text, motivo text)
language sql stable security definer set search_path to 'pg_catalog', 'public'
as $$
  select p.perfil, c.recurso, c.acao, app.trava_da_permissao(p.perfil, c.recurso, c.acao)
    from unnest(enum_range(null::public.perfil_usuario)) p(perfil)
    cross join (select distinct m.recurso, m.acao from public.perfil_permissao m) c
   where (select app.usuario_atual()) is not null
     and app.trava_da_permissao(p.perfil, c.recurso, c.acao) is not null;
$$;
revoke all on function public.travas_da_matriz() from public, anon;
grant execute on function public.travas_da_matriz() to authenticated;

-- ------------------------------------------------------------------------------------------------ 4. a gravação da tela
-- Tudo ou nada, e só sobre o que a pessoa viu: duas telas abertas no mesmo perfil deixariam, sem aviso, uma permissão ligada sem
-- aquela de que ela depende. ⚠️ INVOKER: quem decide se a pessoa pode continua sendo a policy do Admin.
create or replace function public.gravar_permissoes(p_perfil public.perfil_usuario, p_vistas text[], p_mudancas jsonb)
returns integer
language plpgsql security invoker set search_path to 'pg_catalog', 'public'
as $$
declare
  v_atuais text[];
  v_linhas integer;
begin
  -- Uma gravação por vez em cada perfil, até o fim da transação.
  perform pg_advisory_xact_lock(hashtext('perfil_permissao'), hashtext(p_perfil::text));
  select coalesce(array_agg(p.recurso || ':' || p.acao), '{}') into v_atuais
    from public.perfil_permissao p where p.perfil = p_perfil and p.permitido;
  if not (v_atuais @> p_vistas and v_atuais <@ p_vistas) then
    raise exception 'as permissoes do perfil mudaram desde a leitura' using errcode = '23514', hint = 'permissoes_mudaram';
  end if;

  insert into public.perfil_permissao (perfil, recurso, acao, permitido)
  select p_perfil, split_part(m ->> 'chave', ':', 1), split_part(m ->> 'chave', ':', 2), (m ->> 'permitido')::boolean
    from jsonb_array_elements(p_mudancas) m
  on conflict (perfil, recurso, acao) do update set permitido = excluded.permitido;
  get diagnostics v_linhas = row_count;
  return v_linhas;
end;
$$;
revoke all on function public.gravar_permissoes(public.perfil_usuario, text[], jsonb) from public, anon;
grant execute on function public.gravar_permissoes(public.perfil_usuario, text[], jsonb) to authenticated;

create or replace function public.capacidades_do_banco()
returns text[]
language sql immutable set search_path to 'pg_catalog', 'public'
as $$ select array['mesma_disciplina', 'habilitar_na_turma', 'disponibilidade_semanal', 'matriz_editavel']; $$;
