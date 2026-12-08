/**
 * A edição de uma célula do previsto na própria grade (spec 035, FR-004; US1, aceite 3).
 *
 * > *"O Admin pode editar a célula na própria grade (totais e SITUAÇÃO recalculam na hora)."* — pedido de 08/12/2026
 *
 * ⚠️ **O RECÁLCULO É A MESMA `montarGrade`**: a tela troca o valor da célula na lista e monta de novo. Não há uma segunda conta
 * de total «rápida» para a edição — ela divergiria da grade na primeira linha-mãe.
 */
import type { CelulaDoPrevisto } from "./tipos";

/** O valor digitado, aceito como TA: inteiro ≥ 0; vazio = sem célula. Qualquer outra coisa é recusa com frase. */
export function interpretarTa(
  digitado: string,
): { readonly ta: number | null } | { readonly erro: string } {
  const t = digitado.trim();
  if (t === "") return { ta: null };
  if (!/^\d{1,3}$/.test(t))
    return { erro: "Digite um número inteiro de TA (0 a 999), ou deixe vazio." };
  return { ta: Number(t) };
}

/** A lista de células com a edição aplicada: troca, acrescenta ou remove a célula da linha na semana. */
export function aplicarEdicao(
  celulas: readonly CelulaDoPrevisto[],
  edicao: { readonly linhaId: string; readonly semana: string; readonly ta: number | null },
): readonly CelulaDoPrevisto[] {
  const semEla = celulas.filter(
    (c) => !(c.linhaId === edicao.linhaId && c.semana === edicao.semana),
  );
  return edicao.ta === null
    ? semEla
    : [...semEla, { linhaId: edicao.linhaId, semana: edicao.semana, ta: edicao.ta }];
}
