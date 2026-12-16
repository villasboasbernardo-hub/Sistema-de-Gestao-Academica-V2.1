# Spec 039 — Bloco 23: o executado vem só do DSA

**Ramo:** `fix/BLOCO-23-executado-so-do-dsa` · **Aberta em:** 15/12/2026 · **Fluxo:** `/desenvolver` (um pedido = uma
spec = um PR) · **Origem:** pedido de Bernardo Villas Boas e o teste crítico `docs/critica/2026-12-15-0728-cronograma/`
(só local), TC-001 a TC-018.

## 1. A ordem

O **executado**, no cronograma e na ficha do instrutor, vem **só do que foi lançado nos DSAs**; o **previsto** continua
vindo do planejado. Caso visto: no LHFC, instrutores que deram 1 ou 2 semanas pelo DSA pareciam ter dado as 4 ou 5.

Nenhuma `RN-*` muda. **Sem migration**, sem pacote novo, nada escrito no remoto.

## 2. Os itens — o que muda, onde

| Achado | O que estava errado | O que muda | Onde |
|---|---|---|---|
| **TC-001, TC-002** | No Executado por instrutor só havia linha para o **designado**; quem deu aula sem designação e a turma sem previsto sumiam | As linhas saem de quem ministrou (DSA), designado ou não, com ou sem previsto. Uma linha por disciplina e instrutor: as partes («em sala», «Prática») não repetem a aula | `lib/dominio/cronograma/por-instrutor.ts`, `montagem-do-ano.ts` |
| **TC-003** | Por disciplina, a aula com N instrutores contava N vezes | A conta da turma sai de `vw_chd_por_fato` (a aula **uma** vez), a mesma fonte da visão por turma e da ficha | `montagem-do-ano.ts`, `VisaoPorDisciplina.tsx` |
| **TC-004** | Prova, sessão de aplicação e vista não entravam no executado do instrutor | Entram, com a atribuição de `vw_instrutor_carga_anual`: prova e sessão ao responsável; vista a quem a conduz e, sem ele, ao responsável (`RN-INST-04`, `RN-AV-12`); fiscal à parte. **Nunca** somadas à turma, que já as tem | `lib/cronograma/ler-fatos-por-instrutor.ts`, `lib/dominio/cronograma/fatos-de-avaliacao.ts` |
| **TC-005** | O link da ficha abria o planejado, sem dizer que era plano | O link abre em **Comparação** quando o ano não é futuro; o modo Previsto traz *"Previsto é o planejado, não o que foi dado…"*, na tela e no papel (D-1) | `endereco-de-turma.ts`, `AvisosDoExecutado.tsx` |
| **TC-006** | A semana prevista e não dada ficava em branco na Comparação | A célula diz `p/0`; a semana futura, `p/—`; os totais, `previsto/executado` | `compararPorInstrutor` |
| **TC-007** | Instrutor sem tempo abria tabela vazia e sumia do seletor | A tela nomeia o instrutor e o modo; o seletor e os modos ficam | `VisaoPorInstrutor.tsx` |
| **TC-008** | A coluna Instrutor do Executado listava os designados com a CH prevista | No Executado, quem ministrou com os TA do DSA; na Comparação, `previsto/executado`; no Previsto, os designados (a D-E11 fica intacta) | `textoDosInstrutores` |
| **TC-009** | O lançado sem linha na grade saía só como número, e só na visão por turma | O aviso **nomeia** a disciplina e o que caiu fora do período da turma; entra nas visões do ano e na impressão | `avisosDoExecutado` |
| **TC-010** | Na ficha, a única tabela por disciplina era de plano | Previsto e **Ministrado no DSA** lado a lado, com a disciplina dada sem designação e as semanas efetivamente dadas; a soma fecha com «Ministrada no ano», e se não fechar a diferença sai numa linha própria | `carga-do-instrutor.ts`, `CargaDoInstrutor.tsx` |
| **TC-013** | O link da ficha perdia o ano | Leva `?ano=` | `endereco-de-turma.ts` |
| **TC-014** | «Disciplinas sem instrutor» incluía disciplina que teve instrutor no DSA | No Executado, só entra a que não teve designado nem lançamento | `visaoPorInstrutor` |

## 2.1 Volta 1 do portão (reteste de 15/12/2026, `docs/critica/2026-12-15-0848-cronograma-reteste/`, sobre `8fc790e`)

Os números do executado conferiram; 12 achados resolvidos. Os novos:

| Achado | O que estava errado (medido pelo crítico) | O que muda |
|---|---|---|
| **TC-020, TC-022** | A coluna de nomes, numa linha só, media 717 px na Comparação de um instrutor: em A3 o Executado perdia dezembro e o TOTAL; em 390 px ela cobria as semanas | Largura fixa com quebra de linha, a mesma nos três modos, na tela e no papel (`TabelaDoAno.tsx`) |
| **TC-021** | Sem tempos no Previsto, a tela dizia que o instrutor não aparece em turma nenhuma; 12 deles deram aula | A frase é de cada modo; no Previsto, diz quantos TA ele tem lançados no DSA e aponta o Executado (`sem-tempos.ts`) |
| **TC-023** | Na ficha, em 390 px, «Ministrado no DSA» ficava fora da tela | Previsto e Ministrado logo depois da disciplina; a legenda sai da caixa que rola |
| **TC-024** | Por disciplina, o ano vazio falava só do previsto | A frase acompanha o modo, a mesma da visão por instrutor |
| **TC-019** | A impressão em **A4** corta a tabela entre julho e setembro, sem avisar | **Fora**, anterior ao ramo (spec 035): `PEND-039-10` |

## 3. Decisões tomadas por padrão *(adotadas pela recomendação — Bernardo confere no fim)*

- **D-1 (TC-005):** o padrão geral da tela continua **Previsto**; só o link da ficha abre em Comparação.
- **D-2 (TC-001/002):** nas visões **do ano**, a disciplina lançada que não tem linha no previsto ganha linha no Executado
  e na Comparação (nada é gravado); na visão **por turma**, a grade não ganha linha, e o aviso a nomeia.
- **D-3 (TC-009):** a aula lançada fora do ano das turmas ganha a coluna da semana dela nas visões do ano; na visão por
  turma, é nomeada no aviso. Cada semana dessas alarga a tabela; acima de 53 semanas, o A3 perde o TOTAL (`PEND-039-12`).
- **D-4 (TC-008):** a coluna Instrutor, na Comparação, mostra `nome (previsto/executado)`, com designados e ministrantes.
- **D-5:** as partes «em sala»/«Prática» mostram «—» na coluna Instrutor do Executado: o lançamento não diz a parte.
- **D-6 (TC-010):** a aula migrada sem unidade de ensino aparece como *Aula sem disciplina* — some na soma seria pior.
- **D-7:** o designado que não deu aula **continua** no Executado, com 0 (ordem: manter como está).

## 4. Critérios de sucesso

- **SC-1:** no caso LHFC (cinco semanas, seis designados «simultâneo» com 200 TA), o executado é 64/40/24/72/168/104 nas
  semanas do DSA, e o da turma é 168. No da C-Ap-HN (um só designado), 180/180/90 e turma 180.
- **SC-2:** o total do executado de cada instrutor é o `ta_ministrado_ano` de `vw_instrutor_carga_anual`, descontado o TA
  fora do DSA — `tests/invariantes/executado-do-instrutor.test.ts`. ⚠️ **Emendado pela spec 040 (15/12/2026):** é o da view
  **mais** o TA fora do DSA, que passa a contar na ficha e no cronograma, com o aviso da origem.
- **SC-3:** na ficha, a soma da coluna Ministrado é «Ministrada no ano».

## 5. Fora do bloco

Registrado no plano, Bloco 23 (`PEND-039-1` a `PEND-039-12`).
