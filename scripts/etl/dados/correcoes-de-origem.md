# Correções de origem

Correções feitas **na planilha da v2.0**, pelo responsável pelo dado, **antes** da carga no remoto.
O ETL transporta o valor corrigido fielmente; **este arquivo é o que distingue correção de aparição**:
daqui a seis meses, um valor que "apareceu" entre duas extrações só tem explicação se estiver aqui.

**Regras** *(decisão de Bernardo Villas Boas, 22/09/2026)*:

- **Corrige quem consegue nomear a origem da resposta; deixa vazio quem só tem palpite.** O vazio
  continua amparado pela catraca.
- **A máquina não infere.** Nenhuma linha deste arquivo é escrita pelo ETL nem por script: quem corrige
  é o responsável, na planilha, e registra aqui.
- **A janela tem prazo.** Corrigir na planilha **antes** da carga no remoto não custa nada. **Depois**
  dela, a mesma correção exige a tela de turma ou de curso, que é do PR 2 da spec 009.
- ⚠️ **O repositório é público.** Instrutor e usuário entram **só pelo código**, nunca pelo nome.

## Correções aplicadas pela carga

⚠️ **ESTA TABELA É LIDA PELA CARGA** (`scripts/etl/correcoes.py`), **depois** de o retrato fiel
estar escrito. A extração e o `bruto/v20/` **não mudam**: eles continuam fiéis à cópia datada de
20/08/2026, e a correção é uma **camada à parte**, aplicada por cima, com rastro.

**Como a carga a trata, e por que assim:**

- **`De` é conferido antes de escrever.** A correção só se aplica à linha cuja coluna está
  **exatamente** no valor declarado em `De` — `(vazio)` significa nulo ou vazio.
- ⚠️ **Correção que não acha o `De` que declara corrigir ABORTA a carga, nomeando a linha deste
  arquivo.** Ela virou **no-op**, e no-op silencioso é o pior desfecho: significa que a origem
  mudou (alguém corrigiu na planilha, ou o valor virou outro) e ninguém ficou sabendo. **Correção
  podre tem de gritar.** Quando isso acontecer, o conserto é **apagar a linha daqui** se a origem
  já está certa, ou **reescrevê-la** com o `De` novo — nunca reaplicar às cegas.
- **Cada aplicação vira um evento `corrigido` em `migracao_log`**, com o valor antes, o depois e o
  número da linha deste arquivo, porque a regra 5 do `CLAUDE.md` não admite reescrita silenciosa.

| Data | Tabela | Registro | Coluna | De | Para | Origem |
|---|---|---|---|---|---|---|
| 22/09/2026 | turmas | C-Ap-HN 2026 | sala_alocada | Sala 02 | Sala 01 | conhecimento do responsável |
| 22/09/2026 | cursos | C-ApA-PCN-PR-EAD | modalidade | semipresencial | ead | conhecimento do responsável |
| 22/09/2026 | cursos | CAHO | modalidade | (vazio) | presencial | conhecimento do responsável |
| 22/09/2026 | cursos | C-Ap-HN | modalidade | (vazio) | presencial | conhecimento do responsável |
| 22/09/2026 | cursos | C-Espc-HN | modalidade | (vazio) | presencial | conhecimento do responsável |
| 22/09/2026 | cursos | C-Exp-Ag-Mag | modalidade | (vazio) | presencial | conhecimento do responsável |
| 22/09/2026 | cursos | C-Exp-BATI | modalidade | (vazio) | presencial | conhecimento do responsável |
| 22/09/2026 | cursos | C-Exp-Obs-ME | modalidade | (vazio) | presencial | conhecimento do responsável |
| 22/09/2026 | cursos | C-Esp-ALH | modalidade | (vazio) | presencial | conhecimento do responsável |
| 22/09/2026 | cursos | C-Esp-ME | modalidade | (vazio) | presencial | conhecimento do responsável |
| 22/09/2026 | cursos | EST-QF-APOC | modalidade | (vazio) | presencial | conhecimento do responsável |
| 22/09/2026 | cursos | EST-QF-APHID | modalidade | (vazio) | presencial | conhecimento do responsável |
| 22/09/2026 | cursos | EST-QF-EM2040PHS | modalidade | (vazio) | presencial | conhecimento do responsável |
| 22/09/2026 | cursos | EST-QF-PGRS100 | modalidade | (vazio) | presencial | conhecimento do responsável |
| 22/09/2026 | cursos | EST-QF-MAREFLU | modalidade | (vazio) | presencial | conhecimento do responsável |
| 25/09/2026 | disciplinas | 53 - C-Ap-FR - XIII | modo_atribuicao_padrao | dividido | simultaneo | RN-MAT-05 + decisão Q-02 de Bernardo Villas Boas, 24/09/2026 |
| 25/09/2026 | disciplinas | 41 - C-Ap-HN - XVIII | modo_atribuicao_padrao | dividido | simultaneo | RN-MAT-05 + decisão Q-02 de Bernardo Villas Boas, 24/09/2026 |
| 25/09/2026 | disciplinas | 20 - CAHO - XVIII | modo_atribuicao_padrao | dividido | simultaneo | RN-MAT-05 + decisão Q-02 de Bernardo Villas Boas, 24/09/2026 |
| 10/12/2026 | disciplinas | 20 - CAHO - XVIII | nome_disciplina | LEVANTAMENTO HIDROGRÁFICO DE  DE CURSO. | LEVANTAMENTO HIDROGRÁFICO DE FIM DE CURSO. | currículos da DEnsM (TC-018, spec 037; ordem de Bernardo Villas Boas, 10/12/2026) |
| 10/12/2026 | disciplinas | 41 - C-Ap-HN - XVIII | nome_disciplina | LEVANTAMENTO HIDROGRÁFICO DE  DE CURSO. | LEVANTAMENTO HIDROGRÁFICO DE FIM DE CURSO. | currículos da DEnsM (TC-018, spec 037; ordem de Bernardo Villas Boas, 10/12/2026) |
| 10/12/2026 | disciplinas | 53 - C-Ap-FR - XIII | nome_disciplina | PRÁTICA DE  DE CURSO EM MANUTENÇÃO DE AUXÍLIOS À NAVEGAÇÃO. | PRÁTICA DE FIM DE CURSO EM MANUTENÇÃO DE AUXÍLIOS À NAVEGAÇÃO. | currículos da DEnsM (TC-018, spec 037; ordem de Bernardo Villas Boas, 10/12/2026) |
| 10/12/2026 | disciplinas | 82 - C-Espc-FR - MBFCFR-017 | nome_disciplina | MANUTENÇÃO DE AUXÍLIOS À NAVEGAÇÃO DE  DE CURSO. | MANUTENÇÃO DE AUXÍLIOS À NAVEGAÇÃO DE FIM DE CURSO. | currículos da DEnsM (TC-018, spec 037; ordem de Bernardo Villas Boas, 10/12/2026) |
| 10/12/2026 | disciplinas | 132 - C-ApA-PCN-PR-EAD - PCN-PR-VII-EAD | nome_disciplina | PROJETO DE  DE CURSO. | PROJETO DE FIM DE CURSO. | currículos da DEnsM (TC-018, spec 037; ordem de Bernardo Villas Boas, 10/12/2026) |
| 10/12/2026 | disciplinas | 149 - C-ApA-OcOp-PR-SP - X | nome_disciplina | TRABALHO DE  DE CURSO. | TRABALHO DE FIM DE CURSO. | currículos da DEnsM (TC-018, spec 037; ordem de Bernardo Villas Boas, 10/12/2026) |
| 10/12/2026 | avaliacoes_planejadas | AVP-0018 | nome_disciplina | Levantamento Hidroceanográfico de  de Curso (LHFC) | Levantamento Hidroceanográfico de Fim de Curso (LHFC) | currículos da DEnsM (TC-018, spec 037; ordem de Bernardo Villas Boas, 10/12/2026) |
| 10/12/2026 | avaliacoes_planejadas | AVP-0039 | nome_disciplina | Levantamento Hidrográfico de  de Curso | Levantamento Hidrográfico de Fim de Curso | currículos da DEnsM (TC-018, spec 037; ordem de Bernardo Villas Boas, 10/12/2026) |
| 10/12/2026 | avaliacoes_planejadas | AVP-0052 | nome_disciplina | Prática de  de Curso | Prática de Fim de Curso | currículos da DEnsM (TC-018, spec 037; ordem de Bernardo Villas Boas, 10/12/2026) |
| 10/12/2026 | avaliacoes_planejadas | AVP-0079 | nome_disciplina | Manutenção de  de Curso | Manutenção de Fim de Curso | currículos da DEnsM (TC-018, spec 037; ordem de Bernardo Villas Boas, 10/12/2026) |
| 10/12/2026 | avaliacoes_planejadas | AVP-0103 | descricao_instrumentos | Provas Eletrônicas (PE) em cada disciplina; Trabalho de  de Curso avaliado pelo tutor. | Provas Eletrônicas (PE) em cada disciplina; Trabalho de Fim de Curso avaliado pelo tutor. | currículos da DEnsM (TC-018, spec 037; ordem de Bernardo Villas Boas, 10/12/2026) |

**29 correções** desde 10/12/2026 — as 11 de «FIM» que a planilha da v2.0 perdeu (TC-018, spec 037; a mesma
correção vai ao banco já carregado pela migration `20261210045210_fim_de_curso_no_nome.sql`: dois caminhos, um texto).
Até 25/09/2026 eram **15 correções: 1 de sala, 1 de modalidade divergente e 13 de modalidade que a v2.0 deixou em
branco.** As outras 10 modalidades da lista de 22/09/2026 **conferem com o que já está gravado** e
por isso **não** entram aqui — correção que não corrige nada é exatamente o que a regra acima
recusa.

## Modalidade dos 24 cursos — informada pelo responsável em 22/09/2026

**Lista autoritativa, dita por Bernardo Villas Boas.** Ela resolve os **13 vazios** que a catraca
amparava e corrige **1 divergência**. Mapeamento para o domínio do banco: `Presencial` → `presencial`,
`Semipresencial` → `semipresencial`, `EAD` → `ead`.

| Curso | Informado | Estava gravado | Situação |
|---|---|---|---|
| `CAHO` | Presencial | (vazio) | preenche |
| `C-Ap-HN` | Presencial | (vazio) | preenche |
| `C-Ap-FR` | Presencial | presencial | confere |
| `C-Espc-HN` | Presencial | (vazio) | preenche |
| `C-Espc-FR` | Presencial | presencial | confere |
| `C-Exp-Ag-Mag` | Presencial | (vazio) | preenche |
| `C-Exp-BATI` | Presencial | (vazio) | preenche |
| `C-Exp-MetocOf` | Presencial | presencial | confere |
| `C-Exp-Metoc-OF-SP` | Semipresencial | semipresencial | confere |
| `C-Exp-Obs-ME` | Presencial | (vazio) | preenche |
| `C-Esp-ALH` | Presencial | (vazio) | preenche |
| `C-Esp-ME` | Presencial | (vazio) | preenche |
| `C-Esp-OpAP` | Presencial | presencial | confere |
| `C-ApA-AuxNav-PR-SP` | Semipresencial | semipresencial | confere |
| **`C-ApA-PCN-PR-EAD`** | **EAD** | **semipresencial** | ⚠️ **DIVERGE** |
| `C-ApA-PrevMe-PR-EAD` | EAD | ead | confere |
| `C-ApA-OcOp-PR-SP` | Semipresencial | semipresencial | confere |
| `EST-QF-APOC` | Presencial | (vazio) | preenche |
| `EST-QF-APHID` | Presencial | (vazio) | preenche |
| `EST-QF-PROC-MF-EAD` | EAD | ead | confere |
| `EST-QF-EM2040PHS` | Presencial | (vazio) | preenche |
| `EST-QF-PGRS100` | Presencial | (vazio) | preenche |
| `EST-QF-NAVFLU-EAD` | EAD | ead | confere |
| `EST-QF-MAREFLU` | Presencial | (vazio) | preenche |

**13 preenchem · 10 conferem · 1 diverge.** Nenhum curso da base ficou fora da lista.

⚠️ **A divergência tem origem conhecida, e não é erro de digitação de ninguém.** A célula da planilha
traz o texto **`A Distância (EAD / Presencial)`**, e o de-para do ETL o lê como `semipresencial` —
*"o próprio texto diz que tem as duas pontas"* (`scripts/etl/mapa.py`). O responsável informa **EAD**.
Enquanto a célula disser isso, **toda carga futura vai gravar `semipresencial` de novo**.

### O que precisa mudar, e onde

**Aba `Cad_Cursos`, coluna `Modalidade`, na planilha da v2.0.** É o único lugar que sobrevive à
próxima extração: o banco é reescrito a cada carga, e o `dados/bruto/v20/` é regerado pela extração.

⚠️ **E há um degrau a mais:** a extração **não lê a planilha viva** — ela lê a cópia local
`Banco de dados CIAARA-11 v2.0.xlsx`, salva em **20/08/2026 22:21** (decisão de 08/09/2026, que tirou
a rede do caminho). Corrigir a planilha viva **não muda a cópia**; a correção só chega quando uma
**nova cópia datada** for salva no lugar dela — o que é o procedimento do corte, e é ação do
responsável. Editar a cópia atual seria adulterar o retrato imutável que o `FR-008` exige.

**Palavras aceitas na célula, exatamente:** `Presencial`, `Semipresencial`, `EAD` (e `A Distância`,
que o de-para já traduz). ⚠️ **`Semi-Presencial`, com hífen, NÃO é aceita para curso** — o de-para a
traduz só para *turma*. Erro de grafia **não passa calado**: a verificação prévia da carga aborta
nomeando o valor sem destino, antes de qualquer escrita.

## Pendentes de decisão de Bernardo — levantados, **não** corrigidos

Concentração desse tamanho sugere **falha de preenchimento na origem**, e não ausência legítima. Ficam
aqui até ele decidir; **nada foi preenchido** *(levantado em 22/09/2026)*.

| Onde | O que | Efeito enquanto estiver assim |
|---|---|---|
| Turma `C-Esp-ME 2026` | **172 de 173** aulas sem instrutor — as demais 1.393 aulas da base têm | Essas aulas não contam na carga de nenhum instrutor. A reconciliação do ETL informa (U-02) e não bloqueia |
| Turma `C-Ap-HN 2026` | **52** aulas sem tempos consumidos, todas de aula teórica | Ficam fora da carga executada da turma: o progresso dela no Início sai menor do que foi dado |

---

⚠️ **O retrato local ainda não tem as correções.** `bruto/v20/` foi extraído em 08/09/2026, e nele a
`C-Ap-HN 2026` está em `Sala 02`. Cada correção chega na próxima extração da planilha.

> ### ⚠️ As três de 25/09/2026 existem em DOIS lugares, e não é descuido
>
> A `RN-MAT-05` nomeia três práticas de fim de curso que deveriam estar em modo `simultaneo`, e o
> ETL **nunca as marcou** — medido em 24/09/2026: **0 de 175**. Bernardo decidiu marcá-las (Q-02),
> identificando-as **pelo código**, porque a regra proíbe inferir pelo nome e o nome destas três
> perdeu a palavra *"FIM"* na origem.
>
> A marcação precisa alcançar **dois caminhos diferentes**, e por isso está nos dois:
>
> - **aqui**, para a carga do ETL — que roda contra um banco recém-resetado, onde a migration da
>   fatia (b) já passou **antes de existir disciplina alguma** e por isso não marcou nada;
> - na migration `20260925135048_aposentar_colunas_de_atribuicao.sql`, para o **banco remoto**,
>   que já tem as 175 linhas carregadas e onde o ETL **não roda** (VIRADA-1).
>
> As duas são **idempotentes** e não colidem: no fluxo local a migration é no-op (base vazia) e a
> correção aplica; no remoto a migration aplica e o ETL não passa. ⚠️ **Mudar uma sem a outra faz
> local e remoto divergirem em silêncio** — se um dia o modo de uma delas mudar, muda nos dois.
