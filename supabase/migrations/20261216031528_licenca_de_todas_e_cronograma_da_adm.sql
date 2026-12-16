-- =====================================================================================================
-- Bloco 28 (spec 044), itens 2 e 5 — ALTERA PERMISSÃO
-- Data local do responsável: 16/12/2026.
--
-- ⚠️ PORTÃO 9.4: muda a matriz e policies. Não vai ao remoto sem o "aprovado" de Bernardo Villas Boas, pelo rito
--    (backup, dry-run, push, conferência só de leitura). Desenho, efeito e reversão: `specs/044-…/banco.md` §2.
--
-- ITEM 2 — parar o dia de TODAS as turmas. Recurso novo `licenca_de_todas_as_turmas`: `criar` para, `editar` desfaz. Não se
--   concede `calendario`, que abriria qualquer linha do calendário, as janelas de curso e a exclusão de linha.
--   Alcança LICENÇA (LP, LA, RC, PF): FR é feriado e NT é só de turma. Desfazer é por RPC, que só inativa: nenhuma policy
--   de UPDATE muda. A exclusão da linha do calendário continua só do Admin.
-- ITEM 5 — `cronograma:editar` para o Encarregado e o Ajudante da Administração Acadêmica.
--
-- QUEM É RESTRITO A EAD não ganha nada disto: `app.efeito_fora_da_turma` passa a conhecer o recurso novo.
-- =====================================================================================================

-- ── 1. a matriz ──
insert into public.perfil_permissao (perfil, recurso, acao, permitido, observacao)
select p, 'licenca_de_todas_as_turmas', a,
       p in ('admin', 'encarregado_administracao_academica', 'ajudante_administracao_academica', 'operador'),
       'Spec 044, item 2 (PEND-040-5): para o dia de todas as turmas (criar) e desfaz a licença (editar). Não abre feriado '
       'nem o resto do calendário.'
  from unnest(enum_range(null::public.perfil_usuario)) as p, unnest(array['criar', 'editar']) as a
on conflict (perfil, recurso, acao) do update set permitido = excluded.permitido, observacao = excluded.observacao;

insert into public.perfil_permissao (perfil, recurso, acao, permitido, observacao)
select p, 'cronograma', 'editar', true,
       'Spec 044, item 5: Ajudante e Encarregado da Administração Acadêmica e Admin lançam tempos no cronograma.'
  from unnest(array['encarregado_administracao_academica', 'ajudante_administracao_academica']::public.perfil_usuario[]) as p
on conflict (perfil, recurso, acao) do update set permitido = excluded.permitido, observacao = excluded.observacao;

-- ── 2. o escopo EAD ──
create or replace function app.efeito_fora_da_turma(p_recurso text, p_acao text)
returns boolean
language sql immutable set search_path to 'pg_catalog', 'public'
as $$
  -- Escrevem para todas as turmas (calendário, licença de todas, parâmetros, atividade geral, cronograma) ou mostram o
  -- retrato de todas (auditoria). Do cronograma, só a escrita: lê-lo continua permitido, filtrado por turma.
  select p_recurso in ('calendario', 'licenca_de_todas_as_turmas', 'parametros', 'atividades_globais', 'auditoria')
      or (p_recurso = 'cronograma' and p_acao = 'editar');
$$;

-- ── 3. o que é licença de todas as turmas ──
create function app.tipo_e_licenca_de_todas(p_tipo_parada_id uuid)
returns boolean
language sql stable security definer set search_path to 'pg_catalog', 'public'
as $$
  select exists (
    select 1 from public.config_listas c
     where c.id = p_tipo_parada_id and c.lista = 'tipos_parada' and c.valor <> 'FR'
       and coalesce((c.metadados ->> 'pode_global')::boolean, true));
$$;
comment on function app.tipo_e_licenca_de_todas(uuid) is
  'O tipo é de licença que pode valer para todas as turmas? FR é feriado; NT é só de turma (spec 044, item 2).';
revoke all on function app.tipo_e_licenca_de_todas(uuid) from public, anon;
grant execute on function app.tipo_e_licenca_de_todas(uuid) to authenticated;

-- ── 4. parar: as três policies de INSERT ganham a segunda porta; a primeira fica como está ──
alter policy feriados_criar on public.feriados
  with check (
    app.pode('calendario', 'criar')
    or (app.pode('licenca_de_todas_as_turmas', 'criar')
        and status = 'ativo' and impacto = 'dia_inteiro' and app.tipo_e_licenca_de_todas(tipo_parada_id)));

alter policy dias_parados_criar on public.dias_parados
  with check (
    case when turma_id is null then
      app.pode('calendario', 'criar')
      or (app.pode('licenca_de_todas_as_turmas', 'criar') and app.tipo_e_licenca_de_todas(tipo_parada_id))
    else
      app.pode('atividades_nao_letivas', 'criar') and app.alcanca_turma(turma_id) and app.turma_em_oferta(turma_id)
    end);

alter policy atividades_nao_letivas_criar on public.atividades_nao_letivas
  with check (
    app.pode('atividades_nao_letivas', 'criar')
    and app.alcanca_turma(turma_id)
    and (
      turma_id is not null
      or (app.pode('atividades_globais', 'criar') and (not bloqueia_aula or app.pode('calendario', 'criar')))
      -- A licença que consome Tempo Reserva (Q-13 da spec 014), e nenhuma outra atividade geral.
      or (bloqueia_aula and categoria_normativa = 'TR' and app.tipo_e_licenca_de_todas(tipo_parada_id)
          and app.pode('licenca_de_todas_as_turmas', 'criar')))
    and app.turma_em_oferta(turma_id));

-- ── 5. desfazer: só inativa, só licença de todas as turmas ──
create function app.desfazer_licenca_de_todas(p_destino text, p_codigo text)
returns void
language plpgsql security definer set search_path to 'pg_catalog', 'public'
as $$
declare
  v_linhas integer;
begin
  if coalesce(app.pode('licenca_de_todas_as_turmas', 'editar'), false) is not true then
    raise exception 'o seu perfil nao desfaz a licenca de todas as turmas' using errcode = '42501';
  end if;

  if p_destino = 'feriado' then
    update public.feriados f set status = 'inativo'
     where f.codigo = p_codigo and f.status = 'ativo' and f.excluido_em is null
       and f.impacto = 'dia_inteiro' and app.tipo_e_licenca_de_todas(f.tipo_parada_id)
       and not exists (select 1 from public.feriado_turma ft where ft.feriado_id = f.id and ft.status = 'ativo');
  elsif p_destino = 'dia_parado' then
    update public.dias_parados d set status = 'inativo'
     where d.codigo = p_codigo and d.status = 'ativo' and d.turma_id is null
       and app.tipo_e_licenca_de_todas(d.tipo_parada_id);
  elsif p_destino = 'atividade' then
    update public.atividades_nao_letivas a set status = 'inativo'
     where a.codigo = p_codigo and a.status = 'ativo' and a.turma_id is null and a.bloqueia_aula and a.salvo
       and app.tipo_e_licenca_de_todas(a.tipo_parada_id);
  else
    raise exception 'destino desconhecido' using errcode = '22023';
  end if;

  get diagnostics v_linhas = row_count;
  if v_linhas = 0 then
    raise exception 'nao ha licenca ativa de todas as turmas com este codigo'
      using errcode = 'P0002', hint = 'licenca_de_todas_inexistente';
  end if;
end;
$$;
revoke all on function app.desfazer_licenca_de_todas(text, text) from public, anon;
grant execute on function app.desfazer_licenca_de_todas(text, text) to authenticated;

create function public.desfazer_licenca_de_todas(p_destino text, p_codigo text)
returns void
language sql set search_path to 'pg_catalog', 'public'
as $$ select app.desfazer_licenca_de_todas(p_destino, p_codigo); $$;
revoke all on function public.desfazer_licenca_de_todas(text, text) from public, anon;
grant execute on function public.desfazer_licenca_de_todas(text, text) to authenticated;
comment on function public.desfazer_licenca_de_todas(text, text) is
  'Desfaz (inativa) a licença de todas as turmas; feriado e linha de turmas escolhidas, não (spec 044, item 2).';
