import { describe, expect, it } from "vitest";

import {
  CATEGORIAS_DE_INSTRUTOR,
  categoriaDeHoje,
  grafiasDaCategoria,
  rotuloDaCategoria,
} from "@/lib/dominio/categoria-de-instrutor";
import {
  comValorAntigo,
  ESCOLARIDADES,
  ESPECIALIDADES,
  especialidadesEmUso,
  foraDaLista,
  foraDoCatalogo,
  omParaGravar,
  OPCOES_DE_RESERVA,
  opcoesDeEspecialidade,
  outrasEspecialidades,
  siglaParaGravar,
} from "@/lib/dominio/opcoes-do-cadastro-de-instrutor";
import { RESERVAS } from "@/lib/dominio/sigla-do-instrutor";

describe("spec 043, FR-008 · as listas do cadastro de instrutor", () => {
  it("a escolaridade é a da spec 016 herdada, e o catálogo tem as siglas com o nome ao lado", () => {
    expect(ESCOLARIDADES.map((o) => o.valor)).toEqual([
      "Nível médio",
      "Graduação",
      "Pós-Graduação",
      "Mestrado",
      "Doutorado",
    ]);
    expect(ESPECIALIDADES).toContainEqual({ valor: "HN", rotulo: "HN - Hidrografia e Navegação" });
    for (const o of ESPECIALIDADES) expect(o.rotulo).toMatch(new RegExp(`^${o.valor} - \\S`));
  });

  it("o valor antigo fora da lista continua como opção, e o vazio não vira opção", () => {
    expect(comValorAntigo(CATEGORIAS_DE_INSTRUTOR, "Militar").at(-1)).toEqual({
      valor: "Militar",
      rotulo: "Militar (fora da lista)",
    });
    expect(comValorAntigo(CATEGORIAS_DE_INSTRUTOR, "TTC")).toBe(CATEGORIAS_DE_INSTRUTOR);
    expect(foraDaLista("", CATEGORIAS_DE_INSTRUTOR)).toBe(false);
  });
});

describe("spec 044, item 12 · categoria", () => {
  it("são quatro, com TTC por extenso, e SCNS deixa de ser opção", () => {
    expect(CATEGORIAS_DE_INSTRUTOR.map((o) => o.valor)).toEqual([
      "Militar da ativa",
      "Servidor Civil",
      "TTC",
      "MMN",
    ]);
    expect(rotuloDaCategoria("TTC")).toBe("Tarefa por Tempo Certo (TTC)");
  });

  it("a grafia antiga e a de hoje são a mesma, na tela e no filtro; texto estranho fica como está", () => {
    expect(rotuloDaCategoria("Militar da Ativa")).toBe("Militar da ativa");
    expect(rotuloDaCategoria("SCNS")).toBe("Servidor Civil");
    expect(grafiasDaCategoria("Militar da Ativa")).toEqual([
      "Militar da ativa",
      "Militar da Ativa",
    ]);
    expect(grafiasDaCategoria("Servidor Civil")).toEqual(["Servidor Civil", "SCNS"]);
    expect(grafiasDaCategoria("TTC")).toEqual(["TTC"]);
    expect(categoriaDeHoje("Militar")).toBe("Militar");
    expect(rotuloDaCategoria("toString")).toBe("toString");
  });
});

describe("spec 044, itens 12 e 13 · as listas montadas dos cadastros", () => {
  const gravadas = ["-HN", "-HN", "(RM1-MT)", "(T)", "(RM2-T)", "CA", null, "(EN)"];

  it("a especialidade em uso, sem repetir, mais NS e EBTT; a reserva e o T não entram", () => {
    expect(especialidadesEmUso(gravadas)).toEqual(["CA", "EBTT", "EN", "HN", "MT", "NS"]);
  });

  it("o nome vem do catálogo; a sigla que ele não conhece aparece sozinha", () => {
    expect(opcoesDeEspecialidade(["HN", "MT", "EBTT", "toString"], "SO")).toEqual([
      { valor: "HN", rotulo: "HN - Hidrografia e Navegação" },
      { valor: "MT", rotulo: "MT" },
      { valor: "EBTT", rotulo: "EBTT - Ensino Básico, Técnico e Tecnológico" },
      { valor: "toString", rotulo: "toString" },
    ]);
    expect(["MT", "toString", "HN", ""].map(foraDoCatalogo)).toEqual([true, true, false, false]);
  });

  it("CA é Corpo da Armada para oficial e Caldeira para praça; sem círculo, o rótulo traz os dois", () => {
    const ca = (posto: string) => opcoesDeEspecialidade(["CA"], posto)[0]?.rotulo;
    expect(ca("CC")).toBe("CA - Corpo da Armada");
    expect(ca("2ºSG")).toBe("CA - Caldeira");
    expect(ca("")).toBe("CA - Corpo da Armada (oficial) ou Caldeira (praça)");
  });

  it("«Outra» traz o resto do catálogo, sem o que já está na lista e sem a reserva", () => {
    const outras = outrasEspecialidades(["HN", "NS", "EBTT"], "SO").map((o) => o.valor);
    expect(outras).toHaveLength(ESPECIALIDADES.length - 3);
    for (const fora of ["HN", ...RESERVAS]) expect(outras).not.toContain(fora);
    expect(outras).toContain("RM"); // Radiologia Médica
  });

  it("a reserva tem uma opção para cada valor que a sigla aceita", () => {
    expect(OPCOES_DE_RESERVA.map((o) => o.valor)).toEqual([...RESERVAS]);
  });

  it("a OM digitada que já existe usa a grafia que existe", () => {
    expect(omParaGravar("  chm ", ["CHM", "CIAARA"])).toBe("CHM");
    expect(omParaGravar(" DGN ", ["CHM"])).toBe("DGN");
  });
});

describe("spec 044, item 15 · a sigla a gravar", () => {
  const gravar = (
    especialidade: string,
    reserva: "" | "T" | "RM1" | "RM2-T",
    posto: string,
    gravada = "",
    postoGravado = posto,
  ) => siglaParaGravar({ escolhida: { especialidade, reserva }, posto, gravada, postoGravado });

  it("escolha nova sai no formato do posto, e a reserva vem antes", () => {
    expect(gravar("HN", "", "1ºSG")).toBe("-HN");
    expect(gravar("HN", "", "CB")).toBe("-HN");
    expect(gravar("EN", "", "CT")).toBe("(EN)");
    expect(gravar("NS", "", "SC")).toBe("NS");
    expect(gravar("FR", "RM1", "SO")).toBe("(RM1-FR)");
    expect(gravar("", "RM2-T", "1ºTen")).toBe("(RM2-T)");
    expect(gravar("", "T", "CF")).toBe("(T)");
    expect(gravar("RM", "", "SO")).toBe("-RM");
    expect(gravar("", "", "CT", "(T)")).toBe("");
  });

  it("⚠️ gravar sem mexer devolve o texto gravado, letra por letra", () => {
    expect(gravar("CA", "", "CC", "CA")).toBe("CA");
    expect(gravar("MT", "RM1", "SO", "(RM1-MT)")).toBe("(RM1-MT)");
    expect(gravar("XX-YY", "", "CC", "(XX-YY)")).toBe("(XX-YY)");
    expect(gravar("", "", "CC", "-")).toBe("-");
  });

  it("a praça que virou oficial ganha o formato do posto novo", () => {
    expect(gravar("HN", "", "2ºTen", "-HN", "SO")).toBe("(HN)");
  });
});
