/**
 * O cabeçalho mesclado das grades anuais (spec 035, terceira emenda de 08/12/2026 — D-E19).
 *
 * > *"Cabeçalho do mês com células mescladas: "JAN" uma vez, cobrindo todas as semanas de janeiro (idem nos demais
 * > meses), em todas as grades. (…) Salas: uma faixa mesclada da primeira à última semana da turma naquela sala, com o
 * > nome. O mesmo no Calendário PROENS."* — Bernardo Villas Boas, 08/12/2026, item 3
 *
 * Função pura: o `colSpan` sai daqui; quem desenha é a tela e a impressão, pela MESMA função.
 */

/** O nome de cada mês (JAN…DEZ) com quantas semanas seguidas cobre — uma célula mesclada por grupo. */
export function gruposDeMes<T extends { readonly mes: string }>(
  semanas: readonly T[],
): readonly { readonly mes: string; readonly semanas: number }[] {
  const grupos: { mes: string; semanas: number }[] = [];
  for (const s of semanas) {
    const ultimo = grupos.at(-1);
    if (ultimo && ultimo.mes === s.mes) ultimo.semanas += 1;
    else grupos.push({ mes: s.mes, semanas: 1 });
  }
  return grupos;
}

export type FaixaContigua = {
  /** O índice da primeira semana. */
  readonly de: number;
  readonly semanas: number;
  /** A chave do que ocupa a faixa; `null` = vazia (uma célula por semana). */
  readonly chave: string | null;
};

/**
 * As faixas contíguas de uma linha da grade: a mesma chave em semanas seguidas vira UMA faixa; a troca de chave (outra
 * turma, a sobreposição) quebra; a semana vazia (`null`) nunca se mescla.
 */
export function faixasContiguas(chaves: readonly (string | null)[]): readonly FaixaContigua[] {
  const faixas: { de: number; semanas: number; chave: string | null }[] = [];
  chaves.forEach((chave, i) => {
    const ultima = faixas.at(-1);
    if (ultima && chave !== null && ultima.chave === chave) ultima.semanas += 1;
    else faixas.push({ de: i, semanas: 1, chave });
  });
  return faixas;
}
