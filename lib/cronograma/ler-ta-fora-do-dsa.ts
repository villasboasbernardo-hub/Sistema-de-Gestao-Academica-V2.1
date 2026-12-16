/**
 * Os TA FORA DO DSA com a origem — a leitura única do cronograma, da ficha do instrutor e da lista de instrutores (spec 040,
 * item 1). Quem lê soma e escreve o aviso com `lib/dominio/ta-fora-do-dsa.ts`.
 *
 * ⚠️ **`vw_instrutor_carga_anual` NÃO OS CONTA** (PEND-040-1): a ficha e a lista somam os daqui ao número da view. Se um dia a
 *    view passar a contá-los, esta soma sai junto, ou contará em dobro — `executado-do-instrutor.test.ts` reprova.
 * ⚠️ O ano é o da TURMA (RT-6), como na view.
 */
import type { LancamentoForaDoDsa } from "@/lib/dominio/ta-fora-do-dsa";
import { contagemNaPrimeira, lerTodasAsPaginas } from "@/lib/supabase/paginacao";
import type { criarClienteDeServidor } from "@/lib/supabase/server";

type Cliente = Awaited<ReturnType<typeof criarClienteDeServidor>>;

export async function lerTaForaDoDsa(
  supabase: Cliente,
  filtro: ({ readonly turmaIds: readonly string[] } | { readonly ano: number }) & {
    readonly instrutorId?: string;
  },
): Promise<{ readonly dados: readonly LancamentoForaDoDsa[]; readonly erro: string | null }> {
  if ("turmaIds" in filtro && filtro.turmaIds.length === 0) return { dados: [], erro: null };
  const lidos = await lerTodasAsPaginas((f) => {
    const base = supabase
      .from("ta_fora_do_dsa")
      .select(
        "id, turma_id, disciplina_id, instrutor_id, data, tempos, observacao, turma:turmas!inner(ano_letivo)",
        contagemNaPrimeira(f),
      )
      .eq("status", "ativo");
    const doRecorte =
      "ano" in filtro
        ? base.eq("turma.ano_letivo", filtro.ano)
        : base.in("turma_id", [...filtro.turmaIds]);
    return (filtro.instrutorId ? doRecorte.eq("instrutor_id", filtro.instrutorId) : doRecorte)
      .order("data")
      .order("id")
      .range(f.de, f.ate);
  });
  return {
    dados: (
      (lidos.data ?? []) as {
        turma_id: string;
        disciplina_id: string;
        instrutor_id: string | null;
        data: string;
        tempos: number;
        observacao: string;
      }[]
    ).map((l) => ({
      turmaId: l.turma_id,
      disciplinaId: l.disciplina_id,
      instrutorId: l.instrutor_id,
      data: l.data,
      tempos: Number(l.tempos),
      observacao: l.observacao,
    })),
    erro: lidos.error?.message ?? null,
  };
}
