import { describe, expect, it } from "vitest";

import { aplicarEdicao, interpretarTa } from "@/lib/dominio/cronograma/edicao";
import { montarGrade, valorDasCelulas, type LinhaDaGrade } from "@/lib/dominio/cronograma/grade";

import { CELULAS, LINHAS, META_POR_SEMANA, SEGUNDAS, semanasSinteticas } from "./sintetico";

const semanas = semanasSinteticas();
const grade = montarGrade({
  semanas,
  linhas: LINHAS,
  valor: valorDasCelulas(CELULAS),
  meta: (s) => META_POR_SEMANA.get(s) ?? null,
  editavel: true,
});
const linha = (chave: string): LinhaDaGrade => {
  const l = grade.linhas.find((x) => x.chave === chave);
  if (!l) throw new Error(`sem a linha ${chave}`);
  return l;
};
const tas = (l: LinhaDaGrade) => l.celulas.map((c) => c.ta);

describe("spec 035 · a grade por turma (US1, FR-010, C-14)", () => {
  it("as linhas na ordem da planilha, com os totais calculados nos lugares da aba CRONOS", () => {
    expect(grade.linhas.map((l) => l.chave)).toEqual([
      "mat",
      "mat-a",
      "mat-b",
      "met",
      "tfm",
      "lhfc",
      "total:disciplinas",
      "lp",
      "fe",
      "tr",
      "total:reserva",
      "ad",
      "total:administracao",
      "so",
      "ex",
      "total:extraclasse",
      "total:geral",
      "meta",
    ]);
    expect(grade.linhas.filter((l) => l.tipo === "semana_especial")).toEqual([]);
  });

  it("a linha-mãe soma os subitens (e a CH prevista deles), não é editável e tem o papel de linha-mãe", () => {
    const mae = linha("mat");
    expect(tas(mae)).toEqual([9, 9, null, null, null, null]);
    expect(mae.chPrevista).toBe(18);
    expect(mae.distribuida).toBe(18);
    expect(mae.situacao).toBe("CORRETO");
    expect(mae.editavel).toBe(false);
    expect(mae.temSubitens).toBe(true);
    expect(mae.celulas[0]?.papel).toBe("linha_mae");
    expect(linha("mat-a").nivel).toBe(1);
    expect(linha("mat-a").editavel).toBe(true);
  });

  it("SITUAÇÃO e restante da linha: CORRETO quando distribuída = prevista; ATENÇÃO quando não (a planilha)", () => {
    const met = linha("met");
    expect(met.distribuida).toBe(78);
    expect(met.chPrevista).toBe(20);
    expect(met.situacao).toBe("ATENÇÃO");
    expect(met.restante).toBe(-58);
    expect(linha("tr").situacao).toBe("CORRETO");
    expect(linha("tr").restante).toBe(0);
  });

  it("«a definir» é a disciplina sem designado na ficha (D-E11); coletivo não existe mais (D-E14)", () => {
    expect(linha("tfm").aDefinir).toBe(true);
    expect(linha("lhfc").aDefinir).toBe(true);
    expect(linha("met").aDefinir).toBe(false);
    expect(linha("met").instrutores.map((i) => i.instrutorId)).toEqual(["i3"]);
    expect(linha("lp").aDefinir).toBe(false);
  });

  it("os totais dos blocos e o TOTAL GERAL, semana a semana", () => {
    expect(tas(linha("total:disciplinas"))).toEqual([21, 21, 31, null, 31, 45]);
    expect(tas(linha("total:reserva"))).toEqual([null, null, 13, null, 9, null]);
    expect(tas(linha("total:administracao"))).toEqual([null, null, null, null, 5, null]);
    expect(tas(linha("total:extraclasse"))).toEqual([17, 24, null, null, null, null]);
    expect(tas(linha("total:geral"))).toEqual([38, 45, 44, null, 45, 45]);
    expect(linha("total:geral").chPrevista).toBe(18 + 20 + 8 + 45 + 9 + 9 + 4 + 5 + 8 + 9);
  });

  it("TOTAL GERAL ≠ META destaca a semana; a semana sem aula (META 0 e vazio) fecha", () => {
    const geral = linha("total:geral");
    expect(geral.celulas.map((c) => c.papel)).toEqual([
      "total_nao_fecha",
      "total_fecha",
      "total_nao_fecha",
      "total_fecha",
      "total_fecha",
      "total_fecha",
    ]);
    expect(grade.semanasForaDaMeta).toEqual(["2027-05-10", "2027-05-24"]);
    expect(tas(linha("meta"))).toEqual([45, 45, 45, 0, 45, 45]);
  });

  it("a semana especial pinta as células: sem aula (não conta) e especial/LHFC (conta); o texto vai na célula", () => {
    const met = linha("met");
    expect(met.celulas[3]).toMatchObject({
      segunda: SEGUNDAS[3],
      papel: "sem_aula",
      texto: "TREINAMENTO CIAA",
    });
    expect(met.celulas[5]).toMatchObject({ papel: "semana_especial", texto: "LHFC" });
    expect(linha("lp").celulas[2]?.papel).toBe("reserva");
    expect(linha("ad").celulas[4]?.papel).toBe("administracao");
    expect(linha("so").celulas[0]?.papel).toBe("extraclasse");
    expect(linha("met").celulas[1]?.papel).toBe("disciplina");
    expect(linha("met").celulas[0]?.papel).toBe("disciplina");
  });

  it("encerramento e formatura é o terceiro papel de semana especial", () => {
    const g = montarGrade({
      semanas: semanasSinteticas().map((s, i) =>
        i === 5 ? { ...s, numero: null, rotuloEspecial: "ENCERRAMENTO E FORMATURA" } : s,
      ),
      linhas: LINHAS,
      valor: valorDasCelulas([]),
      meta: () => null,
      editavel: false,
    });
    expect(g.linhas[0]?.celulas[5]?.papel).toBe("encerramento");
    expect(
      g.linhas.find((l) => l.chave === "total:geral")?.celulas.every((c) => c.papel === "vazia"),
    ).toBe(true);
    expect(g.semanasForaDaMeta).toEqual([]);
    expect(g.linhas.every((l) => !l.editavel)).toBe(true);
  });

  it("sem META (sem regime) nenhuma semana é marcada e a linha META sai vazia", () => {
    const g = montarGrade({
      semanas,
      linhas: LINHAS,
      valor: valorDasCelulas(CELULAS),
      meta: () => null,
      editavel: true,
    });
    expect(g.semanasForaDaMeta).toEqual([]);
    expect(g.linhas.find((l) => l.chave === "meta")?.celulas.every((c) => c.ta === null)).toBe(
      true,
    );
  });
});

describe("spec 035 · a edição da célula (FR-004) recalcula pela mesma `montarGrade`", () => {
  it("interpreta o digitado: inteiro, vazio ou recusa com frase", () => {
    expect(interpretarTa(" 12 ")).toEqual({ ta: 12 });
    expect(interpretarTa("")).toEqual({ ta: null });
    expect(interpretarTa("-1")).toHaveProperty("erro");
    expect(interpretarTa("1,5")).toHaveProperty("erro");
    expect(interpretarTa("q")).toHaveProperty("erro");
  });

  it("trocar a célula de Meteorologia na semana 3 de 29 para 30 fecha o TOTAL GERAL em 45 e muda a SITUAÇÃO da linha", () => {
    const editadas = aplicarEdicao(CELULAS, { linhaId: "met", semana: "2027-05-24", ta: 30 });
    const g = montarGrade({
      semanas,
      linhas: LINHAS,
      valor: valorDasCelulas(editadas),
      meta: (s) => META_POR_SEMANA.get(s) ?? null,
      editavel: true,
    });
    expect(g.linhas.find((l) => l.chave === "total:geral")?.celulas[2]?.papel).toBe("total_fecha");
    expect(g.semanasForaDaMeta).toEqual(["2027-05-10"]);
    const met = g.linhas.find((l) => l.chave === "met")!;
    expect(met.distribuida).toBe(79);
    expect(met.situacao).toBe("ATENÇÃO");
    const semCelula = aplicarEdicao(CELULAS, { linhaId: "met", semana: "2027-05-24", ta: null });
    expect(semCelula.some((c) => c.linhaId === "met" && c.semana === "2027-05-24")).toBe(false);
  });
});
