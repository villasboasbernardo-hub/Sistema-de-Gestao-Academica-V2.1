/**
 * Bloco 30 (spec 046, item 6) — a atividade lançada no DSA JÁ OCORREU, ou ainda está planejada?
 *
 * > *"status «planejada» para data futura no DSA (data, quem faz, onde); vira «cumprida» quando passa a data/horário e
 * > o DSA não mudou; se alterar o DSA dizendo que não ocorreu, volta a «a cumprir»"* — pedido de 16/12/2026
 *
 * ⚠️ **DERIVADO, NUNCA GRAVADO**: ninguém «vira» a situação à meia-noite. Sai da data do lançamento, do fim do último
 *    tempo dele e do relógio de São Paulo, que vêm de quem chama. Tirar a atividade do DSA tira o lançamento daqui, e
 *    a situação volta sozinha para «a cumprir».
 * ⚠️ **SEM O HORÁRIO, SÓ NO DIA SEGUINTE** (RN-DEG-01): no próprio dia e sem o fim do tempo conhecido (EAD, regime sem
 *    relógio, lançamento sem TA inicial), ela continua planejada até o dia acabar. Adiantar seria dizer que ocorreu
 *    algo que talvez esteja por ocorrer.
 *
 * Função pura: nada de `supabase`, `next` nem `react` (imposto por ESLint).
 */
export type MomentoNaCiaara = {
  /** `AAAA-MM-DD`, no fuso de São Paulo. */
  readonly dia: string;
  /** `HH:MM`, no fuso de São Paulo. */
  readonly hora: string;
};

export function jaOcorreu(
  atividade: {
    readonly data: string;
    /** `HH:MM` do fim do último tempo; nulo quando o horário não é conhecido. */
    readonly fim: string | null;
  },
  agora: MomentoNaCiaara,
): boolean {
  if (atividade.data !== agora.dia) return atividade.data < agora.dia;
  return atividade.fim !== null && atividade.fim <= agora.hora;
}

export type AndamentoNoDsa = "planejada" | "cumprida";

export const ROTULO_DO_ANDAMENTO_NO_DSA: Readonly<Record<AndamentoNoDsa, string>> = {
  planejada: "Planejada",
  cumprida: "Cumprida",
};
