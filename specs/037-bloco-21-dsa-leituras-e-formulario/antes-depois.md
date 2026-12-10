# Antes e depois — spec 037 (Bloco 21)

Toda medição nomeia o artefato (regra 9.2). **Base:** o banco LOCAL com a cópia do remoto
`remoto-20261208-182750.sql` restaurada, as 110 migrations do remoto e as duas deste bloco. Contas de teste
`USR-CRITICO-01..09`, uma por perfil (semeadas por `scripts/critico/semear_usuarios_locais.mjs`).

## 1. TC-001 — as consultas, como cada perfil (`EXPLAIN ANALYZE`, tempo de execução)

Antes = as 63 policies devolvidas ao texto anterior (`reversao` do cabeçalho da migration), na mesma base.

| Perfil | `chd_da_turma_ate` | `chd_da_turma_na_etapa_ate` | `vw_instrutor_carga_anual` (2026) |
|---|---|---|---|
| Admin — antes | 885 ms | 3.890 ms | 2.434 ms |
| Admin — depois | 21 ms | 27 ms | 225 ms |
| Operador — antes | 1.597 ms | 6.379 ms | 4.006 ms |
| Operador — depois | 23 ms | 27 ms | 299 ms |
| Encarregado de Curso — antes | 1.270 ms | 11 ms | 596 ms |
| Encarregado de Curso — depois | 18 ms | 12 ms | 47 ms |
| Visualização — depois | 29 ms | 24 ms | 261 ms |

`vw_disciplinas_execucao` depois: 15 ms (Admin), 17 ms (Operador), 13 ms (Encarregado de Curso), 17 ms (Visualização).

## 2. TC-001 — o que cada perfil vê NÃO mudou

Contagem de linhas visíveis de **todas** as tabelas de `public` com RLS (**63**), em **11** sessões — os 9 perfis, o
Operador com escopo `expedito` (trocado dentro da transação) e uma sessão sem cadastro: **693** contagens antes e **693**
depois, `diff` **vazio**. Depois da migration, **0** policies de leitura chamam `app.*` por linha (pgTAP `160`, caso 6,
que reprova com uma policy devolvida ao texto antigo — defeito deliberado executado em 10/12/2026).

## 3. TC-018 — o dado

Na mesma cópia: **16** textos corrigidos (8 `disciplinas.nome_disciplina`, 8 em `avaliacoes_planejadas`), cada um com um
evento `corrigido` em `migracao_log`; a 2ª execução corrigiu **0**. Semanas já lançadas acima de 25 TA nas disciplinas que
voltam a ter *FIM DE CURSO* no nome (o alerta da `RN-DIST-03` deixa de aparecer nelas): **10**.

## 4. TC-006 — as telas do caminho até o DSA (≤ 2 s)

[pendente]
