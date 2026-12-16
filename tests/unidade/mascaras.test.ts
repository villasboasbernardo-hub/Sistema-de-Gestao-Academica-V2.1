/**
 * `FR-024` da spec 006 — as máscaras, com os casos literais da v2.0.
 *
 * ⚠️ O `FR-013` CITADO É O DA SPEC 016 DA v2.0 (NIP), NÃO O DESTA SPEC — onde `FR-013` é a ausência de
 * edição em linha.
 */
import { describe, expect, it } from "vitest";

import { limparMascara, mascararNip } from "@/lib/formato/mascaras";

describe("NIP · `00.0000.00` (spec 016 da v2.0, FR-013)", () => {
  it("oito dígitos formatam por inteiro", () => {
    expect(mascararNip("12345678")).toBe("12.3456.78");
  });
  it("enquanto se digita, formata só o que há, sem inventar zero", () => {
    expect(mascararNip("123")).toBe("12.3");
  });
  it("dígito além do oitavo e letra são descartados", () => {
    expect(mascararNip("12a345678999")).toBe("12.3456.78");
  });
});

describe("limpeza · devolve só os dígitos", () => {
  it("tira pontuação, espaço e parêntese", () => {
    expect(limparMascara("(21) 98765-4321")).toBe("21987654321");
    expect(limparMascara("123.456.789-01")).toBe("12345678901");
  });
  it("máscara sobre valor já mascarado não duplica pontuação", () => {
    expect(mascararNip("12.3456.78")).toBe("12.3456.78");
  });
});
