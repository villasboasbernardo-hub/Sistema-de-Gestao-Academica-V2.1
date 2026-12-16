/**
 * Bloco 30 (spec 046, itens 8 e 9) — as APOINST de UMA turma: os eventos do PROENS vinculados a ela e as planejadas pela
 * Divisão, num «N de M» só.
 *
 * ⚠️ **O EVENTO É VISTO PELA TURMA**: a execução de outra turma do mesmo evento não o realiza aqui.
 * ⚠️ **O MESMO TRABALHO NÃO CONTA DUAS VEZES**: a planejada ligada a um evento do PROENS (`eventoId`) é contada pelo
 *    evento. A cancelada e a desativada saem da conta.
 *
 * Função pura: nada de `supabase`, `next` nem `react` (imposto por ESLint).
 */
import type { LinhaDaApoinst } from "@/lib/dominio/atividades/apoinst";

import {
  linhasDoCatalogo,
  type EventoDoCatalogo,
  type ExecucaoDoEvento,
  type LinhaDoEvento,
} from "./eventos";

export function eventosDaTurma(entrada: {
  readonly turmaId: string;
  readonly eventos: readonly EventoDoCatalogo[];
  readonly execucoes: readonly ExecucaoDoEvento[];
  readonly hoje: string;
}): readonly LinhaDoEvento[] {
  return linhasDoCatalogo({
    eventos: entrada.eventos.filter(
      (e) => e.ativo && e.turmas.some((t) => t.id === entrada.turmaId),
    ),
    execucoes: entrada.execucoes.filter((x) => x.turmaId === entrada.turmaId),
    hoje: entrada.hoje,
  });
}

export type ContagemDeApoinst = { readonly feitas: number; readonly previstas: number };

export function contagemDeApoinst(
  eventos: readonly LinhaDoEvento[],
  planejadas: readonly Pick<LinhaDaApoinst, "ativa" | "situacao" | "eventoId">[],
): ContagemDeApoinst {
  const doProens = eventos.filter((e) => e.situacao !== "cancelada");
  const ids = new Set(eventos.map((e) => e.id));
  const daDivisao = planejadas.filter(
    (p) => p.ativa && (p.eventoId === null || !ids.has(p.eventoId)),
  );
  return {
    feitas:
      doProens.filter((e) => e.situacao === "realizada").length +
      daDivisao.filter((p) => p.situacao === "concluida").length,
    previstas: doProens.length + daDivisao.length,
  };
}
