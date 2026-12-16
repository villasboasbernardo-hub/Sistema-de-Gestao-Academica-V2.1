# Spec 042 — Bloco 26: o período da disciplina e o cronograma andam juntos

**Ramo:** `fix/BLOCO-26-periodos-e-cronograma` · **Aberta em:** 15/12/2026 · **Fluxo:** `/desenvolver` (um pedido = uma
spec = um PR) · **Origem:** pedido de Bernardo Villas Boas, 15/12/2026.

## 1. A ordem

> *"O cronograma e os períodos das disciplinas na página das turmas não estão interligados. Por exemplo: se eu tenho o
> cronograma de 2027 previsto para todas as disciplinas, a data de início e término das disciplinas na página da turma tem
> que bater com a data do primeiro dia da semana em que a disciplina começa e o último dia da semana em que a disciplina
> termina, de acordo com as datas de início e término do curso, e vice-versa: se na página da turma está lançado o início e
> término da disciplina, o cronograma deve realçar as semanas em que haverá aula e depois o operador digita quantos tempos
> estão previstos naquela semana; inicialmente a semana fica com 0 mas o quadrado já fica realçado."*

Nenhuma `RN-*` muda: nada distribui carga (`RN-DIST-01`), a semana nasce com 0 e quem digita os tempos é a pessoa.
**Sem migration**, sem pacote novo, nada escrito no remoto.

## 2. O que muda

- **FR-001 (cronograma → turma).** Quando a **primeira** ou a **última** semana realçada de uma disciplina muda, o período
  dela na página da turma acompanha essa ponta: o primeiro dia da primeira semana, o último dia da última, limitados às datas
  da turma. Mexer numa semana do meio não toca em data nenhuma. Ficha sem período recebe as duas datas.
- **FR-002 (turma → cronograma).** Gravado o período com as duas datas, as semanas dele que faltam ficam realçadas com 0. O
  tempo de célula que fica nunca muda.
- **FR-003.** A semana fora do período novo sai (exclusão lógica). Com 0, sem pergunta; com tempos, só depois de confirmar, e
  a pergunta vem **antes** de gravar qualquer coisa: desistir não deixa nada pela metade.
- **FR-004.** Realçada com 0 é estado válido, diferente de «sem aula» (célula vazia). Apagar o número deixa a semana sem aula.
- **FR-005.** Criar o cronograma a partir do currículo já realça as semanas dos períodos da ficha, e diz quais. Copiar de
  outra turma faz o inverso: o diálogo avisa antes, e o resultado lista cada período trocado, com o de antes e o de depois.
- **FR-006.** As diferenças que já existem aparecem no editor do Previsto. A pessoa leva o período de **uma** disciplina ou de
  todas (com confirmação). A disciplina com período na ficha e nenhuma semana realçada aparece à parte, com *Realçar as
  semanas*.
- **FR-007.** Limpar as duas datas na ficha volta a «não informado», como a tela já prometia; só o término, ou datas
  invertidas, são recusados com a frase que diz o que corrigir.

Regra em `lib/dominio/cronograma/periodos.ts`; leitura e escrita em `lib/cronograma/periodos-da-turma.ts`, chamadas pelas
Server Actions de `lib/acoes/cronograma.ts` e `lib/acoes/disciplina.ts`.

## 3. Decisões adotadas por padrão *(Bernardo confere no fim)*

- **D-1:** as semanas fora do período: com 0, saem direto; com tempos, a tela pergunta.
- **D-2:** primeiro e último dia da semana são a **segunda** e a **sexta**, como no cabeçalho da grade; feriado não é
  descontado.
- **D-3:** a data digitada no meio da semana fica enquanto a semana for a mesma.
- **D-4:** a semana especial «---» (sem aula) não é realçada.
- **D-5:** na disciplina dividida, a semana nova nasce com 0 em todos os subitens; basta um realçado para a semana contar.
- **D-6:** sem as duas datas, o cronograma não é tocado; e disciplina sem semana realçada não perde o período da ficha.
- **D-7:** mudar as datas **da turma** não refaz os períodos sozinho; a diferença aparece no aviso do FR-006.
- **D-8:** quem edita o período e não edita o cronograma grava o período, e a tela avisa que as semanas não mudaram.
- **D-9:** a edição no cronograma só muda a ponta do período que ela mudou; a data digitada por outra pessoa não é apagada
  por uma edição no meio (TC-001). A ponta que já não batia só muda quando a semana nova cai fora do período da ficha: a
  primeira célula de uma disciplina sem semanas não encolhe o período (TC-014).
- **D-10:** a semana vazia entre duas realçadas é «sem aula» e não é preenchida ao gravar o período (TC-002). O período que
  termina ou começa numa semana «---» não conta como diferença (TC-003).

## 4. Dúvidas para Bernardo

**Respondidas em 15/12/2026, por Bernardo Villas Boas:** valem as escolhas atuais — só o Admin digita os tempos (Q-1), segunda e
sexta (Q-2), e as 130 disciplinas de 2027 pelo botão, turma a turma (Q-3).

- **Q-1 — permissão.** O pedido diz que *o operador* digita os tempos, e na matriz medida no banco **local** (cópia do
  remoto, 15/12/2026) só o **Admin** tem `cronograma:editar`; Operador, Encarregado e Ajudante têm `disciplinas:editar`. Dar
  o cronograma a eles é mudança de permissão (portão 9.4), e não foi feita.
- **Q-2 — feriado.** Se a segunda da primeira semana for feriado, o início é a segunda (D-2) ou o primeiro dia útil?
- **Q-3 — 2027.** Na mesma cópia, as 130 disciplinas de 2027 com cronograma estavam sem período na ficha. O botão resolve
  turma a turma; uma carga de uma vez é escrita no remoto e depende dele.

## 5. O que mais o período alcança

- **DSA:** a situação *Atrasada* e o previsto semanal leem o período; com ele preenchido, passam a valer para disciplinas
  que estavam sem data. O DSA não lê as células do cronograma.
- **Ficha do instrutor e avisos:** `vw_instrutor_carga_prevista` usa o período para dizer **em que semanas** a carga cai, e o
  alerta de faixa de CH docente acompanha. A **média semanal** não muda: ela divide por `disciplinas.semanas`, do currículo, e
  pode não bater com o número de semanas do período (`PEND-042-5`).
- **Visões por instrutor e por disciplina:** a célula com 0 não soma e não aparece nelas.

## 5.1 Volta 1 do portão (15/12/2026, sobre `ad359a6`)

Reprovou com dois bloqueios. Corrigidos: **TC-001** (a edição no meio apagava a data da ficha), **TC-002** (lacuna
preenchida), **TC-003** (semana «---»), **TC-004** (cópia sem aviso), **TC-005** (aviso tudo-ou-nada), **TC-007** (limpar o
período era recusado; anterior ao ramo), **TC-008** (texto da §5), **TC-009** (datas invertidas; anterior), **TC-011** (pedia
confirmação para período que o banco recusa) e **TC-012** (criar do currículo não dizia o que realçou). Ficam como pendência,
anteriores ao ramo: **TC-006** e **TC-010**. A **TC-013** é a Q-1.

## 5.2 Volta 2 do portão (15/12/2026, sobre `5071836`)

Reprovou com um bloqueio. Corrigidos: **TC-014** (a primeira célula encolhia o período da ficha), **TC-015** (a lista
«Confira» da criação sumia em cerca de um segundo; o mecanismo é anterior ao ramo, e a TC-004 e a TC-012 dependiam dele) e
**TC-016** («Levar todos» levava também o que passou a divergir depois de a tela abrir). Ficam como pendência: **TC-017** e
**TC-018**.

## 5.3 Conferência final do portão (15/12/2026, sobre `0e52174`)

Passou, sem achado que bloqueie nem importante. Ficou um menor, a **TC-019** (`PEND-042-10`). A base local tinha sido zerada:
a conferência usou amostra própria, e não as turmas reais.

## 6. Critérios de sucesso

- **SC-1:** gravar 06/04 a 24/04 na ficha deixa 06/04, 13/04 e 20/04 com 0 no banco.
- **SC-2:** encurtar o período sobre uma semana com tempos não grava nada até a confirmação.
- **SC-3:** realçar uma semana nova no fim leva o término da ficha à sexta-feira dela.
- **SC-4:** quem não edita o cronograma grava o período e não muda célula nenhuma.
- **SC-5:** com a data da ficha diferente do cronograma, apagar uma semana do meio não muda a data.
