"use server";

/**
 * O catálogo das APOINST do PROENS (spec 035, D-E20): *Incluir*, *Alterar* (dados, dia exato, situação manual e as turmas
 * vinculadas) e *Vincular o lançamento* do DSA ao evento.
 *
 * ⚠️ **A PERMISSÃO É DO BANCO** (`apoinst_eventos:editar` — Admin e Encarregado — pela policy); o lançamento se vincula
 *    pela policy de `atividades_nao_letivas` (quem edita atividade da turma). A recusa chega como `42501` ou como `UPDATE`
 *    com zero linhas (a RLS nega em silêncio, gotcha 4): as duas viram frase.
 * ⚠️ **A ÉPOCA É DERIVADA DO TEXTO** (`faixaDaEpoca`): «NOV a DEZ» → 01/11–31/12; o dia exato é opcional.
 * ⚠️ **NADA SE APAGA** (regra 4): cancelar é a situação manual; a turma desvinculada vira `status = inativo`.
 * ⚠️ Gera o `id` antes e não usa `RETURNING` no `INSERT` (gotcha 4.1).
 */
import { randomUUID } from "node:crypto";

import { revalidatePath } from "next/cache";

import { traduzirRecusa, type ErroDoBanco } from "@/lib/acoes/traducao-de-recusas";
import { faixaDaEpoca } from "@/lib/dominio/apoinst/eventos";
import { criarClienteDeServidor } from "@/lib/supabase/server";
import {
  esquemaDaEdicaoDoEvento,
  esquemaDoNovoEvento,
  esquemaDoVinculoDoLancamento,
} from "@/lib/validacao/apoinst-eventos";

export type ResultadoDoEvento =
  { readonly ok: true; readonly id?: string } | { readonly ok: false; readonly erro: string };

const SEM_PERMISSAO =
  "O seu perfil não edita o catálogo das APOINST. Quem edita é o Admin ou o Encarregado da Administração Acadêmica.";
const EPOCA_SEM_MES = "A época precisa trazer o mês (ex.: NOV, NOV a DEZ, AGO ou SET).";

const falha = (erro: string): ResultadoDoEvento => ({ ok: false, erro });

function revalidar(): void {
  revalidatePath("/cronograma");
  revalidatePath("/print/cronograma");
  revalidatePath("/atividades");
}

type Cliente = Awaited<ReturnType<typeof criarClienteDeServidor>>;

async function gravarVinculos(
  supabase: Cliente,
  eventoId: string,
  turmas: readonly string[],
): Promise<string | null> {
  const { data: atuais, error } = await supabase
    .from("apoinst_eventos_turmas")
    .select("id, turma_id, status")
    .eq("evento_id", eventoId);
  if (error) return traduzirRecusa(error as ErroDoBanco);
  const lidas = (atuais ?? []) as { id: string; turma_id: string; status: string }[];
  const desejadas = new Set(turmas);
  for (const v of lidas) {
    const quer = desejadas.has(v.turma_id);
    const status = quer ? "ativo" : "inativo";
    if (v.status !== status) {
      const { error: e } = await supabase
        .from("apoinst_eventos_turmas")
        .update({ status })
        .eq("id", v.id);
      if (e) return traduzirRecusa(e as ErroDoBanco);
    }
    desejadas.delete(v.turma_id);
  }
  if (desejadas.size > 0) {
    const { error: e } = await supabase.from("apoinst_eventos_turmas").insert(
      [...desejadas].map((turmaId) => ({
        id: randomUUID(),
        evento_id: eventoId,
        turma_id: turmaId,
      })),
    );
    if (e) return traduzirRecusa(e as ErroDoBanco);
  }
  return null;
}

export async function criarEvento(entrada: unknown): Promise<ResultadoDoEvento> {
  const conferido = esquemaDoNovoEvento.safeParse(entrada);
  if (!conferido.success) return falha(conferido.error.issues[0]?.message ?? "Dados inválidos.");
  const e = conferido.data;
  const epoca = faixaDaEpoca(e.ano, e.epocaTexto);
  if (!epoca) return falha(EPOCA_SEM_MES);
  const supabase = await criarClienteDeServidor();
  const id = randomUUID();
  const { error } = await supabase.from("apoinst_eventos").insert({
    id,
    ano: e.ano,
    numero: e.numero,
    tipo: e.tipo,
    comissao: e.comissao,
    atividade: e.atividade,
    curso_proens: e.cursoProens,
    epoca_texto: e.epocaTexto,
    epoca_inicio: epoca.inicio,
    epoca_fim: epoca.fim,
    dias: e.dias,
    dias_de_mar: e.diasDeMar,
    pernoite: e.pernoite,
    meios: e.meios,
    diretiva: e.diretiva,
    prioridade: e.prioridade,
    conjugada_com: e.conjugadaCom,
    observacoes: e.observacoes,
    inicio_planejado: e.inicioPlanejado,
    fim_planejado: e.fimPlanejado,
    fonte: "incluído na tela",
  });
  if (error)
    return falha(error.code === "42501" ? SEM_PERMISSAO : traduzirRecusa(error as ErroDoBanco));
  const v = await gravarVinculos(supabase, id, e.turmas);
  if (v) return falha(v);
  revalidar();
  return { ok: true, id };
}

export async function editarEvento(entrada: unknown): Promise<ResultadoDoEvento> {
  const conferido = esquemaDaEdicaoDoEvento.safeParse(entrada);
  if (!conferido.success) return falha(conferido.error.issues[0]?.message ?? "Dados inválidos.");
  const e = conferido.data;
  const supabase = await criarClienteDeServidor();
  const { data: atual, error: e0 } = await supabase
    .from("apoinst_eventos")
    .select("ano")
    .eq("id", e.id)
    .maybeSingle();
  if (e0) return falha(traduzirRecusa(e0 as ErroDoBanco));
  if (!atual) return falha("O evento não existe mais, ou o seu perfil não o alcança.");
  const epoca = faixaDaEpoca((atual as { ano: number }).ano, e.epocaTexto);
  if (!epoca) return falha(EPOCA_SEM_MES);
  const { data, error } = await supabase
    .from("apoinst_eventos")
    .update({
      numero: e.numero,
      tipo: e.tipo,
      comissao: e.comissao,
      atividade: e.atividade,
      curso_proens: e.cursoProens,
      epoca_texto: e.epocaTexto,
      epoca_inicio: epoca.inicio,
      epoca_fim: epoca.fim,
      dias: e.dias,
      dias_de_mar: e.diasDeMar,
      pernoite: e.pernoite,
      meios: e.meios,
      diretiva: e.diretiva,
      prioridade: e.prioridade,
      conjugada_com: e.conjugadaCom,
      observacoes: e.observacoes,
      inicio_planejado: e.inicioPlanejado,
      fim_planejado: e.fimPlanejado,
      situacao_manual: e.situacaoManual,
      justificativa: e.situacaoManual === null ? null : e.justificativa,
    })
    .eq("id", e.id)
    .select("id");
  if (error)
    return falha(error.code === "42501" ? SEM_PERMISSAO : traduzirRecusa(error as ErroDoBanco));
  if (!data || data.length === 0) return falha(SEM_PERMISSAO);
  const v = await gravarVinculos(supabase, e.id, e.turmas);
  if (v) return falha(v);
  revalidar();
  return { ok: true, id: e.id };
}

/** Aponta (ou tira) o evento de um lançamento de APOINST do DSA — a execução do evento. */
export async function vincularLancamento(entrada: unknown): Promise<ResultadoDoEvento> {
  const conferido = esquemaDoVinculoDoLancamento.safeParse(entrada);
  if (!conferido.success) return falha(conferido.error.issues[0]?.message ?? "Dados inválidos.");
  const { atividadeId, eventoId } = conferido.data;
  const supabase = await criarClienteDeServidor();
  /* o lançamento salvo não aceita UPDATE direto (guarda da publicação, D-12): a RPC muda só a coluna do vínculo */
  const { error } = await supabase.rpc("vincular_apoinst_ao_evento", {
    p_atividade_id: atividadeId,
    p_evento_id: eventoId,
  });
  if (error) {
    if (error.code === "42501") return falha("O seu perfil não edita este lançamento.");
    if (error.code === "P0002") return falha(error.message);
    return falha(traduzirRecusa(error as ErroDoBanco));
  }
  revalidar();
  revalidatePath("/turmas", "layout");
  return { ok: true };
}
