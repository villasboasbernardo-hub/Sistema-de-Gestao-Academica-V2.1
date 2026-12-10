-- =================================================================================
-- 105 — Curso inativo (Épico 5, fatia (a), migration 7)
--
-- O QUÊ  : curso inativo continua **legível e alcançável** no escopo, e **não recebe escrita
--          nova** em nenhuma das tabelas que dependem dele; reativar é só a situação, decidida
--          POR VALOR; desativar exige permissão e nenhuma turma pendente.
--          FR-017 a FR-017.9 · SC-001.3, SC-001.5 · invariantes I-9 e I-10.
--
-- ⚠️ A COMPLETUDE SE PROVA POR ENUMERAÇÃO, NÃO POR AMOSTRAGEM (exigência de Bernardo Villas Boas,
--    18/09/2026). O risco aqui **não é uma policy quebrar** — é **uma ficar de fora**, e a tabela
--    seguir aceitando escrita em curso inativo, em silêncio, sem erro nenhum. Testar policy por
--    policy não pega isso: o que pega é afirmar o **conjunto**. É a mesma passagem que o
--    `010_estrutura.sql` fez, de contagem para conjunto de nomes, e pelo mesmo motivo.
--
-- ⚠️ E O COMPORTAMENTO NÃO SE PROVA AQUI. Este arquivo roda como **dono do schema**, e sob
--    privilégio de dono **a RLS não se aplica**: uma asserção de "esta escrita é recusada pela
--    policy" passaria com a RLS desligada. As recusas com `42501`, o `UPDATE` que devolve zero
--    linhas e o **caso que discrimina** estão em `tests/invariantes/rls/cursos-e-turmas.test.ts`,
--    com sessão autenticada de verdade (`CLAUDE.md`, *Definition of Done* item 4).
--    Aqui ficam: a **enumeração** das policies, e o que é **gatilho ou função** — que valem para o
--    dono do schema tanto quanto para qualquer um.
-- =================================================================================

begin;
select plan(16);

-- --------------------------------------------------------------------------- amostra
insert into auth.users (id, email, aud, role) values
  ('a0000000-0000-0000-0000-000000000105', 't105-admin@ciaara.teste', 'authenticated', 'authenticated'),
  ('a0000000-0000-0000-0000-000000000106', 't105-ope@ciaara.teste', 'authenticated', 'authenticated');
insert into public.usuarios (codigo, auth_user_id, email, nome, perfil, escopo_curso) values
  ('T105-USR-ADM', 'a0000000-0000-0000-0000-000000000105', 't105-admin@ciaara.teste', 'Admin T105', 'admin', 'geral'),
  ('T105-USR-OPE', 'a0000000-0000-0000-0000-000000000106', 't105-ope@ciaara.teste', 'Ope T105', 'operador', 'expedito');
select set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-000000000105', true);

create function pg_temp.recusa(p_sql text) returns jsonb
language plpgsql as $f$
declare
  v_hint text;
  v_detail text;
  v_json jsonb;
begin
  execute p_sql;
  return jsonb_build_object('recusou', false);
exception when others then
  get stacked diagnostics v_hint = pg_exception_hint, v_detail = pg_exception_detail;
  begin
    v_json := nullif(v_detail, '')::jsonb;
  exception when others then
    v_json := to_jsonb(v_detail);
  end;
  return jsonb_build_object('recusou', true, 'sqlstate', sqlstate, 'hint', v_hint, 'detail', v_json);
end;
$f$;

select public.criar_curso_com_regime(
  '{"codigo":"T105-EXP","nome_curso":"Curso T105 expedito","classificacao":"expedito",
    "modalidade":"presencial","duracao_dias":10}'::jsonb,
  '{"regime_tempos":8,"ta_duracao_min":45,"intervalo_manha_min":10,"intervalo_tarde_min":10,
    "hora_inicio_manha":"07:30","hora_inicio_tarde":"13:30","vigente_de":"2020-01-01"}'::jsonb);

create temporary table _t105 as select id as curso_id from public.cursos where codigo = 'T105-EXP';

insert into public.disciplinas (id, codigo, curso_id, cod_disciplina, nome_disciplina, carga_horaria_tempos) values
  ('20500000-0000-0000-0000-000000000001', 'T105-D1', (select curso_id from _t105), 'T105', 'Disciplina T105', 30);

-- =================================================================================
-- A ENUMERAÇÃO — o conjunto, não as instâncias
-- =================================================================================
--
-- A lista das tabelas é a do `data-model.md` §3, transcrita. Tabela nova que passe a depender
-- do curso entra AQUI e na migration, juntas — como a lista do `FR-021.2`.
create temporary table _protegidas as
select * from (values
  ('turmas',                     'curso_em_oferta'),
  ('curso_regime_historico',     'curso_em_oferta'),
  ('responsaveis_curso',         'curso_em_oferta'),
  ('disciplinas',                'curso_em_oferta'),
  ('unidades_ensino',            'curso_em_oferta'),
  -- Spec 014, PR 4: `avaliacoes_planejadas` SAIU (só leitura, sem policy de escrita, FR-039.1) e entram as
  -- três tabelas da E-4: o item do currículo (curso), o ajuste por turma (turma) e a sessão de vista (curso
  -- da avaliação-mãe).
  ('avaliacoes_curriculo',       'curso_em_oferta'),
  ('avaliacoes_curriculo_turma', 'turma_em_oferta'),
  ('vistas_de_avaliacao',        'curso_em_oferta'),
  -- Emenda de 15/10/2026 (16/10/2026): a sessão de aplicação 2..N espelha as policies da sessão de vista.
  ('sessoes_de_aplicacao',       'curso_em_oferta'),
  ('registros_aula',             'curso_em_oferta'),
  ('avaliacoes',                 'curso_em_oferta'),
  ('janelas_curso',              'curso_em_oferta'),
  ('planejamento_anual',         'curso_em_oferta'),
  ('turma_disciplina',           'turma_em_oferta'),
  ('turma_disciplina_instrutor', 'turma_em_oferta'),
  -- Fatia (b), 25/09/2026. REGRA DOS VALORES ESPERADOS: (a) — a tabela nova do caso 5 do
  -- rateio (A-1) espelha as policies de `turma_disciplina_instrutor`, e por isso carrega a
  -- mesma condicao de oferta. Nao declara-la aqui faria a assercao acusar policy legitima.
  ('turma_disciplina_unidade',   'turma_em_oferta'),
  ('atividades_nao_letivas',     'turma_em_oferta'),
  -- Spec 014, PR 1 (14/10/2026). REGRA DOS VALORES ESPERADOS: (a) — as duas tabelas novas recebem a
  -- mesma condição: o dia parado espelha a atividade da turma, e o limite é dado do curso.
  ('dias_parados',               'turma_em_oferta'),
  ('limites_curriculo',          'curso_em_oferta'),
  -- Spec 014, PR 1.1: `reservas_proens` SAIU (ficou só de leitura, sem policy de escrita) e o previsto
  -- por turma entrou no lugar dela, com a mesma regra de oferta.
  ('previstos_proens_turma',     'turma_em_oferta'),
  -- Spec 017 (Bloco 2, M1), 19/10/2026. REGRA DOS VALORES ESPERADOS: (a) — o TA fora do DSA é lançamento da
  -- turma (D-COR-3): registrar e desfazer exigem a turma em oferta, como o dia parado e o previsto do PROENS.
  ('ta_fora_do_dsa',             'turma_em_oferta'),
  -- Spec 018 (Bloco 3), 20/10/2026. REGRA DOS VALORES ESPERADOS: (a) — o regime nomeado é dado do curso, com as
  -- policies de `curso_regime_historico`: criar e editar exigem o curso em oferta.
  ('regimes_de_horario',         'curso_em_oferta'),
  -- Spec 021 (Bloco 6), 21/10/2026. REGRA DOS VALORES ESPERADOS: (a) — o currículo é dado do curso (RC-1): editá-lo
  -- exige o curso em oferta. ⚠️ UMA policy só (editar): o currículo nasce com o curso ou pela cópia, sem INSERT.
  ('curriculos',                 'curso_em_oferta'),
  -- Spec 031 (Bloco 16, ajuste D), 31/10/2026. REGRA DOS VALORES ESPERADOS: (a) — o ajuste manual da avaliação é dado
  -- da turma: gravar exige a turma em oferta. UMA policy só (criar): a tabela é só de acréscimo, sem UPDATE.
  ('ajustes_de_avaliacao',       'turma_em_oferta'),
  -- Spec 033 (Bloco 18, M1), 03/11/2026. REGRA DOS VALORES ESPERADOS: (a) — a AEC prevista é dado do currículo (como o
  -- limite: curso em oferta); a APOINST planejada e a marcação à mão são dado da turma (turma em oferta).
  ('aec_previstas_curriculo',    'curso_em_oferta'),
  ('apoinst_planejadas',         'turma_em_oferta'),
  ('marcacoes_de_atividade',     'turma_em_oferta'),
  -- Spec 035 (Épico 7), 08/12/2026. REGRA DOS VALORES ESPERADOS: (a) — o previsto do cronograma e a alocação de sala são
  -- dado da turma: criar e editar exigem a turma em oferta (como `ta_fora_do_dsa`). ⚠️ O CI pegou a primeira versão, em
  -- que só o `criar` tinha a condição: a asserção de cima listou os `editar` pelo nome.
  ('cronograma_linhas',          'turma_em_oferta'),
  ('cronograma_celulas',         'turma_em_oferta'),
  ('alocacoes_de_sala',          'turma_em_oferta'),
  ('instrutor_disciplina',       'disciplina_em_oferta')
) as v(tabela, chave);

-- ⚠️ ESTA É A ASSERÇÃO QUE PEGA O QUE FALTA. Ela lista, pelo nome, toda policy de escrita de uma
--    tabela protegida que NÃO carrega a condição de oferta. Uma policy esquecida aparece aqui;
--    quinze testes de comportamento, um por tabela, não a mostrariam — mostrariam só que as
--    quatorze que alguém lembrou de testar funcionam.
select is_empty(
  $$select (p.polrelid::regclass)::text || ' · ' || p.polname
      from pg_policy p
      join _protegidas t on t.tabela = (p.polrelid::regclass)::text
     where p.polcmd in ('a', 'w')
       and coalesce(pg_get_expr(p.polqual, p.polrelid), '')
           || coalesce(pg_get_expr(p.polwithcheck, p.polrelid), '') not like '%' || t.chave || '%'$$,
  'FR-017.5 · NENHUMA policy de escrita das tabelas protegidas ficou sem a condicao de oferta'
);

-- E o contrapeso da enumeracao: o conjunto de TABELAS cobertas e exatamente o declarado. Sem esta,
-- apagar uma linha da lista acima faria a assercao de cima passar por ter menos o que conferir.
select results_eq(
  $$select t.tabela from _protegidas t order by t.tabela$$,
  $$select (p.polrelid::regclass)::text from pg_policy p
     where p.polcmd in ('a', 'w')
       and coalesce(pg_get_expr(p.polqual, p.polrelid), '')
           || coalesce(pg_get_expr(p.polwithcheck, p.polrelid), '') ~ '(curso|turma|disciplina)_em_oferta'
     group by 1 order by 1$$,
  'FR-017.5 · e o conjunto de tabelas com a condicao e EXATAMENTE o declarado — nem mais, nem menos'
);

select is(
  (select count(*)::int from pg_policy p
     join _protegidas t on t.tabela = (p.polrelid::regclass)::text
    where p.polcmd in ('a', 'w')),
  -- REGRA DOS VALORES ESPERADOS: (a), 25/09/2026 — o numero novo e o correto. Entrou
  -- `turma_disciplina_unidade` (caso 5 do rateio, A-1), com as suas DUAS policies de
  -- escrita, espelhando `turma_disciplina_instrutor`: 30 + 2 = 32, em 16 tabelas. O que a
  -- assercao prova continua o mesmo — duas por tabela protegida, criar e editar.
  -- Spec 014, PR 1: + `dias_parados` e `limites_curriculo`, duas cada — 32 + 4 = 36, em 18 tabelas.
  -- PR 1.1: − `reservas_proens` (só leitura) + `previstos_proens_turma` — continua 36, em 18.
  -- PR 4: − `avaliacoes_planejadas` (só leitura) + as três da E-4 — 36 − 2 + 6 = 40, em 20.
  -- Emenda de 15/10/2026 (E-6, 16/10/2026): + `sessoes_de_aplicacao`, duas — 40 + 2 = 42, em 21.
  -- Spec 017 (Bloco 2, M1, 19/10/2026): + `ta_fora_do_dsa`, duas (registrar e desfazer) — 42 + 2 = 44, em 22.
  -- Spec 018 (Bloco 3, 20/10/2026): + `regimes_de_horario`, duas (criar e editar) — 44 + 2 = 46, em 23.
  -- Spec 021 (Bloco 6, 21/10/2026): + `curriculos`, UMA (editar; o currículo nasce com o curso ou pela cópia) — 46 + 1 = 47, em 24.
  -- Spec 031 (Bloco 16, ajuste D, 31/10/2026): + `ajustes_de_avaliacao`, UMA (criar; só de acréscimo) — 47 + 1 = 48, em 25.
  -- Spec 033 (Bloco 18, M1, 03/11/2026): + `aec_previstas_curriculo` e `apoinst_planejadas`, duas cada (criar e editar),
  -- e `marcacoes_de_atividade`, UMA (criar; só de acréscimo) — 48 + 5 = 53, em 28.
  -- Spec 035 (Épico 7, 08/12/2026): + `cronograma_linhas`, `cronograma_celulas` e `alocacoes_de_sala`, duas cada (criar e
  -- editar) — 53 + 6 = 59, em 31.
  59,
  'FR-017.5 · sao 59 policies de escrita em 31 tabelas — duas por tabela (criar e editar), menos o curriculo, que so se edita, e o ajuste da avaliacao e a marcacao a mao, que so se criam'
);

-- ---------------------------------------------------------------- a exclusao DECLARADA, nao ausente
-- ⚠️ AUSENCIA SILENCIOSA NUMA LISTA DE ENUMERACAO E LIDA COMO ESQUECIMENTO pela proxima pessoa que
--    for acrescentar uma tabela (exigencia de Bernardo Villas Boas, 18/09/2026). `usuario_curso` tem
--    `curso_id` e policies de escrita e NAO recebe a condicao de oferta — de proposito.
--
--    MOTIVO, e ele e de SEGURANCA: o FR-017.5 existe para que curso inativo nao receba DADO
--    ACADEMICO novo. Designacao de acesso nao e dado academico — e controle de acesso, e prende-lo
--    machuca nos dois sentidos: com o UPDATE protegido nao se REVOGA quem saiu da funcao (e poder
--    revogar acesso nunca pode depender do estado do objeto acessado — seria regressao de seguranca
--    disfarcada de regra de integridade), e com o INSERT protegido nao se CONCEDE acesso a quem
--    precise consultar o historico do curso arquivado, que e o caso real da substituicao de um
--    Encarregado de Curso.
create temporary table _fora_de_proposito as
select * from (values
  ('usuario_curso', 'designacao de acesso, nao dado academico — ver data-model §3, 18/09/2026')
) as v(tabela, motivo);

-- E o conjunto das EXCLUIDAS tambem e fechado: tabela nova com `curso_id` e escrita que nasca sem a
-- condicao aparece aqui PELO NOME, em vez de passar por nao estar em lista nenhuma.
select results_eq(
  $$select t.tabela from _fora_de_proposito t order by t.tabela$$,
  $$select distinct (p.polrelid::regclass)::text
      from pg_policy p
      join information_schema.columns c
        on c.table_schema = 'public'
       and c.table_name   = (p.polrelid::regclass)::text
       and c.column_name  = 'curso_id'
     where p.polcmd in ('a', 'w')
       and coalesce(pg_get_expr(p.polqual, p.polrelid), '')
           || coalesce(pg_get_expr(p.polwithcheck, p.polrelid), '') !~ '(curso|turma|disciplina)_em_oferta'
     order by 1$$,
  'FR-017.5 · as tabelas com curso_id que NAO tem a condicao sao exatamente as excluidas de proposito'
);

-- ⚠️ E `cursos_editar` NAO carrega a condicao, de proposito: a excecao cirurgica da reativacao mora
--    no GATILHO, e nao na policy. Uma policy que recusasse escrita em curso inativo tornaria o curso
--    IRREATIVAVEL — o estado seria absorvente, e so a migration seguinte o tiraria de la.
select is_empty(
  $$select polname from pg_policy
     where polrelid = 'public.cursos'::regclass and polcmd in ('a', 'w')
       and coalesce(pg_get_expr(polqual, polrelid), '')
           || coalesce(pg_get_expr(polwithcheck, polrelid), '') like '%em_oferta%'$$,
  'FR-017.7 · `cursos` NAO recebe a condicao — senao o curso inativo nunca mais seria reativado'
);

-- =================================================================================
-- O ALCANCE — curso inativo continua alcancavel (FR-017.1)
-- =================================================================================
update public.cursos set status = 'inativo' where id = (select curso_id from _t105);

select ok(
  (select curso_id from _t105) in (select app.cursos_do_usuario()),
  'FR-017.1 · o ramo do Admin devolve o curso INATIVO — desativar nao e esconder'
);

select set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-000000000106', true);
select ok(
  (select curso_id from _t105) in (select app.cursos_do_usuario()),
  'FR-017.1 · e o ramo do Operador tambem, dentro do escopo dele'
);
select set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-000000000105', true);

-- =================================================================================
-- A REATIVACAO — decidida POR VALOR, e provada pelo CAMINHO REAL (FR-017.7)
-- =================================================================================
--
-- ⚠️ PELO CAMINHO REAL, E NAO PELO LIMPO (exigência de Bernardo Villas Boas, 18/09/2026). A regra
--    foi escrita em termos de VALOR ALTERADO, e nao de coluna enviada, EXATAMENTE porque formulario
--    reenvia a linha inteira. Provar so com um `UPDATE` que manda a situacao sozinha deixaria a
--    garantia inteira sem prova: seria testar o caminho que o requisito NAO precisou prever.
select lives_ok(
  $$update public.cursos set
      status = 'ativo',
      codigo = codigo, nome_curso = nome_curso, classificacao = classificacao,
      modalidade = modalidade, proposito = proposito, limite_turmas_ano = limite_turmas_ano,
      duracao_semanas = duracao_semanas, duracao_dias = duracao_dias,
      prioridade_alocacao = prioridade_alocacao
    where id = (select curso_id from _t105)$$,
  'FR-017.7 · reativar REENVIANDO A LINHA INTEIRA e aceito — a regra e por valor, e o formulario reenvia tudo'
);

update public.cursos set status = 'inativo' where id = (select curso_id from _t105);
select is(
  (pg_temp.recusa(
     $$update public.cursos set status = 'ativo', proposito = 'mudou junto'
        where id = (select curso_id from _t105)$$) ->> 'hint'),
  'curso_inativo_so_reativa',
  'FR-017.7 · mas mudar a situacao E outra coluna junto e RECUSADO — reativar nao carrega edicao a reboque'
);

select lives_ok(
  $$update public.cursos set status = 'ativo' where id = (select curso_id from _t105)$$,
  'FR-017.7 · e a situacao sozinha, claro, tambem passa'
);

-- =================================================================================
-- A DESATIVACAO — permissao e nenhuma turma pendente (FR-017.4)
-- =================================================================================
insert into public.turmas (id, curso_id, turma, ano_letivo, status, modalidade) values
  ('50500000-0000-0000-0000-000000000001', (select curso_id from _t105), 'T1', 2050, 'planejada', 'presencial');

select results_eq(
  $$select r ->> 'hint', r -> 'detail' -> 'turmas' -> 0 ->> 'codigo'
      from (select pg_temp.recusa(
              $x$update public.cursos set status = 'inativo' where id = (select curso_id from _t105)$x$) as r) x$$,
  $$values ('curso_com_turma_pendente'::text, 'T105-EXP T1 2050'::text)$$,
  'FR-017.4 · desativar com turma planejada e RECUSADO, e a recusa NOMEIA a turma'
);

update public.turmas set status = 'concluida' where id = '50500000-0000-0000-0000-000000000001';
select lives_ok(
  $$update public.cursos set status = 'inativo' where id = (select curso_id from _t105)$$,
  'FR-017.4 · com a turma concluida, a desativacao passa'
);

-- ⚠️ SEM SESSAO, A DESATIVACAO E RECUSADA — e e o achado A-4: a `service_role` nao tem perfil, e a
--    guarda exige `cursos.desativar`. "Por qualquer caminho" inclui o caminho da carga.
update public.cursos set status = 'ativo' where id = (select curso_id from _t105);
select set_config('request.jwt.claim.sub', null, true);
select is(
  (pg_temp.recusa(
     $$update public.cursos set status = 'inativo' where id = (select curso_id from _t105)$$) ->> 'hint'),
  'situacao_sem_permissao',
  'FR-017 · sem sessao (o caminho da carga) a desativacao e recusada — a guarda vale por qualquer caminho'
);
select set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-000000000105', true);

-- =================================================================================
-- `sincronizar_habilitacoes` COM CURSO DE VERDADE DESATIVADO (FR-017.9)
-- =================================================================================
--
-- ⚠️ COM CURSO REALMENTE DESATIVADO, e nao simulado (exigência de 18/09/2026). A pesquisa (R-2)
--    apontou que esta funcao quebraria no PRIMEIRO curso desativado: ela inativa habilitacoes por
--    diferenca, e a escrita em `instrutor_disciplina` de curso inativo passa a ser recusada.
insert into public.instrutores (id, codigo, posto_graduacao, esp_hab_obs, nome_completo, categoria, om) values
  ('40500000-0000-0000-0000-000000000001', 'T105-INS', 'CT', '-EF', 'Instrutor T105', 'Militar', 'CIAARA');
insert into public.instrutor_disciplina (codigo, instrutor_id, disciplina_id) values
  ('VIN-T105-1', '40500000-0000-0000-0000-000000000001', '20500000-0000-0000-0000-000000000001');

update public.cursos set status = 'inativo' where id = (select curso_id from _t105);

select lives_ok(
  $$select public.sincronizar_habilitacoes('40500000-0000-0000-0000-000000000001', array[]::uuid[])$$,
  'FR-017.9 · sincronizar IGNORA disciplina de curso inativo na inativacao — nao quebra no primeiro curso desativado'
);

select is(
  (select status::text from public.instrutor_disciplina where codigo = 'VIN-T105-1'),
  'ativo',
  'FR-017.9 · e a habilitacao existente no curso inativo fica INTACTA — o passado nao se reescreve'
);

select is(
  (pg_temp.recusa(
     $$select public.sincronizar_habilitacoes('40500000-0000-0000-0000-000000000001',
         array['20500000-0000-0000-0000-000000000001']::uuid[])$$) ->> 'hint'),
  'habilitacao_em_curso_inativo',
  'FR-017.9 · e MARCAR disciplina de curso inativo e recusado, com a mensagem de negocio'
);

select * from finish();
rollback;
