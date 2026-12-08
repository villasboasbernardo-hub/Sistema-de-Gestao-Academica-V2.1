/**
 * Emenda de 08/12/2026 à spec 035 (US9): criar o cronograma do currículo e copiar de outra turma pela posição da semana.
 * Nomes e códigos sintéticos.
 */
import { describe, expect, it } from "vitest";

import {
  copiarDeOutraTurma,
  disciplinaCorrespondente,
  loteDaRpc,
  previstoDoCurriculo,
  somaDosSubitens,
  type DisciplinaDoCurriculo,
} from "@/lib/dominio/cronograma/criacao";
import type { CelulaDoPrevisto, LinhaDoPrevisto } from "@/lib/dominio/cronograma/tipos";

const disc = (
  id: string,
  codigo: string,
  nome: string,
  ch: number,
  linhagem: string | null,
): DisciplinaDoCurriculo => ({
  id,
  codigo,
  nome,
  chPrevista: ch,
  linhagemId: linhagem,
});

const linha = (p: Partial<LinhaDoPrevisto> & { id: string; ordem: number }): LinhaDoPrevisto => ({
  tipo: "disciplina",
  linhaMaeId: null,
  disciplinaId: null,
  rotulo: p.id.toUpperCase(),
  sigla: null,
  parte: null,
  designacaoId: null,
  instrutores: [],
  simultaneo: false,
  chPrevista: null,
  contaNaNumeracao: true,
  ...p,
});

describe("US9 (a) · a partir do currículo", () => {
  it("uma linha por disciplina na ordem natural do código, com a CH do currículo, e as cinco não letivas — sem célula", () => {
    const linhas = previstoDoCurriculo([
      disc("d10", "X", "Topografia", 40, null),
      disc("d2", "II", "Navegação", 60, null),
      disc("d1", "I", "Matemática", 30, null),
    ]);
    expect(linhas.map((l) => l.sigla)).toEqual(["I", "II", "X", "LP", "FE", "TR", "AD", "EX"]);
    expect(linhas.slice(0, 3).map((l) => l.chPrevista)).toEqual([30, 60, 40]);
    expect(linhas.every((l) => Object.keys(l.celulas).length === 0)).toBe(true);
    expect(new Set(linhas.map((l) => l.ordem)).size).toBe(linhas.length);
    // RN-DIST-01: nada é distribuído — a carga fica por conta do Admin.
    expect(
      linhas.reduce((s, l) => s + Object.values(l.celulas).reduce((a, b) => a + b, 0), 0),
    ).toBe(0);
  });
});

describe("US9 (b) · copiar de outra turma do mesmo curso", () => {
  const origemDisc = [
    disc("o1", "I", "Matemática", 12, "L1"),
    disc("o2", "II", "Navegação", 10, "L2"),
    disc("o3", "III", "Disciplina extinta", 4, "L3"),
  ];
  const destinoDisc = [
    disc("n1", "I", "Matemática", 14, "L1"),
    disc("n2", "2", "Navegação", 10, "L2"),
  ];
  const linhas: LinhaDoPrevisto[] = [
    linha({ id: "a", ordem: 1, disciplinaId: "o1", chPrevista: 12, rotulo: "MATEMÁTICA" }),
    linha({
      id: "a1",
      ordem: 9,
      tipo: "subitem",
      linhaMaeId: "a",
      disciplinaId: "o1",
      rotulo: "↳ Álgebra",
      designacaoId: "tdi-origem-i1",
      instrutores: [{ designacaoId: "tdi-origem-i1", instrutorId: "i1", tempos: 12 }],
    }),
    linha({
      id: "a2",
      ordem: 10,
      tipo: "subitem",
      linhaMaeId: "a",
      disciplinaId: "o1",
      rotulo: "↳ Geometria",
      designacaoId: "tdi-origem-i2",
      instrutores: [{ designacaoId: "tdi-origem-i2", instrutorId: "i2", tempos: 0 }],
    }),
    linha({ id: "b", ordem: 2, disciplinaId: "o2", chPrevista: 10 }),
    linha({ id: "c", ordem: 3, disciplinaId: "o3", chPrevista: 4, rotulo: "EXTINTA" }),
    linha({ id: "c1", ordem: 4, tipo: "subitem", linhaMaeId: "c", disciplinaId: "o3" }),
    linha({ id: "tr", ordem: 5, tipo: "tr", rotulo: "TEMPO RESERVA" }),
    linha({ id: "lhfc", ordem: 6, tipo: "semana_especial", rotulo: "LHFC" }),
  ];
  const celulas: CelulaDoPrevisto[] = [
    { linhaId: "a1", semana: "2027-03-01", ta: 6 },
    { linhaId: "a1", semana: "2027-03-08", ta: 6 },
    { linhaId: "b", semana: "2027-03-15", ta: 10 },
    { linhaId: "c", semana: "2027-03-01", ta: 4 },
    { linhaId: "tr", semana: "2027-03-08", ta: 2 },
    { linhaId: "lhfc", semana: "2027-03-15", ta: 0 },
  ];
  const copia = copiarDeOutraTurma({
    origem: {
      codigo: "CUR-X 2027",
      linhas,
      celulas,
      segundas: ["2027-03-01", "2027-03-08", "2027-03-15"],
      disciplinas: origemDisc,
    },
    destino: {
      segundas: ["2028-03-06", "2028-03-13"],
      disciplinas: destinoDisc,
      diasBloqueados: [{ data: "2028-03-15", descricao: "FERIADO SINTÉTICO" }],
      designacoes: [{ id: "tdi-nova-i1", disciplinaId: "n1", instrutorId: "i1" }],
    },
  });

  it("semana k → semana k; o que passa da última semana não vem", () => {
    const a1 = copia.linhas.find((l) => l.chave === "a1");
    expect(a1?.celulas).toEqual({ "2028-03-06": 6, "2028-03-13": 6 });
    const b = copia.linhas.find((l) => l.chave === "b");
    expect(b?.celulas).toEqual({}); // a 3ª semana não existe na turma nova
    expect(copia.avisos.some((a) => a.includes("10 TA caíam depois da última semana"))).toBe(true);
  });

  it("a disciplina pela LINHAGEM, mesmo com outro código", () => {
    expect(copia.linhas.find((l) => l.chave === "b")?.disciplinaId).toBe("n2");
  });

  it("D-E11: o subitem por instrutor liga à designação da FICHA DA TURMA NOVA; sem ela, «a definir» com aviso", () => {
    expect(copia.linhas.find((l) => l.chave === "a1")?.designacaoId).toBe("tdi-nova-i1");
    expect(copia.linhas.find((l) => l.chave === "a2")?.designacaoId).toBeNull();
    expect(
      copia.avisos.some((a) =>
        a.includes("«↳ Geometria»: o instrutor do subitem não está designado"),
      ),
    ).toBe(true);
    const lote = loteDaRpc(copia.linhas) as {
      chave: string;
      turma_disciplina_instrutor_id: string | null;
    }[];
    expect(lote.find((l) => l.chave === "a1")?.turma_disciplina_instrutor_id).toBe("tdi-nova-i1");
    expect(Object.keys(lote[0] as object)).not.toContain("instrutor_id");
  });

  it("a disciplina que não existe no currículo novo NÃO vem (nem os subitens) e vira aviso", () => {
    expect(copia.linhas.some((l) => l.chave === "c" || l.chave === "c1")).toBe(false);
    expect(copia.avisos.some((a) => a.includes("«EXTINTA» não existe no currículo"))).toBe(true);
  });

  it("a CH prevista é a do currículo novo, com aviso quando difere", () => {
    expect(copia.linhas.find((l) => l.chave === "a")?.chPrevista).toBe(14);
    expect(copia.avisos.some((a) => a.includes("CH do currículo da turma nova 14"))).toBe(true);
  });

  it("carga em semana com feriado vem, com aviso; a mãe vem antes do subitem no lote", () => {
    expect(copia.avisos.some((a) => a.includes("FERIADO SINTÉTICO"))).toBe(true);
    const chaves = copia.linhas.map((l) => l.chave);
    expect(chaves.indexOf("a")).toBeLessThan(chaves.indexOf("a1"));
    const lote = loteDaRpc(copia.linhas) as { chave: string; chave_da_mae: string | null }[];
    expect(lote.find((l) => l.chave === "a1")?.chave_da_mae).toBe("a");
  });
});

describe("US10 · juntar e a correspondência de disciplina", () => {
  it("juntar soma por semana", () => {
    expect(
      somaDosSubitens([
        { linhaId: "s1", semana: "2027-03-01", ta: 4 },
        { linhaId: "s2", semana: "2027-03-01", ta: 2 },
        { linhaId: "s2", semana: "2027-03-08", ta: 3 },
      ]),
    ).toEqual({ "2027-03-01": 6, "2027-03-08": 3 });
  });

  it("linhagem → código → nome; ambíguo não casa", () => {
    const destino = [
      disc("x", "IV", "Meteorologia", 30, null),
      disc("y", "V", "Meteorologia", 20, null),
    ];
    expect(disciplinaCorrespondente(disc("o", "IV", "Outra", 1, null), destino)?.id).toBe("x");
    expect(disciplinaCorrespondente(disc("o", "IX", "Meteorologia", 1, null), destino)).toBeNull();
  });
});
