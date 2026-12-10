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
| Tempo da consulta | para toda tela lenta (> 2 s) ou com "tempo esgotado": `node scripts/critico/medir_consulta.mjs --sql "<consulta>" --perfil <perfil> --saida <pasta>` (`EXPLAIN ANALYZE` no banco local, como o perfil e como dono) | registrar os dois tempos; decide a `causa_provavel` (§5.1) |
| Fontes pequenas | elementos de texto visíveis com `font-size` < 14 px | 0 em conteúdo principal; listar onde há |
| Texto explicativo | parágrafos/legendas com mais de 12 palavras fora de tabelas | 0; listar |
| Botões | botões com texto que deveriam ser ícone; ícones sem `aria-label` | 0 |
| Contraste | razão de contraste do texto (AA) | ≥ 4,5:1 |
| Teclado | ação `teclado` do roteiro: Tab até 40 paradas, foco visível em cada uma e inversões da ordem visual | 0 sem foco visível; 0 inversões |
| Larguras | 1920, 1366 e 390 px: nada cortado, sem rolagem horizontal fora das grades | sim |
| Tema | claro e noturno legíveis | sim |
| Impressão | ação `imprimir` do roteiro (PDF A4 pela mídia `print`) em toda tela que tem impressão (papel do DSA, `/print/*`); abrir o PDF e conferir | cabe na folha, legível; páginas e transbordo registrados |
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

## 5.1 Confiança e causa provável

Todo achado leva **`confianca`**:

| Confiança | Quando |
|---|---|
| **alta** | Reproduzido 2 vezes ou mais, com evidência direta (captura, número, plano do banco) e causa entendida |
| **média** | Reproduzido, mas a causa é inferida, ou aconteceu uma vez com evidência clara |
| **baixa** | Visto uma vez, intermitente, ou depende de interpretação; diga o que faria subir a confiança |

Achado que envolve **tempo** (lentidão, "tempo esgotado", tela que abre vazia ou "sem acesso" depois de esperar) leva
também **`causa_provavel`**, decidida por **medição**, não por impressão:

1. Achar a consulta por trás da tela (o código em `app/**/leitura.ts`, ou a view/função citada no erro).
2. Medir no banco local com `medir_consulta.mjs`: **como o perfil** da persona (`--perfil`, a RLS pesa) e **como dono**
   (sem `--perfil`). O banco local tem **o mesmo dado** da produção (a cópia restaurada), e o limite de tempo do papel
   `authenticated` é o mesmo do remoto (o script o lê e aplica).
3. Classificar:
   - **sistema** — a consulta, sozinha no banco, passa do limite ou leva mais que a meta da tela **com o dado igual ao de
     produção**: o problema existe lá também (ex.: 173 ms como dono e 8,2 s como Operador = custo da RLS, não da máquina);
   - **ambiente** — a consulta é rápida no banco e a tela é lenta só aqui (build local, Docker, máquina ocupada): diga
     isso e **não** conte o tempo contra a nota;
   - **indeterminada** — não deu para isolar a consulta; diga por quê e deixe a `confianca` baixa.
4. Registrar no achado o tempo medido (`medicao_banco`) e o arquivo de `consultas/`.

## 5.2 Cobertura

- **Ações que gravam são executadas de verdade** — lançar, corrigir, publicar, excluir, criar usuário, cadastrar sala:
  o banco é local e o `encerrar_rodada.mjs` restaura a cópia. Parar no diálogo de confirmação não é teste.
- **"Não testado" só por motivo técnico**, explicado na seção própria do relatório (a ação não existe no sistema, a
  ferramenta não alcança, o dado necessário não está na cópia). "Para não gravar" não é motivo.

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
