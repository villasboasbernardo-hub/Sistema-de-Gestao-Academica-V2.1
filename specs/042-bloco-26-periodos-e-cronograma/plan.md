# Plano — Spec 042

| Camada | Arquivo |
|---|---|
| Domínio | `lib/dominio/cronograma/periodos.ts` (novo, puro) |
| Validação | `lib/validacao/disciplina.ts`: `retirarSemanasComTempos`, falso por padrão |
| Servidor | `lib/cronograma/periodos-da-turma.ts` (novo): lê as datas da turma, as células e a ficha; grava o período e o realce |
| Ações | `lib/acoes/cronograma.ts`, `lib/acoes/disciplina.ts` (`definirPeriodoDaTurma`) |
| Telas | `PainelDePeriodo.tsx`, `EditorDoPrevisto.tsx`, `VisaoPorTurma.tsx`, `GradeDoCronograma.tsx` |

**Sem RPC e sem migration.** As escritas vão em sequência, com a sessão de quem grava: primeiro a que o banco pode recusar
(o período, pelo gatilho da janela), depois as semanas. Falha no meio é dita na mensagem, e repetir completa o que faltou.
`origem_periodo` fica `manual`: o enum não tem valor para período vindo do cronograma.

**Reversão:** reverter o PR. Os períodos e as células já gravados ficam; a trilha `cronograma_alteracoes` guarda cada mudança
de célula.
