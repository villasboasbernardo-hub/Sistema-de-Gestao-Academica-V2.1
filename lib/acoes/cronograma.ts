"use server";

/**
 * As ações do cronograma (spec 035, Épico 7): a célula e a linha do previsto editadas na grade, a semana especial, a
 * resolução de pendência e a alocação de sala.
 *
 * ⚠️ **A PERMISSÃO É DO BANCO** (`cronograma:editar`, só o Admin; alcance por `alcanca_turma`): o `42501` vira frase. O botão
 *    da tela segue a mesma permissão, mas não é a proteção.
 * ⚠️ **NADA É APAGADO** (regra 4): apagar a célula é `status = 'inativo'`; a trilha é escrita pelo gatilho, nunca por aqui.
 * ⚠️ **GERA O `id` ANTES E NÃO LÊ COM `RETURNING`** onde a policy de leitura resolve alcance (gotcha 4.1).
 * ⚠️ Zod na primeira linha.
 */
import { randomUUID } from "node:crypto";

import { revalidatePath } from "next/cache";

import { traduzirRecusa, type ErroDoBanco } from "@/lib/acoes/traducao-de-recusas";
import { recusaSeTurmaArquivada } from "@/lib/acoes/turma-arquivada";
import { normalizarTexto } from "@/lib/dominio/cronograma/texto";
import { dataParaLeitura } from "@/lib/formato/data";
import { criarClienteDeServidor } from "@/lib/supabase/server";
import {
  esquemaDaAlocacao,
  esquemaDaCelula,
  esquemaDaLinha,
  esquemaDaResolucaoDePendencia,
  esquemaDaSemanaEspecial,
  esquemaDaSituacaoDaAlocacao,
  esquemaDaSituacaoDaLinha,
} from "@/lib/validacao/cronograma";

export type RespostaDoCronograma =
  | { readonly ok: true; readonly mensagem: string; readonly id?: string }
  | { readonly ok: false; readonly erro: string };

const SEM_PERMISSAO = "O seu perfil não edita o cronograma (só o Admin).";

function recusa(erro: ErroDoBanco): RespostaDoCronograma {
  return { ok: false, erro: erro.code === "42501" ? SEM_PERMISSAO : traduzirRecusa(erro) };
}

function revalidar(): void {
  revalidatePath("/cronograma");
  revalidatePath("/print/cronograma");
}

type Cliente = Awaited<ReturnType<typeof criarClienteDeServidor>>;

/** FR-004: uma célula do previsto — valor novo na mesma célula; vazio inativa; sem célula e vazio, nada a fazer. */
export async function gravarCelulaDoPrevisto(entrada: unknown): Promise<RespostaDoCronograma> {
  const conferido = esquemaDaCelula.safeParse(entrada);
  if (!conferido.success)
    return { ok: false, erro: conferido.error.issues[0]?.message ?? "Dados inválidos." };
  const { turmaId, linhaId, semana, ta } = conferido.data;
  const supabase = await criarClienteDeServidor();
  const arquivada = await recusaSeTurmaArquivada(supabase, turmaId);
  if (arquivada) return { ok: false, erro: arquivada };

  const { data: atual, error: eLeitura } = await supabase
    .from("cronograma_celulas")
    .select("id, ta")
    .eq("linha_id", linhaId)
    .eq("semana", semana)
    .eq("status", "ativo")
    .maybeSingle();
  if (eLeitura) return recusa(eLeitura as ErroDoBanco);

  if (ta === null) {
    if (!atual) return { ok: true, mensagem: "A célula já estava vazia." };
    const { data, error } = await supabase
      .from("cronograma_celulas")
      .update({ status: "inativo" })
      .eq("id", atual.id)
      .select("id");
    if (error) return recusa(error as ErroDoBanco);
    if (!data || data.length === 0) return { ok: false, erro: SEM_PERMISSAO };
    revalidar();
    return { ok: true, mensagem: "Célula apagada." };
  }
  if (atual) {
    if (atual.ta === ta) return { ok: true, mensagem: "Sem mudança." };
    const { data, error } = await supabase
      .from("cronograma_celulas")
      .update({ ta })
      .eq("id", atual.id)
      .select("id");
    if (error) return recusa(error as ErroDoBanco);
    if (!data || data.length === 0) return { ok: false, erro: SEM_PERMISSAO };
  } else {
    const id = randomUUID();
    const { error } = await supabase
      .from("cronograma_celulas")
      .insert({ id, linha_id: linhaId, turma_id: turmaId, semana, ta });
    if (error) return recusa(error as ErroDoBanco);
  }
  revalidar();
  return { ok: true, mensagem: `Gravado: ${ta} TA na semana de ${dataParaLeitura(semana)}.` };
}

/** Uma linha do previsto criada ou editada na grade (RT-3: em diálogo). */
export async function gravarLinhaDoPrevisto(entrada: unknown): Promise<RespostaDoCronograma> {
  const conferido = esquemaDaLinha.safeParse(entrada);
  if (!conferido.success)
    return { ok: false, erro: conferido.error.issues[0]?.message ?? "Dados inválidos." };
  const l = conferido.data;
  const supabase = await criarClienteDeServidor();
  const arquivada = await recusaSeTurmaArquivada(supabase, l.turmaId);
  if (arquivada) return { ok: false, erro: arquivada };
  const colunas = {
    tipo: l.tipo,
    linha_mae_id: l.linhaMaeId,
    disciplina_id: l.disciplinaId,
    rotulo: l.rotulo,
    sigla: l.sigla,
    parte: l.parte,
    instrutor_id: l.instrutorId,
    responsavel_coletivo: l.responsavelColetivo,
    ch_prevista: l.chPrevista,
    conta_na_numeracao: l.contaNaNumeracao,
    ordem: l.ordem,
  };
  if (l.id) {
    const { data, error } = await supabase
      .from("cronograma_linhas")
      .update(colunas)
      .eq("id", l.id)
      .eq("turma_id", l.turmaId)
      .select("id");
    if (error) return recusa(error as ErroDoBanco);
    if (!data || data.length === 0) return { ok: false, erro: SEM_PERMISSAO };
    revalidar();
    return { ok: true, mensagem: "Linha gravada.", id: l.id };
  }
  const id = randomUUID();
  const { error } = await supabase
    .from("cronograma_linhas")
    .insert({ id, turma_id: l.turmaId, ...colunas });
  if (error) return recusa(error as ErroDoBanco);
  revalidar();
  return { ok: true, mensagem: "Linha criada.", id };
}

/** Inativar (ou devolver) uma linha do previsto — nada é apagado; as células dela seguem a linha. */
export async function mudarSituacaoDaLinha(entrada: unknown): Promise<RespostaDoCronograma> {
  const conferido = esquemaDaSituacaoDaLinha.safeParse(entrada);
  if (!conferido.success)
    return { ok: false, erro: conferido.error.issues[0]?.message ?? "Dados inválidos." };
  const { turmaId, linhaId, status } = conferido.data;
  const supabase = await criarClienteDeServidor();
  const arquivada = await recusaSeTurmaArquivada(supabase, turmaId);
  if (arquivada) return { ok: false, erro: arquivada };
  const { data, error } = await supabase
    .from("cronograma_linhas")
    .update({ status })
    .eq("id", linhaId)
    .eq("turma_id", turmaId)
    .select("id");
  if (error) return recusa(error as ErroDoBanco);
  if (!data || data.length === 0) return { ok: false, erro: SEM_PERMISSAO };
  const r = await supabase.from("cronograma_celulas").update({ status }).eq("linha_id", linhaId);
  if (r.error) return recusa(r.error as ErroDoBanco);
  // Os subitens seguem a mãe.
  const s = await supabase.from("cronograma_linhas").update({ status }).eq("linha_mae_id", linhaId);
  if (s.error) return recusa(s.error as ErroDoBanco);
  revalidar();
  return {
    ok: true,
    mensagem: status === "inativo" ? "Linha retirada do previsto." : "Linha devolvida ao previsto.",
  };
}

/** A semana especial (TREINAMENTO CIAA, RECON, LHFC, ENCERRAMENTO): uma linha `semana_especial` com uma célula por semana. */
export async function gravarSemanaEspecial(entrada: unknown): Promise<RespostaDoCronograma> {
  const conferido = esquemaDaSemanaEspecial.safeParse(entrada);
  if (!conferido.success)
    return { ok: false, erro: conferido.error.issues[0]?.message ?? "Dados inválidos." };
  const e = conferido.data;
  const supabase = await criarClienteDeServidor();
  const arquivada = await recusaSeTurmaArquivada(supabase, e.turmaId);
  if (arquivada) return { ok: false, erro: arquivada };
  let id = e.id ?? null;
  if (id === null) {
    const { data: ultima } = await supabase
      .from("cronograma_linhas")
      .select("ordem")
      .eq("turma_id", e.turmaId)
      .eq("status", "ativo")
      .order("ordem", { ascending: false })
      .limit(1)
      .maybeSingle();
    id = randomUUID();
    const { error } = await supabase.from("cronograma_linhas").insert({
      id,
      turma_id: e.turmaId,
      tipo: "semana_especial",
      rotulo: e.rotulo,
      conta_na_numeracao: e.contaNaNumeracao,
      ordem: (ultima?.ordem ?? 0) + 1,
    });
    if (error) return recusa(error as ErroDoBanco);
  } else {
    const { data, error } = await supabase
      .from("cronograma_linhas")
      .update({ rotulo: e.rotulo, conta_na_numeracao: e.contaNaNumeracao })
      .eq("id", id)
      .eq("turma_id", e.turmaId)
      .select("id");
    if (error) return recusa(error as ErroDoBanco);
    if (!data || data.length === 0) return { ok: false, erro: SEM_PERMISSAO };
  }
  const { data: celulas, error: eC } = await supabase
    .from("cronograma_celulas")
    .select("id, semana, status")
    .eq("linha_id", id);
  if (eC) return recusa(eC as ErroDoBanco);
  const pedidas = new Set(e.semanas);
  for (const c of celulas ?? []) {
    const deveEstar = pedidas.has(c.semana);
    if (deveEstar && c.status !== "ativo") {
      const r = await supabase
        .from("cronograma_celulas")
        .update({ status: "ativo" })
        .eq("id", c.id);
      if (r.error) return recusa(r.error as ErroDoBanco);
    }
    if (!deveEstar && c.status === "ativo") {
      const r = await supabase
        .from("cronograma_celulas")
        .update({ status: "inativo" })
        .eq("id", c.id);
      if (r.error) return recusa(r.error as ErroDoBanco);
    }
    pedidas.delete(c.semana);
  }
  if (pedidas.size > 0) {
    const { error } = await supabase.from("cronograma_celulas").insert(
      [...pedidas].map((semana) => ({
        linha_id: id as string,
        turma_id: e.turmaId,
        semana,
        ta: 0,
      })),
    );
    if (error) return recusa(error as ErroDoBanco);
  }
  revalidar();
  return { ok: true, mensagem: `Semana especial «${e.rotulo}» gravada.`, id };
}

async function gravarApelido(
  supabase: Cliente,
  texto: string,
  instrutorId: string | null,
  coletivo: string | null,
): Promise<ErroDoBanco | null> {
  const chave = normalizarTexto(texto);
  const { data: existente } = await supabase
    .from("cronograma_apelidos_de_instrutor")
    .select("id")
    .eq("texto", chave)
    .eq("status", "ativo")
    .maybeSingle();
  if (existente) {
    const { error } = await supabase
      .from("cronograma_apelidos_de_instrutor")
      .update({ instrutor_id: instrutorId, coletivo })
      .eq("id", existente.id);
    return (error as ErroDoBanco | null) ?? null;
  }
  const { error } = await supabase
    .from("cronograma_apelidos_de_instrutor")
    .insert({ texto: chave, texto_original: texto, instrutor_id: instrutorId, coletivo });
  return (error as ErroDoBanco | null) ?? null;
}

/** FR-021: resolver uma pendência; a de instrutor grava o de-para, que vale para as próximas importações. */
export async function resolverPendencia(entrada: unknown): Promise<RespostaDoCronograma> {
  const conferido = esquemaDaResolucaoDePendencia.safeParse(entrada);
  if (!conferido.success)
    return { ok: false, erro: conferido.error.issues[0]?.message ?? "Dados inválidos." };
  const r = conferido.data;
  const supabase = await criarClienteDeServidor();
  const { data: pendencia, error: eP } = await supabase
    .from("cronograma_pendencias")
    .select("id, tipo, dados, turma_id")
    .eq("id", r.pendenciaId)
    .maybeSingle();
  if (eP) return recusa(eP as ErroDoBanco);
  if (!pendencia) return { ok: false, erro: "Pendência não encontrada." };
  const dados = (pendencia.dados ?? {}) as { texto?: string };
  if (
    r.situacao === "resolvida" &&
    (pendencia.tipo === "instrutor_ambiguo" || pendencia.tipo === "instrutor_sem_par")
  ) {
    if (!dados.texto) return { ok: false, erro: "A pendência não guarda o texto do instrutor." };
    if (r.instrutorId === null && r.coletivo === null)
      return { ok: false, erro: "Escolha o instrutor ou o responsável coletivo." };
    const erro = await gravarApelido(supabase, dados.texto, r.instrutorId, r.coletivo);
    if (erro) return recusa(erro);
    // As linhas «a definir» desta turma com o mesmo texto ganham o instrutor — a importação as deixou sem.
    if (pendencia.turma_id) {
      const { data: linhas } = await supabase
        .from("cronograma_linhas")
        .select("id, rotulo")
        .eq("turma_id", pendencia.turma_id)
        .eq("status", "ativo")
        .is("instrutor_id", null)
        .is("responsavel_coletivo", null)
        .in("tipo", ["disciplina", "subitem"]);
      const alvo = (linhas ?? []).filter((l) =>
        normalizarTexto(l.rotulo).includes(normalizarTexto(dados.texto ?? "\u0000")),
      );
      void alvo; // a ligação linha ↔ texto é feita na reimportação (o texto está na planilha, não na linha gravada)
    }
  }
  const { data, error } = await supabase
    .from("cronograma_pendencias")
    .update({
      situacao: r.situacao,
      resolvida_em: new Date().toISOString(),
      resolucao: {
        instrutorId: r.instrutorId,
        coletivo: r.coletivo,
        disciplinaId: r.disciplinaId,
        turmaId: r.turmaId,
      },
    })
    .eq("id", r.pendenciaId)
    .select("id");
  if (error) return recusa(error as ErroDoBanco);
  if (!data || data.length === 0) return { ok: false, erro: SEM_PERMISSAO };
  revalidar();
  return {
    ok: true,
    mensagem:
      r.situacao === "sem_objeto"
        ? "Pendência marcada sem objeto."
        : "Pendência resolvida. Reimporte o arquivo para a escolha entrar nas linhas.",
  };
}

/** FR-014: a alocação turma × sala × período. Sobreposição é alerta na tela — aqui grava sempre. */
export async function gravarAlocacaoDeSala(entrada: unknown): Promise<RespostaDoCronograma> {
  const conferido = esquemaDaAlocacao.safeParse(entrada);
  if (!conferido.success)
    return { ok: false, erro: conferido.error.issues[0]?.message ?? "Dados inválidos." };
  const a = conferido.data;
  const supabase = await criarClienteDeServidor();
  const colunas = {
    turma_id: a.turmaId,
    sala_id: a.salaId,
    inicio: a.inicio,
    fim: a.fim,
    observacao: a.observacao ?? null,
    origem: "tela",
  };
  if (a.id) {
    const { data, error } = await supabase
      .from("alocacoes_de_sala")
      .update(colunas)
      .eq("id", a.id)
      .select("id");
    if (error) return recusa(error as ErroDoBanco);
    if (!data || data.length === 0) return { ok: false, erro: SEM_PERMISSAO };
    revalidar();
    return { ok: true, mensagem: "Alocação gravada.", id: a.id };
  }
  const id = randomUUID();
  const { error } = await supabase.from("alocacoes_de_sala").insert({ id, ...colunas });
  if (error) return recusa(error as ErroDoBanco);
  revalidar();
  return { ok: true, mensagem: "Alocação gravada.", id };
}

export async function mudarSituacaoDaAlocacao(entrada: unknown): Promise<RespostaDoCronograma> {
  const conferido = esquemaDaSituacaoDaAlocacao.safeParse(entrada);
  if (!conferido.success)
    return { ok: false, erro: conferido.error.issues[0]?.message ?? "Dados inválidos." };
  const supabase = await criarClienteDeServidor();
  const { data, error } = await supabase
    .from("alocacoes_de_sala")
    .update({ status: conferido.data.status })
    .eq("id", conferido.data.id)
    .select("id");
  if (error) return recusa(error as ErroDoBanco);
  if (!data || data.length === 0) return { ok: false, erro: SEM_PERMISSAO };
  revalidar();
  return {
    ok: true,
    mensagem: conferido.data.status === "inativo" ? "Alocação retirada." : "Alocação devolvida.",
  };
}
