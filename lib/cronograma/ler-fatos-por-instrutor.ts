/**
 * O que cada instrutor MINISTROU nas turmas — a leitura única do executado por instrutor (spec 039, Bloco 23), usada pelo
 * cronograma (`app/(app)/cronograma/leitura.ts`) e pela ficha do instrutor.
 *
 * ⚠️ **DUAS FONTES, A MESMA REGRA DE `vw_instrutor_carga_anual`**: `vw_cronograma_fatos_por_instrutor` (aula com os adicionais
 *    abertos, atividade e TA fora do DSA) e as avaliações com sessões e vistas, atribuídas por `fatosDeAvaliacao` — a view do
 *    cronograma não as traz. Sem migration: são leituras sob a RLS de quem olha.
 * ⚠️ **SEM CORTE DE DATA**: o ano do fato é o da turma (RT-6). Quem recorta o futuro é quem monta a grade.
 * ⚠️ **NUNCA SOMAR ISTO NA TURMA**: lá a fonte é `vw_chd_por_fato`, que conta a aula a dois uma vez e já traz as avaliações.
 * ⚠️ A ORDEM É TOTAL em todas as colunas lidas: as páginas são pedidas em paralelo, e só por `data` uma linha poderia sair em
 *    duas páginas e outra em nenhuma.
 */
import {
  fatosDeAvaliacao,
  type AvaliacaoDoInstrutor,
  type FatoDoInstrutor,
} from "@/lib/dominio/cronograma/fatos-de-avaliacao";
import { contagemNaPrimeira, lerTodasAsPaginas } from "@/lib/supabase/paginacao";
import type { criarClienteDeServidor } from "@/lib/supabase/server";

type Cliente = Awaited<ReturnType<typeof criarClienteDeServidor>>;

type LancamentoLido = {
  readonly data: string;
  readonly tempos_consumidos: number | null;
  readonly status: string;
  readonly salvo: boolean;
};

export async function lerFatosPorInstrutor(
  supabase: Cliente,
  turmaIds: readonly string[],
  /** Só os fatos deste instrutor (a ficha); sem ele, os de todos. */
  instrutorId?: string,
): Promise<{ readonly dados: readonly FatoDoInstrutor[]; readonly erro: string | null }> {
  if (turmaIds.length === 0) return { dados: [], erro: null };
  const [view, avaliacoes] = await Promise.all([
    lerTodasAsPaginas((f) => {
      const consulta = supabase
        .from("vw_cronograma_fatos_por_instrutor")
        .select(
          "turma_id, disciplina_id, data, tempos, origem, categoria, instrutor_id",
          contagemNaPrimeira(f),
        )
        .in("turma_id", [...turmaIds]);
      return (instrutorId ? consulta.eq("instrutor_id", instrutorId) : consulta)
        .order("data")
        .order("turma_id")
        .order("disciplina_id")
        .order("instrutor_id")
        .order("origem")
        .order("categoria")
        .order("tempos")
        .range(f.de, f.ate);
    }),
    lerTodasAsPaginas((f) =>
      supabase
        .from("avaliacoes")
        .select(
          "turma_id, disciplina_id, status, salvo, instrutor_responsavel_id, data_avaliacao, tempos_consumidos, sessoes:sessoes_de_aplicacao!sessoes_de_aplicacao_avaliacao_id_fkey(data, tempos_consumidos, status, salvo), vistas:vistas_de_avaliacao!vistas_de_avaliacao_avaliacao_id_fkey(data, tempos_consumidos, status, salvo, conduz_instrutor_id)",
          contagemNaPrimeira(f),
        )
        .in("turma_id", [...turmaIds])
        .eq("salvo", true)
        .order("id")
        .range(f.de, f.ate),
    ),
  ]);
  const daView = (
    (view.data ?? []) as {
      turma_id: string;
      disciplina_id: string | null;
      data: string;
      tempos: number;
      origem: string;
      categoria: string;
      instrutor_id: string;
    }[]
  ).map((r) => ({
    turmaId: r.turma_id,
    disciplinaId: r.disciplina_id,
    data: r.data,
    tempos: Number(r.tempos),
    origem: r.origem,
    categoria: r.categoria,
    instrutorId: r.instrutor_id,
  }));
  const lancamento = (l: LancamentoLido) => ({
    data: l.data,
    tempos: l.tempos_consumidos,
    status: l.status,
    salvo: l.salvo,
  });
  const lidas: AvaliacaoDoInstrutor[] = (
    (avaliacoes.data ?? []) as {
      turma_id: string;
      disciplina_id: string | null;
      status: string;
      salvo: boolean;
      instrutor_responsavel_id: string | null;
      data_avaliacao: string;
      tempos_consumidos: number | null;
      sessoes: LancamentoLido[];
      vistas: (LancamentoLido & { conduz_instrutor_id: string | null })[];
    }[]
  ).map((a) => ({
    turmaId: a.turma_id,
    disciplinaId: a.disciplina_id,
    status: a.status,
    salvo: a.salvo,
    responsavelId: a.instrutor_responsavel_id,
    data: a.data_avaliacao,
    tempos: a.tempos_consumidos,
    sessoes: a.sessoes.map(lancamento),
    vistas: a.vistas.map((v) => ({ ...lancamento(v), conduzId: v.conduz_instrutor_id })),
  }));
  return {
    dados: [
      ...daView,
      ...fatosDeAvaliacao(lidas).filter((f) => !instrutorId || f.instrutorId === instrutorId),
    ],
    erro: view.error?.message ?? avaliacoes.error?.message ?? null,
  };
}
