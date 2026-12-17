/**
 * Spec 024 (Bloco 9, item 2): a EAD não conta TA (FR-018) e a semipresencial conta só a etapa presencial (FR-020).
 */
import { describe, expect, it } from "vitest";

import { andamentoDaTurma, contagemDaTurma } from "@/lib/dominio/andamento-da-turma";

const REGIME = { regimePadraoTempos: 8, limiteDiarioEadHoras: 5 };

describe("FR-018 · a EAD não conta TA", () => {
  it("nunca em atraso, sem saldo, sem progresso — o controle é da Divisão de Ensino a Distância", () => {
    const a = andamentoDaTurma(
      {
        status: "ativa",
        modalidade: "ead",
        dataTermino: "2026-11-30",
        prevista: 300,
        executada: 0,
      },
      REGIME,
      [],
      "2026-10-23",
    );
    expect(a.situacaoDaCapacidade).toBe("controle_da_dead");
    expect(a.emAtraso).toBe(false);
    expect(a.saldo).toBeNull();
    expect(a.percentual).toBeNull();
    expect(a.capacidade).toBeNull();
  });
  it("o caso que discrimina: a mesma turma presencial ESTARIA em atraso", () => {
    const a = andamentoDaTurma(
      {
        status: "ativa",
        modalidade: "presencial",
        dataTermino: "2026-11-30",
        prevista: 300,
        executada: 0,
      },
      REGIME,
      [],
      "2026-10-23",
    );
    expect(a.emAtraso).toBe(true);
  });
});

describe("FR-020 · a semipresencial conta só a etapa presencial", () => {
  const turma = {
    modalidade: "semipresencial",
    prevista: 400,
    executada: 120,
    dataInicio: "2026-02-02",
    dataTermino: "2026-12-18",
  };
  const etapa = { inicioEtapa: "2026-10-26", terminoEtapa: "2026-10-30" };

  it("com disciplina marcada e etapa cadastrada: prevista das marcadas, executada na etapa, janela da etapa", () => {
    expect(
      contagemDaTurma(turma, {
        disciplinasMarcadas: 2,
        chPresencial: 40,
        executadaNaEtapa: 8,
        ...etapa,
      }),
    ).toEqual({
      prevista: 40,
      executada: 8,
      dataTermino: "2026-10-30",
      inicioDaCapacidade: "2026-10-26",
      aviso: null,
    });
  });
  it("sem disciplina marcada: conta tudo, como hoje, com o aviso da marca", () => {
    expect(
      contagemDaTurma(turma, {
        disciplinasMarcadas: 0,
        chPresencial: 0,
        executadaNaEtapa: 8,
        ...etapa,
      }),
    ).toEqual({
      prevista: 400,
      executada: 120,
      dataTermino: "2026-12-18",
      inicioDaCapacidade: "2026-02-02",
      aviso: "sem_marca",
    });
  });
  it("com marca e sem etapa cadastrada: conta tudo, com o aviso da etapa (D-10)", () => {
    expect(
      contagemDaTurma(turma, {
        disciplinasMarcadas: 2,
        chPresencial: 40,
        executadaNaEtapa: 0,
        inicioEtapa: null,
        terminoEtapa: null,
      }),
    ).toEqual({
      prevista: 400,
      executada: 120,
      dataTermino: "2026-12-18",
      inicioDaCapacidade: "2026-02-02",
      aviso: "sem_etapa",
    });
  });
  it("presencial e EAD não mudam", () => {
    for (const modalidade of ["presencial", "ead"]) {
      const r = contagemDaTurma(
        { ...turma, modalidade },
        { disciplinasMarcadas: 2, chPresencial: 40, executadaNaEtapa: 8, ...etapa },
      );
      expect(r.prevista).toBe(400);
      expect(r.aviso).toBeNull();
    }
  });
  it("a capacidade começa no início da etapa quando ele ainda não chegou (D-9)", () => {
    const a = andamentoDaTurma(
      {
        status: "ativa",
        modalidade: "semipresencial",
        dataTermino: "2026-10-30",
        inicioDaCapacidade: "2026-10-26",
        prevista: 40,
        executada: 0,
      },
      REGIME,
      [],
      "2026-10-20",
    );
    expect(a.diasUteis).toBe(5);
  });
});

/*
 * RN-SALDO-01, emenda de 17/12/2026. CONTA: a turma vai de seg 04/01/2027 a sex 15/01/2027 → 10 dias úteis × 8 TA = 80 TA.
 * Contando de amanhã (ter 08/12/2026) seriam 29 dias úteis e o saldo sairia inflado em 152 TA.
 */
describe("RN-SALDO-01 · a turma que ainda não começou conta do início dela", () => {
  const andamentoEm = (hoje: string) => {
    const c = contagemDaTurma(
      {
        modalidade: "presencial",
        prevista: 80,
        executada: 0,
        dataInicio: "2027-01-04",
        dataTermino: "2027-01-15",
      },
      null,
    );
    return andamentoDaTurma(
      { status: "planejada", ...c, modalidade: "presencial" },
      REGIME,
      [],
      hoje,
    );
  };
  it("antes do início: os 10 dias úteis da turma, e não os de hoje até lá", () => {
    const a = andamentoEm("2026-12-07");
    expect(a.diasUteis).toBe(10);
    expect(a.saldo).toBe(0);
  });
  it("na véspera e no primeiro dia: nada muda em relação à conta de amanhã", () => {
    expect(andamentoEm("2027-01-03").diasUteis).toBe(10);
    expect(andamentoEm("2027-01-04").diasUteis).toBe(9);
  });
  it("sem data de início: conta de amanhã, como antes", () => {
    const c = contagemDaTurma(
      {
        modalidade: "presencial",
        prevista: 80,
        executada: 0,
        dataInicio: null,
        dataTermino: "2027-01-15",
      },
      null,
    );
    const a = andamentoDaTurma(
      { status: "planejada", ...c, modalidade: "presencial" },
      REGIME,
      [],
      "2026-12-07",
    );
    expect(a.diasUteis).toBe(29);
  });
});
