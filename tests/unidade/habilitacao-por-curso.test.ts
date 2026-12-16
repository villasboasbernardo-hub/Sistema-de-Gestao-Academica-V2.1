/**
 * A habilitação por curso e nome, e não por currículo — spec 043.
 *
 * ⚠️ O CASO QUE DISCRIMINA é o do ponto final: na cópia do remoto de 15/12/2026, os nomes do currículo de 2026 e do de
 *    2027 diferem quase sempre só por ele («MARÉS» × «MARÉS.»). Comparando apenas espaço e caixa, a lista continuaria
 *    repetida justamente nos cursos que motivaram o pedido.
 */
import { describe, expect, it } from "vitest";

import {
  agruparPorCursoENome,
  alternarGrupo,
  chaveDoNome,
  marcaDoGrupo,
  resumoDasVersoes,
} from "@/lib/dominio/habilitacao-por-curso";

const versao = (id: string, nome: string, numero: number | null, cursoId = "caho") => ({
  id,
  nome,
  cursoId,
  sigla: cursoId.toUpperCase(),
  curriculo:
    numero === null
      ? null
      : { versao: numero, rotulo: `Currículo ${numero} (vigência 202${numero})` },
});

describe("chaveDoNome — o que conta como o mesmo nome", () => {
  it("ignora caixa, espaço sobrando e o ponto final", () => {
    expect(chaveDoNome("  MARÉS. ")).toBe(chaveDoNome("Marés"));
    expect(chaveDoNome("INGLÊS   TÉCNICO")).toBe(chaveDoNome("INGLÊS TÉCNICO"));
  });

  it("não junta nome diferente: sigla, abreviação, acento e pontuação do meio contam", () => {
    expect(chaveDoNome("TFM.")).not.toBe(chaveDoNome("TREINAMENTO FÍSICO MILITAR"));
    expect(chaveDoNome("NAVEGAÇÃO - SISTEMAS")).not.toBe(chaveDoNome("NAVEGAÇÃO: SISTEMAS"));
    expect(chaveDoNome("HIDROGRAFIA I")).not.toBe(chaveDoNome("HIDROGRAFIA II"));
  });
});

describe("o currículo desativado (versão 0) não faz a linha ficar em parte", () => {
  const [grupo] = agruparPorCursoENome([
    versao("velha", "MARÉS", 0),
    versao("a", "MARÉS", 2),
    versao("b", "MARÉS.", 3),
  ]);

  it("as duas em uso marcadas: inteira, e o clique tira de todas", () => {
    expect(marcaDoGrupo(grupo!, new Set(["a", "b"]))).toBe("todas");
    expect([...alternarGrupo(grupo!, new Set(["velha", "a", "b"]))]).toEqual([]);
  });

  it("faltando uma em uso, ou só com a desativada, é parte", () => {
    expect(marcaDoGrupo(grupo!, new Set(["velha", "a"]))).toBe("parte");
    expect(marcaDoGrupo(grupo!, new Set(["velha"]))).toBe("parte");
  });

  it("no texto, ele vem por último", () => {
    expect(resumoDasVersoes(grupo!.versoes)?.split(" · ").at(-1)).toContain("Currículo 0");
  });
});

describe("agruparPorCursoENome", () => {
  it("as versões da mesma disciplina no mesmo curso viram uma linha, com o nome da mais nova", () => {
    const grupos = agruparPorCursoENome([
      versao("d1", "MARÉS", 1),
      versao("d3", "MARÉS.", 3),
      versao("d2", "Marés", 2),
    ]);
    expect(grupos).toHaveLength(1);
    expect(grupos[0]?.nome).toBe("MARÉS.");
    expect(grupos[0]?.versoes.map((v) => v.id)).toEqual(["d1", "d2", "d3"]);
  });

  it("o mesmo nome em cursos diferentes continua em linhas separadas", () => {
    const grupos = agruparPorCursoENome([
      versao("d1", "MARÉS", 1, "caho"),
      versao("d2", "MARÉS", 1, "c-ap-hn"),
    ]);
    expect(grupos.map((g) => g.sigla)).toEqual(["C-AP-HN", "CAHO"]);
  });

  it("a lista sai por curso e, dentro dele, por nome", () => {
    const grupos = agruparPorCursoENome([
      versao("1", "TOPOGRAFIA", 1, "caho"),
      versao("2", "ACÚSTICA", 1, "caho"),
      versao("3", "TOPOGRAFIA", 1, "c-ap-fr"),
    ]);
    expect(grupos.map((g) => `${g.sigla}/${g.nome}`)).toEqual([
      "C-AP-FR/TOPOGRAFIA",
      "CAHO/ACÚSTICA",
      "CAHO/TOPOGRAFIA",
    ]);
  });
});

describe("marcar e desmarcar a linha", () => {
  const [grupo] = agruparPorCursoENome([versao("d1", "MARÉS", 1), versao("d3", "MARÉS.", 3)]);
  if (!grupo) throw new Error("amostra sem grupo");

  it("marcar habilita em todas as versões, e desmarcar tira de todas, sem tocar nas outras disciplinas", () => {
    const marcado = alternarGrupo(grupo, new Set(["outra"]));
    expect([...marcado].sort()).toEqual(["d1", "d3", "outra"]);
    expect([...alternarGrupo(grupo, marcado)]).toEqual(["outra"]);
  });

  it("habilitado só em parte das versões aparece como parte, e clicar completa", () => {
    const parte = new Set(["d1"]);
    expect(marcaDoGrupo(grupo, parte)).toBe("parte");
    expect([...alternarGrupo(grupo, parte)].sort()).toEqual(["d1", "d3"]);
  });

  it("todas e nenhuma", () => {
    expect(marcaDoGrupo(grupo, new Set(["d1", "d3"]))).toBe("todas");
    expect(marcaDoGrupo(grupo, new Set(["outra"]))).toBe("nenhuma");
  });
});

describe("resumoDasVersoes", () => {
  it("diz os currículos, do mais antigo ao mais novo, sem repetir", () => {
    const v = [versao("d1", "MARÉS", 1), versao("d3", "MARÉS", 3)];
    expect(resumoDasVersoes(v)).toBe("Currículo 1 (vigência 2021) · Currículo 3 (vigência 2023)");
  });

  it("curso de um currículo só não diz nada", () => {
    expect(resumoDasVersoes([versao("d1", "MARÉS", null)])).toBeNull();
  });
});
