/** Spec 044, item 14 — a grade de preferências: o ciclo da célula, a leitura e o que o servidor aceita. */
import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { alternarCelula, CELULAS_DA_GRADE, lerGrade } from "@/lib/dominio/disponibilidade-semanal";
import { esquemaDeEdicaoDeInstrutor } from "@/lib/validacao/instrutor";

describe("spec 044, item 14 · a grade da semana", () => {
  it("a célula passa de indiferente a preferência, a nunca, e volta sem deixar resto", () => {
    const um = alternarCelula({ sexta_tarde: "nunca" }, "segunda_manha");
    expect(um).toEqual({ sexta_tarde: "nunca", segunda_manha: "preferencia" });
    const dois = alternarCelula(um, "segunda_manha");
    expect(dois.segunda_manha).toBe("nunca");
    expect(alternarCelula(dois, "segunda_manha")).toEqual({ sexta_tarde: "nunca" });
  });

  it("são dez células, e as mesmas que o banco confere", () => {
    expect(CELULAS_DA_GRADE).toHaveLength(10);
    const migration = readFileSync(
      "supabase/migrations/20261216101530_disponibilidade_semanal.sql",
      "utf8",
    );
    for (const c of CELULAS_DA_GRADE) expect(migration).toContain(`'${c}'`);
  });

  it("o que não se reconhece é indiferente", () => {
    expect(lerGrade({ segunda_manha: "nunca", sabado: "nunca", terca_tarde: "talvez" })).toEqual({
      segunda_manha: "nunca",
    });
    for (const lixo of [null, undefined, "x", 3, []]) expect(lerGrade(lixo)).toEqual({});
  });

  it("o servidor recusa célula e valor estranhos, e aceita a tela sem grade", () => {
    const ficha = (grade: object) =>
      esquemaDeEdicaoDeInstrutor.safeParse({
        id: "00000000-0000-4000-8000-000000000001",
        funcional: { posto_graduacao: "CT", nome_completo: "A", categoria: "TTC", om: "CHM" },
        ...grade,
      });
    expect(ficha({}).data?.disponibilidade_semanal).toBeUndefined();
    expect(ficha({ disponibilidade_semanal: { sexta_tarde: "nunca" } }).success).toBe(true);
    expect(ficha({ disponibilidade_semanal: { sabado_manha: "nunca" } }).success).toBe(false);
    expect(ficha({ disponibilidade_semanal: { sexta_tarde: "talvez" } }).success).toBe(false);
  });
});
