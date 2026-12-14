/**
 * Bloco 22 (spec 038, achado TC-029) — o tipo da avaliação sugerido pelo instrumento do item do currículo, e a opção
 * de marcação da carga fora da lista. Casos sintéticos (a lista de tipos tem a forma da `config_listas`).
 */
import { describe, expect, it } from "vitest";

import { tipoPeloItem, tiposParaEscolher } from "@/lib/dominio/dsa/tipo-da-avaliacao";

const TIPOS = [
  "Prova Escrita",
  "Prova Prática",
  "Trabalho",
  "Apresentação/Seminário",
  "Recuperação",
  "Nao informado (execucao orfa)",
  "Prova Oral",
];
const INSTRUMENTOS = [
  { id: "1", valor: "PE", rotulo: "PE — Prova Escrita" },
  { id: "2", valor: "PM", rotulo: "PM — Prova Mista" },
  { id: "3", valor: "TG", rotulo: "TG — Trabalho em Grupo" },
  { id: "4", valor: "PP", rotulo: "PP — Prova Prática" },
];

describe("tiposParaEscolher", () => {
  it("a marcação da carga («Não informado») não é oferecida", () => {
    expect(tiposParaEscolher(TIPOS)).not.toContain("Nao informado (execucao orfa)");
    expect(tiposParaEscolher(TIPOS)).toHaveLength(6);
  });
});

describe("tipoPeloItem", () => {
  it("o nome do instrumento igual a um tipo (sem acento nem caixa) é o tipo", () => {
    expect(tipoPeloItem("PE 2 (UE 3)", INSTRUMENTOS, TIPOS)).toBe("Prova Escrita");
    expect(tipoPeloItem("PP 1", INSTRUMENTOS, TIPOS)).toBe("Prova Prática");
  });

  it("instrumento de trabalho → «Trabalho»", () => {
    expect(tipoPeloItem("TG 1", INSTRUMENTOS, TIPOS)).toBe("Trabalho");
  });

  it("sem correspondência (Prova Mista), nada é sugerido — a pessoa escolhe", () => {
    expect(tipoPeloItem("PM 2", INSTRUMENTOS, TIPOS)).toBeNull();
    expect(tipoPeloItem("XX 1", INSTRUMENTOS, TIPOS)).toBeNull();
  });
});
