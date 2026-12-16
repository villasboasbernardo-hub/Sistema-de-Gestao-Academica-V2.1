/**
 * A carga do instrutor POR DISCIPLINA, na ficha dele: o previsto da atribuição ao lado do que ele ministrou (spec 039,
 * FR-010; TC-010).
 *
 * `RN-INST-04`: *"A carga horária de um instrutor é sempre calculada, nunca digitada. […] duas grandezas calculadas
 * distintas: a carga horária ministrada no ano […] e a carga horária prevista"*.
 *
 * ⚠️ **A SOMA DO MINISTRADO É A DE `vw_instrutor_carga_anual` MAIS O TA FORA DO DSA** (spec 040, item 1; Bernardo Villas
 *    Boas, 15/12/2026): aula, atividade que conta como CHD, aplicação, sessão, vista e fora do DSA, sem corte de data. A
 *    parte de fora sai separada em `foraDoDsa`, porque quem a mostra tem de dizer de onde é.
 *
 * Módulo puro.
 */
import { diaMes } from "@/lib/formato/data";

import type { FatoDoInstrutor } from "./fatos-de-avaliacao";
import { segundaDe, semanaDaSegunda } from "./semanas";

export type LinhaDaCarga<A> = {
  readonly turmaId: string;
  readonly disciplinaId: string | null;
  /** `null` = disciplina ministrada sem designação na ficha da turma. */
  readonly atribuicao: A | null;
  readonly ministrado: number;
  /** Quanto do ministrado é de fora do DSA. */
  readonly foraDoDsa: number;
  /** As segundas-feiras das semanas em que ele deu aula, prova ou vista, em ordem. */
  readonly semanas: readonly string[];
};

export function cargaPorDisciplina<
  A extends { readonly turmaId: string; readonly disciplinaId: string; readonly tempos: number },
>(
  atribuicoes: readonly A[],
  fatos: readonly FatoDoInstrutor[],
): {
  readonly linhas: readonly LinhaDaCarga<A>[];
  readonly totalPrevisto: number;
  readonly totalMinistrado: number;
} {
  const dado = new Map<
    string,
    { turmaId: string; disciplinaId: string | null; ta: number; fora: number; semanas: Set<string> }
  >();
  for (const f of fatos) {
    if (f.categoria !== "CHD" || f.tempos <= 0) continue;
    const chave = `${f.turmaId}|${f.disciplinaId ?? ""}`;
    const atual = dado.get(chave) ?? {
      turmaId: f.turmaId,
      disciplinaId: f.disciplinaId,
      ta: 0,
      fora: 0,
      semanas: new Set<string>(),
    };
    atual.ta += f.tempos;
    if (f.origem === "fora_do_dsa") atual.fora += f.tempos;
    const segunda = segundaDe(f.data);
    if (segunda !== null) atual.semanas.add(segunda);
    dado.set(chave, atual);
  }
  const linhas: LinhaDaCarga<A>[] = atribuicoes.map((a) => {
    const chave = `${a.turmaId}|${a.disciplinaId}`;
    const d = dado.get(chave);
    dado.delete(chave); // uma vez só, mesmo com duas atribuições da mesma disciplina
    return {
      turmaId: a.turmaId,
      disciplinaId: a.disciplinaId,
      atribuicao: a,
      ministrado: d?.ta ?? 0,
      foraDoDsa: d?.fora ?? 0,
      semanas: d ? [...d.semanas].sort() : [],
    };
  });
  for (const d of dado.values())
    linhas.push({
      turmaId: d.turmaId,
      disciplinaId: d.disciplinaId,
      atribuicao: null,
      ministrado: d.ta,
      foraDoDsa: d.fora,
      semanas: [...d.semanas].sort(),
    });
  return {
    linhas,
    totalPrevisto: atribuicoes.reduce((s, a) => s + a.tempos, 0),
    totalMinistrado: linhas.reduce((s, l) => s + l.ministrado, 0),
  };
}

/** «02/11 a 13/11 · 23/11 a 27/11»: de segunda a sexta, com as semanas seguidas num intervalo só. */
export function semanasEmTexto(segundas: readonly string[]): string {
  const grupos: { de: string; ate: string }[] = [];
  for (const s of [...segundas].sort()) {
    const ultimo = grupos.at(-1);
    const seguinte = ultimo ? new Date(Date.parse(ultimo.ate) + 7 * 86_400_000) : null;
    if (ultimo && seguinte?.toISOString().slice(0, 10) === s) ultimo.ate = s;
    else grupos.push({ de: s, ate: s });
  }
  return grupos
    .map((g) => `${diaMes(g.de)} a ${diaMes(semanaDaSegunda(g.ate).dias[4] ?? g.ate)}`)
    .join(" · ");
}
