-- =====================================================================================
-- 157_curriculos_2027.sql — Bloco 19 (spec 034): os currículos de 2027 do C-Ap-HN, do C-Ap-FR e do CAHO
-- -------------------------------------------------------------------------------------
-- A migration `20261207200144_curriculos_2027.sql` é de DADO e se ABSTÉM numa base sem os cursos (o `db reset` do
-- CI). Como no `112`, nenhuma asserção é pulada: cada uma compara com o valor certo PARA O ESTADO da base — os números
-- do documento quando a carga está presente, ZERO quando não está. O que ela não admite é o meio.
--
-- E a parte que importa para o DSA (D-1, Bernardo Villas Boas, 07/12/2026: "C-Ap-HN e C-Ap-FR nascem SEM UE e
-- marcados como currículo por competências, para o DSA das turmas de 2027 lançar sem UE; teste provando isso") roda
-- SEMPRE: uma turma num currículo por competências sem UE grava aula sem UE (disciplina + tópico, D-DSA-1) e recusa a
-- aula sem UE e sem tópico. Na base carregada, a turma é do CURRÍCULO DE 2027 DE VERDADE do C-Ap-HN; sem a carga, de
-- uma amostra com o mesmo desenho. A turma da prova nasce e morre nesta transação: nenhuma turma real troca de
-- currículo (D-11 — a troca é de Bernardo, pela tela).
-- =====================================================================================
begin;
select plan(13);

create temporary view carregada as
  select exists (select 1 from public.curriculos where origem_migracao_v1 = '20261207200144_curriculos_2027.sql') as sim;
create temporary view novos as
  select c.codigo as curso, cr.*
    from public.curriculos cr join public.cursos c on c.id = cr.curso_id
   where cr.origem_migracao_v1 = '20261207200144_curriculos_2027.sql';

-- ============================================ a carga está inteira, ou ausente
select is(
  (select count(*)::int from novos),
  (select case when sim then 3 else 0 end from carregada),
  'Bloco 19 · três currículos de 2027 com a carga (C-Ap-HN, C-Ap-FR, CAHO), nenhum sem ela');

select set_eq(
  $$select curso, vigente_de, curriculo_modelo, duracao_semanas::int, duracao_dias from novos$$,
  $$select x.* from (values ('C-Ap-HN', date '2027-01-01', 'competencias', 31, 155),
                            ('C-Ap-FR', date '2027-01-01', 'competencias', 16, 80),
                            ('CAHO',    date '2027-01-01', 'unidades_de_ensino', 50, 350))
                      x(curso, vigente_de, modelo, semanas, dias), carregada where carregada.sim$$,
  'D-1 · vigência 01/01/2027; C-Ap-HN e C-Ap-FR POR COMPETÊNCIAS, o CAHO por UE; semanas e dias do documento (os dias do CAHO, D-8)');

select set_eq(
  $$select n.curso, count(d.id)::int, sum(d.carga_horaria_tempos)::int
      from novos n join public.disciplinas d on d.curriculo_id = n.id and d.status = 'ativo' group by n.curso$$,
  $$select x.* from (values ('C-Ap-HN', 18, 1145), ('C-Ap-FR', 9, 535), ('CAHO', 21, 1668)) x(c, n, ch), carregada
     where carregada.sim$$,
  'as disciplinas e a CH de cada currículo novo são as da tabela "Disciplinas e Cargas Horárias" do documento');

select is_empty(
  $$select n.curso, u.codigo from novos n
      join public.disciplinas d on d.curriculo_id = n.id
      join public.unidades_ensino u on u.disciplina_id = d.id
     where n.curriculo_modelo = 'competencias'$$,
  'D-1 · o C-Ap-HN e o C-Ap-FR de 2027 nascem SEM UE NENHUMA — o documento não tem UE');

select is(
  (select count(*)::int from novos n join public.disciplinas d on d.curriculo_id = n.id
     join public.unidades_ensino u on u.disciplina_id = d.id and u.status = 'ativo' where n.curso = 'CAHO'),
  (select case when sim then 131 else 0 end from carregada),
  'D-1 · o CAHO de 2027 nasce com as 131 UEs do ODT');

select is_empty(
  $$select d.cod_disciplina from novos n join public.disciplinas d on d.curriculo_id = n.id
     where n.curso = 'CAHO'
       and d.carga_horaria_tempos <> (select coalesce(sum(u.ch_prevista_tempos), 0) from public.unidades_ensino u
                                       where u.disciplina_id = d.id and u.status = 'ativo')$$,
  'a soma das UEs de cada disciplina do CAHO de 2027 fecha a CH dela');

select set_eq(
  $$select n.curso, count(a.id)::int from novos n join public.disciplinas d on d.curriculo_id = n.id
      join public.avaliacoes_curriculo a on a.disciplina_id = d.id and a.status = 'ativo' group by n.curso$$,
  $$select x.* from (values ('C-Ap-HN', 25), ('C-Ap-FR', 14), ('CAHO', 39)) x(c, n), carregada where carregada.sim$$,
  'D-7 · só as avaliações lidas sem dúvida (25 + 14 + 39); as 32 com dúvida ficam para a tela');

select is(
  (select count(*)::int from novos n join public.avaliacoes_planejadas p on p.curriculo_id = n.id), 0,
  'D-6 · zero linhas de `avaliacoes_planejadas` nos currículos de 2027');

-- ============================================ só acrescenta: nada existente mudou de lugar
select is_empty(
  $$select t.codigo from public.turmas t join novos n on n.id = t.curriculo_id$$,
  'D-11 · nenhuma turma segue um currículo de 2027 — a troca é de Bernardo, pela tela');

select is_empty(
  $$select c.codigo from public.curriculos cr join public.cursos c on c.id = cr.curso_id
     where c.codigo in ('C-Espc-FR', 'C-Espc-HN') and cr.origem_migracao_v1 = '20261207200144_curriculos_2027.sql'
    union all
    select c.codigo from public.unidades_ensino u join public.cursos c on c.id = u.curso_id
     where c.codigo in ('C-Espc-FR', 'C-Espc-HN') and u.origem_migracao_v1 = '20261207200144_curriculos_2027.sql'$$,
  'item 4 sem objeto · os C-Espc não ganham currículo nem UE desta carga');

-- ============================================ o DSA: turma num currículo por competências lança SEM UE
create temporary table _alvo (turma_id uuid, curso_id uuid, disciplina_id uuid, real boolean);
insert into public.instrutores (id, codigo, posto_graduacao, esp_hab_obs, nome_completo, categoria, om) values
  ('d1571000-0000-0000-0000-000000000001', 'T157-CT', 'CT', '-EF', 'Instrutor do 157', 'Militar', 'CIAARA');
do $alvo$
declare
  v_curso uuid;
  v_curriculo uuid;
  v_turma uuid := 'd1575000-0000-0000-0000-000000000001';
begin
  select n.curso_id, n.id into v_curso, v_curriculo from novos n where n.curso = 'C-Ap-HN';
  if v_curso is null then
    -- Sem a carga: uma amostra com o MESMO desenho — curso, currículo por competências, disciplina sem UE.
    insert into public.cursos (id, codigo, nome_curso, classificacao, modalidade, duracao_dias)
    values ('d1570000-0000-0000-0000-000000000001', 'T157-COMP', 'Curso por competências do 157', 'regular',
            'presencial', 30);
    v_curso := 'd1570000-0000-0000-0000-000000000001';
    update public.curriculos set curriculo_modelo = 'competencias' where curso_id = v_curso;
    select id into v_curriculo from public.curriculos where curso_id = v_curso;
    insert into public.disciplinas (curso_id, curriculo_id, cod_disciplina, nome_disciplina, carga_horaria_tempos)
    values (v_curso, v_curriculo, 'T157-0001', 'Disciplina por competências', 20);
  end if;
  -- O código da turma é gerado pelo gatilho (sigla + ano): não se informa.
  insert into public.turmas (id, curso_id, curriculo_id, turma, ano_letivo, status, modalidade, data_inicio,
                             data_termino)
  values (v_turma, v_curso, v_curriculo, null, 2047, 'planejada', 'presencial', '2047-02-01', '2047-11-30');
  insert into _alvo
  select v_turma, v_curso, td.disciplina_id, exists (select 1 from novos where curso = 'C-Ap-HN')
    from public.turma_disciplina td where td.turma_id = v_turma and td.status = 'ativo'
   order by td.disciplina_id limit 1;
end;
$alvo$;

select is(
  (select count(*)::int from public.unidades_ensino u
     join public.turma_disciplina td on td.disciplina_id = u.disciplina_id
    where td.turma_id = (select turma_id from _alvo) and u.status = 'ativo'),
  0,
  'D-1 · a turma do currículo por competências não tem UE nenhuma para escolher no DSA (é o C-Ap-HN de 2027 quando a carga está presente)');

select lives_ok($$
  insert into public.registros_aula (codigo, data, turma_id, curso_id, disciplina_id, instrutor_id, tempos_consumidos,
                                     ta_inicial, conteudo_resumo)
  select 'T157-REG-001', date '2047-03-02', turma_id, curso_id, disciplina_id,
         'd1571000-0000-0000-0000-000000000001', 2, 1, 'Indicadores 1.1 a 1.3'
    from _alvo
$$, 'D-1 / D-DSA-1 · a aula SEM UE, com a disciplina e o tópico, é gravada na turma do currículo por competências');

select throws_ok($$
  insert into public.registros_aula (codigo, data, turma_id, curso_id, disciplina_id, instrutor_id, tempos_consumidos,
                                     ta_inicial)
  select 'T157-REG-002', date '2047-03-03', turma_id, curso_id, disciplina_id,
         'd1571000-0000-0000-0000-000000000001', 2, 1
    from _alvo
$$, '23514', null,
  'D-DSA-1 · e a aula sem UE E sem tópico é recusada pelo banco — o tópico é o único lugar que diz o que foi dado');

select * from finish();
rollback;
