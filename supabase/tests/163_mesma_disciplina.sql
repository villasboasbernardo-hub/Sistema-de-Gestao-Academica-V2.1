-- =====================================================================================
-- 163_mesma_disciplina.sql — Bloco 28 (spec 044), itens 8 e 17: quando dois nomes são a mesma disciplina.
-- -------------------------------------------------------------------------------------
-- ⚠️ A LISTA DE CASOS É UMA SÓ: `tests/unidade/mesma-disciplina.test.ts` lê este arquivo e roda os mesmos pares na função da
--    tela. Caso novo entra aqui, e vale para os dois lados.
-- =====================================================================================
begin;
select plan(15);

create temp table casos on commit drop as
select * from json_to_recordset($casos$[
  {"a": "MARÉS.", "b": "Marés", "mesma": true},
  {"a": "HIDROGRAFIA. E NAVEGAÇÃO - ASPECTOS LEGAIS.", "b": "HIDROGRAFIA E NAVEGAÇÃO - ASPECTOS LEGAIS", "mesma": true},
  {"a": "NAVEGAÇÃO: SISTEMAS E NORMAS.", "b": "NAVEGAÇÃO - SISTEMAS E NORMAS", "mesma": true},
  {"a": "TFM.", "b": "TREINAMENTO FÍSICO MILITAR", "mesma": true},
  {"a": "INFO. APLICADA À HIDROGRAFIA.", "b": "INFORMÁTICA APLICADA À HIDROGRAFIA", "mesma": true},
  {"a": "GERENCIAMENTO DE DADOS HIDRO..", "b": "GERENCIAMENTO DE DADOS HIDROGRÁFICOS", "mesma": true},
  {"a": "EQUIP. DE AUX. À NAV.", "b": "EQUIPAMENTOS DE AUXÍLIOS À NAVEGAÇÃO", "mesma": true},
  {"a": "EQUIPAMENTO E SISTEMAS ELETRÔNICOS DE AUXÍLIO À NAVEGAÇÃO", "b": "EQUIPAMENTOS E SISTEMAS ELETRÔNICOS DE AUXÍLIOS À NAVEGAÇÃO.", "mesma": true},
  {"a": "INGLÊS TECNICO", "b": "INGLÊS TÉCNICO.", "mesma": true},
  {"a": "METEOROLOGIA", "b": "METEREOLOGIA", "mesma": false},
  {"a": "OCEANOGRAFIA FÍSICA", "b": "OCEANOGRFIA FÍSICA", "mesma": true},
  {"a": "CARTOGRAFIA NÁUTICA", "b": "CARTORGAFIA NÁUTICA", "mesma": true},
  {"a": "NAVEGAÇÃO I", "b": "NAVEGAÇÃO 1", "mesma": true},
  {"a": "NAVEGAÇÃO I", "b": "NAVEGAÇÃO II", "mesma": false},
  {"a": "NAVEGAÇÃO", "b": "NAVEGAÇÃO I", "mesma": false},
  {"a": "OBSERVAÇÃO METEOROLÓGICA I", "b": "OBSERVAÇÃO METEOROLÓGICA II", "mesma": false},
  {"a": "MÉTODOS DE COMP. AGU-MAG-1", "b": "MÉTODOS DE COMP. AGU-MAG-2", "mesma": false},
  {"a": "SISTEMA EM2040PHS", "b": "SISTEMA EM2041PHS", "mesma": false},
  {"a": "MÓDULO A", "b": "MÓDULO", "mesma": false},
  {"a": "MÓDULO A", "b": "MÓDULO B", "mesma": false},
  {"a": "NAVEGAÇÃO", "b": "NAVEGAÇÃO ASTRONÔMICA", "mesma": false},
  {"a": "NAVEGAÇÃO", "b": "MANOBRAS COM EMBARCAÇÕES MIÚDAS", "mesma": false},
  {"a": "AUXÍLIOS À NAVEGAÇÃO", "b": "PROJETOS DE AUXÍLIOS À NAVEGAÇÃO", "mesma": false},
  {"a": "HIDROGRAFIA", "b": "HIDROGRAFIA E NAVEGAÇÃO", "mesma": false},
  {"a": "EQUIPAMENTOS DE AUXÍLIOS À NAVEGAÇÃO", "b": "EQUIPAMENTOS E SISTEMAS ELETRÔNICOS DE AUXÍLIOS À NAVEGAÇÃO", "mesma": false},
  {"a": "METODOLOGIA DA PESQUISA", "b": "METODOLOGIA DA PESQUISA CIENTÍFICA", "mesma": false},
  {"a": "LEVANTAMENTO HIDROCEANOGRÁFICO DE FIM DE CURSO", "b": "LEVANTAMENTO HIDROGRÁFICO DE FIM DE CURSO", "mesma": false},
  {"a": "FÍSICA", "b": "TÍSICA", "mesma": false}
]$casos$::json) as c(a text, b text, mesma boolean);

select is_empty(
  $$select a, b from casos
     where app.grafia_parecida(app.chave_da_disciplina(a), app.chave_da_disciplina(b)) is distinct from mesma
        or app.grafia_parecida(app.chave_da_disciplina(b), app.chave_da_disciplina(a)) is distinct from mesma$$,
  'spec 044 · cada par do mesmo curso, nos dois sentidos, junta ou separa como a lista diz');
select isnt_empty($$select 1 from casos where mesma$$, 'a lista tem caso que junta');
select isnt_empty($$select 1 from casos where not mesma$$, 'e caso que separa');

-- ── no curso, com três currículos ──
create temp table amostra on commit drop as
select (r.j ->> 'id')::uuid as curso
  from (select to_jsonb(public.criar_curso_com_regime(
    '{"codigo":"P163-A","nome_curso":"Prova 163 A","classificacao":"especial","modalidade":"presencial","duracao_dias":100}',
    '{"regime_tempos":8,"ta_duracao_min":45,"intervalo_manha_min":10,"intervalo_tarde_min":10,"hora_inicio_manha":"07:30","hora_inicio_tarde":"13:30","limite_diario_ead_horas":4,"vigente_de":"2020-01-01"}')) as j) r;
create temp table outro on commit drop as
select (to_jsonb(public.criar_curso_com_regime(
    '{"codigo":"P163-B","nome_curso":"Prova 163 B","classificacao":"especial","modalidade":"presencial","duracao_dias":100}',
    '{"regime_tempos":8,"ta_duracao_min":45,"intervalo_manha_min":10,"intervalo_tarde_min":10,"hora_inicio_manha":"07:30","hora_inicio_tarde":"13:30","limite_diario_ead_horas":4,"vigente_de":"2020-01-01"}')) ->> 'id')::uuid as curso;

insert into public.curriculos (codigo, curso_id, versao, vigente_de, duracao_dias)
select 'CRV-163-' || v, curso, v, make_date(2097 + v, 1, 1), 100 from amostra, generate_series(2, 3) v;

create function pg_temp.disciplina(p_codigo text, p_versao integer, p_nome text, p_tempos integer, p_curso uuid)
returns uuid language sql as $$
  insert into public.disciplinas (codigo, curso_id, curriculo_id, cod_disciplina, nome_disciplina, carga_horaria_tempos)
  select p_codigo, p_curso, c.id, p_codigo, p_nome, p_tempos
    from public.curriculos c where c.curso_id = p_curso and c.versao = p_versao
  returning id;
$$;
select pg_temp.disciplina(v.codigo, v.versao, v.nome, v.tempos, a.curso) from amostra a, (values
  ('163-1-ING', 1, 'INGLÊS TÉCNICO.', 30), ('163-2-ING', 2, 'INGLÊS TECNICO', 20),
  ('163-1-NAV1', 1, 'NAVEGAÇÃO I', 30), ('163-1-NAV2', 1, 'NAVEGAÇÃO II', 30), ('163-2-NAV1', 2, 'Navegação I.', 30),
  -- Parecidas, e JUNTAS no currículo 1: são duas disciplinas.
  ('163-1-OCO', 1, 'OCEANOGRAFIA', 30), ('163-1-OCA', 1, 'OCEANOGRAFIO', 30),
  -- Parecidas, e nunca juntas: uma só.
  ('163-1-CAR', 1, 'CARTOGRAFIA NÁUTICA', 30), ('163-2-CAR', 2, 'CARTOGRFIA NÁUTICA', 30)) v(codigo, versao, nome, tempos);
select pg_temp.disciplina('163-B-ING', 1, 'INGLÊS TÉCNICO', 30, curso) from outro;

create function pg_temp.versoes(p_codigo text) returns text language sql as $$
  select string_agg(d.codigo, ',' order by d.codigo)
    from public.disciplinas o, app.versoes_da_disciplina(o.id) v(id) join public.disciplinas d on d.id = v.id
   where o.codigo = p_codigo;
$$;
select is(pg_temp.versoes('163-1-ING'), '163-1-ING,163-2-ING',
  'a carga mudou de 30 para 20 e o acento sumiu: é a mesma; a de outro curso, não');
select is(pg_temp.versoes('163-1-NAV1'), '163-1-NAV1,163-2-NAV1', 'I junta com I, e nunca com II');
select is(pg_temp.versoes('163-1-NAV2'), '163-1-NAV2', 'II fica só');
select is(pg_temp.versoes('163-1-OCO'), '163-1-OCO', 'duas parecidas no mesmo currículo são duas disciplinas');
select is(pg_temp.versoes('163-2-CAR'), '163-1-CAR,163-2-CAR', 'a mesma parecença, sem currículo em comum, junta');

-- ── a herança (item 17) ──
insert into public.instrutores (codigo, posto_graduacao, esp_hab_obs, nome_completo, categoria, om)
select 'P163-' || n, 'CT', 'QC', 'Prova 163 ' || n, 'Militar da ativa', 'CIAARA' from generate_series(1, 2) n;
insert into public.instrutor_disciplina (codigo, instrutor_id, disciplina_id, status)
select 'V163-' || v.n, i.id, d.id, v.s::public.status_registro
  from (values (1, 'P163-1', '163-1-ING', 'ativo'), (2, 'P163-2', '163-1-ING', 'ativo'),
               (3, 'P163-2', '163-2-ING', 'inativo'), (4, 'P163-1', '163-1-NAV2', 'ativo')) v(n, i, d, s)
  join public.instrutores i on i.codigo = v.i join public.disciplinas d on d.codigo = v.d;

-- A função escreve sem a RLS: sem sessão, e com perfil que não cria disciplina, ela recusa.
insert into auth.users (id, email, aud, role) values
  ('a1630000-0000-0000-0000-000000000001', 't163-admin@ciaara.teste', 'authenticated', 'authenticated'),
  ('a1630000-0000-0000-0000-000000000002', 't163-ope@ciaara.teste', 'authenticated', 'authenticated');
insert into public.usuarios (codigo, auth_user_id, email, nome, perfil, escopo_curso) values
  ('T163-ADM', 'a1630000-0000-0000-0000-000000000001', 't163-admin@ciaara.teste', 'Admin T163', 'admin', 'geral'),
  ('T163-OPE', 'a1630000-0000-0000-0000-000000000002', 't163-ope@ciaara.teste', 'Ope T163', 'operador', 'geral');
select throws_ok($$select app.herdar_habilitacoes(id) from public.disciplinas where codigo = '163-2-ING'$$, '42501',
  'o seu perfil nao cria disciplina neste curso', 'sem sessão, a chamada direta é recusada');
select set_config('request.jwt.claim.sub', 'a1630000-0000-0000-0000-000000000002', true);
set local role authenticated;
select throws_ok(
  $$select app.herdar_habilitacoes(id) from public.disciplinas where codigo = '163-2-ING'$$, '42501',
  'o seu perfil nao cria disciplina neste curso', 'o Operador, que não cria disciplina, é recusado na chamada direta');
reset role;
select is_empty($$select 1 from public.instrutor_disciplina v join public.disciplinas d on d.id = v.disciplina_id
                   where d.codigo = '163-2-ING' and v.status = 'ativo'$$, 'e nada ficou gravado');
select set_config('request.jwt.claim.sub', 'a1630000-0000-0000-0000-000000000001', true);
select is((select app.herdar_habilitacoes(id) from public.disciplinas where codigo = '163-2-ING'), 1,
  'herda quem é habilitado na mesma disciplina; a habilitação que alguém tirou continua tirada');
select is((select app.herdar_habilitacoes(id) from public.disciplinas where codigo = '163-2-ING'), 0,
  'chamar de novo não repete');
select is((select app.herdar_habilitacoes(id) from public.disciplinas where codigo = '163-2-NAV1'), 0,
  'NAVEGAÇÃO I não herda de NAVEGAÇÃO II');
select is((select app.herdar_habilitacoes(id) from public.disciplinas where codigo = '163-B-ING'), 0,
  'o curso novo não herda, com o mesmo nome');

select * from finish();
rollback;
