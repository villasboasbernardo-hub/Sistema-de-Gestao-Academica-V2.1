/**
 * Spec 048 (US1, US2) — a LIQ por trimestre: o recorte, o formato naval, a seção 1 (habilitados), a seção 2
 * (selecionados) e as pendências. `RN-LIQ-01` a `RN-LIQ-05` em `lib/dominio/liq.ts`.
 *
 * ⚠️ A ESCALA É INSUMO DO TESTE (`RN-ANT-02`): vem de `config_listas`, nunca do domínio.
 * ⚠️ NENHUM NOME DE PESSOA: instrutor pelo código, nome sintético.
 */
import { describe, expect, it } from "vitest";

import type { EscalaDeAntiguidade } from "@/lib/dominio/antiguidade";
import {
  cargaPrevistaNoTrimestre,
  linhasDosHabilitados,
  numeroDoOficio,
  pendenciasDaLiq,
  periodoDoTrimestre,
  recortarAoPeriodo,
  rotuloDoInstrutorNaLiq,
  A_DEFINIR,
  saiComoMinuta,
  secaoDosSelecionados,
  tempoNoSetor,
  trimestreDaData,
  trimestrePadrao,
  type InstrutorDaLiq,
  type LinhaDaTurmaNaLiq,
  type TurmaDaLiq,
} from "@/lib/dominio/liq";
import { dataNaval, dataNavalComAno, periodoNaval } from "@/lib/formato/data";

const ESCALA: EscalaDeAntiguidade = { CMG: 1, CF: 2, CC: 3, CT: 4, SO: 7, SC: 13 };

const instrutor = (
  codigo: string,
  pg: string,
  extra: Partial<InstrutorDaLiq> = {},
): InstrutorDaLiq => ({
  id: `id-${codigo}`,
  codigo,
  pg,
  especialidade: null,
  nomeCompleto: `Instrutor ${codigo}`,
  om: "CIAARA",
  depDivisao: "CIAARA-11",
  assuncao: "2020-01-30",
  formacao: "Hidrografia",
  antiguidadeDeclarada: null,
  ativo: true,
  ...extra,
});

const T3 = periodoDoTrimestre(2026, 3);

describe("RN-LIQ-01 · o trimestre é civil", () => {
  it("os quatro trimestres, do primeiro ao último dia", () => {
    expect(periodoDoTrimestre(2026, 1)).toEqual({ inicio: "2026-01-01", termino: "2026-03-31" });
    expect(periodoDoTrimestre(2026, 2)).toEqual({ inicio: "2026-04-01", termino: "2026-06-30" });
    expect(T3).toEqual({ inicio: "2026-07-01", termino: "2026-09-30" });
    expect(periodoDoTrimestre(2026, 4)).toEqual({ inicio: "2026-10-01", termino: "2026-12-31" });
  });

  it("o trimestre de uma data, e o padrão da tela: o de hoje no ano corrente, o 1º nos outros", () => {
    expect(trimestreDaData("2026-08-15")).toBe(3);
    expect(trimestreDaData("2026-12-31")).toBe(4);
    expect(trimestrePadrao(2026, "2026-08-15")).toBe(3);
    expect(trimestrePadrao(2027, "2026-08-15")).toBe(1);
  });

  it("o período é recortado ao trimestre; fora dele, ou sem data, não há recorte", () => {
    expect(recortarAoPeriodo("2026-06-15", "2026-07-17", T3)).toEqual({
      inicio: "2026-07-01",
      termino: "2026-07-17",
    });
    expect(recortarAoPeriodo("2026-08-10", "2026-11-11", T3)).toEqual({
      inicio: "2026-08-10",
      termino: "2026-09-30",
    });
    expect(recortarAoPeriodo("2026-01-10", "2026-06-30", T3)).toBeNull();
    expect(recortarAoPeriodo(null, "2026-07-17", T3)).toBeNull();
  });
});

describe("o formato naval do modelo real", () => {
  it("DDMMM, e o período com «a»", () => {
    expect(dataNaval("2026-07-01")).toBe("01JUL");
    expect(dataNaval("2026-03-09")).toBe("09MAR");
    expect(periodoNaval({ inicio: "2026-07-01", termino: "2026-07-17" })).toBe("01JUL a 17JUL");
    expect(dataNavalComAno("2020-01-30")).toBe("30JAN20");
    expect(dataNaval("não é data")).toBe("");
  });
});

describe("RN-LIQ-02 · o tempo no setor é derivado da assunção, nunca digitado", () => {
  it("anos e meses completos até a referência", () => {
    expect(tempoNoSetor("2020-01-30", "2026-07-01")).toBe("6 anos e 5 meses");
    expect(tempoNoSetor("2025-11-19", "2026-07-01")).toBe("7 meses");
    expect(tempoNoSetor("2025-07-01", "2026-07-01")).toBe("1 ano");
    expect(tempoNoSetor("2026-06-20", "2026-07-01")).toBe("menos de 1 mês");
    expect(tempoNoSetor(null, "2026-07-01")).toBe("");
  });
});

describe("RN-LIQ-03 · a carga horária da seção 1 é a PREVISTA no trimestre (Q1)", () => {
  it("cada designação contribui na proporção dos dias do período dentro do trimestre", () => {
    const carga = cargaPrevistaNoTrimestre(
      [
        /* 61 dias (01/06 a 31/07): 31 caem no 3º trimestre. */
        { instrutorId: "a", tempos: 61, inicio: "2026-06-01", termino: "2026-07-31" },
        { instrutorId: "a", tempos: 20, inicio: "2026-08-01", termino: "2026-08-31" },
        { instrutorId: "b", tempos: 40, inicio: "2026-01-05", termino: "2026-02-27" },
        { instrutorId: "c", tempos: 10, inicio: null, termino: "2026-08-31" },
      ],
      T3,
    );
    expect(carga.get("a")).toBe(51);
    expect(carga.has("b")).toBe(false);
    expect(carga.has("c")).toBe(false);
  });
});

describe("RN-LIQ-04 · seção 1 — instrutores habilitados", () => {
  const habilitadas = new Map([
    ["id-1", ["Hidrografia (CAHO)", "Marés (CAHO)"]],
    ["id-2", ["Meteorologia (C-Ap-HN)"]],
    ["id-3", ["Geodésia (CAHO)"]],
  ]);
  const linhas = linhasDosHabilitados({
    instrutores: [
      instrutor("1", "CC"),
      instrutor("2", "CMG", { especialidade: "(RM1)" }),
      instrutor("3", "CF", { ativo: false }),
      instrutor("4", "CT"),
      instrutor("5", "SC"),
    ],
    habilitadas: new Map([...habilitadas, ["id-5", ["Oceanografia (CAHO)"]]]),
    carga: new Map([["id-1", 121]]),
    escala: ESCALA,
    referencia: T3.inicio,
  });

  it("só o ativo com habilitação, em antiguidade", () => {
    expect(linhas.map((l) => l.codigo)).toEqual(["2", "1", "5"]);
  });

  it("as oito colunas do modelo, com a Obs SEMPRE vazia (LIQ-2, regra 11)", () => {
    expect(linhas[1]).toEqual({
      codigo: "1",
      pg: "CC",
      nome: "INSTRUTOR 1",
      omDivisao: "CIAARA / CIAARA-11",
      assuncao: "30JAN20",
      tempoNoSetor: "6 anos e 5 meses",
      formacao: "Hidrografia",
      disciplinas: "Hidrografia (CAHO); Marés (CAHO)",
      carga: "121 HA",
      obs: "",
    });
    expect(linhas.every((l) => l.obs === "")).toBe(true);
  });

  it("o militar com a sigla no posto; o civil como «Prof.»; sem carga, zero", () => {
    expect(linhas[0]?.pg).toBe("CMG (RM1)");
    expect(linhas[0]?.carga).toBe("0 HA");
    expect(linhas[2]?.pg).toBe("Prof.");
  });
});

const turma = (id: string, extra: Partial<TurmaDaLiq> = {}): TurmaDaLiq => ({
  id,
  codigo: `CAHO ${id} 2026`,
  cursoCodigo: "CAHO",
  cursoClassificacao: "regular",
  rotulo: id,
  ano: 2026,
  status: "ativa",
  arquivada: false,
  inicio: "2026-02-01",
  termino: "2026-11-30",
  ...extra,
});
const linha = (
  id: string,
  turmaId: string,
  disciplina: string,
  inicio: string | null,
  termino: string | null,
): LinhaDaTurmaNaLiq => ({ id, turmaId, disciplina, inicio, termino });

describe("RN-LIQ-05 · seção 2 — instrutores selecionados NA TURMA (spec 034)", () => {
  const instrutores = [
    instrutor("1", "CC", { om: "CHM" }),
    instrutor("2", "CMG", { especialidade: "(RM1)" }),
    instrutor("5", "SC", { om: "INPG" }),
  ];

  it("curso com uma turma no ano sai sem sufixo; os instrutores na antiguidade, com a OM", () => {
    const secao = secaoDosSelecionados({
      turmas: [turma("T1")],
      linhas: [
        linha("l1", "T1", "Marés", "2026-06-15", "2026-07-17"),
        linha("l2", "T1", "Geodésia", "2026-08-01", "2026-12-01"),
        linha("l3", "T1", "Oceanografia", "2026-03-01", "2026-04-30"),
      ],
      designacoes: [
        { linhaId: "l1", instrutorId: "id-1" },
        { linhaId: "l1", instrutorId: "id-2" },
        { linhaId: "l2", instrutorId: "id-5" },
      ],
      instrutores,
      escala: ESCALA,
      periodo: T3,
    });
    expect(secao).toEqual([
      {
        curso: "CAHO",
        linhas: [
          {
            disciplina: "MARÉS",
            periodo: "01JUL a 17JUL",
            instrutores: [
              { rotulo: "CMG (RM1) INSTRUTOR 2", om: "CIAARA" },
              { rotulo: "CC INSTRUTOR 1", om: "CHM" },
            ],
          },
          {
            disciplina: "GEODÉSIA",
            periodo: "01AGO a 30SET",
            instrutores: [{ rotulo: "Prof. INSTRUTOR 5", om: "INPG" }],
          },
        ],
      },
    ]);
  });

  it("T1 e T2 no mesmo ano, só a T2 cruza: sai a T2, com sufixo, sem linha duplicada", () => {
    const secao = secaoDosSelecionados({
      turmas: [
        turma("T1", { inicio: "2026-02-01", termino: "2026-06-30" }),
        turma("T2", { inicio: "2026-07-01", termino: "2026-11-30" }),
      ],
      linhas: [
        linha("a", "T1", "Marés", "2026-03-01", "2026-04-30"),
        linha("b", "T2", "Marés", "2026-07-06", "2026-09-04"),
      ],
      designacoes: [
        { linhaId: "a", instrutorId: "id-1" },
        { linhaId: "b", instrutorId: "id-1" },
      ],
      instrutores,
      escala: ESCALA,
      periodo: T3,
    });
    expect(secao.map((g) => g.curso)).toEqual(["CAHO T2"]);
    expect(secao[0]?.linhas).toHaveLength(1);
  });

  it("turma cancelada fica fora; a arquivada (concluída) conta (FX-103)", () => {
    const secao = secaoDosSelecionados({
      turmas: [turma("T1", { status: "cancelada" }), turma("T2", { arquivada: true })],
      linhas: [
        linha("a", "T1", "Marés", "2026-07-01", "2026-07-30"),
        linha("b", "T2", "Marés", "2026-07-01", "2026-07-30"),
      ],
      designacoes: [
        { linhaId: "a", instrutorId: "id-1" },
        { linhaId: "b", instrutorId: "id-1" },
      ],
      instrutores,
      escala: ESCALA,
      periodo: T3,
    });
    expect(secao.map((g) => g.linhas.length)).toEqual([1]);
  });
});

describe("Q3 · a LIQ com pendência sai como MINUTA — o lugar vazio vira «a definir» (alerta, não bloqueio)", () => {
  const instrutores = [instrutor("1", "CC", { om: "CHM" })];

  it("sem instrutor selecionado: a linha sai, com «a definir» no lugar do instrutor", () => {
    const secao = secaoDosSelecionados({
      turmas: [turma("T1")],
      linhas: [linha("a", "T1", "Marés", "2026-07-01", "2026-07-30")],
      designacoes: [],
      instrutores,
      escala: ESCALA,
      periodo: T3,
    });
    expect(secao).toEqual([
      {
        curso: "CAHO",
        linhas: [
          {
            disciplina: "MARÉS",
            periodo: "01JUL a 30JUL",
            instrutores: [{ rotulo: A_DEFINIR, om: "" }],
          },
        ],
      },
    ]);
  });

  it("sem período, em turma que cruza o trimestre: o período sai «a definir», depois das datadas", () => {
    const secao = secaoDosSelecionados({
      turmas: [turma("T1")],
      linhas: [
        linha("a", "T1", "Marés", null, null),
        linha("b", "T1", "Geodésia", "2026-08-01", "2026-08-30"),
      ],
      designacoes: [
        { linhaId: "a", instrutorId: "id-1" },
        { linhaId: "b", instrutorId: "id-1" },
      ],
      instrutores,
      escala: ESCALA,
      periodo: T3,
    });
    expect(
      secao[0]?.linhas.map((l) => [l.disciplina, l.periodo, l.instrutores[0]?.rotulo]),
    ).toEqual([
      ["GEODÉSIA", "01AGO a 30AGO", "CC INSTRUTOR 1"],
      ["MARÉS", A_DEFINIR, "CC INSTRUTOR 1"],
    ]);
  });

  it("sem período em turma SEM datas, ou fora do trimestre, não entra (não se sabe se cruza)", () => {
    const secao = secaoDosSelecionados({
      turmas: [
        turma("T1", { inicio: null, termino: null }),
        turma("T2", { inicio: "2026-01-01", termino: "2026-03-31" }),
      ],
      linhas: [linha("a", "T1", "Marés", null, null), linha("b", "T2", "Marés", null, null)],
      designacoes: [],
      instrutores,
      escala: ESCALA,
      periodo: T3,
    });
    expect(secao).toEqual([]);
  });
});

describe("US2 · as pendências, todas de uma vez, antes de imprimir", () => {
  it("sem período e sem instrutor SELECIONADO saem juntas — habilitado não conta (spec 034)", () => {
    const pendencias = pendenciasDaLiq({
      turmas: [turma("T1"), turma("T9", { arquivada: true })],
      linhas: [
        linha("a", "T1", "Marés", null, null),
        linha("b", "T1", "Geodésia", "2026-07-01", "2026-07-30"),
        linha("c", "T1", "Hidrografia", "2026-07-01", "2026-07-30"),
        linha("d", "T1", "Oceanografia", "2026-01-01", "2026-02-28"),
        linha("z", "T9", "Marés", null, null),
      ],
      designacoes: [{ linhaId: "c", instrutorId: "id-1" }],
      periodo: T3,
    });
    expect(pendencias).toEqual([
      {
        tipo: "sem_periodo",
        turmaCodigo: "CAHO T1 2026",
        curso: "CAHO",
        disciplina: "Marés",
        arquivada: false,
      },
      {
        tipo: "sem_periodo",
        turmaCodigo: "CAHO T9 2026",
        curso: "CAHO",
        disciplina: "Marés",
        arquivada: true,
      },
      {
        tipo: "sem_instrutor",
        turmaCodigo: "CAHO T1 2026",
        curso: "CAHO",
        disciplina: "Geodésia",
        arquivada: false,
      },
    ]);
  });

  it("a minuta segue o papel: um «a definir», mesmo em turma arquivada, basta (TC-001)", () => {
    const secao = (inicio: string | null, termino: string | null, comInstrutor: boolean) =>
      secaoDosSelecionados({
        turmas: [turma("T1", { arquivada: true })],
        linhas: [linha("a", "T1", "Marés", inicio, termino)],
        designacoes: comInstrutor ? [{ linhaId: "a", instrutorId: "id-1" }] : [],
        instrutores: [instrutor("1", "CC")],
        escala: ESCALA,
        periodo: T3,
      });
    expect(saiComoMinuta(secao("2026-07-01", "2026-07-30", true))).toBe(false);
    expect(saiComoMinuta(secao("2026-07-01", "2026-07-30", false))).toBe(true);
    expect(saiComoMinuta(secao(null, null, true))).toBe(true);
  });

  it("turma sem datas, ou fora do trimestre, não gera pendência de período", () => {
    expect(
      pendenciasDaLiq({
        turmas: [
          turma("T1", { inicio: null, termino: null }),
          turma("T2", { inicio: "2026-01-01", termino: "2026-03-31" }),
        ],
        linhas: [linha("a", "T1", "Marés", null, null), linha("b", "T2", "Marés", null, null)],
        designacoes: [],
        periodo: T3,
      }),
    ).toEqual([]);
  });
});

describe("o nome do instrutor na LIQ", () => {
  it("militar com o posto e a sigla; civil com «Prof.»; o nome em caixa alta", () => {
    expect(
      rotuloDoInstrutorNaLiq({ pg: "CF", especialidade: "(T)", nomeCompleto: "Nome Sintetico" }),
    ).toBe("CF (T) NOME SINTETICO");
    expect(
      rotuloDoInstrutorNaLiq({ pg: "SC", especialidade: "NS", nomeCompleto: "Nome Sintetico" }),
    ).toBe("Prof. NOME SINTETICO");
  });
});

describe("o número do ofício — digitado na prévia, só para o papel (não gravado)", () => {
  it("fica o que um número de ofício tem; o resto sai, e o vazio vira a linha para preencher", () => {
    expect(numeroDoOficio(" 66/2026 ", 2026)).toBe("66/2026");
    expect(numeroDoOficio('66"; } body { x: "', 2026)).toBe("66  body  x");
    expect(numeroDoOficio("", 2026)).toBe("____/2026");
    expect(numeroDoOficio("1".repeat(40), 2026)).toHaveLength(20);
  });
});
