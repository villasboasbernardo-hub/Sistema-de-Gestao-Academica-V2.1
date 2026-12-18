/**
 * Bloco 32 («preencher o cronograma» da rodada de fluxo): para onde a edição do cronograma vai depois de gravar uma célula pelo teclado.
 */
import { describe, expect, it } from "vitest";

import { direcaoDaTecla, proximaCelula } from "@/app/(app)/cronograma/proxima-celula";

/* Linhas: 0 editável, 1 total (não), 2 editável, 3 editável. Quatro semanas. */
const EDITAVEIS = [true, false, true, true];

describe("direcaoDaTecla", () => {
  it("Tab e Enter movem; Shift inverte; outra tecla não move", () => {
    expect(direcaoDaTecla("Tab", false)).toBe("direita");
    expect(direcaoDaTecla("Tab", true)).toBe("esquerda");
    expect(direcaoDaTecla("Enter", false)).toBe("baixo");
    expect(direcaoDaTecla("Enter", true)).toBe("cima");
    expect(direcaoDaTecla("Escape", false)).toBeNull();
    expect(direcaoDaTecla("a", true)).toBeNull();
  });
});

describe("proximaCelula", () => {
  it("Tab anda na linha", () => {
    expect(proximaCelula(EDITAVEIS, 4, { linha: 0, semana: 1 }, "direita")).toEqual({
      linha: 0,
      semana: 2,
    });
  });

  it("no fim da linha, Tab vai à primeira semana da próxima linha EDITÁVEL, pulando o total", () => {
    expect(proximaCelula(EDITAVEIS, 4, { linha: 0, semana: 3 }, "direita")).toEqual({
      linha: 2,
      semana: 0,
    });
  });

  it("no começo da linha, Shift+Tab volta à última semana da linha editável anterior", () => {
    expect(proximaCelula(EDITAVEIS, 4, { linha: 2, semana: 0 }, "esquerda")).toEqual({
      linha: 0,
      semana: 3,
    });
  });

  it("Enter desce na mesma semana, pulando a linha não editável; Shift+Enter sobe", () => {
    expect(proximaCelula(EDITAVEIS, 4, { linha: 0, semana: 2 }, "baixo")).toEqual({
      linha: 2,
      semana: 2,
    });
    expect(proximaCelula(EDITAVEIS, 4, { linha: 2, semana: 2 }, "cima")).toEqual({
      linha: 0,
      semana: 2,
    });
  });

  it("no fim da grade a edição fecha (null), nos quatro sentidos", () => {
    expect(proximaCelula(EDITAVEIS, 4, { linha: 3, semana: 3 }, "direita")).toBeNull();
    expect(proximaCelula(EDITAVEIS, 4, { linha: 0, semana: 0 }, "esquerda")).toBeNull();
    expect(proximaCelula(EDITAVEIS, 4, { linha: 3, semana: 1 }, "baixo")).toBeNull();
    expect(proximaCelula(EDITAVEIS, 4, { linha: 0, semana: 1 }, "cima")).toBeNull();
  });

  it("grade sem semana não tem para onde ir", () => {
    expect(proximaCelula(EDITAVEIS, 0, { linha: 0, semana: 0 }, "direita")).toBeNull();
  });
});
