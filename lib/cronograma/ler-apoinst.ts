/**
 * A leitura do catálogo das APOINST do PROENS (spec 035, D-E20) — a MESMA para o cronograma de APOINST (`?visao=apoinst`),
 * a impressão e a aba APOINST de Atividades: os eventos do ano com as turmas vinculadas, a execução por evento × turma
 * (`vw_apoinst_eventos_execucao`) e, para quem edita, os lançamentos de APOINST das turmas que podem ser vinculados.
 *
 * ⚠️ «NÃO HÁ» × «VOCÊ NÃO VÊ» (gotcha 4): `erro` quando a leitura falha; lista vazia quando a RLS nega.
 */
import "server-only";

import type { EventoDoCatalogo, ExecucaoDoEvento } from "@/lib/dominio/apoinst/eventos";
import type { criarClienteDeServidor } from "@/lib/supabase/server";

type Cliente = Awaited<ReturnType<typeof criarClienteDeServidor>>;

type Linha = Record<string, unknown>;

/** Um lançamento de APOINST do DSA («Apoio à Instrução») de uma turma do ano, com o evento que aponta (ou nenhum). */
export type LancamentoDeApoinst = {
  readonly id: string;
  readonly codigo: string;
  readonly turmaId: string;
  readonly turmaCodigo: string;
  readonly data: string;
  readonly ta: number;
  readonly descricao: string;
  readonly eventoId: string | null;
};

export type CatalogoLido = {
  readonly eventos: readonly EventoDoCatalogo[];
  readonly execucoes: readonly ExecucaoDoEvento[];
  readonly erro: string | null;
};

const TIPO_APOINST = "Apoio à Instrução";

export async function lerCatalogoDoAno(supabase: Cliente, ano: number): Promise<CatalogoLido> {
  const [eventosRes, execucaoRes] = await Promise.all([
    supabase
      .from("apoinst_eventos")
      .select("*, turmas:apoinst_eventos_turmas(status, turma:turmas(id, codigo))")
      .eq("ano", ano)
      .order("tipo")
      .order("numero"),
    supabase.from("vw_apoinst_eventos_execucao").select("*"),
  ]);
  const erro = eventosRes.error?.message ?? execucaoRes.error?.message ?? null;
  const eventos: EventoDoCatalogo[] = ((eventosRes.data ?? []) as Linha[]).map((e) => ({
    id: e.id as string,
    codigo: e.codigo as string,
    ano: e.ano as number,
    numero: e.numero as number,
    tipo: e.tipo as EventoDoCatalogo["tipo"],
    comissao: e.comissao as string,
    atividade: e.atividade as string,
    cursoProens: (e.curso_proens as string | null) ?? null,
    epocaTexto: e.epoca_texto as string,
    epocaInicio: e.epoca_inicio as string,
    epocaFim: e.epoca_fim as string,
    dias: e.dias === null ? null : Number(e.dias),
    diasDeMar: e.dias_de_mar === null ? null : Number(e.dias_de_mar),
    pernoite: (e.pernoite as boolean | null) ?? null,
    meios: (e.meios as string | null) ?? null,
    diretiva: (e.diretiva as string | null) ?? null,
    prioridade: (e.prioridade as number | null) ?? null,
    conjugadaCom: (e.conjugada_com as number | null) ?? null,
    observacoes: (e.observacoes as string | null) ?? null,
    inicioPlanejado: (e.inicio_planejado as string | null) ?? null,
    fimPlanejado: (e.fim_planejado as string | null) ?? null,
    situacaoManual: (e.situacao_manual as EventoDoCatalogo["situacaoManual"]) ?? null,
    justificativa: (e.justificativa as string | null) ?? null,
    ativo: e.status === "ativo",
    turmas: ((e.turmas ?? []) as { status: string; turma: { id: string; codigo: string } | null }[])
      .filter((v) => v.status === "ativo" && v.turma)
      .map((v) => ({ id: v.turma!.id, codigo: v.turma!.codigo }))
      .sort((a, b) => a.codigo.localeCompare(b.codigo, "pt-BR")),
  }));
  const ids = new Set(eventos.map((e) => e.id));
  const execucoes: ExecucaoDoEvento[] = ((execucaoRes.data ?? []) as Linha[])
    .filter((x) => ids.has(x.evento_id as string))
    .map((x) => ({
      eventoId: x.evento_id as string,
      turmaId: x.turma_id as string,
      lancamentos: Number(x.lancamentos),
      ta: Number(x.ta),
      primeiraData: String(x.primeira_data).slice(0, 10),
      ultimaData: String(x.ultima_data).slice(0, 10),
    }));
  return { eventos, execucoes, erro };
}

/** Os lançamentos de APOINST (salvos e ativos) das turmas dadas — os candidatos ao vínculo com um evento. */
export async function lerLancamentosDeApoinst(
  supabase: Cliente,
  turmas: readonly { readonly id: string; readonly codigo: string }[],
): Promise<readonly LancamentoDeApoinst[]> {
  if (turmas.length === 0) return [];
  const { data: tipo } = await supabase
    .from("config_listas")
    .select("id")
    .eq("lista", "tipos_atividade")
    .eq("valor", TIPO_APOINST)
    .maybeSingle();
  if (!tipo) return [];
  const { data } = await supabase
    .from("atividades_nao_letivas")
    .select("id, codigo, turma_id, data, tempos_consumidos, descricao, apoinst_evento_id")
    .in(
      "turma_id",
      turmas.map((t) => t.id),
    )
    .eq("tipo_atividade_id", (tipo as { id: string }).id)
    .eq("status", "ativo")
    .eq("salvo", true)
    .order("data")
    .limit(2000);
  const codigo = new Map(turmas.map((t) => [t.id, t.codigo]));
  return ((data ?? []) as Linha[]).map((a) => ({
    id: a.id as string,
    codigo: a.codigo as string,
    turmaId: a.turma_id as string,
    turmaCodigo: codigo.get(a.turma_id as string) ?? "",
    data: String(a.data).slice(0, 10),
    ta: Number(a.tempos_consumidos),
    descricao: (a.descricao as string | null) ?? "",
    eventoId: (a.apoinst_evento_id as string | null) ?? null,
  }));
}
