/**
 * A semana do DSA lida pela metade — Bloco 21 (spec 037), achados TC-002, TC-004 e TC-005 do teste crítico de 09/12/2026.
 *
 * > **RN-DEG-01.** *"Sempre que uma funcionalidade depender de uma aba, coluna ou registro que ainda não existe (…), o
 * > sistema deve devolver um resultado vazio/neutro com aviso — nunca travar ou lançar um erro não tratado ao usuário
 * > final."*
 *
 * ⚠️ **NEUTRO NÃO É «NÃO HÁ».** A leitura que falha devolvia lista vazia, e a tela a desenhava como AUSÊNCIA: *"Este
 *    curso não tem vigência de regime"*, *"Esta turma não tem disciplina com carga horária prevista"*, *"Nenhuma
 *    disciplina lançada"* — com o dado no banco. E o *Publicar* gravava o retrato oficial (RP-2) de uma semana lida pela
 *    metade. Daqui sai, num lugar só: se a semana está incompleta, o motivo (para a dica dos botões que gravam) e se UMA
 *    lista falhou (para cada bloco dizer *"não consegui ler"* no lugar da frase de ausência).
 *
 * ⚠️ **TypeScript puro: sem `next`, sem `react`, sem `supabase`.**
 */

export type ErroDeLeitura = { readonly lista: string; readonly mensagem: string };

/** As leituras de que o RELÓGIO da semana depende — sem elas, «sem vigência» seria afirmação falsa. */
export const LISTAS_DO_RELOGIO = [
  "vigências",
  "regime da turma",
  "regime das semanas",
  "regime desde a semana",
  "regimes do curso",
  "catálogo de horários",
  "curso",
] as const;

/** As leituras da situação por disciplina e do quadro de CH. */
export const LISTAS_DA_SITUACAO = [
  "situação das disciplinas",
  "ocupação acumulada",
  "lançamentos sem posição",
] as const;

export type LeituraDaSemana = {
  readonly incompleta: boolean;
  /** As listas que falharam, sem repetir, na ordem em que falharam. */
  readonly listas: readonly string[];
  /** A dica dos botões que gravam, ou `null` com a semana inteira. */
  readonly motivo: string | null;
  /** Se ALGUMA das listas pedidas falhou. */
  readonly falhou: (...listas: readonly string[]) => boolean;
};

export function leituraDaSemana(erros: readonly ErroDeLeitura[]): LeituraDaSemana {
  const listas = [...new Set(erros.map((e) => e.lista))];
  const conjunto = new Set(listas);
  return {
    incompleta: listas.length > 0,
    listas,
    motivo:
      listas.length > 0
        ? `parte da semana não foi lida (${listas.join(", ")}) — recarregue a página`
        : null,
    falhou: (...pedidas) => pedidas.some((l) => conjunto.has(l)),
  };
}
