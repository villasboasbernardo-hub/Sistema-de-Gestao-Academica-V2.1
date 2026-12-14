/**
 * Bloco 22 (spec 038, achado TC-032) — **as semanas do DSA travadas** (publicadas e fora de alteração), para a lista de
 * Atividades não oferecer um *Desativar* que o servidor vai recusar.
 *
 * > TC-032: *"Desativar em Atividades confirma e depois recusa, numa semana publicada"* — critério: *"0 confirmações que
 * > terminam em recusa previsível"*.
 *
 * ⚠️ **QUEM DECIDE «TRAVADA» É `situacaoDaSemana`** (RP-5): aqui ela é chamada por semana, não reescrita.
 *
 * Função pura: nada de `supabase`, `next` nem `react`.
 */
import { semanaIsoDe } from "@/lib/dominio/carga-semanal";

import { situacaoDaSemana, type TipoDeEvento } from "./publicacao";

export type EventoDeSemana = {
  readonly turmaId: string;
  readonly ano: number;
  readonly semana: number;
  readonly tipo: TipoDeEvento | string;
  readonly ocorridoEm: string;
};

const chave = (turmaId: string, ano: number, semana: number) =>
  `${turmaId}:${ano}-${String(semana).padStart(2, "0")}`;

/** A chave da semana ISO de uma data, na turma — nula com data ilegível. */
export function chaveDaSemanaDaData(turmaId: string, data: string): string | null {
  const s = semanaIsoDe(data);
  return s === null ? null : chave(turmaId, s.ano, s.numero);
}

export function semanasTravadas(eventos: readonly EventoDeSemana[]): ReadonlySet<string> {
  const porSemana = new Map<string, EventoDeSemana[]>();
  for (const e of eventos) {
    const k = chave(e.turmaId, e.ano, e.semana);
    porSemana.set(k, [...(porSemana.get(k) ?? []), e]);
  }
  const travadas = new Set<string>();
  for (const [k, lista] of porSemana) {
    const s = situacaoDaSemana(
      lista.map((e) => ({
        tipo: e.tipo as TipoDeEvento,
        ocorridoEm: e.ocorridoEm,
        numero: null,
        justificativa: null,
        autor: null,
        hoje: null,
      })),
      0,
      false,
    );
    if (s.travada) travadas.add(k);
  }
  return travadas;
}
