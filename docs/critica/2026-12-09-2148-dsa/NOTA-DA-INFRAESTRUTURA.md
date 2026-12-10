# Nota da infraestrutura (spec 036) — o que foi refeito nesta pasta depois da rodada

Escrita por quem mantém `scripts/critico/`, não pelo testador crítico. O `relatorio.md`, o `achados.json` e os roteiros em
`roteiros/` são **do agente, como ele os entregou às 21:48 de 09/12/2026** (conferidos byte a byte contra a cópia feita
na entrega). O que mudou depois, e por quê:

1. **TC-019 era defeito da ferramenta, e foi corrigido no mesmo PR.** O `anonimizar.mjs` (PEND-036-1) transformava
   palavras comuns em código, em cascata: a conta de sistema `USR-DEV-LOCAL` e as nove contas de teste têm nomes genéricos
   ("conta local…", "Testador crítico — Operador"), cada palavra delas virava `«conta …»`, e o texto trocado era relido
   pelas regras seguintes. As medições gravadas **durante** a rodada saíram assim (ilegíveis), e o `metricas.json` herdou
   o estrago em `telas[*].roteiro` e `telas[*].perfil`. Conserto: uma passada só; conta só pelo nome inteiro que pareça
   nome de pessoa (sem `USR-CRITICO-*`/`USR-DEV-*`); nome de instrutor isolado só em CAIXA ALTA (como os 181 estão no
   banco e na tela); troca por posição, preservando o acento do resto. Guarda: `tests/unidade/critico-so-local.test.ts`.
2. **As medições de `medicoes/` foram REFEITAS** com a ferramenta corrigida: 16 execuções dos 9 roteiros do agente, nas
   mesmas larguras e temas da primeira vez, sobre uma rodada preparada de novo com a **mesma cópia**
   (`remoto-20261208-182750.sql`), encerrada ao fim (banco de volta à cópia). Resultado: 32 arquivos, **0** cascatas,
   46 marcas de anonimização, e **nenhum** dos 145 nomes distintos de instrutor e de conta do banco local sobrevive
   (a única coincidência é a sigla "CIAARA-11", nome de uma conta, que não é pessoa). Passos que falharam na refeita:
   `o2-primeira-vez` 3 de 26, `e4-publicar` 3 de 16, `c1-encarregado-curso` 2 de 12 — são os mesmos pontos que o
   relatório descreve como instabilidade de leitura (a grade que muda de forma), não ajuste de roteiro.
   ⚠️ **Os números do `relatorio.md` e do `metricas.json` são os da PRIMEIRA execução (21:48)**; os de `medicoes/` são da
   refeita (madrugada de 10/12/2026). Tempo até usável e contagens variam entre as duas por serem medidos no Docker desta
   máquina — a leitura é a mesma (9 a 23 s contra a meta de 2 s).
3. **`metricas.json`: só `telas[*].roteiro` e `telas[*].perfil` foram reparados**, mecanicamente, a partir do campo
   `arquivo` da própria entrada (`<roteiro>--<perfil>--<largura>--<tema>`), que estava limpo. Nenhum número mudou.
4. As `capturas/` (42 fotos) são da refeita e ficam fora do git.

Nenhum achado do produto foi corrigido (pedido de Bernardo Villas Boas, 09/12/2026).
