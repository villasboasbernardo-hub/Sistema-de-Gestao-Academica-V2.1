/**
 * A ordem das disciplinas pelo CÓDIGO (ajuste 5 do PR #40, e a dúvida 5 respondida).
 *
 * > *"ORDEM DAS DISCIPLINAS: na situação por disciplina (abaixo da grade) e nos seletores de
 * > disciplina do lançamento, sempre por ordem alfabética do código, em ordem natural (2 antes de
 * > 10)."* — Bernardo Villas Boas, 08/10/2026
 * >
 * > *"Códigos em algarismo romano ordenam pelo VALOR do numeral (I, II, III, IV, V … IX, X, XI), não
 * > pela letra. Códigos que não são romanos seguem a ordem natural."* — Bernardo Villas Boas,
 * > 08/10/2026 (resposta à dúvida 5)
 *
 * ⚠️ **NATURAL QUER DIZER QUE O NÚMERO DENTRO DO TEXTO VALE COMO NÚMERO**: `D2` antes de `D10`.
 * ⚠️ **NUMA LISTA MISTA, O CÓDIGO QUE NÃO É ROMANO VEM ANTES DE TODO ROMANO** — decisão D-1 (a) de Bernardo
 * Villas Boas, 10/12/2026 (Bloco 21, spec 037, achado TC-012): `MATFIS, I, II … XX`, a mesma ordem da ficha da
 * turma. A regra anterior (um romano contra um código comum caía na ordem pela letra) NÃO era uma ordem total —
 * V<IX pelo valor, IX<MATFIS e MATFIS<V pela letra — e a saída dependia da ordem de entrada: a CAHO 2026 saía
 * `I II III IV IX MATFIS V …`. Entre si, os não romanos seguem a ordem natural; os romanos, o valor.
 * ⚠️ **UM COMPARADOR SÓ**: a situação e os seletores ordenam pelo mesmo.
 */

const COLADOR = new Intl.Collator("pt-BR", { numeric: true, sensitivity: "base" });

const ROMANO = /^M{0,3}(CM|CD|D?C{0,3})(XC|XL|L?X{0,3})(IX|IV|V?I{0,3})$/;
const VALOR: Readonly<Record<string, number>> = {
  I: 1,
  V: 5,
  X: 10,
  L: 50,
  C: 100,
  D: 500,
  M: 1000,
};

/** O valor de um numeral romano válido (`IX` → 9), ou `null` se o código não é romano. */
export function valorRomano(codigo: string): number | null {
  const c = codigo.trim().toUpperCase();
  if (c === "" || !ROMANO.test(c)) return null;
  let total = 0;
  for (let i = 0; i < c.length; i += 1) {
    const atual = VALOR[c[i] as string] ?? 0;
    const proximo = VALOR[c[i + 1] as string] ?? 0;
    total += atual < proximo ? -atual : atual;
  }
  return total;
}

/**
 * Compara dois códigos: os dois romanos, pelo valor; um romano e um não romano, o não romano antes (D-1 (a),
 * 10/12/2026); os dois não romanos, em ordem alfabética natural. É uma ordem total.
 */
export function compararCodigoNatural(a: string, b: string): number {
  const ra = valorRomano(a);
  const rb = valorRomano(b);
  if (ra !== null && rb !== null) return ra - rb || COLADOR.compare(a, b);
  if (ra !== null) return 1;
  if (rb !== null) return -1;
  return COLADOR.compare(a, b);
}

const COLADOR_SEM_PONTUACAO = new Intl.Collator("pt-BR", {
  numeric: true,
  sensitivity: "base",
  ignorePunctuation: true,
});

/**
 * Compara dois códigos de TURMA em ordem natural lendo-os sem os hífens — spec 019, ajuste A-5 da conferência de
 * 20/10/2026: *"em ordem natural (ex.: CAHO 2026, C-Ap-FR 2026, C-Ap-HN 2026 …)"* — Bernardo Villas Boas.
 *
 * ⚠️ **NÃO É `compararCodigoNatural`**: aquele lê o hífen, que vem antes das letras, e poria `CAHO 2026` depois de
 *    todas as `C-…` — o contrário do exemplo. Lido sem o hífen, `CAHO` vem antes de `CApFR` (H antes de P), e o número
 *    continua valendo como número (`T2` antes de `T10`). O desempate, quando os dois só diferem na pontuação, é o
 *    comparador natural.
 */
export function compararCodigoDeTurma(a: string, b: string): number {
  return COLADOR_SEM_PONTUACAO.compare(a, b) || COLADOR.compare(a, b);
}

/** Uma cópia da lista em ordem do código — a lista recebida não é tocada. */
export function emOrdemNaturalDoCodigo<T>(itens: readonly T[], codigo: (item: T) => string): T[] {
  return [...itens].sort((x, y) => compararCodigoNatural(codigo(x), codigo(y)));
}
