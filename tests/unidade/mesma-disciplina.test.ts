/**
 * Quando dois nomes são a mesma disciplina do curso — spec 044, itens 8 e 17.
 *
 * ⚠️ OS CASOS SÃO OS DO BANCO: a lista mora em `supabase/tests/163_mesma_disciplina.sql`, e os dois lados a rodam. Se a tela e
 *    o banco discordarem, um dos dois reprova.
 */
import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { agruparPorCursoENome } from "@/lib/dominio/habilitacao-por-curso";

type Caso = { readonly a: string; readonly b: string; readonly mesma: boolean };

const sql = readFileSync("supabase/tests/163_mesma_disciplina.sql", "utf8");
const casos = JSON.parse(sql.split("$casos$")[1] ?? "[]") as Caso[];

const disciplina = (id: string, nome: string, versao: number) => ({
  id,
  nome,
  cursoId: "curso",
  sigla: "CURSO",
  curriculo: { versao, rotulo: `Currículo ${versao}` },
});

describe("a mesma disciplina em currículos diferentes", () => {
  it("a lista do banco foi lida, com os dois lados", () => {
    expect(casos.filter((c) => c.mesma).length).toBeGreaterThan(5);
    expect(casos.filter((c) => !c.mesma).length).toBeGreaterThan(5);
  });

  it.each(casos)("«$a» × «$b» → $mesma", ({ a, b, mesma }) => {
    for (const [x, y] of [
      [a, b],
      [b, a],
    ] as const) {
      const grupos = agruparPorCursoENome([disciplina("1", x, 1), disciplina("2", y, 2)]);
      expect(grupos).toHaveLength(mesma ? 1 : 2);
    }
  });

  it("duas parecidas no MESMO currículo são duas disciplinas", () => {
    expect(
      agruparPorCursoENome([
        disciplina("1", "OCEANOGRAFIA", 1),
        disciplina("2", "OCEANOGRAFIO", 1),
      ]),
    ).toHaveLength(2);
  });
});
