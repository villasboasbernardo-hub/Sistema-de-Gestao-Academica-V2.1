# Plano — spec 044

1. **De dentro para fora:** `lib/dominio/` → `lib/validacao/` → `lib/acoes/` → `app/` → `components/`.
2. **Migrations em três grupos**, em arquivos separados: o que só acrescenta; o que altera permissão ou função; o que altera dado
   de cadastro. Nenhuma vai ao remoto sem o portão 9.4. Índice em `banco.md`.
3. **Sem as migrations** (`RN-DEG-01`). Permissão nova é linha da matriz: ausente, vale «não» e a tela fica como hoje. Coluna e
   função novas (Fases 2 a 4) são perguntadas num ponto central, e o que depende delas some ou mostra um aviso curto.
4. **Prova.** Cada regra tem o caso que discrimina. Permissão se prova em `tests/invariantes/rls/`, com sessão real e `42501`.
5. **Fases:** 0 e 1 (itens 1, 2, 3, 5, 6) · 2 (7, 8, 16, 17) · 3 (10, 12 a 15) · 4 (11) · 5 (verificação local completa).

| Item | Arquivos principais |
|---|---|
| 1 | `lib/dominio/alerta-de-faixa.ts`, `lib/acoes/alertas.ts`, `/admin/alertas`, leitura de Avisos, ficha do instrutor |
| 2 | migration de permissão, `lib/acoes/dia-parado.ts`, Calendário e DSA |
| 3, 6 | `lib/dominio/cronograma/periodos.ts`, `lib/cronograma/periodos-da-turma.ts`, `lib/acoes/cronograma.ts` |
| 5 | migration de permissão, textos |
