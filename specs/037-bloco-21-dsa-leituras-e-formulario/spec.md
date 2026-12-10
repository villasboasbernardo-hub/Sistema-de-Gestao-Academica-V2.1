# Spec 037 — Bloco 21: leituras do DSA, o formulário de lançamento e o dia a dia

**Ramo:** `fix/BLOCO-21-dsa-leituras-e-formulario` · **Aberta em:** 10/12/2026 · **Fluxo:** `/desenvolver` (um pedido = uma
spec = um PR) · **Origem:** os achados do teste crítico `docs/critica/2026-12-09-2148-dsa/` que Bernardo Villas Boas
listou na ordem de 10/12/2026: TC-001 a TC-018, TC-020 e TC-021 (o TC-019 ficou fora da ordem).

> ⚠️ **O número 036 está reservado** à spec do testador crítico (Bloco 20), que vive **só local**, fora do git.

## 1. A ordem de Bernardo (10/12/2026), literal

- *"Uma spec e um PR (Bloco 21). Ordem: primeiro a raiz (TC-001/006 desempenho das leituras; TC-002/003/004/005 falha
  de leitura nunca vira 'não há' e trava publicar/salvar), depois o DSA e o formulário (TC-007 a TC-017), por último
  TC-018/020/021."*
- TC-012: *"D-1 (a), D-2 (a), D-3 (a), D-4 (a), conforme o seu ensaio."*
- TC-018: *"investigue por que a palavra 'FIM' sumiu de nomes de disciplina (… DE DE CURSO, também no PCN,
  PEND-035-15); corrija a causa e o dado (correção de dado vai para o remoto só depois do meu 'aprovado', pelo rito)."*
- TC-020 (questionava decisão): *"escolho a moeda só no primeiro acesso do dia, passando sozinha ao Início, sem
  clique; nos outros acessos, o login vai direto ao Início."*
- TC-021 (questionava decisão): *"escolho selo neutro 'Vazia' quando a semana não tem lançamento salvo; o estado
  interno continua Registrado."*
- Meta: *"cada tela do caminho até o DSA ≤ 2 s sobre a cópia do remoto no local, para os 9 perfis."*
- *"O que não der para resolver, pendência nomeada com o motivo. Achado novo fora do pedido → só registra."*

## 2. Os itens — o que muda, onde, e o resultado

| Achado | Tipo | O que estava errado (medido) | O que muda | Onde |
|---|---|---|---|---|
| **TC-001** | 🐛 | As policies de leitura chamavam `app.pode`/`app.alcanca_turma`/`app.alcanca_curso` **por linha**: `chd_da_turma_na_etapa_ate` 3.890 ms (Admin) e 6.379 ms (Operador) na cópia | Migration `20261210044529`: `app.cursos_alcancados()` e `app.turmas_alcancadas()` (lista calculada uma vez) e **63** policies de leitura com initplan | `supabase/migrations/`, pgTAP `160` |
| **TC-006** | 🐛 | Telas do caminho de 9 a 23 s | Mesma causa do TC-001; remedido depois dela (§5) | — |
| **TC-002** | 🐛 | Leitura que falha desenhada como ausência ("não tem disciplina", "Nenhuma disciplina lançada", "não tem vigência") | `leituraDaSemana` (ponto único); cada bloco diz *"não consegui ler"*; o relógio distingue falha de ausência; o Início ganha o terceiro vazio, *falha de leitura* | `lib/dominio/dsa/leitura-incompleta.ts`, `page.tsx` do DSA, `PainelDeSituacao`, `DocumentoNaTela`, `EstadoVazio`, Início |
| **TC-003** | 🐛 | Ficha: cartões "0 TA" e "Dentro do previsto" com a executada não lida | Com a carga não lida, os cartões de CH, progresso e saldo não saem: a situação e a frase *"Não consegui ler…"* | `IndicadoresDaTurma` |
| **TC-004** | 🐛 | Publicar gravava o retrato oficial (RP-2) de uma semana lida pela metade | Salvar, Publicar, Fazer/Salvar/Publicar alteração e a prévia **indisponíveis** com o motivo; a ação **recusa** retrato montado com leitura falha; o RP-4 não compara retrato incompleto | `BarraDoDsa`, `lib/acoes/publicacao-do-dsa.ts`, `app/print/dsa/retrato.ts` |
| **TC-005** | 🐛 | Sem as UE lidas, só *"Sem unidade de ensino"* e a aula gravava fora do controle por UE | Com leitura incompleta, os diálogos Lançar e Editar mostram o motivo e *Recarregar*, e não gravam | `PainelDeLancamento` |
| **TC-007** | regra nova (aprovada na ordem) | Nenhuma tela dizia quais turmas não publicaram a semana | Selo da semana corrente na coluna DSA de `/turmas` (*Publicado · ALT N · Em alteração · Não publicada*), pela trilha, numa leitura só | `seloNaLista`, `/turmas` |
| **TC-008** | 🐛 | Escolher a UE trocava "Quantos tempos" para min(restante, 4) | A UE não troca o campo; *"Restam N TA nesta unidade."* como dica | `FormularioDeLancamento` |
| **TC-009** | 🐛 | O cartão não aparecia depois de lançar (a releitura demorava mais que a espera) | Causa: a releitura da página (TC-001). Remedido em §5 | — |
| **TC-010** | 🐛 | Erro só no balão do navegador, que some | Formulário `noValidate`; a frase *"Preencha «…» para lançar."* abaixo do campo até ele ser preenchido | `FormularioDeLancamento`, `EscolhaSimples` |
| **TC-011** | 🐛 | Campos passando da borda do diálogo em 1366 px | `min-w-0 overflow-x-hidden` nos dois diálogos | `PainelDeLancamento` |
| **TC-012** | 🐛 | Disciplinas fora de ordem no campo *Disciplina* | Comparador único com ordem total na lista mista (D-1 a D-4 na (a)); ⚠️ **a causa apontada pelo crítico estava errada** — §4 | `lib/dominio/ordem-natural.ts` |
| **TC-013** | 🐛 | 9–10 px no nome do instrutor e no TA do cartão; *"intervalo"* em 9 px com `texto-tenue` | 12 px (`text-xs`) no instrutor, no pé e no TA; o intervalo em 11 px com `texto-suave` | `components/ciaara/grade-dsa.tsx` (só a tela; o papel tem regra própria) |
| **TC-014** | 🐛 | Cinco frases de instrução | Saíram as cinco; a nota do rascunho ficou só com o fato | `PainelDeLancamento`, `PainelDeSituacao`, `NotasDaPublicacao`, `FormularioDeLancamento`, `InstrutoresAdicionais` |
| **TC-015** | 🐛 | Cabeçalho sobreposto em 390 px | O nome da divisão sai abaixo de `sm`; o brasão fica; espaçamentos menores | `components/casca/cabecalho-do-app.tsx` |
| **TC-016** | 🐛 | O sábado (ver) no grupo de lançamento | Vai para o fim da navegação (RD-6 emendada) | `NavegacaoDaSemana`, `BarraDoDsa` |
| **TC-017** | 🐛 | `?semana=` do DSA só aceitava número; o Início usa data | A data descartada pelo contrato vira a semana ISO dela, sem aviso | `lib/dominio/dsa/semana-escolhida.ts` |
| **TC-018** | 🐛 (dado) | "… DE  DE CURSO" | §3 — causa na ORIGEM; migration de dado `20261210045210` + 11 linhas em `correcoes-de-origem.md` | `supabase/migrations/`, `scripts/etl/dados/` |
| **TC-020** | emenda da spec 028 | A moeda a cada login | Só no primeiro acesso do dia (por navegador, dia de São Paulo, cookie `ciaara-abertura`), passando sozinha ao Início; nos demais, o login vai ao Início | `destinoDepoisDoLogin`, login, raiz |
| **TC-021** | emenda da D-18 (spec 024) e da RD-5 | "Registrado" numa semana vazia | Selo neutro **Vazia** quando não há lançamento salvo; o estado segue *registrado* | `seloDaSituacao` |

## 3. TC-018 — a causa e o dado

- **A causa é a origem, não o ETL.** O CSV bruto da v2.0 (`Cad_Disciplinas.csv`) já trazia *"DE  DE CURSO"* (dois
  espaços, sem *FIM*) em **6** disciplinas, e `Avaliacoes_Planejadas.csv` em **5** linhas; nenhum passo do ETL toca o
  nome (busca por *FIM* nos `.py`, sem transformação). Os currículos criados na tela depois (`DIS-000003` da CAHO,
  `DIS-000052` do C-Ap-HN e os `AVP-…#C2`) **copiaram** o texto. A `82 - C-Espc-FR - MBFCFR-017` já tinha sido corrigida
  pela tela pela metade (*"DE  FIM DE CURSO"*, com o espaço duplo).
- **O dado:** `20261210045210_fim_de_curso_no_nome.sql`, idempotente, corrige `disciplinas.nome_disciplina` e
  `avaliacoes_planejadas.nome_disciplina`/`descricao_instrumentos`, com um evento `corrigido` em `migracao_log` por
  linha (antes e depois). Medido na cópia `remoto-20261208-182750.sql`: **16** textos corrigidos (8 disciplinas, 8 de
  avaliações planejadas); a 2ª execução corrige **0**. E `scripts/etl/dados/correcoes-de-origem.md` ganhou **11**
  linhas (as 6 da v2.0 e 5 de avaliações planejadas), para a carga local trazer o valor certo.
- ⚠️ **Efeito na `RN-DIST-03` (b)**: `semTetoAlgum` isenta do teto semanal a disciplina com *"fim de curso"* no nome — só
  no **alerta** do lançamento. Com o nome de volta, o alerta de 25 TA/semana deixa de aparecer nessas disciplinas.
  Semanas já lançadas acima de 25 TA nelas: **10** (CAHO XVIII 4, C-Ap-HN XVIII 4, C-Ap-FR XIII 1, C-Espc-FR MBFCFR-017
  1). Nada gravado muda; é a regra voltando a valer como escrita.
- ⚠️ **PORTÃO 9.4**: muda dado existente — vai ao remoto só depois do *"aprovado"*, pelo rito.

## 4. TC-012 — a causa era outra

O crítico apontou o `.order("cod_disciplina")` de `leitura.ts`. **Não era**: aquela ordem é só a de entrada; a lista já
passava por `emOrdemNaturalDoCodigo`. O defeito era `compararCodigoNatural`, que **não era ordem total** numa lista
mista (romanos e não romanos): o resultado dependia da ordem de entrada. Decisões (Bernardo, 10/12/2026, todas (a)):
**D-1** o não romano antes; **D-2** o seletor não segue `ordem_sugerida`; **D-3** o conserto no comparador único (11
consumidores); **D-4** merge em qualquer dia, com efeito zero no papel remedido. Provado por 3 casos que **reprovavam na
`main`** (3 de 9) e passam com o conserto (9 de 9).

## 4.1 Volta 1 do portão (reteste de 10/12/2026, `docs/critica/2026-12-10-0300-reteste-dsa/` e `…-0350-dsa/`)

| Achado | O que o reteste viu | O que mudou |
|---|---|---|
| **TC-004** (resto) | `/print/dsa` aberto por endereço com a leitura falhando imprimia PRÉVIA com 0 aulas | O papel não sai: com a trilha não lida ou a leitura da semana incompleta, `/print/dsa` mostra *"Não foi possível montar o papel desta semana agora: …"* (`data-slot="papel-nao-lido"`) |
| **TC-011** (piorou) | O conteúdo 92–117 px mais largo, e cortado pelo `overflow-x-hidden` | A causa era o grid do diálogo com coluna `auto`, que a opção mais longa de um `<select>` alargava. Coluna `minmax(0, 1fr)`, `select` com `w-full min-w-0`, e sem `overflow-x-hidden` |
| **TC-022** (novo) | «Não publicada» em turma concluída; «Não há DSA publicado» para quem não tem turma em andamento | `seloNaLista` recebe a turma e só dá selo à `ativa` não arquivada; o Início diz *"Nenhuma turma em andamento — não há DSA a publicar"* sem cartão de turma ativa |
| **TC-027** (novo) | `/turmas` 29 px além da tela em 1366, *Saldo (TA)* cortada | O selo vai abaixo do link DSA e o nome do curso quebra linha (até 20 rem): a tabela foi de 1.444 para 1.278 px na caixa de 1.278 |
| **TC-023** | 1,5–2,2 s com «ALT publicada» e «Em alteração · 1 não salvo» juntos | A resposta e o `refresh` entram na mesma transição |
| **TC-024** | A frase «use «Fazer alteração»» para quem não tem o botão | Só para quem opera a publicação e pode fazer alteração |
| **TC-035** | «Vazia» no selo e «semana salva: …» no regime | *"o regime de tempos desta semana já foi gravado e não muda"* |
| **TC-013** (resto) | Horários, código, sala e «não salvo» em 10 px | `text-xs` (12 px) em todo texto da grade da tela; o papel não muda |
| **TC-006** (parcial) | A ficha > 2 s em 8 de 27 | Não resolvido: `PEND-037-5`, ampliada com os números do reteste |

Fora deste PR, só registrados (plano de correções): TC-025, TC-026, TC-028/029, TC-030 a TC-034, TC-036 e TC-037
(`PEND-037-6` a `PEND-037-15`; o TC-031 **espera decisão**).

## 4.2 Últimos ajustes, depois do reteste 2 (`docs/critica/2026-12-10-0549-reteste2-dsa/`)

O coordenador liberou o portão com quatro ajustes; **não houve terceiro reteste do crítico: os quatro foram medidos por
mim**, sobre a cópia `remoto-20261210-024530.sql` (números em `antes-depois.md` §6).

| Achado | O que o reteste 2 viu | O que mudou |
|---|---|---|
| **TC-011** (parcial) | 8 px de excesso em 390 em AEC, TAD, TR e Apoio, com a disciplina escolhida antes preenchendo «Responsável / Palestrante» | O `fieldset` de `ResponsavelOuNomeLivre` com `min-w-0` (o padrão do `fieldset` é `min-width: min-content`) |
| **TC-023** (persistente) | 1,3–1,6 s com «Alteração publicada» e «Em alteração» juntos | O envio de «Publicar alteração» fecha o diálogo, publica a resposta e pede o `refresh` numa transição só; o mesmo no regime, no Lançar EI, no Remover EI e no Limpar semana |
| **TC-035** (parcial) | «Semana salva: 1 lançamento registrado.» com o selo «Vazia» e 0 cartões | O número da RPC conta MUDANÇAS (a exclusão inclusive): a frase do Salvar saiu sem contagem — *"Semana salva: o que estava na minuta passou a contar."* (e a do Salvar alteração, igual à nota da tela) |
| **TC-013** (parcial) | 21 «intervalo N min» em 11 px e o «almoço» em 10 px com `--texto-tenue`; axe color-contrast ×1 no DSA | Os dois em 12 px e `--texto-suave` |

E «Limpar semana» deixou de abrir a confirmação com a leitura da semana incompleta: fica indisponível, com o motivo,
como Salvar e Publicar. Os 12 color-contrast dos `<dt>` da ficha da turma (tema claro) ficam na `PEND-037-16`.

## 5. Medições

Ver `antes-depois.md`.

## 6. Decisões tomadas por padrão *(adotadas pela recomendação — Bernardo confere no fim)*

| # | Dúvida | Escolha | Alternativa |
|---|---|---|---|
| D-5 | Como o alcance vira "uma vez por consulta" (TC-001) | Funções que devolvem `uuid[]` + `(SELECT …)` nas policies (initplan), **sem mudar o que cada perfil vê** (provado: 63 tabelas × 11 sessões, contagem idêntica) | Reescrever as views; mais código e mais risco |
| D-6 | Com leitura incompleta, o que trava | Salvar, Publicar, as alterações, a prévia e o lançamento; navegar e ler continuam | Travar só o Publicar |
| D-7 | O selo da lista (TC-007) sem contar rascunho | *Não publicada* (só a trilha; contar rascunho seria uma chamada por turma) | *Registrado*, que exigiria saber que não há rascunho |
| D-8 | O aviso no sininho de "semana encerrada sem publicar" (sugestão do TC-007) | **Fora** deste PR: `PEND-037-1` | Entrar agora (mais uma leitura em `/avisos`) |
| D-9 | Onde fica a memória do "primeiro acesso do dia" | Cookie com a data de São Paulo, por navegador (como a D-NAV-2) | `localStorage` (não chega ao servidor) |
| D-10 | O tom do selo *Vazia* | `inativo` (cinza), o neutro que já existe | Token novo |

## 7. Fora do escopo e pendências novas

- **TC-019** — fora da ordem.
- **`PEND-037-1`** — o aviso no sininho para semana encerrada sem publicar (D-8).
- **`PEND-037-2`** — `label-content-name-mismatch` (×4, axe) no DSA, do TC-013: o nome acessível dos ícones difere do
  texto visível; não medido nesta rodada.
- **`PEND-037-3`** — a cópia do remoto restaurada no local **não** traz a correção do TC-018 (o retrato é anterior);
  ela entra no remoto pela migration, depois do *"aprovado"*.
- **`PEND-037-4`** — `ajustes-de-avaliacao.test.ts` (RLS) depende da ordem dos arquivos; não é deste bloco.
- **`PEND-037-5`** — o resumo do sininho custa ~1,8 s de banco a cada carga completa (`antes-depois.md` §4).
