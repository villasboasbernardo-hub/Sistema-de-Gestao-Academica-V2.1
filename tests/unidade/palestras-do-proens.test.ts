/** Bloco 30 (spec 046, item 9) — a palestra do PROENS vale só para a turma ligada a ela. */
import { describe, expect, it } from "vitest";

import { previstasDaTurma, type AecPrevista } from "@/lib/dominio/atividades/previstas";

const p = (id: string): AecPrevista => ({
  id,
  codigo: id,
  nome: id,
  tipoValor: "Palestra",
  tipoRotulo: "Palestra",
  taPrevistos: null,
  disciplina: null,
  obrigatoria: true,
  ordem: 1,
});
const TODAS = [p("curriculo"), p("proens-desta"), p("proens-de-outra")];
const SO_PROENS = new Set(["proens-desta", "proens-de-outra"]);

describe("as previstas da turma com o PROENS", () => {
  it("a do PROENS de outra turma do mesmo currículo fica de fora", () => {
    const ligadas = new Map([["proens-desta", { soDoProens: true, epoca: null }]]);
    expect(previstasDaTurma(TODAS, SO_PROENS, ligadas).map((x) => x.id)).toEqual([
      "curriculo",
      "proens-desta",
    ]);
  });
  it("a do currículo ganha a época, sem repetir", () => {
    const epoca = { inicio: "2027-01-11", fim: "2027-01-15" };
    const ligadas = new Map([["curriculo", { soDoProens: false, epoca }]]);
    const lista = previstasDaTurma(TODAS, SO_PROENS, ligadas);
    expect(lista.map((x) => x.id)).toEqual(["curriculo"]);
    expect(lista[0]?.proens?.epoca).toEqual(epoca);
  });
  it("sem PROENS (banco anterior), o quadro é o do currículo", () => {
    expect(previstasDaTurma([p("curriculo")], new Set(), new Map())).toEqual([p("curriculo")]);
  });
});
