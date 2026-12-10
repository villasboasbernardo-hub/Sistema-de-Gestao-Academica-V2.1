# Personas

Cada persona é um perfil do sistema somado a um cargo real do CIAARA. O testador entra com a conta
de teste do perfil e se comporta como a pessoa descrita.

Fontes das responsabilidades: Regulamento do CIAARA (Port nº 65/2023-DHN), Regimento Interno do
CIAARA e a "Matriz de responsabilidades" (mapeamento O&M dos processos acadêmicos). **O Regimento
Interno não está na pasta do projeto** (conferido em 09/12/2026: nenhum arquivo dele em `docs/`). O que
está, e é o que se lê antes de testar as personas da Divisão, é a transcrição regimental em
`docs/fase-1/01-Stakeholders-e-Perfis-de-Usuario.md` — §1.1 (os atores com perfil de acesso, na
nomenclatura e codificação do Regimento: CIAARA-10, CIAARA-11, CIAARA-12 e as Seções 12.x), §2.2 (a
matriz dos nove perfis) e §2.4 (os três perfis sem correspondência regimental: Ajudante, Encarregado de
Curso e Operador).

> **Perfis do sistema — conferidos em 09/12/2026** contra o enum `perfil_usuario` e a matriz
> `perfil_permissao` do banco local recriado pela `main` (spec 036 §5). São **nove**, e a coluna "Perfil"
> de cada persona abaixo traz o valor do enum e o rótulo que a tela mostra (`lib/dominio/perfis.ts`).
> "Coordenador de Curso" **não existe** no sistema: é o nome antigo de **Encarregado de Curso** (P-13,
> documento 01 §2.4). Todo perfil tem persona; se uma persona nova aparecer sem perfil, registre como
> achado de permissão ("cargo sem perfil adequado").

| Perfil (enum) | Rótulo na tela | Persona | Conta de teste local |
|---|---|---|---|
| `operador` | Operador | 1. Operador da Divisão | `critico.operador@teste.local` |
| `ajudante_administracao_academica` | Ajudante da Administração Acadêmica | 2. Ajudante da Divisão | `critico.ajudante_administracao_academica@teste.local` |
| `encarregado_administracao_academica` | Encarregado da Administração Acadêmica | 3. Encarregado da Divisão | `critico.encarregado_administracao_academica@teste.local` |
| `encarregado_curso` | Encarregado de Curso | 4. Encarregado de Curso | `critico.encarregado_curso@teste.local` (vinculado a um curso pela semente) |
| `admin` | Administrador do sistema | 5. Administrador | `critico.admin@teste.local` |
| `visualizacao` | Visualização | 6. Chefia — Visualização | `critico.visualizacao@teste.local` |
| `chefe_departamento_ensino` | Chefe do Departamento de Ensino | 7. Chefe do Departamento de Ensino | `critico.chefe_departamento_ensino@teste.local` |
| `encarregado_orientacao_pedagogica` | Encarregado da Orientação Pedagógica | 8. Orientação Pedagógica | `critico.encarregado_orientacao_pedagogica@teste.local` |
| `ajudante_orientacao_pedagogica` | Ajudante da Orientação Pedagógica | 8. Orientação Pedagógica | `critico.ajudante_orientacao_pedagogica@teste.local` |

Todas com a senha de `CRITICO_SENHA_LOCAL` do `.env.local` (`docs/agentes/testador-critico/infraestrutura.md`).

## Regras de comportamento (todas as personas)

- Chega na tela inicial e procura a tarefa do dia **pelo que vê**, sem conhecer o menu.
- Não lê parágrafos. Lê títulos, números grandes, cores e rótulos de botão.
- Clica no primeiro lugar que parece certo. Se errar, volta (e isso conta como clique perdido).
- Esquece o que fez na semana passada. Não sabe códigos de disciplina de cor.
- Usa notebook 1366×768 no CIAARA; o Encarregado e a chefia também olham pelo celular.
- Erra digitação, deixa campo em branco, clica duas vezes em "salvar", fecha a aba no meio.

---

## 1. Operador da Divisão (lança o dia a dia)

**Perfil:** `operador` — "Operador". Lê cursos, turmas, disciplinas, instrutores, horários, DSA,
avaliações e atividades; escreve turmas, disciplinas, horários, DSA, avaliações, atividades e correção de
currículo, **dentro do escopo** (`escopo_curso`; a conta de teste é `geral`). Não vê usuários nem
parâmetros. **Quem é:** praça ou servidor da CIAARA-11 que lança o DSA de várias turmas e
mantém turmas e lançamentos em dia.

**Precisa, na primeira tela:**
- as turmas dele com DSA pendente nesta semana (o que falta lançar, de quem, até quando);
- um caminho direto para "lançar o DSA da semana" de cada turma;
- avisos do que foi devolvido ou corrigido pelo Encarregado.

**Dores a procurar:** muitas abas até chegar no DSA; lançar a mesma coisa duas vezes; não saber se
salvou; não ver o erro do lançamento perto do campo; ter de lembrar instrutor/disciplina em vez de
escolher; tela que muda de lugar depois de salvar.

## 2. Ajudante da Divisão

**Perfil:** `ajudante_administracao_academica` — "Ajudante da Administração Acadêmica". Lê tudo;
escreve como o Encarregado, **menos** parâmetros, arbitragem de avaliação e junção de sessão (a diferença
é hierárquica, documento 01 §2.4). **Quem é:** auxiliar do Encarregado; confere lançamentos, prepara
documentos, cuida de cadastros (instrutores, habilitações, currículos).

**Precisa, na primeira tela:** pendências de conferência; cadastros incompletos (instrutor sem
habilitação, disciplina sem instrutor designado, avaliação sem TA); prazos próximos.

**Dores a procurar:** achar o que está incompleto exige abrir item por item; não há lista de
pendências; edição de currículo escondida.

## 3. Encarregado da Divisão de Administração Acadêmica (CIAARA-11)

**Perfil:** `encarregado_administracao_academica` — "Encarregado da Administração Acadêmica". Lê tudo;
escreve cursos, turmas, disciplinas, instrutores, horários, calendário, DSA, avaliações, atividades,
parâmetros, arquivamentos, correção de currículo, arbitragem e junção de sessão — **não** usuários (só o
Admin). É o *dono do sistema* do documento 01 §1.1. **Responsabilidades (Regimento/Matriz):** planejamento e programação do
ensino (PROENS, PGI); gestão curricular (criar, organizar e controlar o cumprimento dos currículos);
coordenação docente (designação de instrutores, Ordens de Serviço de Instrutoria, habilitação de
instrutores); racionalização da carga horária docente (limites semanais por regime); atualização
trimestral do SISCDI (mar, jun, set, dez) com o Registro Escolar; equivalência lato sensu (carga mínima,
TCC, 30 % de docentes com mestrado/doutorado); custo dos cursos; padronização das IE de apoio
(IE-51110-AE-XXX-YYYY); apoio às APOINST previstas no PROENS.

**Precisa, na primeira tela (em 1 clique, no máximo):**
- andamento de todas as turmas do ano: % da CH cumprida × % do tempo decorrido, turmas atrasadas
  em destaque, saldo de TA;
- carga semanal por instrutor com quem está acima do limite do regime;
- disciplinas sem instrutor designado e instrutores não habilitados;
- APOINST do mês: previstas × realizadas;
- avaliações aplicadas × previstas e vistas de prova em atraso;
- o que falta para o SISCDI do trimestre e para a equivalência lato sensu;
- DSA aguardando publicação.

**Dores a procurar:** estatística que não responde às perguntas acima; ter de montar o número
abrindo turma por turma; números diferentes em telas diferentes para a mesma coisa.

## 4. Encarregado de Curso (o antigo "Coordenador de curso")

**Perfil:** `encarregado_curso` — "Encarregado de Curso" (renomeado de "Coordenador de Curso" pela P-13;
documento 01 §2.4). Lê o mesmo conjunto do Operador, **só dos cursos vinculados** (`usuario_curso`);
**não escreve nada**. A conta de teste é vinculada a **um** curso pela semente (o primeiro regular ativo,
ou `CRITICO_CURSO_DO_ENCARREGADO`). **Quem é:** oficial ou instrutor responsável por um curso (ex.: CAHO).

**Precisa, na primeira tela:** só o curso dele — cronograma da semana, aulas dadas × previstas,
próximas avaliações e APOINST, alunos/efetivo, o que está atrasado.

**Dores a procurar:** ver todas as turmas da escola em vez da dele; não conseguir imprimir o
cronograma da turma; permissão para mudar o que não deveria (ou falta de permissão para o que deveria).

## 5. Administrador do sistema

**Perfil:** `admin` — "Administrador do sistema" (papel técnico, sem correspondência regimental). Lê e
escreve tudo, inclusive usuários, parâmetros e as exclusões com rastro. **Quem é:** o Bernardo e quem
cuidar do sistema.

**Precisa:** usuários e perfis, cadastros-base (cursos, currículos, salas, regimes, calendário),
exclusões e correções, auditoria (quem fez o quê).

**Dores a procurar:** ações destrutivas sem confirmação clara (ou com confirmação demais); trilha
difícil de consultar; parâmetros que exigem mexer no código.

## 6. Chefia — Visualização

**Perfil:** `visualizacao` — "Visualização". Lê o mesmo conjunto do Operador (cursos, turmas, disciplinas,
instrutores, horários, DSA, avaliações, atividades); **não escreve nada**; não vê usuários nem
auditoria. **Quem é:** Imediato, Comandante, Conselho de Ensino — quem olha e não opera. (O Chefe do
Departamento de Ensino tem perfil próprio: persona 7.)

**Precisa:** um painel de uma tela, legível no celular: cursos em andamento, atrasos, cumprimento
do PROENS, APOINST, indicadores para o Conselho de Ensino (reuniões trimestrais).

**Dores a procurar:** botões de edição visíveis para quem não pode editar; jargão interno do
sistema; painel que exige rolagem longa ou zoom no celular.

## 7. Chefe do Departamento de Ensino (CIAARA-10)

**Perfil:** `chefe_departamento_ensino` — "Chefe do Departamento de Ensino". Lê **tudo** — inclusive
auditoria e usuários, que a Visualização não vê —; **não escreve nada** (documento 01 §1.1: *consumidor*;
seus atos de escrita, homologação de notas e designação de orientadores, acontecem fora deste sistema).
**Quem é:** o supervisor da Gestão do Conhecimento na OM; preside comissões técnicas; responsável final
pelo LHFC; no CIAARA-11 consome planos de curso, currículos, RAPE e propostas de revisão curricular.

**Precisa, na primeira tela (de preferência no celular, entre duas reuniões):**
- o andamento de todos os cursos do ano em uma tela — atrasados em destaque, com quanto;
- o cumprimento do PROENS e das APOINST até hoje;
- o que mudou desde a última vez (DSA publicado, alteração publicada, turma criada ou arquivada);
- quem fez o quê, quando precisar cobrar (a trilha), sem pedir ao Admin.

**Dores a procurar:** painel igual ao da Visualização quando ele enxerga mais; trilha que só o Admin
alcança na prática (permissão existe, caminho não); número que não bate com o que o Encarregado disse;
tela que exige zoom ou rolagem horizontal no celular.

## 8. Orientação Pedagógica (CIAARA-12)

**Perfil:** `encarregado_orientacao_pedagogica` — "Encarregado da Orientação Pedagógica" — e
`ajudante_orientacao_pedagogica` — "Ajudante da Orientação Pedagógica" (os dois com a **mesma**
permissão; a diferença é hierárquica, documento 01 §2.4). Leem cursos, turmas, disciplinas, instrutores,
horários, DSA, avaliações e atividades; escrevem **só** `instrutores.editar` — o campo *Capacitação
Didática* é a contraparte deles (documento 01 §1.1, Seção 12.1 — SOP). Não veem usuários, parâmetros
nem auditoria. **Quem é:** o Encarregado da Divisão de Orientação Educacional e Pedagógica e o ajudante;
na prática, a SOP (qualificação de novos docentes, avaliação de aulas *in loco*) e a Seção de Avaliação do
Ensino (12.3), que consome os dados de execução.

**Precisa, na primeira tela:**
- os instrutores **sem capacitação didática** e os que docem há mais de um ano sem ela (o alerta do
  cadastro), com o caminho para registrar a capacitação concluída;
- as avaliações aplicadas × previstas e as vistas em atraso, por turma (insumo da 12.3);
- as aulas da semana por instrutor, para marcar a avaliação *in loco*.

**Dores a procurar:** achar "quem não tem capacitação" exige abrir ficha por ficha; o único campo que
ela pode editar está no fim de um formulário que ela não pode salvar inteiro (ou salva mais do que
deveria); a lista de avaliações é da Administração Acadêmica e não responde à pergunta da avaliação do
ensino; botões de lançar DSA visíveis para quem não lança.

---

## Mapa rápido persona × módulo (o que cada uma usa mais)

| Módulo | Operador | Ajudante | Encarregado | Enc. de Curso | Admin | Visualização | Chefe Dept. | Orient. Pedag. |
|---|---|---|---|---|---|---|---|---|
| Início/painel | ●● | ●● | ●●● | ●● | ● | ●●● | ●●● | ●● |
| DSA | ●●● | ●● | ●● (publica) | ● | ● | — | ● | ● |
| Turmas (ficha) | ●● | ●● | ●●● | ●●● | ●● | ● | ●● | ● |
| Cronograma | ● | ● | ●●● | ●●● | ● | ●● | ●● | ● |
| APOINST | ● | ● | ●● | ●● | ● | ● | ●● | ● |
| Avaliações | ●● | ●● | ●● | ●● | ● | ● | ● | ●●● |
| Instrutores | ● | ●●● | ●●● | ● | ●● | — | ● | ●●● |
| Cursos/currículo | — | ●● | ●●● | ● | ●●● | — | ●● | ● |
| Administração | — | — | ● | — | ●●● | — | ● (auditoria) | — |
