/** Bloco 30 (spec 046, item 10) — só o ano vigente avisa, o que começa logo vai ao topo, e o instrutor pela frente. */
import { describe, expect, it } from "vitest";

import { avisosAntecipados, type TurmaAntecipada } from "@/lib/dominio/avisos/antecipados";
import {
  alertaDeDisciplinasAFrente,
  alertaDeDisciplinasAtrasadas,
  resumoAcimaDaFaixa,
  type DisciplinaDoInstrutor,
} from "@/lib/dominio/avisos/carga-do-instrutor";
import { agruparPorModulo, prioritarios, type Aviso } from "@/lib/dominio/avisos/central";
import { turmaAvisa } from "@/lib/dominio/avisos/vigencia";
import { cargaPorSemana } from "@/lib/dominio/carga-semanal";

const turma = (mais: Partial<TurmaAntecipada> = {}): TurmaAntecipada => ({
  id: "t",
  codigo: "CAHO 2027",
  ano: 2027,
  status: "planejada",
  dataInicio: "2027-01-05",
  dataTermino: "2027-12-17",
  arquivada: false,
  ...mais,
});

describe("que turma avisa", () => {
  it("na virada, a do ano passado some", () => {
    const antiga = turma({ ano: 2026, status: "ativa", dataTermino: "2026-12-11" });
    expect(turmaAvisa(antiga, "2026-12-31")).toBe(true);
    expect(turmaAvisa(antiga, "2027-01-01")).toBe(false);
  });
  it("a que atravessa a virada ainda está em curso, e continua", () => {
    const t = turma({ ano: 2026, status: "ativa", dataTermino: "2027-02-10" });
    expect(turmaAvisa(t, "2027-01-15")).toBe(true);
  });
  it("a concluída, a cancelada e a arquivada nunca avisam", () => {
    for (const t of [
      turma({ status: "concluida" }),
      turma({ status: "cancelada" }),
      turma({ arquivada: true }),
    ]) {
      expect(turmaAvisa(t, "2027-03-01")).toBe(false);
    }
  });
});

describe("o que começa logo", () => {
  const disciplinas = [
    { turmaId: "t", codigo: "I", inicio: "2027-01-05", temInstrutor: true },
    { turmaId: "t", codigo: "II", inicio: "2027-02-20", temInstrutor: false },
  ];
  const em = (hoje: string, t = turma()) =>
    avisosAntecipados({ turmas: [t], disciplinas, hoje, dias: 20 });

  it("a turma de janeiro avisa já em dezembro, com 20 dias e não com 21", () => {
    expect(em("2026-12-15")).toEqual([]);
    expect(em("2026-12-16")).toMatchObject([
      { tipo: "turma_comeca", turmaCodigo: "CAHO 2027", dias: 20, semInstrutor: 1 },
    ]);
  });
  it("com a turma em curso, avisa a disciplina que vai começar e diz que está sem instrutor", () => {
    expect(em("2027-02-10", turma({ status: "ativa" }))).toMatchObject([
      {
        tipo: "disciplinas_comecam",
        dias: 10,
        disciplinas: [{ codigo: "II", temInstrutor: false }],
      },
    ]);
  });
  it("sem a leitura das disciplinas, não afirma que todas têm instrutor", () => {
    expect(
      avisosAntecipados({ turmas: [turma()], disciplinas: null, hoje: "2026-12-20", dias: 20 }),
    ).toMatchObject([{ semInstrutor: null }]);
  });
  it("o prioritário sai do módulo dele e não se repete", () => {
    const aviso = (chave: string, prioritario?: true): Aviso => ({
      chave,
      modulo: "turmas",
      titulo: chave,
      detalhe: null,
      destino: "/",
      ...(prioritario ? { prioritario } : {}),
    });
    const todos = [aviso("a", true), aviso("b")];
    expect(prioritarios(todos).map((a) => a.chave)).toEqual(["a"]);
    expect(agruparPorModulo(todos)[0]?.avisos.map((a) => a.chave)).toEqual(["b"]);
  });
});

describe("o instrutor, pela frente", () => {
  const d = (mais: Partial<DisciplinaDoInstrutor> = {}): DisciplinaDoInstrutor => ({
    turmaCodigo: "CAHO 2027",
    codigo: "I",
    termino: "2027-06-30",
    prevista: 40,
    executada: 10,
    ...mais,
  });
  it("muitas disciplinas: só acima do limite, e a que já acabou não conta", () => {
    const cinco = Array.from({ length: 5 }, () => d());
    const passada = d({ termino: "2027-02-01" });
    expect(alertaDeDisciplinasAFrente([...cinco, passada], 5, "2027-03-01")).toBeNull();
    expect(alertaDeDisciplinasAFrente([...cinco, d()], 5, "2027-03-01")?.titulo).toBe(
      "6 disciplinas pela frente",
    );
  });
  it("atrasada: passou do fim sem cumprir; cumprida ou sem leitura, não", () => {
    const hoje = "2027-07-01";
    expect(alertaDeDisciplinasAtrasadas([d()], hoje)?.detalhes).toEqual([
      "CAHO 2027 I: 10 de 40 TA, fim previsto em 30/06/2027.",
    ]);
    expect(alertaDeDisciplinasAtrasadas([d({ executada: 40 })], hoje)).toBeNull();
    expect(alertaDeDisciplinasAtrasadas([d({ executada: null })], hoje)).toBeNull();
    expect(alertaDeDisciplinasAtrasadas([d()], "2027-06-30")).toBeNull();
  });
  it("carga acima da faixa: um resumo com o período e o pico, do ano vigente e do que vem", () => {
    const cargas = cargaPorSemana([
      { inicio: "2026-12-14", termino: "2027-01-10", mediaSemanal: 14 },
      { inicio: "2027-01-04", termino: "2027-01-10", mediaSemanal: 4 },
    ]);
    const faixa = { minimo: 8, maximo: 12 };
    const r = resumoAcimaDaFaixa(
      cargas,
      new Map([
        [2026, faixa],
        [2027, faixa],
      ]),
      "2026-12-22",
    );
    expect(r?.detalhes[0]).toContain("3 semanas");
    expect(r?.detalhes[1]).toBe("Pico de 18 h na semana de 04/01/2027, para o máximo de 12 h.");
    expect(resumoAcimaDaFaixa(cargas, new Map(), "2026-12-22")).toBeNull();
  });
});
