/**
 * Bloco 22 (spec 038, achado TC-031; decisão de Bernardo Villas Boas de 13/12/2026: «o Operador pode registrar APOINST
 * realizada pelo DSA; o catálogo continua Admin/Encarregado»). O evento do catálogo das APOINST no «Cumpre» do DSA.
 */
import { describe, expect, it } from "vitest";

import {
  eventoDaOpcao,
  opcaoDoEvento,
  opcoesDeVinculo,
  vinculoDaOpcao,
} from "@/lib/dominio/atividades/lancamento-de-atividade";

const EVENTO = "11111111-1111-4111-8111-111111111111";

describe("o evento do catálogo no «Cumpre»", () => {
  it("entra na lista depois das AEC previstas e das APOINST planejadas, com a época", () => {
    const opcoes = opcoesDeVinculo(
      [],
      [],
      [
        {
          id: EVENTO,
          nome: "Levantamento na Baía",
          epoca: "03/05/2026 a 28/05/2026",
          realizado: false,
        },
      ],
    );
    expect(opcoes).toEqual([
      {
        valor: `evento:${EVENTO}`,
        rotulo: "APOINST do PROENS: Levantamento na Baía (03/05/2026 a 28/05/2026)",
      },
    ]);
  });

  it("o já realizado continua na lista, marcado", () => {
    const [o] = opcoesDeVinculo([], [], [{ id: EVENTO, nome: "X", epoca: null, realizado: true }]);
    expect(o?.rotulo).toBe("APOINST do PROENS: X (já realizada)");
  });

  it("a opção do evento é só do evento: nem AEC prevista nem APOINST planejada", () => {
    expect(eventoDaOpcao(`evento:${EVENTO}`)).toBe(EVENTO);
    expect(vinculoDaOpcao(`evento:${EVENTO}`)).toEqual({
      atividadePrevistaId: null,
      apoinstId: null,
    });
    expect(eventoDaOpcao(`apoinst:${EVENTO}`)).toBeNull();
    expect(eventoDaOpcao("")).toBeNull();
    expect(opcaoDoEvento(EVENTO)).toBe(`evento:${EVENTO}`);
  });
});
