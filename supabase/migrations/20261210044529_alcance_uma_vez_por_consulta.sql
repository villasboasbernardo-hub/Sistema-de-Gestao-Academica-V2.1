-- =====================================================================================================
-- Bloco 21 (spec 037) — o alcance calculado UMA VEZ por consulta, e não uma vez por linha
-- Data local do responsável: 10/12/2026. Achados TC-001 e TC-006 do teste crítico de 09/12/2026.
--
-- ⚠️ PORTÃO 9.4: esta migration MEXE EM POLICY (as 63 policies de LEITURA do schema `public` que chamam
--    funções de `app`). Ela NÃO vai ao remoto sem o "aprovado" de Bernardo Villas Boas, com o desenho mostrado.
--
-- O DEFEITO, medido na cópia do remoto `remoto-20261208-182750.sql` no banco local (10/12/2026):
--   `chd_da_turma_ate` levava 1.011 ms como Admin e 1.667 ms como Operador; `chd_da_turma_na_etapa_ate`,
--   3.895 ms e 7.453 ms. Como dono (sem RLS), dezenas de ms. A causa: cada policy de leitura chamava
--   `app.pode(...)` e `app.alcanca_turma(turma_id)` POR LINHA — funções `SECURITY DEFINER` (não se expandem
--   na consulta), e `alcanca_turma` → `alcanca_curso` → `cursos_do_usuario()` (plpgsql) → `usuario_atual()`
--   e `perfil_atual()` → `uid_atual()` (plpgsql com dois blocos de exceção, uma subtransação cada). Somadas
--   na mesma página, as leituras passavam dos 8 s do papel `authenticated`, o banco cancelava (57014) e o
--   Início dizia "Você não tem acesso".
--
-- O CONSERTO: a MESMA regra, escrita para o planejador calculá-la uma vez por consulta (initplan):
--   * `app.pode(r, a)`          → `(SELECT app.pode(r, a))`
--   * `app.usuario_atual()`     → `(SELECT app.usuario_atual())`;  `app.eh_admin()` → `(SELECT app.eh_admin())`
--   * `app.alcanca_turma(x)`    → `(x IS NULL OR x = ANY ((SELECT app.turmas_alcancadas())::uuid[]))`
--                                  — `alcanca_turma(NULL)` era `true` (evento global): continua.
--   * `app.alcanca_curso(x)`    → `COALESCE(x = ANY ((SELECT app.cursos_alcancados())::uuid[]), false)`
--                                  — `alcanca_curso(NULL)` era `false`: continua.
--   As duas funções novas leem exatamente o que `alcanca_turma`/`alcanca_curso` liam (`cursos_do_usuario()`
--   e `turmas`, como dono), só que devolvendo a lista inteira de uma vez.
--   O `::uuid[]` é obrigatório: sem ele `x = ANY ((SELECT …))` é lido como subconsulta de conjunto (uuid = uuid[]).
--
-- O QUE NÃO MUDA: quem vê o quê. A prova é a contagem de linhas visíveis por tabela, para os 9 perfis, antes e
--   depois, sobre a cópia do remoto (`specs/037-…/antes-depois.md`); e pgTAP (`168_alcance_uma_vez.sql`) guarda
--   que nenhuma policy de leitura volte a chamar a função por linha. As policies de ESCRITA não mudam (uma linha
--   por vez); as funções antigas (`alcanca_turma`, `alcanca_curso`, `pode`) continuam, usadas por elas e por RPCs.
--   Nenhuma policy de DELETE (regra 4). O comentário `-- <tabela>: antes …` de cada policy é o texto anterior,
--   lido do catálogo — é o plano de reversão (`alter policy … using (<antes>)`, e `drop function` das duas novas).
-- =====================================================================================================

create function app.cursos_alcancados()
  returns uuid[]
  language sql
  stable
  security definer
  set search_path = pg_catalog, public
as $$
  -- A lista de `app.cursos_do_usuario()`, de uma vez. Vazia (nunca NULL) para quem não alcança nada.
  select coalesce(array_agg(c), '{}'::uuid[]) from app.cursos_do_usuario() c;
$$;

create function app.turmas_alcancadas()
  returns uuid[]
  language sql
  stable
  security definer
  set search_path = pg_catalog, public
as $$
  -- As turmas dos cursos alcançados — o mesmo que `app.alcanca_turma(id)` responde, turma a turma.
  select coalesce(array_agg(t.id), '{}'::uuid[])
    from public.turmas t
   where t.curso_id = any (app.cursos_alcancados());
$$;

revoke all on function app.cursos_alcancados() from public, anon;
revoke all on function app.turmas_alcancadas() from public, anon;
grant execute on function app.cursos_alcancados() to authenticated, service_role;
grant execute on function app.turmas_alcancadas() to authenticated, service_role;

-- acessos_de_conta: antes  COALESCE(app.eh_admin(), false)
alter policy acessos_de_conta_ler on public.acessos_de_conta
  using (COALESCE((SELECT app.eh_admin()), false));

-- aec_previstas_curriculo: antes  (COALESCE(app.pode('cursos'::text, 'ler'::text), false) AND app.alcanca_curso(curso_id))
alter policy aec_previstas_curriculo_ler on public.aec_previstas_curriculo
  using ((COALESCE((SELECT app.pode('cursos'::text, 'ler'::text)), false) AND COALESCE(curso_id = ANY ((SELECT app.cursos_alcancados())::uuid[]), false)));

-- ajustes_de_avaliacao: antes  ((COALESCE(app.pode('registros_aula'::text, 'ler'::text), false) OR COALESCE(app.pode('avaliacoes'::text, 'ler'::text), false)) AND app.alcanca_turma(turma_id))
alter policy ajustes_de_avaliacao_ler on public.ajustes_de_avaliacao
  using (((COALESCE((SELECT app.pode('registros_aula'::text, 'ler'::text)), false) OR COALESCE((SELECT app.pode('avaliacoes'::text, 'ler'::text)), false)) AND (turma_id IS NULL OR turma_id = ANY ((SELECT app.turmas_alcancadas())::uuid[]))));

-- alocacoes_de_sala: antes  (COALESCE(app.pode('cronograma'::text, 'ler'::text), false) AND app.alcanca_turma(turma_id))
alter policy alocacoes_de_sala_ler on public.alocacoes_de_sala
  using ((COALESCE((SELECT app.pode('cronograma'::text, 'ler'::text)), false) AND (turma_id IS NULL OR turma_id = ANY ((SELECT app.turmas_alcancadas())::uuid[]))));

-- apoinst_eventos_turmas: antes  (COALESCE(app.pode('atividades_nao_letivas'::text, 'ler'::text), false) AND app.alcanca_turma(turma_id))
alter policy apoinst_eventos_turmas_ler on public.apoinst_eventos_turmas
  using ((COALESCE((SELECT app.pode('atividades_nao_letivas'::text, 'ler'::text)), false) AND (turma_id IS NULL OR turma_id = ANY ((SELECT app.turmas_alcancadas())::uuid[]))));

-- apoinst_eventos: antes  COALESCE(app.pode('atividades_nao_letivas'::text, 'ler'::text), false)
alter policy apoinst_eventos_ler on public.apoinst_eventos
  using (COALESCE((SELECT app.pode('atividades_nao_letivas'::text, 'ler'::text)), false));

-- apoinst_planejadas: antes  (COALESCE(app.pode('atividades_nao_letivas'::text, 'ler'::text), false) AND app.alcanca_turma(turma_id))
alter policy apoinst_planejadas_ler on public.apoinst_planejadas
  using ((COALESCE((SELECT app.pode('atividades_nao_letivas'::text, 'ler'::text)), false) AND (turma_id IS NULL OR turma_id = ANY ((SELECT app.turmas_alcancadas())::uuid[]))));

-- arquivo_avaliacoes_v1: antes  app.pode('auditoria'::text, 'ler'::text)
alter policy arquivo_avaliacoes_v1_ler on public.arquivo_avaliacoes_v1
  using ((SELECT app.pode('auditoria'::text, 'ler'::text)));

-- atividades_nao_letivas: antes  (app.pode('atividades_nao_letivas'::text, 'ler'::text) AND app.alcanca_turma(turma_id))
alter policy atividades_nao_letivas_ler on public.atividades_nao_letivas
  using (((SELECT app.pode('atividades_nao_letivas'::text, 'ler'::text)) AND (turma_id IS NULL OR turma_id = ANY ((SELECT app.turmas_alcancadas())::uuid[]))));

-- auditoria_de_conta: antes  app.pode('auditoria'::text, 'ler'::text)
alter policy auditoria_de_conta_ler on public.auditoria_de_conta
  using ((SELECT app.pode('auditoria'::text, 'ler'::text)));

-- avaliacoes_curriculo_arbitragens: antes  (app.pode('disciplinas'::text, 'ler'::text) AND app.alcanca_curso(curso_id))
alter policy avaliacoes_curriculo_arbitragens_ler on public.avaliacoes_curriculo_arbitragens
  using (((SELECT app.pode('disciplinas'::text, 'ler'::text)) AND COALESCE(curso_id = ANY ((SELECT app.cursos_alcancados())::uuid[]), false)));

-- avaliacoes_curriculo_turma: antes  (app.pode('avaliacoes'::text, 'ler'::text) AND app.alcanca_turma(turma_id))
alter policy avaliacoes_curriculo_turma_ler on public.avaliacoes_curriculo_turma
  using (((SELECT app.pode('avaliacoes'::text, 'ler'::text)) AND (turma_id IS NULL OR turma_id = ANY ((SELECT app.turmas_alcancadas())::uuid[]))));

-- avaliacoes_curriculo: antes  (app.pode('disciplinas'::text, 'ler'::text) AND app.alcanca_curso(curso_id))
alter policy avaliacoes_curriculo_ler on public.avaliacoes_curriculo
  using (((SELECT app.pode('disciplinas'::text, 'ler'::text)) AND COALESCE(curso_id = ANY ((SELECT app.cursos_alcancados())::uuid[]), false)));

-- avaliacoes_planejadas: antes  (app.pode('avaliacoes'::text, 'ler'::text) AND app.alcanca_curso(curso_id))
alter policy avaliacoes_planejadas_ler on public.avaliacoes_planejadas
  using (((SELECT app.pode('avaliacoes'::text, 'ler'::text)) AND COALESCE(curso_id = ANY ((SELECT app.cursos_alcancados())::uuid[]), false)));

-- avaliacoes: antes  (app.pode('avaliacoes'::text, 'ler'::text) AND app.alcanca_turma(turma_id))
alter policy avaliacoes_ler on public.avaliacoes
  using (((SELECT app.pode('avaliacoes'::text, 'ler'::text)) AND (turma_id IS NULL OR turma_id = ANY ((SELECT app.turmas_alcancadas())::uuid[]))));

-- config_listas: antes  (app.usuario_atual() IS NOT NULL)
alter policy config_listas_ler on public.config_listas
  using (((SELECT app.usuario_atual()) IS NOT NULL));

-- config_parametros: antes  (app.usuario_atual() IS NOT NULL)
alter policy config_parametros_ler on public.config_parametros
  using (((SELECT app.usuario_atual()) IS NOT NULL));

-- configuracoes_horario: antes  (app.usuario_atual() IS NOT NULL)
alter policy configuracoes_horario_ler on public.configuracoes_horario
  using (((SELECT app.usuario_atual()) IS NOT NULL));

-- correcoes_de_curriculo: antes  (app.pode('cursos'::text, 'ler'::text) AND app.alcanca_curso(curso_id))
alter policy correcoes_de_curriculo_ler on public.correcoes_de_curriculo
  using (((SELECT app.pode('cursos'::text, 'ler'::text)) AND COALESCE(curso_id = ANY ((SELECT app.cursos_alcancados())::uuid[]), false)));

-- cronograma_alteracoes: antes  (COALESCE(app.pode('cronograma'::text, 'ler'::text), false) AND app.alcanca_turma(turma_id))
alter policy cronograma_alteracoes_ler on public.cronograma_alteracoes
  using ((COALESCE((SELECT app.pode('cronograma'::text, 'ler'::text)), false) AND (turma_id IS NULL OR turma_id = ANY ((SELECT app.turmas_alcancadas())::uuid[]))));

-- cronograma_celulas: antes  (COALESCE(app.pode('cronograma'::text, 'ler'::text), false) AND app.alcanca_turma(turma_id))
alter policy cronograma_celulas_ler on public.cronograma_celulas
  using ((COALESCE((SELECT app.pode('cronograma'::text, 'ler'::text)), false) AND (turma_id IS NULL OR turma_id = ANY ((SELECT app.turmas_alcancadas())::uuid[]))));

-- cronograma_importacoes: antes  COALESCE(app.pode('cronograma'::text, 'editar'::text), false)
alter policy cronograma_importacoes_ler on public.cronograma_importacoes
  using (COALESCE((SELECT app.pode('cronograma'::text, 'editar'::text)), false));

-- cronograma_linhas: antes  (COALESCE(app.pode('cronograma'::text, 'ler'::text), false) AND app.alcanca_turma(turma_id))
alter policy cronograma_linhas_ler on public.cronograma_linhas
  using ((COALESCE((SELECT app.pode('cronograma'::text, 'ler'::text)), false) AND (turma_id IS NULL OR turma_id = ANY ((SELECT app.turmas_alcancadas())::uuid[]))));

-- cronograma_pendencias: antes  COALESCE(app.pode('cronograma'::text, 'editar'::text), false)
alter policy cronograma_pendencias_ler on public.cronograma_pendencias
  using (COALESCE((SELECT app.pode('cronograma'::text, 'editar'::text)), false));

-- curriculos: antes  (app.pode('cursos'::text, 'ler'::text) AND app.alcanca_curso(curso_id))
alter policy curriculos_ler on public.curriculos
  using (((SELECT app.pode('cursos'::text, 'ler'::text)) AND COALESCE(curso_id = ANY ((SELECT app.cursos_alcancados())::uuid[]), false)));

-- curso_regime_historico: antes  (app.pode('cursos'::text, 'ler'::text) AND app.alcanca_curso(curso_id))
alter policy curso_regime_historico_ler on public.curso_regime_historico
  using (((SELECT app.pode('cursos'::text, 'ler'::text)) AND COALESCE(curso_id = ANY ((SELECT app.cursos_alcancados())::uuid[]), false)));

-- curso_sigla_historico: antes  app.pode('auditoria'::text, 'ler'::text)
alter policy curso_sigla_historico_ler on public.curso_sigla_historico
  using ((SELECT app.pode('auditoria'::text, 'ler'::text)));

-- cursos: antes  (app.pode('cursos'::text, 'ler'::text) AND app.alcanca_curso(id))
alter policy cursos_ler on public.cursos
  using (((SELECT app.pode('cursos'::text, 'ler'::text)) AND COALESCE(id = ANY ((SELECT app.cursos_alcancados())::uuid[]), false)));

-- dias_parados: antes  (app.pode('atividades_nao_letivas'::text, 'ler'::text) AND app.alcanca_turma(turma_id))
alter policy dias_parados_ler on public.dias_parados
  using (((SELECT app.pode('atividades_nao_letivas'::text, 'ler'::text)) AND (turma_id IS NULL OR turma_id = ANY ((SELECT app.turmas_alcancadas())::uuid[]))));

-- disciplinas: antes  (app.pode('disciplinas'::text, 'ler'::text) AND app.alcanca_curso(curso_id))
alter policy disciplinas_ler on public.disciplinas
  using (((SELECT app.pode('disciplinas'::text, 'ler'::text)) AND COALESCE(curso_id = ANY ((SELECT app.cursos_alcancados())::uuid[]), false)));

-- dsa_eventos_da_semana: antes  (COALESCE(app.pode('registros_aula'::text, 'ler'::text), false) AND app.alcanca_turma(turma_id))
alter policy dsa_eventos_ler on public.dsa_eventos_da_semana
  using ((COALESCE((SELECT app.pode('registros_aula'::text, 'ler'::text)), false) AND (turma_id IS NULL OR turma_id = ANY ((SELECT app.turmas_alcancadas())::uuid[]))));

-- dsa_regime_da_semana: antes  (COALESCE(app.pode('registros_aula'::text, 'ler'::text), false) AND app.alcanca_turma(turma_id))
alter policy dsa_regime_da_semana_ler on public.dsa_regime_da_semana
  using ((COALESCE((SELECT app.pode('registros_aula'::text, 'ler'::text)), false) AND (turma_id IS NULL OR turma_id = ANY ((SELECT app.turmas_alcancadas())::uuid[]))));

-- exclusoes_registradas: antes  app.pode('auditoria'::text, 'ler'::text)
alter policy exclusoes_registradas_ler on public.exclusoes_registradas
  using ((SELECT app.pode('auditoria'::text, 'ler'::text)));

-- feriado_turma: antes  (app.usuario_atual() IS NOT NULL)
alter policy feriado_turma_ler on public.feriado_turma
  using (((SELECT app.usuario_atual()) IS NOT NULL));

-- feriados: antes  (app.usuario_atual() IS NOT NULL)
alter policy feriados_ler on public.feriados
  using (((SELECT app.usuario_atual()) IS NOT NULL));

-- horarios_tempos_aula: antes  (app.usuario_atual() IS NOT NULL)
alter policy horarios_tempos_aula_ler on public.horarios_tempos_aula
  using (((SELECT app.usuario_atual()) IS NOT NULL));

-- instrutor_disciplina: antes  app.pode('instrutores'::text, 'ler'::text)
alter policy instrutor_disciplina_ler on public.instrutor_disciplina
  using ((SELECT app.pode('instrutores'::text, 'ler'::text)));

-- instrutores: antes  app.pode('instrutores'::text, 'ler'::text)
alter policy instrutores_ler on public.instrutores
  using ((SELECT app.pode('instrutores'::text, 'ler'::text)));

-- janelas_curso: antes  ((app.usuario_atual() IS NOT NULL) AND app.alcanca_curso(curso_id))
alter policy janelas_curso_ler on public.janelas_curso
  using ((((SELECT app.usuario_atual()) IS NOT NULL) AND COALESCE(curso_id = ANY ((SELECT app.cursos_alcancados())::uuid[]), false)));

-- limites_curriculo: antes  (app.pode('cursos'::text, 'ler'::text) AND app.alcanca_curso(curso_id))
alter policy limites_curriculo_ler on public.limites_curriculo
  using (((SELECT app.pode('cursos'::text, 'ler'::text)) AND COALESCE(curso_id = ANY ((SELECT app.cursos_alcancados())::uuid[]), false)));

-- marcacoes_de_atividade: antes  (COALESCE(app.pode('atividades_nao_letivas'::text, 'ler'::text), false) AND app.alcanca_turma(turma_id))
alter policy marcacoes_de_atividade_ler on public.marcacoes_de_atividade
  using ((COALESCE((SELECT app.pode('atividades_nao_letivas'::text, 'ler'::text)), false) AND (turma_id IS NULL OR turma_id = ANY ((SELECT app.turmas_alcancadas())::uuid[]))));

-- migracao_log: antes  app.pode('auditoria'::text, 'ler'::text)
alter policy migracao_log_ler on public.migracao_log
  using ((SELECT app.pode('auditoria'::text, 'ler'::text)));

-- perfil_permissao: antes  (app.usuario_atual() IS NOT NULL)
alter policy perfil_permissao_ler on public.perfil_permissao
  using (((SELECT app.usuario_atual()) IS NOT NULL));

-- planejamento_anual: antes  (app.pode('planejamento_anual'::text, 'ler'::text) AND app.alcanca_curso(curso_id))
alter policy planejamento_anual_ler on public.planejamento_anual
  using (((SELECT app.pode('planejamento_anual'::text, 'ler'::text)) AND COALESCE(curso_id = ANY ((SELECT app.cursos_alcancados())::uuid[]), false)));

-- previstos_proens_alteracoes: antes  ((app.usuario_atual() IS NOT NULL) AND app.alcanca_turma(turma_id))
alter policy previstos_proens_alteracoes_ler on public.previstos_proens_alteracoes
  using ((((SELECT app.usuario_atual()) IS NOT NULL) AND (turma_id IS NULL OR turma_id = ANY ((SELECT app.turmas_alcancadas())::uuid[]))));

-- previstos_proens_turma: antes  ((app.usuario_atual() IS NOT NULL) AND app.alcanca_turma(turma_id))
alter policy previstos_proens_turma_ler on public.previstos_proens_turma
  using ((((SELECT app.usuario_atual()) IS NOT NULL) AND (turma_id IS NULL OR turma_id = ANY ((SELECT app.turmas_alcancadas())::uuid[]))));

-- regimes_de_horario: antes  (app.pode('cursos'::text, 'ler'::text) AND app.alcanca_curso(curso_id))
alter policy regimes_de_horario_ler on public.regimes_de_horario
  using (((SELECT app.pode('cursos'::text, 'ler'::text)) AND COALESCE(curso_id = ANY ((SELECT app.cursos_alcancados())::uuid[]), false)));

-- registros_aula: antes  (app.pode('registros_aula'::text, 'ler'::text) AND app.alcanca_turma(turma_id))
alter policy registros_aula_ler on public.registros_aula
  using (((SELECT app.pode('registros_aula'::text, 'ler'::text)) AND (turma_id IS NULL OR turma_id = ANY ((SELECT app.turmas_alcancadas())::uuid[]))));

-- reservas_proens: antes  ((app.usuario_atual() IS NOT NULL) AND app.alcanca_curso(curso_id))
alter policy reservas_proens_ler on public.reservas_proens
  using ((((SELECT app.usuario_atual()) IS NOT NULL) AND COALESCE(curso_id = ANY ((SELECT app.cursos_alcancados())::uuid[]), false)));

-- responsaveis_curso: antes  (app.pode('cursos'::text, 'ler'::text) AND ((curso_id IS NULL) OR app.alcanca_curso(curso_id)))
alter policy responsaveis_curso_ler on public.responsaveis_curso
  using (((SELECT app.pode('cursos'::text, 'ler'::text)) AND ((curso_id IS NULL) OR COALESCE(curso_id = ANY ((SELECT app.cursos_alcancados())::uuid[]), false))));

-- sessoes_de_aplicacao: antes  (app.pode('avaliacoes'::text, 'ler'::text) AND (EXISTS ( SELECT 1 FROM avaliacoes a WHERE ((a.id = sessoes_de_aplicacao.avaliacao_id) AND app.alcanca_turma(a.turma_id)))))
alter policy sessoes_de_aplicacao_ler on public.sessoes_de_aplicacao
  using (((SELECT app.pode('avaliacoes'::text, 'ler'::text)) AND (EXISTS ( SELECT 1 FROM avaliacoes a WHERE ((a.id = sessoes_de_aplicacao.avaliacao_id) AND (a.turma_id IS NULL OR a.turma_id = ANY ((SELECT app.turmas_alcancadas())::uuid[])))))));

-- ta_fora_do_dsa: antes  (app.pode('registros_aula'::text, 'ler'::text) AND app.alcanca_turma(turma_id))
alter policy ta_fora_do_dsa_ler on public.ta_fora_do_dsa
  using (((SELECT app.pode('registros_aula'::text, 'ler'::text)) AND (turma_id IS NULL OR turma_id = ANY ((SELECT app.turmas_alcancadas())::uuid[]))));

-- turma_arquivamentos: antes  (app.pode('turmas'::text, 'ler'::text) AND app.alcanca_turma(turma_id))
alter policy turma_arquivamentos_ler on public.turma_arquivamentos
  using (((SELECT app.pode('turmas'::text, 'ler'::text)) AND (turma_id IS NULL OR turma_id = ANY ((SELECT app.turmas_alcancadas())::uuid[]))));

-- turma_disciplina_instrutor: antes  (app.pode('disciplinas'::text, 'ler'::text) AND (EXISTS ( SELECT 1 FROM turma_disciplina td WHERE ((td.id = turma_disciplina_instrutor.turma_disciplina_id) AND app.alcanca_turma(td.turma_id)))))
alter policy tdi_ler on public.turma_disciplina_instrutor
  using (((SELECT app.pode('disciplinas'::text, 'ler'::text)) AND (EXISTS ( SELECT 1 FROM turma_disciplina td WHERE ((td.id = turma_disciplina_instrutor.turma_disciplina_id) AND (td.turma_id IS NULL OR td.turma_id = ANY ((SELECT app.turmas_alcancadas())::uuid[])))))));

-- turma_disciplina_unidade: antes  (app.pode('disciplinas'::text, 'ler'::text) AND (EXISTS ( SELECT 1 FROM turma_disciplina td WHERE ((td.id = turma_disciplina_unidade.turma_disciplina_id) AND app.alcanca_turma(td.turma_id)))))
alter policy tdu_ler on public.turma_disciplina_unidade
  using (((SELECT app.pode('disciplinas'::text, 'ler'::text)) AND (EXISTS ( SELECT 1 FROM turma_disciplina td WHERE ((td.id = turma_disciplina_unidade.turma_disciplina_id) AND (td.turma_id IS NULL OR td.turma_id = ANY ((SELECT app.turmas_alcancadas())::uuid[])))))));

-- turma_disciplina: antes  (app.pode('disciplinas'::text, 'ler'::text) AND app.alcanca_turma(turma_id))
alter policy turma_disciplina_ler on public.turma_disciplina
  using (((SELECT app.pode('disciplinas'::text, 'ler'::text)) AND (turma_id IS NULL OR turma_id = ANY ((SELECT app.turmas_alcancadas())::uuid[]))));

-- turma_regime_vigencia: antes  (COALESCE(app.pode('turmas'::text, 'ler'::text), false) AND app.alcanca_turma(turma_id))
alter policy turma_regime_vigencia_ler on public.turma_regime_vigencia
  using ((COALESCE((SELECT app.pode('turmas'::text, 'ler'::text)), false) AND (turma_id IS NULL OR turma_id = ANY ((SELECT app.turmas_alcancadas())::uuid[]))));

-- turma_trocas_de_situacao: antes  (app.pode('turmas'::text, 'ler'::text) AND app.alcanca_turma(turma_id))
alter policy turma_trocas_de_situacao_ler on public.turma_trocas_de_situacao
  using (((SELECT app.pode('turmas'::text, 'ler'::text)) AND (turma_id IS NULL OR turma_id = ANY ((SELECT app.turmas_alcancadas())::uuid[]))));

-- turmas: antes  (app.pode('turmas'::text, 'ler'::text) AND app.alcanca_curso(curso_id))
alter policy turmas_ler on public.turmas
  using (((SELECT app.pode('turmas'::text, 'ler'::text)) AND COALESCE(curso_id = ANY ((SELECT app.cursos_alcancados())::uuid[]), false)));

-- unidades_ensino: antes  (app.pode('disciplinas'::text, 'ler'::text) AND app.alcanca_curso(curso_id))
alter policy unidades_ensino_ler on public.unidades_ensino
  using (((SELECT app.pode('disciplinas'::text, 'ler'::text)) AND COALESCE(curso_id = ANY ((SELECT app.cursos_alcancados())::uuid[]), false)));

-- usuario_curso: antes  ((usuario_id = app.usuario_atual()) OR app.pode('usuarios'::text, 'ler'::text))
alter policy usuario_curso_ler on public.usuario_curso
  using (((usuario_id = (SELECT app.usuario_atual())) OR (SELECT app.pode('usuarios'::text, 'ler'::text))));

-- usuarios: antes  ((id = app.usuario_atual()) OR app.pode('usuarios'::text, 'ler'::text))
alter policy usuarios_ler on public.usuarios
  using (((id = (SELECT app.usuario_atual())) OR (SELECT app.pode('usuarios'::text, 'ler'::text))));

-- vistas_de_avaliacao: antes  (app.pode('avaliacoes'::text, 'ler'::text) AND (EXISTS ( SELECT 1 FROM avaliacoes a WHERE ((a.id = vistas_de_avaliacao.avaliacao_id) AND app.alcanca_turma(a.turma_id)))))
alter policy vistas_de_avaliacao_ler on public.vistas_de_avaliacao
  using (((SELECT app.pode('avaliacoes'::text, 'ler'::text)) AND (EXISTS ( SELECT 1 FROM avaliacoes a WHERE ((a.id = vistas_de_avaliacao.avaliacao_id) AND (a.turma_id IS NULL OR a.turma_id = ANY ((SELECT app.turmas_alcancadas())::uuid[])))))));
