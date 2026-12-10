/**
 * `RN-CRONOS-03` — a COMPARAÇÃO previsto × executado, por semana e por linha (spec 035, US2, FR-009).
 *
 * > *"A avaliação "correto/atenção" de uma semana de uma matéria compara o executado da própria semana contra o previsto da
 * > mesma semana (não apenas o total do curso inteiro) — a granularidade semanal da comparação é a regra, não apenas o
 * > agregado final."* — documento 04, `RN-CRONOS-03`, *Risco: Médio*
 *
 * ⚠️ **A FUNÇÃO DEVOLVE O RESULTADO POR SEMANA, e o total é derivado dele — nunca o contrário.** O caso que caracteriza a regra:
 * o total do curso fecha e duas semanas divergem em sentidos opostos — as DUAS saem em atenção.
 *
 * ⚠️ **SEMANA FUTURA NÃO É DESVIO**: o executado dela é branco, e a célula sai como «previsto/—», sem tom de atenção.
 */
import { segundaDe, type SemanaDaGrade } from "./semanas";

export type TomDaComparacao = "neutro" | "atencao" | "futuro" | "vazia";

export type CelulaComparada = {
  readonly segunda: string;
  readonly previsto: number | null;
  readonly executado: number | null;
  /** executado − previsto; `null` na futura ou quando os dois faltam. */
  readonly desvio: number | null;
  readonly tom: TomDaComparacao;
  /** «10/7» — o que a célula escreve. */
  readonly texto: string;
};

export function compararCelula(entrada: {
  readonly segunda: string;
  readonly previsto: number | null;
  readonly executado: number | null;
  /** A segunda-feira da semana de hoje. */
  readonly hojeSegunda: string | null;
}): CelulaComparada {
  const { segunda, previsto, executado } = entrada;
  const futura = entrada.hojeSegunda !== null && segunda > entrada.hojeSegunda;
  if (futura) {
    return {
      segunda,
      previsto,
      executado: null,
      desvio: null,
      tom: "futuro",
      texto: previsto === null ? "" : `${previsto}/—`,
    };
  }
  if (previsto === null && (executado === null || executado === 0)) {
    return { segunda, previsto, executado, desvio: null, tom: "vazia", texto: "" };
  }
  const p = previsto ?? 0;
  const e = executado ?? 0;
  const desvio = e - p;
  return {
    segunda,
    previsto,
    executado,
    desvio,
    tom: desvio === 0 ? "neutro" : "atencao",
    texto: `${p}/${e}`,
  };
}

export type LinhaComparada = {
  readonly chave: string;
  readonly celulas: readonly CelulaComparada[];
  readonly chPrevista: number | null;
  /** A CH executada até hoje. */
  readonly executadaAteHoje: number;
  /** prevista − executada até hoje; `null` sem prevista. */
  readonly saldo: number | null;
  /** Quantas semanas passadas estão em atenção. */
  readonly semanasEmAtencao: number;
};

export function compararLinha(entrada: {
  readonly chave: string;
  readonly semanas: readonly SemanaDaGrade[];
  readonly previsto: (segunda: string) => number | null;
  readonly executado: (segunda: string) => number | null;
  readonly chPrevista: number | null;
  readonly hoje: string;
}): LinhaComparada {
  const hojeSegunda = segundaDe(entrada.hoje);
  const celulas = entrada.semanas.map((s) =>
    compararCelula({
      segunda: s.segunda,
      previsto: entrada.previsto(s.segunda),
      executado: entrada.executado(s.segunda),
      hojeSegunda,
    }),
  );
  const executadaAteHoje = celulas.reduce(
    (soma, c) => soma + (c.tom === "futuro" ? 0 : (c.executado ?? 0)),
    0,
  );
  return {
    chave: entrada.chave,
    celulas,
    chPrevista: entrada.chPrevista,
    executadaAteHoje,
    saldo: entrada.chPrevista === null ? null : entrada.chPrevista - executadaAteHoje,
    semanasEmAtencao: celulas.filter((c) => c.tom === "atencao").length,
  };
}
