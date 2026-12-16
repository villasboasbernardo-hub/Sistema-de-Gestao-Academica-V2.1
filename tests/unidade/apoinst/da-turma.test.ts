/** Bloco 30 (spec 046, itens 8 e 9) — o «N de M» das APOINST da turma. */
import { describe, expect, it } from "vitest";

import { contagemDeApoinst, eventosDaTurma } from "@/lib/dominio/apoinst/da-turma";
import type { EventoDoCatalogo } from "@/lib/dominio/apoinst/eventos";

const evento = (id: string, turmas: string[], mais: Partial<EventoDoCatalogo> = {}) =>
  ({
    id,
    codigo: id,
    ano: 2027,
    numero: 1,
    tipo: "evento",
    comissao: "C",
    atividade: id,
    epocaInicio: "2027-05-01",
    epocaFim: "2027-05-31",
    inicioPlanejado: null,
    fimPlanejado: null,
    situacaoManual: null,
    ativo: true,
    turmas: turmas.map((t) => ({ id: t, codigo: t })),
    ...mais,
  }) as unknown as EventoDoCatalogo;
const exec = (eventoId: string, turmaId: string) => ({
  eventoId,
  turmaId,
  lancamentos: 1,
  ta: 4,
  primeiraData: "2027-05-03",
  ultimaData: "2027-05-03",
});

describe("as APOINST da turma", () => {
  const eventos = eventosDaTurma({
    turmaId: "t1",
    eventos: [
      evento("a", ["t1", "t2"]),
      evento("b", ["t1"]),
      evento("c", ["t2"]),
      evento("d", ["t1"], { situacaoManual: "cancelada" }),
      evento("e", ["t1"], { ativo: false }),
    ],
    execucoes: [exec("a", "t2"), exec("b", "t1")],
    hoje: "2027-05-10",
  });

  it("só os eventos ativos vinculados a ela, e a execução de outra turma não conta", () => {
    expect(eventos.map((e) => [e.id, e.situacao])).toEqual([
      ["a", "planejada"],
      ["b", "realizada"],
      ["d", "cancelada"],
    ]);
  });
  it("a cancelada sai, e a planejada ligada a um evento não conta duas vezes", () => {
    expect(
      contagemDeApoinst(eventos, [
        { ativa: true, situacao: "concluida", eventoId: "b" },
        { ativa: true, situacao: "concluida", eventoId: null },
        { ativa: false, situacao: "concluida", eventoId: null },
      ]),
    ).toEqual({ feitas: 2, previstas: 3 });
  });
});
