/**
 * Bloco 30 (spec 046, item 10) — QUE TURMA AINDA AVISA.
 *
 * Só a do ano vigente: na virada do ano as antigas saem da central, e a concluída, a cancelada e a arquivada não avisam
 * nunca. O que falta no CURSO não passa por aqui: continua até ser preenchido.
 *
 * ⚠️ **A TURMA QUE ATRAVESSA A VIRADA CONTINUA AVISANDO**: com término neste ano, ela ainda está em curso, e sumir com o aviso
 *    dela em 01/01 esconderia um problema vivo. A esquecida como «ativa», com término no ano passado, sai.
 *
 * Função pura: nada de `supabase`, `next` nem `react` (imposto por ESLint).
 */
export type TurmaQueAvisa = {
  readonly ano: number;
  readonly status: string;
  readonly dataTermino: string | null;
  readonly arquivada: boolean;
};

const EM_OFERTA: ReadonlySet<string> = new Set(["planejada", "ativa"]);

export function turmaEmOferta(t: Pick<TurmaQueAvisa, "status" | "arquivada">): boolean {
  return !t.arquivada && EM_OFERTA.has(t.status);
}

export function turmaAvisa(t: TurmaQueAvisa, hoje: string): boolean {
  if (!turmaEmOferta(t)) return false;
  const ano = Number(hoje.slice(0, 4));
  if (t.ano === ano) return true;
  return t.ano < ano && t.dataTermino !== null && t.dataTermino >= `${ano}-01-01`;
}
