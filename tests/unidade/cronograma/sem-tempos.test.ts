/** Spec 039 §2.1 (reteste de 15/12/2026, TC-021 e TC-024): a tela vazia diz a verdade de cada modo. */
import { describe, expect, it } from "vitest";

import {
  lancadoAteAgora,
  textoDoAnoVazio,
  textoSemTempos,
} from "@/lib/dominio/cronograma/sem-tempos";

const fato = (data: string, tempos: number, categoria = "CHD") => ({ data, tempos, categoria });

describe("TC-021 · o instrutor escolhido sem tempos no modo", () => {
  it("no Previsto, com aula lançada: não nega as turmas e aponta o Executado", () => {
    const t = textoSemTempos({ modo: "previsto", nome: "FULANO", lancado: 205 });
    expect(t.titulo).toBe("FULANO: nenhum tempo previsto neste ano");
    expect(t.detalhe).toContain("205 TA lançados neste ano, no DSA ou fora dele");
    expect(t.detalhe).toContain("Executado");
    expect(t.detalhe).not.toMatch(/nenhuma turma/);
  });
  it("no Previsto, sem aula lançada: diz que também não há lançamento", () => {
    const t = textoSemTempos({ modo: "previsto", nome: "FULANO", lancado: 0 });
    expect(t.detalhe).toContain("também não há tempo lançado");
  });
  it("no Previsto, com a leitura dos lançamentos falha: não afirma nem um nem outro", () => {
    const t = textoSemTempos({ modo: "previsto", nome: "FULANO", lancado: null });
    expect(t.detalhe).toContain("Não foi possível conferir");
    expect(t.detalhe).not.toContain("também não há");
  });
  it("no Executado e na Comparação, cada um fala do que olhou", () => {
    expect(textoSemTempos({ modo: "executado", nome: "X", lancado: null }).titulo).toBe(
      "X: nenhum tempo lançado no DSA neste ano",
    );
    expect(textoSemTempos({ modo: "comparacao", nome: "X", lancado: null }).titulo).toBe(
      "X: nenhum tempo previsto nem lançado neste ano",
    );
  });
  it("um TA só, no singular", () => {
    expect(textoSemTempos({ modo: "previsto", nome: "X", lancado: 1 }).detalhe).toContain(
      "1 TA lançado neste ano",
    );
  });
});

describe("o que conta como lançado é o que o Executado mostra", () => {
  it("só CHD, até a semana corrente", () => {
    expect(
      lancadoAteAgora(
        [
          fato("2026-12-07", 4),
          fato("2026-12-17", 2), // quinta da semana corrente
          fato("2026-12-21", 8), // semana que ainda não chegou
          fato("2026-12-08", 3, "AEC"),
        ],
        "2026-12-15",
      ),
    ).toBe(6);
  });
});

describe("TC-024 · o ano vazio acompanha o modo", () => {
  it("no Previsto fala do previsto; no Executado e na Comparação cita o DSA", () => {
    expect(textoDoAnoVazio("previsto").titulo).toBe("Nenhum cronograma previsto neste ano");
    for (const modo of ["executado", "comparacao"] as const) {
      expect(textoDoAnoVazio(modo).titulo).not.toBe("Nenhum cronograma previsto neste ano");
      expect(textoDoAnoVazio(modo).detalhe).toContain("DSA");
    }
  });
});
