/**
 * A leitura das DESIGNAÇÕES da ficha da turma para o cronograma — emenda de 08/12/2026 à spec 035 (D-E11).
 *
 * ⚠️ **UMA FONTE SÓ**: a CH de cada designado é a de `vw_instrutor_carga_prevista` — a mesma view que a ficha do instrutor e a
 *    carga prevista leem, com o rateio do `RN-MAT-05` nos cinco casos. O cronograma não rateia nada; só mostra.
 * ⚠️ Usada pela tela (`app/(app)/cronograma/leitura.ts`) e pelas ações (`lib/acoes/cronograma.ts`): a mesma leitura nos dois.
 */
import type { DesignacaoDaFicha } from "@/lib/dominio/cronograma/designacoes";
import type { criarClienteDeServidor } from "@/lib/supabase/server";

type Cliente = Awaited<ReturnType<typeof criarClienteDeServidor>>;

export async function lerDesignacoesDasTurmas(
  supabase: Cliente,
  turmaIds: readonly string[],
): Promise<{ readonly dados: readonly DesignacaoDaFicha[]; readonly erro: string | null }> {
  if (turmaIds.length === 0) return { dados: [], erro: null };
  const { data, error } = await supabase
    .from("vw_instrutor_carga_prevista")
    .select("atribuicao_id, turma_id, disciplina_id, instrutor_id, tempos_previstos, modo")
    .in("turma_id", [...turmaIds])
    .limit(5000);
  const dados = (
    (data ?? []) as {
      atribuicao_id: string | null;
      turma_id: string | null;
      disciplina_id: string | null;
      instrutor_id: string | null;
      tempos_previstos: number | null;
      modo: string | null;
    }[]
  )
    .filter((d) => d.atribuicao_id && d.turma_id && d.disciplina_id && d.instrutor_id)
    .map((d) => ({
      id: d.atribuicao_id as string,
      turmaId: d.turma_id as string,
      disciplinaId: d.disciplina_id as string,
      instrutorId: d.instrutor_id as string,
      tempos: Number(d.tempos_previstos ?? 0),
      simultaneo: d.modo === "simultaneo",
    }));
  return { dados, erro: error ? error.message : null };
}
