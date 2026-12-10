import { describe, expect, it } from "vitest";

import {
  entreSegundaESabado,
  segundasDaJanela,
  semanaDaSegunda,
  semanasDaTurma,
  semanasDoAnoLetivo,
} from "@/lib/dominio/cronograma/semanas";

import { SEGUNDAS, TURMA, semanasSinteticas } from "./sintetico";

describe("spec 035 · as semanas da grade (FR-010, C-4)", () => {
  it("as segundas-feiras da janela, pela semana ISO — início numa quarta entra pela segunda anterior", () => {
    expect(segundasDaJanela("2027-05-10", "2027-06-18")).toEqual([...SEGUNDAS]);
    expect(segundasDaJanela("2027-05-12", "2027-05-12")).toEqual(["2027-05-10"]);
    expect(segundasDaJanela(null, "2027-05-12")).toEqual([]);
    expect(segundasDaJanela("2027-06-01", "2027-05-01")).toEqual([]);
  });

  it("o cabeçalho de quatro linhas: MÊS, «dd–dd» (seg–sex), segunda, número", () => {
    const s = semanaDaSegunda("2027-05-31");
    expect(s.mes).toBe("MAI");
    expect(s.faixa).toBe("31–04");
    expect(s.dias).toEqual([
      "2027-05-31",
      "2027-06-01",
      "2027-06-02",
      "2027-06-03",
      "2027-06-04",
      "2027-06-05",
    ]);
    expect(s.iso).toEqual({ ano: 2027, numero: 22 });
  });

  it("a numeração pula a semana que não conta («---») e mantém a que conta (LHFC)", () => {
    const semanas = semanasSinteticas();
    expect(semanas.map((s) => s.numero)).toEqual([1, 2, 3, null, 4, 5]);
    expect(semanas.map((s) => s.rotuloEspecial)).toEqual([
      null,
      null,
      null,
      "TREINAMENTO CIAA",
      null,
      "LHFC",
    ]);
    expect(semanas.every((s) => s.fase === null)).toBe(true);
  });

  it("sem semana especial, a numeração é a corrida do DSA", () => {
    expect(semanasDaTurma({ turma: TURMA, especiais: [] }).map((s) => s.numero)).toEqual([
      1, 2, 3, 4, 5, 6,
    ]);
  });

  it("semipresencial: a fase vem da etapa presencial; EAD pura é toda a distância", () => {
    const semi = semanasDaTurma({
      turma: {
        ...TURMA,
        modalidade: "semipresencial",
        inicioEtapaPresencial: "2027-05-24",
        terminoEtapaPresencial: "2027-05-28",
      },
      especiais: [],
    });
    expect(semi.map((s) => s.fase)).toEqual([
      "a_distancia",
      "a_distancia",
      "presencial",
      "a_distancia",
      "a_distancia",
      "a_distancia",
    ]);
    const ead = semanasDaTurma({ turma: { ...TURMA, modalidade: "ead" }, especiais: [] });
    expect(ead.every((s) => s.fase === "a_distancia")).toBe(true);
    const semEtapa = semanasDaTurma({
      turma: { ...TURMA, modalidade: "semipresencial" },
      especiais: [],
    });
    expect(semEtapa.every((s) => s.fase === null)).toBe(true);
  });

  it("as semanas do ano letivo: do menor início ao maior término", () => {
    const ano = semanasDoAnoLetivo([
      { dataInicio: "2027-05-10", dataTermino: "2027-12-16" },
      { dataInicio: "2027-01-05", dataTermino: "2027-12-17" },
      { dataInicio: null, dataTermino: null },
    ]);
    expect(ano[0]?.segunda).toBe("2027-01-04");
    expect(ano.at(-1)?.segunda).toBe("2027-12-13");
    expect(ano).toHaveLength(50);
    expect(ano.map((s) => s.numero)).toEqual(ano.map((_, i) => i + 1));
  });

  it("segunda a sábado conta; domingo não", () => {
    expect(entreSegundaESabado("2027-05-10")).toBe(true);
    expect(entreSegundaESabado("2027-05-15")).toBe(true);
    expect(entreSegundaESabado("2027-05-16")).toBe(false);
  });
});
