/**
 * Spec 035, terceira emenda de 08/12/2026 (D-E19): o cabeçalho do mês mesclado e as faixas contíguas das grades anuais.
 */
import { describe, expect, it } from "vitest";

import { faixasContiguas, gruposDeMes } from "@/lib/dominio/cronograma/cabecalho";
import { semanasDoAnoLetivo } from "@/lib/dominio/cronograma/semanas";

describe("D-E19 · o mês é UMA célula mesclada por grupo de semanas seguidas", () => {
  it("agrupa pelo mês da segunda-feira e soma as semanas de cada grupo até o total", () => {
    const semanas = semanasDoAnoLetivo([{ dataInicio: "2026-01-05", dataTermino: "2026-03-13" }]);
    const grupos = gruposDeMes(semanas);
    expect(grupos.map((g) => g.mes)).toEqual(["JAN", "FEV", "MAR"]);
    expect(grupos.reduce((s, g) => s + g.semanas, 0)).toBe(semanas.length);
    expect(grupos[0]).toEqual({ mes: "JAN", semanas: 4 });
  });

  it("o mesmo mês separado por outro vira dois grupos (a ordem é a das colunas)", () => {
    expect(gruposDeMes([{ mes: "JAN" }, { mes: "FEV" }, { mes: "JAN" }])).toEqual([
      { mes: "JAN", semanas: 1 },
      { mes: "FEV", semanas: 1 },
      { mes: "JAN", semanas: 1 },
    ]);
    expect(gruposDeMes([])).toEqual([]);
  });
});

describe("D-E19 · a faixa mesclada da primeira à última semana contígua", () => {
  it("a mesma chave em semanas seguidas é uma faixa; a troca e o vazio quebram; o vazio nunca se mescla", () => {
    expect(faixasContiguas(["a", "a", "a", null, null, "b", "a"])).toEqual([
      { de: 0, semanas: 3, chave: "a" },
      { de: 3, semanas: 1, chave: null },
      { de: 4, semanas: 1, chave: null },
      { de: 5, semanas: 1, chave: "b" },
      { de: 6, semanas: 1, chave: "a" },
    ]);
  });

  it("a sobreposição recebe chave própria por semana e por isso não se mescla com a turma", () => {
    const faixas = faixasContiguas(["t1", "sobreposta:2026-02-02", "t1"]);
    expect(faixas).toHaveLength(3);
    expect(faixas.map((f) => f.semanas)).toEqual([1, 1, 1]);
  });
});
