# Feature Specification: LIQ por trimestre e OS de Instrutoria

**Feature Branch**: `048-liq-e-os-de-instrutoria` (o código vai no PR da noite, junto da lista do dia 17/12)

**Created**: 2026-12-17

**Status**: Draft — aguardando o `/speckit-clarify` com o Bernardo

**Input**: Pedido de Bernardo Villas Boas, 17/12/2026, por voz: épicos 1 e 2 da fila de 16/12 (LIQ por trimestre e OS de
Instrutoria), juntos. *"a lista de instrutores qualificados deve exibir dois campos principais do documento, conforme os
modelos estabelecidos"*; os dois campos são *"os instrutores que estão qualificados para ministrar a disciplina e os
instrutores que foram selecionados"*, cada um com a sua tabela, no modelo da v2.0, que segue a publicação da Marinha. A OS
mostra o **executado** (quem de fato deu aula), no padrão da v2.0, por trimestre (tempos por instrutor, curso e disciplina)
e por curso (ao encerrar, quem deu aula naquele curso).

> A norma citada por voz como "Hidro 3002" é a **NORMHIDRO nº 30-23** (DHN), com os Anexos A a D — está em
> `SIS11/modelos/LIQ/PUB/NORMHIDRO 30-23/`. As LIQs reais de 2023 a 2026 estão em `SIS11/modelos/LIQ/<ano>/`.

## Achados (lidos antes de escrever)

- **O modelo real (Anexo do Of nº 66/2026, LIQ do 3º trimestre de 2026, 40 páginas)** tem: cabeçalho "MARINHA DO BRASIL /
  CENTRO DE INSTRUÇÃO E ADESTRAMENTO ALMIRANTE RADLER DE AQUINO / LISTA DE INSTRUTORES QUALIFICADOS (LIQ)"; seção
  **"1 - Instrutores Habilitados"** com 8 colunas (P/G · NOME · OM/Dep./Divisão · Data de assunção no setor (tempo) ·
  Formação Principal e Secundária · Disciplinas habilitadas · **Carga Horária `<n>`º Trimestre** · Obs); seção
  **"2 - Instrutores Selecionados"** com 5 colunas (CURSO · DISCIPLINA · PERÍODO · INSTRUTOR(ES) · Observações = OM);
  rodapé "A presente lista vigorará no período de 01/07/2026 a 30/09/2026.", local e data ("Niterói, RJ, na data da
  assinatura") e o bloco do Comandante. Cabeçalho de página repetido: "Continuação do anexo do Of nº NN/AAAA, do CIAARA.";
  paginação "- x de y -".
- **Na seção 2 o PERÍODO é recortado ao trimestre** (ex.: disciplina que começou em junho aparece "01JUL a 17JUL") e o
  CURSO aparece uma vez por grupo de linhas (célula mesclada). Datas no formato naval `DDMMM` (01JUL).
- **A coluna Carga Horária do modelo real é do trimestre**, não do ano (a v2.0 usava "ministrada no ano"). → dúvida Q1.
- **A coluna Obs do modelo real vem preenchida** (férias, LTS, destaque, doutorado), que é o "impedimento" da NORMHIDRO
  30-23 item 3.5. A decisão LIQ-2 de 20/08/2026 (Bernardo) manda sair **sempre vazia** e não criar `Instrutor_Impedimento`.
  Mantida (regra 11 do `CLAUDE.md`: LIQ-2 fechado, Obs sempre vazia, verificado por teste).
- **v2.1 já tem os dados**: `turma_disciplina` (período por turma), `turma_disciplina_instrutor` (quem foi selecionado,
  com `ch_prevista_tempos` e `papel` ainda sem domínio — LIQ-3), `instrutor_disciplina` (habilitação, agrupada por curso e
  nome desde a spec 043), `registros_aula` (executado, `tempos_consumidos`, `categoria_normativa`), `instrutores` (`nip`,
  `data_assuncao_setor`, `formacao_principal_secundaria`, `capacitacao_didatica`). **Nenhuma tabela nova é necessária.**
- **Bug da v2.0 que não pode voltar (spec 034)**: a seção 2 e a validação leem **quem foi selecionado na turma**
  (`turma_disciplina_instrutor`), nunca só quem é habilitado (`instrutor_disciplina`).
- **OS da v2.0 (spec 028)**: só tela de conferência; colunas `Posto/Grad. | NIP | Nome | Téc. de Ens. | Início | Término |
  Curso | Disciplina`, instrutor mesclado (rowspan), ordenado por antiguidade, só quem tem aula **realizada** no recorte,
  filtro por data do registro (nunca pela janela da turma). Nenhum modelo oficial de OS foi achado no acervo.
- **Rotas de impressão existentes**: `app/print/{cronograma,dsa,instrutor}` — LIQ e OS seguem o mesmo padrão (`/print/*`,
  sem shell, `@media print`), como pede o RF-PDF-05/06 e o CA-06.
- **Permissões propostas** (relatório do agente de fluxo, 17/12, `docs/critica/2026-12-17-0158-fluxo-noite/`): LIQ — ver:
  todos os perfis de leitura (Enc. de Curso só os seus); gerar e imprimir: Encarregado, Ajudante e Operador. OS — ver: todos
  os de leitura; emitir: Encarregado e Ajudante, que desde 17/12/2026 podem o mesmo (decisão de Bernardo na lista do dia). → Q6.

## User Scenarios & Testing *(mandatory)*

### User Story 1 — Gerar a LIQ de um trimestre no modelo da NORMHIDRO 30-23 (Priority: P1)

Como Encarregado (ou Ajudante/Operador) da CIAARA-11, escolho **ano e trimestre** e recebo a LIQ pronta para imprimir, com
as duas seções do modelo, para anexar ao ofício à DHN sem garimpar planilha.

**Why this priority**: é o documento trimestral obrigatório (NORMHIDRO 30-23, item 3.2 e Anexo A) e o épico 1 da fila.

**Independent Test**: gerar a LIQ do 3º trimestre de 2026 e conferir lado a lado com o Anexo do Of nº 66/2026.

**Acceptance Scenarios**:

1. **Given** a tela de Instrutores, **When** clico em "LIQ", **Then** escolho Ano e Trimestre (1º a 4º) e nada mais.
2. **Given** ano e trimestre escolhidos sem pendência, **When** gero, **Then** abre `/print/liq?ano=AAAA&trimestre=N` com o
   cabeçalho da Marinha/CIAARA, a seção 1 e a seção 2, o rodapé "A presente lista vigorará no período de DD/MM/AAAA a
   DD/MM/AAAA." e o bloco de assinatura do Comandante.
3. **Seção 1 — Instrutores Habilitados**: todo instrutor ativo com pelo menos uma habilitação ativa, ordenado por
   antiguidade (RN-ANT-01), com P/G, nome, OM/Dep./Divisão, data de assunção no setor com o tempo calculado, formação,
   disciplinas habilitadas (agrupadas por curso e nome, como na spec 043), carga horária (Q1) e Obs sempre vazia (LIQ-2).
4. **Seção 2 — Instrutores Selecionados**: por curso (com sufixo de turma quando o curso tiver mais de uma no ano), cada
   disciplina cujo período na turma cruza o trimestre, com o período **recortado ao trimestre** em formato naval, os
   instrutores **selecionados na turma** (`turma_disciplina_instrutor`) e a OM de cada um em Observações.
5. **Given** um curso com T1 e T2 no mesmo ano, **When** só a T2 cruza o trimestre, **Then** sai o período da T2, sem
   linha duplicada.
6. **Given** a página impressa, **Then** cada página repete o cabeçalho das tabelas e traz "- x de y -".

---

### User Story 2 — Ver o que falta antes de gerar a LIQ (Priority: P1)

Como quem prepara a LIQ, quero ver **de uma vez** todas as disciplinas do trimestre sem período ou sem instrutor
selecionado, com o caminho para corrigir, em vez de receber um documento incompleto.

**Independent Test**: escolher um trimestre com turma sem período e outra sem instrutor; as duas listas aparecem juntas.

**Acceptance Scenarios**:

1. **Given** turma ativa que cruza o trimestre com disciplina sem período, **Then** a pendência cita curso, turma e
   disciplina, com link para a tela de períodos da turma.
2. **Given** disciplina que cruza o trimestre sem ninguém em `turma_disciplina_instrutor`, **Then** a pendência cita curso,
   turma e disciplina, com link para a seleção de instrutor — mesmo que haja habilitados (spec 034).
3. **Given** as duas pendências, **Then** aparecem todas numa só tela.
4. O que acontece depois (bloquear ou gerar minuta marcada) é a Q3.

---

### User Story 3 — OS de Instrutoria do trimestre: quem deu aula e quantos tempos (Priority: P1)

Como Encarregado, escolho **ano e trimestre** e vejo, por instrutor, cada curso e disciplina em que ele **deu aula** no
trimestre, com início, término e tempos, para emitir a OS (NORMHIDRO 30-23, item 3.9: contagem do tempo de instrução).

**Independent Test**: OS do 2º trimestre de 2026 conferida contra os lançamentos do DSA do período.

**Acceptance Scenarios**:

1. **Given** a tela de Instrutores, **When** clico em "OS de Instrutoria" e escolho "Por trimestre", ano e trimestre,
   **Then** abre `/print/os-instrutoria?ano=AAAA&trimestre=N`.
2. Entra só aula **registrada** (`registros_aula`) com **data dentro do trimestre** — nunca pela janela da turma (spec 028) —
   de turma não cancelada (o que conta é a Q5).
3. Colunas: `Posto/Grad. | NIP | Nome | Téc. de Ens. | Início | Término | Curso | Disciplina | Tempos`, o instrutor
   mesclado nas linhas dele, ordenado por antiguidade, com o total de tempos do instrutor (Q4).
4. Instrutor sem aula no recorte não aparece. "Téc. de Ens." é SIM quando a capacitação didática está preenchida.

---

### User Story 4 — OS de Instrutoria de um curso (ao encerrar) (Priority: P2)

Como Encarregado, ao encerrar um curso, escolho **o curso e a turma** e vejo todos os instrutores que deram aula nele, do
início ao fim, com tempos por disciplina.

**Acceptance Scenarios**:

1. **Given** "Por curso", **When** escolho curso e turma, **Then** abre `/print/os-instrutoria?turma=<codigo>` com todas
   as aulas registradas daquela turma, sem recorte de data, no mesmo layout da US3.
2. Turma ainda em andamento também gera, com o aviso "turma em andamento: parcial até DD/MM/AAAA" (Q7).

---

### Edge Cases

- Turma cancelada: fora da seção 2, das pendências e da OS. Turma arquivada (a concluída): conta na seção 2 e na OS, e fica fora só das pendências, porque já não se corrige (17/12/2026, achados FX-102 e FX-103 da rodada de fluxo).
- Disciplina com vários instrutores selecionados: todos na mesma linha da seção 2, um por linha dentro da célula.
- Mesmo instrutor em várias disciplinas: várias linhas na seção 2 (a seção é por disciplina).
- Instrutor inativo que deu aula no trimestre: aparece na OS (é executado), não na seção 1 da LIQ.
- Aula registrada sem instrutor (`instrutor_id` nulo): não entra na OS e aparece como aviso ("N tempos sem instrutor").
- Trimestre sem nenhuma turma: LIQ sai só com a seção 1 e a seção 2 com "Sem curso no trimestre"; OS sai com "Nenhuma aula
  registrada no período".
- Gerar duas vezes o mesmo trimestre: gera de novo, a partir dos dados do momento (sem guardar versão — Q8).

## Requirements *(mandatory)*

### Functional Requirements

**LIQ**

- **FR-001**: A tela de Instrutores MUST ter a ação "LIQ", que pede só Ano e Trimestre (1º jan–mar, 2º abr–jun, 3º jul–set,
  4º out–dez) e leva à prévia em tela com as pendências (US2) e o botão de imprimir.
- **FR-002**: A rota `/print/liq` MUST reproduzir o layout do modelo real (Anexo do Of nº 66/2026): cabeçalho, título,
  seções 1 e 2 com as colunas na ordem do modelo, cabeçalho de tabela repetido por página, paginação, rodapé de vigência,
  local/data e assinatura do Comandante (nome e posto lidos de `config_parametros`, nunca no código).
- **FR-003**: Seção 1 MUST listar todo instrutor ativo com pelo menos uma habilitação ativa (`instrutor_disciplina`),
  ordenado por antiguidade (RN-ANT-01, desempate pela antiguidade declarada). Disciplinas habilitadas agrupadas por curso
  e nome (spec 043). Tempo no setor **derivado** da data de assunção, nunca digitado.
- **FR-004**: Seção 1, coluna Carga Horária: conforme Q1. Sempre **derivada**, nunca digitada (CA-7 do Épico 11).
- **FR-005**: Seção 1, coluna Obs: **sempre vazia**, verificado por teste (LIQ-2, decisão de 20/08/2026, regra 11 do
  `CLAUDE.md`; nenhuma tabela de impedimento). Impedimento é escrito à mão no documento depois de impresso.
- **FR-006**: Seção 2 MUST listar, por curso/turma ativa cujo período cruza o trimestre, cada disciplina de
  `turma_disciplina` cujo período cruza o trimestre, com o período **recortado ao trimestre** em formato naval (`01JUL a
  17JUL`), os instrutores de `turma_disciplina_instrutor` (posto/graduação + nome; civil com "Prof.") e a OM de cada um.
  Sufixo de turma (T1/T2) só quando o curso tiver mais de uma turma no ano.
- **FR-007**: As pendências (disciplina sem período; disciplina sem instrutor selecionado) MUST ser calculadas **todas**
  antes de imprimir e mostradas juntas, cada uma com link para onde se corrige. O efeito delas é a Q3.
- **FR-008**: A seleção de instrutor da seção 2 e da validação MUST vir de `turma_disciplina_instrutor`, nunca só de
  `instrutor_disciplina` (spec 034).

**OS de Instrutoria**

- **FR-009**: A tela de Instrutores MUST ter a ação "OS de Instrutoria" com dois recortes: **Por trimestre** (ano +
  trimestre) e **Por curso** (curso + turma). Semestre da v2.0 sai (Bernardo pediu trimestre e curso).
- **FR-010**: A OS MUST ler só `registros_aula` (executado), com a categoria definida na Q5, de turma não cancelada; no
  recorte por trimestre, pela **data do registro**; no recorte por curso, todas as aulas da turma.
- **FR-011**: A OS MUST agrupar por instrutor (mesclado), uma linha por curso+disciplina com Início (1ª aula), Término
  (última aula) e Tempos (soma de `tempos_consumidos`), ordenada por antiguidade; colunas `Posto/Grad. | NIP | Nome | Téc.
  de Ens. | Início | Término | Curso | Disciplina | Tempos`. Totais conforme Q4.
- **FR-012**: A rota `/print/os-instrutoria` MUST imprimir no mesmo padrão das outras (`/print/*`), com cabeçalho Marinha/
  CIAARA, título "ORDEM DE SERVIÇO DE INSTRUTORIA", o recorte, e espaço para número e assinatura (Q6).

**Comum**

- **FR-013**: Leitura pura: **nenhuma migration, nenhuma tabela nova**, nada gravado em Storage (Q8). A regra de recorte de
  trimestre, formato naval de data, agrupamento e ordenação MUST ficar em `lib/dominio/` (TypeScript puro).
- **FR-014**: Permissões conforme Q6, pela matriz `perfil_permissao` existente (`liq`, `os_instrutoria`); Encarregado de
  Curso vê só os seus cursos (RLS já existente).
- **FR-015**: Siglas e termos (LIQ, OS de Instrutoria, CIAARA, DHN, P/G, OM, HA, TFM, siglas de curso) MUST sair sem
  tradução nem alteração. As regras novas recebem `RN-LIQ-0X` / `RN-OS-0X` e entram em
  `docs/fase-1/04-Regras-de-Negocio-a-Preservar.md` citando o item da NORMHIDRO 30-23.
- **FR-016**: A tela que depender de dado ausente MUST continuar abrindo (o preview usa o banco de produção).

### Key Entities

- **turma_disciplina**: período previsto da disciplina em cada turma (fonte da seção 2 e da pendência de período).
- **turma_disciplina_instrutor**: quem foi **selecionado** na turma; `ch_prevista_tempos` (rateio); `papel` (LIQ-3, sem uso).
- **instrutor_disciplina**: quem é **habilitado** (seção 1).
- **registros_aula**: o executado (OS; e CH da seção 1 se a Q1 escolher executado).
- **instrutores**: posto, nome, NIP, OM/divisão, assunção, formação, capacitação didática, antiguidade.

## Success Criteria *(mandatory)*

- **SC-001**: A LIQ do 3º trimestre de 2026 impressa confere com o Anexo do Of nº 66/2026 em colunas, ordem das seções,
  rodapé e cabeçalhos (conferência visual do Bernardo + e2e de impressão).
- **SC-002**: 100% das pendências do trimestre aparecem numa única tela.
- **SC-003**: Nenhuma disciplina com instrutor selecionado na turma aparece como "sem instrutor" (regressão da spec 034).
- **SC-004**: A soma de tempos da OS de um trimestre bate com a soma dos registros do DSA no mesmo recorte (teste de
  domínio).
- **SC-005**: LIQ e OS abrem em menos de 3 s no preview com o banco de produção; nenhuma regressão na suíte.

## Assumptions

- Trimestre civil (1º jan–mar … 4º out–dez), como no modelo real ("01/07/2026 a 30/09/2026").
- LIQ-3 (titular/reserva) fora: a seção 2 lista os selecionados sem rótulo de papel.
- LIQ-2 mantida: nenhuma tabela de impedimento.
- O número do ofício ("Anexo do Of nº NN/AAAA") é preenchido na prévia, só para a impressão (não gravado).
- A seleção por perfil reaproveita as chaves `liq` e `os_instrutoria` que a matriz já tem.

## Clarifications

_(a preencher com as respostas do Bernardo — Q1, Q3 a Q8 na mensagem da thread de 17/12/2026; Q2 caiu pela regra 11)_
