# Plano — Spec 035 (Épico 7): Cronogramas

**Ramo:** `feat/EPICO-7-cronogramas` · **Data:** 08/12/2026 · **Spec:** [spec.md](spec.md) · **Pesquisa:** [research.md](research.md) ·
**Dado:** [data-model.md](data-model.md) · **Contratos:** [contracts/](contracts/) · **Conferência:** [quickstart.md](quickstart.md)

## Resumo

Cinco visões de leitura (por turma, por instrutor, por disciplina, Calendário PROENS, Salas) sobre **um** previsto gravado por
turma (linhas × semanas) e **um** executado derivado do que está salvo nos DSA; a importação do CRONOS e do PROENS pela tela, com
prévia e pendências; a alocação de sala por período; impressão A4/A3. **Sem Gantt, sem motor, sem segunda distribuição semanal.**

### Emenda de 08/12/2026 (spec §0.1, D-E1 a D-E10)

- **Sai** do aplicativo: `lib/acoes/cronograma-importacao.ts`, `Importacao.tsx`, `Importar.tsx`, `Pendencias.tsx`, a opção
  `importar` de `?visao=` e o painel de divergências do Calendário PROENS. O leitor de `.xlsx` (`lib/planilha/leitura.ts`) e
  `lib/dominio/cronograma/importacao/*` vão (por `git mv`) para `scripts/manutencao/lancar_cronograma_2027/leitura/`, fora do
  aplicativo. **Sem migration**: as tabelas de importação, pendência e apelido ficam (registram o lançamento único) e a
  permissão `cronograma:editar` fica (é a da edição).
- **Entra** em `lib/dominio/cronograma/criacao.ts` (puro): `previstoDoCurriculo`, `copiarDeOutraTurma` (posição da semana,
  linhagem → código → nome, avisos), `loteDaRpc`, `somaDosSubitens`. Em `lib/acoes/cronograma.ts`: `criarCronograma` (pela RPC
  `gravar_previsto_da_turma`, tudo ou nada), `excluirCronograma` (lógica), `dividirDisciplina`, `juntarSubitens`; a ordem da linha
  nova sai de `proximaOrdem` (máximo ativo + 10). Folhas de cliente: `CriarCronograma`, `EditorDoPrevisto`, `DialogoDaLinha`,
  `DialogoDaNovaLinha`, `DialogoDaSemanaEspecial`; a grade ganha a escolha da linha pelo rótulo.
- ⚠️ *(A frase «sem migration … apelido ficam» acima foi superada pela segunda emenda — ver abaixo.)*
- **Lançamento único** (`scripts/manutencao/lancar_cronograma_2027/gerar.test.ts`, executado por `vitest` com configuração
  própria, fora da suíte): lê a cópia local do remoto e os dois `.xlsx`, gera `lancamento.sql` (transação com guardas) e
  `relatorio.json` em `docs/fontes/2027/lancamento/` (fora do git). Ensaio: aplicar o SQL no local sobre uma cópia NOVA; remoto
  só com a aprovação de Bernardo, pelo rito (backup citado, `supabase db query --linked -f`, conferência só de leitura).


### Segunda emenda de 08/12/2026 (spec §0.2, D-E11 a D-E16) — o cronograma ligado à ficha

- **Migration** `20261208150444_cronograma_ligado_a_ficha.sql` (portão 9.4, autorizado no pedido): `turma_disciplina_instrutor_id`
  no subitem; saem `instrutor_id`, `responsavel_coletivo` e `cronograma_apelidos_de_instrutor`; `CHECK` contra pendência de
  instrutor; a trilha e a RPC recriadas. Reversão provada (`reversao-ligado-a-ficha.sql`).
- **Domínio** `lib/dominio/cronograma/designacoes.ts` (puro): `ligarAsDesignacoes` (a linha recebe os designados da ficha),
  `repartirNaSemana` (a visão por instrutor do previsto reparte a semana na proporção da ficha; simultâneo = inteiro) e
  `listaParaAFicha` (a lista final que a ficha recebe, sem nunca uma soma que ela recusaria). `LinhaDoPrevisto` troca
  `instrutorId`/`responsavelColetivo` por `designacaoId` (gravado), `instrutores` e `simultaneo` (lidos). `semanas.ts` ganha
  `comSemanasForaDoPeriodo` e a grade, o papel `fora_do_periodo` (token `conflito`).
- **Leitura** `lib/cronograma/ler-designacoes.ts` (`vw_instrutor_carga_prevista`), a mesma na tela e nas ações; `lerHabilitados`
  para o seletor. **Ações**: `gravarLinhaDoPrevisto` e `dividirDisciplina` designam pela ação da ficha
  (`definirInstrutoresDaTurma`), conferindo a habilitação no servidor; a cópia liga o subitem à designação da turma nova.
- **Tela**: o diálogo da linha sem coletivo (sai `EscolhaDoColetivo.tsx`), o seletor só com habilitados, a parte marcada na
  divisão; a coluna INSTRUTOR com os designados e a CH; a coluna «fora».
- **Lançamento**: «Prof»/«Profª» = SC NS; o casado de forma única e habilitado vira designação (parcelas do CRONOS quando cobrem a
  CH); a designação existente prevalece e a divergência é listada; nada de pendência de instrutor nem apelido no SQL.

## Contexto técnico

- **Plataforma** (decidida, `CLAUDE.md`): Next.js 16 App Router, React 19, TS `strict`; Supabase (RLS); Tailwind v4 + shadcn em
  `components/ui/`; Vitest · pgTAP · Playwright; `nuqs` para a URL.
- **Dependências novas:** **nenhuma.** O `.xlsx` é lido com `node:zlib` (`inflateRawSync`) e um leitor de XML mínimo, ao lado do
  escritor que já existe em `lib/planilha/` (ZIP e OOXML escritos à mão na spec 015).
- **Banco:** migrations que **só acrescentam** (regra 9.4, emenda de 19/10/2026): tabelas novas, uma view nova, um parâmetro, dois
  recursos na matriz. Nenhuma tabela existente muda; nenhuma view existente é recriada.
- **Escala:** 29 turmas em 2027, ~50 semanas, ~20 linhas por turma → ~30 mil células no máximo; 180 instrutores. Tudo cabe numa
  leitura por tela com `Promise.all`; a leitura de fatos usa `lerTodasAsPaginas` (DP-5, spec 015) — o `max_rows` corta sem erro.
- **Desempenho:** a prévia da importação do v13 inteiro em < 30 s (SC-002) — o arquivo tem 272 KB e 23 abas.

## Verificação da constituição

| Princípio | Como este plano o cumpre |
|---|---|
| I · Fidelidade à Fase 1 | `RF-CRONOS-01..07, 09, 10`, `RF-HOR-07`, `RF-PDF-03` cobertos; o Gantt e o `RF-2027` saem por decisão nominal de 08/12/2026, registrada na spec §0 |
| II · Regras preservadas | `RN-DIST-01`: o módulo **não** distribui — lê o previsto gravado (SC-009; guarda por varredura); `RN-CRONOS-01/02/03`, `RN-CONF-01` (sala é alerta), `RN-ANT-01` reutilizadas |
| III · Plataforma | sem pacote novo; `lib/dominio/` puro; leitura em Server Component; escrita em Server Action com Zod; URL em `nuqs` |
| IV · Histórico | trilha só de acréscimo (`cronograma_alteracoes`), imutável inclusive para a `service_role`; nada apagado — reimportar inativa |
| V · Degradação segura | turma sem período/regime/previsto → aviso; conflito de sala → alerta; pendência nunca trava a importação |
| VI · Mudança cirúrgica | invariantes: executado por semana fecha com `vw_chd_por_fato` (SC-004); totais por instrutor = soma dos subitens (SC-005); reimportar = zero mudança (SC-003) |
| VII · Configuração | limite semanal do instrutor em `config_parametros` (`cronograma.limite_semanal_instrutor`); TA/dia pelo regime da turma; feriados do banco |
| VIII · Rastreabilidade | cada módulo cita a regra; importação registrada (arquivo, md5, versão, quem, quando) |
| IX · Contenção | ocupação de sala é leitura/planejamento — **nenhuma** `EXCLUDE`, nenhum bloqueio (`RF-CRONOS-10`) |
| X · Paridade | é a paridade do Diagrama de Alocação + Cronos da v2.0 no formato atual da Divisão |
| XI · Banco é a fronteira | RLS em toda tabela nova; `cronograma:editar` só Admin; apelidos de instrutor legíveis só pelo Admin |

**Portão 9.4:** só acréscimo — segue com o rito completo do remoto, sem parar.

## Estrutura

```text
specs/035-epico-7-cronogramas/
├── spec.md · plan.md · research.md · data-model.md · quickstart.md · tasks.md
├── contracts/telas-e-url.md · contracts/importacao.md · contracts/banco.md
├── roteiro-de-conferencia.md · plano-de-aplicacao-no-remoto.md (na implementação)

lib/planilha/leitura.ts                    # ZIP + OOXML de leitura (puro)
lib/dominio/cronograma/
├── semanas.ts            # as semanas da turma (ISO), cabeçalho de 4 linhas, numeração com «---»
├── grade.ts              # a grade por turma: linhas, totais, SITUAÇÃO, META, papéis de cor
├── executado.ts          # fatos → células por linha e semana (turma e instrutor)
├── comparacao.ts         # previsto × executado por célula (RN-CRONOS-03)
├── por-instrutor.ts      # linhas-mãe, subitens, faixas, coletivos, «sem instrutor»
├── por-disciplina.ts
├── calendario-proens.ts  # grupos por classificação, barras, «A definir», divergências
├── alocacao-de-salas.ts  # grade por sala, semanas livres, sobreposição (alerta)
├── edicao.ts             # recálculo da célula editada
└── importacao/
    ├── cronos.ts         # a aba CRONOS lida → linhas e células
    ├── proens.ts         # Datas dos cursos e Alocação por sala lidas
    ├── casamento.ts      # turma, disciplina, instrutor, coletivo → pendências
    └── previa.ts         # previsto atual × lido → entra / muda / sai
lib/validacao/cronograma.ts                # Zod das Server Actions
lib/acoes/cronograma.ts                    # gravarCelula, importar (prévia e confirmação), resolverPendencia, alocação
lib/navegacao/contrato.ts                  # "/cronograma" e "/print/cronograma"
lib/navegacao/menu.ts                      # Cronograma disponivel: true (mesmo commit da página)
app/(app)/cronograma/                      # page.tsx (despacha por ?visao=), leitura.ts, consulta.ts, Abas*.tsx, Grade*.tsx,
│                                          # PorInstrutor.tsx, PorDisciplina.tsx, CalendarioProens.tsx, Salas.tsx, Importar.tsx
app/print/cronograma/                      # page.tsx + documento.css (A4/A3 paisagem)
components/ciaara/grade-de-cronograma.tsx  # a matriz densa com cabeçalho preso (sobre GradeAlocacao/ListaNavegavel)
supabase/migrations/<ts>_cronograma_previsto_e_salas.sql
supabase/tests/158_cronograma.sql
tests/unidade/cronograma/*.test.ts · tests/unidade/planilha-leitura.test.ts
tests/invariantes/rls/cronograma.test.ts · tests/invariantes/cronograma-executado-fecha.test.ts
tests/e2e/cronograma.spec.ts · tests/e2e/cronograma-importacao.spec.ts · tests/e2e/cronograma-print.spec.ts
```

## Desenho, em ordem de implementação (de dentro para fora)

1. **Leitura do `.xlsx`** (`lib/planilha/leitura.ts`): `lerXlsx(bytes) → PastaLida { abas: { nome, celulas: Map<"A1", valor>, mesclas } }`.
   ZIP: diretório central → entradas → `inflateRawSync` (método 8) ou cópia (método 0). XML: `xl/workbook.xml` (nomes e `r:id`),
   `xl/_rels/workbook.xml.rels` (alvo), `xl/sharedStrings.xml` (`<si><t>` e `<r><t>` concatenados), `xl/worksheets/sheetN.xml`
   (`<c r t s><v>`, `<is><t>` inline, `<mergeCell ref>`). Valor: número, texto, booleano; **data é número de série** — a
   conversão é de quem lê a aba (`dataDaSerie`, inversa de `serieDaData` que já existe). Prova: ida e volta com `escreverXlsx`
   (a pasta da spec 015 escrita e lida de volta) e o arquivo real **quando existir** em `docs/fontes/2027/` (o CI não o tem; o teste
   se abstém com `skip` nomeado).
2. **Semanas** (`semanas.ts`): colunas = semanas ISO de `data_inicio` a `data_termino` (reusa `semanaIsoDe`, `datasDaSemanaIso`);
   cabeçalho: mês (da segunda), «dd–dd» (segunda–sexta), segunda, número. A numeração: a importada (coluna com «---» não conta)
   quando há previsto; senão a do DSA (`semanaDoCurso`). Fases EAD/presencial pela etapa (`etapaDaSemana`).
3. **Grade por turma** (`grade.ts`): entrada = linhas + células + semanas + META por semana; saída = linhas na ordem com totais
   (distribuída, SITUAÇÃO, restante), linhas de total calculadas (TOTAL DAS DISCIPLINAS, TOTAL RESERVA, TOTAL ADMINISTRAÇÃO, TOTAL
   EXTRA-CLASSE, TOTAL GERAL), META, e o **papel de cor** de cada célula (nomes do tema, nunca cor literal). META =
   `capacidadeDaSemana` (já existe) com `temposPorDia` do `regimeDaSemana`/`regimeEfetivo` e os feriados + dias parados da turma.
4. **Executado** (`executado.ts`): fatos `{turma, data, disciplina, instrutores[], tempos, origem, categoria}` → por semana ISO
   (segunda a sábado) e por linha: disciplina (por `disciplina_id`; subitem por instrutor quando a linha-mãe tem subitens), LP/FE
   (dias parados por tipo + feriados dia inteiro × TA/dia), TR/AD/AEC (categoria; a palestra pelo tipo quando o rótulo casa).
   Semana depois de hoje → `null` (branco). Fonte dos fatos de turma: `vw_chd_por_fato` + `atividades_nao_letivas` + `feriados` +
   `dias_parados` (as mesmas da ficha — SC-004). Fonte por instrutor: a view nova `vw_cronograma_fatos_por_instrutor` (abre
   `instrutores_adicionais`, RD-9).
5. **Comparação** (`comparacao.ts`): por célula `{previsto, executado, desvio, tom}`; colunas CH executada até hoje e saldo.
6. **Por instrutor** (`por-instrutor.ts`): agrega as células de todas as turmas do ano por instrutor (do cadastro, por `id`;
   coletivo, por texto) → linha-mãe (soma) + subitens «↳ disciplina – curso»; ordem `ordenarPorAntiguidade` (RN-ANT-01), coletivos
   no fim; faixas pelo limite (parâmetro); «sem instrutor» à parte.
7. **Por disciplina** (`por-disciplina.ts`): linhagens pelo nome → uma linha por turma do ano.
8. **Calendário PROENS** (`calendario-proens.ts`): turmas do ano → grupos na ordem `ORDEM_DAS_CLASSIFICACOES` com contagem,
   barra = semanas entre início e término, PERÍODO `dd/mm – dd/mm`, «A definir» sem barra; `divergencias(proensLido, turmas)`.
9. **Salas** (`alocacao-de-salas.ts`): alocações → grade por sala (célula = turma, categoria), semanas livres e faixas LIVRE,
   sobreposições (alerta); «Turmas sem sala» com `sala_alocada` como sugestão. Ambiente virtual não ocupa sala física.
10. **Importação** (`importacao/`): `cronos.ts` lê uma aba (linha 4 = títulos; coluna da primeira semana = C até a coluna cujo
    título contém «PREVISTA»; linha 5 = segundas; linha 6 = número/«---»; linhas 7+ até a primeira linha cujo A/B é «META»/«LEGENDA»;
    linha de disciplina = A com código ou B sem «↳»; subitem = B começando com «↳» (rótulo e instrutor depois de «–»); linha
    especial pela coluna A (LP, FE, TR, TA/AD, SO/PN/AZ/RC/EX/MO/DO/…); célula com texto em linha de disciplina em várias colunas
    mescladas = semana especial; totais (RE, TEC, GE, META) ignorados — recalculados e conferidos). `casamento.ts` casa turma
    (sigla do curso normalizada + «1/2» ↔ T1/T2 do ano), disciplina (romano → nome normalizado) e instrutor (apelidos → posto +
    nome de guerra → posto + último sobrenome → civis pelo primeiro nome; ambíguo = pendência). `previa.ts` compara com o previsto
    gravado da turma. `proens.ts`: *Datas dos cursos* (linhas 6+) → divergências; *Alocação por sala* (linhas 9–23, células com
    texto e mesclas) → períodos.
11. **Banco** ([contracts/banco.md](contracts/banco.md)): uma migration que só acrescenta.
12. **Ações** (`lib/acoes/cronograma.ts`, Zod na primeira linha): `gravarCelulaDoPrevisto`, `gravarLinhaDoPrevisto` (criar/editar/
    inativar linha, semana especial), `preverImportacao(FormData)` → prévia serializável (sem gravar), `confirmarImportacao(previa)`
    (tudo ou nada por turma, por RPC `public.gravar_previsto_da_turma(jsonb)`), `resolverPendencia`, `gravarAlocacaoDeSala`.
13. **Telas** ([contracts/telas-e-url.md](contracts/telas-e-url.md)): `/cronograma?visao=…` com abas (RT-4/RT-1), seletores
    canônicos, `?modo=previsto|executado|comparacao`; edição em folha de cliente só para o Admin; importação e pendências em
    `?visao=importar` (Admin); alocação em diálogo (RT-3). Menu: *Cronograma* `disponivel: true` no mesmo commit.
14. **Impressão** (`/print/cronograma?visao=&…&papel=A4|A3`): a mesma leitura da tela; cabeçalho, legenda; `@page` paisagem.
15. **Carga inicial no remoto**: pela própria tela (Bernardo ou eu, com autorização nominal), **não** por migration de dado —
    a importação é funcionalidade do produto e grava com sessão (trilha com autor). Registro das pendências por turma no lote final.

### Terceira emenda de 08/12/2026 (spec §0.3, D-E17 a D-E24) — 2026, arquivadas, layout, APOINST, excluir turma, currículo

- **Extração do PROENS 2026** (`scripts/manutencao/lancar_cronograma_2026/extrair_proens.py`, Python com PyMuPDF — já
  instalado nesta máquina; nada novo no projeto Node): lê as palavras com coordenadas; nas grades semanais (4.1–4.5) casa cada
  número à coluna da semana pelo `x` da linha dos números 1…N e das datas (duas datas por coluna: a segunda-feira é a menor), lê os
  rótulos verticais (RECON, SEMANA …, LHFC, ENCERRAMENTO, CIAA) como semanas especiais na coluna onde estão, e `---` como semana
  que não conta; nas diárias (4.6–4.10) casa cada número ao dia pelo `x`, deriva a data pela sequência (o mês avança quando o dia
  recua; o primeiro mês vem da turma), agrupa as linhas por banda e soma por semana ISO (segunda a sábado). Sai um JSON por grade
  (`docs/fontes/2026/grades.json`, fora do git), com a CH lida na coluna CARGA HORÁRIA PREVISTA.
- **Gerador 2026** (`scripts/manutencao/lancar_cronograma_2026/gerar.test.ts`, o mesmo desenho do de 2027): lê o JSON e o banco
  local (a cópia `remoto-20261208-152236.sql`), casa a turma de 2026 do curso (T1/T2), a disciplina pelo currículo da turma
  (`casarDisciplina`), monta as linhas (disciplina, lp, feriados, administracao, tr, extraclasse, semana_especial) e escreve
  `lancamento-2026.sql` + `relatorio-2026.json` fora do git; guardas: turma já com previsto, currículo mudou. O mesmo SQL leva o
  item 8 (datas e células deslocadas). Ensaio no local, aplicação no remoto com backup, conferência por contagem.
- **Migration** `20261208…_apoinst_eventos_exclusao_de_turma_e_curriculo.sql`: (a) `apoinst_eventos` + `apoinst_eventos_turmas`
  (RLS: lê quem lê atividades; escreve `apoinst_eventos:editar` = Admin e Encarregado), `atividades_nao_letivas.apoinst_evento_id`
  e `apoinst_planejadas.evento_id` (FKs `restrict`, nuláveis), sequência `APE-`, a view `vw_apoinst_eventos_execucao`
  (`security_invoker`), a matriz; (b) **portão 9.4, autorizado no item 5**: `public.contagens_da_turma(uuid)` e
  `public.excluir_turma_com_registros(uuid, text)` (Admin, código digitado, rastro antes, cascata explícita, conferência de
  `app.referencias_por_fk` vazia no fim), e os gatilhos imutáveis de `dsa_eventos_da_semana`, `turma_arquivamentos`,
  `turma_trocas_de_situacao` e `cronograma_alteracoes` aceitando o `DELETE` só com a marca `app.exclusao_de_turma` da transação;
  `exclusoes_registradas.tabela` continua aceitando `turmas` (o retrato ganha `contagens`); (c) **portão 9.4, autorizado no item
  6**: `app.guardar_curriculo_em_uso` sem a exigência de justificativa (`correcoes_de_curriculo.justificativa` nulável) e
  `app.proteger_arbitrado` olhando a origem; `correcao_de_curriculo:editar` ganha o Operador. Migration de dado
  `20261208…_apoinst_proens_2026_2027.sql`, gerada de `scripts/etl/dados/apoinst/proens-2026.csv` e `proens-2027.csv`
  (idempotente; abstém-se sem turmas; serve ao ETL local), com o vínculo turma pelo código do curso + T1/T2 + ano.
- **Domínio:** `lib/dominio/cronograma/semanas.ts` ganha `gruposDeMes(semanas)` (os `colSpan` do cabeçalho) e
  `faixasContiguas` (Salas e Calendário); `lib/dominio/apoinst/eventos.ts` (época → faixa planejada; situação derivada; «fora da
  época»; linhas da grade por filtro) + testes.
- **Telas:** `VisaoPorTurma`, `Salas`, `CalendarioProens`, `montagem-do-ano.ts` (arquivada visível e marcada; turma sem previsto
  no executado); `GradeDoCronograma`, `TabelaDoAno`, `Salas`, `CalendarioProens` (mês mesclado; três linhas; faixa mesclada);
  `?visao=apoinst` (`VisaoDeApoinst.tsx` + filtros na URL + impressão); Atividades → APOINST ganha o catálogo (`CatalogoDeApoinst`
  com diálogos incluir/alterar/cancelar/vincular, ações em `lib/acoes/apoinst-eventos.ts` com Zod); a ficha da turma ganha o
  «Excluir com registros» do Admin (`ExclusaoComRegistros.tsx`, ação `excluirTurmaComRegistros`); *Editar curso → Currículo* mostra
  o alerta das turmas com lançamento (`lerTurmasComLancamentoDoCurriculo`) e as páginas de disciplina/avaliação aceitam o Operador.

## Testes (DoD)

- **Unidade** (um arquivo por módulo de `lib/dominio/cronograma/` e `lib/planilha/leitura.ts`): grade reproduz uma aba sintética
  com a geometria do CRONOS; META desconta feriado; numeração pula «---»; executado soma seg–sáb e deixa o futuro em branco; adicional
  conta inteiro no instrutor e uma vez na turma; comparação marca atenção na semana que diverge com total fechando (o caso que
  caracteriza a `RN-CRONOS-03`); faixas 1–4/5–9/10–15/16–20/>20 com o limite como parâmetro; casamento ambíguo vira pendência;
  prévia idempotente; divergências do PROENS; sobreposição de sala é alerta. **Teste sobre o arquivo real** só quando
  `docs/fontes/2027/` existe (SC-001, SC-007), com `skip` nomeado no CI.
- **Guardas:** `fronteira-das-telas` (folhas declaradas), `toda-tela-tem-caminho`, `token-de-cor-existe` (I-4c), `botoes-de-icone`,
  shell (menu virou com a página), varredura `RN-DIST-01` (nenhum `distribuir` novo).
- **pgTAP `158`:** tabelas com RLS, auditoria, `origem_migracao_v1`; zero policy de `DELETE`; trilha recusa `UPDATE/DELETE/TRUNCATE`
  (inclusive `service_role`); RPC `gravar_previsto_da_turma` recusa sem sessão; view com `security_invoker`; parâmetro presente.
- **RLS:** `visualizacao` lê o previsto e as alocações; `operador` lê e **não** grava (`42501`, linha completa); Admin grava;
  apelidos de instrutor só o Admin lê (lista vazia para os demais — gotcha 4, medir tamanho).
- **Invariante:** `cronograma-executado-fecha.test.ts` — o executado por semana somado = CH executada da ficha até a mesma data.
- **e2e (por clique):** menu → Cronograma → turma → Previsto/Executado/Comparação; editar célula (Admin) e ver o total mudar e o
  valor no banco; importar um `.xlsx` **sintético** gerado no teste pelo escritor (`escreverXlsx`) → prévia → confirmar → grade;
  pendência resolvida lembra o instrutor; por instrutor expande/recolhe; Calendário com «A definir»; Salas com alerta; `/print`.
  Localmente só os arquivos tocados, 1 processo; a suíte inteira no CI.

## Remoto (rito, regra 9.4 — só acréscimo)

Backup `--somente-copia` citado → dry-run só com a migration → `supabase db push --linked` (pedido de permissão) → conferência só
de leitura (migrations iguais; impressão digital do esquema igual nos dois bancos; `security_invoker` na view nova; zero policy de
`DELETE`; recursos `cronograma:ler/editar` na matriz; parâmetro; Production respondendo) → reversão provada numa base descartável.
Depois: a importação do v13 e do PROENS v10 **pela tela**, com as pendências por turma registradas no lote final.

## Pendências nomeadas que nascem aqui

`PEND-035-1` (duas numerações de semana: planilha × DSA), `PEND-035-2` (exportação `.xlsx`), `PEND-035-3` (granularidade mês/
trimestre/semestre/ano do `RF-CRONOS-02`), `PEND-035-4` (C-Ap-FR 2027 e C-Espc-FR 2027 não existem no sistema — cadastro de
Bernardo), `PEND-035-5` (datas divergentes PROENS × sistema — decisão de Bernardo por turma).
