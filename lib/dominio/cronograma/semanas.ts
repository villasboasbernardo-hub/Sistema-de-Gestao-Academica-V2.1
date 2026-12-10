/**
 * As semanas da grade do cronograma e o cabeçalho de quatro linhas da planilha CRONOS (spec 035, FR-010, C-4).
 *
 * > *"Grade semanal: colunas = semanas da turma, cabeçalho em 4 linhas (MÊS; faixa seg–sex "10–14"; data da segunda; nº da
 * > semana). Semanas sem aula (TREINAMENTO CIAA, RECON, LHFC, ENCERRAMENTO E FORMATURA) como faixa rotulada, com a mesma
 * > numeração da planilha."* — pedido de Bernardo Villas Boas, 08/12/2026, item 1
 *
 * ⚠️ **A SEMANA É A ISO, pela aritmética ÚNICA de `carga-semanal.ts`** (`semanaIsoDe`, `datasDaSemanaIso`): nenhuma conta de
 * calendário nasce aqui. A planilha mostra «seg–sex» no cabeçalho; o executado soma de segunda a sábado (FR-006).
 *
 * ⚠️ **A NUMERAÇÃO PULA A SEMANA QUE NÃO CONTA** (a coluna «---» da planilha — Treinamento CIAA, Encerramento): é a numeração
 * da planilha quando há previsto importado. Sem previsto, nenhuma semana é marcada e a contagem é a corrida do DSA
 * (`semanaDoCurso`, D-COR-1) — as duas coincidem nesse caso. A diferença quando há previsto é a `PEND-035-1`.
 */
import { datasDaSemanaIso, semanaIsoDe } from "@/lib/dominio/carga-semanal";
import { etapaDaSemana, type TurmaParaEtapa } from "@/lib/dominio/dsa/etapa-presencial";
import { diaDoMes } from "@/lib/formato/data";

export const MESES = [
  "JAN",
  "FEV",
  "MAR",
  "ABR",
  "MAI",
  "JUN",
  "JUL",
  "AGO",
  "SET",
  "OUT",
  "NOV",
  "DEZ",
] as const;

export type FaseDaSemana = "presencial" | "a_distancia";

export type SemanaDaGrade = {
  /** A segunda-feira, `aaaa-mm-dd` — a chave da célula. */
  readonly segunda: string;
  readonly iso: { readonly ano: number; readonly numero: number };
  /** Segunda a sábado. */
  readonly dias: readonly string[];
  /** «MAI» — o mês da segunda-feira. */
  readonly mes: string;
  /** «10–14» — segunda a sexta. */
  readonly faixa: string;
  /** O número na numeração da grade, ou `null` na semana que não conta («---»). */
  readonly numero: number | null;
  /** O rótulo da semana especial (LHFC, RECON, TREINAMENTO CIAA, ENCERRAMENTO E FORMATURA), ou `null`. */
  readonly rotuloEspecial: string | null;
  /** Só na turma semipresencial ou EAD; `null` na presencial. */
  readonly fase: FaseDaSemana | null;
  /**
   * A semana tem carga no previsto e ficou FORA do período da turma (o período mudou no cadastro depois de o cronograma ser
   * feito — D-E15). A grade a mostra no lugar dela, marcada, em vez de esconder a carga.
   */
  readonly foraDoPeriodo?: true;
};

export type TurmaParaSemanas = TurmaParaEtapa & {
  readonly dataInicio: string | null;
  readonly dataTermino: string | null;
};

/** Uma semana especial do previsto: a segunda-feira, o rótulo e se conta na numeração. */
export type SemanaEspecial = {
  readonly segunda: string;
  readonly rotulo: string;
  readonly contaNaNumeracao: boolean;
};

const DIA_MS = 86_400_000;
/** As três partes de `AAAA-MM-DD`, como números (aritmética de calendário, não formato — o formato é de `lib/formato`). */
const partes = (d: string): [number, number, number] => {
  const [a, m, dd] = d.split("-").map(Number);
  return [a ?? 1970, m ?? 1, dd ?? 1];
};
const dia = (d: string) => {
  const [a, m, dd] = partes(d);
  return Date.UTC(a, m - 1, dd) / DIA_MS;
};
const data = (n: number) => new Date(n * DIA_MS).toISOString().slice(0, 10);
const FORMATO = /^\d{4}-\d{2}-\d{2}$/;

/** As segundas-feiras das semanas ISO que a janela toca, em ordem. Lista vazia sem período válido. */
export function segundasDaJanela(
  dataInicio: string | null,
  dataTermino: string | null,
): readonly string[] {
  if (!dataInicio || !dataTermino || !FORMATO.test(dataInicio) || !FORMATO.test(dataTermino))
    return [];
  const de = semanaIsoDe(dataInicio);
  const ate = semanaIsoDe(dataTermino);
  if (de === null || ate === null || dia(de.segunda) > dia(ate.segunda)) return [];
  const segundas: string[] = [];
  for (let s = dia(de.segunda); s <= dia(ate.segunda); s += 7) segundas.push(data(s));
  return segundas;
}

/** O cabeçalho de uma semana a partir da segunda-feira. */
export function semanaDaSegunda(
  segunda: string,
): Omit<SemanaDaGrade, "numero" | "rotuloEspecial" | "fase"> {
  const iso = semanaIsoDe(segunda);
  const dias = iso ? datasDaSemanaIso(iso.ano, iso.numero) : [];
  const sexta = dias[4] ?? segunda;
  const [ano, mes] = partes(segunda);
  return {
    segunda,
    iso: iso ? { ano: iso.ano, numero: iso.numero } : { ano, numero: 0 },
    dias,
    mes: MESES[mes - 1] ?? "",
    faixa: `${diaDoMes(segunda)}–${diaDoMes(sexta)}`,
  };
}

/**
 * As semanas da grade de uma turma: a janela dela, com a numeração (pulando a que não conta), o rótulo das semanas
 * especiais e a fase (semipresencial/EAD).
 */
export function semanasDaTurma(entrada: {
  readonly turma: TurmaParaSemanas;
  readonly especiais: readonly SemanaEspecial[];
}): readonly SemanaDaGrade[] {
  const especiais = new Map(entrada.especiais.map((e) => [e.segunda, e]));
  const ead = entrada.turma.modalidade === "ead";
  let numero = 0;
  return segundasDaJanela(entrada.turma.dataInicio, entrada.turma.dataTermino).map((segunda) => {
    const base = semanaDaSegunda(segunda);
    const especial = especiais.get(segunda);
    const conta = especial?.contaNaNumeracao ?? true;
    if (conta) numero += 1;
    let fase: FaseDaSemana | null = null;
    if (ead) fase = "a_distancia";
    else {
      const etapa = etapaDaSemana(entrada.turma, base.dias);
      if (etapa.tipo === "dentro") fase = "presencial";
      else if (etapa.tipo === "fora") fase = "a_distancia";
    }
    return {
      ...base,
      numero: conta ? numero : null,
      rotuloEspecial: especial?.rotulo ?? null,
      fase,
    };
  });
}

/**
 * As semanas da turma MAIS as semanas fora do período que têm carga no previsto (D-E15): o período é sempre o do cadastro,
 * e a carga que sobrou fora dele aparece marcada, em ordem, nunca perdida.
 */
export function comSemanasForaDoPeriodo(
  semanas: readonly SemanaDaGrade[],
  segundasComCarga: Iterable<string>,
): readonly SemanaDaGrade[] {
  const dentro = new Set(semanas.map((s) => s.segunda));
  const fora = [...new Set(segundasComCarga)].filter((s) => FORMATO.test(s) && !dentro.has(s));
  if (fora.length === 0) return semanas;
  const extras: SemanaDaGrade[] = fora.map((segunda) => ({
    ...semanaDaSegunda(segunda),
    numero: null,
    rotuloEspecial: null,
    fase: null,
    foraDoPeriodo: true,
  }));
  return [...semanas, ...extras].sort((a, b) => a.segunda.localeCompare(b.segunda));
}

/** As semanas de um ANO letivo — do menor início ao maior término das turmas do ano (Calendário PROENS, por instrutor). */
export function semanasDoAnoLetivo(
  janelas: readonly { readonly dataInicio: string | null; readonly dataTermino: string | null }[],
): readonly SemanaDaGrade[] {
  const inicios = janelas
    .map((j) => j.dataInicio)
    .filter((d): d is string => !!d && FORMATO.test(d))
    .sort();
  const terminos = janelas
    .map((j) => j.dataTermino)
    .filter((d): d is string => !!d && FORMATO.test(d))
    .sort();
  const de = inicios[0];
  const ate = terminos.at(-1);
  if (de === undefined || ate === undefined) return [];
  return segundasDaJanela(de, ate).map((segunda, i) => ({
    ...semanaDaSegunda(segunda),
    numero: i + 1,
    rotuloEspecial: null,
    fase: null,
  }));
}

/** A segunda-feira da semana ISO de uma data, ou `null`. */
export function segundaDe(data: string): string | null {
  return semanaIsoDe(data.slice(0, 10))?.segunda ?? null;
}

/** A data cai de segunda a sábado? (o domingo não tem aula — FR-006). */
export function entreSegundaESabado(data: string): boolean {
  const n = new Date(`${data.slice(0, 10)}T12:00:00Z`).getUTCDay();
  return n >= 1 && n <= 6;
}
