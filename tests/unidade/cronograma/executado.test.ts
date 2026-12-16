import { describe, expect, it } from "vitest";

import { compararCelula, compararLinha } from "@/lib/dominio/cronograma/comparacao";
import {
  executadoDaTurma,
  fatosDeReserva,
  linhasPadraoDoExecutado,
  valorDoExecutado,
  type FatoExecutado,
} from "@/lib/dominio/cronograma/executado";

import { LINHAS, semanasSinteticas } from "./sintetico";

const semanas = semanasSinteticas();
const HOJE = "2027-05-26"; // quarta da semana 3 (24/05)

const fato = (data: string, tempos: number, extra: Partial<FatoExecutado> = {}): FatoExecutado => ({
  data,
  tempos,
  categoria: "CHD",
  disciplinaId: "d-met",
  instrutorIds: ["i3"],
  tipo: null,
  ...extra,
});

describe("spec 035 · o executado (RN-CRONOS-01/02; FR-005 a FR-007)", () => {
  it("soma por semana ISO de segunda a sábado; o domingo não conta; o futuro fica em branco", () => {
    const ex = executadoDaTurma({
      semanas,
      linhas: LINHAS,
      hoje: HOJE,
      fatos: [
        fato("2027-05-10", 4),
        fato("2027-05-15", 2), // sábado da semana 1
        fato("2027-05-16", 7), // domingo — fora
        fato("2027-05-26", 3), // a semana corrente conta
        fato("2027-06-08", 5), // futuro — não entra
      ],
    });
    const valor = valorDoExecutado(ex, HOJE);
    expect(valor("met", "2027-05-10")).toBe(6);
    expect(valor("met", "2027-05-17")).toBe(0);
    expect(valor("met", "2027-05-24")).toBe(3);
    expect(valor("met", "2027-06-07")).toBeNull();
    expect(valor("met", "2027-06-14")).toBeNull();
  });

  it("a aula vai ao subitem do instrutor que ministrou; sem subitem dele, à mãe — e a turma conta UMA vez", () => {
    const ex = executadoDaTurma({
      semanas,
      linhas: LINHAS,
      hoje: HOJE,
      fatos: [
        fato("2027-05-10", 3, { disciplinaId: "d-mat", instrutorIds: ["i1"] }),
        fato("2027-05-11", 2, { disciplinaId: "d-mat", instrutorIds: ["i9"] }), // instrutor sem subitem
        fato("2027-05-12", 4, { disciplinaId: "d-mat", instrutorIds: ["i1", "i2"] }), // dois instrutores (RD-9)
      ],
    });
    expect(ex.porLinha.get("mat-a|2027-05-10")).toBe(7); // 3 + 4 (a aula dupla vai ao primeiro subitem que casa)
    expect(ex.porLinha.get("mat-b|2027-05-10")).toBeUndefined();
    expect(ex.porLinha.get("mat|2027-05-10")).toBe(2);
    // Cada instrutor recebe os TA inteiros da aula com dois instrutores:
    expect(ex.porInstrutor.get("i1|2027-05-10")).toBe(7);
    expect(ex.porInstrutor.get("i2|2027-05-10")).toBe(4);
    expect(ex.porInstrutor.get("i9|2027-05-10")).toBe(2);
    expect(ex.porInstrutorEDisciplina.get("i2|d-mat|2027-05-10")).toBe(4);
    // A turma: 3 + 2 + 4 = 9, uma vez só.
    const daTurma = ["mat", "mat-a", "mat-b"].reduce(
      (s, id) => s + (ex.porLinha.get(`${id}|2027-05-10`) ?? 0),
      0,
    );
    expect(daTurma).toBe(9);
  });

  it("as categorias não letivas vão às linhas delas; a palestra casa pela sigla ou pelo rótulo; o EI fica fora", () => {
    const ex = executadoDaTurma({
      semanas,
      linhas: LINHAS,
      hoje: HOJE,
      fatos: [
        fato("2027-05-10", 9, { categoria: "LP", disciplinaId: null, instrutorIds: [] }),
        fato("2027-05-11", 9, { categoria: "FE", disciplinaId: null, instrutorIds: [] }),
        fato("2027-05-12", 2, { categoria: "TR", disciplinaId: null, instrutorIds: [] }),
        fato("2027-05-12", 1, { categoria: "AD", disciplinaId: null, instrutorIds: [] }),
        fato("2027-05-13", 8, {
          categoria: "AEC",
          disciplinaId: null,
          instrutorIds: ["i3"],
          tipo: "SEGORG",
        }),
        fato("2027-05-13", 2, {
          categoria: "AEC",
          disciplinaId: null,
          instrutorIds: [],
          tipo: "Visita técnica",
        }),
        fato("2027-05-14", 5, { categoria: "EI", disciplinaId: null, instrutorIds: [] }),
      ],
    });
    expect(ex.porLinha.get("lp|2027-05-10")).toBe(9);
    expect(ex.porLinha.get("fe|2027-05-10")).toBe(9);
    expect(ex.porLinha.get("tr|2027-05-10")).toBe(2);
    expect(ex.porLinha.get("ad|2027-05-10")).toBe(1);
    expect(ex.porLinha.get("so|2027-05-10")).toBe(8);
    expect(ex.porLinha.get("ex|2027-05-10")).toBe(2); // o tipo sem linha própria cai na genérica
    expect(ex.estudoIndividual.get("2027-05-10")).toBe(5);
    expect(ex.porInstrutor.get("i3|2027-05-10")).toBe(8); // a AEC conta para quem a deu
    expect([...ex.porLinha.keys()].some((k) => k.startsWith("met|") || k.startsWith("tfm|"))).toBe(
      false,
    );
  });

  it("fato de disciplina sem linha na grade não some: vai para `semLinha`", () => {
    const ex = executadoDaTurma({
      semanas,
      linhas: LINHAS,
      hoje: HOJE,
      fatos: [fato("2027-05-10", 4, { disciplinaId: "d-outra" })],
    });
    expect(ex.semLinha.get("d-outra|2027-05-10")).toBe(4);
  });

  it("as linhas padrão da turma sem previsto: uma por disciplina e as cinco não letivas", () => {
    const linhas = linhasPadraoDoExecutado([
      { id: "d1", codigo: "I", nome: "NAVEGAÇÃO", chPrevista: 70 },
      { id: "d2", codigo: "II", nome: "MARÉS", chPrevista: null },
    ]);
    expect(linhas.map((l) => l.tipo)).toEqual([
      "disciplina",
      "disciplina",
      "lp",
      "feriados",
      "tr",
      "administracao",
      "extraclasse",
    ]);
    expect(linhas[0]).toMatchObject({ disciplinaId: "d1", chPrevista: 70, sigla: "I" });
    expect(linhas.map((l) => l.ordem)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it("os fatos de reserva: cada dia bloqueado vale os TA/dia do regime no dia; sem regime, nada; sem repetir o dia", () => {
    const fatos = fatosDeReserva({
      diasBloqueados: [
        { data: "2027-05-27", tipo: "FE" },
        { data: "2027-05-27", tipo: "FE" },
        { data: "2027-05-31", tipo: "LP" },
        { data: "2027-06-01", tipo: "LP" },
      ],
      temposPorDia: (d) => (d === "2027-06-01" ? null : 9),
    });
    expect(fatos).toEqual([
      {
        data: "2027-05-27",
        tempos: 9,
        categoria: "FE",
        disciplinaId: null,
        instrutorIds: [],
        tipo: null,
      },
      {
        data: "2027-05-31",
        tempos: 9,
        categoria: "LP",
        disciplinaId: null,
        instrutorIds: [],
        tipo: null,
      },
    ]);
  });
});

describe("spec 040 · a licença e a parada na reserva, sem dobrar o dia", () => {
  const soma = (dias: Parameters<typeof fatosDeReserva>[0]["diasBloqueados"]) =>
    fatosDeReserva({ diasBloqueados: dias, temposPorDia: () => 8 }).map((f) => [
      f.categoria,
      f.tempos,
    ]);
  const dia = "2027-05-27";
  it("a licença de parte do dia vale os tempos gravados, e não o dia", () => {
    expect(soma([{ data: dia, tipo: "LP", parte: { taInicial: 6, tempos: 3 } }])).toEqual([
      ["LP", 3],
    ]);
  });
  it("duas partes que se cruzam contam cada tempo uma vez", () => {
    expect(
      soma([
        { data: dia, tipo: "LP", parte: { taInicial: 5, tempos: 3 } },
        { data: dia, tipo: "LP", parte: { taInicial: 6, tempos: 3 } },
      ]),
    ).toEqual([
      ["LP", 3],
      ["LP", 1],
    ]);
  });
  it("no dia inteiro parado, nem a parte nem a segunda parada somam: o feriado prevalece", () => {
    expect(
      soma([
        { data: dia, tipo: "FE" },
        { data: dia, tipo: "LP" },
        { data: dia, tipo: "LP", parte: { taInicial: 6, tempos: 3 } },
      ]),
    ).toEqual([["FE", 8]]);
  });
});

describe("spec 035 · RN-CRONOS-03 — a comparação é por SEMANA, e o total é derivado dela", () => {
  it("o caso que caracteriza a regra: o total fecha e duas semanas divergem em sentidos opostos — as duas em atenção", () => {
    const previsto = new Map([
      ["2027-05-10", 10],
      ["2027-05-17", 10],
    ]);
    const executado = new Map([
      ["2027-05-10", 7],
      ["2027-05-17", 13],
    ]);
    const linha = compararLinha({
      chave: "met",
      semanas,
      previsto: (s) => previsto.get(s) ?? null,
      executado: (s) => executado.get(s) ?? (s > "2027-05-24" ? null : 0),
      chPrevista: 20,
      hoje: "2027-05-21",
    });
    expect(linha.executadaAteHoje).toBe(20);
    expect(linha.saldo).toBe(0);
    expect(linha.semanasEmAtencao).toBe(2);
    expect(linha.celulas[0]).toMatchObject({ texto: "10/7", desvio: -3, tom: "atencao" });
    expect(linha.celulas[1]).toMatchObject({ texto: "10/13", desvio: 3, tom: "atencao" });
  });

  it("semana futura é «previsto/—» sem atenção; previsto = executado é neutro; nada dos dois é vazia", () => {
    expect(
      compararCelula({
        segunda: "2027-06-07",
        previsto: 9,
        executado: null,
        hojeSegunda: "2027-05-24",
      }),
    ).toMatchObject({ tom: "futuro", texto: "9/—" });
    expect(
      compararCelula({
        segunda: "2027-05-10",
        previsto: 9,
        executado: 9,
        hojeSegunda: "2027-05-24",
      }),
    ).toMatchObject({ tom: "neutro", desvio: 0 });
    expect(
      compararCelula({
        segunda: "2027-05-10",
        previsto: null,
        executado: 0,
        hojeSegunda: "2027-05-24",
      }),
    ).toMatchObject({ tom: "vazia", texto: "" });
    expect(
      compararCelula({
        segunda: "2027-05-10",
        previsto: null,
        executado: 4,
        hojeSegunda: "2027-05-24",
      }),
    ).toMatchObject({ tom: "atencao", texto: "0/4", desvio: 4 });
  });
});
