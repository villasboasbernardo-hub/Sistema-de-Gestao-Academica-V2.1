# Tarefas — Spec 042

- [x] T001 Mapa: quem escreve o período, quem escreve a célula, e a permissão de cada um
- [x] T002 Domínio `periodos.ts` e os testes de unidade
- [x] T003 Cronograma → turma: célula, linha, criação, cópia, junção de subitens e o botão do aviso
- [x] T004 Turma → cronograma: o realce com 0, a confirmação e o aviso a quem não edita o cronograma
- [x] T005 Célula com 0: abre selecionada, para o número digitado a substituir
- [x] T006 Ponta a ponta dos dois sentidos (`tests/e2e/turma-disciplinas.spec.ts`, três casos), medida no banco
- [x] T007 Defeitos deliberados na regra: oito, um a um. Sete vermelhos na primeira volta; «0 não conta como semana
  realçada» passava, ganhou caso próprio e ficou vermelho. Todos desfeitos
- [x] T008 Verificação local (15/12/2026, base local compartilhada, cópia do remoto): tipos, lint, formatação e build 0.
  Unidade: 3.538 passados, 4 pulados e 2 estouros de 30 s no teste do ESLint com a máquina cheia, verdes ao repetir
  sozinhos. Ponta a ponta com 1 processo: 33 de 34; «excluir o cronograma» não achou o botão e, ao repetir o arquivo,
  14 de 14. **Causa da falha não encontrada.** pgTAP e RLS inteiros ficam com o CI: nada de banco mudou
- [x] T009 Portão do crítico, volta 1 (15/12/2026, sobre `ad359a6`): reprovou, com dois bloqueios (spec §5.1)
- [x] T009.1 Correções da volta 1, com testes
- [x] T009.2 Portão do crítico, volta 2 (sobre `5071836`): reprovou, com um bloqueio (spec §5.2)
- [x] T009.3 Correções da volta 2, com testes
- [x] T009.4 Conferência do crítico sobre as correções da volta 2 (sobre `0e52174`): passou
- [x] T010 Push, PR #124, CI e preview; merge com o «aprovado» de Bernardo (15/12/2026)
