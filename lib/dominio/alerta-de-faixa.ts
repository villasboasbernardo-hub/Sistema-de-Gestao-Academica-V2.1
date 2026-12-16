/**
 * O interruptor do alerta de carga semanal acima da faixa (spec 044, item 1, D-1).
 *
 * > *"O teto é a faixa, nunca o número do regime"* (`RN-2027-06`) — a faixa não muda; o que se liga e desliga é o ALERTA.
 *
 * ⚠️ **AUSENTE = DESLIGADO**: o parâmetro nasce quando alguém liga pela primeira vez. Não ter lido também é desligado.
 */
export const CHAVE_DO_ALERTA_DE_FAIXA = "instrutores.alerta_de_faixa_semanal";

export function alertaDeFaixaLigado(
  parametros: readonly { readonly chave: string; readonly valor: string }[] | null | undefined,
): boolean {
  return parametros?.find((p) => p.chave === CHAVE_DO_ALERTA_DE_FAIXA)?.valor === "true";
}
