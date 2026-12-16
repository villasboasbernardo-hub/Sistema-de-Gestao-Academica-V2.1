/**
 * `lib/dominio/calendario.ts` — a abrangência e o tipo das linhas do calendário (spec 023, Bloco 8; `RN-EVT-02`).
 */
import { describe, expect, it } from "vitest";

import {
  alcancaTurma,
  datasQueAlcancam,
  diasBloqueadosComLancamento,
  ehLicencaDeTodas,
  feriadosDaTurma,
  ofereceDesfazerParada,
  rotuloDaAbrangencia,
  rotuloDeDesfazerParada,
  tipoDaLinha,
  turmasEscolhidas,
} from "@/lib/dominio/calendario";

const TIPOS = ["FR", "LA", "LP", "RC", "PF", "NT"] as const;

describe("turmasEscolhidas", () => {
  it("só as ligações ativas contam", () => {
    expect(
      turmasEscolhidas([
        { turma_id: "a", status: "ativo" },
        { turma_id: "b", status: "inativo" },
      ]),
    ).toEqual(["a"]);
  });
  it("sem ligação (nulo, ausente ou vazia) é a lista vazia = todas", () => {
    expect(turmasEscolhidas(null)).toEqual([]);
    expect(turmasEscolhidas(undefined)).toEqual([]);
    expect(turmasEscolhidas([])).toEqual([]);
  });
});

describe("alcancaTurma", () => {
  it("lista vazia alcança toda turma", () => {
    expect(alcancaTurma([], "x")).toBe(true);
  });
  it("com turmas escolhidas, só elas", () => {
    expect(alcancaTurma(["a", "b"], "a")).toBe(true);
    expect(alcancaTurma(["a", "b"], "c")).toBe(false);
  });
});

describe("feriadosDaTurma e datasQueAlcancam", () => {
  const linhas = [
    { data: "2026-10-28", turmas: [] as string[] },
    { data: "2026-11-02", turmas: ["a"] },
    { data: "2026-11-20", turmas: ["b"] },
  ];
  it("a turma recebe as de todas e as que a escolheram", () => {
    expect(feriadosDaTurma(linhas, "a").map((l) => l.data)).toEqual(["2026-10-28", "2026-11-02"]);
    expect(datasQueAlcancam(linhas, "b")).toEqual(["2026-10-28", "2026-11-20"]);
    expect(datasQueAlcancam(linhas, "c")).toEqual(["2026-10-28"]);
  });
});

describe("tipoDaLinha", () => {
  it("a coluna vence", () => {
    expect(tipoDaLinha({ tipo: "LA", descricao: "FR — qualquer" }, TIPOS)).toBe("LA");
  });
  it("sem coluna, a sigla do prefixo «<sigla> — »", () => {
    expect(tipoDaLinha({ tipo: null, descricao: "PF — Dia do Servidor" }, TIPOS)).toBe("PF");
  });
  it("sem coluna e sem prefixo conhecido, nulo (não informado)", () => {
    expect(tipoDaLinha({ tipo: null, descricao: "Dia do Hidrógrafo" }, TIPOS)).toBeNull();
    expect(tipoDaLinha({ tipo: null, descricao: "XX — algo" }, TIPOS)).toBeNull();
  });
});

describe("rotuloDaAbrangencia", () => {
  it("todas, ou os códigos das turmas escolhidas", () => {
    expect(rotuloDaAbrangencia([])).toBe("Todas as turmas");
    expect(rotuloDaAbrangencia(["CAHO 2026", "C-Ap-FR 2026"])).toBe("CAHO 2026, C-Ap-FR 2026");
  });
});

describe("diasBloqueadosComLancamento", () => {
  it("conta só os lançamentos das turmas que a linha alcança", () => {
    const linhas = [
      { codigo: "FER-1", data: "2026-10-28", descricao: "PF — Servidor", turmas: [] as string[] },
      { codigo: "FER-2", data: "2026-11-02", descricao: "LA — só a", turmas: ["a"] },
      { codigo: "FER-3", data: "2026-11-20", descricao: "sem lançamento", turmas: [] as string[] },
    ];
    const ocupacoes = [
      { data: "2026-10-28", turma_id: "a" },
      { data: "2026-10-28", turma_id: "b" },
      { data: "2026-11-02", turma_id: "b" },
      { data: "2026-11-02", turma_id: "a" },
    ];
    expect(diasBloqueadosComLancamento(linhas, ocupacoes)).toEqual([
      { codigo: "FER-1", data: "2026-10-28", descricao: "PF — Servidor", lancamentos: 2 },
      { codigo: "FER-2", data: "2026-11-02", descricao: "LA — só a", lancamentos: 1 },
    ]);
  });
});

/** TC-020 e TC-021 (spec 040): onde o Calendário oferece o *Desfazer* da parada, e com que nome. */
describe("o Desfazer da parada no Calendário", () => {
  const daTurma = { turmaId: "t1", turmaArquivada: false, semanaPublicada: false };
  const operador = { deTodas: false, daTurma: true };

  it("oferece a da turma a quem edita atividade, e a de todas só a quem edita o calendário", () => {
    expect(ofereceDesfazerParada(daTurma, operador)).toBe(true);
    expect(ofereceDesfazerParada(daTurma, { deTodas: true, daTurma: false })).toBe(false);
    expect(ofereceDesfazerParada({ ...daTurma, turmaId: null }, operador)).toBe(false);
    expect(
      ofereceDesfazerParada({ ...daTurma, turmaId: null }, { deTodas: true, daTurma: true }),
    ).toBe(true);
  });

  it("não oferece em turma arquivada nem em semana publicada", () => {
    expect(ofereceDesfazerParada({ ...daTurma, turmaArquivada: true }, operador)).toBe(false);
    expect(ofereceDesfazerParada({ ...daTurma, semanaPublicada: true }, operador)).toBe(false);
  });

  it("o nome traz a data, os tempos e a turma", () => {
    const base = { data: "10/06/2026", tempos: null, turma: "CUR-A 2026" };
    expect(rotuloDeDesfazerParada(base)).toBe(
      "Desfazer a licença de 10/06/2026 da turma CUR-A 2026",
    );
    expect(rotuloDeDesfazerParada({ ...base, tempos: { inicio: 5, fim: 8 } })).toBe(
      "Desfazer a licença de 10/06/2026 (tempos 5 a 8) da turma CUR-A 2026",
    );
    expect(rotuloDeDesfazerParada({ ...base, turma: null })).toBe(
      "Desfazer a licença de 10/06/2026 de todas as turmas",
    );
  });
});

/** Spec 044, item 2: o que Operador e Ajudante desfazem. A mesma regra de `app.tipo_e_licenca_de_todas`. */
describe("ehLicencaDeTodas", () => {
  it("licença com tipo, de todas as turmas", () => {
    for (const tipo of ["LP", "LA", "RC", "PF"])
      expect(ehLicencaDeTodas({ tipo, turmasEscolhidas: 0 }), tipo).toBe(true);
  });
  it("feriado, linha sem tipo e linha de turmas escolhidas são do calendário", () => {
    expect(ehLicencaDeTodas({ tipo: "FR", turmasEscolhidas: 0 })).toBe(false);
    expect(ehLicencaDeTodas({ tipo: null, turmasEscolhidas: 0 })).toBe(false);
    expect(ehLicencaDeTodas({ tipo: "LP", turmasEscolhidas: 2 })).toBe(false);
  });
});
