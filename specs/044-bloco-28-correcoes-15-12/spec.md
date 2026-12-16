# Spec 044 — Bloco 28: dezoito correções de 15/12/2026

**Ramo:** `feat/BLOCO-28-correcoes-15-12` (a `main` em `e465205` com os ramos dos PRs 124, 125 e 123) · **Aberta em:**
15/12/2026 · **Fluxo:** `/desenvolver` (um bloco = uma spec = um PR) · **Origem:** pedidos de Bernardo Villas Boas, 15/12/2026.

O desenho das migrations, com o efeito medido e a reversão, está em [`banco.md`](banco.md) (portão 9.4).

## 1. Os pedidos

| Item | O que muda | Fase |
|---|---|---|
| 1 | **FR-001.** O alerta de faixa semanal de CH docente é desligável e nasce desligado | 1 |
| 2 | **FR-002.** Operador e Ajudante da Adm. Acadêmica param o dia de todas as turmas, e desfazem | 1 |
| 3 | **FR-003.** Toda escrita no cronograma leva o período à página da turma; o botão «Levar» sai | 1 |
| 4 | Explicação do aviso de divergência a Bernardo — **da sessão principal**; o §4 traz o que resta do aviso | — |
| 5 | **FR-005.** Editam o cronograma: Admin, Encarregado e Ajudante da Adm. Acadêmica | 1 |
| 6 | **FR-006.** O período começa no primeiro dia útil da primeira semana | 1 |
| 7 | **FR-007.** A habilitação mostra só disciplina e curso, agrupada por curso | 2 |
| 8 | **FR-008.** O agrupamento vale para todos os cursos, com a igualdade de nome mais tolerante | 2 |
| 9 | Grafia das disciplinas — **da sessão principal**; nada aqui depende dela | — |
| 10 | **FR-010.** O Operador edita a ficha do instrutor, sem alcançar o dado pessoal | 3 |
| 11 | **FR-011.** Administração: a tabela de permissões por perfil passa a ser editável pelo Admin | 4 |
| 12 | **FR-012.** Categorias e especialidades do cadastro de instrutor | 3 |
| 13 | **FR-013.** OM por seleção, com «Outra» | 3 |
| 14 | **FR-014.** Preferências e restrições em grade de segunda a sexta × manhã/tarde | 3 |
| 15 | **FR-015.** A sigla do instrutor montada num lugar só; a reserva em campo separado | 3 |
| 16 | **FR-016.** Habilitar um instrutor a partir da turma | 2 |
| 17 | **FR-017.** Currículo novo do mesmo curso herda as habilitações | 2 |
| 18 | Nomes — **da sessão principal** | — |

**FR-000 (todas as telas).** Sem as migrations deste bloco, toda tela abre e grava o que já gravava (`RN-DEG-01`).

## 2. O que esta ordem substitui

| Antes | Agora |
|---|---|
| Spec 040, D-3: só quem edita o calendário para todas as turmas (`PEND-040-5`) | item 2 |
| Spec 042, Q-1: só o Admin digita os tempos do cronograma | item 5 |
| Spec 042, Q-2 e D-2: o período começa na segunda, mesmo em feriado | item 6 (só o início; a sexta fica) |
| Spec 042, Q-3, FR-006 e D-9: a diferença se resolve pelo botão, e a edição só muda a ponta que mudou | item 3 |
| Spec 043: só o ponto final é tolerado no nome | item 8 |
| `PEND-043-1`: currículo novo não herda habilitação | item 17 |

Nenhuma `RN-*` do documento 04 muda. A faixa de CH docente é a mesma (`RN-2027-06`); só o alerta se desliga.

## 3. Decisões adotadas por padrão *(Bernardo confere no fim)*

### Fase 1

- **D-1 (item 1).** O parâmetro é `instrutores.alerta_de_faixa_semanal`, booleano e operacional, em `config_parametros`. Ausente,
  inativo ou com valor estranho = desligado. O interruptor fica em **Administração › Alertas**. Não há migration: quem grava é a
  RLS que já existe. Ligar e desligar vale para todos, e não por pessoa.
- **D-2 (item 1).** A ficha do instrutor continua mostrando a carga e a faixa; some só o alerta. O sino e a página de Avisos idem.
- **D-3 (item 2).** Não se concede `calendario`: ela abriria editar e desativar qualquer feriado, as janelas de curso e a
  exclusão de linha do calendário. Nasce o recurso `licenca_de_todas_as_turmas`, com `criar` (parar) e `editar` (desfazer), para
  Admin, Encarregado, Ajudante e Operador. Os perfis de EAD não, e o escopo EAD o nega mesmo se alguém o ligar.
- **D-4 (item 2).** Quem só tem essa permissão desfaz **licença** (LP, LA, RC, PF) de todas as turmas, dele ou de outro. Feriado
  (FR ou linha sem tipo) e linha de turmas escolhidas continuam de quem edita o calendário.
- **D-5 (item 2).** O Operador com recorte de cursos que não seja EAD também para todas: a ordem diz «todas as turmas». No
  Calendário, «Todas as turmas» abre **desmarcado** para Operador e Ajudante: parar o curso inteiro é escolha, e não padrão.
- **D-6 (item 3).** O cronograma manda. A escrita sincroniza por inteiro a disciplina tocada, e também a que deixou de bater por
  causa daquela escrita (uma semana especial retirada, por exemplo). A data digitada no meio da semana fica se a semana for a
  mesma (D-3 da spec 042).
- **D-7 (item 3).** Primeira célula de uma disciplina que tem período na ficha e nenhuma semana no cronograma: se a semana está
  no período, o resto do período é realçado com 0, e nada encolhe. Se está fora, valem as semanas do cronograma.
- **D-8 (item 3).** Apagar a última semana de uma disciplina, ou excluir o cronograma, não apaga o período da ficha.
- **D-9 (item 5). Bernardo confere.** `cronograma:editar` para Encarregado e Ajudante da Adm. Acadêmica. A mesma permissão também
  abre criar, copiar e excluir cronograma e alocar salas; a lista inteira está no §5.
- **D-10 (item 6).** Dia útil é de segunda a sexta sem linha ativa do calendário, de dia inteiro, que alcance a turma. Licença de
  uma turma só (`dias_parados`) **não** desloca o início: é ocorrência da turma, e não calendário.
- **D-11 (item 6).** Semana inteira sem dia útil: o início fica como era, na segunda ou no início da turma.
- **D-12 (item 6).** O aviso compara semanas, e não dias. A ficha que já está na segunda-feira de feriado não vira divergência; a
  data passa ao dia útil na próxima escrita do cronograma daquela disciplina, ou na carga única.

### Fase 2

- **D-13 (itens 8 e 17).** A igualdade de nome é uma função só, com a mesma lista de casos em TypeScript e em SQL. Não usa
  `linhagem_id`. Número e algarismo romano são sempre significativos. Erro de digitação só junta dois nomes que nunca estão juntos
  num currículo. A regra e o que ela juntou estão no `banco.md`, §3.1.
- **D-14 (item 16).** A permissão própria é `habilitacao_pela_turma:criar`, conferida por RPC que também exige alcançar a turma e
  habilita em todos os currículos do curso, na mesma transação da designação. Quem já está na turma fica como está.
- **D-21 (item 16).** O perfil de EAD não habilita pela turma EAD de curso que também tem turma presencial: a habilitação valeria
  para ela. É a regra de escrita do Bloco 25, e a tela diz a quem pedir.
- **D-22 (item 16).** Com mudança ainda não gravada no cartão, a opção espera: habilitar grava na hora, e o digitado se perderia.
- **D-23 (item 7).** A linha habilitada só em parte continua avisando, sem dizer o currículo: «só em parte das turmas do curso».
- **D-15 (item 17).** A herança acontece no nascimento da disciplina (à mão ou por cópia) e soma: não tira habilitação de ninguém.
  Renomear uma disciplina depois não herda. Currículo desativado não passa habilitação.

### Fases 3 e 4 *(a confirmar na implementação)*

- **D-16 (item 10).** Só a linha `instrutores:editar` do Operador muda. O dado pessoal continua na função que confere o perfil.
- **D-17 (item 12).** «SCNS» é trocado por «Servidor Civil» no dado; o código lê os dois enquanto a migration não entrar.
- **D-18 (item 15).** A reserva ganha coluna própria e opcional (RM1, RM2, RM3, T, e RM1/RM2/RM3 com T). `regime_trabalho` não
  entra nisso.
- **D-19 (item 14).** A grade é guardada em coluna estruturada; a coluna `preferencia` fica como está.
- **D-20 (item 11).** A célula que o banco não consulta, ou que o escopo nega, aparece travada e com o motivo. Ligar criar,
  editar, excluir ou arquivar liga também visualizar; desligar visualizar desliga as outras.

## 4. O que resta do aviso «período diferente na página da turma» *(insumo do item 4)*

O aviso fica no editor do Previsto, só informa e não tem botão. Ele aparece quando:

1. a diferença é **anterior** a este bloco e ninguém gravou nada naquela disciplina desde então (a carga única de `banco.md` §4
   resolve todas);
2. alguém **sem** permissão no cronograma (o Operador, por exemplo) mudou o período na página da turma;
3. as **datas da turma** mudaram depois (D-7 da spec 042);
4. o período não pôde ser gravado na hora — a mensagem da edição já diz isso.

Nos quatro casos, gravar qualquer célula daquela disciplina, até com o mesmo número, acerta a diferença a favor do cronograma. Gravar o período na página
da turma, com permissão nos dois, acerta a favor da página da turma. O outro aviso, das disciplinas com período e **nenhuma**
semana aqui, continua, com o botão «Realçar as semanas».

## 5. O que `cronograma:editar` abre, além de digitar os tempos

Criar, copiar e excluir (logicamente) o cronograma de uma turma; criar, dividir, juntar e retirar linhas; as semanas especiais; a
**alocação de sala**; e, no banco, ler e gravar os registros da importação (`cronograma_importacoes`, `cronograma_pendencias`) —
não há tela de importação (D-E1 da spec 035). Escolher o instrutor de uma linha usa a permissão da ficha da turma, que os dois
perfis já têm.

## 6. Critérios de sucesso

- **SC-1:** base sem o parâmetro: nenhum alerta de faixa na ficha, nos Avisos e no sino. Ligado, volta o que existia.
- **SC-2:** com sessão real, o Operador para o dia de todas e desfaz; não cria feriado, não edita feriado e não exclui linha.
  Operador e Encarregado de EAD recebem `42501`.
- **SC-3:** gravar qualquer célula, inclusive a do meio, deixa a ficha batendo com as semanas, sem clique a mais.
- **SC-4:** com sessão real, Encarregado e Ajudante gravam célula; Operador e os perfis de EAD recebem `42501`.
- **SC-5:** primeira semana com a segunda-feira feriado: o início é a terça. A ficha na segunda não aparece no aviso.
- **SC-6:** sem as migrations, as telas tocadas abrem e gravam o que gravavam.

## 7. Fora do bloco

Os itens 4, 9 e 18; a importação do cronograma pela tela; e qualquer escrita no remoto.
