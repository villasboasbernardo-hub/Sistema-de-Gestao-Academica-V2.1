/**
 * Spec 042 — o que a ação do período aceita: limpar as duas datas é válido (TC-007), e a recusa diz o que corrigir (TC-009).
 */
import { describe, expect, it } from "vitest";

import { esquemaDePeriodoDaTurma } from "@/lib/validacao/disciplina";

const turmaDisciplinaId = "3f0c2d52-6a5e-4a3b-9c1d-2b7f0e8a4c11";
const conferir = (previsaoInicio: string, previsaoTermino: string) =>
  esquemaDePeriodoDaTurma.safeParse({ turmaDisciplinaId, previsaoInicio, previsaoTermino });

describe("o período da disciplina na turma", () => {
  it("as duas datas em branco viram nulo, e só o início também vale", () => {
    expect(conferir("", "").data).toMatchObject({ previsaoInicio: null, previsaoTermino: null });
    expect(conferir("2027-05-10", "").data).toMatchObject({
      previsaoInicio: "2027-05-10",
      previsaoTermino: null,
    });
  });
  it("só o término, datas invertidas e formato errado são recusados com a frase certa", () => {
    const frase = (i: string, t: string) => conferir(i, t).error?.issues[0]?.message;
    expect(frase("", "2027-05-10")).toContain("Informe o início");
    expect(frase("2027-05-11", "2027-05-10")).toContain("não pode ser antes");
    expect(frase("10/05/2027", "")).toContain("AAAA-MM-DD");
    expect(conferir("2027-05-10", "2027-05-10").success).toBe(true);
  });
  it("sem dizer nada, as semanas com tempos não saem", () => {
    expect(conferir("2027-05-10", "").data?.retirarSemanasComTempos).toBe(false);
  });
});
