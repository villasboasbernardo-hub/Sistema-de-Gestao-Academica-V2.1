/**
 * As preferências e as restrições do instrutor por dia e turno (spec 044, item 14).
 *
 * ⚠️ A CÉLULA AUSENTE É «INDIFERENTE»: não se grava um terceiro valor, e a ficha antiga, sem grade, é indiferente em tudo. O `CHECK`
 *    de `instrutores.disponibilidade_semanal` aceita só estas chaves e estes dois valores.
 */
export const DIAS_DA_GRADE = [
  { chave: "segunda", rotulo: "Segunda-feira" },
  { chave: "terca", rotulo: "Terça-feira" },
  { chave: "quarta", rotulo: "Quarta-feira" },
  { chave: "quinta", rotulo: "Quinta-feira" },
  { chave: "sexta", rotulo: "Sexta-feira" },
] as const;
export const TURNOS_DA_GRADE = [
  { chave: "manha", rotulo: "Manhã" },
  { chave: "tarde", rotulo: "Tarde" },
] as const;
export const DISPOSICOES = ["preferencia", "nunca"] as const;

export type CelulaDaSemana =
  `${(typeof DIAS_DA_GRADE)[number]["chave"]}_${(typeof TURNOS_DA_GRADE)[number]["chave"]}`;
export type Disposicao = (typeof DISPOSICOES)[number];
export type GradeSemanal = Readonly<Partial<Record<CelulaDaSemana, Disposicao>>>;

export const CELULAS_DA_GRADE: readonly CelulaDaSemana[] = DIAS_DA_GRADE.flatMap((d) =>
  TURNOS_DA_GRADE.map((t) => `${d.chave}_${t.chave}` as const),
);

export const ROTULO_DA_DISPOSICAO: Readonly<Record<Disposicao | "indiferente", string>> = {
  preferencia: "Preferência",
  nunca: "Nunca",
  indiferente: "Indiferente",
};

/** A grade como veio do banco. O que não se reconhece é indiferente (RN-DEG-01). */
export function lerGrade(bruta: unknown): GradeSemanal {
  if (bruta === null || typeof bruta !== "object") return {};
  const valores = bruta as Record<string, unknown>;
  return Object.fromEntries(
    CELULAS_DA_GRADE.flatMap((c) => {
      const valor = DISPOSICOES.find((d) => d === valores[c]);
      return valor === undefined ? [] : [[c, valor]];
    }),
  );
}

/** A grade com a célula no valor seguinte: indiferente, preferência, nunca, e de volta. */
export function alternarCelula(grade: GradeSemanal, celula: CelulaDaSemana): GradeSemanal {
  const { [celula]: atual, ...resto } = grade;
  if (atual === undefined) return { ...resto, [celula]: "preferencia" };
  return atual === "preferencia" ? { ...resto, [celula]: "nunca" } : resto;
}
