/**
 * Bloco 22 (spec 038, TC-034; decisão de Bernardo Villas Boas de 13/12/2026: «avisos do DSA no sininho — semana
 * encerrada sem publicar; semana devolvida»). Casos sintéticos, sem banco.
 *
 * Calendário usado: 2026-W49 = 30/11 a 05/12; W50 = 07/12 a 12/12; W51 = 14/12 a 19/12.
 */
import { describe, expect, it } from "vitest";

import { avisosDoDsa, type EventoDaTurma, type TurmaComDsa } from "@/lib/dominio/dsa/avisos-do-dsa";

const TURMA: TurmaComDsa = {
  codigo: "T-1",
  inicio: "2026-11-02",
  termino: "2026-12-18",
  inicioEtapaPresencial: null,
  terminoEtapaPresencial: null,
};

const ev = (semana: number, tipo: EventoDaTurma["tipo"], ocorridoEm: string): EventoDaTurma => ({
  turmaCodigo: "T-1",
  ano: 2026,
  semana,
  tipo,
  ocorridoEm,
});

describe("semana encerrada sem publicar", () => {
  it("sem publicação nenhuma: só a ÚLTIMA semana encerrada (não o histórico inteiro)", () => {
    const r = avisosDoDsa([TURMA], [], "2026-12-14");
    expect(r.encerradasSemPublicar).toEqual([
      { turmaCodigo: "T-1", ano: 2026, semana: 50, de: "2026-12-07", ate: "2026-12-12" },
    ]);
  });

  it("a semana em curso não está encerrada; no domingo, a da semana que passou está", () => {
    expect(
      avisosDoDsa([TURMA], [], "2026-12-12").encerradasSemPublicar.map((s) => s.semana),
    ).toEqual([49]);
    expect(
      avisosDoDsa([TURMA], [], "2026-12-13").encerradasSemPublicar.map((s) => s.semana),
    ).toEqual([50]);
  });

  it("desde a primeira publicação da turma, toda semana encerrada sem publicar avisa", () => {
    const r = avisosDoDsa(
      [TURMA],
      [ev(47, "publicado", "2026-11-20T18:00:00Z"), ev(49, "publicado", "2026-12-04T18:00:00Z")],
      "2026-12-14",
    );
    expect(r.encerradasSemPublicar.map((s) => s.semana)).toEqual([48, 50]);
  });

  it("publicada não avisa; só «salvo» não é publicar", () => {
    expect(
      avisosDoDsa([TURMA], [ev(50, "publicado", "2026-12-11T18:00:00Z")], "2026-12-14")
        .encerradasSemPublicar,
    ).toEqual([]);
    expect(
      avisosDoDsa(
        [TURMA],
        [ev(50, "salvo", "2026-12-11T18:00:00Z")],
        "2026-12-14",
      ).encerradasSemPublicar.map((s) => s.semana),
    ).toEqual([50]);
  });

  it("fora do período da turma (e da etapa presencial) não avisa", () => {
    const terminou = { ...TURMA, termino: "2026-11-27" };
    /* A última semana com dia do período é a W48 (23 a 28/11). */
    expect(
      avisosDoDsa([terminou], [], "2026-12-14").encerradasSemPublicar.map((s) => s.semana),
    ).toEqual([48]);
    const semi = {
      ...TURMA,
      inicioEtapaPresencial: "2026-11-02",
      terminoEtapaPresencial: "2026-11-13",
    };
    expect(
      avisosDoDsa([semi], [], "2026-12-14").encerradasSemPublicar.map((s) => s.semana),
    ).toEqual([46]);
    const naoComecou = { ...TURMA, inicio: "2026-12-14" };
    expect(avisosDoDsa([naoComecou], [], "2026-12-14").encerradasSemPublicar).toEqual([]);
  });

  it("sem início ou término cadastrado, nada a dizer", () => {
    expect(
      avisosDoDsa([{ ...TURMA, termino: null }], [], "2026-12-14").encerradasSemPublicar,
    ).toEqual([]);
  });
});

describe("semana devolvida para alteração (Em alteração)", () => {
  it("alteração iniciada e não publicada avisa; publicada, não", () => {
    const aberta = avisosDoDsa(
      [TURMA],
      [
        ev(49, "publicado", "2026-12-04T18:00:00Z"),
        ev(49, "alteracao_iniciada", "2026-12-08T12:00:00Z"),
      ],
      "2026-12-14",
    );
    expect(aberta.emAlteracao).toEqual([
      { turmaCodigo: "T-1", ano: 2026, semana: 49, desde: "2026-12-08T12:00:00Z" },
    ]);
    const fechada = avisosDoDsa(
      [TURMA],
      [
        ev(49, "publicado", "2026-12-04T18:00:00Z"),
        ev(49, "alteracao_iniciada", "2026-12-08T12:00:00Z"),
        ev(49, "alteracao_publicada", "2026-12-09T12:00:00Z"),
      ],
      "2026-12-14",
    );
    expect(fechada.emAlteracao).toEqual([]);
  });
});
