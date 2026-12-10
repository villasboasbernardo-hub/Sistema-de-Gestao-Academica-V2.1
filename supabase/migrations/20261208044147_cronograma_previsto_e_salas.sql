-- =================================================================================
-- Spec 035 · Épico 7 — Cronogramas: o PREVISTO por turma, a importação, as pendências, o de-para de instrutor, a
-- alocação de sala por período e a view dos fatos por instrutor.
-- Data local: 08/12/2026 (o carimbo do nome é UTC; não renomear).
--
-- Decisão de Bernardo Villas Boas (08/12/2026): o Épico 7 SEM Gantt e SEM motor preditivo — os cronogramas no formato das
-- planilhas da Divisão (CRONOS e Calendário PROENS), previsto × executado, Calendário PROENS e Alocação por sala.
-- Regra 9.4 (emenda de 19/10/2026): esta migration SÓ ACRESCENTA — tipos, sequências, tabelas, uma view, uma função, dois
--   recursos na matriz e um parâmetro. Nenhuma tabela, view ou função existente muda. `planejamento_anual` (do motor, 0
--   linhas) fica como está (C-3 da spec).
--
-- O que faz:
--   1. `cronograma_linhas` e `cronograma_celulas` — o previsto de uma turma como a aba CRONOS o escreve: linhas (disciplina,
--      subitem «↳», LP, FE, TR, administração, extraclasse, semana especial) e o TA por semana (a segunda-feira). As linhas
--      de TOTAL e a META não são gravadas: a grade as calcula (C-14). Códigos `CRL-`/`CRC-`.
--   2. `cronograma_alteracoes` — a trilha SÓ DE ACRÉSCIMO de toda gravação (importação ou edição na grade): quem, quando,
--      campo, antes, depois, importação. Imutável inclusive para a `service_role` (padrão de `previstos_proens_alteracoes`).
--   3. `cronograma_importacoes` (`CRI-`) e `cronograma_pendencias` (`CRP-`) — cada arquivo recebido e o que não casou.
--   4. `cronograma_apelidos_de_instrutor` (`CRN-`) — o de-para «texto da planilha → instrutor (ou coletivo)» decidido pelo
--      Admin. ⚠️ NOME É DADO PESSOAL: só quem tem `cronograma:editar` lê.
--   5. `alocacoes_de_sala` (`ASL-`) — turma × sala × período. ⚠️ NENHUMA `EXCLUDE`: sobreposição é ALERTA calculado na
--      leitura (`RN-CONF-01`, `RF-CRONOS-10` — planejamento e leitura, nunca reserva de recurso).
--   6. `vw_cronograma_fatos_por_instrutor` (`security_invoker`) — os fatos lançados e SALVOS com o instrutor que ministrou,
--      um por instrutor da aula (o da aula e cada adicional — RD-9). ⚠️ NÃO substitui `vw_chd_por_fato`: o total da turma
--      continua vindo dela; esta só serve à visão por instrutor.
--   7. `public.gravar_previsto_da_turma(uuid, jsonb, uuid)` — grava o lote de uma turma (tudo ou nada), `SECURITY INVOKER`
--      (a RLS vale), com porteiro `cronograma:editar` na forma que não falha aberto (gotcha 15).
--   8. A matriz: `cronograma:ler` nos nove perfis (C-10: «Visualização vê tudo»; emenda nominal ao RF-CRONOS-09) e
--      `cronograma:editar` só no Admin. O parâmetro `cronograma.limite_semanal_instrutor` = 15 (regra 8).
--
-- Reversão (só com as tabelas vazias; com dado, é decisão de Bernardo): `drop function public.gravar_previsto_da_turma`,
--   `drop view public.vw_cronograma_fatos_por_instrutor`, `drop table` das 7 tabelas (as células antes das linhas; a
--   trilha por último), `drop function` dos gatilhos e dos geradores de código, `drop sequence` (6), `drop type` (3), a matriz
--   a `permitido = false` (sem delete, regra 4) e o parâmetro `status = 'inativo'`. O roteiro executável é
--   `specs/035-epico-7-cronogramas/reversao.sql`, provado numa base descartável.
-- =================================================================================

-- ---------------------------------------------------------------- 0. os tipos (domínio normativo fechado: as linhas da planilha)
create type public.tipo_linha_cronograma as enum
  ('disciplina', 'subitem', 'lp', 'feriados', 'tr', 'administracao', 'extraclasse', 'semana_especial');
create type public.tipo_importacao_cronograma as enum ('cronos', 'proens');
create type public.situacao_pendencia_cronograma as enum ('aberta', 'resolvida', 'sem_objeto');

-- ---------------------------------------------------------------- 1. os códigos (gotcha 5.1: o DEFAULT roda com os direitos de quem insere)
create sequence app.cronograma_linhas_codigo_seq as bigint;
create sequence app.cronograma_celulas_codigo_seq as bigint;
create sequence app.cronograma_importacoes_codigo_seq as bigint;
create sequence app.cronograma_pendencias_codigo_seq as bigint;
create sequence app.cronograma_apelidos_codigo_seq as bigint;
create sequence app.alocacoes_de_sala_codigo_seq as bigint;

create or replace function app.proximo_codigo_cronograma_linha()
returns text language sql security definer set search_path = pg_catalog, public as $$
  select 'CRL-' || lpad(nextval('app.cronograma_linhas_codigo_seq')::text, 6, '0');
$$;
create or replace function app.proximo_codigo_cronograma_celula()
returns text language sql security definer set search_path = pg_catalog, public as $$
  select 'CRC-' || lpad(nextval('app.cronograma_celulas_codigo_seq')::text, 6, '0');
$$;
create or replace function app.proximo_codigo_cronograma_importacao()
returns text language sql security definer set search_path = pg_catalog, public as $$
  select 'CRI-' || lpad(nextval('app.cronograma_importacoes_codigo_seq')::text, 6, '0');
$$;
create or replace function app.proximo_codigo_cronograma_pendencia()
returns text language sql security definer set search_path = pg_catalog, public as $$
  select 'CRP-' || lpad(nextval('app.cronograma_pendencias_codigo_seq')::text, 6, '0');
$$;
create or replace function app.proximo_codigo_cronograma_apelido()
returns text language sql security definer set search_path = pg_catalog, public as $$
  select 'CRN-' || lpad(nextval('app.cronograma_apelidos_codigo_seq')::text, 6, '0');
$$;
create or replace function app.proximo_codigo_alocacao_de_sala()
returns text language sql security definer set search_path = pg_catalog, public as $$
  select 'ASL-' || lpad(nextval('app.alocacoes_de_sala_codigo_seq')::text, 6, '0');
$$;
do $$
declare f text;
begin
  foreach f in array array['proximo_codigo_cronograma_linha', 'proximo_codigo_cronograma_celula',
                           'proximo_codigo_cronograma_importacao', 'proximo_codigo_cronograma_pendencia',
                           'proximo_codigo_cronograma_apelido', 'proximo_codigo_alocacao_de_sala'] loop
    execute format('revoke all on function app.%I() from public, anon', f);
    execute format('grant execute on function app.%I() to authenticated, service_role', f);
  end loop;
end $$;

-- ---------------------------------------------------------------- 2. a importação (antes das linhas: as linhas a referenciam)
create table public.cronograma_importacoes (
  id                 uuid primary key default gen_random_uuid(),
  codigo             text not null unique default app.proximo_codigo_cronograma_importacao(),
  tipo               public.tipo_importacao_cronograma not null,
  nome_arquivo       text not null check (length(btrim(nome_arquivo)) between 1 and 200),
  md5                text not null check (md5 ~ '^[0-9a-f]{32}$'),
  versao             text check (versao is null or length(versao) <= 40),
  resumo             jsonb not null default '{}'::jsonb,
  status             public.status_registro not null default 'ativo',
  origem_migracao_v1 text,
  criado_por         uuid,
  criado_em          timestamptz not null default now(),
  editado_por        uuid,
  editado_em         timestamptz
);
comment on table public.cronograma_importacoes is
  'Spec 035 (Épico 7), FR-016/FR-019: cada arquivo CRONOS ou PROENS gravado pela tela — nome, md5, versão lida do nome e o '
  'resumo (abas casadas, linhas, TA, divergências). A PRÉVIA não grava nada: a linha nasce na confirmação.';
create trigger trg_cronograma_importacoes_auditoria before insert or update on public.cronograma_importacoes
  for each row execute function app.set_auditoria();

-- ---------------------------------------------------------------- 3. as linhas do previsto
create table public.cronograma_linhas (
  id                   uuid primary key default gen_random_uuid(),
  codigo               text not null unique default app.proximo_codigo_cronograma_linha(),
  turma_id             uuid not null references public.turmas(id) on delete restrict,
  tipo                 public.tipo_linha_cronograma not null,
  linha_mae_id         uuid references public.cronograma_linhas(id) on delete restrict,
  disciplina_id        uuid references public.disciplinas(id) on delete restrict,
  rotulo               text not null check (length(btrim(rotulo)) between 1 and 200),
  sigla                text check (sigla is null or length(sigla) <= 20),
  parte                text check (parte is null or length(parte) <= 60),
  instrutor_id         uuid references public.instrutores(id) on delete restrict,
  responsavel_coletivo text check (responsavel_coletivo is null or length(btrim(responsavel_coletivo)) between 1 and 120),
  ch_prevista          integer check (ch_prevista is null or ch_prevista >= 0),
  conta_na_numeracao   boolean not null default true,
  ordem                integer not null,
  importacao_id        uuid references public.cronograma_importacoes(id) on delete restrict,
  status               public.status_registro not null default 'ativo',
  origem_migracao_v1   text,
  criado_por           uuid,
  criado_em            timestamptz not null default now(),
  editado_por          uuid,
  editado_em           timestamptz,
  constraint crl_subitem_tem_mae check ((tipo = 'subitem') = (linha_mae_id is not null)),
  constraint crl_disciplina_so_em_disciplina check (disciplina_id is null or tipo in ('disciplina', 'subitem')),
  constraint crl_instrutor_ou_coletivo check (instrutor_id is null or responsavel_coletivo is null),
  constraint crl_especial_sem_ch check (tipo <> 'semana_especial' or ch_prevista is null)
);
comment on table public.cronograma_linhas is
  'Spec 035 (Épico 7), FR-001: uma linha do PREVISTO de uma turma, como a aba CRONOS a escreve — disciplina, subitem «↳» (por '
  'instrutor ou parte), LP, feriados, TR, administração, extraclasse ou semana especial (TREINAMENTO CIAA, RECON, LHFC, '
  'ENCERRAMENTO). TOTAL e META não são gravados: a grade calcula (C-14). «A definir» é derivado: disciplina/subitem sem '
  'instrutor e sem coletivo. Nada é apagado: reimportar inativa o que saiu (FR-002).';
comment on column public.cronograma_linhas.conta_na_numeracao is
  'false na semana especial cuja coluna é «---» na planilha (não conta na numeração da semana do cronograma, C-4).';
comment on column public.cronograma_linhas.importacao_id is 'Nula = linha criada ou editada na grade pelo Admin.';
create index cronograma_linhas_turma_idx on public.cronograma_linhas (turma_id, ordem);
create index cronograma_linhas_mae_idx on public.cronograma_linhas (linha_mae_id);
create index cronograma_linhas_instrutor_idx on public.cronograma_linhas (instrutor_id);
create unique index cronograma_linhas_ordem_unica on public.cronograma_linhas (turma_id, ordem) where status = 'ativo';
create trigger trg_cronograma_linhas_auditoria before insert or update on public.cronograma_linhas
  for each row execute function app.set_auditoria();

-- ---------------------------------------------------------------- 4. as células
create table public.cronograma_celulas (
  id                 uuid primary key default gen_random_uuid(),
  codigo             text not null unique default app.proximo_codigo_cronograma_celula(),
  linha_id           uuid not null references public.cronograma_linhas(id) on delete restrict,
  turma_id           uuid not null references public.turmas(id) on delete restrict,
  semana             date not null,
  ta                 integer not null check (ta >= 0),
  importacao_id      uuid references public.cronograma_importacoes(id) on delete restrict,
  status             public.status_registro not null default 'ativo',
  origem_migracao_v1 text,
  criado_por         uuid,
  criado_em          timestamptz not null default now(),
  editado_por        uuid,
  editado_em         timestamptz,
  constraint crc_semana_e_segunda check (extract(isodow from semana) = 1)
);
comment on table public.cronograma_celulas is
  'Spec 035 (Épico 7), FR-001: o TA de uma linha do previsto numa semana (`semana` = a segunda-feira ISO). `turma_id` repete '
  'o da linha (conferido por gatilho) para a RLS não precisar de junção. Editar grava o valor novo na mesma célula; a trilha '
  'guarda o anterior.';
create unique index cronograma_celulas_unica on public.cronograma_celulas (linha_id, semana) where status = 'ativo';
create index cronograma_celulas_turma_semana_idx on public.cronograma_celulas (turma_id, semana);
create trigger trg_cronograma_celulas_auditoria before insert or update on public.cronograma_celulas
  for each row execute function app.set_auditoria();

create or replace function app.guardar_celula_do_cronograma()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_turma uuid;
begin
  select l.turma_id into v_turma from public.cronograma_linhas l where l.id = new.linha_id;
  if v_turma is null then
    raise exception 'A linha do cronograma nao existe.' using errcode = '23503', hint = 'cronograma_linha_inexistente';
  end if;
  if new.turma_id is distinct from v_turma then
    raise exception 'A turma da celula nao e a da linha.' using errcode = '23514', hint = 'cronograma_celula_turma_divergente';
  end if;
  return new;
end;
$$;
revoke all on function app.guardar_celula_do_cronograma() from public, anon, authenticated;
create trigger trg_cronograma_celulas_guarda before insert or update on public.cronograma_celulas
  for each row execute function app.guardar_celula_do_cronograma();

-- ---------------------------------------------------------------- 5. a trilha, só de acréscimo
create table public.cronograma_alteracoes (
  id            uuid primary key default gen_random_uuid(),
  turma_id      uuid not null,
  linha_id      uuid not null,
  celula_id     uuid,
  semana        date,
  campo         text not null,
  antes         jsonb,
  depois        jsonb,
  importacao_id uuid,
  autor_id      uuid,
  -- ⚠️ `clock_timestamp()`, e não `now()`: a importação grava dezenas de linhas e centenas de células NUMA transação, e
  --    `now()` é constante dentro dela — a trilha inteira sairia com o mesmo instante, sem ordem entre os eventos.
  registrado_em timestamptz not null default clock_timestamp()
);
comment on table public.cronograma_alteracoes is
  'Spec 035 (Épico 7), FR-002: a trilha do previsto — campo, antes, depois, quem (`auth.uid()`), quando e a importação. Só de '
  'acréscimo: UPDATE, DELETE e TRUNCATE recusados por gatilho de comando, inclusive para a service_role. ⚠️ Sem FK para a '
  'linha nem para a célula (como `previstos_proens_alteracoes`): o rastro não pode impedir que a linha deixe de existir numa '
  'amostra de teste.';
create index cronograma_alteracoes_turma_idx on public.cronograma_alteracoes (turma_id, registrado_em);
create index cronograma_alteracoes_linha_idx on public.cronograma_alteracoes (linha_id);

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
comment on function app.registrar_alteracao_do_cronograma() is
  'Alimenta `cronograma_alteracoes` a cada INSERT e a cada UPDATE que muda algo nas linhas e nas células do previsto. '
  'SECURITY DEFINER: a trilha não tem policy de escrita.';
revoke all on function app.registrar_alteracao_do_cronograma() from public, anon, authenticated;
create trigger trg_cronograma_linhas_trilha after insert or update on public.cronograma_linhas
  for each row execute function app.registrar_alteracao_do_cronograma();
create trigger trg_cronograma_celulas_trilha after insert or update on public.cronograma_celulas
  for each row execute function app.registrar_alteracao_do_cronograma();

create or replace function app.cronograma_alteracoes_imutavel()
returns trigger language plpgsql set search_path = pg_catalog, public as $$
begin
  raise exception 'A trilha do cronograma é só de acréscimo: % não é permitido.', tg_op
    using errcode = '42501', hint = 'trilha_do_cronograma_imutavel',
          detail = 'Corrigir o previsto é gravar valor novo, que deixa linha nova na trilha (regra 5).';
end;
$$;
revoke all on function app.cronograma_alteracoes_imutavel() from public, anon, authenticated;
create trigger trg_cronograma_alteracoes_imutavel before update or delete on public.cronograma_alteracoes
  for each statement execute function app.cronograma_alteracoes_imutavel();
create trigger trg_cronograma_alteracoes_sem_truncate before truncate on public.cronograma_alteracoes
  for each statement execute function app.cronograma_alteracoes_imutavel();

-- ---------------------------------------------------------------- 6. as pendências e o de-para de instrutor
create table public.cronograma_pendencias (
  id                 uuid primary key default gen_random_uuid(),
  codigo             text not null unique default app.proximo_codigo_cronograma_pendencia(),
  importacao_id      uuid not null references public.cronograma_importacoes(id) on delete restrict,
  turma_id           uuid references public.turmas(id) on delete restrict,
  aba                text,
  tipo               text not null check (length(tipo) between 1 and 40),
  descricao          text not null check (length(btrim(descricao)) between 1 and 1000),
  dados              jsonb not null default '{}'::jsonb,
  situacao           public.situacao_pendencia_cronograma not null default 'aberta',
  resolucao          jsonb,
  resolvida_por      uuid,
  resolvida_em       timestamptz,
  status             public.status_registro not null default 'ativo',
  origem_migracao_v1 text,
  criado_por         uuid,
  criado_em          timestamptz not null default now(),
  editado_por        uuid,
  editado_em         timestamptz,
  constraint crp_resolucao_coerente check ((situacao = 'aberta') = (resolvida_em is null))
);
comment on table public.cronograma_pendencias is
  'Spec 035 (Épico 7), FR-018/FR-021: o que a importação não casou — turma, disciplina ou instrutor sem par, instrutor '
  'ambíguo (com os candidatos em `dados`), CH diferente do currículo, texto em célula, total ou META que diverge, aba '
  'duplicada, data do PROENS diferente, sala sem turma. Nunca trava a importação; o Admin resolve na tela.';
create index cronograma_pendencias_importacao_idx on public.cronograma_pendencias (importacao_id, situacao);
create index cronograma_pendencias_turma_idx on public.cronograma_pendencias (turma_id);
create trigger trg_cronograma_pendencias_auditoria before insert or update on public.cronograma_pendencias
  for each row execute function app.set_auditoria();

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

-- ---------------------------------------------------------------- 7. a alocação de sala
create table public.alocacoes_de_sala (
  id                 uuid primary key default gen_random_uuid(),
  codigo             text not null unique default app.proximo_codigo_alocacao_de_sala(),
  turma_id           uuid not null references public.turmas(id) on delete restrict,
  sala_id            uuid not null references public.config_listas(id) on delete restrict,
  inicio             date not null,
  fim                date not null,
  origem             text not null default 'tela' check (origem in ('tela', 'proens')),
  importacao_id      uuid references public.cronograma_importacoes(id) on delete restrict,
  observacao         text check (observacao is null or length(observacao) <= 500),
  status             public.status_registro not null default 'ativo',
  origem_migracao_v1 text,
  criado_por         uuid,
  criado_em          timestamptz not null default now(),
  editado_por        uuid,
  editado_em         timestamptz,
  constraint asl_periodo_coerente check (fim >= inicio)
);
comment on table public.alocacoes_de_sala is
  'Spec 035 (Épico 7), FR-014, RF-CRONOS-09/10: a turma numa sala (`config_listas`, lista `salas`) num período — a turma '
  'pode trocar de sala no meio do curso. ⚠️ PLANEJAMENTO E LEITURA, NUNCA RESERVA DE RECURSO: não há EXCLUDE; duas turmas '
  'na mesma sala na mesma semana são ALERTA na grade (RN-CONF-01, RN-DEG-02). Carga inicial da aba «Alocação por sala» do '
  'PROENS (origem = proens); o Admin edita pela tela (origem = tela).';
create index alocacoes_de_sala_sala_idx on public.alocacoes_de_sala (sala_id, inicio);
create index alocacoes_de_sala_turma_idx on public.alocacoes_de_sala (turma_id);
create trigger trg_alocacoes_de_sala_auditoria before insert or update on public.alocacoes_de_sala
  for each row execute function app.set_auditoria();

create or replace function app.guardar_alocacao_de_sala()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.config_listas c where c.id = new.sala_id and c.lista = 'salas') then
    raise exception 'A sala nao esta na lista de salas.' using errcode = '23514', hint = 'sala_fora_da_lista';
  end if;
  return new;
end;
$$;
revoke all on function app.guardar_alocacao_de_sala() from public, anon, authenticated;
create trigger trg_alocacoes_de_sala_guarda before insert or update on public.alocacoes_de_sala
  for each row execute function app.guardar_alocacao_de_sala();

-- ---------------------------------------------------------------- 8. RLS
alter table public.cronograma_importacoes          enable row level security;
alter table public.cronograma_linhas               enable row level security;
alter table public.cronograma_celulas              enable row level security;
alter table public.cronograma_alteracoes           enable row level security;
alter table public.cronograma_pendencias           enable row level security;
alter table public.cronograma_apelidos_de_instrutor enable row level security;
alter table public.alocacoes_de_sala               enable row level security;

-- Leitura: quem alcança a turma (os nove perfis têm `cronograma:ler`; o alcance recorta o Operador e o Encarregado de Curso).
create policy cronograma_linhas_ler on public.cronograma_linhas for select to authenticated
  using (coalesce(app.pode('cronograma', 'ler'), false) and app.alcanca_turma(turma_id));
create policy cronograma_celulas_ler on public.cronograma_celulas for select to authenticated
  using (coalesce(app.pode('cronograma', 'ler'), false) and app.alcanca_turma(turma_id));
create policy cronograma_alteracoes_ler on public.cronograma_alteracoes for select to authenticated
  using (coalesce(app.pode('cronograma', 'ler'), false) and app.alcanca_turma(turma_id));
create policy alocacoes_de_sala_ler on public.alocacoes_de_sala for select to authenticated
  using (coalesce(app.pode('cronograma', 'ler'), false) and app.alcanca_turma(turma_id));

-- Escrita: só `cronograma:editar` (o Admin), na turma alcançada e EM OFERTA — criar e editar (FR-017.5 da spec 009: curso
-- inativo não recebe dado acadêmico novo; o previsto e a alocação de sala são dado da turma, como `ta_fora_do_dsa`).
create policy cronograma_linhas_criar on public.cronograma_linhas for insert to authenticated
  with check (coalesce(app.pode('cronograma', 'editar'), false) and app.alcanca_turma(turma_id) and app.turma_em_oferta(turma_id));
create policy cronograma_linhas_editar on public.cronograma_linhas for update to authenticated
  using      (coalesce(app.pode('cronograma', 'editar'), false) and app.alcanca_turma(turma_id))
  with check (coalesce(app.pode('cronograma', 'editar'), false) and app.alcanca_turma(turma_id) and app.turma_em_oferta(turma_id));
create policy cronograma_celulas_criar on public.cronograma_celulas for insert to authenticated
  with check (coalesce(app.pode('cronograma', 'editar'), false) and app.alcanca_turma(turma_id) and app.turma_em_oferta(turma_id));
create policy cronograma_celulas_editar on public.cronograma_celulas for update to authenticated
  using      (coalesce(app.pode('cronograma', 'editar'), false) and app.alcanca_turma(turma_id))
  with check (coalesce(app.pode('cronograma', 'editar'), false) and app.alcanca_turma(turma_id) and app.turma_em_oferta(turma_id));
create policy alocacoes_de_sala_criar on public.alocacoes_de_sala for insert to authenticated
  with check (coalesce(app.pode('cronograma', 'editar'), false) and app.alcanca_turma(turma_id) and app.turma_em_oferta(turma_id));
create policy alocacoes_de_sala_editar on public.alocacoes_de_sala for update to authenticated
  using      (coalesce(app.pode('cronograma', 'editar'), false) and app.alcanca_turma(turma_id))
  with check (coalesce(app.pode('cronograma', 'editar'), false) and app.alcanca_turma(turma_id) and app.turma_em_oferta(turma_id));

-- Importações, pendências e apelidos: só quem edita (o apelido traz nome de pessoa).
create policy cronograma_importacoes_ler on public.cronograma_importacoes for select to authenticated
  using (coalesce(app.pode('cronograma', 'editar'), false));
create policy cronograma_importacoes_criar on public.cronograma_importacoes for insert to authenticated
  with check (coalesce(app.pode('cronograma', 'editar'), false));
create policy cronograma_importacoes_editar on public.cronograma_importacoes for update to authenticated
  using (coalesce(app.pode('cronograma', 'editar'), false)) with check (coalesce(app.pode('cronograma', 'editar'), false));
create policy cronograma_pendencias_ler on public.cronograma_pendencias for select to authenticated
  using (coalesce(app.pode('cronograma', 'editar'), false));
create policy cronograma_pendencias_criar on public.cronograma_pendencias for insert to authenticated
  with check (coalesce(app.pode('cronograma', 'editar'), false));
create policy cronograma_pendencias_editar on public.cronograma_pendencias for update to authenticated
  using (coalesce(app.pode('cronograma', 'editar'), false)) with check (coalesce(app.pode('cronograma', 'editar'), false));
create policy cronograma_apelidos_ler on public.cronograma_apelidos_de_instrutor for select to authenticated
  using (coalesce(app.pode('cronograma', 'editar'), false));
create policy cronograma_apelidos_criar on public.cronograma_apelidos_de_instrutor for insert to authenticated
  with check (coalesce(app.pode('cronograma', 'editar'), false));
create policy cronograma_apelidos_editar on public.cronograma_apelidos_de_instrutor for update to authenticated
  using (coalesce(app.pode('cronograma', 'editar'), false)) with check (coalesce(app.pode('cronograma', 'editar'), false));

revoke delete, truncate on public.cronograma_importacoes, public.cronograma_linhas, public.cronograma_celulas,
  public.cronograma_pendencias, public.cronograma_apelidos_de_instrutor, public.alocacoes_de_sala from authenticated, anon;
revoke insert, update, delete, truncate on public.cronograma_alteracoes from authenticated, anon;

-- ---------------------------------------------------------------- 9. a view dos fatos por instrutor
create view public.vw_cronograma_fatos_por_instrutor with (security_invoker = true) as
select r.turma_id,
       coalesce(ue.disciplina_id, r.disciplina_id) as disciplina_id,
       r.data,
       r.tempos_consumidos::integer as tempos,
       'aula'::text as origem,
       'CHD'::text as categoria,
       i.instrutor_id
  from public.registros_aula r
  left join public.unidades_ensino ue on ue.id = r.unidade_ensino_id
  cross join lateral (
    select r.instrutor_id
    union
    select unnest(coalesce(r.instrutores_adicionais, '{}'::uuid[]))
  ) as i(instrutor_id)
 where r.status = 'ativo' and r.salvo and i.instrutor_id is not null
union all
select f.turma_id, f.disciplina_id, f.data, f.tempos::integer, 'fora_do_dsa', 'CHD', f.instrutor_id
  from public.ta_fora_do_dsa f
 where f.status = 'ativo' and f.instrutor_id is not null
union all
select n.turma_id, n.disciplina_id, n.data, n.tempos_consumidos::integer, 'atividade',
       case when n.conta_como = 'CHD' then 'CHD' else n.categoria_normativa::text end,
       n.instrutor_id
  from public.atividades_nao_letivas n
 where n.status = 'ativo' and n.salvo and n.turma_id is not null and n.instrutor_id is not null;

comment on view public.vw_cronograma_fatos_por_instrutor is
  'Spec 035 (Épico 7), FR-007: os fatos SALVOS com quem ministrou — a aula abre o instrutor e cada adicional (RD-9: cada um '
  'com os TA inteiros), o TA fora do DSA e a atividade com instrutor. ⚠️ Só para a visão POR INSTRUTOR: o total da turma '
  'continua vindo de `vw_chd_por_fato` (a aula com dois instrutores conta uma vez lá e duas aqui, de propósito). Avaliação '
  'não entra: ela não tem instrutor ministrante.';
revoke all on public.vw_cronograma_fatos_por_instrutor from anon;
revoke insert, update, delete, truncate on public.vw_cronograma_fatos_por_instrutor from authenticated;
grant select on public.vw_cronograma_fatos_por_instrutor to authenticated;

-- ---------------------------------------------------------------- 10. a gravação do lote de uma turma (tudo ou nada)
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
revoke all on function public.gravar_previsto_da_turma(uuid, jsonb, uuid) from public, anon;
grant execute on function public.gravar_previsto_da_turma(uuid, jsonb, uuid) to authenticated;

-- ---------------------------------------------------------------- 11. a matriz e o parâmetro
insert into public.perfil_permissao (perfil, recurso, acao, permitido, observacao)
select p, 'cronograma', 'ler', true,
       'Spec 035 (Épico 7), C-10: lê todas as visões do cronograma (inclusive salas — emenda ao RF-CRONOS-09, nominal no pedido '
       'de 08/12/2026: «Visualização: vê tudo»). O alcance de curso continua recortando.'
  from unnest(enum_range(null::public.perfil_usuario)) as p
on conflict (perfil, recurso, acao) do update set permitido = excluded.permitido, observacao = excluded.observacao;

insert into public.perfil_permissao (perfil, recurso, acao, permitido, observacao)
select p, 'cronograma', 'editar', p = 'admin',
       'Spec 035 (Épico 7), FR-003: importa o CRONOS/PROENS, edita o previsto na grade, resolve pendências e cadastra a '
       'alocação de sala. Só o Admin.'
  from unnest(enum_range(null::public.perfil_usuario)) as p
on conflict (perfil, recurso, acao) do update set permitido = excluded.permitido, observacao = excluded.observacao;

insert into public.config_parametros (chave, valor, tipo, unidade, descricao, fundamento_normativo, editavel_por)
values ('cronograma.limite_semanal_instrutor', '15', 'inteiro', 'TA/semana',
        'Limite geral de TA por semana de um instrutor no planejamento (recorta as faixas 10–15 e 16–20 da visão por instrutor '
        'do cronograma). Alerta, nunca bloqueio (RN-DEG-02).',
        'CRONOS 2027 v13, PREMISSAS: «Limite por instrutor em cada curso: 15 TA/semana»; spec 035, C-12', 'admin')
on conflict do nothing;
