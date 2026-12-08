# Conferência rápida — Spec 035

Pré-requisitos: stack local de pé (`pnpm db:start`), base limpa (`pnpm db:reset:limpo`) para os testes; para ver a grade com dado
real, a cópia do remoto no local (`python -m scripts.manutencao.dado_do_remoto`) e as duas planilhas em `docs/fontes/2027/`.

1. **Unidade:** `pnpm vitest run tests/unidade/cronograma tests/unidade/planilha-leitura.test.ts` — tudo verde; o teste sobre o
   arquivo real roda só com `docs/fontes/2027/` presente (no CI: `skipped`, nomeado).
2. **Banco:** `pnpm db:reset:limpo && pnpm test:pgtap` (o `158`) e `pnpm test:rls` (`cronograma.test.ts`: `visualizacao` lê,
   `operador` recebe `42501` ao gravar, Admin grava; o subitem aponta a designação da ficha e a de outra disciplina é recusada).
3. **Tela (local, cópia do remoto com o lançamento ensaiado):** ⛔ *a aba Importar saiu (D-E1)*. Gerar e aplicar o lançamento
   (`scripts/manutencao/lancar_cronograma_2027/gerar.test.ts`, cabeçalho) → `pnpm dev:local` → Admin → *Cronograma* → *Por turma*
   → C-Ap-HN 2027 → Previsto: as disciplinas do Currículo 3, TOTAL DAS DISCIPLINAS conforme o relatório; clicar no nome de uma linha
   → *Editar* / *Dividir* / *Retirar*; numa turma sem previsto, *Criar cronograma* (do currículo ou copiando); *Salas* preenchida
   pelo PROENS.
4. **Impressão:** ícone *Imprimir* em cada visão → `/print/cronograma?...&papel=A4` e `papel=A3`: cabeçalho, grade, legenda.
5. **Ponta a ponta dos arquivos tocados** (1 processo): `pnpm exec playwright test tests/e2e/cronograma*.spec.ts --workers=1`.
6. **Invariantes:** `tests/invariantes/cronograma-executado-fecha.test.ts` sobre a base carregada — o executado por semana soma
   igual à CH executada da ficha até a mesma data, turma a turma.
7. **Terceira emenda (08/12/2026):** `pnpm vitest run tests/unidade/cronograma tests/unidade/apoinst` (mês mesclado, faixas,
   situação do evento); pgTAP `159` e RLS `apoinst-e-exclusao.test.ts` (6 casos: inclusão/vínculo, exclusão com registros só pelo
   Admin, o Operador corrigindo currículo em uso); e2e `cronograma.spec.ts` (o caso *D-E19 + D-E20*). O previsto de 2026 se gera
   com `scripts/manutencao/lancar_cronograma_2026/` (o extrator `extrair_proens.py` sobre o PDF do PROENS 2026 em
   `docs/fontes/2026/` → `grades.json`; o gerador `gerar.test.ts` → `lancamento-2026.sql` e `relatorio-2026.json`, fora do
   repositório), aplicado na cópia do remoto no local; a segunda aplicação é recusada.
