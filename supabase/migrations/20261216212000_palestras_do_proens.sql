-- =====================================================================================
-- Bloco 30 (spec 046), item 9 — as palestras e visitas do PROENS 2027 por turma.
--
-- As APOINST do PROENS 2027 já estão todas ligadas às turmas (30 eventos, `apoinst_eventos_turmas`). Faltavam as palestras
-- e visitas das seções 5 (adaptação) e 6 (extraclasse), por curso.
--
-- ⚠️ O CURRÍCULO APROVADO NÃO MUDA: a palestra que só o PROENS traz entra marcada `do_proens` e vale SÓ para a turma ligada
--    em `palestras_do_proens`; a que o currículo já tem não se repete, só ganha a época.
-- ⚠️ `ta_previstos` fica nulo: o PROENS não diz os tempos (RN-DEG-01).
-- ⚠️ ALTERA três funções, um predicado em cada (portão da regra 9.4, `banco.md`): `criar_curriculo` não copia as do PROENS;
--    `conferir_vinculo_da_atividade` e `guardar_marcacao_de_atividade` exigem a ligação com a turma.
-- =====================================================================================

alter table public.aec_previstas_curriculo add column do_proens boolean not null default false;
comment on column public.aec_previstas_curriculo.do_proens is
  'Spec 046, item 9: prevista pelo PROENS do ano, e não pelo currículo. Vale só para as turmas de `palestras_do_proens`.';

create table public.palestras_do_proens (
  id           uuid primary key default gen_random_uuid(),
  prevista_id  uuid not null references public.aec_previstas_curriculo(id) on delete restrict,
  -- restrict (FR-007): como em `apoinst_eventos_turmas`, a turma com palestra ligada acusa o vínculo ao ser excluída.
  turma_id     uuid not null references public.turmas(id) on delete restrict,
  secao        text not null,
  epoca_inicio date,
  epoca_fim    date,
  status       public.status_registro not null default 'ativo',
  criado_por   uuid,
  criado_em    timestamptz not null default now(),
  editado_por  uuid,
  editado_em   timestamptz,
  constraint palestras_do_proens_unica unique (prevista_id, turma_id),
  constraint palestras_do_proens_epoca check ((epoca_inicio is null) = (epoca_fim is null) and (epoca_inicio is null or epoca_fim >= epoca_inicio))
);
comment on table public.palestras_do_proens is
  'Spec 046, item 9: a palestra ou visita do PROENS × a turma, com a época quando o PROENS a diz (`secao` é a seção dele).';
create index palestras_do_proens_turma_idx on public.palestras_do_proens (turma_id);
create trigger trg_palestras_do_proens_auditoria before insert or update on public.palestras_do_proens
  for each row execute function app.set_auditoria();

alter table public.palestras_do_proens enable row level security;
create policy palestras_do_proens_ler on public.palestras_do_proens
  for select to authenticated
  using (coalesce((select app.pode('atividades_nao_letivas', 'ler')), false)
         and turma_id = any ((select app.turmas_alcancadas())::uuid[]));
create policy palestras_do_proens_criar on public.palestras_do_proens
  for insert to authenticated
  with check (coalesce(app.pode('apoinst_eventos', 'editar'), false) and coalesce(app.alcanca_turma(turma_id), false));
create policy palestras_do_proens_editar on public.palestras_do_proens
  for update to authenticated
  using      (coalesce(app.pode('apoinst_eventos', 'editar'), false) and coalesce(app.alcanca_turma(turma_id), false))
  with check (coalesce(app.pode('apoinst_eventos', 'editar'), false) and coalesce(app.alcanca_turma(turma_id), false));
revoke all on public.palestras_do_proens from anon;
revoke delete, truncate on public.palestras_do_proens from authenticated;

-- ------------------------------------------------------------------------------------------------ 1. as três funções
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
   where p.curriculo_id = v_origem and p.status = 'ativo' and not p.do_proens;

  return v_nova;
end;
$function$;

CREATE OR REPLACE FUNCTION app.conferir_vinculo_da_atividade()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_origem          record;
  v_mesma_prevista  boolean := false;
  v_mesma_apoinst   boolean := false;
begin
  if tg_op = 'INSERT' and new.rascunho_de is not null then
    select o.atividade_prevista_id, o.apoinst_id, o.turma_id into v_origem
      from public.atividades_nao_letivas o where o.id = new.rascunho_de;
    if found then
      v_mesma_prevista := v_origem.atividade_prevista_id is not distinct from new.atividade_prevista_id
                          and v_origem.turma_id is not distinct from new.turma_id;
      v_mesma_apoinst := v_origem.apoinst_id is not distinct from new.apoinst_id
                         and v_origem.turma_id is not distinct from new.turma_id;
    end if;
  end if;
  if new.atividade_prevista_id is not null and not v_mesma_prevista
     and (tg_op = 'INSERT' or new.atividade_prevista_id is distinct from old.atividade_prevista_id
          or new.turma_id is distinct from old.turma_id) then
    if not exists (select 1 from public.aec_previstas_curriculo p join public.turmas t on t.curriculo_id = p.curriculo_id
                    where p.id = new.atividade_prevista_id and t.id = new.turma_id and p.status = 'ativo'
                      and (not p.do_proens
                           or exists (select 1 from public.palestras_do_proens x
                                       where x.prevista_id = p.id and x.turma_id = t.id and x.status = 'ativo'))) then
      raise exception 'A AEC prevista escolhida não é do currículo desta turma (ou está desativada).'
        using errcode = '23514', hint = 'vinculo_fora_do_curriculo_da_turma';
    end if;
  end if;
  if new.apoinst_id is not null and not v_mesma_apoinst
     and (tg_op = 'INSERT' or new.apoinst_id is distinct from old.apoinst_id
          or new.turma_id is distinct from old.turma_id) then
    if not exists (select 1 from public.apoinst_planejadas a
                    where a.id = new.apoinst_id and a.turma_id = new.turma_id and a.status = 'ativo') then
      raise exception 'A APOINST escolhida não é desta turma (ou está desativada).'
        using errcode = '23514', hint = 'vinculo_fora_da_turma';
    end if;
  end if;
  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION app.guardar_marcacao_de_atividade()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if tg_op <> 'INSERT' then
    raise exception 'A marcação à mão não se reescreve: grave uma marcação nova.'
      using errcode = '42501', hint = 'marcacao_de_atividade_imutavel';
  end if;
  -- O alvo é da turma: a AEC prevista pelo currículo da turma; a APOINST pela própria turma.
  if new.atividade_prevista_id is not null then
    if not exists (select 1 from public.aec_previstas_curriculo p join public.turmas t on t.curriculo_id = p.curriculo_id
                    where p.id = new.atividade_prevista_id and t.id = new.turma_id
                      and (not p.do_proens
                           or exists (select 1 from public.palestras_do_proens x
                                       where x.prevista_id = p.id and x.turma_id = t.id and x.status = 'ativo'))) then
      raise exception 'A AEC prevista não é do currículo desta turma.'
        using errcode = '23514', hint = 'marcacao_fora_da_turma';
    end if;
  elsif not exists (select 1 from public.apoinst_planejadas a
                     where a.id = new.apoinst_id and a.turma_id = new.turma_id) then
    raise exception 'A APOINST não é desta turma.' using errcode = '23514', hint = 'marcacao_fora_da_turma';
  end if;
  -- O autor é o cadastro da sessão (nome de exibição, senão o nome); sem sessão (script), fica nulo.
  select coalesce(nullif(btrim(u.nome_exibicao), ''), u.nome) into new.autor_nome
    from public.usuarios u where u.auth_user_id = auth.uid();
  return new;
end;
$function$;

-- ------------------------------------------------------------------------------------------------ 2. a carga de 2027
-- Banco sem as turmas de 2027 (CI, banco novo): não insere nada.
create temporary table _proens_2027 on commit drop as
select gen_random_uuid() as id, x.*
  from (values
  ('CAHO 2027', '5.1', 101, 'Currículo e cronograma do curso', 'Palestra', '2027-01-05'::date, '2027-01-05'::date),
  ('CAHO 2027', '6.1', 102, 'Regras de Conduta e Convivência entre Militares da Marinha (RCCM-MB)', 'Palestra', null, null),
  ('CAHO 2027', '6.1', 103, 'Palestras do Núcleo de Assistência Social (estresse, prevenção ao suicídio e Lei Maria da Penha)', 'Palestra', null, null),
  ('CAHO 2027', '6.1', 104, 'Palestras do Núcleo de Assistência Religiosa', 'Palestra', null, null),
  ('CAHO 2027', '6.1', 105, 'Visita ao Instituto de Cartografia da Aeronáutica (ICA-FAB)', 'Visita Técnica', null, null),
  ('CAHO 2027', '6.1', 106, 'Visita ao 5º Centro de Geoinformação (5º CGEO)', 'Visita Técnica', null, null),
  ('CAHO 2027', '6.1', 107, 'Visita ao Destacamento de Controle do Espaço Aéreo do Galeão (DTCEA-GL)', 'Visita Técnica', null, null),
  ('CAHO 2027', '6.1', 108, 'Visita ao Centro Integrado de Meteorologia Aeronáutica (CIMAER)', 'Visita Técnica', null, null),
  ('CAHO 2027', '6.1', 109, 'Visita ao Tribunal Marítimo', 'Visita Técnica', null, null),
  ('C-Ap-HN 2027', '5.2', 110, 'Currículo e cronograma do curso', 'Palestra', '2027-05-10'::date, '2027-05-10'::date),
  ('C-Ap-HN 2027', '5.2', 111, 'Educação Ambiental', 'Palestra', '2027-05-10'::date, '2027-05-14'::date),
  ('C-Ap-HN 2027', '6.2', 112, 'Doenças sexualmente transmissíveis', 'Palestra', null, null),
  ('C-Ap-HN 2027', '6.2', 113, 'Drogas', 'Palestra', null, null),
  ('C-Ap-HN 2027', '6.2', 114, 'Higiene bucal', 'Palestra', null, null),
  ('C-Ap-HN 2027', '6.2', 115, 'Religiosidade', 'Palestra', null, null),
  ('C-Ap-HN 2027', '6.2', 116, 'A importância da família na vida do ser humano', 'Palestra', null, null),
  ('C-Ap-HN 2027', '6.2', 117, 'Ética e moral', 'Palestra', null, null),
  ('C-Ap-HN 2027', '6.2', 118, 'Educação alimentar', 'Palestra', null, null),
  ('C-Ap-HN 2027', '6.2', 119, 'Planejamento financeiro', 'Palestra', null, null),
  ('C-Ap-HN 2027', '6.2', 120, 'Palestras do Núcleo de Assistência Social', 'Palestra', null, null),
  ('C-Ap-HN 2027', '6.2', 121, 'Palestras do Núcleo de Assistência Religiosa', 'Palestra', null, null),
  ('C-Ap-HN 2027', '6.2', 122, 'Visita à Divisão de Previsões Meteoceanográficas (CH-12)', 'Visita Técnica', null, null),
  ('C-Ap-HN 2027', '6.2', 123, 'Visita à Seção de Sensoriamento Remoto (CH-134)', 'Visita Técnica', null, null),
  ('C-Ap-HN 2027', '6.2', 124, 'Visita à Seção de Cartografia', 'Visita Técnica', null, null),
  ('C-Ap-FR 2027', '5.2', 125, 'Currículo e cronograma do curso', 'Palestra', '2027-06-07'::date, '2027-06-07'::date),
  ('C-Ap-FR 2027', '5.2', 126, 'Educação Ambiental', 'Palestra', '2027-06-07'::date, '2027-06-11'::date),
  ('C-Ap-FR 2027', '6.2', 127, 'Doenças sexualmente transmissíveis', 'Palestra', null, null),
  ('C-Ap-FR 2027', '6.2', 128, 'Drogas', 'Palestra', null, null),
  ('C-Ap-FR 2027', '6.2', 129, 'Higiene bucal', 'Palestra', null, null),
  ('C-Ap-FR 2027', '6.2', 130, 'Religiosidade', 'Palestra', null, null),
  ('C-Ap-FR 2027', '6.2', 131, 'A importância da família na vida do ser humano', 'Palestra', null, null),
  ('C-Ap-FR 2027', '6.2', 132, 'Ética e moral', 'Palestra', null, null),
  ('C-Ap-FR 2027', '6.2', 133, 'Educação alimentar', 'Palestra', null, null),
  ('C-Ap-FR 2027', '6.2', 134, 'Planejamento financeiro', 'Palestra', null, null),
  ('C-Ap-FR 2027', '6.2', 135, 'Palestras do Núcleo de Assistência Social', 'Palestra', null, null),
  ('C-Ap-FR 2027', '6.2', 136, 'Palestras do Núcleo de Assistência Religiosa', 'Palestra', null, null),
  ('C-Ap-FR 2027', '6.2', 137, 'Visita à Divisão de Previsões Meteoceanográficas (CH-12)', 'Visita Técnica', null, null),
  ('C-Ap-FR 2027', '6.2', 138, 'Visita à Seção de Sensoriamento Remoto (CH-134)', 'Visita Técnica', null, null),
  ('C-Ap-FR 2027', '6.2', 139, 'Visita à Seção de Cartografia', 'Visita Técnica', null, null),
  ('C-Espc-HN 2027', '5.3', 140, 'Currículo e cronograma do curso', 'Palestra', '2027-01-11'::date, '2027-01-15'::date),
  ('C-Espc-HN 2027', '6.3', 141, 'Doenças sexualmente transmissíveis', 'Palestra', null, null),
  ('C-Espc-HN 2027', '6.3', 142, 'Drogas', 'Palestra', null, null),
  ('C-Espc-HN 2027', '6.3', 143, 'Higiene bucal', 'Palestra', null, null),
  ('C-Espc-HN 2027', '6.3', 144, 'Religiosidade', 'Palestra', null, null),
  ('C-Espc-HN 2027', '6.3', 145, 'A importância da família na vida do ser humano', 'Palestra', null, null),
  ('C-Espc-HN 2027', '6.3', 146, 'Ética e moral', 'Palestra', null, null),
  ('C-Espc-HN 2027', '6.3', 147, 'Educação alimentar', 'Palestra', null, null),
  ('C-Espc-HN 2027', '6.3', 148, 'Palestras do Núcleo de Assistência Social', 'Palestra', null, null),
  ('C-Espc-HN 2027', '6.3', 149, 'Palestras do Núcleo de Assistência Religiosa', 'Palestra', null, null),
  ('C-Espc-HN 2027', '6.3', 150, 'Visita à Divisão de Previsões Meteoceanográficas (CH-12)', 'Visita Técnica', null, null),
  ('C-Espc-HN 2027', '6.3', 151, 'Visita à Seção de Sensoriamento Remoto (CH-134)', 'Visita Técnica', null, null),
  ('C-Espc-HN 2027', '6.3', 152, 'Visita à Seção de Cartografia', 'Visita Técnica', null, null),
  ('C-Espc-FR 2027', '5.3', 153, 'Currículo e cronograma do curso', 'Palestra', '2027-01-11'::date, '2027-01-15'::date),
  ('C-Espc-FR 2027', '6.3', 154, 'Doenças sexualmente transmissíveis', 'Palestra', null, null),
  ('C-Espc-FR 2027', '6.3', 155, 'Drogas', 'Palestra', null, null),
  ('C-Espc-FR 2027', '6.3', 156, 'Higiene bucal', 'Palestra', null, null),
  ('C-Espc-FR 2027', '6.3', 157, 'Religiosidade', 'Palestra', null, null),
  ('C-Espc-FR 2027', '6.3', 158, 'A importância da família na vida do ser humano', 'Palestra', null, null),
  ('C-Espc-FR 2027', '6.3', 159, 'Ética e moral', 'Palestra', null, null),
  ('C-Espc-FR 2027', '6.3', 160, 'Educação alimentar', 'Palestra', null, null),
  ('C-Espc-FR 2027', '6.3', 161, 'Palestras do Núcleo de Assistência Social', 'Palestra', null, null),
  ('C-Espc-FR 2027', '6.3', 162, 'Palestras do Núcleo de Assistência Religiosa', 'Palestra', null, null),
  ('C-Espc-FR 2027', '6.3', 163, 'Visita à Divisão de Previsões Meteoceanográficas (CH-12)', 'Visita Técnica', null, null),
  ('C-Espc-FR 2027', '6.3', 164, 'Visita à Seção de Sensoriamento Remoto (CH-134)', 'Visita Técnica', null, null),
  ('C-Espc-FR 2027', '6.3', 165, 'Visita à Seção de Cartografia', 'Visita Técnica', null, null)
  ) as x (turma, secao, ordem, nome, tipo, de, ate);

insert into public.aec_previstas_curriculo (id, curso_id, curriculo_id, nome, tipo_atividade_id, obrigatoria, ordem,
                                            fonte_arquivo, fonte_pagina, do_proens)
select x.id, t.curso_id, t.curriculo_id, x.nome, l.id, true, x.ordem, 'PROENS-2027', 'seção ' || x.secao, true
  from _proens_2027 x
  join public.turmas t on t.codigo = x.turma and t.curriculo_id is not null
  join public.config_listas l on l.lista = 'tipos_atividade' and l.valor = x.tipo
 order by x.ordem;

insert into public.palestras_do_proens (prevista_id, turma_id, secao, epoca_inicio, epoca_fim)
select x.id, t.id, x.secao, x.de::date, x.ate::date
  from _proens_2027 x
  join public.turmas t on t.codigo = x.turma
  join public.aec_previstas_curriculo p on p.id = x.id;

-- A época das que o currículo da turma já tem.
insert into public.palestras_do_proens (prevista_id, turma_id, secao, epoca_inicio, epoca_fim)
select p.id, t.id, x.secao, x.de::date, x.ate::date
  from (values
  ('C-Ap-HN 2027', '5.2', 'AMAZÔNIA AZUL (AMAZUL)', '2027-05-10', '2027-05-14'),
  ('C-Ap-HN 2027', '5.2', 'PATRULHA NAVAL (PN)', '2027-05-10', '2027-05-14'),
  ('C-Ap-HN 2027', '5.2', 'SEGURANÇA ORGÂNICA (SEGORG)', '2027-05-10', '2027-05-14'),
  ('C-Ap-FR 2027', '5.2', 'AMAZÔNIA AZUL (AMAZUL)', '2027-06-07', '2027-06-11'),
  ('C-Ap-FR 2027', '5.2', 'PATRULHA NAVAL (PN)', '2027-06-07', '2027-06-11'),
  ('C-Ap-FR 2027', '5.2', 'SEGURANÇA ORGÂNICA (SEGORG)', '2027-06-07', '2027-06-11'),
  ('C-Espc-HN 2027', '5.3', 'AMAZÔNIA AZUL', '2027-01-11', '2027-01-15'),
  ('C-Espc-HN 2027', '5.3', 'PATRULHA NAVAL', '2027-01-11', '2027-01-15'),
  ('C-Espc-HN 2027', '5.3', 'EDUCAÇÃO AMBIENTAL', '2027-01-11', '2027-01-15'),
  ('C-Espc-HN 2027', '5.3', 'SEGURANÇA ORGÂNICA', '2027-01-11', '2027-01-15'),
  ('C-Espc-FR 2027', '5.3', 'AMAZÔNIA AZUL', '2027-01-11', '2027-01-15'),
  ('C-Espc-FR 2027', '5.3', 'PATRULHA NAVAL', '2027-01-11', '2027-01-15'),
  ('C-Espc-FR 2027', '5.3', 'EDUCAÇÃO AMBIENTAL', '2027-01-11', '2027-01-15'),
  ('C-Espc-FR 2027', '5.3', 'SEGURANÇA ORGÂNICA', '2027-01-11', '2027-01-15')
  ) as x (turma, secao, nome, de, ate)
  join public.turmas t on t.codigo = x.turma
  join public.aec_previstas_curriculo p on p.curriculo_id = t.curriculo_id and p.nome = x.nome and p.status = 'ativo';

create or replace function public.capacidades_do_banco()
returns text[]
language sql immutable set search_path to 'pg_catalog', 'public'
as $$ select array['mesma_disciplina', 'habilitar_na_turma', 'disponibilidade_semanal', 'matriz_editavel',
                   'foto_do_instrutor', 'publicacao_pelo_encarregado', 'palestras_do_proens']; $$;
