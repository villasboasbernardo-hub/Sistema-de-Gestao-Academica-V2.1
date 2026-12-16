/**
 * `RN-EVT-04` — não se lança aula em dia de feriado de dia inteiro do calendário ativo
 * (`lib/dominio/dsa/dia-bloqueado.ts`, decisão de Bernardo Villas Boas de 07/10/2026).
 */
import { describe, expect, it } from "vitest";

import {
  avisoDeDiaParado,
  descricaoDaParada,
  mensagemDeDiaBloqueado,
  motivoDoBloqueio,
  paradasSobrepostas,
  perguntaDaParada,
  recusaDeAulaNoDia,
  recusaDeTempoForaDoRegime,
  type FeriadoDoCalendario,
} from "@/lib/dominio/dsa/dia-bloqueado";
import { montarSemana } from "@/lib/dominio/dsa/grade";

const QUARTA = "2026-04-08";

function feriado(ajustes: Partial<FeriadoDoCalendario> = {}): FeriadoDoCalendario {
  return {
    data: QUARTA,
    descricao: "Data Magna",
    impacto: "dia_inteiro",
    status: "ativo",
    ...ajustes,
  };
}

describe("RN-EVT-04 · qual dia está bloqueado", () => {
  it("o feriado de DIA INTEIRO ativo bloqueia, e o motivo é a descrição dele", () => {
    expect(motivoDoBloqueio(QUARTA, [feriado()])).toBe("Data Magna");
  });

  it("⚠️ o caso que discrimina: mesma data, só o impacto muda — parcial e informativo NÃO bloqueiam", () => {
    expect(motivoDoBloqueio(QUARTA, [feriado({ impacto: "parcial" })])).toBeNull();
    expect(motivoDoBloqueio(QUARTA, [feriado({ impacto: "informativo" })])).toBeNull();
  });

  it("o feriado INATIVO não bloqueia (regra 4 — calendário ativo)", () => {
    expect(motivoDoBloqueio(QUARTA, [feriado({ status: "inativo" })])).toBeNull();
  });

  it("feriado de outro dia não bloqueia este", () => {
    expect(motivoDoBloqueio("2026-04-09", [feriado()])).toBeNull();
  });

  it("⚠️ a data com carimbo de hora (origem da v2.0) casa com o dia", () => {
    expect(motivoDoBloqueio(QUARTA, [feriado({ data: `${QUARTA} 00:00:00` })])).toBe("Data Magna");
  });

  it("dois feriados no mesmo dia: vale a descrição do primeiro de dia inteiro", () => {
    expect(
      motivoDoBloqueio(QUARTA, [
        feriado({ descricao: "Aviso", impacto: "informativo" }),
        feriado({ descricao: "Primeiro" }),
        feriado({ descricao: "Segundo" }),
      ]),
    ).toBe("Primeiro");
  });
});

describe("RN-EVT-04 · a frase da recusa", () => {
  it("diz o motivo e como resolver, com as palavras da decisão", () => {
    expect(mensagemDeDiaBloqueado("Data Magna")).toBe(
      "Dia bloqueado: Data Magna. Para lançar, desfaça a licença ou ajuste o calendário.",
    );
  });

  it("o ponto final do motivo não vira ponto duplo", () => {
    expect(mensagemDeDiaBloqueado("Licença de pagamento.")).toBe(
      "Dia bloqueado: Licença de pagamento. Para lançar, desfaça a licença ou ajuste o calendário.",
    );
  });
});

describe("RN-EVT-04 · lançar e mover uma aula", () => {
  it("lançar no dia bloqueado é recusado; em dia livre, não", () => {
    expect(recusaDeAulaNoDia({ data: QUARTA, feriados: [feriado()] })).toBe(
      "Dia bloqueado: Data Magna. Para lançar, desfaça a licença ou ajuste o calendário.",
    );
    expect(recusaDeAulaNoDia({ data: "2026-04-07", feriados: [feriado()] })).toBeNull();
  });

  it("⚠️ mover PARA o dia bloqueado é recusado — sem isso bastaria lançar na véspera e arrastar", () => {
    expect(
      recusaDeAulaNoDia({ data: QUARTA, dataAtual: "2026-04-07", feriados: [feriado()] }),
    ).not.toBeNull();
  });

  it("reposicionar DENTRO do próprio dia bloqueado não é recusado — a aula já está lá", () => {
    expect(
      recusaDeAulaNoDia({ data: QUARTA, dataAtual: QUARTA, feriados: [feriado()] }),
    ).toBeNull();
  });
});

describe("RN-EVT-04 · a grade e a recusa dizem o mesmo dia", () => {
  it("o dia que a grade marca como bloqueado é o que a recusa recusa — e o inativo, nenhum dos dois", () => {
    const feriados = [
      feriado(),
      feriado({ data: "2026-04-09", descricao: "Inativado", status: "inativo" }),
    ];
    const semana = montarSemana({
      dias: ["2026-04-06", "2026-04-07", QUARTA, "2026-04-09", "2026-04-10"],
      relogio: null,
      temposDeclarados: 8,
      fatos: [],
      feriados,
      marcas: new Map(),
      hoje: "2026-04-01",
      sabadoAberto: false,
    });
    for (const dia of semana.dias) {
      const recusa = recusaDeAulaNoDia({ data: dia.data, feriados });
      expect(dia.bloqueio === null, `grade e recusa discordam sobre ${dia.data}`).toBe(
        recusa === null,
      );
    }
    expect(semana.dias.find((d) => d.data === QUARTA)?.bloqueio).toBe("Data Magna");
    expect(semana.dias.find((d) => d.data === "2026-04-09")?.bloqueio).toBeNull();
  });
});

describe("spec 014 · a recusa de aula em tempo parado (emenda D-AA-13)", async () => {
  const { paradaQueCobre, recusaDeAulaNoTempo, mensagemDeTempoParado } =
    await import("@/lib/dominio/dsa/dia-bloqueado");
  const T = "turma-a";
  const parte = {
    data: "2026-04-08",
    turmaId: T,
    taInicial: 3,
    tempos: 2,
    tipo: "LA",
    motivo: "Licença da turma",
  };
  const global = {
    data: "2026-04-09",
    turmaId: null,
    taInicial: 1,
    tempos: 4,
    tipo: "LP",
    motivo: "Pagamento",
  };
  const inteiro = {
    data: "2026-04-10",
    turmaId: T,
    taInicial: null,
    tempos: null,
    tipo: "NT",
    motivo: "Treinamento",
  };

  it("a parada de parte do dia cobre só os tempos dela (4 recusado, 5 livre)", () => {
    expect(
      paradaQueCobre([parte], { data: "2026-04-08", turmaId: T, taInicial: 4, tempos: 1 }),
    ).toEqual(parte);
    expect(
      paradaQueCobre([parte], { data: "2026-04-08", turmaId: T, taInicial: 5, tempos: 2 }),
    ).toBeNull();
    expect(
      paradaQueCobre([parte], { data: "2026-04-08", turmaId: T, taInicial: 1, tempos: 2 }),
    ).toBeNull();
  });

  it("a global vale para toda turma; a da turma, só para ela", () => {
    expect(
      paradaQueCobre([global], { data: "2026-04-09", turmaId: "outra", taInicial: 2 }),
    ).toEqual(global);
    expect(
      paradaQueCobre([parte], { data: "2026-04-08", turmaId: "outra", taInicial: 3 }),
    ).toBeNull();
  });

  it("o dia inteiro cobre qualquer tempo; a linha inativa não bloqueia", () => {
    expect(paradaQueCobre([inteiro], { data: "2026-04-10", turmaId: T, taInicial: 8 })).toEqual(
      inteiro,
    );
    expect(
      paradaQueCobre([{ ...inteiro, status: "inativo" }], {
        data: "2026-04-10",
        turmaId: T,
        taInicial: 8,
      }),
    ).toBeNull();
  });

  it("a frase traz o tipo e o motivo", () => {
    expect(mensagemDeTempoParado(parte)).toBe(
      "Tempo bloqueado: LA — Licença da turma. Para lançar, desfaça a licença ou ajuste o calendário.",
    );
    expect(mensagemDeTempoParado(inteiro)).toContain("Dia bloqueado: NT — Treinamento");
  });

  it("sem paradas, é a recusa do calendário (controle)", () => {
    expect(
      recusaDeAulaNoTempo({
        data: "2026-04-08",
        feriados: [],
        paradas: [],
        turmaId: T,
        taInicial: 3,
      }),
    ).toBeNull();
    expect(
      recusaDeAulaNoTempo({
        data: "2026-04-08",
        feriados: [],
        paradas: [parte],
        turmaId: T,
        taInicial: 3,
      }),
    ).toContain("LA — Licença da turma");
  });
});

describe("spec 040 (item 4) · a parada sobre parada, os tempos do regime e o aviso ao abrir", () => {
  const T = "turma-a";
  const dia = "2026-04-08";
  const parada = (taInicial: number | null, tempos: number | null, turmaId: string | null = T) => ({
    data: dia,
    turmaId,
    taInicial,
    tempos,
    tipo: "LP",
    motivo: "Pagamento.",
  });
  const alvo = (taInicial: number | null, tempos: number | null, turmaId: string | null = T) => ({
    data: dia,
    turmaId,
    taInicial,
    tempos,
  });

  it("por extenso: o dia inteiro, o intervalo e o tempo único; a sigla do feriado não sai duas vezes", () => {
    expect(descricaoDaParada(parada(null, null))).toBe("LP — Pagamento (dia inteiro)");
    expect(descricaoDaParada(parada(6, 4))).toBe("LP — Pagamento (tempos 6 a 9)");
    expect(descricaoDaParada(parada(6, 1))).toBe("LP — Pagamento (tempo 6)");
    expect(descricaoDaParada({ ...parada(null, null), motivo: "LP — Pagamento" })).toBe(
      "LP — Pagamento (dia inteiro)",
    );
  });

  it("6 a 9 cruza 9 a 10 e não cruza 10 a 11; o dia inteiro cruza qualquer uma, dos dois lados", () => {
    expect(paradasSobrepostas([parada(6, 4)], alvo(9, 2))).toHaveLength(1);
    expect(paradasSobrepostas([parada(6, 4)], alvo(10, 2))).toHaveLength(0);
    expect(paradasSobrepostas([parada(6, 4)], alvo(null, null))).toHaveLength(1);
    expect(paradasSobrepostas([parada(null, null)], alvo(10, 2))).toHaveLength(1);
  });

  it("a de outra turma não conta para esta, e conta ao parar todas; a de todas conta para qualquer uma", () => {
    expect(paradasSobrepostas([parada(6, 4, "outra")], alvo(6, 1))).toHaveLength(0);
    expect(paradasSobrepostas([parada(6, 4, "outra")], alvo(6, 1, null))).toHaveLength(1);
    expect(paradasSobrepostas([parada(6, 4, null)], alvo(6, 1))).toHaveLength(1);
    expect(paradasSobrepostas([parada(6, 4, null)], alvo(6, 1, null))).toHaveLength(1);
  });

  it("só os tempos do regime: 8 a 9 cabe em nove, e 9 a 10 é recusado; sem regime, não recusa", () => {
    expect(recusaDeTempoForaDoRegime({ taInicial: 8, tempos: 2, temposDoRegime: 9 })).toBeNull();
    expect(recusaDeTempoForaDoRegime({ taInicial: 9, tempos: 2, temposDoRegime: 9 })).toBe(
      "Nesta semana a turma tem 9 tempos por dia: a licença vai do 1º ao 9º.",
    );
    expect(recusaDeTempoForaDoRegime({ taInicial: 9, tempos: 2, temposDoRegime: null })).toBeNull();
  });

  it("o aviso ao abrir: nada no dia livre; o dia inteiro; a parte; e o feriado junto da parada", () => {
    expect(avisoDeDiaParado({ bloqueio: null, paradas: [] })).toBeNull();
    expect(
      avisoDeDiaParado({ bloqueio: "Parado — LP: Pagamento.", paradas: [parada(null, null)] }),
    ).toBe("Dia parado: LP — Pagamento (dia inteiro). Não aceita aula; os outros tipos, sim.");
    expect(avisoDeDiaParado({ bloqueio: null, paradas: [parada(6, 4)] })).toBe(
      "Parte do dia com licença: LP — Pagamento (tempos 6 a 9). Esses tempos não aceitam aula; os outros tipos, sim.",
    );
    expect(avisoDeDiaParado({ bloqueio: "Data Magna", paradas: [parada(null, null)] })).toContain(
      "Data Magna (dia inteiro); LP — Pagamento (dia inteiro)",
    );
  });

  it("a pergunta diz os lançamentos, as paradas, ou os dois", () => {
    expect(perguntaDaParada({ lancamentos: 2, paradas: [] })).toBe(
      "Há 2 lançamento(s) neste dia; eles ficam, e a licença impede aula nova.",
    );
    expect(perguntaDaParada({ lancamentos: 0, paradas: ["LP — X (dia inteiro)"] })).toBe(
      "Já há bloqueio nesse dia: LP — X (dia inteiro).",
    );
  });
});
