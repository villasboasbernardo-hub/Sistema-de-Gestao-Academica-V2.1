---
description: Roda o testador crítico no ambiente LOCAL (cópia do remoto) e entrega o relatório de achados
argument-hint: "[dsa | turmas | cronograma | apoinst | persona:<nome> | entrega:<PR ou spec> | tudo | reteste:<pasta>]"
---

Use o subagente `testador-critico` para testar o SIS11 com o escopo: **$ARGUMENTS**
(se vazio: o que mudou desde a última rodada + os 3 roteiros principais).

Ele deve seguir `docs/agentes/testador-critico/README.md` à risca: só ambiente local, cópia do remoto
restaurada, usuários de teste locais por perfil, Playwright só em localhost, relatório em
`docs/critica/<AAAA-MM-DD-HHMM>-<escopo>/` com capturas fora do git.

Quando ele terminar, me mostre só: a nota geral, as 5 mudanças de maior impacto, a contagem de achados
por gravidade e o caminho da pasta. Não corrija nada.
