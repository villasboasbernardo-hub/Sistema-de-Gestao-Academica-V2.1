-- =====================================================================================================
-- Bloco 28 (spec 044), itens 16 e 17 — ALTERA PERMISSÃO E FUNÇÃO
-- Data local do responsável: 16/12/2026.
--
-- ⚠️ PORTÃO 9.4: muda a matriz e o resultado de duas funções em uso. Não vai ao remoto sem o "aprovado" de Bernardo Villas
--    Boas. Desenho, efeito e reversão: `specs/044-…/banco.md` §3.
--
-- ITEM 16 — habilitar um instrutor já cadastrado a partir da turma. Recurso novo `habilitacao_pela_turma:criar`, e uma função
--   que habilita em todas as versões da disciplina no curso E põe na turma, na mesma transação: ou as duas, ou nenhuma.
--   O Operador e o Operador de EAD não ganham `instrutores:editar`.
-- ITEM 17 — a disciplina que nasce (à mão ou na cópia do currículo) herda quem é habilitado na mesma disciplina do curso.
-- =====================================================================================================

-- ── 1. a matriz ──
insert into public.perfil_permissao (perfil, recurso, acao, permitido, observacao)
select p, 'habilitacao_pela_turma', 'criar',
       p in ('admin', 'encarregado_administracao_academica', 'ajudante_administracao_academica', 'operador',
             'encarregado_ensino_a_distancia', 'operador_ensino_a_distancia'),
       'Spec 044, item 16: habilita um instrutor já cadastrado ao pô-lo na turma. Não edita a ficha do instrutor.'
  from unnest(enum_range(null::public.perfil_usuario)) as p
on conflict (perfil, recurso, acao) do update set permitido = excluded.permitido, observacao = excluded.observacao;

-- ── 2. a herança (item 17) ──
create function app.herdar_habilitacoes(p_disciplina_id uuid)
returns integer
language plpgsql security definer set search_path to 'pg_catalog', 'public'
as $$
declare
  v_feitas integer;
  v_curso  uuid := (select d.curso_id from public.disciplinas d where d.id = p_disciplina_id);
begin
  -- A função escreve sem a RLS: o porteiro é este, o mesmo de quem cria a disciplina ou copia o currículo.
  if coalesce((app.pode('disciplinas', 'criar') or app.pode('cursos', 'editar')) and app.alcanca_curso(v_curso), false)
     is not true then
    raise exception 'o seu perfil nao cria disciplina neste curso' using errcode = '42501';
  end if;
  -- Só soma, e só para quem nunca teve vínculo com ela: não reativa o que alguém tirou.
  insert into public.instrutor_disciplina (instrutor_id, disciplina_id, modo_atribuicao)
  select distinct on (v.instrutor_id) v.instrutor_id, p_disciplina_id, v.modo_atribuicao
    from app.versoes_da_disciplina(p_disciplina_id) as o(id)
    join public.instrutor_disciplina v on v.disciplina_id = o.id and v.status = 'ativo'
    join public.disciplinas d on d.id = o.id
    join public.curriculos c on c.id = d.curriculo_id and c.status = 'ativo'
   where o.id <> p_disciplina_id
     and not exists (select 1 from public.instrutor_disciplina j
                      where j.instrutor_id = v.instrutor_id and j.disciplina_id = p_disciplina_id)
   order by v.instrutor_id, c.versao desc;
  get diagnostics v_feitas = row_count;
  return v_feitas;
end;
$$;
revoke all on function app.herdar_habilitacoes(uuid) from public, anon;
-- `app.criar_disciplina` roda com os direitos de quem cria e chama esta: o grant fica, e quem recusa é o porteiro dela.
grant execute on function app.herdar_habilitacoes(uuid) to authenticated;

CREATE OR REPLACE FUNCTION app.criar_disciplina(p_disciplina jsonb)
 RETURNS disciplinas
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare
  v_id         uuid := gen_random_uuid();
  v_curso_id   uuid := (p_disciplina ->> 'curso_id')::uuid;
  v_disciplina public.disciplinas;
begin
  insert into public.disciplinas (
    id, curso_id, curriculo_id, cod_disciplina, nome_disciplina, carga_horaria_tempos,
    ordem_sugerida, modo_atribuicao_padrao, tecnica_ensino_sugerida, local_padrao,
    prioridade_alocacao_peso, previsao_inicio, previsao_termino)
  values (
    v_id, v_curso_id,
    (p_disciplina ->> 'curriculo_id')::uuid,
    p_disciplina ->> 'cod_disciplina',
    p_disciplina ->> 'nome_disciplina',
    (p_disciplina ->> 'carga_horaria_tempos')::integer,
    (p_disciplina ->> 'ordem_sugerida')::integer,
    coalesce((p_disciplina ->> 'modo_atribuicao_padrao')::public.modo_atribuicao, 'dividido'),
    p_disciplina ->> 'tecnica_ensino_sugerida',
    p_disciplina ->> 'local_padrao',
    (p_disciplina ->> 'prioridade_alocacao_peso')::integer,
    (p_disciplina ->> 'previsao_inicio')::date,
    (p_disciplina ->> 'previsao_termino')::date);
  perform app.nascer_disciplina_nas_turmas(v_id, v_curso_id);
  -- Spec 044, item 17: a mesma disciplina de outro currículo do curso já tem quem a ministre.
  perform app.herdar_habilitacoes(v_id);
  select * into v_disciplina from public.disciplinas where id = v_id;
  return v_disciplina;
end;
$function$;

CREATE OR REPLACE FUNCTION public.criar_curriculo(p_curso_id uuid, p_vigente_de date, p_descricao text, p_hoje date)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare
  v_origem    uuid;
  v_nova      uuid := gen_random_uuid();
  v_versao    smallint;
  v_mais_novo date;
begin
  if coalesce(app.pode('cursos', 'editar'), false) is not true
     or coalesce(app.alcanca_curso(p_curso_id), false) is not true
     or coalesce(app.curso_em_oferta(p_curso_id), false) is not true then
    raise exception 'O seu perfil não cria currículo neste curso.'
      using errcode = '42501', hint = 'curriculo_sem_permissao';
  end if;
  if p_vigente_de is null or p_hoje is null then
    raise exception 'Informe a partir de quando o currículo novo vale.'
      using errcode = '23502', hint = 'curriculo_sem_vigencia';
  end if;

  select max(c.vigente_de) into v_mais_novo
    from public.curriculos c where c.curso_id = p_curso_id and c.status = 'ativo';
  if v_mais_novo is not null and v_mais_novo > p_hoje then
    raise exception 'O curso já tem um currículo futuro (a partir de %): edite-o em vez de criar outro.',
                    to_char(v_mais_novo, 'DD/MM/YYYY')
      using errcode = '23514', hint = 'ja_ha_curriculo_futuro';
  end if;
  if v_mais_novo is not null and p_vigente_de <= v_mais_novo then
    raise exception 'O currículo novo tem de começar depois do mais novo que o curso já tem (a partir de %).',
                    to_char(v_mais_novo, 'DD/MM/YYYY')
      using errcode = '23514', hint = 'curriculo_antes_do_mais_novo';
  end if;

  v_origem := app.curriculo_vigente(p_curso_id, p_hoje);
  if v_origem is null then
    raise exception 'O curso não tem currículo vigente para copiar.'
      using errcode = '23514', hint = 'curriculo_sem_vigente';
  end if;

  select coalesce(max(c.versao), 0) + 1 into v_versao from public.curriculos c where c.curso_id = p_curso_id;

  insert into public.curriculos (id, curso_id, versao, vigente_de, descricao, proposito, duracao_semanas, duracao_dias,
                                 curriculo_modelo, copiada_de)
  select v_nova, p_curso_id, v_versao, p_vigente_de, nullif(btrim(p_descricao), ''), o.proposito, o.duracao_semanas,
         o.duracao_dias, o.curriculo_modelo, o.id
    from public.curriculos o where o.id = v_origem;

  drop table if exists pg_temp._mapa_disciplina, pg_temp._mapa_ue;
  create temporary table _mapa_disciplina on commit drop as
    select d.id as antiga, gen_random_uuid() as nova
      from public.disciplinas d
     where d.curriculo_id = v_origem and d.status = 'ativo';

  -- `semanas`, `ch_semanal` e `nome_normalizado` são GERADAS: vêm junto, sem ser copiadas.
  insert into public.disciplinas (
    id, curso_id, curriculo_id, linhagem_id, cod_disciplina, nome_disciplina, carga_horaria_tempos, ordem_sugerida,
    prioridade_alocacao_peso, previsao_inicio, previsao_termino, modo_atribuicao_padrao, tecnica_ensino_sugerida,
    local_padrao, sem_unidades_ensino, nome_no_dsa)
  select m.nova, d.curso_id, v_nova, d.linhagem_id, d.cod_disciplina, d.nome_disciplina, d.carga_horaria_tempos,
         d.ordem_sugerida, d.prioridade_alocacao_peso, d.previsao_inicio, d.previsao_termino,
         d.modo_atribuicao_padrao, d.tecnica_ensino_sugerida, d.local_padrao, d.sem_unidades_ensino, d.nome_no_dsa
    from _mapa_disciplina m join public.disciplinas d on d.id = m.antiga;

  create temporary table _mapa_ue on commit drop as
    select u.id as antiga, gen_random_uuid() as nova, m.nova as disciplina_nova
      from public.unidades_ensino u join _mapa_disciplina m on m.antiga = u.disciplina_id
     where u.status = 'ativo';

  insert into public.unidades_ensino (
    id, disciplina_id, curso_id, linhagem_id, numero_ue, topico, ch_prevista_tempos, tecnica_ensino_sugerida,
    fundamento_normativo)
  select mu.nova, mu.disciplina_nova, u.curso_id, u.linhagem_id, u.numero_ue, u.topico, u.ch_prevista_tempos,
         u.tecnica_ensino_sugerida, u.fundamento_normativo
    from _mapa_ue mu join public.unidades_ensino u on u.id = mu.antiga;

  insert into public.avaliacoes_curriculo (
    disciplina_id, curso_id, linhagem_id, ordem, instrumento_id, numero, unidade_ensino_id, origem_ue, ue_decidida_em,
    ues_abordadas, ta_aplicacao, origem_ta_aplicacao, ta_vista, origem_ta_vista, origem_item, fonte_arquivo,
    fonte_pagina)
  select m.nova, a.curso_id, a.linhagem_id, a.ordem, a.instrumento_id, a.numero, mu.nova, a.origem_ue,
         a.ue_decidida_em, a.ues_abordadas, a.ta_aplicacao, a.origem_ta_aplicacao, a.ta_vista, a.origem_ta_vista,
         a.origem_item, a.fonte_arquivo, a.fonte_pagina
    from public.avaliacoes_curriculo a
    join _mapa_disciplina m on m.antiga = a.disciplina_id
    left join _mapa_ue mu on mu.antiga = a.unidade_ensino_id
   where a.status = 'ativo';

  insert into public.limites_curriculo (curso_id, curriculo_id, categoria, tempos, fonte_arquivo, fonte_pagina)
  select l.curso_id, v_nova, l.categoria, l.tempos, l.fonte_arquivo, l.fonte_pagina
    from public.limites_curriculo l
   where l.curriculo_id = v_origem and l.status = 'ativo';

  insert into public.avaliacoes_planejadas (codigo, curso_id, curriculo_id, nome_disciplina, descricao_instrumentos,
                                            formula_mf, carater, observacoes)
  select a.codigo || '#C' || v_versao, a.curso_id, v_nova, a.nome_disciplina, a.descricao_instrumentos, a.formula_mf,
         a.carater, a.observacoes
    from public.avaliacoes_planejadas a
   where a.curriculo_id = v_origem and a.status = 'ativo';

  insert into public.instrutor_disciplina (instrutor_id, disciplina_id, modo_atribuicao)
  select v.instrutor_id, m.nova, v.modo_atribuicao
    from public.instrutor_disciplina v join _mapa_disciplina m on m.antiga = v.disciplina_id
   where v.status = 'ativo';
  -- Spec 044, item 17: e também quem é habilitado na mesma disciplina de outro currículo do curso.
  perform app.herdar_habilitacoes(m.nova) from _mapa_disciplina m;

  -- Emenda de 21/10/2026 à RC-1: os HORÁRIOS são do currículo — os regimes nomeados ativos, com a linhagem do original
  -- (a troca de currículo da turma leva o regime dela pelo correspondente).
  insert into public.regimes_de_horario (curso_id, curriculo_id, linhagem_id, nome, regime_tempos, ta_duracao_min,
                                         intervalo_manha_min, intervalo_tarde_min, hora_inicio_manha, hora_inicio_tarde,
                                         configuracao_horario_id, observacao)
  select r.curso_id, v_nova, r.linhagem_id, r.nome, r.regime_tempos, r.ta_duracao_min, r.intervalo_manha_min,
         r.intervalo_tarde_min, r.hora_inicio_manha, r.hora_inicio_tarde, r.configuracao_horario_id, r.observacao
    from public.regimes_de_horario r
   where r.curriculo_id = v_origem and r.status = 'ativo';

  -- Bloco 18 (RA-2): as AEC PREVISTAS ativas, com a linhagem do original; a disciplina pela correspondente.
  insert into public.aec_previstas_curriculo (curso_id, curriculo_id, linhagem_id, nome, tipo_atividade_id,
                                              ta_previstos, disciplina_id, obrigatoria, ordem, fonte_arquivo,
                                              fonte_pagina, observacao)
  select p.curso_id, v_nova, p.linhagem_id, p.nome, p.tipo_atividade_id, p.ta_previstos, m.nova, p.obrigatoria,
         p.ordem, p.fonte_arquivo, p.fonte_pagina, p.observacao
    from public.aec_previstas_curriculo p
    left join _mapa_disciplina m on m.antiga = p.disciplina_id
   where p.curriculo_id = v_origem and p.status = 'ativo';

  return v_nova;
end;
$function$;

-- ── 3. habilitar pela turma (item 16) ──
create function app.habilitar_na_turma(p_turma_disciplina_id uuid, p_instrutor_id uuid)
returns integer
language plpgsql security definer set search_path to 'pg_catalog', 'public'
as $$
declare
  v_turma      uuid;
  v_disciplina uuid;
  v_curso      uuid;
  v_ch         numeric;
  v_modo       public.modo_atribuicao;
  v_com_tempos boolean;
  v_lista      jsonb;
  v_versoes    uuid[];
begin
  if coalesce(app.pode('habilitacao_pela_turma', 'criar') and app.pode('disciplinas', 'editar'), false) is not true then
    raise exception 'o seu perfil nao habilita instrutor pela turma' using errcode = '42501';
  end if;

  select td.turma_id, d.id, d.curso_id, d.carga_horaria_tempos, d.modo_atribuicao_padrao
    into v_turma, v_disciplina, v_curso, v_ch, v_modo
    from public.turma_disciplina td join public.disciplinas d on d.id = td.disciplina_id
   where td.id = p_turma_disciplina_id and td.status = 'ativo' and td.turma_id is not null
     for update of td;
  -- Quem não alcança a turma ouve o mesmo que quem pede uma linha que não existe.
  if v_turma is null or app.alcanca_turma(v_turma) is not true or app.turma_em_oferta(v_turma) is not true then
    raise exception 'a turma esta fora do seu alcance' using errcode = '42501';
  end if;
  -- A habilitação vale para o curso inteiro. O restrito a EAD não a dá em curso que também tem turma presencial (Bloco 25).
  if app.alcanca_curso(v_curso) is not true then
    raise exception 'a habilitacao alcancaria turma fora do seu escopo'
      using errcode = '42501', hint = 'habilitacao_fora_do_escopo';
  end if;
  if not exists (select 1 from public.instrutores where id = p_instrutor_id and status = 'ativo') then
    raise exception 'instrutor inexistente ou inativo' using errcode = 'P0002', hint = 'instrutor_inativo_ou_inexistente';
  end if;

  v_versoes := array(select app.versoes_da_disciplina(v_disciplina));

  update public.instrutor_disciplina v set status = 'ativo'
   where v.id in (select distinct on (x.disciplina_id) x.id from public.instrutor_disciplina x
                   where x.instrutor_id = p_instrutor_id and x.disciplina_id = any (v_versoes)
                     and not exists (select 1 from public.instrutor_disciplina a
                                      where a.instrutor_id = p_instrutor_id and a.disciplina_id = x.disciplina_id
                                        and a.status = 'ativo')
                   order by x.disciplina_id, coalesce(x.editado_em, x.criado_em) desc);
  insert into public.instrutor_disciplina (instrutor_id, disciplina_id)
  select p_instrutor_id, v from unnest(v_versoes) v
   where not exists (select 1 from public.instrutor_disciplina a
                      where a.instrutor_id = p_instrutor_id and a.disciplina_id = v);

  -- Na turma, quem já está fica como está. Com tempos informados, o novo entra com 0 (ou com a carga inteira, no modo
  -- simultâneo), e a soma continua fechando.
  select coalesce(jsonb_agg(jsonb_build_object('instrutor_id', t.instrutor_id, 'ch_prevista_tempos', t.ch_prevista_tempos)),
                  '[]'::jsonb),
         coalesce(bool_or(t.ch_prevista_tempos is not null), false)
    into v_lista, v_com_tempos
    from public.turma_disciplina_instrutor t
   where t.turma_disciplina_id = p_turma_disciplina_id and t.status = 'ativo' and t.instrutor_id <> p_instrutor_id;
  if not exists (select 1 from public.turma_disciplina_instrutor t
                  where t.turma_disciplina_id = p_turma_disciplina_id and t.status = 'ativo'
                    and t.instrutor_id = p_instrutor_id) then
    perform app.definir_instrutores_da_turma(
      p_turma_disciplina_id,
      v_lista || jsonb_build_object('instrutor_id', p_instrutor_id, 'ch_prevista_tempos',
                                    case when not v_com_tempos then null when v_modo = 'simultaneo' then v_ch else 0 end),
      null);
  end if;

  return cardinality(v_versoes);
end;
$$;
revoke all on function app.habilitar_na_turma(uuid, uuid) from public, anon;
grant execute on function app.habilitar_na_turma(uuid, uuid) to authenticated;

create function public.habilitar_na_turma(p_turma_disciplina_id uuid, p_instrutor_id uuid)
returns integer
language sql set search_path to 'pg_catalog', 'public'
as $$ select app.habilitar_na_turma(p_turma_disciplina_id, p_instrutor_id); $$;
revoke all on function public.habilitar_na_turma(uuid, uuid) from public, anon;
grant execute on function public.habilitar_na_turma(uuid, uuid) to authenticated;
comment on function public.habilitar_na_turma(uuid, uuid) is
  'Habilita o instrutor em todas as versões da disciplina no curso e o põe na turma, tudo ou nada (spec 044, item 16).';

create or replace function public.capacidades_do_banco()
returns text[]
language sql immutable set search_path to 'pg_catalog', 'public'
as $$ select array['mesma_disciplina', 'habilitar_na_turma']; $$;
