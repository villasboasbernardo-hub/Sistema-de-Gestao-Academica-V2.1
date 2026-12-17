/**
 * Spec 048 (US3, US4) — a OS de Instrutoria: o EXECUTADO (`registros_aula`), agrupado por instrutor, em antiguidade, com
 * início, término e tempos por turma e disciplina. `RN-OS-01` a `RN-OS-03` em `lib/dominio/os-de-instrutoria.ts`.
 *
 * ⚠️ NENHUM NOME DE PESSOA: instrutor pelo código, nome sintético.
 */
import { describe, expect, it } from "vitest";

import type { EscalaDeAntiguidade } from "@/lib/dominio/antiguidade";
import { periodoDoTrimestre } from "@/lib/dominio/liq";
import {
  corteDoExecutado,
  montarOs,
  type AulaDaOs,
  type InstrutorDaOs,
} from "@/lib/dominio/os-de-instrutoria";

const ESCALA: EscalaDeAntiguidade = { CMG: 1, CF: 2, CC: 3, SO: 7 };

const instrutor = (codigo: string, pg: string, capacitado: boolean): InstrutorDaOs => ({
  id: `id-${codigo}`,
  pg,
  especialidade: null,
  nomeCompleto: `Instrutor ${codigo}`,
  nip: `NIP-${codigo}`,
  capacitado,
  antiguidadeDeclarada: null,
});

const aula = (
  id: string,
  data: string,
  tempos: number,
  instrutorId: string | null,
  extra: Partial<AulaDaOs> = {},
): AulaDaOs => ({
  id,
  data,
  tempos,
  instrutorId,
  adicionais: [],
  turmaId: "t1",
  disciplinaId: "d1",
  categoria: "aula",
  ...extra,
});

const turmas = new Map([
  ["t1", { codigo: "CAHO 2026" }],
  ["t2", { codigo: "C-Ap-HN 2026" }],
]);
const disciplinas = new Map([
  ["d1", "Marés"],
  ["d2", "Geodésia"],
]);
const instrutores = [
  instrutor("1", "CC", false),
  instrutor("2", "CMG", true),
  instrutor("3", "CF", true),
];

describe("RN-OS-01 · por instrutor, em antiguidade, uma linha por turma e disciplina", () => {
  const os = montarOs({
    aulas: [
      aula("a", "2026-07-10", 2, "id-1"),
      aula("b", "2026-07-03", 3, "id-1"),
      aula("c", "2026-08-20", 4, "id-1", { turmaId: "t2", disciplinaId: "d2" }),
      aula("d", "2026-07-15", 2, "id-2"),
    ],
    turmas,
    disciplinas,
    instrutores,
    escala: ESCALA,
  });

  it("o mais antigo primeiro; instrutor sem aula no recorte não aparece", () => {
    expect(os.blocos.map((b) => b.instrutor.nip)).toEqual(["NIP-2", "NIP-1"]);
  });

  it("início é a 1ª aula, término a última, tempos a soma; o total do instrutor e o geral", () => {
    const do1 = os.blocos[1];
    expect(do1?.linhas).toEqual([
      {
        curso: "CAHO 2026",
        disciplina: "Marés",
        inicio: "03/07/2026",
        termino: "10/07/2026",
        tempos: 5,
      },
      {
        curso: "C-Ap-HN 2026",
        disciplina: "Geodésia",
        inicio: "20/08/2026",
        termino: "20/08/2026",
        tempos: 4,
      },
    ]);
    expect(do1?.total).toBe(9);
    expect(os.totalGeral).toBe(11);
  });

  it("Téc. de Ens. é SIM com capacitação didática, NÃO sem ela; o nome com o posto", () => {
    expect(os.blocos[0]?.instrutor.tecnicaDeEnsino).toBe("SIM");
    expect(os.blocos[1]?.instrutor.tecnicaDeEnsino).toBe("NÃO");
    expect(os.blocos[1]?.instrutor.pg).toBe("CC");
    expect(os.blocos[1]?.instrutor.nome).toBe("Instrutor 1");
  });
});

describe("RN-OS-02 · aula sem instrutor e instrutor adicional", () => {
  const aulas = [
    aula("a", "2026-07-10", 2, "id-1", { adicionais: ["id-3"] }),
    aula("b", "2026-07-11", 3, null),
    aula("c", "2026-07-12", 4, "id-2"),
  ];
  const os = montarOs({ aulas, turmas, disciplinas, instrutores, escala: ESCALA });

  it("sem instrutor não entra em bloco nenhum e vira o aviso dos tempos", () => {
    expect(os.temposSemInstrutor).toBe(3);
    expect(os.blocos.map((b) => b.instrutor.nip)).toEqual(["NIP-2", "NIP-3", "NIP-1"]);
  });

  it("o adicional conta a aula inteira, como na carga do ano", () => {
    expect(os.blocos.find((b) => b.instrutor.nip === "NIP-3")?.total).toBe(2);
  });

  it("SC-004 · os tempos dos registros batem: titulares + sem instrutor = soma do DSA no recorte", () => {
    const somaDoDsa = aulas.reduce((s, a) => s + a.tempos, 0);
    expect(os.temposDosRegistros).toBe(somaDoDsa);
    const titulares = aulas.filter((a) => a.instrutorId !== null).reduce((s, a) => s + a.tempos, 0);
    expect(titulares + os.temposSemInstrutor).toBe(somaDoDsa);
  });

  it("recorte vazio: nenhum bloco, total zero", () => {
    const vazia = montarOs({ aulas: [], turmas, disciplinas, instrutores, escala: ESCALA });
    expect(vazia.blocos).toEqual([]);
    expect(vazia.totalGeral).toBe(0);
  });
});

describe("RN-OS-03 · o executado vai até hoje — o que está lançado à frente é previsto", () => {
  const T2 = periodoDoTrimestre(2026, 2);
  const T3 = periodoDoTrimestre(2026, 3);
  const T4 = periodoDoTrimestre(2026, 4);

  it("trimestre passado: inteiro, sem aviso", () => {
    expect(corteDoExecutado(T2, "2026-08-15")).toEqual({
      de: "2026-04-01",
      ate: "2026-06-30",
      parcialAte: null,
    });
  });

  it("trimestre em curso: até hoje, com o aviso de parcial", () => {
    expect(corteDoExecutado(T3, "2026-08-15")).toEqual({
      de: "2026-07-01",
      ate: "2026-08-15",
      parcialAte: "2026-08-15",
    });
  });

  it("trimestre futuro: nada executado", () => {
    expect(corteDoExecutado(T4, "2026-08-15")).toBeNull();
  });

  it("turma (por curso): do início ao fim; em andamento, parcial até hoje", () => {
    expect(corteDoExecutado(null, "2026-08-15", { concluida: true })).toEqual({
      de: null,
      ate: null,
      parcialAte: null,
    });
    expect(corteDoExecutado(null, "2026-08-15", { concluida: false })).toEqual({
      de: null,
      ate: "2026-08-15",
      parcialAte: "2026-08-15",
    });
  });
});

describe("Q5 · a OS conta só a categoria aula", () => {
  it("AEC lançada no DSA não entra em bloco, total nem soma de conferência", () => {
    const os = montarOs({
      aulas: [
        aula("a", "2026-07-10", 2, "id-1"),
        aula("b", "2026-07-11", 5, "id-1", { categoria: "atividade_extraclasse" }),
        aula("c", "2026-07-12", 3, null, { categoria: "atividade_extraclasse" }),
      ],
      turmas,
      disciplinas,
      instrutores,
      escala: ESCALA,
    });
    expect(os.totalGeral).toBe(2);
    expect(os.temposDosRegistros).toBe(2);
    expect(os.temposSemInstrutor).toBe(0);
  });
});
