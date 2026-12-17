# Plano — spec 046

De dentro para fora: regra pura em `lib/dominio/`, banco, leitura no servidor, tela, teste por clique.

| Item | Onde mora |
|---|---|
| 6 | `lib/dominio/atividades/`, `lib/dominio/apoinst/`; a hora de agora em `lib/formato/data.ts` |
| 7 | `lib/acoes/publicacao-do-dsa.ts`, migration `20261216211000` |
| 8 | `components/ciaara/medidor.tsx`, `app/(app)/turmas/[turma]/` |
| 9 | `lib/dominio/atividades/previstas.ts`, migration `20261216212000` |
| 10 | `lib/dominio/avisos/` (`vigencia`, `antecipados`, `carga-do-instrutor`), `app/(app)/avisos/` |

Sem pacote novo. Tela que depende de migration pergunta antes a `lib/banco/capacidades.ts` ou tolera a ausência na leitura.
