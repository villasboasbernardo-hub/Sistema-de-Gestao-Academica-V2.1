# Critérios de avaliação

## 1. As sete perguntas (para cada tela e cada tarefa)

1. **Esforço** — Quantos cliques, telas e campos até terminar a tarefa? Dá para fazer com menos?
2. **Achar** — A pessoa encontra o caminho sem saber onde está? Há um atalho a partir da tela inicial?
3. **Destaque** — O que aquele cargo precisa saber agora é a coisa mais visível da tela?
4. **Limpeza** — Tem texto explicativo, letra miúda, informação repetida ou que aquele perfil não usa?
5. **Consistência** — A tela segue o padrão das outras (ícones, cores, posição dos botões, nomes)?
6. **Permissão** — O perfil consegue fazer o que o cargo exige, e só isso? Vê botões que não pode usar?
7. **Confiança** — Está claro que salvou, o que mudou e o que falta? Os números batem com as outras telas?

## 2. Regras de design do SIS11 (verificar sempre)

Regras já decididas no projeto (confira o `CLAUDE.md` e as specs; se mudaram, siga a versão atual):

- **Ícone no botão**, com rótulo acessível (`aria-label`/dica ao passar o mouse); texto só onde o
  ícone é ambíguo. Mesma ação = mesmo ícone em todo o sistema.
- **Sininho de avisos** como padrão de notificação em todo o sistema.
- **Edição em card ou página**, conforme o padrão definido; sem modais empilhados.
- **Ordem por classificação** (Regulares, Expeditos, Especiais, Aperfeiçoamento Avançado,
  Estágios) nas listas de cursos e turmas.
- **Alerta em vez de bloqueio** onde o Bernardo decidiu assim (ex.: exclusão no Calendário).
- Grades no formato das planilhas da Divisão (cronograma, DSA), com meses mesclados.
- Sem texto de instrução na tela. Ajuda, se existir, fica atrás de um ícone.

## 3. Rubrica de nota (0 a 10)

Cada **tarefa** recebe uma nota em cada eixo; a nota da tarefa é a média ponderada.

| Eixo | Peso | 10 | 5 | 0 |
|---|---|---|---|---|
| Esforço | 25 % | ≤ meta de cliques (ver roteiros) | até 2× a meta | > 2× a meta ou beco sem saída |
| Achar | 15 % | caminho óbvio da tela inicial | achou depois de 1 erro | não achou sem ajuda |
| Destaque | 20 % | informação-chave é o elemento mais visível | visível, mas disputa espaço | escondida ou ausente |
| Limpeza | 15 % | nada sobrando | 1–2 sobras | poluída (texto, letras < 14 px, repetição) |
| Consistência | 10 % | igual às outras telas | 1–2 desvios | padrão próprio |
| Confiança | 15 % | estado claro e números batem | estado ambíguo | erro silencioso ou números divergentes |

**Nota da persona** = média das tarefas dela. **Nota geral** = média das personas, com peso 2 para
Operador e Encarregado (são quem mais usa).

## 4. Varreduras automáticas (em toda tela visitada)

| Medida | Como medir | Limite |
|---|---|---|
| Erros de console | `page.on('console')` nível error | 0 |
| Falhas de rede | respostas ≥ 400 | 0 |
| Tempo até a tela usável | navegação até o conteúdo principal visível | ≤ 2 s (local) |
| Fontes pequenas | elementos de texto visíveis com `font-size` < 14 px | 0 em conteúdo principal; listar onde há |
| Texto explicativo | parágrafos/legendas com mais de 12 palavras fora de tabelas | 0; listar |
| Botões | botões com texto que deveriam ser ícone; ícones sem `aria-label` | 0 |
| Contraste | razão de contraste do texto (AA) | ≥ 4,5:1 |
| Teclado | Tab percorre a tela na ordem visual; foco visível | sim |
| Larguras | 1920, 1366 e 390 px: nada cortado, sem rolagem horizontal fora das grades | sim |
| Tema | claro e noturno legíveis | sim |
| Impressão | prévia de impressão das telas que têm impressão | cabe na folha e legível |
| Consistência de números | mesmo indicador em telas diferentes (ex.: CH executada na ficha, no cronograma e no DSA) | iguais |

Use `@axe-core/playwright` para contraste e rótulos, se estiver instalado; senão, registre como
"não medido".

## 5. Gravidade

| Gravidade | Quando |
|---|---|
| **bloqueia** | Impede a tarefa, perde ou corrompe dado, número errado, permissão que deixa fazer o que não deveria, erro sem mensagem |
| **atrapalha** | Tarefa sai, mas com cliques demais, informação-chave escondida, confusão provável, inconsistência entre telas |
| **cosmético** | Alinhamento, espaçamento, texto, ícone diferente, detalhe visual |
| **questiona decisão** | Contraria decisão registrada; mostrar o custo e citar a decisão |

## 6. Categorias

`fluxo` · `informacao` (destaque/ausência) · `layout` · `identidade-visual` · `permissao` ·
`funcionamento` (defeito) · `dados` (números divergentes) · `desempenho` · `acessibilidade` ·
`linguagem`

## 7. O que é uma boa sugestão

- Diz **o que** mudar e **onde**, de forma que dê para testar: "Mostrar no card da turma, na tela
  inicial do Operador, o botão do DSA da semana corrente", e não "melhorar o acesso ao DSA".
- Traz o **critério de aceite**: "Operador abre o DSA da semana em ≤ 2 cliques a partir do login".
- Estima o **esforço** (P, M, G) e o **ganho** (quantas pessoas, quantas vezes por semana).
- Não propõe funcionalidade nova grande sem dizer que é nova; separe "corrigir" de "criar".
