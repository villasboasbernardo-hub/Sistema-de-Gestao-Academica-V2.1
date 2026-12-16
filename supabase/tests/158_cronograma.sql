-- =====================================================================================
-- 158_cronograma.sql — Spec 035 (Épico 7): o previsto do cronograma, a trilha, a alocação de sala e a view por instrutor.
-- -------------------------------------------------------------------------------------
-- Estrutura e regra de banco (DoD 3). Permissão NÃO mora aqui (DoD 4): quem prova «quem pode o quê» é
-- `tests/invariantes/rls/cronograma.test.ts`, com sessão. O que se prova do porteiro da RPC é que ela levanta exceção por
-- conta própria sem sessão (gotcha 15) — e isso é pgTAP.
-- =====================================================================================
begin;
select plan(33);

-- ── estrutura ──
select has_table('public', 'cronograma_linhas', 'Épico 7 · cronograma_linhas existe');
select has_table('public', 'cronograma_celulas', 'Épico 7 · cronograma_celulas existe');
select has_table('public', 'cronograma_alteracoes', 'Épico 7 · a trilha existe');
select has_table('public', 'alocacoes_de_sala', 'Épico 7 · alocacoes_de_sala existe');
select ok(
  (select bool_and(relrowsecurity) from pg_class where oid in (
    'public.cronograma_linhas'::regclass, 'public.cronograma_celulas'::regclass, 'public.cronograma_alteracoes'::regclass,
    'public.cronograma_importacoes'::regclass, 'public.cronograma_pendencias'::regclass,
    'public.alocacoes_de_sala'::regclass)),
  'Épico 7 · as seis tabelas têm RLS');
select is(
  (select count(*)::int from pg_policy where polcmd = 'd'), 0,
  'Regra 4 · ZERO policies FOR DELETE no catálogo inteiro — o cronograma não acrescentou nenhuma');
select is(
  (select array_agg(polcmd::text order by polcmd) from pg_policy where polrelid = 'public.cronograma_alteracoes'::regclass),
  array['r'], 'FR-002 · a trilha tem UMA policy, de leitura');
select ok(
  not has_table_privilege('authenticated', 'public.cronograma_alteracoes', 'INSERT')
  and not has_table_privilege('authenticated', 'public.cronograma_linhas', 'DELETE')
  and not has_table_privilege('authenticated', 'public.alocacoes_de_sala', 'DELETE'),
  'Regra 4 · authenticated não escreve na trilha nem apaga linha ou alocação (revoke)');
select ok(
  (select reloptions @> array['security_invoker=true'] from pg_class where oid = 'public.vw_cronograma_fatos_por_instrutor'::regclass),
  'Gotcha 10 · vw_cronograma_fatos_por_instrutor com security_invoker');
select is(
  (select count(*)::int from pg_constraint where conrelid = 'public.alocacoes_de_sala'::regclass and contype = 'x'), 0,
  'RF-CRONOS-10 / RN-CONF-01 · NENHUMA EXCLUDE em alocacoes_de_sala — sobreposição é alerta na leitura');
select set_eq(
  $$select perfil::text from public.perfil_permissao where recurso = 'cronograma' and acao = 'ler' and permitido$$,
  $$select unnest(enum_range(null::public.perfil_usuario))::text$$,
  'C-10 · cronograma:ler em todos os perfis');
select set_eq(
  $$select perfil::text from public.perfil_permissao where recurso = 'cronograma' and acao = 'editar' and permitido$$,
  $$values ('admin'), ('encarregado_administracao_academica'), ('ajudante_administracao_academica')$$,
  'Spec 044, item 5 · cronograma:editar no Admin, no Encarregado e no Ajudante da Adm. Acadêmica');
select is(
  (select valor from public.config_parametros where chave = 'cronograma.limite_semanal_instrutor' and status = 'ativo'),
  '15', 'C-12 · o limite semanal do instrutor é parâmetro (15)');

-- ── a amostra ──
insert into public.cursos (id, codigo, nome_curso, classificacao, modalidade, duracao_dias) values
  ('d1580000-0000-0000-0000-000000000001', 'T158-CR', 'Curso do 158', 'regular', 'presencial', 30);
insert into public.turmas (id, curso_id, turma, ano_letivo, status, modalidade, data_inicio, data_termino) values
  ('d1585000-0000-0000-0000-000000000001', 'd1580000-0000-0000-0000-000000000001', null, 2048, 'planejada', 'presencial',
   '2048-03-02', '2048-06-30');
insert into public.cronograma_linhas (id, turma_id, tipo, rotulo, sigla, ch_prevista, ordem) values
  ('d1581000-0000-0000-0000-000000000001', 'd1585000-0000-0000-0000-000000000001', 'disciplina', 'NAVEGAÇÃO', 'I', 20, 1);

select ok((select codigo ~ '^CRL-[0-9]{6}$' from public.cronograma_linhas where id = 'd1581000-0000-0000-0000-000000000001'),
  'o código da linha nasce do DEFAULT (CRL-NNNNNN)');

select throws_ok(
  $$insert into public.cronograma_linhas (turma_id, tipo, rotulo, ordem) values ('d1585000-0000-0000-0000-000000000001', 'subitem', '↳ x', 2)$$,
  '23514', null, 'crl_subitem_tem_mae · subitem sem mãe recusado');
-- ── D-E11: o cronograma NÃO guarda instrutor; o subitem aponta a designação da ficha ──
select hasnt_column('public', 'cronograma_linhas', 'instrutor_id',
  'D-E11 · cronograma_linhas não tem instrutor_id — quem ministra é a designação da ficha');
select hasnt_column('public', 'cronograma_linhas', 'responsavel_coletivo',
  'D-E14 · cronograma_linhas não tem responsável coletivo — a ficha não o aceita');
select hasnt_table('public', 'cronograma_apelidos_de_instrutor',
  'D-E11 · o de-para de instrutor (texto com nome de pessoa) saiu do banco');
select ok(
  exists (select 1 from pg_constraint where conrelid = 'public.cronograma_linhas'::regclass
           and conname = 'crl_designacao_so_em_subitem' and contype = 'c'),
  'D-E11 · só o subitem aponta designação (CHECK)');
select throws_ok(
  $$insert into public.cronograma_linhas (turma_id, tipo, linha_mae_id, rotulo, ordem, turma_disciplina_instrutor_id)
    values ('d1585000-0000-0000-0000-000000000001', 'subitem', 'd1581000-0000-0000-0000-000000000001', '↳ x', 3,
            gen_random_uuid())$$,
  '23514', 'A designação não é desta turma e desta disciplina.',
  'D-E11 · o subitem não aponta designação de outra turma ou disciplina (gatilho, antes do FK)');
insert into public.cronograma_importacoes (id, tipo, nome_arquivo, md5) values
  ('d1583000-0000-0000-0000-000000000001', 'cronos', 'amostra-158.xlsx', md5('158'));
select throws_ok(
  $$insert into public.cronograma_pendencias (importacao_id, tipo, descricao)
    values ('d1583000-0000-0000-0000-000000000001', 'instrutor_sem_par', 'texto qualquer')$$,
  '23514', null, 'D-E13 · pendência de instrutor (traz nome de pessoa) não entra no banco');
select throws_ok(
  $$insert into public.cronograma_celulas (linha_id, turma_id, semana, ta)
    values ('d1581000-0000-0000-0000-000000000001', 'd1585000-0000-0000-0000-000000000001', '2048-03-03', 4)$$,
  '23514', null, 'crc_semana_e_segunda · terça-feira recusada: a semana é a segunda-feira');
select throws_ok(
  $$insert into public.cronograma_celulas (linha_id, turma_id, semana, ta)
    values ('d1581000-0000-0000-0000-000000000001', gen_random_uuid(), '2048-03-02', 4)$$,
  '23514', null, 'o gatilho recusa a célula cuja turma não é a da linha');

-- ── a trilha ──
insert into public.cronograma_celulas (id, linha_id, turma_id, semana, ta) values
  ('d1582000-0000-0000-0000-000000000001', 'd1581000-0000-0000-0000-000000000001', 'd1585000-0000-0000-0000-000000000001', '2048-03-02', 4);
update public.cronograma_celulas set ta = 6 where id = 'd1582000-0000-0000-0000-000000000001';
update public.cronograma_celulas set ta = 6 where id = 'd1582000-0000-0000-0000-000000000001';
update public.cronograma_linhas set ch_prevista = 24 where id = 'd1581000-0000-0000-0000-000000000001';
select results_eq(
  $$select campo, antes, depois from public.cronograma_alteracoes
     where linha_id = 'd1581000-0000-0000-0000-000000000001' order by registrado_em, campo$$,
  $$values ('linha', null::jsonb, jsonb_build_object('tipo', 'disciplina', 'rotulo', 'NAVEGAÇÃO', 'sigla', 'I', 'disciplina_id', null,
                                                     'turma_disciplina_instrutor_id', null, 'ch_prevista', 20, 'ordem', 1)),
           ('ta', null::jsonb, '4'::jsonb), ('ta', '4'::jsonb, '6'::jsonb), ('ch_prevista', '20'::jsonb, '24'::jsonb)$$,
  'FR-002 · a trilha ganha linha no INSERT e em cada campo que muda; a gravação igual não conta');
select throws_ok($$update public.cronograma_alteracoes set campo = 'x'$$, '42501', null, 'FR-002 · UPDATE na trilha recusado');
select throws_ok($$delete from public.cronograma_alteracoes$$, '42501', null, 'FR-002 · DELETE na trilha recusado');
select throws_ok($$truncate public.cronograma_alteracoes$$, '42501', null,
  'FR-002 · TRUNCATE na trilha recusado (o gatilho de comando pega também a service_role)');

-- ── a RPC sem sessão ──
select throws_ok(
  $$select public.gravar_previsto_da_turma('d1585000-0000-0000-0000-000000000001', '[]'::jsonb, null)$$,
  '42501', null, 'Gotcha 15 · a RPC recusa sem sessão (app.pode devolve false, nunca nulo)');

-- ── a alocação ──
select throws_ok(
  $$insert into public.alocacoes_de_sala (turma_id, sala_id, inicio, fim)
    select 'd1585000-0000-0000-0000-000000000001', id, '2048-03-09', '2048-03-02' from public.config_listas where lista = 'salas' limit 1$$,
  '23514', null, 'asl_periodo_coerente · fim antes do início recusado');
select throws_ok(
  $$insert into public.alocacoes_de_sala (turma_id, sala_id, inicio, fim)
    select 'd1585000-0000-0000-0000-000000000001', id, '2048-03-02', '2048-03-06' from public.config_listas where lista <> 'salas' limit 1$$,
  '23514', null, 'o gatilho recusa sala que não está na lista de salas');
select lives_ok(
  $$insert into public.alocacoes_de_sala (turma_id, sala_id, inicio, fim)
    select 'd1585000-0000-0000-0000-000000000001', id, '2048-03-02', '2048-03-06' from public.config_listas where lista = 'salas' limit 1;
    insert into public.alocacoes_de_sala (turma_id, sala_id, inicio, fim)
    select 'd1585000-0000-0000-0000-000000000001', id, '2048-03-02', '2048-03-06' from public.config_listas where lista = 'salas' limit 1$$,
  'RN-CONF-01 · duas alocações na mesma sala e semana são ACEITAS pelo banco — a sobreposição é alerta da leitura');

-- ── a view por instrutor abre os adicionais ──
insert into public.instrutores (id, codigo, posto_graduacao, esp_hab_obs, nome_completo, categoria, om) values
  ('d1583000-0000-0000-0000-000000000001', 'T158-A', 'CT', '-EF', 'Instrutor A do 158', 'Militar', 'CIAARA'),
  ('d1583000-0000-0000-0000-000000000002', 'T158-B', 'CT', '-EF', 'Instrutor B do 158', 'Militar', 'CIAARA');
insert into public.disciplinas (id, curso_id, curriculo_id, cod_disciplina, nome_disciplina, carga_horaria_tempos)
select 'd1584000-0000-0000-0000-000000000001', 'd1580000-0000-0000-0000-000000000001', id, 'T158-0001', 'Navegação do 158', 20
  from public.curriculos where curso_id = 'd1580000-0000-0000-0000-000000000001';
insert into public.registros_aula (codigo, data, turma_id, curso_id, disciplina_id, instrutor_id, instrutores_adicionais,
                                   tempos_consumidos, ta_inicial, conteudo_resumo, salvo)
values ('T158-REG-001', '2048-03-03', 'd1585000-0000-0000-0000-000000000001', 'd1580000-0000-0000-0000-000000000001',
        'd1584000-0000-0000-0000-000000000001', 'd1583000-0000-0000-0000-000000000001',
        array['d1583000-0000-0000-0000-000000000002']::uuid[], 3, 1, 'Aula a dois', true);
select results_eq(
  $$select instrutor_id, tempos from public.vw_cronograma_fatos_por_instrutor
     where turma_id = 'd1585000-0000-0000-0000-000000000001' order by instrutor_id$$,
  $$values ('d1583000-0000-0000-0000-000000000001'::uuid, 3), ('d1583000-0000-0000-0000-000000000002'::uuid, 3)$$,
  'FR-007 / RD-9 · a aula com adicional aparece UMA vez por instrutor, cada um com os TA inteiros');
select is(
  (select sum(tempos)::int from public.vw_chd_por_fato where turma_id = 'd1585000-0000-0000-0000-000000000001'), 3,
  'FR-007 · e a turma conta a mesma aula UMA vez em vw_chd_por_fato');

select * from finish();
rollback;
