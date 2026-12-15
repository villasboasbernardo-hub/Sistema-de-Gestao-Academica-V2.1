# Tarefas — Spec 040 (Bloco 24)

- [x] T001 Item 1: leitura única `ler-ta-fora-do-dsa`, com a origem; cronograma, impressão, ficha e lista `/instrutores`
- [x] T002 Item 2: `semanasAVencer`, a mesma para a ficha e os Avisos
- [x] T003 Item 3: aba Calendário para Operador e Ajudante, com as paradas por turma; gravam só nas turmas que alcançam
- [x] T004 Item 4: licença e demais paradas no cartão do DSA, pela mesma `pararDia`
- [x] T005 Item 5: cartões com as ações no pé, cada dado uma vez, campos raros recolhidos
- [x] T006 RLS com sessão real de Operador e de Ajudante (`rls/calendario.test.ts`)
- [x] T007 Ponta a ponta por clique: `dsa-licenca-no-cartao.spec.ts` (4 casos) e o caso novo de `cronograma.spec.ts`
- [x] T008 Defeitos deliberados, todos vermelhos e desfeitos:
  - unidade: a semana que passou volta a alertar (1 falha); outro ano volta a alertar (1); aviso sem a origem (2); tempo fora do
    regime aceito (1); parar todas ignora a parada de uma turma (1); a parte conta em dia inteiro parado (1); o tempo da parte
    conta duas vezes (1)
  - banco: carga do instrutor sem o fora do DSA (1 falha em `executado-do-instrutor`)
  - ponta a ponta: aba sem `podePararTurma` (o caso do Operador não acha a aba); `vw_ocupacao_ta` no lugar de
    `vw_ocupacao_do_dsa` (a aula em minuta deixa de pedir confirmação)
- [x] T009 Verificação local (15/12/2026): tipos, lint (`--max-warnings=0`), formatação e build 0; tipos do banco conferidos;
  unidade 3.545 passados, 40 pulados (na volta anterior, com o e2e rodando junto, 2 casos de lint estouraram 30 s)
- [x] T010 Ponta a ponta, 1 processo, por lotes: os arquivos de DSA, calendário, atividades, cronograma, instrutores, avisos,
  avaliações, impressão e teclado. Os casos que reprovaram por mudança de tela foram ajustados e repetidos, verdes.
  4 casos de `dsa-layout-v4` foram pulados. `excluir-no-calendario` SC-002 passou na base limpa e reprova quando o arquivo roda de
  novo na mesma base: a semana 24 da turma 0 já está publicada. Medido com `--repeat-each=3`: 1 falha (turma 0), 2 passados
- [ ] T011 pgTAP e RLS inteira sobre base LIMPA com o código final: **não rodados**. A recriação da base local foi negada pela
  permissão da sessão. Na base usada pela suíte de ponta a ponta:
  - pgTAP: 80 arquivos, 1.309 asserções, FAIL; os 14 casos são contagens e códigos do cadastro, e os que imprimem as linhas mostram linhas de teste (`DSAROD-*`,
    `DSA7-*`). O bloco não toca em `supabase/`
  - RLS: 531 passados, 1 pulado, 1 falha (`exclusao-no-calendario`: a turma `CUR-ATM-0 T1 2047`, deixada pela suíte de ponta a
    ponta, entra no impacto). Na base limpa, antes: 529 passados, 4 pulados e só `executado-do-instrutor` reprovado, consertado
- [ ] T012 Portão do reteste
- [ ] T013 Push, PR, CI, preview e entrega
