/**
 * Bloco 22 (spec 038, achado TC-037 do teste crítico de 10/12/2026) — o dia fora do período da turma no DSA.
 * Casos sintéticos; o que se prova é a regra (alerta, nunca recusa — `RN-DEG-02`), sem banco.
 */
import { describe, expect, it } from "vitest";

import {
  alertaForaDoPeriodo,
  diasForaDoPeriodo,
  type PeriodoDaTurma,
} from "@/lib/dominio/dsa/periodo-da-turma";

/* A semana de 14 a 19/12/2026 (segunda a sábado); a turma termina na quarta, 16/12. */
const SEMANA = ["2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18", "2026-12-19"];
const turma = (inicio: string | null, termino: string | null): PeriodoDaTurma => ({
  inicio,
  termino,
});

describe("diasForaDoPeriodo", () => {
  it("os dias depois do término, com o término inclusive dentro", () => {
    expect(diasForaDoPeriodo(turma("2026-02-02", "2026-12-16"), SEMANA)).toEqual({
      antes: [],
      depois: ["2026-12-17", "2026-12-18", "2026-12-19"],
    });
  });

  it("os dias antes do início, com o início inclusive dentro", () => {
    expect(diasForaDoPeriodo(turma("2026-12-16", "2027-06-30"), SEMANA)).toEqual({
      antes: ["2026-12-14", "2026-12-15"],
      depois: [],
    });
  });

  it("sem data, nada fica de fora (a ausência não inventa período)", () => {
    expect(diasForaDoPeriodo(turma(null, null), SEMANA)).toEqual({ antes: [], depois: [] });
  });

  it("aceita timestamp: só a data conta", () => {
    expect(
      diasForaDoPeriodo(turma("2026-02-02", "2026-12-18T00:00:00+00:00"), SEMANA).depois,
    ).toEqual(["2026-12-19"]);
  });
});

describe("alertaForaDoPeriodo", () => {
  it("depois do término: alerta com a data do término", () => {
    expect(alertaForaDoPeriodo(turma("2026-02-02", "2026-12-16"), "2026-12-17")).toBe(
      "Depois do término da turma (16/12/2026): o lançamento é aceito — confira a data, ou o término em «Editar turma».",
    );
  });

  it("antes do início: alerta com a data do início", () => {
    expect(alertaForaDoPeriodo(turma("2026-12-16", null), "2026-12-15")).toBe(
      "Antes do início da turma (16/12/2026): o lançamento é aceito — confira a data, ou o início em «Editar turma».",
    );
  });

  it("dentro do período, e no próprio término: nada", () => {
    expect(alertaForaDoPeriodo(turma("2026-02-02", "2026-12-16"), "2026-12-16")).toBeNull();
    expect(alertaForaDoPeriodo(turma("2026-02-02", "2026-12-16"), "2026-02-02")).toBeNull();
  });

  it("sem período: nada", () => {
    expect(alertaForaDoPeriodo(turma(null, null), "2026-12-17")).toBeNull();
  });
});
