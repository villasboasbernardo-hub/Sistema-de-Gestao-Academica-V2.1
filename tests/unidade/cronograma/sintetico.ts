/**
 * Uma turma sintética com a geometria da aba CRONOS (spec 035): 6 semanas a partir de 10/05/2027, a semana de 31/05 como
 * «TREINAMENTO CIAA» (não conta) e a de 14/06 como «LHFC» (conta), 9 TA/dia (45 por semana), uma disciplina com dois
 * subitens, uma simples, LP, FE, TR, AD e duas de extraclasse.
 *
 * ⚠️ Nenhum nome real: os instrutores são `i1`, `i2`, `i3`. Quem ministra é a DESIGNAÇÃO da ficha (D-E11): os subitens apontam
 * `tdi-1` e `tdi-2`; METEOROLOGIA tem `i3` designado; TFM e LHFC estão «a definir».
 */
import type { CelulaDoPrevisto, LinhaDoPrevisto } from "@/lib/dominio/cronograma/tipos";
import {
  semanasDaTurma,
  type SemanaDaGrade,
  type TurmaParaSemanas,
} from "@/lib/dominio/cronograma/semanas";

export const TURMA: TurmaParaSemanas = {
  modalidade: "presencial",
  inicioEtapaPresencial: null,
  terminoEtapaPresencial: null,
  dataInicio: "2027-05-10",
  dataTermino: "2027-06-18",
};

/** As seis segundas-feiras. */
export const SEGUNDAS = [
  "2027-05-10",
  "2027-05-17",
  "2027-05-24",
  "2027-05-31",
  "2027-06-07",
  "2027-06-14",
] as const;

const linha = (
  id: string,
  tipo: LinhaDoPrevisto["tipo"],
  ordem: number,
  extra: Partial<LinhaDoPrevisto> = {},
): LinhaDoPrevisto => ({
  id,
  tipo,
  linhaMaeId: null,
  disciplinaId: null,
  rotulo: id.toUpperCase(),
  sigla: null,
  parte: null,
  designacaoId: null,
  instrutores: [],
  simultaneo: false,
  chPrevista: null,
  contaNaNumeracao: true,
  ordem,
  ...extra,
});

/** Uma designação da ficha, como a linha a mostra. */
export const designado = (
  instrutorId: string,
  tempos: number,
  designacaoId = `tdi-${instrutorId}`,
) => ({
  designacaoId,
  instrutorId,
  tempos,
});

export const LINHAS: readonly LinhaDoPrevisto[] = [
  linha("mat", "disciplina", 1, {
    sigla: "I",
    rotulo: "MAT E FÍSICA APLICADAS À HIDROGRAFIA",
    disciplinaId: "d-mat",
    instrutores: [designado("i1", 12), designado("i2", 6)],
  }),
  linha("mat-a", "subitem", 2, {
    linhaMaeId: "mat",
    rotulo: "↳ Matemática",
    designacaoId: "tdi-i1",
    instrutores: [designado("i1", 12)],
    chPrevista: 12,
    disciplinaId: "d-mat",
  }),
  linha("mat-b", "subitem", 3, {
    linhaMaeId: "mat",
    rotulo: "↳ Física",
    designacaoId: "tdi-i2",
    instrutores: [designado("i2", 6)],
    chPrevista: 6,
    disciplinaId: "d-mat",
  }),
  linha("met", "disciplina", 4, {
    sigla: "IV",
    rotulo: "METEOROLOGIA",
    disciplinaId: "d-met",
    instrutores: [designado("i3", 20)],
    chPrevista: 20,
  }),
  linha("tfm", "disciplina", 5, {
    sigla: "XVII",
    rotulo: "TFM",
    disciplinaId: "d-tfm",
    chPrevista: 8,
  }),
  linha("lhfc", "disciplina", 6, {
    sigla: "XVIII",
    rotulo: "LEVAN. HIDROG. FIM DE CURSO",
    disciplinaId: "d-lhfc",
    chPrevista: 45,
  }),
  linha("lp", "lp", 7, { sigla: "LP", rotulo: "LICENÇA DE PAGAMENTO", chPrevista: 9 }),
  linha("fe", "feriados", 8, { sigla: "FE", rotulo: "FERIADOS", chPrevista: 9 }),
  linha("tr", "tr", 9, { sigla: "TR", rotulo: "TEMPO RESERVA", chPrevista: 4 }),
  linha("ad", "administracao", 10, {
    sigla: "AD",
    rotulo: "TEMPO PARA ADMINISTRAÇÃO",
    chPrevista: 5,
  }),
  linha("so", "extraclasse", 11, { sigla: "SO", rotulo: "SEGORG", chPrevista: 8 }),
  linha("ex", "extraclasse", 12, { sigla: "EX", rotulo: "EXTRA-CLASSE", chPrevista: 9 }),
  linha("esp-ciaa", "semana_especial", 13, { rotulo: "TREINAMENTO CIAA", contaNaNumeracao: false }),
  linha("esp-lhfc", "semana_especial", 14, { rotulo: "LHFC", contaNaNumeracao: true }),
];

/** Semana 1: 45; 2: 45; 3: 44 (não fecha); 4: sem aula (0); 5: 45; 6: LHFC 45. */
export const CELULAS: readonly CelulaDoPrevisto[] = [
  { linhaId: "mat-a", semana: "2027-05-10", ta: 6 },
  { linhaId: "mat-a", semana: "2027-05-17", ta: 6 },
  { linhaId: "mat-b", semana: "2027-05-10", ta: 3 },
  { linhaId: "mat-b", semana: "2027-05-17", ta: 3 },
  { linhaId: "met", semana: "2027-05-10", ta: 10 },
  { linhaId: "met", semana: "2027-05-17", ta: 10 },
  { linhaId: "tfm", semana: "2027-05-10", ta: 2 },
  { linhaId: "tfm", semana: "2027-05-17", ta: 2 },
  { linhaId: "tfm", semana: "2027-05-24", ta: 2 },
  { linhaId: "tfm", semana: "2027-06-07", ta: 2 },
  { linhaId: "lhfc", semana: "2027-06-14", ta: 45 },
  { linhaId: "lp", semana: "2027-05-24", ta: 9 },
  { linhaId: "fe", semana: "2027-06-07", ta: 9 },
  { linhaId: "tr", semana: "2027-05-24", ta: 4 },
  { linhaId: "ad", semana: "2027-06-07", ta: 5 },
  { linhaId: "so", semana: "2027-05-10", ta: 8 },
  { linhaId: "ex", semana: "2027-05-10", ta: 9 },
  // A semana 2 fecha com mais extraclasse e administração? Não: 45 = 6+3+10+2 = 21 … completamos:
  { linhaId: "ex", semana: "2027-05-17", ta: 24 },
  // Semana 3: 2 (tfm) + 9 (lp) + 4 (tr) = 15; fica em 44 com 29 de meteorologia — de propósito NÃO fecha com 45.
  { linhaId: "met", semana: "2027-05-24", ta: 29 },
  // Semana 5: 2 + 9 + 5 = 16; mais 29 de meteorologia = 45.
  { linhaId: "met", semana: "2027-06-07", ta: 29 },
];

export const META_POR_SEMANA: ReadonlyMap<string, number> = new Map([
  ["2027-05-10", 45],
  ["2027-05-17", 45],
  ["2027-05-24", 45],
  ["2027-05-31", 0],
  ["2027-06-07", 45],
  ["2027-06-14", 45],
]);

export function semanasSinteticas(): readonly SemanaDaGrade[] {
  return semanasDaTurma({
    turma: TURMA,
    especiais: [
      { segunda: "2027-05-31", rotulo: "TREINAMENTO CIAA", contaNaNumeracao: false },
      { segunda: "2027-06-14", rotulo: "LHFC", contaNaNumeracao: true },
    ],
  });
}
