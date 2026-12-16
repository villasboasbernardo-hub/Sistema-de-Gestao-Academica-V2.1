# Spec 040 — Bloco 24: fora do DSA, alerta de faixa, calendário, licença no DSA e cartões

**Ramo:** `fix/BLOCO-24-dsa-calendario-e-cartoes` · **Aberta em:** 15/12/2026 · **Fluxo:** `/desenvolver` (um pedido = uma
spec = um PR) · **Origem:** pedido de Bernardo Villas Boas e o teste crítico `docs/critica/2026-12-15-1217-dsa-calendario/`
(só local), TC-001 a TC-018.

## 1. A ordem

> *"Pode colocar os tempos de aula de fora do DSA contando no cronograma e na ficha dos instrutores, desde que com um aviso
> dizendo de onde são (EAD e etc...). O alerta de faixa semanal deve exibir apenas alertas para o ano vigente com relação ao
> que ainda será executado e não mais ao que já passou, esses alertas são uma ferramenta de controle/planejamento e não de
> execução. […] primeiro, o perfil de operador e ajudante não tem acesso ao calendário no módulo de atividades, e no
> lançamento dos DSA não é possível fazer o lançamento de licença pagamento o que é uma atividade de rotina pros cursos, mas
> já tem no módulo calendário, ai aproveita pra simplificar e melhorar o layout um pouco os cartões de lançamento do DSA."*
> — Bernardo Villas Boas, 15/12/2026

Nenhuma `RN-*` muda. **Sem migration**, sem pacote novo, nada escrito no remoto. O papel do DSA não muda.

## 2. Os itens — o que muda, onde

| Item | Achado | O que estava errado | O que muda | Onde |
|---|---|---|---|---|
| **1** | TC-007, TC-008 | O TA fora do DSA contava no cronograma sem dizer de onde vinha, e não contava na ficha nem na lista de instrutores | Conta nos três, sempre com o aviso: *"25 TA fora do DSA: Conteúdo Ministrado EAD (12/01/2026)."* — o texto da observação gravada, com tempos e data. Também na impressão do cronograma. Tabela e total da ficha fecham entre si e com o cronograma | `lib/cronograma/ler-ta-fora-do-dsa.ts`, `lib/dominio/ta-fora-do-dsa.ts`, `carga-do-instrutor.ts`, `ministrado.ts`; fichas e telas do cronograma |
| **2** | TC-010 | O alerta de faixa nomeava semanas que já passaram e outros anos | Só o ano vigente, da semana corrente em diante. Um filtro só, com a data de hoje por parâmetro, na ficha e em Avisos | `semanasAVencer` (`lib/dominio/carga-semanal.ts`) |
| **3** | TC-006, TC-005 | A aba Calendário só existia para quem grava no calendário; a parada de uma turma não aparecia nela | Operador e Ajudante veem a aba inteira e param ou desfazem o dia **das turmas que alcançam**; a parada por turma sai na lista, com a turma e os tempos | `app/(app)/atividades/` (`page.tsx`, `calendario.ts`, `PainelDoCalendario.tsx`, `PararDiaDoCalendario.tsx`) |
| **4** | TC-004 | A licença só se lançava pelo ícone da barra | Botão **Licença** no cartão, com o dia e o tempo da célula, dia inteiro ou parte. Grava pela mesma `pararDia` | `FormularioDeParada.tsx` (o mesmo na barra), `PainelDeLancamento.tsx` |
| | TC-001, TC-002 | A LP não contava na linha LP sem regime gravado na semana; a de parte do dia não contava | Regime nulo é o do curso; a parcial conta os tempos gravados; um tempo nunca conta duas vezes, nem com o feriado do dia | `app/(app)/cronograma/leitura.ts`, `fatosDeReserva` (`executado.ts`) |
| | TC-011 | A aula que estava só na minuta não pedia confirmação | A pergunta conta o salvo e a minuta (`vw_ocupacao_do_dsa`) | `lib/acoes/dia-parado.ts` |
| | TC-012 | Aceitava tempo que o regime não tem e parada sobre parada, calada | Só os tempos do regime da semana (na tela e na ação); a sobreposição pede confirmação e diz qual parada é | `recusaDeTempoForaDoRegime`, `paradasSobrepostas` (`dia-bloqueado.ts`) |
| | TC-013 | O diálogo guardava o texto anterior, abria na segunda e sobrepunha campos | Abre limpo, no dia de origem (na barra, hoje ou o primeiro da semana), com «Do tempo» e «Quantos tempos» em linha própria | `FormularioDeParada.tsx` |
| | TC-014 | O cartão aberto num dia parado não dizia nada | Aviso no topo: *"Dia parado: LP — … Não aceita aula; os outros tipos, sim."* A `RN-EVT-04` não muda | `avisoDeDiaParado` |
| **5** | TC-015 | As ações do cartão ficavam abaixo da dobra | Ações sempre à vista, no pé, em ícones no canto inferior esquerdo (RT-1); a recusa e os avisos no mesmo pé; início e tempos numa linha, técnica e local noutra | `PecasDoCartao.tsx`, `FormularioDeLancamento.tsx`, `AcoesDoBloco.tsx` |
| | TC-016 | O mesmo dado saía duas ou três vezes | O dia uma vez, no título; na edição da aula, a disciplina por extenso no lugar do título curto; em todo tipo, sem repetir dia e tempo | `PainelDeLancamento.tsx`, `AcoesDoBloco.tsx` |
| | TC-017 | Campos raros e textos de ajuda no meio do percurso | **Mais opções** recolhe outros instrutores, U.E. abordadas, fiscal e «Cumpre»; o nome livre tem o seu próprio recolhido. Abre sozinho com valor ou com a recusa do campo. Nenhum campo sumiu. O Instrumento só aparece na disciplina sem avaliação no currículo | os mesmos |

### 2.1 A 1ª volta do portão (15/12/2026) — o reteste deu PASSA, com correções antes do push

| Achado | O que estava errado | O que mudou | Onde |
|---|---|---|---|
| TC-019 | O pé do cartão cobria o fim do último campo e deixava uma faixa vazia embaixo, por onde passavam pedaços de campo: a margem negativa do pé encolhia o formulário em que ele gruda | O respiro de baixo é o do pé, e não o do diálogo: 0 px entre o pé e a borda, e nenhum campo coberto, nos nove tipos e na edição, em 1366 e 375 px | `PecasDoCartao.tsx` |
| TC-020 | `desfazerParada` não conferia a semana publicada, e `pararDia` conferia | A mesma trava nas duas (`recusaSeSemanaPublicada`, sobre `dsa_travado_na_data`), com a frase que manda usar «Fazer alteração» no DSA da turma; com alteração aberta, as duas gravam. Só a parada **de uma turma**: a linha de feriado e a parada de todas não mudam. O Calendário não oferece o botão na semana travada | `lib/acoes/dia-parado.ts`, `calendario.ts`, `ofereceDesfazerParada` (`lib/dominio/calendario.ts`) |
| TC-021 | *Desfazer* oferecido em turma arquivada, e seis botões com o mesmo nome | Sem botão na arquivada; o nome traz a data, os tempos e a turma. A turma de outro ano letivo sai pelo código | `rotuloDeDesfazerParada`, `PainelDoCalendario.tsx` |
| TC-022 | A OM escrita sem o nome do responsável era anulada na tela, e o lançamento gravava sem dizer | A tela manda a OM, e a validação que já existia a recusa, com a frase no campo. Apagar o nome gravado continua apagando a OM gravada com ele | `FormularioDeLancamento.tsx`, `AcoesDoBloco.tsx` |
| TC-024 | Em 375 px a página rolava para o lado: o «Ações» só do leitor de tela, `absolute`, escapava da caixa que rola | A caixa da tabela ancora o texto; só a tabela rola | `PainelDoCalendario.tsx` |

O TC-023 (confirmação ao desfazer pela faixa do DSA) fica como `PEND-040-7`.

## 3. Decisões tomadas por padrão *(adotadas pela recomendação — Bernardo confere no fim)*

- **D-1 (item 1):** o aviso é um texto com a data; a célula da semana não ganha marca própria.
- **D-2 (item 2):** em outro ano no seletor, **nenhum** alerta, pela letra do pedido (*"apenas alertas para o ano vigente"*).
  Alternativa: permitir também o ano seguinte, que é planejamento puro — hoje a turma de 2027 só alerta em 2027.
- **D-3 (item 3):** Operador e Ajudante veem tudo e gravam só a parada de turma que alcançam. Gravar em todas as turmas
  continua de quem tem `calendario.criar`/`editar` (§5, `PEND-040-5`). Os perfis que só leem seguem sem a aba.
- **D-4 (item 4):** a LP vem escolhida no formulário da parada, na barra, no cartão e no calendário.
- **D-5 (item 4):** com feriado e licença de dia inteiro no mesmo dia, o dia conta uma vez, e o feriado prevalece.
- **D-6 (item 4):** no dia parado, o tipo Aula continua oferecido: o aviso diz e a ação recusa, como a `RN-EVT-04` manda.
- **D-7 (item 4):** «Licença» é um botão à parte no cartão, ao lado dos oito tipos. Não é tipo de lançamento: grava na
  hora, fora da minuta, e o formulário diz isso.
- **D-8 (item 5):** disciplina por extenso e quem ministra continuam no título do cartão de edição (Bloco 15, FR-006.3), e a
  ordem dos campos (08/10/2026) não muda: só o que é raro foi para o fim, recolhido.
- **D-9 (item 5):** o alerta da aula sem UE (palavras do comando de 08/10/2026) ficou em uma linha: *"Sem UE: não entra no
  controle por UE. Tópico obrigatório."* O aviso e a exigência do tópico são os mesmos.
- **D-10 (pedido de Bernardo Villas Boas na conferência do preview, 15/12/2026):** nenhum texto de tela diz «parada», que tem
  outro significado na instituição; a tela diz **«licença»**. Só o texto mudou: regra, siglas, banco e nomes internos
  (`dias_parados`, `pararDia`) são os mesmos, e o *Parar dia* e o «Dia parado» continuam. `licenca-e-nao-parada.test.ts` guarda.
  Fica de fora o rótulo do tipo **NT** («Parada de turma (outro motivo)»), que é dado do banco (`PEND-040-8`).
- **D-11 (mesmo pedido, 15/12/2026):** «Sessão de aplicação» sai do cartão: os tipos de prova são Avaliação e Vista de prova.
  A prova de vários dias é lançada como Avaliação em cada dia; com a prova já aplicada, o campo **Dia de aplicação** vem em
  «Mais um dia de…» e pode ir para «Prova nova». A `RN-AV-12` não muda: uma prova, N dias, em `sessoes_de_aplicacao`, e o «X de Y»
  conta 1. Fora do cartão a marca «· sessão 2» continua (grade, papel e ficha): trocá-la no papel marcaria como alteradas as
  semanas já publicadas (`PEND-040-9`).

## 4. Critérios de sucesso

- **SC-1:** o ministrado do instrutor na ficha é o da view anual mais o fora do DSA, igual ao do cronograma —
  `tests/invariantes/executado-do-instrutor.test.ts`.
- **SC-2:** nenhum alerta de faixa nomeia semana com domingo anterior a hoje, nem sai em ano diferente do vigente.
- **SC-3:** com sessão real de Operador e de Ajudante, o banco aceita e desfaz a parada da turma alcançada, e recusa com
  `42501` a de todas as turmas e a linha do calendário — `tests/invariantes/rls/calendario.test.ts`.
- **SC-4:** da célula à LP de dia inteiro gravada em **quatro interações**; com regime de 8 tempos, ela conta 8 TA na linha LP
  do cronograma, e a de 5 a 8 conta 4 — `tests/e2e/dsa-licenca-no-cartao.spec.ts`.
- **SC-5:** «Lançar» à vista ao abrir qualquer dos oito tipos, em 1366 e em 390 px; a Aula com disciplina escolhida cabe no
  cartão em 1366 × 768 sem rolar.

- **SC-6:** o *Desfazer* da parada de turma segue a trava do *Parar dia*: recusado no servidor com a semana publicada, aceito com
  alteração aberta — `tests/e2e/dsa-parada-e-cartao-reteste.spec.ts`, que também mede o pé, a OM e a largura do Calendário.

## 5. Fora do bloco

Registrado no plano, Bloco 24 (`PEND-040-1` a `PEND-040-10`).
