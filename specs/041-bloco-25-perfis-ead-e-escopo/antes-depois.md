# Antes e depois — spec 041 (Bloco 25)

**Artefato:** a cópia do banco LOCAL de 15/12/2026 (que é a do remoto, `remoto-20261215-121118.sql`, com as contas de
teste locais), restaurada num contêiner descartável; antes e depois das duas migrations deste bloco. Cada número é a
quantidade de linhas que a sessão daquele `perfil:escopo` lê, em **83** tabelas e views de `public`, dentro de uma
transação desfeita. Nada foi lido nem escrito no remoto.

## 1. Quem não é restrito vê o mesmo

11 combinações sem escopo EAD: `admin:geral`, `ajudante_administracao_academica:geral`, `ajudante_orientacao_pedagogica:geral`, `chefe_departamento_ensino:geral`, `encarregado_administracao_academica:geral`, `encarregado_curso:geral`, `encarregado_orientacao_pedagogica:geral`, `operador:expedito`, `operador:geral`, `operador:regular`, `visualizacao:geral`. As únicas contagens que mudaram foram
`perfil_permissao` e `usuarios`: as duas contas de teste dos perfis novos e as linhas deles na matriz.

## 2. Quem é restrito vê só EAD e semipresencial

Só as tabelas em que algum número mudou. «—» = o perfil não existia.

| Tabela ou view | `admin:ead_semipresencial` | `ajudante_administracao_academica:ead_semipresencial` | `encarregado_ensino_a_distancia:ead_semipresencial` | `operador:ead_semipresencial` | `operador_ensino_a_distancia:ead_semipresencial` | `visualizacao:ead_semipresencial` |
|---|---|---|---|---|---|---|
| `aec_previstas_curriculo` | 97 → 0 | 97 → 0 | — → 0 | 0 → 0 | — → 0 | 97 → 0 |
| `ajustes_de_avaliacao` | 2 → 0 | 2 → 0 | — → 0 | 0 → 0 | — → 0 | 2 → 0 |
| `alocacoes_de_sala` | 26 → 6 | 26 → 6 | — → 6 | 0 → 6 | — → 6 | 26 → 6 |
| `apoinst_eventos` | 62 → 4 | 62 → 4 | — → 4 | 62 → 4 | — → 4 | 62 → 4 |
| `apoinst_eventos_turmas` | 68 → 4 | 68 → 4 | — → 4 | 0 → 4 | — → 4 | 68 → 4 |
| `arquivo_avaliacoes_v1` | 186 → 0 | 186 → 0 | — → 0 | 0 → 0 | — → 0 | 0 → 0 |
| `atividades_nao_letivas` | 1606 → 1 | 1606 → 1 | — → 1 | 1 → 1 | — → 1 | 1606 → 1 |
| `auditoria_de_conta` | 16 → 0 | 16 → 0 | — → 0 | 0 → 0 | — → 0 | 0 → 0 |
| `avaliacoes` | 438 → 3 | 438 → 3 | — → 3 | 0 → 3 | — → 3 | 438 → 3 |
| `avaliacoes_curriculo` | 518 → 44 | 518 → 44 | — → 44 | 0 → 44 | — → 44 | 518 → 44 |
| `avaliacoes_curriculo_arbitragens` | 36 → 0 | 36 → 0 | — → 0 | 0 → 0 | — → 0 | 36 → 0 |
| `avaliacoes_curriculo_turma` | 23 → 0 | 23 → 0 | — → 0 | 0 → 0 | — → 0 | 23 → 0 |
| `avaliacoes_planejadas` | 182 → 7 | 182 → 7 | — → 7 | 0 → 7 | — → 7 | 182 → 7 |
| `correcoes_de_curriculo` | 55 → 0 | 55 → 0 | — → 0 | 0 → 0 | — → 0 | 55 → 0 |
| `cronograma_alteracoes` | 3224 → 375 | 3224 → 375 | — → 375 | 0 → 375 | — → 375 | 3224 → 375 |
| `cronograma_celulas` | 2610 → 167 | 2610 → 167 | — → 167 | 0 → 167 | — → 167 | 2610 → 167 |
| `cronograma_importacoes` | 3 → 0 | 0 → 0 | — → 0 | 0 → 0 | — → 0 | 0 → 0 |
| `cronograma_linhas` | 614 → 208 | 614 → 208 | — → 208 | 0 → 208 | — → 208 | 614 → 208 |
| `cronograma_pendencias` | 22 → 0 | 0 → 0 | — → 0 | 0 → 0 | — → 0 | 0 → 0 |
| `curriculos` | 33 → 7 | 33 → 7 | — → 7 | 0 → 7 | — → 7 | 33 → 7 |
| `curso_regime_historico` | 50 → 7 | 50 → 7 | — → 7 | 0 → 7 | — → 7 | 50 → 7 |
| `curso_sigla_historico` | 1 → 0 | 1 → 0 | — → 0 | 0 → 0 | — → 0 | 0 → 0 |
| `cursos` | 25 → 7 | 25 → 7 | — → 7 | 0 → 7 | — → 7 | 25 → 7 |
| `dias_parados` | 37 → 0 | 37 → 0 | — → 0 | 0 → 0 | — → 0 | 37 → 0 |
| `disciplinas` | 293 → 43 | 293 → 43 | — → 43 | 0 → 43 | — → 43 | 293 → 43 |
| `dsa_eventos_da_semana` | 95 → 5 | 95 → 5 | — → 5 | 0 → 5 | — → 5 | 95 → 5 |
| `dsa_regime_da_semana` | 24 → 1 | 24 → 1 | — → 1 | 0 → 1 | — → 1 | 24 → 1 |
| `exclusoes_registradas` | 1 → 0 | 1 → 0 | — → 0 | 0 → 0 | — → 0 | 0 → 0 |
| `feriado_turma` | 9 → 0 | 9 → 0 | — → 0 | 9 → 0 | — → 0 | 9 → 0 |
| `feriados` | 57 → 54 | 57 → 54 | — → 54 | 57 → 54 | — → 54 | 57 → 54 |
| `instrutor_disciplina` | 1445 → 217 | 1445 → 217 | — → 217 | 1445 → 217 | — → 217 | 1445 → 217 |
| `janelas_curso` | 27 → 10 | 27 → 10 | — → 10 | 0 → 10 | — → 10 | 27 → 10 |
| `limites_curriculo` | 49 → 0 | 49 → 0 | — → 0 | 0 → 0 | — → 0 | 49 → 0 |
| `perfil_permissao` | 284 → 364 | 284 → 364 | — → 364 | 284 → 364 | — → 364 | 284 → 364 |
| `previstos_proens_alteracoes` | 10 → 0 | 10 → 0 | — → 0 | 0 → 0 | — → 0 | 10 → 0 |
| `previstos_proens_turma` | 10 → 0 | 10 → 0 | — → 0 | 0 → 0 | — → 0 | 10 → 0 |
| `regimes_de_horario` | 1 → 0 | 1 → 0 | — → 0 | 0 → 0 | — → 0 | 1 → 0 |
| `registros_aula` | 3964 → 6 | 3964 → 6 | — → 6 | 0 → 6 | — → 6 | 3964 → 6 |
| `reservas_proens` | 10 → 0 | 10 → 0 | — → 0 | 0 → 0 | — → 0 | 10 → 0 |
| `responsaveis_curso` | 15 → 3 | 15 → 3 | — → 3 | 3 → 3 | — → 3 | 15 → 3 |
| `sessoes_de_aplicacao` | 20 → 0 | 20 → 0 | — → 0 | 0 → 0 | — → 0 | 20 → 0 |
| `ta_fora_do_dsa` | 6 → 0 | 6 → 0 | — → 0 | 0 → 0 | — → 0 | 6 → 0 |
| `turma_arquivamentos` | 26 → 11 | 26 → 11 | — → 11 | 0 → 11 | — → 11 | 26 → 11 |
| `turma_disciplina` | 467 → 150 | 467 → 150 | — → 150 | 0 → 150 | — → 150 | 467 → 150 |
| `turma_disciplina_instrutor` | 223 → 2 | 223 → 2 | — → 2 | 0 → 2 | — → 2 | 223 → 2 |
| `turma_disciplina_unidade` | 4 → 0 | 4 → 0 | — → 0 | 0 → 0 | — → 0 | 4 → 0 |
| `turma_trocas_de_situacao` | 12 → 4 | 12 → 4 | — → 4 | 0 → 4 | — → 4 | 12 → 4 |
| `turmas` | 59 → 21 | 59 → 21 | — → 21 | 0 → 21 | — → 21 | 59 → 21 |
| `unidades_ensino` | 1016 → 118 | 1016 → 118 | — → 118 | 0 → 118 | — → 118 | 1016 → 118 |
| `usuarios` | 33 → 35 | 33 → 35 | — → 35 | 1 → 1 | — → 1 | 1 → 1 |
| `vistas_de_avaliacao` | 427 → 0 | 427 → 0 | — → 0 | 0 → 0 | — → 0 | 427 → 0 |
| `vw_avaliacoes_situacao` | 432 → 3 | 432 → 3 | — → 3 | 0 → 3 | — → 3 | 432 → 3 |
| `vw_carga_horaria_turma` | 59 → 21 | 59 → 21 | — → 21 | 0 → 21 | — → 21 | 59 → 21 |
| `vw_carga_presencial_turma` | 59 → 21 | 59 → 21 | — → 21 | 0 → 21 | — → 21 | 59 → 21 |
| `vw_chd_por_fato` | 2755 → 9 | 2755 → 9 | — → 9 | 0 → 9 | — → 9 | 2755 → 9 |
| `vw_conformidade_tetos` | 177 → 63 | 177 → 63 | — → 63 | 0 → 63 | — → 63 | 177 → 63 |
| `vw_cronograma_fatos_por_instrutor` | 2529 → 6 | 2529 → 6 | — → 6 | 0 → 6 | — → 6 | 2529 → 6 |
| `vw_cursos_regime_vigente` | 25 → 7 | 25 → 7 | — → 7 | 0 → 7 | — → 7 | 25 → 7 |
| `vw_dias_parados_turma` | 22 → 0 | 22 → 0 | — → 0 | 0 → 0 | — → 0 | 22 → 0 |
| `vw_disciplinas_execucao` | 411 → 149 | 411 → 149 | — → 149 | 0 → 149 | — → 149 | 411 → 149 |
| `vw_instrutor_carga_anual` | 208 → 182 | 208 → 182 | — → 182 | 181 → 182 | — → 182 | 208 → 182 |
| `vw_instrutor_carga_prevista` | 198 → 2 | 198 → 2 | — → 2 | 0 → 2 | — → 2 | 198 → 2 |
| `vw_instrutor_disciplina_rotulada` | 1444 → 217 | 1444 → 217 | — → 217 | 0 → 217 | — → 217 | 1444 → 217 |
| `vw_ocupacao_do_dsa` | 3615 → 9 | 3615 → 9 | — → 9 | 0 → 9 | — → 9 | 3615 → 9 |
| `vw_ocupacao_ta` | 3597 → 9 | 3597 → 9 | — → 9 | 0 → 9 | — → 9 | 3597 → 9 |
| `vw_turmas_arquivadas` | 26 → 11 | 26 → 11 | — → 11 | 0 → 11 | — → 11 | 26 → 11 |
| `vw_turmas_rotulo` | 59 → 21 | 59 → 21 | — → 21 | 0 → 21 | — → 21 | 59 → 21 |
| `vw_unidades_ensino_execucao` | 1025 → 118 | 1025 → 118 | — → 118 | 0 → 118 | — → 118 | 1025 → 118 |

## No remoto, na aplicação de 15/12/2026

Contagens lidas no banco remoto em transação só de leitura, com a sessão simulada de cada conta, logo antes e logo depois
das duas migrations.

| Conta | Escopo | Cursos | Turmas | Presenciais | Aulas | Avaliações | Atividades | Cronograma | Salas |
|---|---|---|---|---|---|---|---|---|---|
| `USR-ADMIN-001` (Admin) | geral | 25 → 25 | 59 → 59 | 38 → 38 | 3969 → 3969 | 437 → 437 | 1613 → 1613 | 614 → 614 | 26 → 26 |
| `USR-MUSU6S8S` (Encarregado) | geral | 25 → 25 | 59 → 59 | 38 → 38 | 3969 → 3969 | 437 → 437 | 1613 → 1613 | 614 → 614 | 26 → 26 |
| `USR-MUV6I3FN` (Ajudante) | geral | 25 → 25 | 59 → 59 | 38 → 38 | 3969 → 3969 | 437 → 437 | 1613 → 1613 | 614 → 614 | 26 → 26 |
| `USR-MXOZ4ISN` (Ajudante) | EAD / semipresencial | 25 → 7 | 59 → 21 | 38 → **0** | 3969 → 6 | 437 → 3 | 1613 → 1 | 614 → 208 | 26 → 6 |

A matriz dos perfis novos tem as linhas do espelho (48 e 32), nenhuma policy de `DELETE` e nenhuma tabela de `public` sem
RLS. O cadastro de conta com os perfis novos não foi exercitado no remoto.
