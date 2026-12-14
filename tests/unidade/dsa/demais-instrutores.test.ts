/**
 * Bloco 22 (spec 038, TC-036; decisão de Bernardo Villas Boas de 13/12/2026: «seletor com instrutores cadastrados +
 * opção "outro (nome livre)"»). Casos sintéticos.
 */
import { describe, expect, it } from "vitest";

import {
  MAXIMO_DE_DEMAIS,
  acrescentarDemais,
  demaisParaGravar,
} from "@/lib/dominio/dsa/demais-instrutores";

describe("os demais instrutores (fora da aula)", () => {
  it("acrescenta o nome do cadastro ou o livre, sem repetir e sem vazio", () => {
    expect(acrescentarDemais([], "CT Fulano")).toEqual(["CT Fulano"]);
    expect(acrescentarDemais(["CT Fulano"], " CT Fulano ")).toEqual(["CT Fulano"]);
    expect(acrescentarDemais(["CT Fulano"], "   ")).toEqual(["CT Fulano"]);
  });

  it("no máximo cinco, como o banco guarda (outros_instrutores ≤ 5)", () => {
    const cinco = ["A", "B", "C", "D", "E"];
    expect(MAXIMO_DE_DEMAIS).toBe(5);
    expect(acrescentarDemais(cinco, "F")).toEqual(cinco);
  });

  it("o nome livre ainda no campo vai junto (o mesmo «/» do documento)", () => {
    expect(demaisParaGravar(["CT Fulano"], "1ºTen B. / SO C.")).toEqual([
      "CT Fulano",
      "1ºTen B.",
      "SO C.",
    ]);
    expect(demaisParaGravar([], "")).toEqual([]);
    expect(demaisParaGravar(["SO C."], "SO C.")).toEqual(["SO C."]);
  });
});
