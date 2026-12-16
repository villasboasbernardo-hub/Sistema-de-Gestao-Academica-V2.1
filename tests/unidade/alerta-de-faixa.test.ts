/** Spec 044, item 1: o alerta de faixa semanal nasce desligado. */
import { describe, expect, it } from "vitest";

import { alertaDeFaixaLigado, CHAVE_DO_ALERTA_DE_FAIXA } from "@/lib/dominio/alerta-de-faixa";

const com = (valor: string) => [{ chave: CHAVE_DO_ALERTA_DE_FAIXA, valor }];

describe("o alerta de faixa semanal", () => {
  it("ausente, não lido ou com valor estranho: desligado", () => {
    expect(alertaDeFaixaLigado([])).toBe(false);
    expect(alertaDeFaixaLigado(null)).toBe(false);
    expect(alertaDeFaixaLigado(com("1"))).toBe(false);
    expect(alertaDeFaixaLigado([{ chave: "outra.chave", valor: "true" }])).toBe(false);
  });
  it("liga com «true» e desliga com «false»", () => {
    expect(alertaDeFaixaLigado(com("true"))).toBe(true);
    expect(alertaDeFaixaLigado(com("false"))).toBe(false);
  });
});
