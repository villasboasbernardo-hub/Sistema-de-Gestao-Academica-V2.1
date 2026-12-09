/**
 * ENCERRAR RODADA do testador crítico — derruba o servidor e devolve o banco LOCAL ao estado da cópia.
 *
 *     node scripts/critico/encerrar_rodada.mjs [--so-servidor]
 *
 * Lê `.critico/rodada.json` (escrito por `preparar_rodada.mjs`): mata o servidor da porta da rodada e
 * restaura de novo a MESMA cópia do remoto que a rodada usou — o que o agente lançou, editou ou excluiu
 * durante a crítica sai do banco local. Nada no remoto: a restauração é pelo
 * `dado_do_remoto --da-copia <arquivo>`, que não tem `--linked`.
 *
 * `--so-servidor` só derruba o servidor (é o que `preparar_rodada` chama antes de começar de novo).
 *
 * ⚠️ **NÃO HÁ "VOLTAR" PARA O QUE O AGENTE ESCREVEU EM `docs/critica/`** — isso é o produto da rodada e
 *    fica. O que se desfaz é o dado do banco local, que é descartável por definição.
 */
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, unlinkSync } from "node:fs";
import { resolve } from "node:path";

import { PASTA_DE_ESTADO, RAIZ, lerStackLocal, tratarRecusa } from "./ambiente.mjs";

const soServidor = process.argv.includes("--so-servidor");

function derrubar(pid) {
  if (!pid) return "sem pid registrado";
  if (process.platform === "win32") {
    const r = spawnSync("taskkill", ["/PID", String(pid), "/T", "/F"], { encoding: "utf-8" });
    return r.status === 0 ? `servidor ${pid} derrubado` : `servidor ${pid} ja nao estava no ar`;
  }
  try {
    process.kill(-pid, "SIGTERM");
    return `servidor ${pid} derrubado`;
  } catch {
    return `servidor ${pid} ja nao estava no ar`;
  }
}

function main() {
  lerStackLocal(); // o porteiro, mesmo aqui: nada deste script roda fora do stack local
  const arquivo = resolve(PASTA_DE_ESTADO, "rodada.json");
  if (!existsSync(arquivo)) {
    console.log("[critico] nao ha rodada em curso (.critico/rodada.json ausente). Nada a fazer.");
    return 0;
  }
  const estado = JSON.parse(readFileSync(arquivo, "utf-8"));
  console.log(`[critico] ${derrubar(estado.pid)} (porta ${estado.porta})`);
  if (soServidor) return 0;

  if (estado.copia) {
    console.log(`[critico] devolvendo o banco LOCAL ao estado da copia ${estado.copia}`);
    // Linha de comando única (sem `args` + `shell: true`, que o Node 24 avisa); o caminho da cópia vai entre aspas.
    const r = spawnSync(
      `python -X utf8 -m scripts.manutencao.dado_do_remoto --da-copia "${estado.copia}"`,
      { cwd: RAIZ, stdio: "inherit", shell: true },
    );
    if (r.status !== 0) {
      console.error(
        `[ABORTADO] a restauracao da copia falhou (saida ${r.status}). O servidor ja caiu; o banco ficou como estava.`,
      );
      return 6;
    }
  }
  unlinkSync(arquivo);
  console.log("\nPRONTO. Rodada encerrada: servidor fora do ar e banco local no estado da copia.");
  return 0;
}

try {
  process.exit(main());
} catch (erro) {
  process.exit(tratarRecusa(erro));
}
