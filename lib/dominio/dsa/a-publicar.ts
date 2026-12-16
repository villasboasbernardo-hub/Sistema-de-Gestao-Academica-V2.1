/**
 * Bloco 30 (spec 046), item 7 — as semanas do DSA salvas que esperam o encarregado ou o ajudante publicar.
 *
 * ⚠️ A SEMANA PASSADA NUNCA PUBLICADA NÃO ENTRA: dela já fala o aviso «encerrada sem publicar» (`avisosDoDsa`). A alteração
 *    salva entra em qualquer semana, porque enquanto não publicada ela não conta.
 *
 * Função pura: nada de `supabase`, `next` nem `react`.
 */
import { datasDaSemanaIso } from "@/lib/dominio/carga-semanal";

import type { EventoDaTurma } from "./avisos-do-dsa";

export type SemanaAPublicar = {
  readonly turmaCodigo: string;
  readonly ano: number;
  readonly semana: number;
  /** A semana já tem versão publicada, e o que espera é uma alteração. */
  readonly alteracao: boolean;
  readonly salvaEm: string;
};

export function semanasAPublicar(
  turmas: readonly { readonly codigo: string }[],
  eventos: readonly EventoDaTurma[],
  hoje: string,
): readonly SemanaAPublicar[] {
  const conhecidas = new Set(turmas.map((t) => t.codigo));
  const porSemana = new Map<string, EventoDaTurma[]>();
  for (const e of eventos) {
    if (!conhecidas.has(e.turmaCodigo)) continue;
    const k = `${e.turmaCodigo}|${e.ano}|${e.semana}`;
    const lista = porSemana.get(k);
    if (lista) lista.push(e);
    else porSemana.set(k, [e]);
  }
  const resultado: SemanaAPublicar[] = [];
  for (const lista of porSemana.values()) {
    const ordem = [...lista].sort((a, b) => a.ocorridoEm.localeCompare(b.ocorridoEm));
    const trava = ordem.findLastIndex(
      (e) => e.tipo !== "salvo" && e.tipo !== "rascunho_descartado",
    );
    const salvo = ordem.findLastIndex((e) => e.tipo === "salvo");
    const ultima = ordem[salvo];
    if (ultima === undefined || salvo < trava) continue;
    const alteracao = ordem[trava]?.tipo === "alteracao_iniciada";
    if (alteracao) {
      /* Descartar desfaz a alteração inteira: nada mais espera. */
      if (ordem.at(-1)?.tipo === "rascunho_descartado") continue;
    } else {
      if (trava >= 0) continue;
      if ((datasDaSemanaIso(ultima.ano, ultima.semana).at(-1) ?? "") < hoje) continue;
    }
    resultado.push({
      turmaCodigo: ultima.turmaCodigo,
      ano: ultima.ano,
      semana: ultima.semana,
      alteracao,
      salvaEm: ultima.ocorridoEm,
    });
  }
  return resultado.sort(
    (a, b) =>
      a.ano - b.ano || a.semana - b.semana || a.turmaCodigo.localeCompare(b.turmaCodigo, "pt-BR"),
  );
}
