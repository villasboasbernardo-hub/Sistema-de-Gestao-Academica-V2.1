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
  - **o pgTAP e a RLS em base limpa serão medidos pelo CI do PR**, que recria a base
- [x] T012 Portão do reteste: PASSA em 15/12/2026, com correções antes do push (spec §2.1)
- [x] T013 1ª volta: TC-019, TC-020, TC-021, TC-022 e TC-024 corrigidos; TC-023 registrado (`PEND-040-7`); `excluir-no-calendario`
  SC-002 idempotente (passa com a semana já publicada: abre a alteração e publica o ALT seguinte)
- [x] T014 Defeitos deliberados da volta, todos vermelhos e desfeitos:
  - unidade (1 falha cada): *Desfazer* em turma arquivada; em semana publicada; nome do botão sem a turma
  - ponta a ponta, com build próprio: pé com a margem antiga (12 px cobertos, 20 px vazios); `desfazerParada` sem a trava («Parada
    desfeita»); a caixa da tabela sem âncora (a página transborda 203 px); a OM sem nome anulada ao criar (nenhuma recusa no campo)
    e ao editar («Nada mudou»)
- [x] T015 Verificação local da volta: tipos, lint (`--max-warnings=0`), formatação e build 0. Unidade: 3.546 passados, 40 pulados e 2
  casos de lint que estouraram 30 s com a máquina cheia; os 2 passaram isolados (prazo geral de 120 s nessa execução)
- [x] T016 Ponta a ponta da volta, 1 processo, prazos ampliados (máquina em 100%), sobre uma base local com cópia dos dados reais:
  194 casos, 173 passados, 9 reprovados, 8 não rodados em cadeia e 4 pulados (`dsa-layout-v4`)
  - 8 dos 9 lançam ou contam em dia que o calendário real bloqueia (02/03, 06/04, 20/04 e 28/09/2026): `bloco-11` RD-4/5/6, `bloco-16`
    FR-006/008, `dsa-conflito` (1), `dsa-imprimir` (2), `dsa-lancar` (2) e `publicacao-do-dsa` SC-002. `calendario` SC-001 reprova pelo
    mesmo motivo (18/02). **Ficam para o CI do PR**, que roda em base limpa, com os 8 não rodados
  - o 9º era corrida do teste novo (TC-019 e TC-022), consertada e verde
  - build final, prazos normais: `bloco-15`, `bloco-22-dsa` e `excluir-no-calendario` verdes (14). Nessa execução o teste novo reprovou
    em 2 dos 3 casos, porque os três dividiam a mesma semana; com uma semana por caso, 3 de 3 em duas execuções seguidas na mesma base
- [x] T017 Push, PR #123, CI e preview
- [x] T018 «Parada» vira «licença» nos textos de tela (D-10), com a guarda `licenca-e-nao-parada.test.ts`
- [x] T020 «Sessão de aplicação» fora do cartão: «Dia de aplicação» dentro da Avaliação (D-11), sem migration
- [x] T021 Volta do crítico sobre D-10 e D-11: PASSA; V2-01 (o aviso ao excluir o 1º dia), V2-02 e V2-03 corrigidos; V2-04 em `PEND-040-10`
- [ ] T019 CI e preview do commit novo, e o «aprovado»
