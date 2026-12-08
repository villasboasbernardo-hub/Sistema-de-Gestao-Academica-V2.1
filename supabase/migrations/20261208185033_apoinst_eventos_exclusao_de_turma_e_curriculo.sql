-- =====================================================================================================================
-- Spec 035 (Épico 7), terceira emenda de 08/12/2026 — D-E20, D-E21 e D-E22 (pedido de Bernardo Villas Boas, itens 4, 5 e 6).
--
-- (a) O CATÁLOGO ANUAL DAS APOINST DO PROENS (D-E20): `apoinst_eventos` (o evento como o PROENS o escreve: nº, comissão/
--     operação, propósito, curso, época, dias/DM, pernoite, meios, diretiva, prioridade, CLG, R$, conjugada com) e o vínculo
--     `apoinst_eventos_turmas` com as turmas do ano; o dia exato é opcional (`inicio_planejado`/`fim_planejado`) e a situação
--     manual (`cancelada`/`nao_realizada`) tem justificativa. A EXECUÇÃO é o lançamento de APOINST do DSA: a atividade ganha
--     `apoinst_evento_id` (vínculo gravado) e a APOINST planejada da RA-6 ganha `evento_id` (os lançamentos dela contam para
--     o evento). A view `vw_apoinst_eventos_execucao` soma os dois caminhos por evento × turma. Recurso novo na matriz:
--     `apoinst_eventos:editar` (Admin e Encarregado). Só acréscimo.
-- (b) EXCLUIR TURMA COM REGISTROS (D-E21 — portão 9.4, autorizado no item 5 do pedido): `public.contagens_da_turma(uuid)`
--     (o que sairia, para o diálogo) e `public.excluir_turma_com_registros(uuid, text)` — SÓ O ADMIN, com o CÓDIGO da turma
--     digitado; o rastro vai a `exclusoes_registradas` ANTES (turma, contagens, designações, grade), e a cascata é EXPLÍCITA,
--     numa transação, conferida no fim por `app.referencias_por_fk` (nada pode sobrar apontando para a turma). As trilhas
--     imutáveis (`dsa_eventos_da_semana`, `turma_arquivamentos`, `turma_trocas_de_situacao`, `arquivo_avaliacoes_v1`)
--     aceitam o DELETE SÓ dentro dessa função, pela marca de transação `app.exclusao_de_turma` (`set_config(…, true)`):
--     fora dela continuam recusando inclusive a `service_role`. CONTINUA SEM POLICY E SEM PRIVILÉGIO DE DELETE. A RPC da
--     D-COR-6 (turma sem registro) fica como está.
-- (c) A RC-6 EMENDADA (D-E22 — portão 9.4, autorizado no item 6): o currículo EM USO passa a ser editável por quem tem
--     `correcao_de_curriculo:editar` — agora Operador, Ajudante, Encarregado e Admin —, SEM a justificativa obrigatória (a
--     trilha `correcoes_de_curriculo` registra sempre; `justificativa` vira nulável). E `app.proteger_arbitrado` passa a
--     olhar a ORIGEM do que muda: o TA de origem «currículo» é edição do currículo (os quatro perfis); o arbitrado, a
--     sugestão da planilha e a decisão da CIAARA seguem com o Admin e o Encarregado.
--
-- REVERSÃO (`specs/035-epico-7-cronogramas/reversao-terceira-emenda.sql`, provada numa base limpa): drop da view, das
-- colunas novas, das duas tabelas, da sequência e das funções; os gatilhos imutáveis voltam ao corpo anterior; a RC-6 e o
-- `proteger_arbitrado` voltam aos corpos de `20261021…` e `20261014151553`; a matriz volta. ⚠️ Linha de
-- `exclusoes_registradas` gravada por esta exceção FICA (apagar rastro é o que a regra 4 impede).
-- =====================================================================================================================

-- ------------------------------------------------------------------------------------------- (a) o catálogo das APOINST
create sequence app.apoinst_eventos_codigo_seq as bigint;
select setval('app.apoinst_eventos_codigo_seq', 1, false);
-- `security definer`, como as seis irmãs do cronograma (gotcha 5.1): o DEFAULT roda com os direitos de quem insere, e o
-- `authenticated` não tem `usage` na sequência — sem isto, a inclusão pela tela falha com «permission denied for sequence».
create or replace function app.proximo_codigo_apoinst_evento()
returns text language sql volatile security definer set search_path = '' as $$
  select 'APE-' || lpad(nextval('app.apoinst_eventos_codigo_seq')::text, 6, '0');
$$;
revoke all on function app.proximo_codigo_apoinst_evento() from public, anon;
grant execute on function app.proximo_codigo_apoinst_evento() to authenticated, service_role;

create table public.apoinst_eventos (
  id                 uuid primary key default gen_random_uuid(),
  codigo             text not null unique default app.proximo_codigo_apoinst_evento(),
  ano                smallint not null check (ano between 2020 and 2100),
  numero             smallint not null check (numero between 1 and 999),
  tipo               text not null check (tipo in ('evento', 'apoio_diverso')),
  comissao           text not null check (length(btrim(comissao)) between 1 and 200),
  atividade          text not null check (length(btrim(atividade)) between 1 and 1000),
  curso_proens       text check (curso_proens is null or length(curso_proens) <= 400),
  epoca_texto        text not null check (length(btrim(epoca_texto)) between 1 and 40),
  epoca_inicio       date not null,
  epoca_fim          date not null,
  dias               numeric(5, 1) check (dias is null or dias >= 0),
  dias_de_mar        numeric(5, 1) check (dias_de_mar is null or dias_de_mar >= 0),
  pernoite           boolean,
  meios              text check (meios is null or length(meios) <= 400),
  diretiva           text check (diretiva is null or length(diretiva) <= 40),
  prioridade         smallint check (prioridade is null or prioridade between 1 and 9),
  clg_m3             numeric(10, 3) check (clg_m3 is null or clg_m3 >= 0),
  custo_reais        numeric(12, 2) check (custo_reais is null or custo_reais >= 0),
  conjugada_com      smallint check (conjugada_com is null or conjugada_com between 1 and 999),
  observacoes        text check (observacoes is null or length(observacoes) <= 2000),
  fonte              text check (fonte is null or length(fonte) <= 120),
  inicio_planejado   date,
  fim_planejado      date,
  situacao_manual    text check (situacao_manual is null or situacao_manual in ('cancelada', 'nao_realizada')),
  justificativa      text check (justificativa is null or length(justificativa) <= 1000),
  status             public.status_registro not null default 'ativo',
  origem_migracao_v1 text,
  criado_por         uuid,
  criado_em          timestamptz not null default now(),
  editado_por        uuid,
  editado_em         timestamptz,
  constraint apoinst_eventos_epoca_valida check (epoca_fim >= epoca_inicio),
  constraint apoinst_eventos_dia_exato_par check ((inicio_planejado is null) = (fim_planejado is null)),
  constraint apoinst_eventos_dia_exato_valido check (fim_planejado is null or fim_planejado >= inicio_planejado),
  constraint apoinst_eventos_situacao_justificada check (situacao_manual is null or length(btrim(coalesce(justificativa, ''))) >= 5),
  constraint apoinst_eventos_numero_unico unique (ano, tipo, numero)
);
comment on table public.apoinst_eventos is
  'Spec 035, D-E20: o catálogo anual das APOINST do PROENS (2026: itens 6.4 e 6.5; 2027: Anexo C da minuta v5), como o '
  'documento as escreve. A data planejada é a ÉPOCA (1º dia do mês inicial ao último do mês final); o dia exato é opcional. '
  'A situação é DERIVADA em lib/dominio dos lançamentos do DSA vinculados; só «cancelada» e «não realizada» são manuais, com '
  'justificativa. Nada é apagado: `status`.';
create index apoinst_eventos_ano_idx on public.apoinst_eventos (ano, epoca_inicio);

create table public.apoinst_eventos_turmas (
  id                 uuid primary key default gen_random_uuid(),
  evento_id          uuid not null references public.apoinst_eventos(id) on delete restrict,
  turma_id           uuid not null references public.turmas(id) on delete restrict,
  status             public.status_registro not null default 'ativo',
  origem_migracao_v1 text,
  criado_por         uuid,
  criado_em          timestamptz not null default now(),
  editado_por        uuid,
  editado_em         timestamptz,
  constraint apoinst_eventos_turmas_unico unique (evento_id, turma_id)
);
comment on table public.apoinst_eventos_turmas is
  'Spec 035, D-E20: as turmas do ano a que o evento do PROENS se vincula (T1/T2 quando o PROENS indica). O que não casou '
  'fica sem vínculo e vai ao relatório.';
create index apoinst_eventos_turmas_turma_idx on public.apoinst_eventos_turmas (turma_id);

alter table public.atividades_nao_letivas
  add column apoinst_evento_id uuid references public.apoinst_eventos(id) on delete restrict;
comment on column public.atividades_nao_letivas.apoinst_evento_id is
  'Spec 035, D-E20: o evento do catálogo das APOINST que este lançamento do DSA executa (vínculo gravado — sugerido pela '
  'carga quando a data cai na época da turma vinculada e é único; editável em Atividades → APOINST).';
create index atividades_nao_letivas_apoinst_evento_idx on public.atividades_nao_letivas (apoinst_evento_id)
  where apoinst_evento_id is not null;

alter table public.apoinst_planejadas
  add column evento_id uuid references public.apoinst_eventos(id) on delete restrict;
comment on column public.apoinst_planejadas.evento_id is
  'Spec 035, D-E20: o evento do catálogo das APOINST a que esta APOINST planejada (RA-6) pertence; os lançamentos dela '
  'contam para o evento.';

create trigger trg_apoinst_eventos_auditoria before insert or update on public.apoinst_eventos
  for each row execute function app.set_auditoria();
create trigger trg_apoinst_eventos_turmas_auditoria before insert or update on public.apoinst_eventos_turmas
  for each row execute function app.set_auditoria();

alter table public.apoinst_eventos enable row level security;
alter table public.apoinst_eventos_turmas enable row level security;

-- A matriz: o catálogo se edita com `apoinst_eventos:editar` — Admin e Encarregado da Administração Acadêmica.
insert into public.perfil_permissao (perfil, recurso, acao, permitido, observacao)
select p, 'apoinst_eventos', 'editar',
       p in ('admin', 'encarregado_administracao_academica'),
       'Spec 035 (Épico 7), D-E20: inclui, altera, cancela e vincula os eventos do catálogo das APOINST do PROENS. Admin e '
       'Encarregado da Administração Acadêmica.'
  from unnest(enum_range(null::public.perfil_usuario)) as p
on conflict (perfil, recurso, acao) do update set permitido = excluded.permitido, observacao = excluded.observacao;

create policy apoinst_eventos_ler on public.apoinst_eventos
  for select to authenticated
  using (coalesce(app.pode('atividades_nao_letivas', 'ler'), false));
create policy apoinst_eventos_criar on public.apoinst_eventos
  for insert to authenticated
  with check (coalesce(app.pode('apoinst_eventos', 'editar'), false));
create policy apoinst_eventos_editar on public.apoinst_eventos
  for update to authenticated
  using      (coalesce(app.pode('apoinst_eventos', 'editar'), false))
  with check (coalesce(app.pode('apoinst_eventos', 'editar'), false));

create policy apoinst_eventos_turmas_ler on public.apoinst_eventos_turmas
  for select to authenticated
  using (coalesce(app.pode('atividades_nao_letivas', 'ler'), false) and app.alcanca_turma(turma_id));
create policy apoinst_eventos_turmas_criar on public.apoinst_eventos_turmas
  for insert to authenticated
  with check (coalesce(app.pode('apoinst_eventos', 'editar'), false) and app.alcanca_turma(turma_id));
create policy apoinst_eventos_turmas_editar on public.apoinst_eventos_turmas
  for update to authenticated
  using      (coalesce(app.pode('apoinst_eventos', 'editar'), false) and app.alcanca_turma(turma_id))
  with check (coalesce(app.pode('apoinst_eventos', 'editar'), false) and app.alcanca_turma(turma_id));

revoke delete, truncate on public.apoinst_eventos, public.apoinst_eventos_turmas from authenticated, anon;

-- A execução por evento × turma: o lançamento SALVO e ATIVO do DSA que aponta o evento, mais o que aponta uma APOINST
-- planejada do evento (RA-6). Lê com os direitos de quem consulta (gotcha 10).
create view public.vw_apoinst_eventos_execucao with (security_invoker = true) as
  with lancados as (
    select a.apoinst_evento_id as evento_id, a.turma_id, a.data, a.tempos_consumidos, a.codigo
      from public.atividades_nao_letivas a
     where a.apoinst_evento_id is not null and a.status = 'ativo' and a.salvo and a.turma_id is not null
    union all
    select p.evento_id, a.turma_id, a.data, a.tempos_consumidos, a.codigo
      from public.atividades_nao_letivas a
      join public.apoinst_planejadas p on p.id = a.apoinst_id
     where p.evento_id is not null and a.apoinst_evento_id is null
       and a.status = 'ativo' and a.salvo and a.turma_id is not null
  )
  select evento_id, turma_id,
         count(*)::int                 as lancamentos,
         sum(tempos_consumidos)::int   as ta,
         min(data)                     as primeira_data,
         max(data)                     as ultima_data
    from lancados
   group by evento_id, turma_id;
comment on view public.vw_apoinst_eventos_execucao is
  'Spec 035, D-E20: por evento do catálogo das APOINST e turma, os lançamentos do DSA que o executam (salvos e ativos), '
  'com a primeira e a última data — o insumo da situação derivada e do «fora da época».';
revoke delete, truncate on public.vw_apoinst_eventos_execucao from authenticated, anon;

-- O vínculo de um lançamento de APOINST já SALVO ao evento do catálogo. ⚠️ O UPDATE direto é recusado pela guarda da
-- publicação (`app.guardar_rascunho_do_dsa`: «o lançamento salvo só muda pelo Salvar», D-12) — e com razão: ela não sabe
-- distinguir a coluna do vínculo do conteúdo. A RPC muda SÓ `apoinst_evento_id`, com a marca `app.escrita_fora_do_dsa`
-- que a guarda já conhece (a mesma da recategorização pelo tipo, D-15), e não toca no papel do DSA nem na CH.
-- `security invoker`: a RLS de `atividades_nao_letivas` e o porteiro de `apoinst_eventos:editar` valem os dois.
create or replace function public.vincular_apoinst_ao_evento(p_atividade_id uuid, p_evento_id uuid)
returns void language plpgsql security invoker set search_path = pg_catalog, public as $$
declare
  v_turma uuid;
begin
  if coalesce(app.pode('apoinst_eventos', 'editar'), false) is not true then
    raise exception 'O seu perfil não edita o catálogo das APOINST.' using errcode = '42501', hint = 'sem_permissao';
  end if;
  select a.turma_id into v_turma from public.atividades_nao_letivas a
   where a.id = p_atividade_id and a.status = 'ativo'
     and a.tipo_atividade_id in (select id from public.config_listas where lista = 'tipos_atividade' and valor = 'Apoio à Instrução');
  if v_turma is null then
    raise exception 'O lançamento não é uma APOINST ativa, ou o seu perfil não o alcança.' using errcode = 'P0002', hint = 'lancamento_nao_encontrado';
  end if;
  if p_evento_id is not null and not exists (select 1 from public.apoinst_eventos e where e.id = p_evento_id and e.status = 'ativo') then
    raise exception 'O evento do catálogo não existe ou está inativo.' using errcode = 'P0002', hint = 'evento_nao_encontrado';
  end if;
  perform set_config('app.escrita_fora_do_dsa', 'sim', true);
  update public.atividades_nao_letivas set apoinst_evento_id = p_evento_id where id = p_atividade_id;
  if not found then
    raise exception 'O seu perfil não edita este lançamento.' using errcode = '42501', hint = 'sem_permissao';
  end if;
end;
$$;
revoke all on function public.vincular_apoinst_ao_evento(uuid, uuid) from public, anon;
grant execute on function public.vincular_apoinst_ao_evento(uuid, uuid) to authenticated, service_role;

-- ------------------------------------------------------------------------------------------- (b) excluir turma com registros
-- A matriz: `exclusao_de_turma_com_registros:editar` só no Admin — a tela e a função leem o MESMO recurso.
insert into public.perfil_permissao (perfil, recurso, acao, permitido, observacao)
select p, 'exclusao_de_turma_com_registros', 'editar', p = 'admin',
       'Spec 035 (Épico 7), D-E21: exclui permanentemente uma turma COM registros, com o código digitado e o rastro '
       'imutável (exceção delimitada da regra 4). Só o Admin.'
  from unnest(enum_range(null::public.perfil_usuario)) as p
on conflict (perfil, recurso, acao) do update set permitido = excluded.permitido, observacao = excluded.observacao;

-- A marca de transação: só `app.excluir_turma_com_registros` a põe (`set_config(..., true)` — morre no fim da transação).
create or replace function app.exclusao_de_turma_em_curso(p_turma_id uuid)
returns boolean language sql stable set search_path = pg_catalog as $$
  select p_turma_id is not null and current_setting('app.exclusao_de_turma', true) = p_turma_id::text;
$$;
revoke all on function app.exclusao_de_turma_em_curso(uuid) from public, anon, authenticated;

-- Os gatilhos imutáveis: o DELETE passa SÓ com a marca da turma da linha; o resto segue recusado (inclusive service_role).
create or replace function app.dsa_eventos_imutaveis()
returns trigger language plpgsql set search_path = pg_catalog, public as $$
begin
  if tg_op = 'DELETE' and app.exclusao_de_turma_em_curso(old.turma_id) then
    return old;   -- D-E21: a turma inteira está saindo por `app.excluir_turma_com_registros`, com o rastro gravado antes
  end if;
  raise exception 'dsa_eventos_da_semana e so de acrescimo: % nao e permitido', tg_op
    using errcode = '42501', hint = 'rastro_imutavel',
          detail = 'Publicação e alteração nunca se apagam (RP-7).';
end;
$$;

create or replace function app.trilha_da_turma_imutavel()
returns trigger language plpgsql set search_path = pg_catalog, public as $$
begin
  if tg_op = 'DELETE' and app.exclusao_de_turma_em_curso(old.turma_id) then
    return old;   -- D-E21
  end if;
  raise exception '% e so de acrescimo: % nao e permitido', tg_table_name, tg_op
    using errcode = '42501',
          hint = 'rastro_imutavel',
          detail = 'Corrigir a historia da turma e registrar evento novo, nunca reescrever o antigo '
                   '(Principio IV, regra 4 do CLAUDE.md).';
end;
$$;

-- `app.bloquear_reescrita` guarda migracao_log, arquivo_avaliacoes_v1 e os históricos do curso: SÓ a linha de
-- `arquivo_avaliacoes_v1` cuja avaliação de destino é da turma em exclusão sai; o resto continua recusado.
create or replace function app.bloquear_reescrita()
returns trigger language plpgsql set search_path = pg_catalog, public as $$
declare
  v_turma uuid;
begin
  if tg_level = 'ROW' and tg_op = 'DELETE' and tg_table_name = 'arquivo_avaliacoes_v1' then
    select a.turma_id into v_turma from public.avaliacoes a where a.id = old.avaliacao_destino_id;
    if app.exclusao_de_turma_em_curso(v_turma) then
      return old;   -- D-E21
    end if;
  end if;
  raise exception
    'A tabela %.% é somente-inclusão: linhas já gravadas não podem ser alteradas nem removidas (operação recusada: %).',
    tg_table_schema, tg_table_name, tg_op
    using
      errcode = 'P0001',
      hint    = 'Para corrigir um registro histórico, INSIRA um novo evento descrevendo a correção. Origem: BRIEF v2.1 §9 (integridade do histórico); v2.0 §6.7.';
end;
$$;

-- ⚠️ OS QUATRO GATILHOS ERAM POR INSTRUÇÃO (`for each statement`), e um gatilho por instrução NÃO VÊ `old` — a marca
--    nunca casaria (medido no pgTAP 159 antes de corrigir). Passam a ser POR LINHA no DELETE e no UPDATE: a recusa é a
--    mesma (a primeira linha já levanta a exceção), e a linha da turma em exclusão é a única que passa. Os gatilhos de
--    TRUNCATE ficam por instrução, como eram.
drop trigger trg_dsa_eventos_imutaveis on public.dsa_eventos_da_semana;
create trigger trg_dsa_eventos_imutaveis before delete or update on public.dsa_eventos_da_semana
  for each row execute function app.dsa_eventos_imutaveis();
drop trigger trg_turma_arquivamentos_imutaveis on public.turma_arquivamentos;
create trigger trg_turma_arquivamentos_imutaveis before delete or update on public.turma_arquivamentos
  for each row execute function app.trilha_da_turma_imutavel();
drop trigger trg_turma_trocas_imutaveis on public.turma_trocas_de_situacao;
create trigger trg_turma_trocas_imutaveis before delete or update on public.turma_trocas_de_situacao
  for each row execute function app.trilha_da_turma_imutavel();
drop trigger trg_arquivo_avaliacoes_imutavel on public.arquivo_avaliacoes_v1;
create trigger trg_arquivo_avaliacoes_imutavel before delete or update on public.arquivo_avaliacoes_v1
  for each row execute function app.bloquear_reescrita();

-- As contagens do que sai com a turma — o diálogo mostra antes; a exclusão as grava no rastro.
create or replace function app.contagens_da_turma(p_turma_id uuid)
returns jsonb language plpgsql stable security definer set search_path = pg_catalog, public as $$
declare
  v_linhas uuid[];
  v_aval   uuid[];
  v_apo    uuid[];
begin
  if not exists (select 1 from public.turmas t where t.id = p_turma_id and coalesce(app.alcanca_curso(t.curso_id), false)) then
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
$$;
revoke all on function app.contagens_da_turma(uuid) from public, anon;
grant execute on function app.contagens_da_turma(uuid) to authenticated;

create or replace function public.contagens_da_turma(p_turma_id uuid)
returns jsonb language sql stable security invoker set search_path = pg_catalog, public
as $$ select app.contagens_da_turma(p_turma_id); $$;
revoke all on function public.contagens_da_turma(uuid) from public, anon;
grant execute on function public.contagens_da_turma(uuid) to authenticated;

create or replace function app.excluir_turma_com_registros(p_turma_id uuid, p_codigo_confirmacao text)
returns jsonb language plpgsql security definer set search_path = pg_catalog, public as $$
declare
  v_codigo    text;
  v_turma     jsonb;
  v_contagens jsonb;
  v_linhas    uuid[];
  v_aval      uuid[];
  v_apo       uuid[];
  v_quem      uuid := auth.uid();
  v_sobras    text[];
  v_apagadas  integer;
begin
  -- Gotcha 15: a forma que não falha aberto. Só quem tem o recurso (o Admin); e exige sessão.
  if coalesce(app.pode('exclusao_de_turma_com_registros', 'editar'), false) is not true then
    raise exception 'exclusao de turma com registros restrita ao Admin' using errcode = '42501';
  end if;
  if v_quem is null then
    raise exception 'exclusao exige sessao' using errcode = '42501';
  end if;

  select t.codigo, to_jsonb(t) into v_codigo, v_turma from public.turmas t where t.id = p_turma_id for update;
  if not found then
    raise exception 'turma inexistente' using errcode = 'P0002';
  end if;
  if p_codigo_confirmacao is null or btrim(p_codigo_confirmacao) <> v_codigo then
    raise exception 'o codigo digitado nao confere com o da turma'
      using errcode = '22023', hint = 'codigo_nao_confere';
  end if;

  v_contagens := app.contagens_da_turma(p_turma_id);
  select array_agg(td.id) into v_linhas from public.turma_disciplina td where td.turma_id = p_turma_id;
  select array_agg(a.id) into v_aval from public.avaliacoes a where a.turma_id = p_turma_id;
  select array_agg(a.id) into v_apo from public.apoinst_planejadas a where a.turma_id = p_turma_id;

  -- ⚠️ O rastro vai ANTES do DELETE, na mesma transacao: num rollback os dois somem juntos. Leva a turma, as contagens
  --    de tudo o que sai, as linhas da grade e as designacoes (reconstituir depende disto, nao da memoria de alguem).
  insert into public.exclusoes_registradas (tabela, registro_id, registro_codigo, retrato, excluido_por)
  values ('turmas', p_turma_id, v_codigo,
          jsonb_build_object(
            'modo', 'com_registros',
            'turma', v_turma,
            'contagens', v_contagens,
            'linhas_da_grade', coalesce((select jsonb_agg(to_jsonb(td) order by td.codigo)
                                           from public.turma_disciplina td where td.turma_id = p_turma_id), '[]'::jsonb),
            'atribuicoes', coalesce((select jsonb_agg(to_jsonb(tdi) order by tdi.codigo)
                                       from public.turma_disciplina_instrutor tdi
                                      where tdi.turma_disciplina_id = any (coalesce(v_linhas, '{}'))), '[]'::jsonb)),
          v_quem);

  -- A marca: só a partir daqui os gatilhos imutaveis desta turma deixam o DELETE passar; morre no fim da transacao.
  perform set_config('app.exclusao_de_turma', p_turma_id::text, true);

  -- A cascata EXPLICITA, das folhas para a raiz (toda FK e RESTRICT; a de rascunho e auto-referencia).
  delete from public.arquivo_avaliacoes_v1 x where x.avaliacao_destino_id = any (coalesce(v_aval, '{}'));
  delete from public.vistas_de_avaliacao v where v.avaliacao_id = any (coalesce(v_aval, '{}'));
  delete from public.sessoes_de_aplicacao s where s.avaliacao_id = any (coalesce(v_aval, '{}'))
                                               or s.juntada_de_avaliacao_id = any (coalesce(v_aval, '{}'));
  delete from public.ajustes_de_avaliacao j where j.turma_id = p_turma_id;
  delete from public.avaliacoes a where a.turma_id = p_turma_id;
  delete from public.registros_aula r where r.turma_id = p_turma_id;
  delete from public.marcacoes_de_atividade m where m.turma_id = p_turma_id or m.apoinst_id = any (coalesce(v_apo, '{}'));
  delete from public.atividades_nao_letivas a where a.turma_id = p_turma_id;
  delete from public.apoinst_planejadas a where a.turma_id = p_turma_id;
  delete from public.apoinst_eventos_turmas x where x.turma_id = p_turma_id;
  delete from public.ta_fora_do_dsa x where x.turma_id = p_turma_id;
  delete from public.dsa_regime_da_semana r where r.turma_id = p_turma_id;
  delete from public.dsa_eventos_da_semana e where e.turma_id = p_turma_id;
  delete from public.cronograma_celulas c where c.turma_id = p_turma_id;
  delete from public.cronograma_linhas l where l.turma_id = p_turma_id and l.linha_mae_id is not null;
  delete from public.cronograma_linhas l where l.turma_id = p_turma_id;
  delete from public.cronograma_pendencias p where p.turma_id = p_turma_id;
  delete from public.alocacoes_de_sala x where x.turma_id = p_turma_id;
  delete from public.dias_parados x where x.turma_id = p_turma_id;
  delete from public.feriado_turma x where x.turma_id = p_turma_id;
  delete from public.turma_regime_vigencia x where x.turma_id = p_turma_id;
  delete from public.previstos_proens_turma x where x.turma_id = p_turma_id;
  update public.planejamento_anual x set turma_prevista_id = null where x.turma_prevista_id = p_turma_id;
  delete from public.avaliacoes_curriculo_turma x where x.turma_id = p_turma_id;
  delete from public.turma_disciplina_unidade x where x.turma_disciplina_id = any (coalesce(v_linhas, '{}'));
  delete from public.turma_disciplina_instrutor x where x.turma_disciplina_id = any (coalesce(v_linhas, '{}'));
  delete from public.turma_disciplina x where x.turma_id = p_turma_id;
  delete from public.turma_trocas_de_situacao x where x.turma_id = p_turma_id;
  delete from public.turma_arquivamentos x where x.turma_id = p_turma_id;

  -- A rede de seguranca: nada pode sobrar apontando para a turma (a FK que nascer depois cai aqui, nao num erro cru).
  v_sobras := app.referencias_por_fk('public.turmas'::regclass, array[p_turma_id]);
  if cardinality(v_sobras) > 0 then
    raise exception 'exclusao incompleta: ainda ha registro apontando para a turma (%)', array_to_string(v_sobras, ', ')
      using errcode = '23503', hint = 'registro_com_historico';
  end if;

  delete from public.turmas t where t.id = p_turma_id;
  get diagnostics v_apagadas = row_count;
  if v_apagadas <> 1 then
    raise exception 'a exclusao nao alcancou a turma' using errcode = '42501';
  end if;
  return jsonb_build_object('id', p_turma_id, 'codigo', v_codigo, 'contagens', v_contagens, 'excluido_em', now());
end;
$$;
comment on function app.excluir_turma_com_registros(uuid, text) is
  'Spec 035, D-E21 (08/12/2026): exclusao permanente de turma COM registros — excecao da regra 4, delimitada ao Admin, com '
  'o codigo digitado, o rastro em exclusoes_registradas ANTES (turma, contagens, grade, designacoes) e a cascata explicita '
  'numa transacao; as trilhas imutaveis aceitam o DELETE so com a marca desta funcao. Continua sem policy e sem privilegio '
  'de DELETE para authenticated.';
revoke all on function app.excluir_turma_com_registros(uuid, text) from public, anon;
grant execute on function app.excluir_turma_com_registros(uuid, text) to authenticated;

create or replace function public.excluir_turma_com_registros(p_turma_id uuid, p_codigo_confirmacao text)
returns jsonb language sql security invoker set search_path = pg_catalog, public
as $$ select app.excluir_turma_com_registros(p_turma_id, p_codigo_confirmacao); $$;
revoke all on function public.excluir_turma_com_registros(uuid, text) from public, anon;
grant execute on function public.excluir_turma_com_registros(uuid, text) to authenticated;

-- ------------------------------------------------------------------------------------------- (c) a RC-6 emendada
alter table public.correcoes_de_curriculo alter column justificativa drop not null;
comment on column public.correcoes_de_curriculo.justificativa is
  'Spec 035, D-E22 (08/12/2026): a justificativa deixou de ser obrigatoria — a trilha registra toda correcao do curriculo '
  'em uso, com a justificativa quando houver.';

insert into public.perfil_permissao (perfil, recurso, acao, permitido, observacao)
select p, 'correcao_de_curriculo', 'editar',
       p in ('admin', 'encarregado_administracao_academica', 'ajudante_administracao_academica', 'operador'),
       'Spec 021 (RC-6), emendada pela spec 035 (D-E22, 08/12/2026): corrige o currículo seguido por turma com lançamento '
       '— disciplinas e avaliações previstas —, com a alteração registrada no histórico. Operador, Ajudante, Encarregado e '
       'Admin.'
  from unnest(enum_range(null::public.perfil_usuario)) as p
on conflict (perfil, recurso, acao) do update set permitido = excluded.permitido, observacao = excluded.observacao;

create or replace function app.guardar_curriculo_em_uso()
returns trigger language plpgsql security definer set search_path = pg_catalog, public as $$
declare
  -- O que não é conteúdo: a auditoria, as colunas GERADAS (no BEFORE elas ainda não foram calculadas) e o arquivamento,
  -- que tem função e porteiro próprios (RC-10).
  v_fora           text[] := array['criado_por', 'criado_em', 'editado_por', 'editado_em', 'nome_normalizado',
                                   'semanas', 'ch_semanal', 'arquivado_em', 'arquivado_por'];
  v_procedencia    text[] := array['origem_item', 'origem_ta_aplicacao', 'origem_ta_vista', 'origem_ue',
                                   'ue_decidida_em'];
  v_novo           jsonb := to_jsonb(new) - v_fora;
  v_velho          jsonb;
  v_curriculo      uuid;
  v_curriculo_velho uuid;
  v_campos         text[];
  v_acao           text;
  v_justificativa  text;
begin
  if auth.uid() is null then
    return new;
  end if;
  if tg_op = 'UPDATE' then
    v_velho := to_jsonb(old) - v_fora;
  end if;
  if tg_table_name = 'curriculos' then
    v_novo := v_novo - 'status';
    v_velho := v_velho - 'status';
  end if;

  if tg_table_name = 'curriculos' then
    v_curriculo := new.id;
  elsif tg_table_name in ('unidades_ensino', 'avaliacoes_curriculo') then
    select d.curriculo_id into v_curriculo from public.disciplinas d where d.id = (v_novo ->> 'disciplina_id')::uuid;
    if tg_op = 'UPDATE' then
      select d.curriculo_id into v_curriculo_velho
        from public.disciplinas d where d.id = (v_velho ->> 'disciplina_id')::uuid;
    end if;
  else
    v_curriculo := (v_novo ->> 'curriculo_id')::uuid;
    v_curriculo_velho := (v_velho ->> 'curriculo_id')::uuid;
    if v_curriculo is null and tg_op = 'INSERT' then
      select (array_agg(c.id))[1] into v_curriculo
        from public.curriculos c
       where c.curso_id = (v_novo ->> 'curso_id')::uuid and c.status = 'ativo'
      having count(*) = 1;
    end if;
  end if;

  if not (coalesce(app.curriculo_em_uso_com_lancamento(v_curriculo), false)
          or coalesce(app.curriculo_em_uso_com_lancamento(v_curriculo_velho), false)) then
    return new;
  end if;

  if tg_op = 'UPDATE' then
    select array_agg(k order by k) into v_campos
      from jsonb_object_keys(v_novo) k where (v_velho -> k) is distinct from (v_novo -> k);
    if v_campos is null then
      return new;   -- nada do conteúdo mudou
    end if;
    -- D-24: COMPLETAR o que estava vazio é livre.
    if not exists (select 1 from unnest(v_campos) k
                    where not (k = any (v_procedencia))
                      and jsonb_typeof(v_velho -> k) is distinct from 'null') then
      return new;
    end if;
    v_acao := case
      when v_velho ->> 'status' = 'ativo' and v_novo ->> 'status' = 'inativo' then 'inativar'
      when v_velho ->> 'status' = 'inativo' and v_novo ->> 'status' = 'ativo' then 'reativar'
      else 'alterar' end;
  else
    v_acao := 'incluir';
    select array_agg(k order by k) into v_campos
      from jsonb_object_keys(v_novo) k where jsonb_typeof(v_novo -> k) <> 'null';
  end if;

  -- D-E22 (spec 035): quem corrige é quem tem `correcao_de_curriculo:editar` — Operador, Ajudante, Encarregado e Admin —
  -- e a justificativa é opcional: a trilha registra sempre.
  if coalesce(app.pode('correcao_de_curriculo', 'editar'), false) is not true then
    raise exception 'Este currículo é seguido por turma que já tem lançamento: só o Operador, o Ajudante, o Encarregado '
                    'da Administração Acadêmica e o Admin o corrigem. Completar o que estava vazio é livre.'
      using errcode = '42501', hint = 'curriculo_em_uso';
  end if;
  v_justificativa := nullif(btrim(coalesce(app.justificativa_de_correcao(), '')), '');

  insert into public.correcoes_de_curriculo (curriculo_id, curso_id, tabela, registro_id, acao, campos, antes, depois,
                                             justificativa, autor_id)
  values (v_curriculo, (v_novo ->> 'curso_id')::uuid, tg_table_name, (v_novo ->> 'id')::uuid, v_acao, v_campos,
          case when v_velho is null then null
               else (select jsonb_object_agg(k, v_velho -> k) from unnest(v_campos) k) end,
          (select jsonb_object_agg(k, v_novo -> k) from unnest(v_campos) k),
          v_justificativa, auth.uid());
  return new;
end;
$$;

create or replace function app.proteger_arbitrado()
returns trigger language plpgsql security definer set search_path = pg_catalog, public as $$
declare
  v_toca boolean := false;
begin
  -- A carga (ETL, migration, sincronização) roda sem sessão, como dono: não é afetada.
  if auth.uid() is null then
    return new;
  end if;

  if tg_table_name = 'avaliacoes_curriculo_turma' then
    v_toca := true;   -- todo ajuste por turma é arbitrado ou sugestão
  elsif tg_op = 'INSERT' then
    v_toca := new.origem_item = 'arbitrado'
              or new.origem_ta_aplicacao in ('arbitrado', 'sugestao_planilha')
              or new.origem_ta_vista in ('arbitrado', 'sugestao_planilha')
              or new.origem_ue = 'decisao_ciaara';
  else
    -- D-E22 (spec 035): o que se protege é a ORIGEM arbitrada/sugerida/decidida — mudar o TA de origem «currículo» é
    -- edição do currículo (RC-6 emendada), não arbitragem.
    v_toca := (new.origem_item is distinct from old.origem_item
               and (new.origem_item = 'arbitrado' or old.origem_item = 'arbitrado'))
              or ((new.ta_aplicacao is distinct from old.ta_aplicacao
                   or new.origem_ta_aplicacao is distinct from old.origem_ta_aplicacao)
                  and (new.origem_ta_aplicacao in ('arbitrado', 'sugestao_planilha')
                       or old.origem_ta_aplicacao in ('arbitrado', 'sugestao_planilha')))
              or ((new.ta_vista is distinct from old.ta_vista
                   or new.origem_ta_vista is distinct from old.origem_ta_vista)
                  and (new.origem_ta_vista in ('arbitrado', 'sugestao_planilha')
                       or old.origem_ta_vista in ('arbitrado', 'sugestao_planilha')))
              or (new.origem_ue = 'decisao_ciaara'
                  and (old.origem_ue is distinct from 'decisao_ciaara'
                       or new.unidade_ensino_id is distinct from old.unidade_ensino_id
                       or new.ue_decidida_em is distinct from old.ue_decidida_em))
              or (old.origem_ue = 'decisao_ciaara' and new.origem_ue is distinct from old.origem_ue);
  end if;

  if v_toca and coalesce(app.pode('avaliacoes_curriculo_arbitrado', 'editar'), false) is not true then
    raise exception 'Só o Admin e o Encarregado definem o arbitrado ou nomeiam a UE de uma avaliação do currículo.'
      using errcode = '42501', hint = 'arbitrado_sem_permissao';
  end if;
  return new;
end;
$$;
