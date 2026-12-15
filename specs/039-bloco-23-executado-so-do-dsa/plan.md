# Plano — Spec 039 (Bloco 23)

**Sem migration.** A atribuição das avaliações ao instrutor existe em SQL dentro de `vw_instrutor_carga_anual`, somada no
ano; o cronograma precisa dela por semana. Uma view nova seria migration; a leitura das três tabelas sob a RLS de quem olha,
com a regra pura em TypeScript, dá o mesmo número. ⚠️ São duas implementações da mesma regra: o que as mantém iguais é
`tests/invariantes/executado-do-instrutor.test.ts`, que compara todos os instrutores do ano contra a view.

## As duas contas do executado

| Conta | Fonte | A aula com N instrutores | Onde aparece |
|---|---|---|---|
| Da **turma** e da disciplina | `vw_chd_por_fato` | conta **uma** vez | visão por turma, por disciplina, ficha da turma |
| De **quem ministrou** | `vw_cronograma_fatos_por_instrutor` + avaliações, sessões e vistas | inteira em cada um | visão por instrutor, coluna Instrutor, ficha do instrutor |

As duas nunca se somam.

## Ordem (de dentro para fora)

1. `lib/dominio/cronograma/`: `fatos-de-avaliacao`, `ministrado`, `carga-do-instrutor`, e a mudança em `executado`,
   `por-instrutor` e `por-disciplina` — Vitest visto vermelho antes.
2. `lib/cronograma/ler-fatos-por-instrutor.ts`: a leitura única, do cronograma e da ficha; ordem total na paginação.
3. `app/(app)/cronograma/`, `app/print/cronograma/`, `app/(app)/instrutores/[codigo]/`.

## Reversão

Só código: reverter o squash. Nenhum dado é gravado.
