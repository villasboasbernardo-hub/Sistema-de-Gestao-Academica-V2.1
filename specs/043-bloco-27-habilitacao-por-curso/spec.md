# Spec 043 — Bloco 27: habilitação por curso, e o cartão de instrutores

**Ramo:** `feat/habilitacao-por-curso` · **Aberta em:** 15/12/2026 · **Origem:** quatro pedidos de Bernardo Villas Boas,
15/12/2026, num PR só, por ordem dele.

## 1. Os pedidos

1. *"…existem várias disciplinas que se repetem pro mesmo curso variando conforme versões do currículo, isso não é
   interessante, mas entendo a diferenciação também, seria interessante não separar por currículo disciplinas que têm o
   mesmo nome, mas por curso."*
2. *"…se eu só selecionar um instrutor não precisa dividir a carga, ai pode ocultar isso, e o botão de gravar pode deixar
   só com ícone também, sem texto escrito."*
3. *"ao atualizar as disciplinas em que um instrutor é habilitado eu preciso dar um f5 na página para poder selecionar ele
   como instrutor para esta disciplina…"*
4. *"no campo de cadastro dos instrutores alguns campos que deveriam ser caixas de seleção estão como campos livres, como
   Escolaridade, Especialidade/habilitação."*

Nenhuma `RN-*` muda. **Sem migration**, sem pacote novo, nada escrito no remoto.

## 2. O que muda

| # | Requisito | Onde |
|---|---|---|
| **FR-001** | No painel de disciplinas do instrutor, as versões de currículo da mesma disciplina, **no mesmo curso**, são **uma linha**, com os currículos em texto discreto | `lib/dominio/habilitacao-por-curso.ts`, `PainelDeDisciplinas.tsx` |
| **FR-002** | «Mesma disciplina» é o mesmo curso e o mesmo nome, sem contar caixa, espaço sobrando e o ponto final. Cursos diferentes nunca se juntam; sigla nenhuma é traduzida | `chaveDoNome` |
| **FR-003** | Marcar a linha habilita em **todas** as versões; desmarcar tira de todas. Habilitado só em parte: a caixa fica no estado intermediário, a linha diz em qual currículo, e gravar sem mexer nela não muda nada | `marcaDoGrupo`, `alternarGrupo` |
| **FR-004** | A ficha do instrutor agrupa do mesmo jeito | `FichaEmLeitura.tsx` |
| **FR-005** | No cartão de instrutores da turma, *Como dividir a carga horária* só aparece a partir de **dois**; com um, ele leva a carga inteira (`RN-MAT-05`, caso 1), mesmo que se tenha digitado tempos antes de tirar o outro | `PainelDeInstrutores.tsx` |
| **FR-006** | O *Gravar* desse cartão é só ícone, com nome acessível e dica *Gravar* | `botao-de-icone.tsx` |
| **FR-007** | Gravar habilitação atualiza, **sem F5**, a lista de habilitados da ficha da turma, do DSA e do cronograma — na mesma aba e em outra aba aberta, sem perder o que está digitado | `lib/acoes/instrutor.ts`, `AtualizarAoHabilitar.tsx` |
| **FR-008** | No cadastro, **Escolaridade** (5 opções), **Categoria** (4) e **Especialidade/Habilitação** (59 siglas, `HN - Hidrografia e Navegação`: as 57 da v2.0 e 2 de 15/12/2026) são seleção, com as listas que Bernardo já tinha definido na v2.0 (spec herdada 016, `FR-018`, `FR-020`, `FR-023`). O valor antigo fora da lista continua à vista, com aviso, e só muda se alguém trocar | `lib/dominio/opcoes-do-cadastro-de-instrutor.ts`, `FormularioDeInstrutor.tsx` |
| **FR-009** | O cartão de instrutores nasce com a **divisão gravada** (tempos informados ou unidades de cada um), e gravar sem mexer não muda nada. Trocar o modo, ou voltar a um instrutor, vale de verdade. Quem está atribuído e **perdeu a habilitação** continua no cartão, marcado *sem habilitação*, até alguém tirar. Sem ler a divisão, a edição não se oferece | `app/(app)/disciplinas/consulta.ts`, `PainelDeInstrutores.tsx` |

### A causa do F5 (FR-007)

A lista de habilitados vem pronta do servidor, com a página; fechar e abrir o cartão não a relê. A Server Action da
habilitação revalidava só `/instrutores`, e a turma aberta em outra aba não tinha como saber. Agora a ação revalida
`/turmas` (ficha e DSA) e `/cronograma`, e o formulário avisa as outras abas pelo `BroadcastChannel` do navegador: cada uma
pede a própria página ao servidor (`router.refresh()`), com a RLS de sempre.

**Limite:** o aviso é entre abas do **mesmo navegador**. Habilitação gravada por outra pessoa, em outro computador, aparece
na próxima navegação.

## 3. Quem lê a habilitação, e o efeito em cada um

O dado não mudou de forma: `instrutor_disciplina` continua com uma linha por disciplina, e cada disciplina é de um currículo.
O que muda é quantas linhas um clique grava.

| Leitor | Efeito |
|---|---|
| DSA (lista de quem ministra e a conferência da ação) | Nenhuma regra muda; o habilitado pelo curso aparece na turma de qualquer currículo dele |
| Cronograma (designar no previsto) | Idem |
| Cartão de instrutores e TA fora do DSA, na ficha da turma | Idem |
| Ficha e lista do instrutor; `vw_instrutores`, `vw_instrutor_carga_prevista` | Números iguais; a ficha mostra uma linha por disciplina |
| RLS e `sincronizar_habilitacoes` | Intactas |

## 4. Decisões tomadas por padrão *(adotadas pela recomendação — Bernardo confere no fim)*

- **D-1:** o ponto final também não conta na comparação. Medido em 15/12/2026 na cópia local do remoto, sobre as 290
  disciplinas ativas de cursos ativos: só com caixa e espaço seriam 226 linhas; com o ponto, 189 (CAHO de 63 para 25,
  C-Ap-HN de 54 para 22). O currículo novo grafou os nomes com ponto.
- **D-2:** a habilitação parcial que já existe fica como está até alguém clicar (13 linhas na cópia de 15/12/2026, uma delas só por falta no currículo desativado, que não conta).
- **D-3:** o nome mostrado é o da versão mais nova.
- **D-4:** no currículo copiado de outro, a habilitação **já** é herdada (migration `20261103140512`). A disciplina criada à
  mão ou com nome novo não herda: `PEND-043-1`.
- **D-5:** a especialidade continua gravada no formato da base (`-HN` para praça, `(T)` para oficial); a lista mostra a
  sigla com o nome. Gravar sem mexer não muda uma letra.
- **D-7 (Bernardo, 15/12/2026):** *"NS é nível superior"*, e a reserva tem quatro opções: `RM1`, `RM1-T`, `RM2` e `RM2-T`.
  Entram `NS` e `RM1-T`; as outras três já eram da v2.0. A reserva é gravada entre parênteses em qualquer posto. **Nenhum
  dado é convertido**: `RM1-ME`, `RM1-MT`, `RM1-FR` e `RM1-HN` ficam como estão, com aviso, até a decisão (`PEND-043-4`).
- **D-8 (Bernardo, 15/12/2026):** `CA` é *Corpo da Armada* para oficial e *Caldeira* para praça. A caixa mostra o nome
  conforme o posto escolhido no mesmo formulário; sem oficial nem praça, mostra os dois, rotulados. A v2.0 dizia *Controle
  Aéreo* para praça (`PEND-043-6`).
- **D-6:** a lista fica em `lib/dominio/`, não em `config_listas`: passá-la para o banco, editável pelo Admin, pede migration
  (`PEND-043-4`). O servidor não recusa valor fora da lista, senão a ficha com valor antigo deixaria de salvar.

### Valores fora da lista, medidos em 15/12/2026 na cópia local do remoto (183 instrutores)

| Campo | Fora da lista |
|---|---|
| Escolaridade | nenhum (148 sem valor) |
| Categoria | *Militar* (2) |
| Especialidade/Habilitação | *(RM1-ME)*, *(RM1-MT)*, *(RM1-FR)* e *(RM1-HN)* (1 cada); 14 sem valor |

Continuam livres, porque nenhuma lista foi definida para eles: Organização militar, Departamento/Divisão, Área de
conhecimento, Formação, Última avaliação de desempenho e Órgão emissor (`PEND-043-5`).

## 5. Critérios de sucesso

- **SC-1:** disciplina em dois currículos do mesmo curso: uma linha; marcar e gravar deixa os dois vínculos ativos.
- **SC-2:** com um instrutor o cartão não pergunta a divisão e grava a carga inteira; com dois, pergunta.
- **SC-3:** com a turma aberta numa aba e a habilitação gravada em outra, a lista do cartão muda sem recarregar.
- **SC-6:** tirar um de dois que dividiam por unidade grava, e o que fica recebe a carga inteira.
- **SC-5:** depois de gravar, cada seleção mostra o que foi gravado; depois de uma recusa, nada do que foi preenchido some.
- **SC-4:** a ficha com especialidade fora da lista grava outro campo sem perdê-la.

## 6. Fora do bloco

Registrado no plano, Bloco 27 (`PEND-043-1` a `PEND-043-5`).
