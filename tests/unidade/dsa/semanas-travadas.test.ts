/** Bloco 22 (spec 038, TC-032): as semanas publicadas e fora de alteração, onde Desativar pela lista é recusado. */
import { describe, expect, it } from "vitest";

import { chaveDaSemanaDaData, semanasTravadas } from "@/lib/dominio/dsa/semanas-travadas";

const e = (turmaId: string, semana: number, tipo: string, ocorridoEm: string) =>
  ({ turmaId, ano: 2026, semana, tipo, ocorridoEm }) as const;

describe("semanasTravadas", () => {
  it("publicada trava; em alteração destrava; alteração publicada trava de novo; só salva não trava", () => {
    const travadas = semanasTravadas([
      e("t1", 49, "publicado", "2026-12-04T10:00:00Z"),
      e("t1", 48, "publicado", "2026-11-27T10:00:00Z"),
      e("t1", 48, "alteracao_iniciada", "2026-12-01T10:00:00Z"),
      e("t1", 47, "publicado", "2026-11-20T10:00:00Z"),
      e("t1", 47, "alteracao_iniciada", "2026-11-21T10:00:00Z"),
      e("t1", 47, "alteracao_publicada", "2026-11-22T10:00:00Z"),
      e("t2", 49, "salvo", "2026-12-04T10:00:00Z"),
    ]);
    expect([...travadas].sort()).toEqual(["t1:2026-47", "t1:2026-49"]);
  });

  it("a chave da data é a da semana ISO dela", () => {
    expect(chaveDaSemanaDaData("t1", "2026-12-04")).toBe("t1:2026-49");
    expect(chaveDaSemanaDaData("t1", "data ruim")).toBeNull();
  });
});
