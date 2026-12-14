# Tarefas — Spec 038 (Bloco 22)

- [x] T001 Encerramento do Bloco 21 no plano e no `CLAUDE.md` (CI da `main` e deploy `[pendente]`) — `cd77577`
- [x] T002 TC-037: `periodo-da-turma` (teste vermelho → verde), alerta no lançar/mover, notas na semana
- [x] T003 TC-033: `autoria` (teste vermelho → verde), leitura separada, cartão de edição e cartão de leitura, «outra conta» nas versões
- [x] T004 TC-031: o evento do catálogo no «Cumpre» (teste vermelho → verde), esquema, ação com conferência da turma, formulário e cartão
- [x] T005 TC-034: `avisos-do-dsa` (teste vermelho → verde), módulo `dsa` na central, leitura da trilha, montagem (teste)
- [x] T006 TC-036: `demais-instrutores` (teste vermelho → verde) e `DemaisInstrutores`
- [x] T007 TC-028/029: sugestão do responsável, rótulo visível, recusa junto do campo, `tipo-da-avaliacao`
- [x] T008 TC-032: `semanas-travadas` (teste) e a lista de Atividades
- [x] T009 TC-025 e TC-013: `aria-expanded` na célula, `<div>` no `<dl>`, `texto-suave` nos rótulos
- [x] T010 Ponta a ponta `bloco-22-dsa.spec.ts` (TC-037, TC-033, TC-034, TC-036, TC-028)
- [x] T011 Verificação local (13/12/2026, banco local limpo por `pnpm db:reset:limpo`): tipos 0; lint 0 erros (7 avisos, nenhum em
  arquivo do ramo); formatação 0; build 0; tipos do banco conferidos 0; **pgTAP 80 arquivos, 1.309 asserções, PASS**; RLS 517
  passados, 7 pulados, **1 arquivo reprovado — `ajustes-de-avaliacao.test.ts`, a `PEND-037-4`** (ordem dos arquivos, sem
  relação com o ramo); unidade 3.498 passados, 40 pulados, **2 reprovados por prazo de 5 s** (`fronteira-componentes`,
  `vocabulario-proibido`, varreduras do repositório inteiro sob a carga da suíte) — os dois passam sozinhos; ponta a ponta
  dos afetados com 1 processo: `bloco-22-dsa` 3/3, `curso-pagina` (os 4 casos do CI da `main`) e mais 8 arquivos 95/95,
  `dsa-cartao-unico`, `dsa-lancar`, `dsa-mover`, `dsa-responsavel-livre`, `publicacao-do-dsa` 32/32
- [x] T011.1 Defeito deliberado: o término lido como nulo na ação → o caso TC-037 reprova (*"Depois do término da turma
  (07/04/2026)"* ausente); desfeito
- [ ] T012 Portão do crítico (reteste) — devolvido à sessão principal
- [ ] T013 Push, PR, CI, preview e entrega
