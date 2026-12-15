# Spec 041 — Bloco 25: os perfis da Divisão de EAD e o acesso só a EAD/semipresencial

**Ramo:** `fix/BLOCO-25-perfis-ead-e-escopo` · **Aberta em:** 15/12/2026 · **Fluxo:** `/desenvolver` (um pedido = uma spec
= um PR) · **Origem:** pedido de Bernardo Villas Boas, 15/12/2026.

## 1. A ordem

1. **Perfis que faltam** na lista de perfis para criar usuário: *Encarregado da Divisão de Ensino a Distância* e
   *Operador da Divisão de Ensino a Distância*. As permissões espelham o Encarregado e o Operador da Administração
   Acadêmica, com o escopo restrito do item 2.
2. **Vazamento de escopo:** quem tem acesso só às turmas EAD via os dados de todas. Deve ver só as turmas de modalidade
   EAD ou semipresencial e o que deriva delas, com o filtro no banco (RLS), e a escrita fora do escopo recusada.

Nenhuma `RN-*` muda. A modalidade é da **turma** (`RN-MAT-04`).

## 2. A causa

O «acesso só EAD» é `usuarios.escopo_curso = 'ead_semipresencial'`. `app.cursos_do_usuario()` só lia o escopo do perfil
`operador`: nos demais ele era **ignorado** (via-se tudo). No `operador` ele era comparado com `cursos.classificacao`,
que nunca tem esse valor, e **não se via nada**. Nenhuma função de alcance consultava a modalidade da turma.

## 3. Requisitos

- **FR-001** Os dois perfis existem no enum, nos rótulos, nos agrupamentos por divisão (CIAARA-13) e na matriz.
- **FR-002** Os dois perfis têm **sempre** o escopo EAD/semipresencial: `CHECK` no banco, campo fixo na tela e valor
  imposto pela Server Action.
- **FR-003** Quem tem o escopo EAD, **em qualquer perfil**, lê só turma EAD ou semipresencial e o que pende dela.
- **FR-004** Quem tem o escopo EAD não escreve em turma presencial, não cria turma presencial nem converte uma em
  presencial; o banco recusa com `42501`.
- **FR-005** Quem tem o escopo EAD não escreve o que alcança todas as turmas: calendário, parâmetros, atividades gerais e
  importação do cronograma. E não lê a auditoria, que traz retrato de qualquer registro.
- **FR-006** Curso com turma presencial e EAD: quem é restrito o lê, com as turmas EAD; não altera disciplina, currículo
  nem regime dele, porque valem para as presenciais também.
- **FR-007** Quem não tem o escopo EAD continua vendo e fazendo o mesmo.

## 4. O que foi coberto

| Módulo | De onde lê | Como o filtro chega |
|---|---|---|
| Início, painéis e contagens | `vw_carga_horaria_turma`, `vw_conformidade_tetos`, `contagens_da_turma` | views `security_invoker`; a função passou a perguntar pela turma |
| Turmas, ficha e grade | `turmas`, `turma_disciplina*` | policies de `turmas` pela própria linha; filhas por `turmas_alcancadas()` |
| DSA, impressão e planilha | `registros_aula`, `dsa_*`, `vw_ocupacao_ta`, `dias_parados` | `turmas_alcancadas()` / `alcanca_turma()` |
| Avaliações | `avaliacoes*` | idem; arbitragens do currículo só de curso alcançado |
| Atividades | `atividades_nao_letivas`, `planejamento_*` | idem; a atividade **geral** continua visível |
| Cronograma por turma, disciplina, instrutor e sala | `cronograma_*`, `alocacoes_de_sala`, `vw_cronograma_fatos_por_instrutor` | idem: instrutor e sala aparecem só com o que é de turma EAD |
| ApoInst | `apoinst_eventos`, `apoinst_eventos_turmas` | evento ligado só a turma fora do escopo não aparece |
| Calendário | `feriados`, `feriado_turma` | feriado só de turma fora do escopo **some**, em vez de parecer geral |
| Cursos, disciplinas, currículo, UEs | `cursos`, `disciplinas`, `curriculos`, `unidades_ensino` | `cursos_alcancados()`, com o curso EAD ou o que tem turma EAD |
| Instrutores e cargas | `instrutor_disciplina`, `vw_instrutor_carga_*`, `vw_chd_por_fato` | habilitação e carga só de disciplina e turma alcançadas |
| Exclusão e travas | `excluir_turma*`, `impedimentos_*`, `lancamentos_que_travam_vigencia`, `impacto_da_exclusao_do_feriado` | funções de dono: conferem a turma, ou não dizem o nome dela |
| Busca, exportação e relatórios | leem as mesmas tabelas com a sessão da pessoa | nenhuma tela usa a chave de serviço para dado de turma |

## 5. Decisões tomadas pela leitura mais restritiva *(Bernardo confirma)*

- **D-1** Instrutor que dá aula em turma presencial e EAD: quem é restrito vê o cronograma e a carga dele **só** com as
  turmas EAD/semipresenciais. A soma, para essa pessoa, é menor que a carga real.
- **D-2** O escopo EAD vale em **qualquer** perfil, inclusive no Admin.
- **D-3** O Encarregado de EAD **não** herda a escrita do calendário, dos parâmetros e das atividades gerais, nem a
  leitura da auditoria, que o Encarregado da Administração Acadêmica tem.
- **D-4** O Encarregado de EAD **não** lê CPF, identidade, telefone nem endereço de instrutor (decisão PII-1: três perfis).
- **D-5** Feriado geral e atividade geral continuam visíveis: valem para a turma EAD também (`RN-EVT-02`).
- **D-6** O aviso de conflito de instrutor e de sala continua contando a ocupação por turma presencial, sem dizer qual
  (`RN-CONF-01`). A Alocação por sala segue o mesmo: a semana sai como «ocupada», sem a turma
  (`ocupacao_de_salas_fora_do_alcance`).
- **D-7** A lista de instrutores continua inteira: instrutor não é de turma. O Encarregado de EAD a edita, como o espelho.
- **D-8** Curso com turma presencial e EAD: ver `FR-006`. Na cópia medida não há nenhum.
- **D-9** Evento de ApoInst sem turma nenhuma ligada continua visível.
- **D-10** Os avisos de cadastro de instrutor, no sininho, continuam sendo os do efetivo inteiro, como a lista (D-7).
- **D-11** Ao tirar uma conta de um perfil da Divisão de EAD, a tela **pede** o escopo: nem mantém EAD por inércia, nem
  abre para Geral sozinha.

### O que o crítico achou e já existia (fora deste bloco)

- Catorze feriados gerais de 2026 trazem sigla de turma presencial na **descrição**, e três configurações de horário a
  trazem no **nome**. É texto de cadastro, visível a quem é restrito: corrige-se o dado, não a permissão.
- O endereço de impressão de turma fora do alcance responde «não é falta de permissão», que é falso; não vaza nada.
- `usuario_curso` devolve ao Encarregado o vínculo de outras contas, só com identificadores, como no espelho.

## 6. Critérios de sucesso

- **SC-1** `tests/invariantes/rls/escopo-ead.test.ts`: em cada módulo, as cinco contas restritas veem só as turmas EAD e
  semipresenciais, e as duas sem restrição veem as cinco turmas.
- **SC-2** `antes-depois.md`: nenhuma contagem muda para quem não é restrito.
- **SC-3** `supabase/tests/161_escopo_ead.sql`: a matriz dos dois perfis é o espelho, menos o da D-3, e toda policy de
  leitura de tabela com turma passa por `turmas_alcancadas()`.
