/**
 * Bloco 22 (spec 038, achado TC-037 do teste crítico de 10/12/2026) — o dia FORA DO PERÍODO da turma no DSA.
 *
 * > *"O DSA aceita lançar depois do término da turma, sem aviso de período."* — critério de aceite: *"recusa ou aviso
 * > com a data do término"*. Prioridade dada por Bernardo Villas Boas na ordem de 13/12/2026.
 *
 * ⚠️ **ALERTA, NUNCA RECUSA** (`RN-DEG-02`, decisão D-2 da spec 038, adotada por padrão): o término cadastrado pode
 *    estar errado, e a aula dada não deixa de ter sido dada; quem corrige é a data do lançamento ou o término em
 *    *Editar turma*. Diferente do dia fora da etapa presencial (`D-DSA-2`), que Bernardo decidiu recusar.
 * ⚠️ **UM LUGAR SÓ DIZ QUE O DIA ESTÁ FORA**: a nota da semana (a tela do DSA) e o aviso da Server Action (lançar e
 *    mover) chamam estas funções.
 * ⚠️ **SEM DATA NÃO HÁ "FORA"**: turma sem início (ou sem término) não ganha alerta daquele lado — a ausência não
 *    inventa período (`RN-DEG-01`).
 *
 * TypeScript puro: sem `next`, sem `react`, sem `supabase`. Datas `aaaa-mm-dd` (comparação lexicográfica exata).
 */
import { dataParaLeitura } from "@/lib/formato/data";

export type PeriodoDaTurma = {
  readonly inicio: string | null;
  readonly termino: string | null;
};

const soData = (valor: string | null): string | null =>
  valor === null || valor.trim() === "" ? null : valor.slice(0, 10);

/** Os dias da semana antes do início e depois do término da turma (as pontas são do período). */
export function diasForaDoPeriodo(
  turma: PeriodoDaTurma,
  dias: readonly string[],
): { readonly antes: readonly string[]; readonly depois: readonly string[] } {
  const inicio = soData(turma.inicio);
  const termino = soData(turma.termino);
  return {
    antes: inicio === null ? [] : dias.filter((d) => d.slice(0, 10) < inicio),
    depois: termino === null ? [] : dias.filter((d) => d.slice(0, 10) > termino),
  };
}

/** O alerta do lançamento num dia fora do período da turma — ou `null` dentro dele (ou sem a data daquele lado). */
export function alertaForaDoPeriodo(turma: PeriodoDaTurma, data: string): string | null {
  const { antes, depois } = diasForaDoPeriodo(turma, [data]);
  if (depois.length > 0) {
    return `Depois do término da turma (${dataParaLeitura(soData(turma.termino))}): o lançamento é aceito — confira a data, ou o término em «Editar turma».`;
  }
  if (antes.length > 0) {
    return `Antes do início da turma (${dataParaLeitura(soData(turma.inicio))}): o lançamento é aceito — confira a data, ou o início em «Editar turma».`;
  }
  return null;
}
