/**
 * Spec 044, item 3: toda Server Action que escreve no previsto do cronograma leva o período à página da turma. Guarda por
 * leitura do código, sem comentário (regra 9.1.1): a ação nova que esquecer reprova aqui.
 */
import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

const codigo = readFileSync("lib/acoes/cronograma.ts", "utf8")
  .replace(/\/\*[\s\S]*?\*\//g, "")
  .replace(/^\s*\/\/.*$/gm, "");

/** Cada função exportada, com o corpo até a próxima função do arquivo. */
const acoes = [
  ...codigo.matchAll(
    /export async function (\w+)([\s\S]*?)(?=\n(?:export )?(?:async )?function |$)/g,
  ),
].map((m) => ({ nome: m[1]!, corpo: m[2]! }));

const ESCREVE = [
  /from\("cronograma_(?:celulas|linhas)"\)\s*\.(?:insert|update|upsert)/,
  /gravar_previsto_da_turma/,
  /gravarRealce\(/,
];

/** Escreve e não sincroniza, com o motivo. */
const ISENTAS: Record<string, string> = {
  excluirCronograma: "sem cronograma não há semana: o período da ficha fica (D-8)",
};

describe("toda escrita no previsto leva o período à ficha", () => {
  const escrevem = acoes.filter((a) => ESCREVE.some((r) => r.test(a.corpo)));

  it("a varredura enxerga as ações que escrevem (controle positivo)", () => {
    expect(escrevem.map((a) => a.nome)).toEqual(
      expect.arrayContaining([
        "gravarCelulaDoPrevisto",
        "gravarLinhaDoPrevisto",
        "criarCronograma",
      ]),
    );
  });

  it("todas chamam acompanharPeriodo, ou estão na lista com o motivo", () => {
    const faltam = escrevem
      .filter((a) => !a.corpo.includes("acompanharPeriodo(") && !(a.nome in ISENTAS))
      .map((a) => a.nome);
    expect(faltam).toEqual([]);
  });
});
