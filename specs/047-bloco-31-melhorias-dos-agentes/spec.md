# Spec 047 — Bloco 31: o que a primeira rodada dos agentes achou

**Ramo:** `feat/BLOCO-31-melhorias-dos-agentes` · **Aberta em:** 17/12/2026 · **Fluxo:** `/corrigir`
· **Origem:** pedido de Bernardo Villas Boas, noite de 16/12/2026: *«Atualize o fluxo de desenvolvimento com os novos
agentes. E faça uma rodada de teste com eles agora à noite.»*

A rodada usou a cópia do remoto de 17/12/2026, no ambiente local (porta 3200). Os relatórios ficam na máquina dele, em
`docs/critica/2026-12-17-*-noite/` (fora do git: as capturas mostram nomes).

## 1. Corrigido neste PR

| Achado | O que muda | Medido |
|---|---|---|
| **TD-001** (desempenho) | As três views dos instrutores leem a escala de antiguidade uma vez por consulta, e a carga anual lê a prevista uma vez. **Migration que recria view: portão 9.4** | prevista ~275 → ~45 ms; carga anual 450–600 → 60–100 ms; `vw_instrutores` 165–200 → 17–34 ms. Resultado idêntico linha a linha na cópia (231, 212 e 183 linhas) |
| **TD-002** (desempenho) | Na página Avisos, o sininho não repete a leitura da página | Avisos do operador 2,3 → 1,4 s |
| **TD-003** (desempenho) | A ficha da turma pede a grade, as avaliações, as palestras e a lista de instrutores logo depois de ler a turma, e não em fila | ~650 ms de espera em série a menos |
| **TD-006** (desempenho) | A sessão e as permissões são lidas uma vez por requisição (`cache`) | duas idas ao banco a menos por página |
| **DS-001** (design) | As abas da ficha da turma rolam dentro da faixa delas no celular | a página passava de 390 para 964 px |
| **DS-003** (design) | «100 %» só com tudo dado: 1666 de 1668 TA dá 99 % | — |
| **DS-005** (design) | Os quadros abertos de Avisos ficam no endereço (`?abertos=`); ao voltar de um aviso, a página está como ficou | — |
| **DS-008** (design) | As duas notas em `texto-tenue` passam a `texto-suave` (contraste ≥ 4,5:1) | 4,17 → acima de 4,5:1 |
| **DS-009** (design) | Percentual das pizzas em português: «90,1 %» | — |
| **DS-010** (design) | Rótulo da pizza na tinta do texto e com raio menor, para não cortar | 3,25:1 → tinta do texto; 4 rótulos cortados |
| **FX-002** (fluxo) | Sem semana no endereço, o DSA de turma fora do período abre na semana do início (ou do término) | +2 ações a menos para a 1ª aula |

## 2. Não corrigido: decisão de Bernardo

| Achado | O que é | Por que não sozinho |
|---|---|---|
| **DS-002** | O anel de AEC, TAD e TR mostra a fração do máximo, e o de Avaliações, Palestras e APOINST a parte feita: o TAD «acima do previsto» aparece verde em 14 % | Troca o desenho do item 8 do Bloco 30, pedido por ele |
| **DS-004** | A semana vazia oferece Publicar | A RD-5 manda: «a semana vazia continua registrada», e publicar não muda |
| **DS-006** | O papel do DSA no Início cabe inteiro, mas o menor texto fica com 6,7 px | O FR-001 da spec 046 pede o papel inteiro na tela |
| **DS-007** | O subtítulo verde do papel tem 3,94:1 | O verde é do modelo v4 do papel |
| **DS-011** | O sininho em «99+» (252 avisos) | O que a bolinha conta é decisão |
| **TD-004** | `count: "exact"` repete a view cara | DP-5 da spec 015 |
| **FX-005, FX-012, FX-016** | Palestra atrás de «AEC»; lápis de assinatura para quem só lê; o Encarregado de Curso abre ficha de outro curso | Contrariam decisões registradas |
| **Matriz de permissões** | O operador ganhou 9 escritas em 16/12/2026; o Ajudante tem menos que o Encarregado e que o Operador; a Orientação Pedagógica tem o inverso do documento 01; Chefe e Encarregado leem usuários na matriz, mas a tela recusa | Permissão é dele (perguntas P-1 a P-6 do relatório de fluxo) |

## 3. Pendências nomeadas

Em [`docs/correcoes/plano-de-correcoes-em-blocos.md`](../../docs/correcoes/plano-de-correcoes-em-blocos.md), Bloco 31.
