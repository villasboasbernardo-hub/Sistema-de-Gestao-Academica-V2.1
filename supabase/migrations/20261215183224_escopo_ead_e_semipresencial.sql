-- =====================================================================================================
-- Bloco 25 (spec 041) — quem tem acesso só a EAD/semipresencial vê e escreve só nessas turmas
-- Data local do responsável: 15/12/2026. Migration 2 de 2.
--
-- ⚠️ PORTÃO 9.4: muda policy, função de alcance e permissão. Não vai ao remoto sem o "aprovado" de Bernardo
--    Villas Boas, pelo rito (backup, dry-run só com as duas deste bloco, push, conferência só de leitura).
--
-- A CAUSA, lida no catálogo em 15/12/2026: o «acesso só EAD» é `usuarios.escopo_curso = 'ead_semipresencial'`, e
--   `app.cursos_do_usuario()` só lia o escopo do perfil `operador`. Nos demais ele era ignorado (via-se tudo); no
--   `operador` era comparado com `cursos.classificacao`, que nunca tem esse valor (`cursos_classificacao_nao_geral`),
--   e não se via nada. A modalidade é da TURMA (RN-MAT-04), e alcance nenhum a consultava.
--
-- O DESENHO
--   `app.so_ead()`            a pessoa está restrita a EAD/semipresencial? Um lugar só: o escopo da conta. Os dois
--                             perfis da Divisão de EAD são OBRIGADOS a ter esse escopo (CHECK).
--   `app.usuario_ve_turma()`  a pergunta por turma: alcança o curso E a modalidade da turma cabe no escopo.
--   LER curso (`cursos_do_usuario`, `cursos_alcancados`): o curso EAD/semipresencial, ou o que tem turma assim.
--   ESCREVER no curso (`alcanca_curso`): só se o curso NÃO tem turma presencial. Disciplina, currículo e regime valem
--                             para todas as turmas do curso, e editá-los num curso misto mexeria em turma fora do
--                             escopo. Para quem não é restrito, as duas perguntas seguem iguais.
--   As tabelas filhas já perguntavam por `turmas_alcancadas()`/`alcanca_turma()`, e as views são `security_invoker`:
--   o filtro chega a elas sem recriar nada.
--
-- QUEM NÃO É RESTRITO não muda: toda condição nova começa por «não é `so_ead()`». Medido em
--   `specs/041-bloco-25-perfis-ead-e-escopo/antes-depois.md`.
--
-- REVERSÃO (nesta ordem): voltar os perfis das contas que usem os dois novos; recriar as policies da parte C com o
--   texto de antes (`20260830000111` e `20261210044529`) e as funções das partes A e B com os corpos anteriores;
--   tirar `usuarios_perfil_ead_tem_escopo_ead`; apagar da matriz as linhas dos dois perfis, como dono do schema;
--   por último, as funções novas. Nenhum dado de turma é tocado por esta migration.
-- =====================================================================================================

-- =====================================================================================================
-- PARTE A — o alcance
-- =====================================================================================================

alter table public.usuarios
  add constraint usuarios_perfil_ead_tem_escopo_ead check (
    perfil not in ('encarregado_ensino_a_distancia', 'operador_ensino_a_distancia')
    or escopo_curso is not distinct from 'ead_semipresencial'::public.escopo_curso);

create function app.so_ead()
returns boolean
language sql stable security definer set search_path to 'pg_catalog', 'public'
as $$
  -- Sem sessão ou com conta inativa devolve FALSO, nunca NULL (gotcha 15): quem nega ali é a falta de perfil.
  select coalesce((select u.escopo_curso = 'ead_semipresencial'
                     from public.usuarios u
                    where u.auth_user_id = app.uid_atual() and u.status = 'ativo'
                    limit 1), false);
$$;
comment on function app.so_ead() is
  'A pessoa está restrita às turmas EAD e semipresenciais? Vale para QUALQUER perfil (Bloco 25, spec 041).';

create function app.modalidade_no_escopo(p_modalidade public.modalidade_ensino)
returns boolean
language sql stable security definer set search_path to 'pg_catalog', 'public'
as $$
  select not app.so_ead() or coalesce(p_modalidade in ('ead', 'semipresencial'), false);
$$;
comment on function app.modalidade_no_escopo(public.modalidade_ensino) is
  'A modalidade cabe no escopo da pessoa? Sempre verdadeiro para quem não é restrito a EAD (Bloco 25).';

create function app.efeito_fora_da_turma(p_recurso text, p_acao text)
returns boolean
language sql immutable set search_path to 'pg_catalog', 'public'
as $$
  -- Escrevem para todas as turmas (calendário, parâmetros, atividade geral, importação do cronograma) ou mostram o
  -- retrato de todas (auditoria). Do cronograma, só a importação: lê-lo continua permitido, filtrado por turma.
  select p_recurso in ('calendario', 'parametros', 'atividades_globais', 'auditoria')
      or (p_recurso = 'cronograma' and p_acao = 'editar');
$$;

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
  if coalesce(v_permitido, false) and app.efeito_fora_da_turma(p_recurso, p_acao) and app.so_ead() then
    return false;
  end if;

  return coalesce(v_permitido, false);
end;
$function$;

create or replace function app.cursos_do_usuario()
returns setof uuid
language plpgsql stable security definer set search_path to 'pg_catalog', 'public'
as $$
declare
  v_usuario uuid                  := app.usuario_atual();
  v_perfil  public.perfil_usuario := app.perfil_atual();
  v_so_ead  boolean               := app.so_ead();
  v_escopo  public.escopo_curso;
begin
  if v_usuario is null or v_perfil is null then
    return;                       -- conjunto vazio: nenhum curso alcançado
  end if;

  -- 1. Encarregado de Curso: restrito ao(s) curso(s) sob coordenação (N:N).
  if v_perfil = 'encarregado_curso' then
    return query
      select uc.curso_id
        from public.usuario_curso uc
       where uc.usuario_id = v_usuario
         and uc.status = 'ativo'
         and (not v_so_ead or app.curso_tem_ead(uc.curso_id));
    return;
  end if;

  -- 2. Escopo EAD/semipresencial, em qualquer outro perfil (Bloco 25). A modalidade é da TURMA (RN-MAT-04).
  if v_so_ead then
    return query select c.id from public.cursos c where app.curso_tem_ead(c.id);
    return;
  end if;

  -- 3. Operador: recorte pela classificação do curso.
  if v_perfil = 'operador' then
    select u.escopo_curso into v_escopo from public.usuarios u where u.id = v_usuario;
    return query
      select c.id from public.cursos c
       where v_escopo is null or v_escopo = 'geral' or c.classificacao = v_escopo;
    return;
  end if;

  -- 4. Perfis de alcance institucional total.
  -- ⚠️ SEM `c.status = 'ativo'` (FR-017.1, 18/09/2026): desativar tira de oferta, não de vista.
  -- Os dois da Divisão de EAD NÃO estão aqui: sem o escopo deles (que o CHECK exige), não alcançam nada.
  if v_perfil in ('admin', 'chefe_departamento_ensino', 'visualizacao',
                  'encarregado_administracao_academica', 'ajudante_administracao_academica',
                  'encarregado_orientacao_pedagogica',  'ajudante_orientacao_pedagogica') then
    return query select c.id from public.cursos c;
  end if;
end;
$$;

create function app.curso_tem_ead(p_curso_id uuid)
returns boolean
language sql stable security definer set search_path to 'pg_catalog', 'public'
as $$
  select exists (select 1 from public.cursos c
                  where c.id = p_curso_id and c.modalidade in ('ead', 'semipresencial'))
      or exists (select 1 from public.turmas t
                  where t.curso_id = p_curso_id and t.modalidade in ('ead', 'semipresencial'));
$$;

create or replace function app.alcanca_curso(p_curso_id uuid)
returns boolean
language sql stable security definer set search_path to 'pg_catalog', 'public'
as $$
  -- NULL de entrada devolve falso, não NULL.
  -- ⚠️ É A PERGUNTA DA ESCRITA (Bloco 25): para quem é restrito a EAD, o curso com turma presencial não se altera.
  --    A LEITURA pergunta por `app.cursos_alcancados()`.
  select p_curso_id is not null
     and exists (select 1 from app.cursos_do_usuario() c where c = p_curso_id)
     and (not app.so_ead()
          or not exists (select 1 from public.turmas t
                          where t.curso_id = p_curso_id and t.modalidade = 'presencial'));
$$;

create or replace function app.turmas_alcancadas()
returns uuid[]
language sql stable security definer set search_path to 'pg_catalog', 'public'
as $$
  -- O mesmo que `app.usuario_ve_turma(id)` responde, turma a turma, de uma vez (Bloco 21).
  select coalesce(array_agg(t.id), '{}'::uuid[])
    from public.turmas t
   where t.curso_id = any (app.cursos_alcancados())
     and (not (select app.so_ead()) or t.modalidade in ('ead', 'semipresencial'));
$$;

create function app.usuario_ve_turma(p_turma_id uuid)
returns boolean
language sql stable security definer set search_path to 'pg_catalog', 'public'
as $$
  -- Turma nula ou inexistente: FALSO. Quem trata «sem turma» como global é `app.alcanca_turma`.
  select exists (select 1 from public.turmas t
                  where t.id = p_turma_id
                    and t.curso_id = any (app.cursos_alcancados())
                    and app.modalidade_no_escopo(t.modalidade));
$$;
comment on function app.usuario_ve_turma(uuid) is
  'A pessoa vê esta turma? Curso alcançado e modalidade dentro do escopo da conta (Bloco 25, spec 041).';

create or replace function app.alcanca_turma(p_turma_id uuid)
returns boolean
language sql stable security definer set search_path to 'pg_catalog', 'public'
as $$
  -- Sem turma é evento de escopo global: alcança todos.
  select p_turma_id is null or app.usuario_ve_turma(p_turma_id);
$$;

create function app.disciplinas_alcancadas()
returns uuid[]
language sql stable security definer set search_path to 'pg_catalog', 'public'
as $$
  select coalesce(array_agg(d.id), '{}'::uuid[])
    from public.disciplinas d
   where d.curso_id = any (app.cursos_alcancados());
$$;

-- ⚠️ FERIADO SEM LIGAÇÃO ATIVA VALE PARA TODAS AS TURMAS. Esconder só a ligação faria o feriado que é de uma turma
--    presencial virar, para o usuário EAD, feriado geral — e tirar dia útil das turmas dele. Por isso sai o feriado.
create function app.feriados_fora_do_alcance()
returns uuid[]
language sql stable security definer set search_path to 'pg_catalog', 'public'
as $$
  select coalesce(array_agg(x.feriado_id), '{}'::uuid[])
    from (select ft.feriado_id
            from public.feriado_turma ft
           where ft.status = 'ativo' and app.so_ead()
           group by ft.feriado_id
          having not bool_or(ft.turma_id = any (app.turmas_alcancadas()))) x;
$$;

create function app.apoinst_eventos_fora_do_alcance()
returns uuid[]
language sql stable security definer set search_path to 'pg_catalog', 'public'
as $$
  select coalesce(array_agg(x.evento_id), '{}'::uuid[])
    from (select et.evento_id
            from public.apoinst_eventos_turmas et
           where et.status = 'ativo' and app.so_ead()
           group by et.evento_id
          having not bool_or(et.turma_id = any (app.turmas_alcancadas()))) x;
$$;

revoke all on function app.so_ead(), app.modalidade_no_escopo(public.modalidade_ensino), app.efeito_fora_da_turma(text, text),
  app.curso_tem_ead(uuid), app.usuario_ve_turma(uuid), app.disciplinas_alcancadas(), app.feriados_fora_do_alcance(),
  app.apoinst_eventos_fora_do_alcance() from public, anon;
-- `efeito_fora_da_turma` e `curso_tem_ead` só são chamadas por função de dono: ninguém mais precisa delas.
grant execute on function app.so_ead(), app.modalidade_no_escopo(public.modalidade_ensino), app.usuario_ve_turma(uuid),
  app.disciplinas_alcancadas(), app.feriados_fora_do_alcance(), app.apoinst_eventos_fora_do_alcance() to authenticated;

-- =====================================================================================================
-- PARTE B — as funções de dono que perguntavam pelo CURSO e respondiam sobre a TURMA
-- (corpo igual ao anterior; muda só a pergunta do alcance, marcada em cada uma)
-- =====================================================================================================

create or replace function app.contagens_da_turma(p_turma_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare
  v_linhas uuid[];
  v_aval   uuid[];
  v_apo    uuid[];
begin
  if not exists (select 1 from public.turmas t where t.id = p_turma_id and app.usuario_ve_turma(t.id)) then
    raise exception 'turma inexistente ou fora do escopo' using errcode = 'P0002';
  end if;
  select array_agg(td.id) into v_linhas from public.turma_disciplina td where td.turma_id = p_turma_id;
  select array_agg(a.id) into v_aval from public.avaliacoes a where a.turma_id = p_turma_id;
  select array_agg(a.id) into v_apo from public.apoinst_planejadas a where a.turma_id = p_turma_id;
  return jsonb_build_object(
    'semanas_do_dsa',   (select count(distinct (e.ano, e.semana)) from public.dsa_eventos_da_semana e where e.turma_id = p_turma_id),
    'eventos_do_dsa',   (select count(*) from public.dsa_eventos_da_semana e where e.turma_id = p_turma_id),
    'regimes_da_semana',(select count(*) from public.dsa_regime_da_semana r where r.turma_id = p_turma_id),
    'aulas',            (select count(*) from public.registros_aula r where r.turma_id = p_turma_id),
    'avaliacoes',       coalesce(cardinality(v_aval), 0),
    'sessoes',          (select count(*) from public.sessoes_de_aplicacao s where s.avaliacao_id = any (coalesce(v_aval, '{}'))
                                                                              or s.juntada_de_avaliacao_id = any (coalesce(v_aval, '{}'))),
    'vistas',           (select count(*) from public.vistas_de_avaliacao v where v.avaliacao_id = any (coalesce(v_aval, '{}'))),
    'ajustes_de_avaliacao', (select count(*) from public.ajustes_de_avaliacao j where j.turma_id = p_turma_id),
    'arquivo_v1',       (select count(*) from public.arquivo_avaliacoes_v1 x where x.avaliacao_destino_id = any (coalesce(v_aval, '{}'))),
    'atividades',       (select count(*) from public.atividades_nao_letivas a where a.turma_id = p_turma_id),
    'apoinst',          coalesce(cardinality(v_apo), 0),
    'apoinst_eventos',  (select count(*) from public.apoinst_eventos_turmas x where x.turma_id = p_turma_id),
    'marcacoes',        (select count(*) from public.marcacoes_de_atividade m where m.turma_id = p_turma_id),
    'ta_fora_do_dsa',   (select count(*) from public.ta_fora_do_dsa x where x.turma_id = p_turma_id),
    'designacoes',      (select count(*) from public.turma_disciplina_instrutor x where x.turma_disciplina_id = any (coalesce(v_linhas, '{}'))),
    'rateio',           (select count(*) from public.turma_disciplina_unidade x where x.turma_disciplina_id = any (coalesce(v_linhas, '{}'))),
    'linhas_da_grade',  coalesce(cardinality(v_linhas), 0),
    'avaliacoes_do_curriculo_por_turma', (select count(*) from public.avaliacoes_curriculo_turma x where x.turma_id = p_turma_id),
    'cronograma_linhas',(select count(*) from public.cronograma_linhas x where x.turma_id = p_turma_id),
    'cronograma_celulas',(select count(*) from public.cronograma_celulas x where x.turma_id = p_turma_id),
    'cronograma_pendencias',(select count(*) from public.cronograma_pendencias x where x.turma_id = p_turma_id),
    'alocacoes',        (select count(*) from public.alocacoes_de_sala x where x.turma_id = p_turma_id),
    'dias_parados',     (select count(*) from public.dias_parados x where x.turma_id = p_turma_id),
    'feriados_da_turma',(select count(*) from public.feriado_turma x where x.turma_id = p_turma_id),
    'vigencias_de_regime',(select count(*) from public.turma_regime_vigencia x where x.turma_id = p_turma_id),
    'previstos_proens', (select count(*) from public.previstos_proens_turma x where x.turma_id = p_turma_id),
    'planejamento_anual',(select count(*) from public.planejamento_anual x where x.turma_prevista_id = p_turma_id),
    'trocas_de_situacao',(select count(*) from public.turma_trocas_de_situacao x where x.turma_id = p_turma_id),
    'arquivamentos',    (select count(*) from public.turma_arquivamentos x where x.turma_id = p_turma_id)
  );
end;
$function$;

create or replace function app.excluir_turma(p_turma_id uuid, p_codigo_confirmacao text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare
  v_codigo       text;
  v_curso_id     uuid;
  v_turma        jsonb;
  v_impedimentos text[];
  v_linhas       uuid[];
  v_retrato      jsonb;
  v_quem         uuid := auth.uid();
  v_apagadas     integer;
begin
  if not coalesce(app.pode('turmas', 'criar'), false) then
    raise exception 'exclusao de turma restrita a quem pode criar turma' using errcode = '42501';
  end if;
  if v_quem is null then
    raise exception 'exclusao exige sessao' using errcode = '42501';
  end if;

  select t.codigo, t.curso_id, to_jsonb(t) into v_codigo, v_curso_id, v_turma
    from public.turmas t where t.id = p_turma_id
     for update;
  if not found then
    raise exception 'turma inexistente' using errcode = 'P0002';
  end if;
  if app.usuario_ve_turma(p_turma_id) is not true then
    raise exception 'turma fora do escopo' using errcode = '42501';
  end if;
  if p_codigo_confirmacao is null or btrim(p_codigo_confirmacao) <> v_codigo then
    raise exception 'o codigo digitado nao confere com o da turma'
      using errcode = '22023', hint = 'codigo_nao_confere';
  end if;

  v_impedimentos := app.registros_da_turma(p_turma_id);
  if cardinality(v_impedimentos) > 0 then
    raise exception 'turma_com_historico: %', array_to_string(v_impedimentos, ', ')
      using errcode = '23503',
            hint = 'registro_com_historico',
            detail = jsonb_build_object('impedimentos', to_jsonb(v_impedimentos))::text;
  end if;

  select array_agg(td.id) into v_linhas from public.turma_disciplina td where td.turma_id = p_turma_id;

  -- ⚠️ O retrato leva a turma E a estrutura que sai com ela: sem as linhas da grade, as
  --    atribuicoes e o rateio, reconstituir a turma dependeria da memoria de alguem.
  v_retrato := jsonb_build_object(
    'turma', v_turma,
    'linhas_da_grade', coalesce((select jsonb_agg(to_jsonb(td) order by td.codigo)
                                   from public.turma_disciplina td where td.turma_id = p_turma_id),
                                '[]'::jsonb),
    'atribuicoes', coalesce((select jsonb_agg(to_jsonb(tdi) order by tdi.codigo)
                               from public.turma_disciplina_instrutor tdi
                              where tdi.turma_disciplina_id = any (v_linhas)), '[]'::jsonb),
    'rateio', coalesce((select jsonb_agg(to_jsonb(tdu) order by tdu.codigo)
                          from public.turma_disciplina_unidade tdu
                         where tdu.turma_disciplina_id = any (v_linhas)), '[]'::jsonb),
    'ligacoes_inativas_de_feriado', coalesce((select jsonb_agg(to_jsonb(ft) order by ft.feriado_id)
                                                from public.feriado_turma ft
                                               where ft.turma_id = p_turma_id), '[]'::jsonb));

  -- ⚠️ O rastro vai ANTES do DELETE, na mesma transacao: num rollback os dois somem juntos.
  insert into public.exclusoes_registradas (tabela, registro_id, registro_codigo, retrato, excluido_por)
  values ('turmas', p_turma_id, v_codigo, v_retrato, v_quem);

  delete from public.turma_disciplina_unidade tdu where tdu.turma_disciplina_id = any (v_linhas);
  delete from public.turma_disciplina_instrutor tdi where tdi.turma_disciplina_id = any (v_linhas);
  delete from public.turma_disciplina td where td.turma_id = p_turma_id;
  -- So as inativas: a ativa e impedimento (alargaria o feriado para todas as turmas).
  delete from public.feriado_turma ft where ft.turma_id = p_turma_id and ft.status <> 'ativo';
  delete from public.turmas t where t.id = p_turma_id;
  get diagnostics v_apagadas = row_count;
  if v_apagadas <> 1 then
    raise exception 'a exclusao nao alcancou a turma' using errcode = '42501';
  end if;

  return jsonb_build_object('id', p_turma_id, 'codigo', v_codigo, 'excluido_em', now());
end;
$function$;

create or replace function app.impedimentos_de_exclusao_da_turma(p_turma_id uuid)
 RETURNS text[]
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare
  v_curso_id uuid;
begin
  if not coalesce(app.pode('turmas', 'criar'), false) then
    raise exception 'exclusao de turma restrita a quem pode criar turma' using errcode = '42501';
  end if;

  select t.curso_id into v_curso_id from public.turmas t where t.id = p_turma_id;
  if not found then
    raise exception 'turma inexistente' using errcode = 'P0002';
  end if;
  if app.usuario_ve_turma(p_turma_id) is not true then
    raise exception 'turma fora do escopo' using errcode = '42501';
  end if;

  return app.registros_da_turma(p_turma_id);
end;
$function$;

create or replace function app.impedimentos_de_exclusao_das_turmas(p_turmas uuid[])
 RETURNS TABLE(registro_id uuid, impedimentos text[])
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
begin
  if not coalesce(app.pode('turmas', 'criar'), false) then
    raise exception 'exclusao de turma restrita a quem pode criar turma' using errcode = '42501';
  end if;

  return query
    select t.id, app.registros_da_turma(t.id)
      from public.turmas t
     where t.id = any (p_turmas)
       and app.usuario_ve_turma(t.id);
end;
$function$;

create or replace function app.lancamentos_que_travam_vigencia(p_vigencia_id uuid, p_desde date)
 RETURNS TABLE(tipo text, data date, turma text, atividade text, total bigint, ponta_ausente text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
  with v as (
    select curso_id from public.curso_regime_historico where id = p_vigencia_id
  ),
  achados (a_tipo, a_data, a_turma, a_atividade, a_ponta) as (
    -- ⚠️ A LISTA E A GARANTIA, E ELA ENVELHECE (FR-021.2). Toda tabela nova que passe a depender do
    --    regime entra AQUI, na mesma migration que a cria.
    -- ⚠️ SO O LANCAMENTO ATIVO TRAVA (emenda de 06/10/2026); a avaliacao viva pela LISTA POSITIVA (spec 014).
    select 'aula'::text, r.data, t.codigo, null::text, null::text
      from public.registros_aula r
      join v on v.curso_id = r.curso_id
      left join public.turmas t on t.id = r.turma_id
     where r.data >= p_desde
       and r.status = 'ativo' and r.salvo
    union all
    select 'avaliacao', a.data_avaliacao, t.codigo, null, null
      from public.avaliacoes a
      join v on v.curso_id = a.curso_id
      left join public.turmas t on t.id = a.turma_id
     where a.data_avaliacao >= p_desde
       and a.status in ('pendente', 'em_andamento', 'concluida', 'atrasada') and a.salvo
    union all
    -- Spec 014 (RN-AV-12, 16/10/2026): a sessao 2..N da aplicacao, com horario proprio.
    select 'sessao_de_aplicacao', p.data, t.codigo, null, null
      from public.sessoes_de_aplicacao p
      join public.avaliacoes a on a.id = p.avaliacao_id
      join v on v.curso_id = a.curso_id
      left join public.turmas t on t.id = a.turma_id
     where p.data >= p_desde
       and p.status = 'ativo' and p.salvo
       and a.status in ('pendente', 'em_andamento', 'concluida', 'atrasada')
    union all
    -- Spec 014 (R-5): a vista pelas SESSOES, cada uma com horario proprio.
    select 'vista_de_prova', s.data, t.codigo, null, null
      from public.vistas_de_avaliacao s
      join public.avaliacoes a on a.id = s.avaliacao_id
      join v on v.curso_id = a.curso_id
      left join public.turmas t on t.id = a.turma_id
     where s.data >= p_desde
       and s.status = 'ativo' and s.salvo
       and a.status in ('pendente', 'em_andamento', 'concluida', 'atrasada')
    union all
    select 'atividade', n.data, t.codigo, n.descricao, null
      from public.atividades_nao_letivas n
      join public.turmas t on t.id = n.turma_id
      join v on v.curso_id = t.curso_id
     where n.data >= p_desde
       and n.status = 'ativo' and n.salvo
    union all
    select 'atividade_global', n.data, t.codigo, n.descricao, t.ponta
      from public.atividades_nao_letivas n
      cross join lateral (
        select tu.codigo,
               case when tu.data_inicio is not null and tu.data_termino is null then 'termino'
                    when tu.data_inicio is null and tu.data_termino is not null then 'inicio' end as ponta
          from public.turmas tu
          join v on v.curso_id = tu.curso_id
         where (tu.data_inicio is not null and tu.data_termino is not null
                and n.data between tu.data_inicio and tu.data_termino)
            or (tu.data_inicio is not null and tu.data_termino is null and n.data >= tu.data_inicio)
            or (tu.data_inicio is null and tu.data_termino is not null and n.data <= tu.data_termino)
         order by tu.codigo
         limit 1
      ) t
     where n.turma_id is null and n.data >= p_desde
       and n.status = 'ativo' and n.salvo
  )
  -- Bloco 25: a trava continua valendo, mas a mensagem não nomeia turma de curso que a pessoa não alcança.
  select a.a_tipo, a.a_data,
         case when s.omite then null else a.a_turma end,
         case when s.omite then null else a.a_atividade end,
         count(*) over () as total, a.a_ponta
    from achados a
   cross join (select app.so_ead() and not exists (select 1 from v where app.alcanca_curso(v.curso_id)) as omite) s
   order by a.a_data, a.a_tipo
   limit 1;
$function$;

create or replace function app.impacto_da_exclusao_do_feriado(p_feriado_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare
  v_data    date;
  v_status  text;
  v_impacto text;
  v_todas   boolean;
  v_ano     smallint;
  v_semana  smallint;
  v_turmas  jsonb;
  v_globais integer;
begin
  -- Bloco 25: o impacto lista TODAS as turmas; o Admin de escopo EAD não o lê nem exclui linha do calendário.
  if coalesce(app.eh_admin(), false) is not true or app.so_ead() then
    raise exception 'exclusao no calendario restrita ao Admin' using errcode = '42501';
  end if;
  select f.data, f.status::text, f.impacto::text into v_data, v_status, v_impacto
    from public.feriados f
   where f.id = p_feriado_id and f.excluido_em is null;
  if not found then
    raise exception 'linha do calendario inexistente' using errcode = 'P0002';
  end if;
  select s.ano, s.semana into v_ano, v_semana from app.semana_iso(v_data) s;
  v_todas := not exists (select 1 from public.feriado_turma ft
                          where ft.feriado_id = p_feriado_id and ft.status = 'ativo');

  with alcancadas as (
    select t.id, t.codigo, t.ano_letivo, t.status::text as status, t.data_inicio, t.data_termino,
           c.codigo as curso_codigo, c.classificacao::text as curso_classificacao, c.duracao_semanas,
           (t.status in ('ativa', 'planejada')
            and t.modalidade <> 'ead'
            and v_data between t.data_inicio and t.data_termino
            and (t.modalidade <> 'semipresencial'
                 or t.inicio_etapa_presencial is null
                 or t.termino_etapa_presencial is null
                 or v_data between t.inicio_etapa_presencial and t.termino_etapa_presencial)
            and not exists (select 1 from public.vw_turmas_arquivadas a where a.turma_id = t.id)) as no_periodo
      from public.turmas t
      join public.cursos c on c.id = t.curso_id
     where v_todas
        or t.id in (select ft.turma_id from public.feriado_turma ft
                     where ft.feriado_id = p_feriado_id and ft.status = 'ativo')
  ), contadas as (
    select a.*,
           (select count(*) from public.registros_aula r
             where r.turma_id = a.id and r.data = v_data and r.salvo and r.status = 'ativo')::int as aulas,
           (select count(*) from public.atividades_nao_letivas x
             where x.turma_id = a.id and x.data = v_data and x.salvo and x.status = 'ativo')::int as atividades,
           (select count(*) from (
              select 1 from public.avaliacoes av
               where av.turma_id = a.id and av.data_avaliacao = v_data and av.salvo
                 and av.status in ('pendente', 'em_andamento', 'concluida', 'atrasada')
              union all
              select 1 from public.sessoes_de_aplicacao s
                join public.avaliacoes av on av.id = s.avaliacao_id
               where av.turma_id = a.id and s.data = v_data and s.salvo and s.status = 'ativo'
                 and av.status in ('pendente', 'em_andamento', 'concluida', 'atrasada')
              union all
              select 1 from public.vistas_de_avaliacao w
                join public.avaliacoes av on av.id = w.avaliacao_id
               where av.turma_id = a.id and w.data = v_data and w.salvo and w.status = 'ativo'
                 and av.status in ('pendente', 'em_andamento', 'concluida', 'atrasada')) y)::int as avaliacoes,
           (select max(e.numero) from public.dsa_eventos_da_semana e
             where e.turma_id = a.id and e.ano = v_ano and e.semana = v_semana
               and e.tipo in ('publicado', 'alteracao_publicada'))::int as versao_publicada
      from alcancadas a
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'turma_id', c.id,
           'codigo', c.codigo,
           'ano', c.ano_letivo,
           'curso_codigo', c.curso_codigo,
           'curso_classificacao', c.curso_classificacao,
           'duracao_semanas', c.duracao_semanas,
           'data_inicio', c.data_inicio,
           'data_termino', c.data_termino,
           'aulas', c.aulas,
           'atividades', c.atividades,
           'avaliacoes', c.avaliacoes,
           'versao_publicada', c.versao_publicada) order by c.codigo), '[]'::jsonb)
    into v_turmas
    from contadas c
   where c.no_periodo or c.aulas + c.atividades + c.avaliacoes > 0 or c.versao_publicada is not null;

  select count(*)::int into v_globais
    from public.atividades_nao_letivas x
   where x.turma_id is null and x.data = v_data and x.salvo and x.status = 'ativo';

  return jsonb_build_object(
    'data', v_data,
    'situacao', v_status,
    'impacto', v_impacto,
    'todas', v_todas,
    'ano_iso', v_ano,
    'semana_iso', v_semana,
    'atividades_globais', v_globais,
    'turmas', v_turmas);
end;
$function$;

-- =====================================================================================================
-- PARTE C — as policies
-- =====================================================================================================

-- ⚠️ `turmas` TESTA AS COLUNAS DA PRÓPRIA LINHA, e não `id = any (turmas_alcancadas())`: função STABLE não enxerga a
--    linha recém-inserida, e o `INSERT … RETURNING` seria recusado (gotcha 4.1).
drop policy turmas_ler on public.turmas;
create policy turmas_ler on public.turmas for select to authenticated using (
  (select app.pode('turmas', 'ler'))
  and coalesce(curso_id = any ((select app.cursos_alcancados())::uuid[]), false)
  and (not (select app.so_ead()) or modalidade in ('ead', 'semipresencial')));

drop policy turmas_criar on public.turmas;
create policy turmas_criar on public.turmas for insert to authenticated with check (
  app.pode('turmas', 'criar')
  and coalesce(curso_id = any (app.cursos_alcancados()), false)
  and app.modalidade_no_escopo(modalidade)
  and app.curso_em_oferta(curso_id));

drop policy turmas_editar on public.turmas;
create policy turmas_editar on public.turmas for update to authenticated
  using (app.pode('turmas', 'editar')
         and coalesce(curso_id = any (app.cursos_alcancados()), false)
         and app.modalidade_no_escopo(modalidade)
         and app.curso_em_oferta(curso_id))
  with check (app.pode('turmas', 'editar')
         and coalesce(curso_id = any (app.cursos_alcancados()), false)
         and app.modalidade_no_escopo(modalidade)
         and app.curso_em_oferta(curso_id));

-- Curso novo nasce dentro do escopo; e o curso sem turma não é levado para fora dele.
drop policy cursos_criar on public.cursos;
create policy cursos_criar on public.cursos for insert to authenticated with check (
  app.pode('cursos', 'criar') and status = 'ativo' and app.modalidade_no_escopo(modalidade));

drop policy cursos_editar on public.cursos;
create policy cursos_editar on public.cursos for update to authenticated
  using (app.pode('cursos', 'editar') and app.alcanca_curso(id))
  with check (app.pode('cursos', 'editar') and app.alcanca_curso(id)
              and (app.modalidade_no_escopo(modalidade)
                   or exists (select 1 from public.turmas t where t.curso_id = cursos.id)));

drop policy feriados_ler on public.feriados;
create policy feriados_ler on public.feriados for select to authenticated using (
  (select app.usuario_atual()) is not null
  and not (id = any ((select app.feriados_fora_do_alcance())::uuid[])));

drop policy feriado_turma_ler on public.feriado_turma;
create policy feriado_turma_ler on public.feriado_turma for select to authenticated using (
  (select app.usuario_atual()) is not null
  and (not (select app.so_ead()) or turma_id = any ((select app.turmas_alcancadas())::uuid[])));

drop policy apoinst_eventos_ler on public.apoinst_eventos;
create policy apoinst_eventos_ler on public.apoinst_eventos for select to authenticated using (
  coalesce((select app.pode('atividades_nao_letivas', 'ler')), false)
  and not (id = any ((select app.apoinst_eventos_fora_do_alcance())::uuid[])));

drop policy apoinst_eventos_editar on public.apoinst_eventos;
create policy apoinst_eventos_editar on public.apoinst_eventos for update to authenticated
  using (coalesce(app.pode('apoinst_eventos', 'editar'), false)
         and not (id = any ((select app.apoinst_eventos_fora_do_alcance())::uuid[])))
  with check (coalesce(app.pode('apoinst_eventos', 'editar'), false)
         and not (id = any ((select app.apoinst_eventos_fora_do_alcance())::uuid[])));

drop policy instrutor_disciplina_ler on public.instrutor_disciplina;
create policy instrutor_disciplina_ler on public.instrutor_disciplina for select to authenticated using (
  (select app.pode('instrutores', 'ler'))
  and (not (select app.so_ead()) or disciplina_id = any ((select app.disciplinas_alcancadas())::uuid[])));

drop policy planejamento_anual_ler on public.planejamento_anual;
create policy planejamento_anual_ler on public.planejamento_anual for select to authenticated using (
  (select app.pode('planejamento_anual', 'ler'))
  and coalesce(curso_id = any ((select app.cursos_alcancados())::uuid[]), false)
  and (not (select app.so_ead()) or turma_prevista_id is null
       or turma_prevista_id = any ((select app.turmas_alcancadas())::uuid[])));

drop policy avaliacoes_curriculo_arbitragens_ler on public.avaliacoes_curriculo_arbitragens;
create policy avaliacoes_curriculo_arbitragens_ler on public.avaliacoes_curriculo_arbitragens for select to authenticated
  using ((select app.pode('disciplinas', 'ler'))
         and coalesce(curso_id = any ((select app.cursos_alcancados())::uuid[]), false)
         and (not (select app.so_ead()) or turma_id is null
              or turma_id = any ((select app.turmas_alcancadas())::uuid[])));

-- =====================================================================================================
-- PARTE C.1 — as duas leituras da tela que a RLS, sozinha, deixaria erradas para quem é restrito
-- =====================================================================================================

-- A sala ocupada por turma que a pessoa não vê continua OCUPADA: sem isto a «Disponibilidade das salas» a daria por
-- livre. Sai só a sala e o período, nunca a turma, como já faz `conflitos_da_semana` (D-6 da spec 041).
create function public.ocupacao_de_salas_fora_do_alcance(p_ano integer)
returns table (sala_id uuid, inicio date, fim date)
language sql stable security definer set search_path to 'pg_catalog', 'public'
as $$
  select a.sala_id, a.inicio, a.fim
    from public.alocacoes_de_sala a
    join public.turmas t on t.id = a.turma_id
   where (select app.so_ead())
     and coalesce((select app.pode('cronograma', 'ler')), false)
     and t.ano_letivo = p_ano
     and a.status = 'ativo'
     and not (a.turma_id = any ((select app.turmas_alcancadas())::uuid[]));
$$;
comment on function public.ocupacao_de_salas_fora_do_alcance(integer) is
  'Sala e período ocupados por turma fora do escopo EAD da pessoa, sem dizer a turma. Vazio para quem não é restrito.';

-- O que a matriz concede ao perfil e `app.pode()` nega pelo escopo: a tela desconta, e não oferece o que falharia.
create function public.permissoes_negadas_pelo_escopo()
returns table (recurso text, acao text)
language sql stable security definer set search_path to 'pg_catalog', 'public'
as $$
  select p.recurso, p.acao
    from public.perfil_permissao p
   where (select app.so_ead())
     and p.perfil = (select app.perfil_atual())
     and p.permitido
     and app.efeito_fora_da_turma(p.recurso, p.acao);
$$;
comment on function public.permissoes_negadas_pelo_escopo() is
  'Permissões do perfil da sessão que o escopo EAD retira. Vazio para quem não é restrito (Bloco 25, spec 041).';

revoke all on function public.ocupacao_de_salas_fora_do_alcance(integer), public.permissoes_negadas_pelo_escopo()
  from public, anon;
grant execute on function public.ocupacao_de_salas_fora_do_alcance(integer), public.permissoes_negadas_pelo_escopo()
  to authenticated;

-- =====================================================================================================
-- PARTE D — a matriz dos dois perfis, espelhada da Divisão de Administração Acadêmica
-- =====================================================================================================

insert into public.perfil_permissao (perfil, recurso, acao, permitido, observacao)
select case p.perfil when 'operador' then 'operador_ensino_a_distancia'
                     else 'encarregado_ensino_a_distancia' end::public.perfil_usuario,
       p.recurso, p.acao,
       p.permitido and not app.efeito_fora_da_turma(p.recurso, p.acao),
       'Bloco 25 (spec 041): espelho de ' || p.perfil::text
         || case when p.permitido and app.efeito_fora_da_turma(p.recurso, p.acao)
                 then '; negado porque alcança turma fora de EAD/semipresencial' else '' end
  from public.perfil_permissao p
 where p.perfil in ('encarregado_administracao_academica', 'operador')
on conflict (perfil, recurso, acao) do nothing;
