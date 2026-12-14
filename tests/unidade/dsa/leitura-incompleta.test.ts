/**
 * `lib/dominio/dsa/leitura-incompleta.ts` — Bloco 21 (TC-002, TC-004, TC-005).
 */
import { describe, expect, it } from "vitest";

import { leituraDaSemana, LISTAS_DO_RELOGIO } from "@/lib/dominio/dsa/leitura-incompleta";

describe("leituraDaSemana", () => {
  it("sem erro, a semana está inteira e não há motivo", () => {
    const l = leituraDaSemana([]);
    expect(l.incompleta).toBe(false);
    expect(l.motivo).toBeNull();
    expect(l.falhou(...LISTAS_DO_RELOGIO)).toBe(false);
  });

  it("com erro, o motivo nomeia as listas sem repetir e manda recarregar", () => {
    const l = leituraDaSemana([
      { lista: "vigências", mensagem: "canceling statement due to statement timeout" },
      { lista: "unidades da turma", mensagem: "x" },
      { lista: "vigências", mensagem: "y" },
    ]);
    expect(l.incompleta).toBe(true);
    expect(l.listas).toEqual(["vigências", "unidades da turma"]);
    expect(l.motivo).toBe(
      "parte da semana não foi lida (vigências, unidades da turma) — recarregue a página",
    );
  });

  it("falhou responde por lista: o relógio falhou, a situação não", () => {
    const l = leituraDaSemana([{ lista: "regime da turma", mensagem: "x" }]);
    expect(l.falhou(...LISTAS_DO_RELOGIO)).toBe(true);
    expect(l.falhou("situação das disciplinas", "ocupação acumulada")).toBe(false);
  });
});
