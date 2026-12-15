/**
 * Spec 042 (Bloco 26) — o período da disciplina na turma e as semanas realçadas do cronograma batem, nos dois sentidos.
 * Datas de 2027: 03/05 é segunda-feira; a turma das amostras vai de quarta, 05/05, a quinta, 24/06.
 */
import { describe, expect, it } from "vitest";

import {
  linhasDaDisciplina,
  linhasEditaveis,
  periodoAGravar,
  periodoDasSemanas,
  periodosADivergir,
  planoDoRealce,
  semanasSemAula,
} from "@/lib/dominio/cronograma/periodos";

const TURMA = { inicio: "2027-05-05", termino: "2027-06-24" };
const linha = (id: string, disciplinaId: string | null = "d1") => ({
  id,
  tipo: "disciplina" as const,
  linhaMaeId: null,
  disciplinaId,
});
const subitem = (id: string, mae: string) => ({
  id,
  tipo: "subitem" as const,
  linhaMaeId: mae,
  disciplinaId: null,
});
const NENHUMA = new Set<string>();

describe("cronograma → turma: o período sai das semanas realçadas", () => {
  it("início na segunda da primeira semana, término na sexta da última", () => {
    expect(periodoDasSemanas(["2027-05-24", "2027-05-10", "2027-05-17"], TURMA)).toEqual({
      inicio: "2027-05-10",
      termino: "2027-05-28",
    });
  });
  it("nunca antes do início nem depois do término do curso", () => {
    expect(periodoDasSemanas(["2027-05-03", "2027-06-21"], TURMA)).toEqual(TURMA);
  });
  it("a semana inteira fora das datas da turma não conta", () => {
    expect(periodoDasSemanas(["2027-04-26", "2027-05-10", "2027-06-28"], TURMA)).toEqual({
      inicio: "2027-05-10",
      termino: "2027-05-14",
    });
    expect(periodoDasSemanas(["2027-04-26"], TURMA)).toBeNull();
  });
  it("turma sem datas: a semana vale inteira; sem semana, não há período", () => {
    expect(periodoDasSemanas(["2027-05-03"], { inicio: null, termino: null })).toEqual({
      inicio: "2027-05-03",
      termino: "2027-05-07",
    });
    expect(periodoDasSemanas([], TURMA)).toBeNull();
  });
  it("a data digitada no meio da semana fica enquanto a semana for a mesma", () => {
    const ficha = { inicio: "2027-05-12", termino: "2027-05-27" };
    expect(periodoAGravar(ficha, ["2027-05-10", "2027-05-24"], TURMA)).toBeNull();
    expect(periodoAGravar(ficha, ["2027-05-10", "2027-05-31"], TURMA)).toEqual({
      inicio: "2027-05-12",
      termino: "2027-06-04",
    });
  });
  it("a data da ficha fora das datas da turma é trocada, mesmo na mesma semana", () => {
    expect(
      periodoAGravar({ inicio: "2027-05-03", termino: "2027-05-07" }, ["2027-05-03"], TURMA),
    ).toEqual({ inicio: "2027-05-05", termino: "2027-05-07" });
  });
  it("ficha sem período recebe as duas datas; sem semana realçada, nada muda", () => {
    const vazia = { inicio: null, termino: null };
    expect(periodoAGravar(vazia, ["2027-05-10"], TURMA)).toEqual({
      inicio: "2027-05-10",
      termino: "2027-05-14",
    });
    expect(periodoAGravar({ inicio: "2027-05-10", termino: "2027-05-14" }, [], TURMA)).toBeNull();
  });
});

describe("turma → cronograma: as semanas do período ficam realçadas com 0", () => {
  const plano = (
    celulas: { linhaId: string; semana: string; ta: number }[],
    periodo: { inicio: string | null; termino: string | null },
    linhas: Parameters<typeof planoDoRealce>[0]["linhas"] = [linha("a"), linha("b", "d2")],
    semAula: ReadonlySet<string> = NENHUMA,
  ) => planoDoRealce({ linhas, celulas, disciplinaId: "d1", periodo, semAula });

  it("cria só as que faltam e não toca nos tempos digitados", () => {
    const p = plano([{ linhaId: "a", semana: "2027-05-17", ta: 8 }], {
      inicio: "2027-05-12",
      termino: "2027-05-25",
    });
    expect(p.criar).toEqual([
      { linhaId: "a", semana: "2027-05-10" },
      { linhaId: "a", semana: "2027-05-24" },
    ]);
    expect(p.retirarVazias).toEqual([]);
    expect(p.retirarComTempos).toEqual([]);
  });
  it("fora do período: a de 0 sai, a com tempos pede confirmação; a de outra disciplina não entra", () => {
    const p = plano(
      [
        { linhaId: "a", semana: "2027-05-10", ta: 4 },
        { linhaId: "a", semana: "2027-05-24", ta: 0 },
        { linhaId: "a", semana: "2027-05-31", ta: 6 },
        { linhaId: "b", semana: "2027-05-31", ta: 9 },
      ],
      { inicio: "2027-05-10", termino: "2027-05-14" },
    );
    expect(p.criar).toEqual([]);
    expect(p.retirarVazias).toEqual([{ linhaId: "a", semana: "2027-05-24", ta: 0 }]);
    expect(p.retirarComTempos).toEqual([{ linhaId: "a", semana: "2027-05-31", ta: 6 }]);
  });
  it("disciplina com subitens: a semana nova nasce nos subitens, nunca na linha-mãe", () => {
    const linhas = [linha("a"), subitem("s1", "a"), subitem("s2", "a")];
    const p = plano(
      [{ linhaId: "s1", semana: "2027-05-10", ta: 5 }],
      { inicio: "2027-05-10", termino: "2027-05-21" },
      linhas,
    );
    expect(p.criar).toEqual([
      { linhaId: "s1", semana: "2027-05-17" },
      { linhaId: "s2", semana: "2027-05-17" },
    ]);
    expect(linhasEditaveis(linhasDaDisciplina(linhas, "d1")).map((l) => l.id)).toEqual([
      "s1",
      "s2",
    ]);
  });
  it("a semana especial sem aula não é realçada", () => {
    const especiais = [
      { id: "t", tipo: "semana_especial" as const, contaNaNumeracao: false },
      { id: "l", tipo: "semana_especial" as const, contaNaNumeracao: true },
    ];
    const semAula = semanasSemAula(especiais, [
      { linhaId: "t", semana: "2027-05-17", ta: 0 },
      { linhaId: "l", semana: "2027-05-24", ta: 0 },
    ]);
    const p = plano([], { inicio: "2027-05-17", termino: "2027-05-28" }, [linha("a")], semAula);
    expect(p.criar).toEqual([{ linhaId: "a", semana: "2027-05-24" }]);
  });
  it("sem as duas datas, nada muda no cronograma", () => {
    const celulas = [{ linhaId: "a", semana: "2027-05-10", ta: 0 }];
    for (const periodo of [
      { inicio: null, termino: null },
      { inicio: "2027-05-17", termino: null },
    ])
      expect(plano(celulas, periodo)).toEqual({
        criar: [],
        retirarVazias: [],
        retirarComTempos: [],
      });
  });
  it("ida e volta: o período realçado devolve o mesmo período", () => {
    const periodo = { inicio: "2027-05-12", termino: "2027-05-27" };
    const semanas = plano([], periodo).criar.map((c) => c.semana);
    expect(periodoAGravar(periodo, semanas, TURMA)).toBeNull();
  });
});

describe("as divergências de uma turma", () => {
  it("lista só a disciplina cujo período não bate com as semanas", () => {
    const ficha = (disciplinaId: string, inicio: string | null, termino: string | null) => ({
      turmaDisciplinaId: `td-${disciplinaId}`,
      disciplinaId,
      nome: disciplinaId,
      inicio,
      termino,
    });
    expect(
      periodosADivergir({
        linhas: [linha("a"), linha("b", "d2"), linha("c", "d3")],
        celulas: [
          { linhaId: "a", semana: "2027-05-10", ta: 3 },
          { linhaId: "b", semana: "2027-05-10", ta: 0 },
        ],
        turma: TURMA,
        ficha: [
          ficha("d1", null, null),
          ficha("d2", "2027-05-10", "2027-05-14"),
          ficha("d3", "2027-05-10", "2027-05-14"),
        ],
      }),
    ).toEqual([
      {
        turmaDisciplinaId: "td-d1",
        nome: "d1",
        de: { inicio: null, termino: null },
        para: { inicio: "2027-05-10", termino: "2027-05-14" },
      },
    ]);
  });
  it("a semana realçada com 0 conta no período, no começo e no fim", () => {
    const [mudanca] = periodosADivergir({
      linhas: [linha("a")],
      celulas: [
        { linhaId: "a", semana: "2027-05-10", ta: 0 },
        { linhaId: "a", semana: "2027-05-17", ta: 4 },
        { linhaId: "a", semana: "2027-05-24", ta: 0 },
      ],
      turma: TURMA,
      ficha: [
        { turmaDisciplinaId: "td", disciplinaId: "d1", nome: "d1", inicio: null, termino: null },
      ],
    });
    expect(mudanca?.para).toEqual({ inicio: "2027-05-10", termino: "2027-05-28" });
  });
});
