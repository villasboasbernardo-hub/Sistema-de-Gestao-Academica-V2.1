-- =====================================================================================================
-- Bloco 31 (spec 047), TD-001 do agente de desempenho — a antiguidade lida UMA vez por consulta. ALTERA TRÊS VIEWS
-- (portão da regra 9.4). Data local do responsável: 17/12/2026.
--
-- As três views chamavam `app.fn_antiguidade_ordem` uma vez por linha, e cada chamada varria `config_listas` com
-- `normalizar_texto`, sob a RLS de quem lê. A carga anual ainda lia a prevista duas vezes. Medido como operador, na cópia de
-- 17/12/2026: prevista ~275 → ~45 ms; carga anual do ano 450–600 → 85–99 ms; `vw_instrutores` 165–200 → 28–34 ms.
--
-- ⚠️ O RESULTADO É O MESMO, linha a linha (`RN-ANT-01` intocada): a mesma conta, `peso do posto × 100000 + antiguidade
--    declarada`, com 999 para o posto fora da escala e 99999 sem antiguidade. Duas diferenças de forma, e as duas guardadas:
--    (a) o instrutor que a RLS esconde continua com ordem NULA na prevista (a função devolvia nulo, e o fim da fila também);
--    (b) com o mesmo posto duas vezes na escala ativa, vale a MENOR ordem, onde a função pegava uma qualquer (`limit 1` sem
--        ordem). Hoje a escala não tem posto repetido.
-- ⚠️ `with (security_invoker = true)` EXPLÍCITO nas três: `create or replace` sem ele APAGA a opção (visto no ensaio), e a view
--    passaria a ler com o dono, por cima da RLS. Comentários e permissões ficam.
-- ⚠️ A função `app.fn_antiguidade_ordem` FICA: `vw_instrutor_disciplina_rotulada` a usa, e o teste 169 a usa como gabarito.
--
-- REVERSÃO: recriar as três views pelas definições de `20261024213231_ano_da_turma_na_carga_do_instrutor.sql` (a prevista e
-- a anual) e da migration mais recente que recriou `vw_instrutores` (`git log -S "create or replace view public.vw_instrutores"`).
-- =====================================================================================================

create or replace view public.vw_instrutor_carga_prevista with (security_invoker = true) as
 WITH atribuicoes AS (
         SELECT tdi.id AS atribuicao_id,
            tdi.instrutor_id,
            tdi.turma_disciplina_id,
            td.turma_id,
            d.id AS disciplina_id,
            d.curso_id,
            d.nome_disciplina,
            c.codigo AS curso_codigo,
            t.codigo AS turma_codigo,
            t.ano_letivo AS ano_da_turma,
            d.carga_horaria_tempos,
                CASE j.fonte
                    WHEN 'linha_da_turma'::text THEN td.previsao_inicio
                    WHEN 'disciplina'::text THEN d.previsao_inicio
                    WHEN 'turma'::text THEN t.data_inicio
                    ELSE COALESCE(td.previsao_inicio, d.previsao_inicio, t.data_inicio)
                END AS previsao_inicio,
                CASE j.fonte
                    WHEN 'linha_da_turma'::text THEN td.previsao_termino
                    WHEN 'disciplina'::text THEN d.previsao_termino
                    WHEN 'turma'::text THEN t.data_termino
                    ELSE NULL::date
                END AS previsao_termino,
            d.semanas,
            tdi.ch_prevista_tempos,
            COALESCE(NULLIF(v.modo_atribuicao, 'herdar'::modo_atribuicao), d.modo_atribuicao_padrao) AS modo,
            count(*) OVER (PARTITION BY tdi.turma_disciplina_id) AS instrutores_designados,
            row_number() OVER (PARTITION BY tdi.turma_disciplina_id ORDER BY (
                CASE
                    WHEN ia.id IS NULL THEN NULL::integer
                    ELSE COALESCE(ea.ordem::integer, 999) * 100000 + COALESCE(ia.antiguidade_declarada_num, 99999)
                END), tdi.instrutor_id) AS ordem_antiguidade,
            ( SELECT COALESCE(sum(u.ch_prevista_tempos), 0::bigint) AS "coalesce"
                   FROM turma_disciplina_unidade tdu
                     JOIN unidades_ensino u ON u.id = tdu.unidade_ensino_id
                  WHERE tdu.turma_disciplina_id = tdi.turma_disciplina_id AND tdu.instrutor_id = tdi.instrutor_id AND tdu.status = 'ativo'::status_registro) AS ch_das_unidades,
            (EXISTS ( SELECT 1
                   FROM turma_disciplina_unidade tdu
                  WHERE tdu.turma_disciplina_id = tdi.turma_disciplina_id AND tdu.status = 'ativo'::status_registro)) AS rateio_por_ue
           FROM turma_disciplina_instrutor tdi
             JOIN turma_disciplina td ON td.id = tdi.turma_disciplina_id
             JOIN disciplinas d ON d.id = td.disciplina_id
             JOIN cursos c ON c.id = d.curso_id
             JOIN turmas t ON t.id = td.turma_id
             LEFT JOIN instrutores ia ON ia.id = tdi.instrutor_id
             LEFT JOIN ( SELECT app.normalizar_texto(c_1.valor) AS n,
                    min(c_1.ordem) AS ordem
                   FROM config_listas c_1
                  WHERE c_1.lista = 'escala_antiguidade'::text AND c_1.ativo
                  GROUP BY (app.normalizar_texto(c_1.valor))) ea ON ea.n = app.normalizar_texto(ia.posto_graduacao)
             CROSS JOIN LATERAL ( SELECT
                        CASE
                            WHEN td.previsao_inicio IS NOT NULL AND td.previsao_termino IS NOT NULL THEN 'linha_da_turma'::text
                            WHEN d.previsao_inicio IS NOT NULL AND d.previsao_termino IS NOT NULL THEN 'disciplina'::text
                            WHEN t.data_inicio IS NOT NULL AND t.data_termino IS NOT NULL THEN 'turma'::text
                            ELSE NULL::text
                        END AS fonte) j
             LEFT JOIN instrutor_disciplina v ON v.instrutor_id = tdi.instrutor_id AND v.disciplina_id = d.id AND v.status = 'ativo'::status_registro
          WHERE tdi.status = 'ativo'::status_registro AND td.status = 'ativo'::status_registro
        ), rateadas AS (
         SELECT a.atribuicao_id,
            a.instrutor_id,
            a.turma_disciplina_id,
            a.turma_id,
            a.disciplina_id,
            a.curso_id,
            a.nome_disciplina,
            a.curso_codigo,
            a.turma_codigo,
            a.ano_da_turma,
            a.carga_horaria_tempos,
            a.previsao_inicio,
            a.previsao_termino,
            a.semanas,
            a.ch_prevista_tempos,
            a.modo,
            a.instrutores_designados,
            a.ordem_antiguidade,
            a.ch_das_unidades,
            a.rateio_por_ue,
                CASE
                    WHEN a.rateio_por_ue THEN a.ch_das_unidades::numeric
                    WHEN a.ch_prevista_tempos IS NOT NULL THEN a.ch_prevista_tempos::numeric
                    WHEN a.modo = 'simultaneo'::modo_atribuicao THEN a.carga_horaria_tempos::numeric
                    ELSE (a.carga_horaria_tempos / a.instrutores_designados +
                    CASE
                        WHEN a.ordem_antiguidade <= (a.carga_horaria_tempos::bigint % a.instrutores_designados) THEN 1
                        ELSE 0
                    END)::numeric
                END AS tempos_previstos
           FROM atribuicoes a
        )
 SELECT atribuicao_id,
    instrutor_id,
    turma_disciplina_id,
    turma_id,
    disciplina_id,
    curso_id,
    nome_disciplina,
    curso_codigo,
    turma_codigo,
    ano_da_turma AS ano,
    previsao_inicio,
    previsao_termino,
    modo,
    instrutores_designados,
    tempos_previstos,
    semanas,
        CASE
            WHEN semanas IS NOT NULL AND semanas > 0 THEN round(tempos_previstos / semanas::numeric, 2)
            ELSE NULL::numeric
        END AS media_semanal
   FROM rateadas r;

create or replace view public.vw_instrutor_carga_anual with (security_invoker = true) as
 WITH prev AS MATERIALIZED (
         SELECT vw_instrutor_carga_prevista.atribuicao_id,
            vw_instrutor_carga_prevista.instrutor_id,
            vw_instrutor_carga_prevista.turma_disciplina_id,
            vw_instrutor_carga_prevista.turma_id,
            vw_instrutor_carga_prevista.disciplina_id,
            vw_instrutor_carga_prevista.curso_id,
            vw_instrutor_carga_prevista.nome_disciplina,
            vw_instrutor_carga_prevista.curso_codigo,
            vw_instrutor_carga_prevista.turma_codigo,
            vw_instrutor_carga_prevista.ano,
            vw_instrutor_carga_prevista.previsao_inicio,
            vw_instrutor_carga_prevista.previsao_termino,
            vw_instrutor_carga_prevista.modo,
            vw_instrutor_carga_prevista.instrutores_designados,
            vw_instrutor_carga_prevista.tempos_previstos,
            vw_instrutor_carga_prevista.semanas,
            vw_instrutor_carga_prevista.media_semanal
           FROM vw_instrutor_carga_prevista
        ), vivas AS (
         SELECT a_1.id,
            a_1.instrutor_responsavel_id,
            a_1.fiscal_id,
            a_1.data_avaliacao,
            a_1.tempos_consumidos,
            t.ano_letivo AS ano_da_turma
           FROM avaliacoes a_1
             JOIN turmas t ON t.id = a_1.turma_id
          WHERE (a_1.status = ANY (ARRAY['pendente'::status_avaliacao, 'em_andamento'::status_avaliacao, 'concluida'::status_avaliacao, 'atrasada'::status_avaliacao])) AND a_1.salvo
        ), aplicacoes AS (
         SELECT a_1.instrutor_responsavel_id,
            a_1.fiscal_id,
            a_1.ano_da_turma,
            p_1.tempos_consumidos
           FROM sessoes_de_aplicacao p_1
             JOIN vivas a_1 ON a_1.id = p_1.avaliacao_id
          WHERE p_1.status = 'ativo'::status_registro AND p_1.salvo
        UNION ALL
         SELECT a_1.instrutor_responsavel_id,
            a_1.fiscal_id,
            a_1.ano_da_turma,
            a_1.tempos_consumidos
           FROM vivas a_1
        ), fatos AS (
         SELECT r.instrutor_id,
            t.ano_letivo AS ano,
            sum(r.tempos_consumidos) AS ta,
            0 AS ta_fiscal
           FROM registros_aula r
             JOIN turmas t ON t.id = r.turma_id
          WHERE r.status = 'ativo'::status_registro AND r.salvo AND r.instrutor_id IS NOT NULL
          GROUP BY r.instrutor_id, t.ano_letivo
        UNION ALL
         SELECT ad.instrutor_id,
            t.ano_letivo AS ano,
            sum(r.tempos_consumidos) AS ta,
            0 AS ta_fiscal
           FROM registros_aula r
             JOIN turmas t ON t.id = r.turma_id
             CROSS JOIN LATERAL unnest(r.instrutores_adicionais) ad(instrutor_id)
          WHERE r.status = 'ativo'::status_registro AND r.salvo
          GROUP BY ad.instrutor_id, t.ano_letivo
        UNION ALL
         SELECT n.instrutor_id,
            t.ano_letivo AS ano,
            sum(n.tempos_consumidos) AS ta,
            0 AS ta_fiscal
           FROM atividades_nao_letivas n
             JOIN turmas t ON t.id = n.turma_id
          WHERE n.status = 'ativo'::status_registro AND n.salvo AND n.conta_como = 'CHD'::text AND n.instrutor_id IS NOT NULL
          GROUP BY n.instrutor_id, t.ano_letivo
        UNION ALL
         SELECT ap.instrutor_responsavel_id,
            ap.ano_da_turma,
            sum(COALESCE(ap.tempos_consumidos::integer, 0)) AS sum,
            0
           FROM aplicacoes ap
          GROUP BY ap.instrutor_responsavel_id, ap.ano_da_turma
        UNION ALL
         SELECT COALESCE(s.conduz_instrutor_id, a_1.instrutor_responsavel_id) AS "coalesce",
            a_1.ano_da_turma,
            sum(COALESCE(s.tempos_consumidos::integer, 0)) AS sum,
            0
           FROM vistas_de_avaliacao s
             JOIN vivas a_1 ON a_1.id = s.avaliacao_id
          WHERE s.status = 'ativo'::status_registro AND s.salvo
          GROUP BY (COALESCE(s.conduz_instrutor_id, a_1.instrutor_responsavel_id)), a_1.ano_da_turma
        UNION ALL
         SELECT ap.fiscal_id,
            ap.ano_da_turma,
            0,
            sum(COALESCE(ap.tempos_consumidos::integer, 0)) AS sum
           FROM aplicacoes ap
          WHERE ap.fiscal_id IS NOT NULL
          GROUP BY ap.fiscal_id, ap.ano_da_turma
        ), consolidado AS (
         SELECT fatos.instrutor_id,
            fatos.ano,
            sum(fatos.ta) AS ta_ministrado,
            sum(fatos.ta_fiscal) AS ta_fiscalizado
           FROM fatos
          WHERE fatos.instrutor_id IS NOT NULL
          GROUP BY fatos.instrutor_id, fatos.ano
        ), previstos AS (
         SELECT prev.instrutor_id,
            prev.ano,
            sum(prev.tempos_previstos) AS ta_previsto
           FROM prev
          WHERE prev.ano IS NOT NULL
          GROUP BY prev.instrutor_id, prev.ano
        ), janelas AS (
         SELECT p_1.instrutor_id,
            generate_series(EXTRACT(year FROM p_1.previsao_inicio - 3)::integer, EXTRACT(year FROM p_1.previsao_termino + 3)::integer)::smallint AS ano
           FROM prev p_1
          WHERE p_1.previsao_inicio IS NOT NULL AND p_1.previsao_termino IS NOT NULL AND p_1.previsao_termino >= p_1.previsao_inicio
        ), anos AS (
         SELECT consolidado.instrutor_id,
            consolidado.ano
           FROM consolidado
        UNION
         SELECT previstos.instrutor_id,
            previstos.ano
           FROM previstos
        UNION
         SELECT janelas.instrutor_id,
            janelas.ano
           FROM janelas
        )
 SELECT i.id AS instrutor_id,
    i.codigo AS instrutor_codigo,
    i.posto_graduacao,
    COALESCE(i.nome_guerra, i.nome_completo) AS nome_exibicao,
    i.nome_completo,
    i.om,
    i.dep_divisao,
    i.regime_trabalho,
    i.status,
    COALESCE(ea.ordem::integer, 999) * 100000 + COALESCE(i.antiguidade_declarada_num, 99999) AS ordem_antiguidade,
    a.ano,
    COALESCE(co.ta_ministrado, 0::numeric) AS ta_ministrado_ano,
    COALESCE(co.ta_fiscalizado, 0::numeric) AS ta_fiscalizado_ano,
    app.fn_parametro_numerico(('ch_docente.'::text || i.regime_trabalho::text) || '.min'::text, a.ano) AS faixa_semanal_min,
    app.fn_parametro_numerico(('ch_docente.'::text || i.regime_trabalho::text) || '.max'::text, a.ano) AS faixa_semanal_max,
        CASE
            WHEN i.data_assuncao_setor IS NOT NULL THEN floor((CURRENT_DATE - i.data_assuncao_setor)::numeric / 365.25)::integer
            ELSE NULL::integer
        END AS tempo_setor_anos,
    ( SELECT count(*) AS count
           FROM instrutor_disciplina v
          WHERE v.instrutor_id = i.id AND v.status = 'ativo'::status_registro) AS qtd_disciplinas_habilitadas,
    COALESCE(p.ta_previsto, 0::numeric) AS ta_previsto_ano
   FROM instrutores i
     LEFT JOIN anos a ON a.instrutor_id = i.id
     LEFT JOIN ( SELECT app.normalizar_texto(c.valor) AS n,
            min(c.ordem) AS ordem
           FROM config_listas c
          WHERE c.lista = 'escala_antiguidade'::text AND c.ativo
          GROUP BY (app.normalizar_texto(c.valor))) ea ON ea.n = app.normalizar_texto(i.posto_graduacao)
     LEFT JOIN consolidado co ON co.instrutor_id = i.id AND co.ano = a.ano
     LEFT JOIN previstos p ON p.instrutor_id = i.id AND p.ano = a.ano;

create or replace view public.vw_instrutores with (security_invoker = true) as
 WITH atribuicoes_ativas AS (
         SELECT tdi.instrutor_id,
            td.disciplina_id
           FROM turma_disciplina_instrutor tdi
             JOIN turma_disciplina td ON td.id = tdi.turma_disciplina_id
          WHERE tdi.status = 'ativo'::status_registro AND td.status = 'ativo'::status_registro
        ), habilitacoes_ativas AS (
         SELECT v.instrutor_id,
            v.disciplina_id
           FROM instrutor_disciplina v
          WHERE v.status = 'ativo'::status_registro
        ), cursos_por_instrutor AS (
         SELECT x.instrutor_id,
            array_agg(DISTINCT c.codigo ORDER BY c.codigo) AS cursos,
            array_agg(DISTINCT c.classificacao::text ORDER BY (c.classificacao::text)) AS classificacoes
           FROM ( SELECT habilitacoes_ativas.instrutor_id,
                    habilitacoes_ativas.disciplina_id
                   FROM habilitacoes_ativas
                UNION
                 SELECT atribuicoes_ativas.instrutor_id,
                    atribuicoes_ativas.disciplina_id
                   FROM atribuicoes_ativas) x
             JOIN disciplinas d ON d.id = x.disciplina_id
             JOIN cursos c ON c.id = d.curso_id
          GROUP BY x.instrutor_id
        )
 SELECT i.id,
    i.codigo,
    i.posto_graduacao,
    i.esp_hab_obs,
    i.nome_completo,
    i.categoria,
    i.om,
    i.nome_guerra,
    i.nome_normalizado,
    i.nip,
    i.data_nascimento,
    i.dep_divisao,
    i.data_assuncao_setor,
    i.email,
    i.regime_trabalho,
    i.nivel_escolaridade,
    i.formacao_principal_secundaria,
    i.capacitacao_didatica,
    i.data_inicio_docencia_mb,
    i.data_inicio_docencia_ciaara,
    i.ultima_avaliacao_desempenho,
    i.data_avaliacao_desempenho,
    i.preferencia,
    i.disciplinas_ministradas_legado_v1,
    i.antiguidade_declarada,
    i.antiguidade_declarada_num,
    i.status,
    i.origem_migracao_v1,
    i.criado_por,
    i.criado_em,
    i.editado_por,
    i.editado_em,
    i.area_conhecimento,
    COALESCE(ea.ordem::integer, 999) * 100000 + COALESCE(i.antiguidade_declarada_num, 99999) AS ordem_antiguidade,
    (EXISTS ( SELECT 1
           FROM habilitacoes_ativas h
          WHERE h.instrutor_id = i.id)) AS habilitado,
    (EXISTS ( SELECT 1
           FROM atribuicoes_ativas a
          WHERE a.instrutor_id = i.id)) AS selecionado,
    COALESCE(cpi.cursos, '{}'::text[]) AS cursos_vinculados,
    COALESCE(cpi.classificacoes, '{}'::text[]) AS classificacoes_vinculadas,
    i.capacitacoes_didaticas,
    i.capacitacao_didatica_a_corrigir
   FROM instrutores i
     LEFT JOIN ( SELECT app.normalizar_texto(c.valor) AS n,
            min(c.ordem) AS ordem
           FROM config_listas c
          WHERE c.lista = 'escala_antiguidade'::text AND c.ativo
          GROUP BY (app.normalizar_texto(c.valor))) ea ON ea.n = app.normalizar_texto(i.posto_graduacao)
     LEFT JOIN cursos_por_instrutor cpi ON cpi.instrutor_id = i.id;

