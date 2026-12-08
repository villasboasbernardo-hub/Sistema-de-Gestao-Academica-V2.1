# Contrato das telas e da URL — Spec 035

## `/cronograma` (menu *Cronograma*, `disponivel: true` no mesmo commit)

Parâmetros (todos no `contrato.ts`, `nuqs`, `avisaServidor: true`):

| parâmetro | tipo | padrão | função |
|---|---|---|---|
| `visao` | escolha `turma` · `instrutor` · `disciplina` · `calendario` · `salas` | `turma` | a aba (RT-4: abas no topo). ⛔ `importar` saiu na emenda de 08/12/2026 (D-E1) |
| `modo` | escolha `previsto` · `executado` · `comparacao` | `previsto` (ou `executado` quando a turma não tem previsto) | a alternância (US2) |
| `turma` | texto (código da turma, via `endereco-de-turma`) | `""` | a turma da visão por turma |
| `instrutor` | texto (código) | `""` | o instrutor escolhido na visão por instrutor (vazio = visão geral) |
| `disciplina` | texto (nome normalizado da linhagem) | `""` | a disciplina da visão por disciplina |
| `expandir` | escolha `todos` · `nenhum` · `` | `""` | por instrutor: estado inicial dos subitens (o +/− individual é estado efêmero de UI) |
| `ano` | texto | `""` | o ano do cabeçalho (RT-6, `anoEscolhido`) |

Cabeçalho: título «Cronograma», abas, ações à direita em ícone (RT-1): *Imprimir* (abre `/print/cronograma` com os mesmos
parâmetros e `papel=A4`; `A3` na dica/segundo ícone). Estado vazio distingue «não há» de
«você não vê».

### Visão por turma
- `SeletorTurma` canônico (turmas do ano; desde a terceira emenda **com** as arquivadas, marcadas — D-E18); segmento
  *Previsto | Executado | Comparação*.
- Grade (`GradeDeCronograma`, cliente): cabeçalho de 4 linhas preso no topo; colunas de rótulo (CÓD., DISCIPLINAS) presas à esquerda;
  colunas da direita CH prevista · CH distribuída · SITUAÇÃO · CH restante · INSTRUTOR; linhas na ordem; subitens com «↳»; totais;
  META; legenda abaixo. `data-tom` por papel; o número no texto.
- Admin em Previsto (`EditorDoPrevisto`, emenda de 08/12/2026, US10): célula editável (clique → campo; `Enter`/`Tab` grava;
  `Esc` cancela) por `gravarCelulaDoPrevisto` — inclusive TR, AD, LP e FE; clicar no **nome** da linha abre a barra dela: *Editar*
  (diálogo RT-3: rótulo, sigla, CH prevista e — na disciplina com até um designado e no subitem por instrutor — o instrutor do
  seletor canônico entre os **habilitados** na disciplina, ou «a definir»; a escolha **grava a designação na ficha da turma**,
  D-E11/D-E16), *Dividir em subitens* (`dividirDisciplina`: cada parte é «por instrutor», que vira designação, ou «parte», que
  fica só no cronograma) ou *Juntar os subitens* (`juntarSubitens`, que não mexe na ficha), *Retirar*. A coluna INSTRUTOR mostra
  os designados da ficha com a CH de cada um, ou «a definir»; a semana com carga fora do período da turma aparece como «fora»
  (D-E15). Barra da grade: *Incluir linha*, *Semana especial*
  (marcar/desmarcar), *Excluir o cronograma* (`excluirCronograma`, lógica, com confirmação).
- Turma sem previsto: aviso + `modo=executado` forçado; Comparação desabilitada; para o Admin, **Criar cronograma**
  (`criarCronograma`: a partir do currículo, ou copiando outra turma do mesmo curso — US9).

### Visão por instrutor
- Visão geral: tabela linha-mãe/subitens; +/− por instrutor (estado efêmero), *Expandir todos*/*Recolher todos* (`?expandir=`);
  coluna TOTAL; faixas `data-faixa` 1–5 com legenda; lista «Disciplinas sem instrutor» abaixo.
- `?instrutor=` → o cronograma do instrutor (todas as disciplinas de todas as turmas, com totais) via `SeletorInstrutor` canônico.

### Visão por disciplina
- Seletor de disciplina (nomes das linhagens do ano, em arquivo próprio que **não** menciona instrutor nem turma — gotcha 12);
  uma linha por turma; cabeçalho do ano.

### Calendário PROENS
- Grade anual; grupos na ordem canônica com contagem; PERÍODO; barra por categoria (`data-categoria`); «A definir»; legenda.
- Lista «Datas dos cursos» (`TabelaDensa`) com `FiltroAvancado` por coluna; *Limpar filtros* canônico. ⛔ O painel
  «Divergências com o PROENS importado» saiu com a importação (D-E1); as divergências de 2027 estão no relatório do lançamento.

### Salas
- Grade anual por sala; célula = turma na cor da categoria; sobreposição em tom de conflito com as duas turmas; quadro
  «Disponibilidade» (semanas livres, faixas LIVRE); lista «Turmas sem sala».
- Admin: *Nova alocação* / *Editar* / *Inativar* em diálogo (turma, sala, início, fim); o aviso de sobreposição aparece **no diálogo
  e grava mesmo assim** (alerta, não bloqueio).

### Visão APOINST — `?visao=apoinst` (terceira emenda de 08/12/2026, D-E20)
- Grade anual (`VisaoDeApoinst`, servidor): uma linha por evento do catálogo do ano (`apoinst_eventos`, tipo evento ou apoio
  diverso), com nº, comissão, atividade, curso do PROENS, meios, as turmas vinculadas e a **situação derivada** (`situacaoDoEvento`,
  `lib/dominio/apoinst/eventos.ts`): *planejada* · *realizada* (há lançamento de APOINST salvo vinculado — `vw_apoinst_eventos_execucao`)
  · *não realizada* (época passou sem lançamento, ou marcada à mão) · *cancelada* (à mão); «fora da época» quando o lançamento cai
  fora da faixa planejada. As semanas são faixas mescladas (`faixasContiguas`): `data-faixa="p"` (planejada), `"r"` (realizada),
  `"pr"` (as duas), `"nao"`; mês mesclado no cabeçalho. Eventos **conjugados** (`conjugada_com`) ficam ligados na mesma linha.
- Filtros na URL (`FiltrosDeApoinstDoCronograma`, cliente, `FiltroAvancado` + `BotaoLimparFiltros`): `?curso=` (curso do PROENS),
  `?meio=`, `?situacao=planejada|realizada|nao_realizada|cancelada`.
- A **edição do catálogo** não é aqui: é em *Atividades → APOINST* (`CatalogoDeApoinst`, `EdicaoDoEvento`: *Incluir evento do PROENS*,
  *Alterar*, *Cancelar/Não realizada* com justificativa ≥ 5 letras, *Vincular lançamentos*), só para `apoinst_eventos:editar`
  (Admin e Encarregado); o vínculo de um lançamento já salvo vai pela RPC `vincular_apoinst_ao_evento` (a guarda da publicação
  recusa o UPDATE direto). O catálogo lista TODOS os perfis que leem atividades.
- Turma **arquivada** (D-E18): aparece em toda visão, marcada *«arquivada»* (`rotuloDaTurma`, `data-slot="turma-arquivada"`), e
  nada nela é editável — a célula, a barra da linha e as ações do Admin ficam desabilitadas; o `SeletorTurma` da visão por turma
  passa a listar as arquivadas do ano com o rótulo. Turma **sem previsto** entra nas visões do ano (instrutor, disciplina) só no
  Executado e na Comparação, com as linhas padrão (`linhasPadraoDoExecutado`).
- Layout (D-E19): o cabeçalho do mês é **uma célula mesclada por mês** (`th[data-slot="mes-mesclado"]`, `colSpan` = semanas,
  `gruposDeMes`) em todas as grades; por turma, **três linhas** — mês, faixa seg–sex (`06–10`) e nº da semana —; Salas e Calendário
  PROENS pintam a turma como **faixa mesclada** (`faixasContiguas` por alocação/por turma).

### ⛔ Importar — RETIRADA em 08/12/2026 (D-E1)
- Não há importação pela tela. O 2027 entrou por lançamento único (`scripts/manutencao/lancar_cronograma_2027/`).

## `/print/cronograma`

`?visao=turma|instrutor|disciplina|calendario|salas|apoinst&turma=&instrutor=&disciplina=&modo=&ano=&curso=&meio=&situacao=&papel=A4|A3`.
Só o documento:
cabeçalho (sistema, visão, turma/instrutor/disciplina/sala, ano, data de impressão), a grade, a legenda. `@page { size: A4 landscape }`
ou `A3 landscape`; quebra por bloco de linhas; permissão da tela de destino (`cronograma:ler`), senão `notFound()`.

## Caminho por clique (toda tela tem caminho)

Menu lateral → *Cronograma* (`/cronograma`) → abas; ficha da turma → ação *Cronograma* (ícone) → `/cronograma?visao=turma&turma=…`;
ficha do instrutor → *Cronograma* → `/cronograma?visao=instrutor&instrutor=…`; *Administração → Salas* → *Alocação por sala* →
`/cronograma?visao=salas`.
