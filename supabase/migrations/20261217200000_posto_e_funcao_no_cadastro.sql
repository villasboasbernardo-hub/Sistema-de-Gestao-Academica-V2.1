-- Bloco 32 — posto ou graduação e função no cadastro da conta, e o DSA assina por eles.
--
-- Bernardo Villas Boas, 17/12/2026: as assinaturas do DSA pediam para digitar nome, posto e função a cada publicação. Posto ou
-- graduação e função (ex.: «Encarregado da Divisão de Administração Acadêmica») passam a fazer parte do cadastro do usuário, e o
-- DSA traz sozinho nome completo, posto e função de quem salvou e de quem publicou.
--
-- ⚠️ SÓ ACRESCENTA: duas colunas que nascem vazias. Conta sem posto continua assinando pelo instrutor ligado a ela, ou pelo
--    responsável cadastrado do curso, como antes; conta sem função continua pela função cadastrada, ou pelo nome do perfil.
-- ⚠️ A FUNÇÃO DE ASSINANTES MUDA DE FORMATO (ganha `funcao`), e o Postgres não troca o retorno com `create or replace`: as duas
--    são apagadas e recriadas, com as mesmas regras de acesso da migration 20261216211000.

alter table public.usuarios
  add column posto_graduacao text,
  add column funcao text;

comment on column public.usuarios.posto_graduacao is
  'Posto ou graduação como sai na assinatura do DSA (ex.: Primeiro-Tenente). Vazio: vale o do instrutor ligado à conta.';
comment on column public.usuarios.funcao is
  'Função como sai na assinatura do DSA (ex.: Encarregado da Divisão de Administração Acadêmica). Vazio: vale a cadastrada do curso.';

-- ⚠️ QUEM NÃO É ADMIN NÃO MUDA A PRÓPRIA IDENTIDADE (agente de segurança, 17/12/2026, SG-01): a policy `usuarios_editar`
--    deixa a pessoa editar a própria linha, e o porteiro só barrava perfil, escopo e situação. Com o DSA assinando pelo
--    cadastro, qualquer perfil poderia gravar em si o posto e a função que quisesse, ou ligar a conta ao instrutor de outra
--    pessoa. Agora nome, e-mail, código, credencial, instrutor ligado, posto e função são do Admin; a pessoa segue mudando
--    o nome de exibição e a foto. O primeiro vínculo da credencial (`app.vincular_credencial`, do nulo para a sessão)
--    continua livre: só trocar um vínculo que já existe é do Admin.
create or replace function app.impedir_autoescalonamento()
returns trigger
language plpgsql
security definer
set search_path to 'pg_catalog', 'public'
as $$
begin
  if app.uid_atual() is null then
    return new;
  end if;

  if app.eh_admin() then
    return new;
  end if;

  if new.perfil       is distinct from old.perfil
  or new.escopo_curso is distinct from old.escopo_curso
  or new.status       is distinct from old.status then
    raise exception
      'Alteração de perfil, escopo ou status exige o perfil admin (RN-RBAC-02).'
      using errcode = '42501';
  end if;

  if new.nome            is distinct from old.nome
  or new.email           is distinct from old.email
  or new.codigo          is distinct from old.codigo
  or (old.auth_user_id is not null and new.auth_user_id is distinct from old.auth_user_id)
  or new.instrutor_id    is distinct from old.instrutor_id
  or new.posto_graduacao is distinct from old.posto_graduacao
  or new.funcao          is distinct from old.funcao then
    raise exception
      'Nome, e-mail, instrutor ligado, posto e função da conta são do perfil admin: eles assinam o DSA.'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

drop function public.assinantes_do_dsa(uuid, smallint, smallint);
drop function app.assinantes_do_dsa(uuid, smallint, smallint);

create function app.assinantes_do_dsa(p_turma uuid, p_ano smallint, p_semana smallint)
returns table (papel text, nome text, perfil text, posto text, especialidade text, funcao text)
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
  select q.papel, u.nome,
         u.perfil::text,
         coalesce(nullif(btrim(u.posto_graduacao), ''), i.posto_graduacao),
         case when nullif(btrim(u.posto_graduacao), '') is null then i.esp_hab_obs end,
         nullif(btrim(u.funcao), '')
    from quem q
    join public.usuarios u on u.auth_user_id = q.conta
    left join public.instrutores i on i.id = u.instrutor_id
   where coalesce(app.pode('registros_aula', 'ler'), false) and coalesce(app.alcanca_turma(p_turma), false);
$$;
revoke all on function app.assinantes_do_dsa(uuid, smallint, smallint) from public, anon;
grant execute on function app.assinantes_do_dsa(uuid, smallint, smallint) to authenticated;

create function public.assinantes_do_dsa(p_turma uuid, p_ano smallint, p_semana smallint)
returns table (papel text, nome text, perfil text, posto text, especialidade text, funcao text)
language sql stable set search_path to 'pg_catalog', 'public'
as $$ select * from app.assinantes_do_dsa(p_turma, p_ano, p_semana); $$;
revoke all on function public.assinantes_do_dsa(uuid, smallint, smallint) from public, anon;
grant execute on function public.assinantes_do_dsa(uuid, smallint, smallint) to authenticated;

create or replace function public.capacidades_do_banco()
returns text[]
language sql immutable set search_path to 'pg_catalog', 'public'
as $$ select array['mesma_disciplina', 'habilitar_na_turma', 'disponibilidade_semanal', 'matriz_editavel',
                   'foto_do_instrutor', 'publicacao_pelo_encarregado', 'palestras_do_proens', 'posto_e_funcao_da_conta']; $$;
