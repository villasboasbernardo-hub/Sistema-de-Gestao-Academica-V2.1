/** Spec 040 (item 1): o aviso que diz de onde são os TA fora do DSA — o texto da observação gravada, com tempos e data. */
import { describe, expect, it } from "vitest";

import { avisoForaDoDsa, somaForaDoDsa } from "@/lib/dominio/ta-fora-do-dsa";

const um = (data: string, tempos: number, observacao: string) => ({
  turmaId: "t",
  disciplinaId: "d",
  instrutorId: "i",
  data,
  tempos,
  observacao,
});

describe("avisoForaDoDsa", () => {
  it("sem nenhum, nenhum aviso", () => {
    expect(avisoForaDoDsa([])).toBeNull();
  });
  it("uma origem só: o total, o texto gravado e a data", () => {
    expect(avisoForaDoDsa([um("2026-01-12", 25, "Conteúdo Ministrado EAD")])).toBe(
      "25 TA fora do DSA: Conteúdo Ministrado EAD (12/01/2026).",
    );
  });
  it("várias origens: cada uma com os TA dela, a maior antes; a mesma origem junta as datas; o total fecha", () => {
    const l = [
      um("2026-10-30", 5, "Tempo não registrado na transição."),
      um("2026-01-19", 25, "Conteúdo Ministrado EAD"),
      um("2026-01-12", 25, "conteúdo  ministrado EAD."),
    ];
    expect(somaForaDoDsa(l)).toBe(55);
    expect(avisoForaDoDsa(l)).toBe(
      "55 TA fora do DSA: Conteúdo Ministrado EAD (50 TA, 12/01/2026, 19/01/2026); Tempo não registrado na transição (5 TA, 30/10/2026).",
    );
  });
});
