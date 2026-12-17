/** Bloco 30 (spec 046, item 6) — planejada na data futura, cumprida quando passa, a cumprir quando sai do DSA. */
import { describe, expect, it } from "vitest";

import { quadroDaApoinst, type ApoinstPlanejada } from "@/lib/dominio/atividades/apoinst";
import { jaOcorreu } from "@/lib/dominio/atividades/ja-ocorreu";
import { quadroDasPrevistas, type AecPrevista } from "@/lib/dominio/atividades/previstas";
import { horaNaCiaara } from "@/lib/formato/data";

const AGORA = { dia: "2027-03-10", hora: "10:30" };

describe("a atividade já ocorreu?", () => {
  it("pela data: ontem sim, amanhã não", () => {
    expect(jaOcorreu({ data: "2027-03-09", fim: null }, AGORA)).toBe(true);
    expect(jaOcorreu({ data: "2027-03-11", fim: "08:00" }, AGORA)).toBe(false);
  });
  it("no próprio dia, pelo fim do último tempo; sem horário, só no dia seguinte", () => {
    expect(jaOcorreu({ data: AGORA.dia, fim: "10:30" }, AGORA)).toBe(true);
    expect(jaOcorreu({ data: AGORA.dia, fim: "10:31" }, AGORA)).toBe(false);
    expect(jaOcorreu({ data: AGORA.dia, fim: null }, AGORA)).toBe(false);
  });
  it("a hora é a de São Paulo, com meia-noite em 00", () => {
    expect(horaNaCiaara(new Date("2027-03-10T13:05:00Z"))).toBe("10:05");
    expect(horaNaCiaara(new Date("2027-03-10T03:00:00Z"))).toBe("00:00");
  });
});

const prevista = (ta: number | null): AecPrevista => ({
  id: "p",
  codigo: "AEP-1",
  nome: "Segurança Orgânica",
  tipoValor: "Palestra",
  tipoRotulo: "Palestra",
  taPrevistos: ta,
  disciplina: null,
  obrigatoria: true,
  ordem: 0,
});
const lanc = (codigo: string, ta: number, realizado: boolean) => ({
  codigo,
  alvoId: "p",
  data: realizado ? "2027-03-01" : "2027-04-01",
  ta,
  responsavel: "Cap X",
  local: "Auditório",
  realizado,
});

describe("a palestra do currículo", () => {
  const linha = (ta: number | null, lancamentos: ReturnType<typeof lanc>[]) =>
    quadroDasPrevistas({ previstas: [prevista(ta)], lancamentos, marcacoes: [] });

  it("no DSA em data futura é planejada, com data, quem faz e onde; não conta como cumprida", () => {
    const q = linha(2, [lanc("a", 2, false)]);
    expect(q.linhas[0]).toMatchObject({
      situacao: "planejada",
      primeiraData: "2027-04-01",
      responsaveis: ["Cap X"],
      locais: ["Auditório"],
    });
    expect(q.cumpridas).toBe(0);
  });
  it("passou a data: cumprida; saiu do DSA: a cumprir", () => {
    expect(linha(2, [lanc("a", 2, true)]).linhas[0]?.situacao).toBe("cumprida");
    expect(linha(2, []).linhas[0]?.situacao).toBe("a_cumprir");
  });
  it("parte ocorreu e parte está por vir: em andamento", () => {
    const q = linha(4, [lanc("a", 2, true), lanc("b", 2, false)]);
    expect(q.linhas[0]).toMatchObject({ situacao: "em_andamento", taLancados: 4, taRealizados: 2 });
  });
  it("sem TA no currículo: planejada até a primeira ocorrer", () => {
    expect(linha(null, [lanc("a", 2, false)]).linhas[0]?.situacao).toBe("planejada");
    expect(linha(null, [lanc("a", 2, true)]).linhas[0]?.situacao).toBe("cumprida");
  });
  it("a obrigatória toda programada não é pendência; a programada pela metade continua sendo", () => {
    expect(linha(2, [lanc("a", 2, false)]).obrigatoriasPendentes).toHaveLength(0);
    expect(linha(4, [lanc("a", 2, false)]).obrigatoriasPendentes).toHaveLength(1);
  });
});

describe("a APOINST", () => {
  const apoinst: ApoinstPlanejada = {
    id: "x",
    codigo: "APO-1",
    turmaId: "t",
    turmaCodigo: "CAHO 2027",
    nome: "CAL 2027",
    disciplina: { id: "d", codigo: "I", nome: "Navegação" },
    instrutor: null,
    inicioPrevisto: "2027-03-01",
    fimPrevisto: "2027-04-30",
    taPrevistos: 4,
    ativa: true,
    eventoId: null,
  };
  const situacao = (realizados: readonly boolean[], hoje = "2027-03-10") =>
    quadroDaApoinst({
      planejadas: [apoinst],
      lancamentos: realizados.map((realizado, i) => ({
        codigo: `L${i}`,
        apoinstId: "x",
        data: realizado ? "2027-03-02" : "2027-04-02",
        ta: 2,
        local: "Niterói",
        realizado,
      })),
      marcacoes: [],
      hoje,
    }).linhas[0];

  it("toda lançada no futuro continua planejada, e diz a data e o local", () => {
    expect(situacao([false, false])).toMatchObject({
      situacao: "planejada",
      proximoLancamento: "2027-04-02",
      locais: ["Niterói"],
      primeiroLancamento: null,
    });
  });
  it("anda quando a primeira ocorre e conclui quando os TA ocorreram", () => {
    expect(situacao([true, false])?.situacao).toBe("em_andamento");
    expect(situacao([true, true])?.situacao).toBe("concluida");
  });
});
