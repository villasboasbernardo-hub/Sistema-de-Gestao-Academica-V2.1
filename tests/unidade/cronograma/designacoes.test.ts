/**
 * Emenda de 08/12/2026 à spec 035 (D-E11 a D-E15): o cronograma LIGADO à ficha da turma — quem ministra é a designação,
 * nunca um campo do cronograma; e o período é sempre o do cadastro. Nomes e códigos sintéticos.
 */
import { describe, expect, it } from "vitest";

import {
  ligarAsDesignacoes,
  listaParaAFicha,
  repartirNaSemana,
  type DesignacaoDaFicha,
  type LinhaGravada,
} from "@/lib/dominio/cronograma/designacoes";
import { montarGrade, valorDasCelulas } from "@/lib/dominio/cronograma/grade";
import { visaoPorInstrutor } from "@/lib/dominio/cronograma/por-instrutor";
import { comSemanasForaDoPeriodo } from "@/lib/dominio/cronograma/semanas";
import { linhaADefinir } from "@/lib/dominio/cronograma/tipos";

import { semanasSinteticas } from "./sintetico";

const gravada = (p: Partial<LinhaGravada> & { id: string; ordem: number }): LinhaGravada => ({
  tipo: "disciplina",
  linhaMaeId: null,
  disciplinaId: null,
  rotulo: p.id.toUpperCase(),
  sigla: null,
  parte: null,
  designacaoId: null,
  chPrevista: null,
  contaNaNumeracao: true,
  ...p,
});

const ficha: DesignacaoDaFicha[] = [
  {
    id: "tdi-a",
    turmaId: "t",
    disciplinaId: "d1",
    instrutorId: "ia",
    tempos: 30,
    simultaneo: false,
  },
  {
    id: "tdi-b",
    turmaId: "t",
    disciplinaId: "d1",
    instrutorId: "ib",
    tempos: 10,
    simultaneo: false,
  },
  {
    id: "tdi-c",
    turmaId: "t",
    disciplinaId: "d2",
    instrutorId: "ic",
    tempos: 20,
    simultaneo: false,
  },
];

describe("D-E11 · a linha mostra os DESIGNADOS da ficha", () => {
  const linhas = ligarAsDesignacoes(
    [
      gravada({ id: "m", ordem: 1, disciplinaId: "d1", chPrevista: 40 }),
      gravada({
        id: "s1",
        ordem: 2,
        tipo: "subitem",
        linhaMaeId: "m",
        designacaoId: "tdi-a",
        chPrevista: 28,
      }),
      gravada({
        id: "s2",
        ordem: 3,
        tipo: "subitem",
        linhaMaeId: "m",
        designacaoId: "tdi-inativa",
        chPrevista: 12,
      }),
      gravada({
        id: "p",
        ordem: 4,
        tipo: "subitem",
        linhaMaeId: "m",
        parte: "Prática",
        chPrevista: 0,
      }),
      gravada({ id: "x", ordem: 5, disciplinaId: "d2", chPrevista: 20 }),
      gravada({ id: "y", ordem: 6, disciplinaId: "d3", chPrevista: 8 }),
      gravada({ id: "tr", ordem: 7, tipo: "tr" }),
    ],
    ficha,
  );
  const de = (id: string) => linhas.find((l) => l.id === id)!;

  it("a disciplina lista todas as designações ativas com a CH da ficha", () => {
    expect(de("m").instrutores).toEqual([
      { designacaoId: "tdi-a", instrutorId: "ia", tempos: 30 },
      { designacaoId: "tdi-b", instrutorId: "ib", tempos: 10 },
    ]);
    expect(de("x").instrutores.map((i) => i.instrutorId)).toEqual(["ic"]);
  });

  it("o subitem por instrutor é a designação dele, com a CH do subitem; designação que saiu da ficha = «a definir»", () => {
    expect(de("s1").instrutores).toEqual([
      { designacaoId: "tdi-a", instrutorId: "ia", tempos: 28 },
    ]);
    expect(de("s2").instrutores).toEqual([]);
    expect(linhaADefinir(de("s2"))).toBe(true);
  });

  it("a parte segue os designados da disciplina; sem designação = «a definir»; a linha não letiva não tem instrutor", () => {
    expect(de("p").instrutores.map((i) => i.instrutorId)).toEqual(["ia", "ib"]);
    expect(linhaADefinir(de("y"))).toBe(true);
    expect(de("tr").instrutores).toEqual([]);
    expect(linhaADefinir(de("tr"))).toBe(false);
  });
});

describe("D-E11 · a semana repartida na proporção da ficha (visão por instrutor do previsto)", () => {
  const dois = [
    { designacaoId: "a", instrutorId: "ia", tempos: 30 },
    { designacaoId: "b", instrutorId: "ib", tempos: 10 },
  ];
  it("proporcional, inteiro, somando o TA da semana", () => {
    expect(Object.fromEntries(repartirNaSemana(8, dois, false))).toEqual({ ia: 6, ib: 2 });
    const r = repartirNaSemana(5, dois, false);
    expect([...r.values()].reduce((a, b) => a + b, 0)).toBe(5);
  });
  it("simultâneo: cada um com a semana inteira (RN-MAT-05); um só: tudo; ninguém: nada", () => {
    expect(Object.fromEntries(repartirNaSemana(8, dois, true))).toEqual({ ia: 8, ib: 8 });
    expect(Object.fromEntries(repartirNaSemana(8, [dois[0]!], false))).toEqual({ ia: 8 });
    expect(repartirNaSemana(8, [], false).size).toBe(0);
  });
  it("a visão por instrutor reparte no previsto e usa o que cada um deu no executado", () => {
    const semanas = semanasSinteticas();
    const s = semanas[0]!.segunda;
    const linhas = ligarAsDesignacoes(
      [gravada({ id: "m", ordem: 1, disciplinaId: "d1", chPrevista: 40 })],
      ficha,
    );
    const base = {
      id: "t",
      codigo: "CUR-T 2027",
      cursoCodigo: "CUR-T",
      linhas,
      valor: valorDasCelulas([{ linhaId: "m", semana: s, ta: 8 }]),
    };
    const instrutores = [
      { id: "ia", pg: "CC", nomeCompleto: "A SINTETICO", nomeDeGuerra: null, ativo: true },
      { id: "ib", pg: "CT", nomeCompleto: "B SINTETICO", nomeDeGuerra: null, ativo: true },
    ];
    const previsto = visaoPorInstrutor({
      semanas,
      turmas: [base],
      instrutores,
      escala: {},
      limite: 15,
    });
    expect(previsto.linhas.map((l) => [l.instrutorId, l.porSemana.get(s)])).toEqual([
      ["ia", 6],
      ["ib", 2],
    ]);
    const executado = visaoPorInstrutor({
      semanas,
      turmas: [
        {
          ...base,
          ministrado: new Map([
            [`ia|d1|${s}`, 3],
            [`ib|d1|${s}`, 5],
          ]),
        },
      ],
      instrutores,
      escala: {},
      limite: 15,
    });
    expect(executado.linhas.map((l) => [l.instrutorId, l.porSemana.get(s)])).toEqual([
      ["ia", 3],
      ["ib", 5],
    ]);
  });
});

describe("D-E11 · a lista que vai à ficha (definirInstrutoresDaTurma) — nunca uma que ela recusaria", () => {
  it("trocar o único designado: quem entra herda a parcela de quem sai", () => {
    expect(
      listaParaAFicha({
        atuais: [{ instrutorId: "ia", chPrevistaTempos: 40 }],
        trocar: { sai: "ia", entra: "ib" },
        subitens: [],
        chDaDisciplina: 40,
        simultaneo: false,
      }),
    ).toEqual([{ instrutorId: "ib", chPrevistaTempos: 40 }]);
  });
  it("subitens por instrutor cobrindo a CH: cada um com a soma dos seus subitens (caso 4)", () => {
    expect(
      listaParaAFicha({
        atuais: [{ instrutorId: "ia", chPrevistaTempos: null }],
        trocar: { sai: null, entra: "ib" },
        subitens: [
          { instrutorId: "ia", ch: 28 },
          { instrutorId: "ib", ch: 12 },
        ],
        chDaDisciplina: 40,
        simultaneo: false,
      }),
    ).toEqual([
      { instrutorId: "ia", chPrevistaTempos: 28 },
      { instrutorId: "ib", chPrevistaTempos: 12 },
    ]);
  });
  it("com subitem «a definir» ou soma que não fecha: sem parcela — a ficha divide igual (caso 3, que sempre fecha)", () => {
    expect(
      listaParaAFicha({
        atuais: [{ instrutorId: "ia", chPrevistaTempos: null }],
        trocar: { sai: null, entra: "ib" },
        subitens: [
          { instrutorId: "ia", ch: 20 },
          { instrutorId: "ib", ch: 12 },
          { instrutorId: null, ch: 8 },
        ],
        chDaDisciplina: 40,
        simultaneo: false,
      }),
    ).toEqual([
      { instrutorId: "ia", chPrevistaTempos: null },
      { instrutorId: "ib", chPrevistaTempos: null },
    ]);
  });
  it("tirar («a definir») só tira da ficha quem nenhum outro subitem usa", () => {
    expect(
      listaParaAFicha({
        atuais: [{ instrutorId: "ia", chPrevistaTempos: null }],
        trocar: { sai: "ia", entra: null },
        subitens: [
          { instrutorId: null, ch: 20 },
          { instrutorId: "ia", ch: 20 },
        ],
        chDaDisciplina: 40,
        simultaneo: false,
      }),
    ).toEqual([{ instrutorId: "ia", chPrevistaTempos: null }]);
    expect(
      listaParaAFicha({
        atuais: [{ instrutorId: "ia", chPrevistaTempos: null }],
        trocar: { sai: "ia", entra: null },
        subitens: [],
        chDaDisciplina: 40,
        simultaneo: false,
      }),
    ).toEqual([]);
  });
});

describe("D-E15 · o período é o do cadastro; a carga fora dele aparece marcada", () => {
  it("a semana com carga fora do período entra no lugar, marcada, e a célula vira «fora do período»", () => {
    const semanas = semanasSinteticas();
    const fora = "2027-06-21"; // a semana depois do término (o período encolheu)
    const todas = comSemanasForaDoPeriodo(semanas, [semanas[0]!.segunda, fora]);
    expect(todas.length).toBe(semanas.length + 1);
    expect(todas.at(-1)).toMatchObject({ segunda: fora, foraDoPeriodo: true, numero: null });
    expect(comSemanasForaDoPeriodo(semanas, [semanas[1]!.segunda])).toBe(semanas);
    const linhas = ligarAsDesignacoes(
      [gravada({ id: "m", ordem: 1, disciplinaId: "d9", chPrevista: 10 })],
      [],
    );
    const grade = montarGrade({
      semanas: todas,
      linhas,
      valor: valorDasCelulas([
        { linhaId: "m", semana: semanas[0]!.segunda, ta: 6 },
        { linhaId: "m", semana: fora, ta: 4 },
      ]),
      meta: () => null,
      editavel: false,
    });
    const m = grade.linhas.find((l) => l.chave === "m")!;
    expect(m.celulas.at(-1)).toMatchObject({ segunda: fora, ta: 4, papel: "fora_do_periodo" });
    expect(m.distribuida).toBe(10); // nada some: a carga fora do período continua somando
    expect(grade.legenda.some((l) => l.papel === "fora_do_periodo")).toBe(true);
  });
});
