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
- `SeletorTurma` canônico (turmas do ano, sem arquivadas); segmento *Previsto | Executado | Comparação*.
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

### ⛔ Importar — RETIRADA em 08/12/2026 (D-E1)
- Não há importação pela tela. O 2027 entrou por lançamento único (`scripts/manutencao/lancar_cronograma_2027/`).

## `/print/cronograma`

`?visao=turma|instrutor|disciplina|calendario|salas&turma=&instrutor=&disciplina=&modo=&ano=&papel=A4|A3`. Só o documento:
cabeçalho (sistema, visão, turma/instrutor/disciplina/sala, ano, data de impressão), a grade, a legenda. `@page { size: A4 landscape }`
ou `A3 landscape`; quebra por bloco de linhas; permissão da tela de destino (`cronograma:ler`), senão `notFound()`.

## Caminho por clique (toda tela tem caminho)

Menu lateral → *Cronograma* (`/cronograma`) → abas; ficha da turma → ação *Cronograma* (ícone) → `/cronograma?visao=turma&turma=…`;
ficha do instrutor → *Cronograma* → `/cronograma?visao=instrutor&instrutor=…`; *Administração → Salas* → *Alocação por sala* →
`/cronograma?visao=salas`.
