/**
 * As turmas COM lançamento que seguem um currículo (spec 035, D-E22; FR-035) — o insumo do alerta de *Editar curso*:
 * "editar esta disciplina/avaliação afeta as turmas X e Y, que já têm lançamento" (alerta, não bloqueio).
 *
 * ⚠️ O que conta como lançamento é o mesmo de `app.curriculo_em_uso_com_lancamento`: aula, avaliação VIVA (lista positiva,
 *    FR-048) ou atividade da turma, e só o SALVO (RP-8 — o rascunho não conta em nada). Lê o mesmo que a ficha lê; sem
 *    sessão, a RLS devolve vazio — a tela diz «não há» só do que vê.
 */
import "server-only";

import { STATUS_DE_AVALIACAO_VIVA } from "@/lib/dominio/avaliacao-viva";
import type { criarClienteDeServidor } from "@/lib/supabase/server";

type Cliente = Awaited<ReturnType<typeof criarClienteDeServidor>>;

export type TurmaComLancamento = {
  readonly id: string;
  readonly codigo: string;
  readonly status: string;
};

export async function lerTurmasComLancamentoDoCurriculo(
  supabase: Cliente,
  curriculoId: string | null,
): Promise<readonly TurmaComLancamento[]> {
  if (!curriculoId) return [];
  const { data: turmas } = await supabase
    .from("turmas")
    .select("id, codigo, status")
    .eq("curriculo_id", curriculoId);
  const lista = (turmas ?? []) as TurmaComLancamento[];
  if (lista.length === 0) return [];
  const ids = lista.map((t) => t.id);
  const [aulas, avaliacoes, atividades] = await Promise.all([
    supabase
      .from("registros_aula")
      .select("turma_id")
      .in("turma_id", ids)
      .eq("status", "ativo")
      .eq("salvo", true)
      .limit(5000),
    supabase
      .from("avaliacoes")
      .select("turma_id")
      .in("turma_id", ids)
      .in("status", [...STATUS_DE_AVALIACAO_VIVA])
      .eq("salvo", true)
      .limit(5000),
    supabase
      .from("atividades_nao_letivas")
      .select("turma_id")
      .in("turma_id", ids)
      .eq("status", "ativo")
      .eq("salvo", true)
      .limit(5000),
  ]);
  const com = new Set<string>();
  for (const r of [...(aulas.data ?? []), ...(avaliacoes.data ?? []), ...(atividades.data ?? [])])
    com.add((r as { turma_id: string }).turma_id);
  return lista
    .filter((t) => com.has(t.id))
    .sort((a, b) => a.codigo.localeCompare(b.codigo, "pt-BR"));
}
