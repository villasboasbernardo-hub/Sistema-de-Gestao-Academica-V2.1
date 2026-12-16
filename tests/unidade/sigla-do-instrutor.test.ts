/**
 * Spec 044, item 15 — a sigla do instrutor, nas formas que os 183 cadastros de 16/12/2026 têm.
 */
import { describe, expect, it } from "vitest";

import { partesDaSigla, postoComSigla } from "@/lib/dominio/sigla-do-instrutor";

describe("spec 044, item 15 · a sigla na tela", () => {
  it.each([
    // praça da ativa: sem espaço antes do traço
    ["SO", "-HN", "SO-HN"],
    ["2ºSG", "FR", "2ºSG-FR"],
    ["3ºSG", "-CA", "3ºSG-CA"],
    // a reserva vai entre parênteses (instrutores 13 a 16)
    ["SO", "(RM1-HN)", "SO (RM1-HN)"],
    ["SO", "(RM1-MT)", "SO (RM1-MT)"],
    ["SO", "(RM1-ME)", "SO (RM1-ME)"],
    ["SO", "(RM1-FR)", "SO (RM1-FR)"],
    ["CMG", "(RM1)", "CMG (RM1)"],
    ["1ºTen", "(RM2-T)", "1ºTen (RM2-T)"],
    ["CF", "(T)", "CF (T)"],
    // oficial: IM, FN e EN entre parênteses, gravados com ou sem eles
    ["1ºTen", "(EN)", "1ºTen (EN)"],
    ["CC", "IM", "CC (IM)"],
    ["CT", "FN", "CT (FN)"],
    // oficial da Armada, sem nada: em branco, ou com CA gravado (instrutor 55)
    ["CF", null, "CF"],
    ["CC", "CA", "CC"],
    ["CMG", "(RM1-CA)", "CMG (RM1)"],
    // civil, posto desconhecido e lixo
    ["SC", "NS", "SC NS"],
    ["XYZ", "-", "XYZ"],
    ["", "-HN", "HN"],
  ])("%s com %s é %s", (posto, gravada, esperado) => {
    expect(postoComSigla(posto, gravada)).toBe(esperado);
  });

  it("separa a reserva da especialidade", () => {
    expect(partesDaSigla("(RM1-FR)")).toEqual({ reserva: "RM1", especialidade: "FR" });
    expect(partesDaSigla("(RM2-T)")).toEqual({ reserva: "RM2-T", especialidade: "" });
    expect(partesDaSigla("( RM2 - T )")).toEqual({ reserva: "RM2-T", especialidade: "" });
    expect(partesDaSigla("-RM")).toEqual({ reserva: "", especialidade: "RM" });
    expect(partesDaSigla("-TC")).toEqual({ reserva: "", especialidade: "TC" });
    expect(partesDaSigla(null)).toEqual({ reserva: "", especialidade: "" });
  });
});
