# Conferência rápida — Spec 035

Pré-requisitos: stack local de pé (`pnpm db:start`), base limpa (`pnpm db:reset:limpo`) para os testes; para ver a grade com dado
real, a cópia do remoto no local (`python -m scripts.manutencao.dado_do_remoto`) e as duas planilhas em `docs/fontes/2027/`.

1. **Unidade:** `pnpm vitest run tests/unidade/cronograma tests/unidade/planilha-leitura.test.ts` — tudo verde; o teste sobre o
   arquivo real roda só com `docs/fontes/2027/` presente (no CI: `skipped`, nomeado).
2. **Banco:** `pnpm db:reset:limpo && pnpm test:pgtap` (o `158`) e `pnpm test:rls` (`cronograma.test.ts`: `visualizacao` lê,
   `operador` recebe `42501` ao gravar, Admin grava; apelidos: lista vazia para quem não é Admin).
3. **Tela (local, cópia do remoto):** `pnpm dev:local` → entrar como Admin → menu *Cronograma* → aba *Importar* → enviar
   `CRONOS_2027_v13_todos_os_cursos.xlsx` → prévia lista 21 abas (19 casadas; `CRONOS Ap-FR` e `CRONOS Espc-FR` sem par) →
   *Confirmar* → aba *Por turma* → C-Ap-HN 2027 → Previsto: 18 disciplinas, TOTAL DAS DISCIPLINAS 1.145, TOTAL GERAL 45 nas semanas
   letivas, «---» em 31/05 e 13/12; *Executado* vazio (turma de 2027); *Por instrutor* com faixas; *Calendário PROENS* com as 29
   turmas; enviar `Calendario_PROENS_2027_v10.xlsx` → divergências listadas e *Salas* preenchida (Lab. Informática: 42 semanas
   livres).
4. **Impressão:** ícone *Imprimir* em cada visão → `/print/cronograma?...&papel=A4` e `papel=A3`: cabeçalho, grade, legenda.
5. **Ponta a ponta dos arquivos tocados** (1 processo): `pnpm exec playwright test tests/e2e/cronograma*.spec.ts --workers=1`.
6. **Invariantes:** `tests/invariantes/cronograma-executado-fecha.test.ts` sobre a base carregada — o executado por semana soma
   igual à CH executada da ficha até a mesma data, turma a turma.
