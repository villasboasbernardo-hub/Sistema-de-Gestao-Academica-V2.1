# Especificação: Épico 5, fatia (c) — Cadastro de instrutores

**Criado**: 10/09/2026 · **Épico**: 5 — Cadastros · **Fatia**: (c), instrutores
**Fontes**: [documento 02](../../docs/fase-1/02-Requisitos-Funcionais.md) `RF-INSTR-01` a `RF-INSTR-16`,
`RF-CRUD-01` a `RF-CRUD-04` · [documento 04](../../docs/fase-1/04-Regras-de-Negocio-a-Preservar.md)
`RN-ANT-01/02`, `RN-CRUD-01/02/03`, `RN-INST-01` a `RN-INST-05` ·
[documento 06, Épico 5 e tabela §4](../../docs/fase-1/06-Backlog-de-Epicos-V2.1.md) ·
[documento 23](../../docs/fase-2/23-Design-System-Tailwind-shadcn.md) ·
[documento 25](../../docs/fase-2/25-Camada-de-Dados-e-Estado.md)

## Contexto

O Épico 5 entrega os quatro cadastros estruturantes. Ele foi subdividido em três fatias; esta é a
**(c), instrutores** — **a maior massa de funcionalidade da v2.0 e a que Bernardo mais usou e
refinou**. As fatias (a), cursos e turmas, e (b), disciplinas, seguem o mesmo molde e ficam
registradas ao final.

⚠️ **Esta fatia é PORTE, não invenção.** Ela reconstrói o que a v2.0 acumulou ao longo de **oito
specs** — 014, 015, 016, 019, 020, 025, 036 e 038 —, cada uma um refinamento que alguém pediu depois
de usar. **O risco dominante não é errar: é perder um refinamento** que ninguém lembra de cobrar
até fazer falta.

### O inventário é a tabela §4 do documento 06, e ele vem antes do código

| Spec da v2.0 | O que ela entregou |
|---|---|
| `014-refatoracao-modulo-instrutores` | O módulo |
| `015-hotfix-filtros-cross-instrutores` | Filtros e *cross-filtering* |
| `016-ficha-formulario-instrutores` | Ficha e formulário avançado |
| `019-atribuicao-disciplinas-instrutor` | Painel de atribuição de disciplinas |
| `020-hotfix-refinamento-listagem-instrutores` | Listagem e algoritmo de nome de guerra |
| `025-ficha-spa-mascaras-schema` | Máscaras de entrada e schema |
| `036-disciplinas-crud-antiguidade` | Ordenação hierárquica por antiguidade |
| `038-hotfix-edicao-inline-datas-admin` | **Remoção** da edição em linha; persistência de datas |

⚠️ **A 038 removeu comportamento.** Reintroduzir edição em linha "para agilizar" desfaz uma correção
que já foi feita uma vez.

## Clarifications

### Session 2026-09-10

- Q: Quem pode **escrever** CPF, RG, telefone e endereço, já que o recorte do Épico 3 governa apenas a leitura? → A: **Espelhar a leitura.** Os mesmos três perfis que leem identificação civil e residência são os únicos que a escrevem. Quem não vê, não escreve.
- Q: Como os civis entram na ordenação, se a escala do documento 04 vai de `CMG=1` a `MN=12`? → A: **Peso 13 para `SC` e `SCNS`**, como o schema já faz. Civis depois de todos os militares, com a antiguidade declarada como desempate entre eles.
- Q: O que acontece com a conta de acesso quando o instrutor vinculado é desativado? → A: **Nada.** Os dois ciclos de vida são independentes, e a tela de usuários mostra que o instrutor vinculado está inativo.
- Q: Quais indicadores e gráficos a tela precisa ter, já que o requisito diz "entre outros pertinentes"? → A: **Fechar a lista extraindo das specs 014 e 015 da v2.0.** Extraído em 10/09/2026: **4 indicadores e 7 gráficos**, mais os filtros, as colunas obrigatórias da listagem e três refinamentos que "entre outros pertinentes" teria engolido.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - A ordem é sempre a da antiguidade (Priority: P1)

Quem escolhe um instrutor — em lista, em seletor, em filtro, em qualquer tela — precisa vê-los
**sempre na mesma ordem**, a da antiguidade, porque é assim que a instituição os enxerga e é assim
que a LIQ os imprime.

**Why this priority**: é o `RN-ANT-01`, **Risco: Alto**, e é a única regra deste sistema que é
transversal a praticamente toda a interface. Errar aqui não quebra uma tela: quebra todas, mais a
seção 1 da LIQ.

**Independent Test**: enumerar **todas** as ocorrências de lista, seletor e filtro de instrutor no
sistema e conferir a ordem em cada uma — não por amostragem.

**Acceptance Scenarios**:

1. **Dado** instrutores de postos diferentes, **quando** qualquer lista os apresenta, **então** eles
   aparecem em ordem crescente de antiguidade, **derivada do posto/graduação**.
2. **Dado** dois instrutores de **mesmo posto**, **quando** a lista os apresenta, **então** o
   desempate é a antiguidade declarada, e apenas ela.
2.1. **Dado** um instrutor civil e um militar, **quando** a lista os apresenta, **então** o civil
   vem **depois** de todos os militares — e o desempate entre dois civis é o mesmo.
3. **Dado** uma tela nova qualquer, **quando** ela exibe instrutores, **então** ela já nasce
   ordenada — sem que o autor precise lembrar.

---

### User Story 2 - O cadastro não aceita ficar pela metade (Priority: P1)

Quem cadastra um instrutor precisa ser **impedido** de salvar sem posto, especialidade, nome,
categoria e organização militar — porque cadastro incompleto vira lançamento impossível meses
depois, quando ninguém lembra quem era a pessoa.

**Why this priority**: é o `RN-INST-03`, e é o que separa base de dados de rascunho.

**Independent Test**: tentar salvar sem cada um dos cinco campos, e por caminho que não seja a tela.

**Acceptance Scenarios**:

1. **Dado** um dos cinco campos vazio, **quando** se tenta salvar, **então** a operação é recusada
   e a mensagem diz **qual** campo falta.
2. **Dado** um dos cinco campos preenchido **só com espaços**, **quando** se tenta salvar, **então**
   é recusado igual. ⚠️ Texto em branco é ausência disfarçada.
3. **Dado** a recusa, **quando** ela acontece, **então** nada é salvo pela metade.

**Emenda registrada em 15/09/2026**: pelo `FR-005` emendado, especialidade/habilitação passa a ser
opcional, e o teste independente e os cenários 1 e 2 valem para **quatro** campos — posto, nome
completo, categoria e OM. A especialidade continua no cenário 2: preenchida só com espaços, é recusada. *(decisão de Bernardo Villas Boas, 15/09/2026)*

**Segunda emenda registrada em 15/09/2026 (CHK008 e CHK012)**: pelo `FR-005` emendado de novo, são
**cinco** campos, e o teste independente e os cenários 1 e 2 valem para os cinco no **cadastro novo de
militar**. Para civil (`SC`, `SCNS`), especialidade não se aplica; e ficha já existente de militar sem
especialidade continua salvando. *(decisão de Bernardo Villas Boas, 15/09/2026)*

---

### User Story 3 - A carga horária é lida, nunca digitada (Priority: P1)

Quem administra precisa ver **duas grandezas de carga horária** — a ministrada no ano e a prevista —
e precisa que elas sejam **sempre o reflexo do que está lançado**, não um número que alguém
escreveu e esqueceu de atualizar.

**Why this priority**: é o `RN-INST-04`, **[AMPLIADA]**. Um número de CH digitado à mão é a origem
de toda divergência entre o sistema e a realidade.

**Independent Test**: procurar campo de CH editável em **qualquer** formulário do sistema; não deve
existir nenhum.

**Acceptance Scenarios**:

1. **Dado** qualquer formulário de instrutor, **quando** ele é exibido, **então** **não existe**
   campo de carga horária digitável.
2. **Dado** um lançamento novo do instrutor, **quando** ele é salvo, **então** a CH ministrada
   reflete o novo total sem nenhuma ação adicional.
3. **Dado** uma tentativa de escrever CH por fora da tela, **quando** ela ocorre, **então** é
   recusada.

---

### User Story 4 - O sistema avisa, e não impede (Priority: P2)

Quem administra precisa **ver** quando a carga semanal prevista de alguém sai da faixa do regime, e
quando alguém leciona há mais de um ano sem capacitação didática — **sem que o sistema o proíba de
trabalhar**.

**Why this priority**: é o `RF-INSTR-14` e o `RF-INSTR-16`, sob o `RN-DEG-02`: **regra normativa
vira alerta, nunca bloqueio**. Transformar em bloqueio muda a regra de negócio.

**Independent Test**: pôr um instrutor fora da faixa e conferir que o aviso aparece **e** que tudo
continua funcionando.

**Acceptance Scenarios**:

1. **Dado** um instrutor de regime 20h com previsão de 14h, **quando** a ficha é exibida, **então**
   há aviso de fora da faixa 8–12h — e nada é impedido.
2. **Dado** um instrutor de regime 40h com previsão de 20h, **quando** a ficha é exibida, **então**
   **não** há aviso: 20h está dentro de 16–24h. ⚠️ **O teto é a FAIXA, jamais o número do regime.**
3. **Dado** docência iniciada há mais de um ano sem capacitação didática registrada, **quando** a
   ficha é exibida, **então** há aviso — e nada é impedido.

**Emenda registrada em 15/09/2026**: pela decisão do `FR-016`, a "previsão" dos cenários 1 e 2 é a
carga de **cada semana ISO coberta** pelas atribuições, e o aviso do cenário 1 nomeia as semanas fora
da faixa. Pela decisão do `FR-017`, entra o cenário 4: **dado** docência sem data de início
registrada, **quando** a ficha é exibida, **então** não há alerta de capacitação, e o caso aparece no
quadro de avisos como "Data de início de docência não informada". *(decisão de Bernardo Villas Boas, 15/09/2026)*

---

### User Story 5 - Desativar preserva o passado (Priority: P2)

Quem administra precisa tirar um instrutor das atribuições **futuras** sem apagar nada do que ele já
fez — porque o histórico já lançado tem o nome dele, e ele continua tendo dado aquelas aulas.

**Why this priority**: é o `RN-INST-02` e a regra 4 do projeto: **nada é apagado**.

**Independent Test**: desativar alguém com histórico e conferir os dois lados — sumiu das listas de
nova atribuição, permaneceu em tudo o que já estava lançado.

**Acceptance Scenarios**:

1. **Dado** um instrutor ativo com aulas lançadas, **quando** ele é desativado, **então** ele
   **deixa de aparecer** em listas de nova atribuição.
2. **Dado** o mesmo instrutor, **quando** o histórico é consultado, **então** ele **continua lá**,
   com nome e vínculos.
3. **Dado** um instrutor desativado, **quando** ele é reativado, **então** volta às listas sem
   perder nada.
4. **Dado** um instrutor que também tem conta de acesso, **quando** ele é desativado, **então** a
   conta **continua ativa** — e a tela de usuários mostra que o instrutor vinculado está inativo.

**Acréscimo registrado em 15/09/2026 (`FR-008.1`)**: cenário 5 — **dado** um instrutor sem histórico
nenhum, **quando** se confirma a exclusão digitando o código dele, **então** ele sai do banco; **dado**
um instrutor com histórico, **quando** a ficha é exibida, **então** "Excluir instrutor" aparece
desabilitado, com o motivo ao lado, e o banco recusa a exclusão por qualquer caminho. *(decisão de Bernardo Villas Boas, 15/09/2026)*

---

### User Story 6 - A ficha mostra o que a v2.0 mostrava (Priority: P2)

Quem usa o módulo diariamente precisa reencontrar o que já existia: ficha e formulário avançado,
máscaras de entrada, filtros cruzados, indicadores, gráficos e o quadro de avisos de qualidade de
cadastro.

**Why this priority**: é a **paridade**, e é o que o Épico 5 existe para entregar. Sem ela a v2.1
não substitui a v2.0.

**Independent Test**: percorrer a tabela §4 do documento 06, item a item, e apontar onde cada
refinamento reaparece.

**Acceptance Scenarios**:

1. **Dado** o módulo pronto, **quando** se compara com o inventário das oito specs, **então** cada
   refinamento tem endereço na v2.1.
2. **Dado** um campo com formato conhecido, **quando** é digitado, **então** a máscara o assiste.
3. **Dado** um filtro aplicado, **quando** outro é aplicado junto, **então** o segundo opera sobre
   o resultado do primeiro.
4. **Dado** a listagem, **quando** ela é exibida, **então** **não há edição em linha** — a 038 a
   removeu, e ela não volta.

## Requirements *(mandatory)*

### Functional Requirements

#### Antiguidade — a regra transversal

- **FR-001**: Toda lista, seletor e filtro de instrutores MUST ser ordenado por **antiguidade
  crescente**, sem exceção, em qualquer tela (`RN-ANT-01`, `RF-INSTR-05`).
- **FR-002**: A antiguidade MUST ser derivada do **posto/graduação**, pela escala fixa em que peso
  menor é mais antigo, de `CMG` a `MN`. As categorias **civis** `SC` e `SCNS` MUST receber o peso
  **imediatamente posterior ao último posto militar**, de modo que apareçam **depois** de todos os
  militares. A **antiguidade declarada** MUST ser usada **apenas como desempate** entre instrutores
  de mesmo peso — militares ou civis (`RN-ANT-02`).
  ⚠️ **A parte civil é decisão de 10/09/2026, e ela documenta o que já existia.** A escala do
  documento 04 termina em `MN` e **não cobre civis**; o schema já resolvia por peso 13, citando um
  achado da própria v2.0. Sem isto escrito, cada tela ordenaria os civis de um jeito — e a
  ordenação que precisa ser idêntica em todo lugar deixaria de ser.
  ⚠️ **Inverter os dois quebra a ordenação do sistema inteiro e a seção 1 da LIQ.** A antiguidade
  declarada é campo legado preservado por decisão, não critério primário.
- **FR-003**: A escala de posto/graduação MUST ser **dado administrável**, não constante em código
  (`RNF-NORM-08`, Princípio VII).
- **FR-004**: MUST existir **um único ponto de construção** de seletor de instrutor na aplicação.
  ⚠️ É o que faz "esquecer numa tela nova" deixar de ser possível, em vez de depender de disciplina.

#### Cadastro e ciclo de vida

- **FR-005**: O sistema MUST recusar salvar cadastro sem **posto/graduação, especialidade,
  nome completo, categoria e organização militar** — inclusive quando preenchidos só com espaços
  (`RN-INST-03`, `RF-INSTR-02`).
  **Emenda registrada em 15/09/2026 (e ao `RN-INST-03`, nesta spec)**: especialidade/habilitação passa a ser **opcional** — são **quatro** os obrigatórios. Preenchida só com espaços continua recusada, pelo esquema e pelo `CHECK` do banco. Motivo: o Épico 2 mediu 15 instrutores da base real sem sufixo de especialidade, todos militares (12 da ativa e 3 do Magistério Militar Naval), tirou o `NOT NULL` do banco, e exigir o campo na tela impedia esses 15 de salvar a própria ficha — defeito. ⚠️ **O documento 04 não é alterado**: o `RN-INST-03` de lá continua listando cinco campos; a divergência fica anotada aqui. *(decisão de Bernardo Villas Boas, 15/09/2026)*
  **Segunda emenda registrada em 15/09/2026 (fecha o CHK008 e o CHK012; substitui a emenda acima)**: o `RN-INST-03` **mantém os cinco obrigatórios**, com delimitação registrada — especialidade/habilitação **se aplica a instrutor militar**; civil é quem tem posto `SC` ou `SCNS`, pelo `FR-002`. A recusa de militar sem especialidade vale para **cadastro novo**, pela tela e pelo banco (gatilho da migration `20260915140000`); ficha já existente sem especialidade continua salvando e fica no quadro de avisos até alguém preencher, e os 15 militares da base real não voltam a travar. Com isso a spec volta a bater com o documento 04, que não foi alterado. *(decisão de Bernardo Villas Boas, 15/09/2026)*
- **FR-006**: A recusa MUST valer **por qualquer caminho**, não apenas pela tela.
- **FR-007**: O identificador de instrutor MUST ser gerado automaticamente e MUST ser **inteiro
  simples, sem prefixo** (`RN-CRUD-03`, exceção documentada).
  ⚠️ **Unificar com o padrão prefixado quebra referências existentes.** Todo o restante do sistema
  já interpreta o identificador de instrutor como número.
- **FR-008**: A exclusão MUST ser **lógica**, por status explícito, nunca física (`RN-INST-02`,
  `RN-INST-05`). O status MUST ser explícito, **nunca inferido de ausência**.
  **Emenda registrada em 15/09/2026**: a regra continua valendo para todo instrutor com histórico; a exceção única, delimitada, está no `FR-008.1`. *(decisão de Bernardo Villas Boas, 15/09/2026)*
- **FR-008.1**: A **exclusão permanente** de instrutor MUST ser possível **só** para registro **sem histórico nenhum**, e MUST ser recusada **pelo banco** para instrutor com aula lançada, atribuição, vínculo de habilitação ou conta de acesso ligada — em qualquer situação, ativa ou inativa — e, pela mesma delimitação, com avaliação ou responsabilidade de curso, as outras referências a instrutor encontradas no schema. A tela MUST mostrar **"Excluir instrutor"** no fim da página, ao lado de "Desativar", com aparência destrutiva dos tokens; oculto para quem não tem a permissão; **visível e desabilitado, com o motivo escrito ao lado**, para instrutor com histórico; e, ao clicar, um diálogo avisando que é permanente e irreversível, que só libera a confirmação quando se **digita o código** do instrutor.
  > "Autorização de Bernardo Villas Boas, 15/09/2026: fica autorizada a exclusão permanente de instrutor, delimitada a registro SEM HISTÓRICO NENHUM. A regra 4 do CLAUDE.md ('nada é apagado') passa a ter essa exceção única, delimitada e registrada. Motivo: a regra existe para proteger histórico, e um cadastro criado por engano não tem histórico a proteger. Instrutor com qualquer aula lançada, atribuição, vínculo de habilitação ou conta de acesso ligada continua não podendo ser excluído — só desativado."
  **Respostas registradas em 15/09/2026** *(decisão de Bernardo Villas Boas, 15/09/2026)*: (a) qualquer um dos quatro impede; (b) a permissão é `criar` instrutor — a matriz não tem ação de exclusão, nenhuma linha foi inventada, e `criar` é a ação de escrita mais restritiva que ela já oferece (três perfis: admin, encarregado e ajudante de Administração Acadêmica, contra cinco de `editar`); (c) conta de acesso ligada é impeditivo, e nenhuma conta é apagada; (d) **não há onde registrar a exclusão**: o schema só tem `migracao_log`, que é o rastro append-only da migração, com domínio de ação sem verbo de exclusão — nada é gravado, e nenhuma tabela foi criada. A negação é das funções `app.impedimentos_de_exclusao_do_instrutor` e `app.excluir_instrutor` (migration `20260915140100`), que conferem tudo na mesma transação, com a linha travada. ⚠️ **Medido em 15/09/2026: nenhum dos 177 instrutores da base real é excluível** — todos têm ao menos um vínculo com o histórico.
- **FR-009**: Instrutor desativado MUST sair das listas de **nova** atribuição e MUST **permanecer**
  em todo histórico já lançado (`RF-INSTR-07`).
  **Anotação registrada em 15/09/2026**: nenhuma tela desta fatia tem lista de nova atribuição. A primeira metade deste requisito só fica observável numa fatia futura, ainda não especificada; aqui ela entra como função pura com teste de unidade, e o `SC-004` mede a segunda metade. *(decisão de Bernardo Villas Boas, 15/09/2026)*
- **FR-010**: MUST ser possível **reativar** um instrutor desativado, sem perda.
- **FR-010.1**: Desativar um instrutor MUST **não** alterar a conta de acesso da pessoa, quando
  existir vínculo entre as duas. A tela de usuários MUST **mostrar** que o instrutor vinculado está
  inativo.
  ⚠️ **São dois cadastros com ciclos de vida diferentes, e o Épico 3 já decidiu isto na direção
  inversa**: usuário ligado a instrutor inativo mantém o vínculo, e a tela mostra a situação.
  Desativar o docente diz que ele **não recebe aula nova** — não que perdeu o acesso. Quem
  administra o sistema continua administrando.
  ⚠️ **As duas escolhas erradas são ruins de jeitos opostos**: desativar em cascata tira o acesso
  de alguém por um ato que não era sobre isso; ignorar o vínculo esconde de quem administra que
  existe conta ativa ligada a docente inativo.
- **FR-011**: O salvamento de cadastro novo ou edição MUST pedir **confirmação** (`RF-INSTR-11`).
  **Anotação registrada em 15/09/2026**: vale para **todo** caminho de gravação — cadastro, edição pela ficha, dado pessoal e painel de disciplinas. O botão "Desativar instrutor" fica no fim da página, ao lado de "Gravar alterações" e com formato parecido, longe do caminho habitual; o `FR-008` e o `RN-INST-02` não mudam, só a posição. *(decisão de Bernardo Villas Boas, 15/09/2026)*
- **FR-012**: Ao editar, todos os campos MUST vir carregados com os valores salvos, **nenhum em
  branco por engano** (`RF-INSTR-04`).
- **FR-013**: A listagem MUST **não** ter edição em linha (spec 038 da v2.0, que a removeu).

#### Carga horária — calculada, nunca digitada

- **FR-014**: MUST existir **duas grandezas de carga horária distintas, ambas calculadas**: a
  **ministrada no ano** e a **prevista** (`RN-INST-04`, `RF-INSTR-13`).
  **Decisão registrada em 15/09/2026 (T011)**: 1 tempo de aula ≈ 1 hora nesta fatia; a prevista de uma atribuição é a carga da disciplina rateada pelo `RN-MAT-05`; o ano da atribuição é o da **data de início prevista** da disciplina; a média semanal da disciplina é a média simples dos tempos pelas semanas entre início e término previstos. O texto integral, com o que fica para épico futuro, está em `contracts/carga-horaria-e-alertas.md`. *(decisão de Bernardo Villas Boas, 15/09/2026)*
- **FR-015**: **Não MUST existir campo de carga horária digitável** em formulário algum, e a
  escrita por fora da tela MUST ser recusada.
  ⚠️ **"Permitir ajuste manual" é proibido.** É grandeza derivada; um número digitado é a origem de
  toda divergência entre o sistema e a realidade.

#### Alertas normativos — avisam, não bloqueiam

- **FR-016**: A carga semanal prevista MUST ser comparada contra a **faixa** do regime:
  **20h → 8–12h · 40h → 16–24h · Dedicação Exclusiva → 16–30h** (`RN-2027-06`, `RF-INSTR-14`).
  ⚠️ **O teto é a FAIXA, jamais o número do regime.** Um instrutor de 40h com 20h previstas está
  **dentro**, não no limite.
  **Decisão registrada em 15/09/2026 (T011 d)**: os limites da faixa são **inclusivos** — exatamente 8h ou 12h no regime de 20h está dentro e não alerta; menos de 8 ou mais de 12 alerta. *(decisão de Bernardo Villas Boas, 15/09/2026)*
  ⚠️ **EMENDA de 22/10/2026 — spec 022 (Bloco 7), item 11, mudança de regra autorizada nominalmente por Bernardo
  Villas Boas**: *"Instrutores: aviso de carga horária SÓ quando a carga semanal está ACIMA da faixa (abaixo da faixa
  deixa de avisar)."* O alerta deste `FR-016` passa a disparar **só acima do máximo** da faixa (mais de 12h no 20h,
  mais de 24h no 40h, mais de 30h na Dedicação Exclusiva), na ficha e no sininho de avisos; **abaixo da faixa deixa de
  avisar**. A faixa do `RN-2027-06` (documento 04) **não muda**, nem os limites inclusivos. O texto acima — "menos de
  8 ou mais de 12 alerta" e "sai da faixa" — é o registro do que valia até 22/10/2026.
  **Decisão registrada em 15/09/2026 (fecha a pendência acima)**: a carga semanal do instrutor numa semana ISO — de segunda a domingo — é a **soma das médias semanais das atribuições ativas cuja janela prevista cobre aquela semana**. Semana sem atribuição não entra no cálculo nem gera alerta. O alerta dispara quando **alguma** semana coberta sai da faixa, e a mensagem nomeia a semana. 🛑 **Somar as médias do ano inteiro é proibido**: criaria alerta para quem nunca passou da faixa em semana nenhuma. A herança não define outro início de semana, e o projeto já usa semana ISO (documentos 20 e 25). *(decisão de Bernardo Villas Boas, 15/09/2026)*
  **Decisão registrada em 15/09/2026 (fecha o CHK005)**: o alerta de faixa avalia **todas** as semanas ISO que caem no **ano corrente** e estão cobertas por atribuição ativa — **inclusive semanas já passadas**, e **inclusive a parte que cai no ano corrente de uma janela que começou no ano anterior**. Semana ISO "do ano" é a do ano ISO, o da quinta-feira da semana (ISO 8601): a semana 1 de 2026 começa em 29/12/2025. A carga prevista **do ano** (`FR-014`) não muda: continua contando a atribuição no ano da data de início (T011 c). *(decisão de Bernardo Villas Boas, 15/09/2026)*
  ⚠️ **Emenda (spec 040, item 2; Bernardo Villas Boas, 15/12/2026):** o alerta é *"uma ferramenta de controle/planejamento e não de execução"* — avalia só as semanas do ano **vigente** da corrente em diante; as já passadas e os outros anos deixam de alertar (`semanasAVencer`).
- **FR-017**: MUST ser sinalizado o instrutor em docência há **mais de um ano sem capacitação
  didática** (`RF-INSTR-16`).
  **Decisão registrada em 15/09/2026**: o campo de referência para contar o tempo de docência é `data_inicio_docencia_ciaara`. *(decisão de Bernardo Villas Boas, 15/09/2026)*
  **Decisão registrada em 15/09/2026 (fecha a T053)**: com `data_inicio_docencia_ciaara` vazia, o alerta **não dispara** — sem data não há como contar o ano —, e em lugar dele entra no quadro de avisos o aviso próprio **"Data de início de docência não informada"** (`FR-027`). *(decisão de Bernardo Villas Boas, 15/09/2026)*
  ~~**Leitura aplicada em 15/09/2026, a confirmar por Bernardo**~~ (checklist `fechamento.md`, CHK004): o aviso lista quem está sem a data **e** sem capacitação didática — "em lugar do alerta" foi lido como "para quem o alerta seria avaliado", e quem tem capacitação não seria alertado com data nenhuma. "Mais de um ano" foi lido como estrito: um ano exato não alerta. Se a decisão for cobrar a data de todos, a mudança é uma linha da regra do aviso.
  **Decisão registrada em 15/09/2026 (fecha o CHK004 — a leitura acima passa a ser decisão, não inferência)**: o aviso "Data de início de docência não informada" cobra **apenas** quem está sem a data **e também** sem capacitação didática registrada. Quem já tem capacitação nunca dispararia o alerta do `FR-017`, então cobrar a data dessa pessoa seria ruído. Na base real, são 148 dos 176 sem a data. "Mais de um ano" segue o texto do `RF-INSTR-16`: estrito, e um ano exato não alerta. *(decisão de Bernardo Villas Boas, 15/09/2026)*
- **FR-018**: Os alertas dos `FR-016` e `FR-017` MUST ser **avisos, nunca bloqueios** (`RN-DEG-02`).
  ⚠️ Transformá-los em impedimento **muda a regra de negócio** e exige autorização nominal.
  **Decisão registrada em 15/09/2026 (fecha o CHK019)**: a ficha de instrutor **inativo** não exibe alerta normativo (`FR-016`, `FR-017`) nem aviso de qualidade de cadastro. Os dois falam de quem está em docência; o inativo não recebe atribuição nova, e o alerta seria ruído. *(decisão de Bernardo Villas Boas, 15/09/2026)*

#### Nome e apresentação

- **FR-019**: O nome MUST aparecer no formato **`P/G Especialidade/Habilitação Nome Completo`**, com o
  nome ou nomes de guerra em negrito, em toda tela (`RF-INSTR-15`, `RF-DS-05`).
  **Emenda registrada em 15/09/2026**: a redação anterior dizia `P/G Especialidade Nome de Guerra`. Era uma compressão que descartava o nome completo e contradizia o `RF-INSTR-15`, que é **[PRESERVADO]**; o texto passa a ser o dele. O componente `NomeInstrutor` já seguia o `RF-INSTR-15`. *(decisão de Bernardo Villas Boas, 15/09/2026)*
- **FR-020**: A montagem do nome MUST vir de **função pura de domínio**, e MUST ser exibida por
  **um único componente** — não remontada em cada tela.

#### Habilitação e atribuição

- **FR-021**: Um instrutor só MUST poder ser escolhido para **ministrar** ou ser **responsável** por
  uma disciplina se existir vínculo de habilitação explícito (`RN-INST-01`).
  ⚠️ **A regra é delimitada**: avaliação e vista de prova **não** exigem habilitação.
  **Anotação registrada em 15/09/2026**: nenhuma tela desta fatia escolhe instrutor para ministrar ou ser responsável. A regra só fica observável numa fatia futura, ainda não especificada; aqui ela entra como função pura com teste de unidade. *(decisão de Bernardo Villas Boas, 15/09/2026)*
- **FR-022**: MUST existir **painel de atribuição de disciplinas** ao instrutor (spec 019 da v2.0).
  **Decisão registrada em 15/09/2026 (T082)**: o código do vínculo criado pelo painel segue o formato real da base, `VIN-NNNNNN` com **6 dígitos**, gerado por sequência que começa acima do maior código existente. ⚠️ **Divergência com o documento 04, anotada e não corrigida**: o `RN-CRUD-03` fala em prefixo com número sequencial de **4** dígitos; o dado migrado e o comentário da coluna têm 6. O documento 04 não é alterado. *(decisão de Bernardo Villas Boas, 15/09/2026)*

#### Refinamentos da v2.0 que MUST reaparecer

- **FR-023**: Ficha individual e **formulário avançado** (specs 016 e 025).
- **FR-024**: **Máscaras de entrada** nos campos de formato conhecido (spec 025).
- **FR-025**: **Filtros avançados e cross-filtering** — filtro aplicado sobre o resultado do
  anterior (spec 015). Os filtros MUST ser, no mínimo: **OM, categoria, capacitação, regime e
  escolaridade**.
  **Emenda registrada em 15/09/2026**: além dos cinco, a barra MUST trazer **habilitado** (sim/não), **selecionado** (sim/não), **curso**, **classificação do curso**, **posto/graduação** e **círculo hierárquico**, e o filtro de capacitação didática MUST oferecer a opção **"nenhuma"**. Regras lidas na spec 015 da v2.0: habilitado **não é** selecionado — habilitado pode dar aula, selecionado foi escolhido para ministrar; curso casa com instrutor que tem vínculo **ou** atribuição a alguma disciplina daquele curso; círculo é derivado do posto (Oficiais: CMG, CF, CC, CT, 1ºTen, 2ºTen; Praças: SO, 1ºSG, 2ºSG, 3ºSG; quem não está no mapa não entra em nenhum dos dois); as classificações oferecidas são as cinco do glossário. A seleção em si é de épico futuro; o filtro opera sobre os vínculos e atribuições que já existem. Inativos continuam em `?situacao=`, visível na barra. *(decisão de Bernardo Villas Boas, 15/09/2026)*
- **FR-026**: MUST existir **quatro indicadores**, e são estes — a lista é **fechada**, extraída da
  spec 014 em 10/09/2026, e "entre outros pertinentes" do `RF-INSTR-08` deixa de ser aceitável como
  redação:
  1. **Total de instrutores**;
  2. **Instrutores com capacitação didática** — conta quem tem o campo **não vazio**;
  3. **CH total ministrada no ano corrente**;
  4. **Taxa de seleção, habilitados × selecionados**.
  **Anotação registrada em 15/09/2026**: "no ano", no item 3 acima e no `FR-027.1`, é o **ano corrente**. *(decisão de Bernardo Villas Boas, 15/09/2026)*
  **Emenda registrada em 15/09/2026**: o cartão de **CH total ministrada no ano** sai; a lista fechada passa a ter **três** indicadores — total, com capacitação didática e habilitados × selecionados. A CH do ano corrente **fica** como coluna da listagem (`FR-027.1`). *(decisão de Bernardo Villas Boas, 15/09/2026)*
- **FR-026.1**: A taxa de seleção MUST exibir **os dois valores absolutos sempre**, e o percentual
  apenas como informação secundária.
  ⚠️ **Selecionados NÃO é subconjunto de habilitados.** A v2.0 mediu **10 casos reais** de instrutor
  selecionado sem vínculo de habilitação ativo. Forçar o menor dos dois, ou esconder um percentual
  acima de 100%, apagaria justamente a inconsistência que o número existe para revelar.
- **FR-026.2**: MUST existir **sete gráficos**: habilitados × selecionados, classificação (coluna
  `categoria`), **posto/graduação**, OM, escolaridade, regime de trabalho e capacitação didática. As
  barras do gráfico de **posto/graduação** MUST seguir **sempre a ordem de antiguidade**; o gráfico
  **não** tem posição fixa na tela.
  ⚠️ **Ordenação alfabética é PROIBIDA** nesse gráfico — está escrito assim na spec 014.
  **Emenda registrada em 15/09/2026**: a redação anterior dizia que o gráfico de posto/graduação vinha "sempre em primeiro", enquanto a própria lista o punha em terceiro. A spec 014 da v2.0 diz "sempre na **ordem** de antiguidade", referindo-se às barras, e não fixa posição; o texto passa a concordar com ela. Fica explícito também que "classificação" é a coluna `categoria`, como no `FR-002` da spec 014. *(decisão de Bernardo Villas Boas, 15/09/2026)*
  **Segunda emenda registrada em 15/09/2026**: passam a ser **nove gráficos** — três de **barras** (status de seleção, com habilitados e selecionados em duas cores; posto/graduação; OM) e seis de **pizza** (classificação, escolaridade, regime de trabalho, capacitação didática, círculo hierárquico e índice de capacitação geral). Os dois novos vêm da v2.0: o índice de capacitação geral é o da spec 021 (com × sem capacitação didática, somando o total do recorte), e o título "Status de Seleção" do gráfico de habilitados × selecionados também é da spec 021. A classificação exibe os rótulos da v2.0 (Militares da Ativa, TTC, Civis, Magistério Militar Naval). Toda cor vem da paleta categórica `--serie-N` do Épico 4, uma por categoria, nos dois temas; toda barra traz o valor escrito além do eixo; toda pizza traz o percentual escrito, sem 3D nem perspectiva, porque inclinar a pizza distorce a leitura do percentual; a elevação leve fica no cartão que envolve o gráfico, pelo token de sombra. *(decisão de Bernardo Villas Boas, 15/09/2026)*
  **Decisão registrada em 15/09/2026 (não reabrir)**: a escolaridade **permanece em barras** e não vira pizza. São seis categorias contra o limite de cinco do documento 23 §7, e a maioria dos instrutores está sem o campo — 142 de 177 —, o que faria a pizza ser quase toda "Não informado". Os gráficos ficam **quatro de barras e cinco de pizza**. *(decisão de Bernardo Villas Boas, 15/09/2026)*
- **FR-026.3**: Posto/graduação fora do domínio conhecido MUST aparecer numa faixa **"Outros"** ao
  final da ordenação, **nunca ser omitido em silêncio** (Princípio V, degradação segura).
- **FR-026.4**: No gráfico de capacitação didática, um instrutor com **duas** qualificações MUST
  contar em **ambas** as barras; quem tem o campo vazio MUST **não** contar em nenhuma.
  **Emenda registrada em 15/09/2026**: o gráfico de capacitação didática passa a exibir a categoria **"Nenhuma"**, que conta quem tem o campo vazio. Quem tem duas qualificações continua contando nas duas. *(decisão de Bernardo Villas Boas, 15/09/2026)*
- **FR-026.5**: MUST existir um botão de **exibir/ocultar as estatísticas** — indicadores e gráficos —, como na v2.0 (spec 015, painel de estatísticas que se expande e recolhe). O estado é **efêmero**, fora da URL, pela pergunta do contrato de estado: *isto faz sentido num link que eu mando?* O painel começa recolhido, como na v2.0, e quando aberto mostra o recorte filtrado corrente. *(decisão de Bernardo Villas Boas, 15/09/2026)*
- **FR-026.6**: Legenda clicável que marca e desmarca categorias ou séries e atualiza o gráfico. *(decisão de Bernardo Villas Boas, 15/09/2026)*
  **Conferência registrada em 15/09/2026 — parada**: a pedido de Bernardo, o código real da v2.0 foi lido em `SIS11/CIAARA-11-v2`. O componente de gráfico, `renderizarGrafico_` (`src/frontend/_Comum.html`, linhas 253 a 264), cria o gráfico só com `chart`, `labels`/`series` e `xaxis`, **sem nenhuma opção de legenda nem de evento**; a busca por `legend`, `onItemClick`, `toggleDataSeries`, `dataPointSelection` e `events:` em `src/frontend/` e `appsscript/` não achou nada. A biblioteca vinha de CDN sem versão fixada (`_Estilos.html`, linha 11), sem cópia local para conferir o comportamento padrão. **Não está no código, e não é implementada**: vira requisito novo, que Bernardo define depois.
  **Pendência mantida em 15/09/2026 (CHK020)**: continua parada por falta de material — sem origem no código da v2.0, o comportamento precisa ser escrito como requisito novo antes de qualquer implementação. Nada foi implementado. *(decisão de Bernardo Villas Boas, 15/09/2026)*
- **FR-027**: **Quadro de avisos de qualidade de cadastro** (`RF-INSTR-09`).
  **Decisão registrada em 15/09/2026**: a lista de avisos é **aberta e extensível**, não um conjunto fechado. Ela começa pelos dois exemplos do `RF-INSTR-09` — instrutor sem NIP e campo obrigatório pendente — e aceita aviso novo sem mudar o tipo que a descreve. *(decisão de Bernardo Villas Boas, 15/09/2026)*
  **Acréscimo registrado em 15/09/2026**: entra o aviso **"Data de início de docência não informada"**, no lugar do alerta do `FR-017` quando a data está vazia. E o aviso de campo obrigatório pendente **continua cobrando especialidade** dos militares sem ela — os 15 da base real são todos militares; como nenhum civil está sem o campo, nenhuma delimitação para civil foi registrada. *(decisão de Bernardo Villas Boas, 15/09/2026)*
  **Emenda registrada em 15/09/2026 (CHK012)**: o aviso de campo obrigatório pendente cobra especialidade/habilitação **apenas de militar**; civil sem especialidade não é pendência. A frase acima sobre "nenhuma delimitação para civil" fica substituída por esta. *(decisão de Bernardo Villas Boas, 15/09/2026)*
  **Emenda registrada em 15/09/2026 ao `FR-027` e ao `RNF-USA-04`, nesta spec**: o quadro **nasce recolhido** e fica no **topo da página, acima dos filtros**. Recolhido, MUST mostrar a **contagem de cada tipo de aviso** — instrutor sem NIP, campo obrigatório pendente, data de início de docência não informada — e o **total**, que é de avisos: quem está em dois tipos conta nos dois. Tipo com contagem zero **não aparece** na linha de contagens, e recorte sem aviso nenhum mantém o quadro na tela dizendo isso (`RN-DEG-01`). Clicar expande e mostra a lista detalhada, como antes; o estado aberto ou recolhido é **efêmero e fica fora da URL**, como no painel de estatísticas. ⚠️ **Por que isto preserva o `RNF-USA-04`**: a redação anterior — sempre visível, nunca recolhido por padrão — proibia nascer recolhido. A intenção do requisito é o aviso de qualidade de dados não sair da vista de quem usa; o que se recolhe é só a lista de nomes, e as **contagens ficam visíveis sem abrir nada**. O documento 03 não é alterado. *(decisão de Bernardo Villas Boas, 15/09/2026)*
- **FR-027.1**: A listagem MUST trazer, no mínimo, as colunas **posto/graduação, nome completo,
  categoria, OM, regime e CH total no ano corrente** (spec 014).
  **Emenda registrada em 15/09/2026**: a coluna de posto/graduação sai, e a coluna "Nome" passa a se chamar **"Instrutor"**, exibindo o formato do `FR-019` por `NomeInstrutor`. As colunas são: instrutor, categoria, OM, regime e CH total no ano corrente. A ordenação por posto continua existindo por cima da antiguidade, agora no cabeçalho "Instrutor". É a coluna única da spec 020 da v2.0. *(decisão de Bernardo Villas Boas, 15/09/2026)*
- **FR-027.2**: No nome completo, a palavra correspondente ao **nome de guerra** MUST aparecer em
  negrito, quando houver (spec 014).
- **FR-027.3**: Nenhum seletor de instrutor MUST exibir identificador técnico ao usuário (spec 014).
- **FR-027.4**: Filtro combinado que não retorna ninguém MUST mostrar mensagem clara — e MUST
  distinguir *"não há"* de *"você não tem permissão de ver"* (`RN-DEG-01`, e é o gotcha nº 4 do
  BRIEF).
- **FR-028**: O estado de tela — filtro aplicado, instrutor selecionado — MUST viver **na URL**, de
  modo que recarregar ou compartilhar o endereço reproduza a mesma tela (`RF-NAV-01`).
- **FR-029**: Toda escrita MUST ser registrada com autoria e momento (`RF-INSTR-12`).

#### Dado pessoal — a metade da escrita, que estava aberta

- **FR-032**: A **escrita** das colunas de identificação civil e residência MUST ser restrita aos
  **mesmos três perfis** que hoje as leem, e a restrição MUST ser **por coluna**, imposta pelo
  banco.
  ⚠️ **Medido em 10/09/2026, e é o motivo deste requisito existir**: `authenticated` tem `SELECT`
  em 33 colunas de `instrutores` e `UPDATE` em **45**. O mesmo perfil que **não consegue ler** o
  CPF **consegue gravá-lo**. O recorte do Épico 3 revogou apenas o `select`.
  ⚠️ **A regra fica dizível numa frase: quem não vê, não escreve.** Qualquer recorte diferente
  exigiria explicar por que alguém edita às cegas um campo que não pode conferir — e edição às
  cegas de CPF é como um dado se apaga sem ninguém notar.
- **FR-033**: MUST existir **teste negativo por perfil** para a escrita, como já existe para a
  leitura. ⚠️ Provar só o caminho autorizado não prova nada sobre o recorte.

#### Preferências e ficha

- **FR-030**: MUST ser possível registrar **preferências e restrições gerais** do instrutor
  (`RF-INSTR-06`). As preferências **por turma e por disciplina** do `RF-INSTR-06.1` ficam para
  **depois da fatia (b)**.
  **Simplificação deliberada registrada em 15/09/2026**: nesta fatia a preferência é **texto livre**, na coluna `preferencia`. A grade dia × período com observação que o `RF-INSTR-06` descreve **não** é construída aqui; é simplificação escolhida e registrada, não divergência silenciosa. *(decisão de Bernardo Villas Boas, 15/09/2026)*
  ⚠️ **Decisão de 10/09/2026**: antecipá-las exigiria inventar a estrutura de disciplina por turma,
  que é justamente o que a fatia (b) constrói. Preferência presa a uma disciplina que ainda não
  existe por turma é dado sem onde morar.
- **FR-031**: MUST existir **ficha individual do instrutor em tela** (`RF-INSTR-10`). A **saída em
  PDF e a rota de impressão** ficam para o **Épico 11**.
  **Emenda registrada em 15/09/2026**: a **geração da ficha em A4 retrato e a impressão pelo navegador** entram **nesta** fatia, com botão "Gerar ficha" na página do instrutor. O salvar como arquivo ou PDF dentro do sistema continua no Épico 11. *(decisão de Bernardo Villas Boas, 15/09/2026)*
  **Conferência registrada em 15/09/2026 — parada**: das duas imagens do cabeçalho oficial, uma está no repositório e a outra não. `image1.png` é uma captura de tela do brasão do CIAARA, e o brasão oficial já está em `public/marca/brasao-ciaara-impressao.png` (fornecido por Bernardo em 11/09/2026). `image2.png` é o selo verde **"Marinha do Brasil — Hidrografia e Navegação"**, que **não está** no repositório. Sem os dois, a ficha não é implementada nem improvisada; o salvar como arquivo continua no Épico 11.
  **Pendência mantida em 15/09/2026 (CHK021)**: continua parada por falta de material — falta o selo verde "Marinha do Brasil — Hidrografia e Navegação" do cabeçalho oficial. Nada foi implementado nem improvisado. *(decisão de Bernardo Villas Boas, 15/09/2026)*
  ⚠️ **Decisão de 10/09/2026**: adiar a ficha inteira quebraria a paridade com a v2.0 num ponto que
  Bernardo usa; e o `FR-023` já a pressupõe. O que fica para o Épico 11 é o **documento**, não a
  leitura.

### Key Entities

- **Instrutor** — o docente. Identificado por inteiro simples. Cinco campos obrigatórios, com a
  especialidade delimitada a militar (emendas de 15/09/2026 ao `FR-005`). Status explícito. Antiguidade derivada do posto, com desempate declarado.
- **Vínculo instrutor↔disciplina** — a habilitação. Sem ele não há atribuição de aula.
- **Carga horária do instrutor** — **duas grandezas derivadas**, nunca armazenadas como entrada.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: **100%** das ocorrências de lista, seletor e filtro de instrutor no sistema estão
  ordenadas por antiguidade — contadas e verificadas **uma a uma**, não por amostragem.
- **SC-002**: A contagem de campos de carga horária digitáveis em todo o sistema é **zero**.
- **SC-003**: Cadastro sem qualquer um dos cinco campos obrigatórios é recusado em **100%** das
  tentativas, inclusive fora da tela.
  **Emenda registrada em 15/09/2026**: são **quatro** os obrigatórios, pelo `FR-005` emendado; especialidade só com espaços continua recusada em 100% das tentativas. *(decisão de Bernardo Villas Boas, 15/09/2026)*
  **Segunda emenda registrada em 15/09/2026 (CHK008)**: são **cinco**, com a especialidade delimitada a militar e recusada em **cadastro novo**; o critério mede a recusa em 100% das tentativas de cadastro novo de militar sem ela, inclusive fora da tela. *(decisão de Bernardo Villas Boas, 15/09/2026)*
- **SC-004**: Instrutor desativado desaparece de **100%** das listas de nova atribuição e permanece
  em **100%** dos registros históricos já lançados.
- **SC-005**: O nome aparece no formato padronizado em **100%** das telas que o exibem.
- **SC-006**: Um instrutor de 40h com 20h previstas **não** gera alerta; um de 20h com 14h **gera**.
  Nenhum dos dois é impedido de nada.
  **Emenda registrada em 15/09/2026**: "previstas" é a carga de cada semana ISO coberta, pela decisão do `FR-016` — 20h em todas as semanas cobertas não alerta; 14h em alguma semana coberta alerta, nomeando a semana. *(decisão de Bernardo Villas Boas, 15/09/2026)*
- **SC-007**: Cada um dos refinamentos das **oito specs** do inventário tem endereço apontado na
  v2.1 — a lista é percorrida item a item e **nenhum fica sem resposta**.
- **SC-007.1**: São exibidos **4 indicadores** e **7 gráficos**, e as barras do de posto/graduação
  seguem a ordem de antiguidade. Contagem exata, não "aproximadamente".
  **Segunda emenda registrada em 15/09/2026**: passam a ser **3 indicadores** e **9 gráficos** — 3 de barras e 6 de pizza —, com as barras de posto/graduação em antiguidade. Enquanto a pendência de escolaridade do `FR-026.2` não fecha, ela é contada entre os de barras. *(decisão de Bernardo Villas Boas, 15/09/2026)*
  **Terceira emenda registrada em 15/09/2026**: com a escolaridade decidida em barras, são **3 indicadores** e **9 gráficos — 4 de barras e 5 de pizza**. *(decisão de Bernardo Villas Boas, 15/09/2026)*
  **Emenda registrada em 15/09/2026**: a redação anterior exigia o gráfico de posto/graduação "em primeiro". Passa a concordar com o `FR-026.2` emendado na mesma data. *(decisão de Bernardo Villas Boas, 15/09/2026)*
- **SC-008**: Recarregar a página com filtros aplicados reproduz **exatamente** a mesma tela.
- **SC-010**: O número de perfis que **escrevem** identificação civil e residência é **igual** ao
  número que as **lê** — três —, e a diferença entre colunas com `SELECT` e colunas com `UPDATE`
  para o papel autenticado é **zero**. Hoje ela é **12**.
  **Emenda registrada em 15/09/2026 (T002 — aprovada por Bernardo, é só redação)**: a comparação é das colunas com `SELECT` contra a **união** das colunas com `UPDATE` e `INSERT` para o papel autenticado. Comparando só com `UPDATE`, revogar o `update` deixaria o critério verde com a escrita por `insert` aberta (research R-4). *(decisão de Bernardo Villas Boas, 15/09/2026)*
- **SC-009**: `pnpm verificar:tudo` e o CI dão **veredito idêntico** sobre o mesmo commit.

## Decisões de Bernardo — 10/09/2026

| # | Decisão | Consequência |
|---|---|---|
| **Q5c.a** | **Esperar as fatias (b) e (c) do Épico 4.** O Design System entra todo junto | ⚠️ **Esta fatia fica BLOQUEADA até lá.** A ordem passa a ser Épico 4 (b) → Épico 4 (c) → Épico 5 (c) |
| **Q5c.b** | **Só as preferências gerais agora.** As por turma e disciplina esperam a fatia (b) | Antecipar seria inventar dado que não tem onde morar |
| **Q5c.c** | **Ficha em tela aqui; PDF no Épico 11** | A paridade com a v2.0 se mantém no que se usa diariamente |

## Assumptions

1. **O schema já existe e muda pouco — mas muda.** As 177 linhas estão migradas desde o Épico 2,
   com os cinco `NOT NULL`, o status explícito e as duas colunas de antiguidade. Esta fatia
   **consome** o banco do Épico 1 e **não o redesenha**.
   ⚠️ **Correção de 10/09/2026**: a premissa dizia "não muda", e o `FR-032` a desmente. Fechar o
   recorte de escrita é `grant update` por coluna, e portanto **esta fatia tem migration** — com
   plano de reversão, teste negativo por perfil e tudo o que a Definition of Done exige de quem
   toca o banco.
   **Emenda registrada em 15/09/2026 (T003 — aprovada por Bernardo, é só redação)**: esta fatia tem **nove**
   migrations — `20260915052719` recorte de escrita do dado pessoal, `20260915053511` ordem de
   antiguidade, `20260915054204` obrigatórios e código, `20260915060809` autoria da sessão,
   `20260915084854` carga prevista, `20260915084857` código do vínculo e habilitações,
   `20260915091717` filtros de vínculo, `20260915140000` especialidade de militar novo e
   `20260915140100` exclusão sem histórico. *(decisão de Bernardo Villas Boas, 15/09/2026)*
2. **A RLS do Épico 1 governa quem vê o quê**, e o recorte de dado pessoal do Épico 3 continua
   valendo: identificação civil e residência são legíveis por três perfis.
3. **Nenhuma regra `RN-` é alterada.** Esta fatia é porte: reescreve na sintaxe nova preservando o
   comportamento, inclusive o que parecer estranho.
4. **A ordenação canônica é servida pelo banco**, e a função de domínio é pura e testável sem banco.
5. **Gráficos e componentes densos vêm do Épico 4.** Ver *Dependências* — é o ponto que mais pode
   atrasar esta fatia.
6. **Desempenho: medido, sem requisito** (CHK022) *(decisão de Bernardo Villas Boas, 15/09/2026)*. Não se cria requisito de tempo de
   resposta. Fica registrada, como ponto de partida para quem otimizar depois, a medição de 15/09/2026
   com a base real no stack local: a ficha leva **1,5 a 2,4 s** sozinha e **4,2 a 5,1 s** com quatro
   processos simultâneos; `vw_instrutor_carga_anual` custa **~700 ms** sob RLS, porque agrega todos os
   registros antes de filtrar o instrutor; `vw_instrutores` por código, ~290 ms; e
   `vw_instrutor_carga_prevista`, ~230 ms.

## Dependências

| Depende de | Estado |
|---|---|
| Épico 1 — schema, RLS, `instrutores` com os cinco `NOT NULL` | ✅ concluído |
| Épico 2 — as 177 linhas migradas | ✅ concluído |
| Épico 3 — sessão, perfil e recorte de PII | ✅ na `main` |
| Épico 4, fatia (a) — tokens e tema | ✅ na `main` |
| **Épico 4, fatia (b)** — `TabelaDensa`, `FiltroAvancado`, `BadgeStatus`, `NomeInstrutor`, `SeletorInstrutor`, gráficos | ✅ **concluída**, na `main` desde 11/09/2026 |
| **Épico 4, fatia (c)** — shell, navegação e **estado na URL** | ✅ **concluída**, na `main` desde 11/09/2026 |

**Correção registrada em 15/09/2026**: as duas linhas acima diziam ⬜ **NÃO EXISTE** — Q5c.a, o estado de 10/09/2026. As fatias (b) e (c) do Épico 4 foram mescladas na `main` em 11/09/2026, e a Q5c.a está satisfeita (research R-1). O registro do bloqueio abaixo fica como histórico. *(decisão de Bernardo Villas Boas, 15/09/2026)*

⚠️ **Medido em 10/09/2026**: `components/ciaara/` tem quatro arquivos, nenhum deles de domínio; a
biblioteca de gráficos e a de estado na URL **não estão instaladas**. O `FR-025`, o `FR-026` e o
`FR-028` dependem disso.

**Q5c.a — ✅ RESOLVIDA em 10/09/2026: esta fatia ESPERA as fatias (b) e (c) do Épico 4.**

⚠️ **Isso a torna BLOQUEADA, e a consequência é de sequência do projeto, não de escopo desta spec.**
O Design System entra inteiro antes: componentes densos, gráficos e estado na URL. Construir aqui
"só o que instrutores usa" faria o componente nascer moldado a uma tela só, e a fatia (b) do Épico 4
o reescreveria — retrabalho com a aparência de progresso.

**A ordem que fica valendo:** Épico 4 (b) → Épico 4 (c) → **Épico 5 (c)**.

## Fatias seguintes — registradas, não especificadas aqui

| Fatia | Conteúdo |
|---|---|
| **(a) Cursos e turmas** | CRUD; cartões por classificação; aba "Sobre o Curso" com grade curricular; regime de horário com **data de vigência** e histórico imutável; alertas do curso; janela real, sala e status de turma; seletor de turma reutilizável |
| **(b) Disciplinas** | CRUD com **navegação em cascata** curso → turma → disciplina, com tabela expansível; **período e instrutor por turma**; **rateio de CH prevista** em atribuição multidisciplinar, modo Dividido/Simultâneo, **soma exata sem sobra nem falta**; unicidade de código recusada **pelo banco**; sinalização de disciplina sem instrutor e de início em ≤ 30 dias |

⚠️ **Critério crítico da fatia (b)**: editar o período da disciplina na turma **T2 não altera** o da
**T1** do mesmo curso. É o defeito que a estrutura por turma existe para impedir.

## Fora de escopo

- **Ficha em PDF, rota de impressão e documentos oficiais** — Épico 11. **A ficha em tela entra
  aqui** (`FR-031`, decisão de 10/09/2026).
- **Preferências e restrições por turma e por disciplina** (`RF-INSTR-06.1`) — depois da fatia (b)
  (decisão de 10/09/2026). As **gerais** entram aqui.
- **Lançamento de aula** — Épico 6.
- **Cronograma** — Épico 7.
- **Papel titular/reserva** — decisão **LIQ-3** pendente. Não se decide aqui.
- **Cursos, turmas e disciplinas** — fatias (a) e (b) deste mesmo épico.
- **Alteração de qualquer regra `RN-`** — porte preserva comportamento.

## Regras que pareceram estranhas — listadas, não corrigidas

Conforme o pedido, e conforme a regra 1 do `CLAUDE.md`.

1. **A escala de antiguidade do documento 04 não cobre civis.** O `RN-ANT-02` vai de `CMG=1` a
   `MN=12` e para aí. O schema, porém, comenta que as categorias civis `SC` e `SCNS` recebem
   **peso 13**, citando um "achado residual da v2.0 §6.8". **O peso 13 não está no documento 04.**
   A regra escrita e a implementada divergem, e a implementada é mais completa — o que sugere que o
   documento é que está incompleto.
   ✅ **Resolvido para esta fatia em 10/09/2026**, no `FR-002`: os civis vêm depois de todos os
   militares. ⚠️ **O documento 04 continua sem essa linha**, e emendá-lo é decisão à parte.
2. **O `RN-ANT-02` diz que a coluna de antiguidade da v2.0 "não é migrada como campo funcional",
   e ela foi.** O texto afirma que ela fica só em `origem_migracao_v1` para rastreabilidade
   histórica. O schema tem `antiguidade_declarada` como coluna viva, com leitura numérica gerada
   ao lado, e o comentário registra a decisão de reaproveitá-la como **desempate**. Os dois podem
   ser conciliados — deixou de ser critério **primário** —, mas a frase do documento 04, lida ao
   pé da letra, contradiz o schema.
3. **A spec 014 da v2.0 e o `RN-ANT-02` descrevem escalas de tamanhos diferentes.** A spec 014 fala
   em *"domínio fechado de 11 valores conhecidos"* e lista `CMG, CF, CC, CT, 1ºTen, 2ºTen, SO,
   1ºSG, 2ºSG, 3ºSG, SC` — **sem `CB` e sem `MN`**, e com o civil em décimo primeiro. O `RN-ANT-02`
   lista **12**, terminando em `MN`, **sem civis**. A leitura que concilia é que os 11 da spec 014
   são os valores **observados na base**, não a escala normativa. **Não é contradição com o
   `FR-002`** — o civil continua vindo depois de todo militar presente —, mas quem ler a spec 014
   isolada vai achar que a escala tem 11 posições.
4. **O texto do seletor de habilitação diverge do formato padronizado de nome.** A spec 014 fixa
   `[Posto/Graduação] [Nome Completo]` para o menu de habilitação; o `RF-INSTR-15` fixa
   `P/G Especialidade Nome de Guerra` para **toda tela**. O `RF-INSTR-15` é posterior e mais
   abrangente, então **adotei o formato padronizado** e mantive da spec 014 apenas a regra de não
   exibir identificador técnico (`FR-027.3`). Registro porque é uma escolha entre dois textos
   escritos, não uma dedução.
   **Anotação registrada em 15/09/2026**: a citação do `RF-INSTR-15` neste item estava comprimida. O texto dele é `P/G Especialidade/Habilitação Nome Completo`, com o nome ou nomes de guerra em negrito; ver a emenda do `FR-019`. *(decisão de Bernardo Villas Boas, 15/09/2026)*
5. **O `RF-CRUD-02` foi `[ABSORVIDO PELA PLATAFORMA]` e isso muda o que se pode prometer.** Na v2.0
   uma coluna nova aparecia sozinha porque o cabeçalho era dinâmico. Aqui, coluna nova é migration
   mais tipo regenerado. O requisito continua na lista de cobertura do Épico 5, e **não é mais
   verificável como estava escrito**.
6. **O critério 9 do documento 06 não existe na numeração original.** O pedido cita "8" e "9" —
   cadastro incompleto recusado e CH nunca digitável —, e o documento 06 lista **sete** critérios
   para o Épico 5. Os dois são regra real (`RN-INST-03` e `RN-INST-04`); o que não existe é a
   numeração. Adotei-os como critério desta fatia e registro a divergência.
7. **O `RN-INST-03` do documento 04 lista cinco obrigatórios, e esta spec passou a ter quatro.**
   Registrado em 15/09/2026: especialidade/habilitação ficou opcional por emenda ao `FR-005` e ao
   `RN-INST-03` desta spec *(decisão de Bernardo Villas Boas, 15/09/2026)*, porque 15 militares da base real não têm o campo
   e não conseguiam salvar a ficha. O banco já aceitava o nulo desde o Épico 2. ⚠️ **O documento 04
   não foi alterado** — emendá-lo é decisão à parte, como no item 1.
   **Atualização registrada em 15/09/2026 (CHK008)**: a divergência **fechou**. A spec voltou a ter cinco
   obrigatórios, com a especialidade delimitada a militar e recusada em cadastro novo, e bate de novo com
   o documento 04, que não foi alterado. A delimitação fica registrada no `FR-005`. *(decisão de Bernardo Villas Boas, 15/09/2026)*
