/**
 * Bloco 30 (spec 046, item 10) — os avisos do instrutor sobre o que vem PELA FRENTE: muitas disciplinas, disciplina atrasada
 * e a carga semanal acima da faixa, num aviso só por instrutor.
 *
 * ⚠️ **A FAIXA É A DO REGIME, POR ANO** (`RN-2027-06`): cada semana se compara com a faixa do ano dela.
 * ⚠️ **SINALIZA, NUNCA BLOQUEIA** (`RN-DEG-02`).
 *
 * Função pura: nada de `supabase`, `next` nem `react` (imposto por ESLint).
 */
import { situarNaFaixa, type FaixaDoRegime } from "@/lib/dominio/carga-horaria";
import type { CargaDaSemana } from "@/lib/dominio/carga-semanal";
import type { AlertaDoInstrutor } from "@/lib/dominio/alertas-instrutor";
import { dataParaLeitura, intervaloDeDatas } from "@/lib/formato/data";

export type DisciplinaDoInstrutor = {
  readonly turmaCodigo: string;
  readonly codigo: string;
  /** O fim previsto; sem ele, o término da turma. */
  readonly termino: string | null;
  readonly prevista: number;
  /** `null` = a execução não foi lida. */
  readonly executada: number | null;
};

const horas = (n: number) => `${n.toLocaleString("pt-BR", { maximumFractionDigits: 2 })} h`;

/** A carga acima da faixa, da semana de hoje em diante: quantas semanas, o período e o pico — e não uma linha por semana. */
export function resumoAcimaDaFaixa(
  cargas: readonly CargaDaSemana[],
  faixaDoAno: ReadonlyMap<number, FaixaDoRegime>,
  hoje: string,
): AlertaDoInstrutor | null {
  const acima = cargas.flatMap((c) => {
    const faixa = faixaDoAno.get(c.semana.ano);
    return c.semana.domingo >= hoje && faixa && situarNaFaixa(c.carga, faixa) === "acima"
      ? [{ ...c, maximo: faixa.maximo }]
      : [];
  });
  const primeira = acima[0];
  const ultima = acima.at(-1);
  if (primeira === undefined || ultima === undefined) return null;
  const pico = acima.reduce((a, b) => (b.carga > a.carga ? b : a));
  const n = acima.length;
  return {
    chave: "acima-da-faixa",
    titulo: "Carga semanal prevista acima da faixa do regime",
    detalhes: [
      `${n} ${n === 1 ? "semana" : "semanas"}, de ${intervaloDeDatas(primeira.semana.segunda, ultima.semana.domingo)}.`,
      `Pico de ${horas(pico.carga)} na semana de ${dataParaLeitura(pico.semana.segunda)}, para o máximo de ${horas(pico.maximo)}.`,
    ],
  };
}

/** As disciplinas que ainda não acabaram, quando passam do limite (`instrutores.aviso_disciplinas_a_frente`). */
export function alertaDeDisciplinasAFrente(
  disciplinas: readonly DisciplinaDoInstrutor[],
  limite: number,
  hoje: string,
): AlertaDoInstrutor | null {
  const aFrente = disciplinas.filter((d) => d.termino === null || d.termino >= hoje);
  if (aFrente.length <= limite) return null;
  const turmas = new Set(aFrente.map((d) => d.turmaCodigo)).size;
  return {
    chave: "disciplinas-a-frente",
    titulo: `${aFrente.length} disciplinas pela frente`,
    detalhes: [
      `Em ${turmas} ${turmas === 1 ? "turma" : "turmas"}; o aviso sai acima de ${limite}.`,
    ],
  };
}

/** A disciplina cujo fim previsto passou sem cumprir a carga. Sem a execução lida, não se acusa atraso. */
export function alertaDeDisciplinasAtrasadas(
  disciplinas: readonly DisciplinaDoInstrutor[],
  hoje: string,
): AlertaDoInstrutor | null {
  const atrasadas = disciplinas.filter(
    (d) =>
      d.termino !== null && d.termino < hoje && d.executada !== null && d.executada < d.prevista,
  );
  if (atrasadas.length === 0) return null;
  return {
    chave: "disciplinas-atrasadas",
    titulo:
      atrasadas.length === 1 ? "Disciplina atrasada" : `${atrasadas.length} disciplinas atrasadas`,
    detalhes: atrasadas.map(
      (d) =>
        `${d.turmaCodigo} ${d.codigo}: ${d.executada} de ${d.prevista} TA, fim previsto em ${dataParaLeitura(d.termino)}.`,
    ),
  };
}
