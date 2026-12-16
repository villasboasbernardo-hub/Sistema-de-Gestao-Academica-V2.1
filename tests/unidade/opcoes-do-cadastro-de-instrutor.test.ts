import { describe, expect, it } from "vitest";

import {
  CATEGORIAS,
  comValorAntigo,
  ESCOLARIDADES,
  ESPECIALIDADES,
  especialidadeNaLista,
  especialidadeParaGravar,
  especialidadesDoPosto,
  foraDaLista,
} from "@/lib/dominio/opcoes-do-cadastro-de-instrutor";

describe("spec 043, FR-008 · as listas do cadastro de instrutor", () => {
  it("são as da spec 016 herdada", () => {
    expect(ESCOLARIDADES.map((o) => o.valor)).toEqual([
      "Nível médio",
      "Graduação",
      "Pós-Graduação",
      "Mestrado",
      "Doutorado",
    ]);
    expect(CATEGORIAS.map((o) => o.valor)).toEqual(["Militar da Ativa", "TTC", "SCNS", "MMN"]);
    expect(CATEGORIAS[2]?.rotulo).toBe("SCNS - Servidor Civil");
    expect(ESPECIALIDADES).toHaveLength(59);
    expect(ESPECIALIDADES).toContainEqual({ valor: "NS", rotulo: "NS - Nível Superior" });
    expect(ESPECIALIDADES).toContainEqual({ valor: "HN", rotulo: "HN - Hidrografia e Navegação" });
  });

  it("toda sigla mostra o nome ao lado", () => {
    for (const o of ESPECIALIDADES) expect(o.rotulo).toMatch(new RegExp(`^${o.valor} - \\S`));
  });

  it("CA é Corpo da Armada para oficial e Caldeira para praça; sem círculo, o rótulo traz os dois", () => {
    const ca = (posto: string) =>
      especialidadesDoPosto(posto).find((o) => o.valor === "CA")?.rotulo;
    expect(ca("CC")).toBe("CA - Corpo da Armada");
    expect(ca("2ºSG")).toBe("CA - Caldeira");
    expect(ca("")).toBe("CA - Corpo da Armada (oficial) ou Caldeira (praça)");
    expect(especialidadesDoPosto("2ºSG").map((o) => o.valor)).toEqual(
      ESPECIALIDADES.map((o) => o.valor),
    );
  });

  it("o valor antigo fora da lista continua como opção, e o vazio não vira opção", () => {
    expect(comValorAntigo(CATEGORIAS, "Militar").at(-1)).toEqual({
      valor: "Militar",
      rotulo: "Militar (fora da lista)",
    });
    expect(comValorAntigo(CATEGORIAS, "TTC")).toBe(CATEGORIAS);
    expect(comValorAntigo(CATEGORIAS, "")).toBe(CATEGORIAS);
    expect(foraDaLista("", CATEGORIAS)).toBe(false);
  });
});

describe("spec 043, FR-008 · a especialidade gravada e a lista", () => {
  it.each([
    ["-HN", "HN"],
    ["(T)", "T"],
    ["(RM2-T)", "RM2-T"],
    ["(RM1)", "RM1"],
    ["(RM1-T)", "RM1-T"],
    ["(RM2)", "RM2"],
    ["NS", "NS"],
    ["CA", "CA"],
  ])("%s aparece como %s", (gravada, sigla) => {
    expect(especialidadeNaLista(gravada)).toBe(sigla);
  });

  it.each(["(RM1-HN)", "(RM1-MT)", "XX", "-", "toString"])(
    "%s não está no catálogo e fica como está",
    (gravada) => {
      expect(especialidadeNaLista(gravada)).toBe(gravada);
      expect(foraDaLista(especialidadeNaLista(gravada), ESPECIALIDADES)).toBe(true);
    },
  );

  const gravar = (escolhida: string, posto: string, gravada = "", postoGravado = posto) =>
    especialidadeParaGravar({ escolhida, posto, gravada, postoGravado });

  it("escolha nova sai no formato do posto: praça com hífen, oficial entre parênteses", () => {
    expect(gravar("HN", "1ºSG")).toBe("-HN");
    expect(gravar("HN", "CB")).toBe("-HN");
    expect(gravar("HN", "MN")).toBe("-HN");
    expect(gravar("T", "CT")).toBe("(T)");
    expect(gravar("NS", "SC")).toBe("NS");
    expect(gravar("RM1", "SO")).toBe("(RM1)");
    expect(gravar("RM2-T", "1ºTen")).toBe("(RM2-T)");
    expect(gravar("RM", "SO")).toBe("-RM");
    expect(gravar("", "CT", "(T)")).toBe("");
  });

  it("⚠️ gravar sem mexer devolve o texto gravado, letra por letra", () => {
    for (const gravada of ["-HN", "CA", "NS", "(RM1-MT)", "XX", "-", ""]) {
      expect(gravar(especialidadeNaLista(gravada), "CC", gravada)).toBe(gravada);
    }
  });

  it("a praça que virou oficial ganha o formato do posto novo; o fora da lista não é tocado", () => {
    expect(gravar("HN", "2ºTen", "-HN", "SO")).toBe("(HN)");
    expect(gravar("XX", "2ºTen", "XX", "SO")).toBe("XX");
  });
});
