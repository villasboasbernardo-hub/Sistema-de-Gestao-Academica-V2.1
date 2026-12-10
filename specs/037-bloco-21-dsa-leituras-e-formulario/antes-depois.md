# Antes e depois — spec 037 (Bloco 21)

Toda medição nomeia o artefato (regra 9.2). **Base:** o banco LOCAL com a cópia do remoto
`remoto-20261208-182750.sql` restaurada, as 110 migrations do remoto e as duas deste bloco. Contas de teste
`USR-CRITICO-01..09`, uma por perfil (semeadas por `scripts/critico/semear_usuarios_locais.mjs`).

## 1. TC-001 — as consultas, como cada perfil (`EXPLAIN ANALYZE`, tempo de execução)

Antes = as 63 policies devolvidas ao texto anterior (`reversao` do cabeçalho da migration), na mesma base.

| Perfil | `chd_da_turma_ate` | `chd_da_turma_na_etapa_ate` | `vw_instrutor_carga_anual` (2026) |
|---|---|---|---|
| Admin — antes | 885 ms | 3.890 ms | 2.434 ms |
| Admin — depois | 21 ms | 27 ms | 225 ms |
| Operador — antes | 1.597 ms | 6.379 ms | 4.006 ms |
| Operador — depois | 23 ms | 27 ms | 299 ms |
| Encarregado de Curso — antes | 1.270 ms | 11 ms | 596 ms |
| Encarregado de Curso — depois | 18 ms | 12 ms | 47 ms |
| Visualização — depois | 29 ms | 24 ms | 261 ms |

`vw_disciplinas_execucao` depois: 15 ms (Admin), 17 ms (Operador), 13 ms (Encarregado de Curso), 17 ms (Visualização).

## 2. TC-001 — o que cada perfil vê NÃO mudou

Contagem de linhas visíveis de **todas** as tabelas de `public` com RLS (**63**), em **11** sessões — os 9 perfis, o
Operador com escopo `expedito` (trocado dentro da transação) e uma sessão sem cadastro: **693** contagens antes e **693**
depois, `diff` **vazio**. Depois da migration, **0** policies de leitura chamam `app.*` por linha (pgTAP `160`, caso 6,
que reprova com uma policy devolvida ao texto antigo — defeito deliberado executado em 10/12/2026).

## 3. TC-018 — o dado

Na mesma cópia: **16** textos corrigidos (8 `disciplinas.nome_disciplina`, 8 em `avaliacoes_planejadas`), cada um com um
evento `corrigido` em `migracao_log`; a 2ª execução corrigiu **0**. Semanas já lançadas acima de 25 TA nas disciplinas que
voltam a ter *FIM DE CURSO* no nome (o alerta da `RN-DIST-03` deixa de aparecer nelas): **10**.

## 4. TC-006 — as telas do caminho até o DSA (≤ 2 s)

Base: a cópia `remoto-20261208-182750.sql` restaurada no banco local (59 turmas, 3.959 registros de aula), as 9 contas
de teste, o build de produção do ramo na porta 3200 (`next start`), Chromium sem cabeça, 1366 × 768. Medido em 10/12/2026.
Tempo = do clique (ou do `goto`) até o título da tela visível e nenhum «Carregando» na página.

**(a) O caminho por clique** — navegação do cliente, como a pessoa faz (`medir-clique.mjs`, fora do git): login → Início
→ *Turmas* no menu → a turma na lista → *Abrir o DSA*. **Duas rodadas, 72 medições, todas ≤ 2 s; a maior, 1.609 ms**
(Turmas, Ajudante da Administração Acadêmica).

```
== rodada 1
admin                                  /turmas/CAHO 2026/dsa        login→inicio=1415ms  turmas=600ms  ficha=927ms  dsa=867ms
chefe_departamento_ensino              /turmas/CAHO 2026/dsa        login→inicio=860ms  turmas=1131ms  ficha=884ms  dsa=871ms
encarregado_administracao_academica    /turmas/CAHO 2026/dsa        login→inicio=864ms  turmas=1119ms  ficha=895ms  dsa=893ms
ajudante_administracao_academica       /turmas/CAHO 2026/dsa        login→inicio=852ms  turmas=1608ms  ficha=872ms  dsa=868ms
encarregado_orientacao_pedagogica      /turmas/CAHO 2026/dsa        login→inicio=825ms  turmas=1121ms  ficha=879ms  dsa=862ms
ajudante_orientacao_pedagogica         /turmas/CAHO 2026/dsa        login→inicio=802ms  turmas=1136ms  ficha=1126ms  dsa=876ms
encarregado_curso                      /turmas/C-Ap-FR 2026/dsa     login→inicio=880ms  turmas=1110ms  ficha=878ms  dsa=865ms
operador                               /turmas/CAHO 2026/dsa        login→inicio=1371ms  turmas=1101ms  ficha=878ms  dsa=868ms
visualizacao                           /turmas/CAHO 2026/dsa        login→inicio=1305ms  turmas=1101ms  ficha=852ms  dsa=873ms
== rodada 2
admin                                  /turmas/CAHO 2026/dsa        login→inicio=870ms  turmas=1111ms  ficha=877ms  dsa=876ms
chefe_departamento_ensino              /turmas/CAHO 2026/dsa        login→inicio=833ms  turmas=1094ms  ficha=868ms  dsa=892ms
encarregado_administracao_academica    /turmas/CAHO 2026/dsa        login→inicio=892ms  turmas=1099ms  ficha=912ms  dsa=885ms
ajudante_administracao_academica       /turmas/CAHO 2026/dsa        login→inicio=857ms  turmas=1609ms  ficha=861ms  dsa=865ms
encarregado_orientacao_pedagogica      /turmas/CAHO 2026/dsa        login→inicio=1355ms  turmas=1123ms  ficha=848ms  dsa=881ms
ajudante_orientacao_pedagogica         /turmas/CAHO 2026/dsa        login→inicio=841ms  turmas=1104ms  ficha=887ms  dsa=863ms
encarregado_curso                      /turmas/C-Ap-FR 2026/dsa     login→inicio=1310ms  turmas=611ms  ficha=997ms  dsa=885ms
operador                               /turmas/CAHO 2026/dsa        login→inicio=1320ms  turmas=1101ms  ficha=847ms  dsa=857ms
visualizacao                           /turmas/CAHO 2026/dsa        login→inicio=1306ms  turmas=1115ms  ficha=868ms  dsa=878ms
```

**(b) Cada tela aberta por endereço** (carga completa da página, `medir-telas.mjs`): Início, Turmas e DSA ficam ≤ 1,3 s;
**a ficha passou de 2 s em 4 de 18 medições** (2.559, 2.105, 2.102 e 2.378 ms).

```
== rodada 1
admin                                    /turmas/CAHO%202026/dsa inicio=896ms  turmas=1269ms  ficha=2559ms  dsa=1085ms
chefe_departamento_ensino                /turmas/CAHO%202026/dsa inicio=839ms  turmas=952ms  ficha=1617ms  dsa=1258ms
encarregado_administracao_academica      /turmas/CAHO%202026/dsa inicio=766ms  turmas=1010ms  ficha=1880ms  dsa=983ms
ajudante_administracao_academica         /turmas/CAHO%202026/dsa inicio=644ms  turmas=969ms  ficha=1743ms  dsa=1196ms
encarregado_orientacao_pedagogica        /turmas/CAHO%202026/dsa inicio=672ms  turmas=724ms  ficha=1933ms  dsa=1056ms
ajudante_orientacao_pedagogica           /turmas/CAHO%202026/dsa inicio=712ms  turmas=951ms  ficha=1867ms  dsa=1207ms
encarregado_curso                        /turmas/C-Ap-FR%202026/dsa inicio=646ms  turmas=670ms  ficha=1159ms  dsa=1003ms
operador                                 /turmas/CAHO%202026/dsa inicio=715ms  turmas=666ms  ficha=2105ms  dsa=1284ms
visualizacao                             /turmas/CAHO%202026/dsa inicio=629ms  turmas=699ms  ficha=2102ms  dsa=1158ms
== rodada 2
admin                                    /turmas/CAHO%202026/dsa inicio=738ms  turmas=1099ms  ficha=1321ms  dsa=1080ms
chefe_departamento_ensino                /turmas/CAHO%202026/dsa inicio=634ms  turmas=670ms  ficha=1402ms  dsa=1060ms
encarregado_administracao_academica      /turmas/CAHO%202026/dsa inicio=704ms  turmas=582ms  ficha=1852ms  dsa=994ms
ajudante_administracao_academica         /turmas/CAHO%202026/dsa inicio=670ms  turmas=959ms  ficha=1638ms  dsa=1097ms
encarregado_orientacao_pedagogica        /turmas/CAHO%202026/dsa inicio=625ms  turmas=665ms  ficha=1954ms  dsa=1040ms
ajudante_orientacao_pedagogica           /turmas/CAHO%202026/dsa inicio=685ms  turmas=640ms  ficha=1992ms  dsa=1013ms
encarregado_curso                        /turmas/C-Ap-FR%202026/dsa inicio=641ms  turmas=649ms  ficha=1357ms  dsa=931ms
operador                                 /turmas/CAHO%202026/dsa inicio=665ms  turmas=960ms  ficha=1934ms  dsa=1165ms
visualizacao                             /turmas/CAHO%202026/dsa inicio=668ms  turmas=863ms  ficha=2378ms  dsa=964ms
```

⚠️ **A causa das quatro é o resumo do sininho, não a ficha** (medido por `pg_stat_statements`, Visualização): a cada carga
completa o sininho pede `/avisos/resumo` de novo (o intervalo de 2 min da D-9 vive num `ref`, que a recarga zera), e as
duas leituras mais caras do banco naquela janela eram do resumo — `vw_instrutor_carga_prevista` 911 ms e
`vw_instrutor_carga_anual` 857 ms. A ficha sozinha, com o sininho já servido: **784 a 1.060 ms** (Visualização, Admin e
Operador, 3 aberturas cada). Por clique o sininho não repete em 2 min, e o caminho fica dentro da meta. O custo das duas
views no resumo dos avisos é a **`PEND-037-5`**; guardar o intervalo entre recargas mudaria o comportamento que
`tests/e2e/avisos.spec.ts` prova (recarregar traz aviso novo), e por isso não foi feito.

## 5. Volta 1 do portão — TC-011 e TC-027

Base: o banco local com a cópia `remoto-20261210-024530.sql` (a do reteste), servidor de desenvolvimento na porta 3000,
Admin, CAHO 2026, semana 51; medido em 10/12/2026 por script fora do git (`medir-dialogo.mjs`, `colunas-turmas.mjs`).

**TC-011 — `scrollWidth × clientWidth` do diálogo de lançamento**, os 10 tipos (Aula, Avaliação, Sessão de aplicação,
Vista, AEC, TAD, TR, Estudo Individual, Apoio Individualizado), sem e com disciplina (e com UE na aula):

| | 1366 px | 390 px |
|---|---|---|
| Com as classes do commit `3d6b426` | até **844 × 574** (AEC, TAD, TR); Aula com disciplina 807 × 574 | até **807 × 356** |
| Com a coluna `minmax(0, 1fr)` e o `select` `w-full min-w-0` | **574 × 574** em todos | **356 × 356** em todos |

**TC-027 — `/turmas` em 1366** (lateral recolhida, a caixa da tabela tem 1.278 px): a tabela tinha **1.444 px** (Curso
468 px, DSA 148 px); depois, **1.278 px** (Curso 333, DSA 116), sem transbordo; a largura mínima que a tabela aceita é
**1.087 px**. Em 1920: sem transbordo antes e depois.

**Ponta a ponta da volta 1** (base limpa, build de produção na 3100, 1 processo, 10/12/2026): 11 arquivos tocados
(`bloco-21-dsa`, `turmas-lista`, `inicio`, `bloco-11-dsa`, `publicacao-do-dsa`, `dsa-grade`, `dsa-imprimir`,
`dsa-lancar`, `bloco-16-dsa`, `dsa-cartao-unico`, `telas-acessiveis`): 92 de 96 na primeira rodada — as 4 falhas eram de
casos que eu tinha escrito ou mudado (o texto do regime no `bloco-11-dsa`; no `bloco-21-dsa`, a entrada em 390 px, a
linha da lista e a caixa com a lateral aberta) —, e depois dos ajustes `bloco-21-dsa` + `turmas-lista` +
`andamento-ate-hoje`, **16 de 16**.

**Defeitos deliberados, num build só** (o guarda do papel desligado, o filtro do selo desligado, a tabela de
`/turmas` do commit `3d6b426`, o diálogo com a coluna `auto` e o `select` sem `w-full min-w-0`): **4 casos reprovaram,
cada um pela sua causa** — TC-004 *"Não foi possível montar o papel…"* não encontrado; TC-022 selo na concluída
(esperado 0, recebido 1); TC-027 tabela de 2.146 px na caixa de 1.110 (com a lateral aberta); TC-011 em 390 px
*"Aula, com disciplina"* passando 17 px. Em 1366 o TC-011 passou com o defeito: as opções da semente são curtas — o caso
que discrimina em 1366 é o da cópia do remoto, acima. Os arquivos voltaram ao original.

## 6. Depois do reteste 2 — TC-011, TC-023, TC-035 e TC-013 (medidos por mim, sem terceiro reteste)

Base: o banco local com a cópia `remoto-20261210-024530.sql`, build de produção na porta 3100, 10/12/2026, por scripts
fora do git (`medir-dialogo-antes.mjs`, `medir-023-035.mjs`, `medir-013.mjs`). O "antes" de cada linha é o do reteste 2
(`docs/critica/2026-12-10-0549-reteste2-dsa/`) **e** um build com o defeito de volta, quando indicado.

| Achado | Medida | Com o defeito de volta | Depois |
|---|---|---|---|
| **TC-011** | `scrollWidth − clientWidth` do diálogo, Operador, CAHO 2026, semana 50, 1366 e 390, os 9 tipos, com a disciplina (primeira, mais longa e última) escolhida na Aula **antes** de trocar o tipo — 54 medições | **8 px** em 390 em AEC, TAD, TR e Apoio Individualizado com a última disciplina, o `fieldset` *responsavel-do-lancamento* além da borda (o mesmo do reteste) | **0** nas 54 |
| **TC-023** | amostras a cada ~60 ms por 8 s depois de «Publicar alteração» (Admin, CAHO 2026), contando as que têm «Alteração publicada» junto de `alteracao_em_andamento` ou «não salvo» | **22 de 127** (de 2,0 s a 2,1 s; semana 47) | **0 de 127** (semana 48) e **0 de 129** (semana 46); a tela coerente com ALT aos 2,6 s e 1,65 s |
| **TC-035** | Admin, CAHO 2026, semana 49 (salva, com lançamentos): Limpar semana → Salvar minuta | — (reteste 2: «Semana salva: 1 lançamento registrado.» com «Vazia») | selo **«Vazia»**, **0** cartões, resposta *"Semana salva: o que estava na minuta passou a contar."*; nenhum «lançamento registrado» na página |
| **TC-013** | textos com menos de 12 px na grade do DSA e axe `color-contrast` (axe-core do crítico, só leitura), Operador, CAHO 2026, semana 50, temas claro e noturno | — (reteste 2: 22 textos < 12 px; axe ×1 em cada tema) | **0** textos < 12 px e axe **0** no DSA, nos dois temas. Na ficha da turma: **12** no claro e 0 no noturno — os `<dt>` em `--texto-tenue`, 4,17:1 (`PEND-037-16`) |

Ponta a ponta dos arquivos tocados (`bloco-21-dsa`, com o TC-011 da disciplina escolhida antes; `bloco-11-dsa`, com o TC-035 — Limpar, salvar, selo «Vazia» e nenhum «lançamento registrado»; `publicacao-do-dsa`; `dsa-ver`; `dsa-sete-tempos`; `dsa-imprimir`), base limpa, build de produção na 3100, 1 processo: **68 de 68**. ⚠️ Na semente os nomes de instrutor são curtos, e o TC-011 da disciplina escolhida antes não reprova com o defeito ali; quem discrimina é a medição na cópia, acima.
