-- =====================================================================================================
-- Bloco 30 (spec 046), item 7 — quem publica o DSA, e quando a alteração conta. ALTERA PERMISSÃO E FUNÇÃO
-- Data local do responsável: 16/12/2026.
--
-- ⚠️ PORTÃO 9.4: não vai ao remoto sem o "aprovado" de Bernardo Villas Boas. Desenho, medição e reversão: `specs/046-…/banco.md`.
--
--   1. Publicar (a original e a alteração) passa a pedir `publicacao_do_dsa:editar`: Encarregado e Ajudante da Adm. Acadêmica, Admin
--      e, nas turmas EAD, o Encarregado de EAD. Salvar, descartar e fazer alteração seguem com quem lança (emenda da RP-5).
--   2. Na semana em alteração, *Salvar* guarda e avisa, mas não registra: os rascunhos só viram salvos ao publicar (emenda da RP-9).
--      A minuta da semana nunca publicada continua contando ao salvar (RP-0).
--   3. `rascunhos_por_salvar_na_semana`: os rascunhos mexidos depois do último Salvar, para a tela separar «não salvo» de «salvo e por
--      publicar».
--   4. `assinantes_do_dsa`: o nome de quem salvou por último e de quem está na sessão, para as assinaturas.
--   5. *Descartar* na semana em alteração encerra a alteração (evento novo `alteracao_descartada`): a semana volta a Publicado. Sem ele, a
--      alteração desistida ficava aberta para sempre. ⚠️ Evento próprio, e não releitura do `rascunho_descartado`: a trilha antiga não muda.
--
-- ⚠️ NENHUM DADO MUDA: a alteração já salva antes desta migration foi registrada na hora, e continua contando.
-- =====================================================================================================

-- ------------------------------------------------------------------------------------------------ 1. quem publica
insert into public.perfil_permissao (perfil, recurso, acao, permitido)
select p.perfil, 'publicacao_do_dsa', 'editar',
       p.perfil in ('admin', 'encarregado_administracao_academica', 'ajudante_administracao_academica',
                    'encarregado_ensino_a_distancia')
  from unnest(enum_range(null::public.perfil_usuario)) p(perfil)
on conflict (perfil, recurso, acao) do nothing;

create or replace function app.registrar_evento_do_dsa(p_turma uuid, p_ano smallint, p_semana smallint, p_tipo text,
  p_numero smallint default null, p_justificativa text default null, p_retrato jsonb default null)
returns uuid
language plpgsql security definer set search_path to 'pg_catalog', 'public'
as $$
declare
  v_id uuid := gen_random_uuid();
begin
  if auth.uid() is not null
     and not (coalesce(app.pode('registros_aula', 'criar'), false) and coalesce(app.alcanca_turma(p_turma), false)) then
    raise exception 'O seu perfil não lança o DSA desta turma.'
      using errcode = '42501', hint = 'dsa_fora_do_alcance';
  end if;
  if auth.uid() is not null and p_tipo in ('publicado', 'alteracao_publicada')
     and not coalesce(app.pode('publicacao_do_dsa', 'editar'), false) then
    raise exception 'O seu perfil salva o DSA, mas não publica.'
      using errcode = '42501', hint = 'dsa_so_o_encarregado_publica';
  end if;
  insert into public.dsa_eventos_da_semana (id, turma_id, ano, semana, tipo, numero, justificativa, retrato, autor_id)
  values (v_id, p_turma, p_ano, p_semana, p_tipo, p_numero, nullif(btrim(coalesce(p_justificativa, '')), ''),
          p_retrato, auth.uid());
  return v_id;
end;
$$;

-- ------------------------------------------------------------------------------------------------ 2. a alteração só conta publicada
alter table public.dsa_eventos_da_semana drop constraint dsa_eventos_tipo_valido;
alter table public.dsa_eventos_da_semana add constraint dsa_eventos_tipo_valido
  check (tipo in ('salvo', 'rascunho_descartado', 'publicado', 'alteracao_iniciada', 'alteracao_publicada', 'alteracao_descartada'));

create or replace function app.semana_do_dsa_travada(p_turma uuid, p_ano smallint, p_semana smallint)
returns boolean
language sql stable security definer set search_path to 'pg_catalog', 'public'
as $$
  select coalesce((
    select e.tipo <> 'alteracao_iniciada'
      from public.dsa_eventos_da_semana e
     where e.turma_id = p_turma and e.ano = p_ano and e.semana = p_semana
       and e.tipo in ('publicado', 'alteracao_publicada', 'alteracao_iniciada', 'alteracao_descartada')
     order by e.ocorrido_em desc, e.criado_em desc
     limit 1), false);
$$;

create or replace function app.semana_do_dsa_em_alteracao(p_turma uuid, p_ano smallint, p_semana smallint)
returns boolean
language sql stable security definer set search_path to 'pg_catalog', 'public'
as $$
  select coalesce((
    select e.tipo = 'alteracao_iniciada'
      from public.dsa_eventos_da_semana e
     where e.turma_id = p_turma and e.ano = p_ano and e.semana = p_semana
       and e.tipo in ('publicado', 'alteracao_publicada', 'alteracao_iniciada', 'alteracao_descartada')
     order by e.ocorrido_em desc, e.criado_em desc
     limit 1), false);
$$;
revoke all on function app.semana_do_dsa_em_alteracao(uuid, smallint, smallint) from public, anon;
grant execute on function app.semana_do_dsa_em_alteracao(uuid, smallint, smallint) to authenticated;

create or replace function public.salvar_semana_do_dsa(p_turma uuid, p_ano smallint, p_semana smallint, p_de date, p_ate date)
returns integer
language plpgsql set search_path to 'pg_catalog', 'public'
as $$
declare
  v_total integer;
begin
  if app.semana_do_dsa_travada(p_turma, p_ano, p_semana) then
    raise exception 'A semana está publicada: use «Fazer alteração».' using errcode = '23514', hint = 'semana_do_dsa_publicada';
  end if;
  if app.semana_do_dsa_em_alteracao(p_turma, p_ano, p_semana) then
    select count(*)::integer into v_total from app.rascunhos_da_semana(p_turma, p_de, p_ate);
  else
    v_total := app.aplicar_rascunhos_da_semana(p_turma, p_de, p_ate);
  end if;
  perform app.registrar_evento_do_dsa(p_turma, p_ano, p_semana, 'salvo');
  return v_total;
end;
$$;

create or replace function public.descartar_rascunho_do_dsa(p_turma uuid, p_ano smallint, p_semana smallint, p_de date, p_ate date)
returns integer
language plpgsql set search_path to 'pg_catalog', 'public'
as $$
declare
  v_r     record;
  v_total integer := 0;
begin
  for v_r in select * from app.rascunhos_da_semana(p_turma, p_de, p_ate) loop
    perform app.marcar_excluido(v_r.tabela, v_r.id);
    v_total := v_total + 1;
  end loop;
  perform app.registrar_evento_do_dsa(p_turma, p_ano, p_semana,
    case when app.semana_do_dsa_em_alteracao(p_turma, p_ano, p_semana) then 'alteracao_descartada' else 'rascunho_descartado' end);
  return v_total;
end;
$$;

-- O corpo é o de antes; só a lista dos eventos que travam ganhou `alteracao_descartada` (publicar depois de desistir é recusado).
create or replace function public.publicar_semana_do_dsa(p_turma uuid, p_ano smallint, p_semana smallint, p_de date, p_ate date,
                                                         p_retrato jsonb, p_justificativa text default null)
returns smallint
language plpgsql set search_path to 'pg_catalog', 'public'
as $$
declare
  v_ultimo text;
  v_numero smallint;
begin
  if jsonb_typeof(p_retrato) is distinct from 'object' then
    raise exception 'Retrato invalido' using errcode = '22023', hint = 'operacoes_invalidas';
  end if;
  select e.tipo into v_ultimo
    from public.dsa_eventos_da_semana e
   where e.turma_id = p_turma and e.ano = p_ano and e.semana = p_semana
     and e.tipo in ('publicado', 'alteracao_publicada', 'alteracao_iniciada', 'alteracao_descartada')
   order by e.ocorrido_em desc, e.criado_em desc limit 1;

  if v_ultimo is null then
    -- D-18: salva é NÃO TER RASCUNHO — o que existe nasce salvo (RP-8); o evento «salvo» não é exigido.
    if exists (select 1 from app.rascunhos_da_semana(p_turma, p_de, p_ate)) then
      raise exception 'Salve a semana antes de publicar.' using errcode = '23514', hint = 'semana_do_dsa_nao_salva';
    end if;
    perform app.registrar_evento_do_dsa(p_turma, p_ano, p_semana, 'publicado', 0::smallint, null, p_retrato);
    return 0;
  elsif v_ultimo = 'alteracao_iniciada' then
    if length(btrim(coalesce(p_justificativa, ''))) < 10 then
      raise exception 'Escreva a justificativa da alteração (ao menos 10 caracteres).'
        using errcode = '23514', hint = 'alteracao_sem_justificativa';
    end if;
    perform app.aplicar_rascunhos_da_semana(p_turma, p_de, p_ate);
    select coalesce(max(e.numero), 0) + 1 into v_numero
      from public.dsa_eventos_da_semana e
     where e.turma_id = p_turma and e.ano = p_ano and e.semana = p_semana and e.tipo = 'alteracao_publicada';
    perform app.registrar_evento_do_dsa(p_turma, p_ano, p_semana, 'alteracao_publicada', v_numero, p_justificativa,
                                        p_retrato);
    return v_numero;
  else
    raise exception 'A semana já está publicada: use «Fazer alteração».'
      using errcode = '23514', hint = 'semana_do_dsa_publicada';
  end if;
end;
$$;

-- O retrato publicado é montado do SALVO: quem publica a alteração a registra primeiro, monta o papel e só então publica.
create function public.registrar_alteracao_do_dsa(p_turma uuid, p_ano smallint, p_semana smallint, p_de date, p_ate date)
returns integer
language plpgsql set search_path to 'pg_catalog', 'public'
as $$
begin
  if auth.uid() is not null
     and not (coalesce(app.pode('publicacao_do_dsa', 'editar'), false) and coalesce(app.alcanca_turma(p_turma), false)) then
    raise exception 'O seu perfil salva o DSA, mas não publica.'
      using errcode = '42501', hint = 'dsa_so_o_encarregado_publica';
  end if;
  if not app.semana_do_dsa_em_alteracao(p_turma, p_ano, p_semana) then
    raise exception 'A semana não está em alteração.' using errcode = '23514', hint = 'semana_do_dsa_nao_publicada';
  end if;
  return app.aplicar_rascunhos_da_semana(p_turma, p_de, p_ate);
end;
$$;
revoke all on function public.registrar_alteracao_do_dsa(uuid, smallint, smallint, date, date) from public, anon;
grant execute on function public.registrar_alteracao_do_dsa(uuid, smallint, smallint, date, date) to authenticated;

-- ------------------------------------------------------------------------------------------------ 3. o que ainda não foi salvo
create function public.rascunhos_por_salvar_na_semana(p_turma uuid, p_ano smallint, p_semana smallint, p_de date, p_ate date)
returns integer
language sql stable set search_path to 'pg_catalog', 'public'
as $$
  with ultimo as (
    select max(e.ocorrido_em) as em
      from public.dsa_eventos_da_semana e
     where e.turma_id = p_turma and e.ano = p_ano and e.semana = p_semana and e.tipo = 'salvo'
  )
  select count(*)::integer
    from app.rascunhos_da_semana(p_turma, p_de, p_ate) r
    left join public.avaliacoes a on r.tabela = 'avaliacoes' and a.id = r.id
    left join public.registros_aula g on r.tabela = 'registros_aula' and g.id = r.id
    left join public.atividades_nao_letivas n on r.tabela = 'atividades_nao_letivas' and n.id = r.id
    left join public.sessoes_de_aplicacao s on r.tabela = 'sessoes_de_aplicacao' and s.id = r.id
    left join public.vistas_de_avaliacao v on r.tabela = 'vistas_de_avaliacao' and v.id = r.id
    cross join ultimo u
   where u.em is null
      or greatest(a.criado_em, a.editado_em, g.criado_em, g.editado_em, n.criado_em, n.editado_em,
                  s.criado_em, s.editado_em, v.criado_em, v.editado_em) > u.em;
$$;
revoke all on function public.rascunhos_por_salvar_na_semana(uuid, smallint, smallint, date, date) from public, anon;
grant execute on function public.rascunhos_por_salvar_na_semana(uuid, smallint, smallint, date, date) to authenticated;

-- ------------------------------------------------------------------------------------------------ 4. quem assina
-- A RLS de `usuarios` não deixa o operador ler outra conta, e o papel precisa do nome de quem salvou. Sai só isto, e só para quem
-- lê o DSA da turma: o nome, o perfil e o posto do último que salvou e o de quem está na sessão.
create function app.assinantes_do_dsa(p_turma uuid, p_ano smallint, p_semana smallint)
returns table (papel text, nome text, perfil text, posto text, especialidade text)
language sql stable security definer set search_path to 'pg_catalog', 'public'
as $$
  with quem as (
    select 'salvou' as papel, (
      select e.autor_id from public.dsa_eventos_da_semana e
       where e.turma_id = p_turma and e.ano = p_ano and e.semana = p_semana and e.tipo = 'salvo'
       order by e.ocorrido_em desc limit 1) as conta
    union all
    select 'sessao', auth.uid()
  )
  select q.papel, u.nome, u.perfil::text, i.posto_graduacao, i.esp_hab_obs
    from quem q
    join public.usuarios u on u.auth_user_id = q.conta
    left join public.instrutores i on i.id = u.instrutor_id
   where coalesce(app.pode('registros_aula', 'ler'), false) and coalesce(app.alcanca_turma(p_turma), false);
$$;
revoke all on function app.assinantes_do_dsa(uuid, smallint, smallint) from public, anon;
grant execute on function app.assinantes_do_dsa(uuid, smallint, smallint) to authenticated;

create function public.assinantes_do_dsa(p_turma uuid, p_ano smallint, p_semana smallint)
returns table (papel text, nome text, perfil text, posto text, especialidade text)
language sql stable set search_path to 'pg_catalog', 'public'
as $$ select * from app.assinantes_do_dsa(p_turma, p_ano, p_semana); $$;
revoke all on function public.assinantes_do_dsa(uuid, smallint, smallint) from public, anon;
grant execute on function public.assinantes_do_dsa(uuid, smallint, smallint) to authenticated;

create or replace function public.capacidades_do_banco()
returns text[]
language sql immutable set search_path to 'pg_catalog', 'public'
as $$ select array['mesma_disciplina', 'habilitar_na_turma', 'disponibilidade_semanal', 'matriz_editavel',
                   'foto_do_instrutor', 'publicacao_pelo_encarregado']; $$;
