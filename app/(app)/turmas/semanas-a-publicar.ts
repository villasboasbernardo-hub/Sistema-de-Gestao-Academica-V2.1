/**
 * As semanas do DSA salvas que esperam publicação — spec 046 (item 7): o sininho e o «precisa publicar» do Início leem daqui.
 *
 * ⚠️ SÓ PARA QUEM PUBLICA (`publicacao_do_dsa.editar`): quem chama confere a permissão e não chama sem ela.
 * ⚠️ SÓ O ANO DE HOJE EM DIANTE, e só turma ativa ou planejada, não arquivada: a semana da turma que ainda não
 *    começou também se publica, e sem o aviso ela começaria sem DSA. Alerta de ano passado não pede ação.
 * ⚠️ «NÃO LI» É `null`, e não lista vazia (gotcha 4).
 * ⚠️ **SEM `server-only`**, como `dias-bloqueados.ts`: a leitura dos Avisos importa este módulo e é chamada por teste de
 *    invariante sem servidor. Por isso a capacidade do banco é lida pelo cliente recebido, e não por `bancoTem`.
 */
import type { Capacidade } from "@/lib/banco/capacidades";
import { semanasAPublicar, type SemanaAPublicar } from "@/lib/dominio/dsa/a-publicar";
import type { TipoDeEvento } from "@/lib/dominio/dsa/publicacao";
import { contagemNaPrimeira, lerTodasAsPaginas } from "@/lib/supabase/paginacao";
import type { criarClienteDeServidor } from "@/lib/supabase/server";

export async function lerSemanasAPublicar(
  supabase: Awaited<ReturnType<typeof criarClienteDeServidor>>,
  hoje: string,
): Promise<readonly SemanaAPublicar[] | null> {
  const nova: Capacidade = "publicacao_pelo_encarregado";
  const { data: capacidades } = await supabase.rpc("capacidades_do_banco");
  if (!(capacidades ?? []).includes(nova)) return [];
  const [eventos, arquivadas] = await Promise.all([
    lerTodasAsPaginas((f) =>
      supabase
        .from("dsa_eventos_da_semana")
        .select(
          "turma_id, ano, semana, tipo, ocorrido_em, turma:turmas!inner(codigo, status)",
          contagemNaPrimeira(f),
        )
        .in("turma.status", ["ativa", "planejada"])
        .gte("ano", Number(hoje.slice(0, 4)))
        .order("ocorrido_em")
        .order("id")
        .range(f.de, f.ate),
    ),
    supabase.from("vw_turmas_arquivadas").select("turma_id"),
  ]);
  if (eventos.error !== null || arquivadas.error !== null) return null;
  const fora = new Set((arquivadas.data ?? []).map((a) => a.turma_id));
  const linhas = (
    eventos.data as unknown as {
      turma_id: string;
      ano: number;
      semana: number;
      tipo: TipoDeEvento;
      ocorrido_em: string;
      turma: { codigo: string };
    }[]
  ).filter((e) => !fora.has(e.turma_id));
  return semanasAPublicar(
    linhas.map((e) => e.turma),
    linhas.map((e) => ({
      turmaCodigo: e.turma.codigo,
      ano: e.ano,
      semana: e.semana,
      tipo: e.tipo,
      ocorridoEm: e.ocorrido_em,
    })),
    hoje,
  );
}
