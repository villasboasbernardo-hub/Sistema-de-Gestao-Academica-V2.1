# Quickstart — Spec 036: uma rodada do testador crítico, do zero

Pré-requisitos: Docker Desktop aberto; `pnpm db:start`; ao menos uma cópia do remoto em
`%LOCALAPPDATA%\ciaara-11\copias-do-remoto` (`python -m scripts.manutencao.dado_do_remoto --somente-copia` a cria — é o
único passo que lê o remoto, e é só leitura).

```powershell
# 1. preparar: local conferido → cópia mais recente no banco local → 9 contas → build → sistema na 3200
node scripts/critico/preparar_rodada.mjs            # ou --sem-build para reaproveitar a .next

# 2. medir uma tela, com um perfil
node scripts/critico/percorrer.mjs --url /turmas --perfil operador --saida docs/critica/2026-12-09-amostra

# 3. percorrer um roteiro nas três larguras e no tema noturno
node scripts/critico/percorrer.mjs --roteiro docs/critica/2026-12-09-amostra/roteiros/dsa.json --larguras --tema escuro --saida docs/critica/2026-12-09-amostra

# 4. encerrar: servidor fora do ar, banco local de volta ao estado da cópia
node scripts/critico/encerrar_rodada.mjs
```

Esperado: o `preparar` termina com `PRONTO. Sistema em http://localhost:3200/login`; cada `percorrer` escreve
`medicoes/<roteiro>--<perfil>--<largura>--<tema>.md` e `.json` na pasta de saída e as fotos em `capturas/` (fora do
git); o `encerrar` termina com `Rodada encerrada`. Em qualquer passo, um endereço que não seja local produz `[RECUSADO]` e
saída 3 antes de qualquer escrita.
