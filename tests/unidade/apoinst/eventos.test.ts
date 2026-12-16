/**
 * Spec 035, terceira emenda de 08/12/2026 (D-E20): o catálogo das APOINST do PROENS — a época, a faixa planejada, a
 * situação derivada, o «fora da época» e os filtros. Nomes sintéticos.
 */
import { describe, expect, it } from "vitest";

import {
  faixaDaEpoca,
  faixaPlanejada,
  filtrarCatalogo,
  linhasDoCatalogo,
  opcoesDoCatalogo,
  semanasDaFaixa,
  situacaoDoEvento,
  type EventoDoCatalogo,
  type ExecucaoDoEvento,
} from "@/lib/dominio/apoinst/eventos";
import { semanasDoAnoLetivo } from "@/lib/dominio/cronograma/semanas";

const evento = (
  p: Partial<EventoDoCatalogo> & { id: string; numero: number },
): EventoDoCatalogo => ({
  codigo: `APE-${p.id}`,
  ano: 2027,
  tipo: "evento",
  comissao: `COMISSÃO ${p.numero}`,
  atividade: "Prática",
  cursoProens: "C-SINT",
  epocaTexto: "SET",
  epocaInicio: "2027-09-01",
  epocaFim: "2027-09-30",
  dias: 2,
  diasDeMar: 2,
  pernoite: false,
  meios: "1 NHo / AvB",
  diretiva: "GNHo",
  prioridade: 1,
  conjugadaCom: null,
  observacoes: null,
  inicioPlanejado: null,
  fimPlanejado: null,
  situacaoManual: null,
  justificativa: null,
  ativo: true,
  turmas: [{ id: "t1", codigo: "C-SINT 2027" }],
  ...p,
});

describe("D-E20 · a época como o PROENS escreve vira a faixa planejada", () => {
  it("«NOV», «NOV a DEZ», «AGO ou SET», «JAN a NOV» — 1º dia do mês inicial ao último do final", () => {
    expect(faixaDaEpoca(2027, "NOV")).toEqual({ inicio: "2027-11-01", fim: "2027-11-30" });
    expect(faixaDaEpoca(2027, "NOV a DEZ")).toEqual({ inicio: "2027-11-01", fim: "2027-12-31" });
    expect(faixaDaEpoca(2027, "AGO ou SET")).toEqual({ inicio: "2027-08-01", fim: "2027-09-30" });
    expect(faixaDaEpoca(2026, "JAN a NOV")).toEqual({ inicio: "2026-01-01", fim: "2026-11-30" });
    expect(faixaDaEpoca(2027, "FEV")).toEqual({ inicio: "2027-02-01", fim: "2027-02-28" });
    expect(faixaDaEpoca(2027, "a definir")).toBeNull();
  });
  it("o dia exato prevalece sobre a época quando existe", () => {
    const e = evento({
      id: "a",
      numero: 1,
      inicioPlanejado: "2027-09-13",
      fimPlanejado: "2027-09-19",
    });
    expect(faixaPlanejada(e)).toEqual({ inicio: "2027-09-13", fim: "2027-09-19", exata: true });
    expect(faixaPlanejada(evento({ id: "b", numero: 2 }))).toEqual({
      inicio: "2027-09-01",
      fim: "2027-09-30",
      exata: false,
    });
  });
});

describe("D-E20 · a situação é derivada dos lançamentos; só cancelada e não realizada são manuais", () => {
  const exec: ExecucaoDoEvento = {
    eventoId: "a",
    turmaId: "t1",
    lancamentos: 2,
    ta: 16,
    primeiraData: "2027-09-13",
    ultimaData: "2027-09-14",
  };
  it("realizada com lançamento; planejada antes do fim da época; não realizada depois; cancelada manda", () => {
    const e = evento({ id: "a", numero: 1 });
    expect(situacaoDoEvento(e, [exec], "2027-09-20")).toBe("realizada");
    /* Bloco 30 (item 6): no DSA em data futura, só planejada. */
    expect(situacaoDoEvento(e, [exec], "2027-09-10")).toBe("planejada");
    expect(situacaoDoEvento(e, [], "2027-09-20")).toBe("planejada");
    expect(situacaoDoEvento(e, [], "2027-10-01")).toBe("nao_realizada");
    expect(situacaoDoEvento({ ...e, situacaoManual: "nao_realizada" }, [], "2027-09-01")).toBe(
      "nao_realizada",
    );
    expect(situacaoDoEvento({ ...e, situacaoManual: "cancelada" }, [exec], "2027-09-20")).toBe(
      "cancelada",
    );
  });
  it("«fora da época»: o lançamento vinculado com data fora da faixa planejada — destaque, nunca recusa", () => {
    const linhas = linhasDoCatalogo({
      eventos: [
        evento({ id: "a", numero: 1 }),
        evento({
          id: "b",
          numero: 2,
          epocaTexto: "OUT",
          epocaInicio: "2027-10-01",
          epocaFim: "2027-10-31",
        }),
      ],
      execucoes: [exec, { ...exec, eventoId: "b" }],
      hoje: "2027-11-01",
    });
    expect(linhas.map((l) => [l.numero, l.situacao, l.foraDaEpoca])).toEqual([
      [1, "realizada", false],
      [2, "realizada", true],
    ]);
    expect(linhas[0]?.realizada).toEqual({ inicio: "2027-09-13", fim: "2027-09-14" });
    expect(linhas[0]?.ta).toBe(16);
  });
});

describe("D-E20 · os filtros por curso, meio e situação, e as opções", () => {
  const linhas = linhasDoCatalogo({
    eventos: [
      evento({ id: "a", numero: 1 }),
      evento({
        id: "b",
        numero: 2,
        meios: "1 AvPqHo",
        turmas: [{ id: "t2", codigo: "C-OUTRO T2 2027" }],
      }),
    ],
    execucoes: [],
    hoje: "2027-01-01",
  });
  it("curso pelo texto do PROENS ou pela turma; meio pelo texto; situação exata", () => {
    expect(
      filtrarCatalogo(linhas, { curso: "c-outro", meio: "", situacao: "" }).map((l) => l.numero),
    ).toEqual([2]);
    expect(
      filtrarCatalogo(linhas, { curso: "", meio: "nho", situacao: "" }).map((l) => l.numero),
    ).toEqual([1]);
    expect(filtrarCatalogo(linhas, { curso: "", meio: "", situacao: "planejada" })).toHaveLength(2);
    expect(filtrarCatalogo(linhas, { curso: "", meio: "", situacao: "realizada" })).toHaveLength(0);
  });
  it("as opções: o curso sem o T e o ano; os meios sem a quantidade", () => {
    expect(opcoesDoCatalogo(linhas)).toEqual({
      cursos: ["C-OUTRO", "C-SINT"],
      meios: ["AvB", "AvPqHo", "NHo"],
    });
  });
});

describe("D-E20 · as semanas que uma faixa toca na grade do ano", () => {
  it("a faixa de 13 a 19/09 toca a semana de 13/09; a época de setembro toca as semanas que têm dia em setembro", () => {
    const semanas = semanasDoAnoLetivo([{ dataInicio: "2027-01-01", dataTermino: "2027-12-31" }]);
    expect(semanasDaFaixa(semanas, { inicio: "2027-09-13", fim: "2027-09-19" })).toEqual([
      "2027-09-13",
    ]);
    const setembro = semanasDaFaixa(semanas, { inicio: "2027-09-01", fim: "2027-09-30" });
    expect(setembro[0]).toBe("2027-08-30");
    expect(setembro.at(-1)).toBe("2027-09-27");
  });
});
