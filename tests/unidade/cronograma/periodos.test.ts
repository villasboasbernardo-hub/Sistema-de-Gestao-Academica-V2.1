/**
 * Spec 042 (Bloco 26) — o período da disciplina na turma e as semanas realçadas do cronograma batem, nos dois sentidos.
 * Datas de 2027: 03/05 é segunda-feira; a turma das amostras vai de quarta, 05/05, a quinta, 24/06.
 */
import { describe, expect, it } from "vitest";

import {
  divergenciasDeSemana,
  linhasDaDisciplina,
  linhasEditaveis,
  periodoAGravar,
  periodoDasSemanas,
  periodosADivergir,
  periodosAposEscrita,
  periodosSemSemanas,
  planoDoRealce,
  semanasACompletar,
  semanasSemAula,
} from "@/lib/dominio/cronograma/periodos";

const TURMA = { inicio: "2027-05-05", termino: "2027-06-24" };
const linha = (id: string, disciplinaId: string | null = "d1") => ({
  contaNaNumeracao: true,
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
        disciplinaId: "d1",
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
  it("tem período na ficha e nenhuma semana realçada: falta o sentido inverso", () => {
    const base = { turmaDisciplinaId: "td", inicio: "2027-05-10", termino: "2027-05-21" };
    const ficha = [
      { ...base, disciplinaId: "d1", nome: "sem semanas" },
      { ...base, disciplinaId: "d2", nome: "com semanas" },
      { ...base, disciplinaId: "d3", nome: "sem linha no cronograma" },
      { ...base, disciplinaId: "d4", nome: "sem término", termino: null },
    ];
    expect(
      periodosSemSemanas({
        linhas: [linha("a"), linha("b", "d2"), linha("d", "d4")],
        celulas: [{ linhaId: "b", semana: "2027-05-10", ta: 0 }],
        ficha,
      }).map((f) => f.nome),
    ).toEqual(["sem semanas"]);
  });
});

/* Volta 1 do crítico (15/12/2026): TC-001, TC-002 e TC-003. */
/** Item 3 da spec 044: a TC-001 (só a ponta editada) deixou de valer; o cronograma manda no período inteiro. */
describe("a escrita no cronograma leva o período à ficha (spec 044, item 3)", () => {
  const base = {
    linhas: [linha("l1", "d1"), linha("l2", "d2")],
    celulas: [
      { linhaId: "l1", semana: "2027-05-10", ta: 4 },
      { linhaId: "l1", semana: "2027-05-17", ta: 4 },
      { linhaId: "l2", semana: "2027-06-07", ta: 4 },
    ],
    turma: TURMA,
    ficha: [
      {
        turmaDisciplinaId: "td1",
        disciplinaId: "d1",
        nome: "D1",
        inicio: "2027-05-10",
        termino: "2027-06-11",
      },
      {
        turmaDisciplinaId: "td2",
        disciplinaId: "d2",
        nome: "D2",
        inicio: "2027-05-10",
        termino: "2027-05-14",
      },
    ],
  };

  it("a disciplina tocada acompanha por inteiro, mesmo que a diferença fosse antiga", () => {
    const r = periodosAposEscrita(base, ["d1"], base);
    expect(r.map((m) => [m.disciplinaId, m.para])).toEqual([
      ["d1", { inicio: "2027-05-10", termino: "2027-05-21" }],
    ]);
  });
  it("a diferença antiga de OUTRA disciplina não é tocada; sem lista, todas acompanham", () => {
    expect(periodosAposEscrita(base, ["d1"], base).map((m) => m.disciplinaId)).not.toContain("d2");
    expect(periodosAposEscrita(base).map((m) => m.disciplinaId)).toEqual(["d1", "d2"]);
  });
  it("a que deixou de bater por causa da escrita acompanha, sem ter sido tocada", () => {
    // A semana de 24/05 era «---»: o término da ficha nela batia. A linha especial saiu, e deixou de bater.
    const especial = {
      id: "e",
      tipo: "semana_especial" as const,
      linhaMaeId: null,
      disciplinaId: null,
      contaNaNumeracao: false,
    };
    const ficha = [{ ...base.ficha[0]!, termino: "2027-05-28" }];
    const antes = {
      ...base,
      ficha,
      linhas: [...base.linhas, especial],
      celulas: [...base.celulas, { linhaId: "e", semana: "2027-05-24", ta: 0 }],
    };
    expect(periodosADivergir(antes)).toEqual([]);
    expect(periodosAposEscrita({ ...base, ficha }, [], antes).map((m) => m.para)).toEqual([
      { inicio: "2027-05-10", termino: "2027-05-21" },
    ]);
  });
  it("sem nenhuma semana, o período da ficha fica", () => {
    expect(periodosAposEscrita({ ...base, celulas: [] }, ["d1"], base)).toEqual([]);
  });

  const primeira = (semana: string, celulas: typeof base.celulas = []) =>
    semanasACompletar({
      linhas: base.linhas,
      celulas: [...celulas, { linhaId: "l1", semana, ta: 0 }],
      disciplinaId: "d1",
      semana,
      periodo: base.ficha[0]!,
    }).map((c) => c.semana);
  it("primeira semana dentro do período da ficha: as outras do período nascem com 0 (TC-014)", () => {
    expect(primeira("2027-05-17")).toEqual([
      "2027-05-10",
      "2027-05-24",
      "2027-05-31",
      "2027-06-07",
    ]);
  });
  it("fora do período, ou já havendo semanas: nada a completar, valem as do cronograma", () => {
    expect(primeira("2027-06-14")).toEqual([]);
    expect(primeira("2027-05-17", [{ linhaId: "l1", semana: "2027-05-10", ta: 4 }])).toEqual([]);
  });
});

describe("o início pula o dia sem expediente (spec 044, item 6)", () => {
  const SEG = "2027-05-10";
  it("segunda-feira de feriado: começa na terça; o término na sexta de feriado fica", () => {
    expect(periodoDasSemanas([SEG, "2027-05-17"], TURMA, new Set([SEG, "2027-05-21"]))).toEqual({
      inicio: "2027-05-11",
      termino: "2027-05-21",
    });
  });
  it("feriados seguidos: o primeiro dia útil da semana", () => {
    expect(periodoDasSemanas([SEG], TURMA, new Set([SEG, "2027-05-11"]))?.inicio).toBe(
      "2027-05-12",
    );
  });
  it("semana inteira sem dia útil: fica a segunda-feira", () => {
    const semana = ["2027-05-10", "2027-05-11", "2027-05-12", "2027-05-13", "2027-05-14"];
    expect(periodoDasSemanas([SEG, "2027-05-17"], TURMA, new Set(semana))?.inicio).toBe(SEG);
  });
  it("na primeira semana da turma, conta a partir do início dela", () => {
    expect(periodoDasSemanas(["2027-05-03"], TURMA, new Set(["2027-05-05"]))?.inicio).toBe(
      "2027-05-06",
    );
  });
  it("gravado na terça, não diverge mais; a data digitada no meio da semana fica", () => {
    const feriados = new Set([SEG]);
    const grava = (inicio: string) =>
      periodoAGravar({ inicio, termino: "2027-05-14" }, [SEG], TURMA, NENHUMA, feriados);
    expect(grava("2027-05-11")).toBeNull();
    expect(grava("2027-05-12")).toBeNull();
    expect(grava(SEG)).toEqual({ inicio: "2027-05-11", termino: "2027-05-14" });
  });
  it("o aviso compara SEMANAS: o feriado cadastrado depois não o acende", () => {
    const entrada = {
      linhas: [linha("l1")],
      celulas: [{ linhaId: "l1", semana: SEG, ta: 4 }],
      turma: TURMA,
      ficha: [
        {
          turmaDisciplinaId: "td1",
          disciplinaId: "d1",
          nome: "D1",
          inicio: SEG,
          termino: "2027-05-14",
        },
      ],
      feriados: new Set([SEG]),
    };
    expect(divergenciasDeSemana(entrada)).toEqual([]);
    expect(periodosADivergir(entrada)).toHaveLength(1);
  });
});

describe("a semana vazia no meio é «sem aula» e fica vazia (TC-002)", () => {
  const rodar = (semanas: string[], inicio: string, termino: string) =>
    planoDoRealce({
      linhas: [linha("a")],
      celulas: semanas.map((semana) => ({ linhaId: "a", semana, ta: 4 })),
      disciplinaId: "d1",
      periodo: { inicio, termino },
      semAula: NENHUMA,
    }).criar.map((c) => c.semana);
  it("gravar de novo o mesmo período não cria nada; estendê-lo cria só o que passou da ponta", () => {
    expect(rodar(["2027-05-10", "2027-05-24"], "2027-05-10", "2027-05-28")).toEqual([]);
    expect(rodar(["2027-05-10", "2027-05-24"], "2027-05-10", "2027-06-04")).toEqual(["2027-05-31"]);
  });
  it("um período sem nenhuma das semanas atuais nasce inteiro", () => {
    expect(rodar(["2027-05-10", "2027-05-31"], "2027-05-17", "2027-05-28")).toEqual([
      "2027-05-17",
      "2027-05-24",
    ]);
  });
});

describe("a ponta do período numa semana «---» não é diferença (TC-003)", () => {
  const SEM_AULA = new Set(["2027-05-10", "2027-06-21"]);
  it("fica a data que só passa das semanas realçadas por semanas sem aula", () => {
    const ficha = { inicio: "2027-05-12", termino: "2027-06-23" };
    const semanas = ["2027-05-17", "2027-06-14"];
    expect(periodoAGravar(ficha, semanas, TURMA, SEM_AULA)).toBeNull();
    expect(periodoAGravar(ficha, semanas, TURMA)).toEqual({
      inicio: "2027-05-17",
      termino: "2027-06-18",
    });
  });
  it("uma semana comum no caminho continua sendo diferença", () => {
    const ficha = { inicio: "2027-05-17", termino: "2027-06-23" };
    expect(periodoAGravar(ficha, ["2027-05-17", "2027-06-07"], TURMA, SEM_AULA)?.termino).toBe(
      "2027-06-11",
    );
  });
});
