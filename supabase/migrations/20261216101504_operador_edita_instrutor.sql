-- =====================================================================================================
-- Bloco 28 (spec 044), item 10 — o Operador edita a ficha do instrutor. ALTERA PERMISSÃO E FUNÇÃO
-- Data local do responsável: 16/12/2026.
--
-- ⚠️ PORTÃO 9.4: liga `instrutores:editar` para o Operador e recria `app.pode`. Não vai ao remoto sem o "aprovado" de
--    Bernardo Villas Boas. Desenho, efeito e reversão: `specs/044-…/banco.md` §6.
--
-- ⚠️ O dado pessoal não muda de mãos: as 12 colunas continuam sem privilégio para `authenticated`, e só os três perfis que as
--    leem as gravam, pela função com porteiro.
-- ⚠️ Quem é restrito a EAD não ganha nada: a ficha do instrutor vale para todas as turmas. O Encarregado de EAD e o Ajudante,
--    que já a editam hoje, continuam.
-- =====================================================================================================

insert into public.perfil_permissao (perfil, recurso, acao, permitido, observacao)
values ('operador', 'instrutores', 'editar', true,
        'Spec 044, item 10: edita a ficha do instrutor. Sem o dado pessoal, e só com escopo fora do EAD.'),
       ('operador_ensino_a_distancia', 'instrutores', 'editar', false,
        'Spec 044, item 10: a ficha do instrutor vale para todas as turmas; o Operador de EAD não a edita.')
on conflict (perfil, recurso, acao) do update set permitido = excluded.permitido, observacao = excluded.observacao;

-- O que o escopo EAD retira de um perfil, ainda que a matriz conceda: o que tem efeito fora da turma e, dos dois perfis de
-- Operador, a ficha do instrutor.
create function app.negado_ao_escopo_ead(p_perfil public.perfil_usuario, p_recurso text, p_acao text)
returns boolean
language sql immutable set search_path to 'pg_catalog', 'public'
as $$
  select app.efeito_fora_da_turma(p_recurso, p_acao)
      or (p_perfil in ('operador', 'operador_ensino_a_distancia') and p_recurso = 'instrutores' and p_acao = 'editar');
$$;
revoke all on function app.negado_ao_escopo_ead(public.perfil_usuario, text, text) from public, anon;
grant execute on function app.negado_ao_escopo_ead(public.perfil_usuario, text, text) to authenticated;

create or replace function app.pode(p_recurso text, p_acao text)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare
  v_perfil    public.perfil_usuario := app.perfil_atual();
  v_permitido boolean;
begin
  -- Sem perfil não há permissão. Negar por omissão é o padrão correto: uma tabela sem
  -- policy é inacessível, e uma pergunta sem resposta é "não" (BRIEF §2).
  if v_perfil is null then
    return false;
  end if;

  select pp.permitido into v_permitido
    from public.perfil_permissao pp
   where pp.perfil  = v_perfil
     and pp.recurso = p_recurso
     and pp.acao    = p_acao
   limit 1;

  -- Bloco 25: quem só alcança EAD/semipresencial não escreve o que vale para TODAS as turmas nem lê a auditoria,
  -- que guarda o retrato delas — ainda que a matriz do perfil conceda.
  if coalesce(v_permitido, false) and app.negado_ao_escopo_ead(v_perfil, p_recurso, p_acao) and app.so_ead() then
    return false;
  end if;

  return coalesce(v_permitido, false);
end;
$function$;

create or replace function public.permissoes_negadas_pelo_escopo()
 RETURNS TABLE(recurso text, acao text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
  select p.recurso, p.acao
    from public.perfil_permissao p
   where (select app.so_ead())
     and p.perfil = (select app.perfil_atual())
     and p.permitido
     and app.negado_ao_escopo_ead(p.perfil, p.recurso, p.acao);
$function$;
