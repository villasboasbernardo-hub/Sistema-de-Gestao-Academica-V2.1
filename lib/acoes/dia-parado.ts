"use server";

/**
 * «Parar dia» e «Desfazer» no DSA — `FR-023` a `FR-028.1` da spec 014 (R-1, Q-8, Q-13, Q-14).
 *
 * O DESTINO sai do alcance, da extensão e do Tempo Reserva (R-1):
 *
 * | Alcance | Extensão | Consome TR? | Grava em |
 * |---|---|---|---|
 * | todas as turmas | dia inteiro | não | `feriados` (o calendário; código `FER-` pelo `DEFAULT`) |
 * | todas as turmas | parte do dia | não | `dias_parados` com `turma_id` nulo |
 * | todas as turmas | qualquer | sim | TR global com `bloqueia_aula` (Q-13) |
 * | a turma | qualquer | não | `dias_parados` da turma |
 * | a turma | qualquer | sim | TR da turma com `bloqueia_aula` |
 *
 * ⚠️ **A PERMISSÃO É DO BANCO** (Q-8): a parada de todas as turmas pede `calendario.criar` ou, desde a spec 044 (item 2),
 *    `licenca_de_todas_as_turmas.criar` (Operador e Ajudante; só licença, nunca feriado); a da turma, quem lança
 *    atividade. O `42501` vira frase.
 * ⚠️ **COM LANÇAMENTO NO DIA, PEDE CONFIRMAÇÃO** e não grava sem ela — os lançamentos ficam; a parada só
 *    impede aula NOVA (`RN-EVT-04`, emenda D-AA-13).
 * ⚠️ **NADA É APAGADO** (regra 4): desfazer inativa o destino, com a mesma permissão de criar.
 * ⚠️ Zod na primeira linha.
 */
import { randomUUID } from "node:crypto";

import { revalidatePath } from "next/cache";

import { traduzirRecusa, type ErroDoBanco } from "@/lib/acoes/traducao-de-recusas";
import { ROTA_DA_FICHA_DA_TURMA, ROTA_DO_DSA } from "@/lib/navegacao/endereco-de-turma";
import { recusaSeTurmaArquivada } from "@/lib/acoes/turma-arquivada";
import { temposDoDiaDaTurmaNoServidor } from "@/lib/acoes/regime-do-dia";
import { COLUNAS_DA_ABRANGENCIA, linhasComAbrangencia } from "@/lib/calendario/abrangencia";
import { alcancaTurma } from "@/lib/dominio/calendario";
import {
  descricaoDaParada,
  paradasSobrepostas,
  recusaDeTempoForaDoRegime,
  type ParadaDoDia,
} from "@/lib/dominio/dsa/dia-bloqueado";
import { criarClienteDeServidor } from "@/lib/supabase/server";
import { esquemaDeDesfazerParada, esquemaDePararDia } from "@/lib/validacao/dia-parado";

export type DestinoDaParada = "feriado" | "dia_parado" | "atividade";

export type ResultadoDaParada =
  | { readonly ok: true; readonly destino: DestinoDaParada; readonly codigo: string }
  | {
      readonly ok: false;
      readonly erro: "confirmar";
      readonly lancamentosNoDia: number;
      /** As paradas que já cobrem o mesmo dia ou tempo, por extenso (spec 040, TC-012). */
      readonly paradasNoDia: readonly string[];
    }
  | { readonly ok: false; readonly erro: string };

const SEM_PERMISSAO_GLOBAL = "O seu perfil não pode parar o dia de todas as turmas.";
const FERIADO_E_DO_CALENDARIO =
  "Feriado de todas as turmas é do calendário (Encarregado e Admin). Escolha um tipo de licença.";
const SEM_PERMISSAO_TURMA = "O seu perfil não pode parar o dia desta turma.";

const SEMANA_PUBLICADA =
  "Esta semana do DSA está publicada. Para mudar, use «Fazer alteração» no DSA da turma (a alteração pede justificativa).";

/**
 * A trava da semana publicada (spec 024, D-4), a MESMA para parar e para desfazer (TC-020): a frase da recusa, ou `null`.
 * Com alteração aberta a semana não está travada, e as duas gravam. ⚠️ A falha de leitura não libera.
 */
async function recusaSeSemanaPublicada(
  supabase: Awaited<ReturnType<typeof criarClienteDeServidor>>,
  turmaId: string,
  data: string,
): Promise<string | null> {
  const { data: travada, error } = await supabase.rpc("dsa_travado_na_data", {
    p_turma: turmaId,
    p_data: data,
  });
  if (error) return "Não foi possível conferir se a semana está publicada. Tente de novo.";
  return travada === true ? SEMANA_PUBLICADA : null;
}

function revalidar(): void {
  revalidatePath(ROTA_DO_DSA, "page");
  revalidatePath("/atividades");
  revalidatePath("/turmas");
  revalidatePath(ROTA_DA_FICHA_DA_TURMA, "page");
  revalidatePath("/inicio");
  /* Spec 040: a licença conta na linha LP do cronograma, e a parada pode deixar lançamento em dia bloqueado (Avisos). */
  revalidatePath("/cronograma");
  revalidatePath("/avisos");
}

/** O que já está no dia: os lançamentos (salvos **e** da minuta) e as paradas que alcançam o alvo. */
async function oQueJaHaNoDia(
  supabase: Awaited<ReturnType<typeof criarClienteDeServidor>>,
  alvo: {
    readonly data: string;
    readonly turmaId: string | null;
    readonly taInicial: number | null;
    readonly tempos: number | null;
  },
): Promise<
  | { readonly lancamentos: number; readonly paradas: readonly string[] }
  | { readonly falha: ErroDoBanco }
> {
  /* ⚠️ `vw_ocupacao_do_dsa`, e não `vw_ocupacao_ta`: a segunda não traz a minuta, e a aula não salva passava sem aviso. */
  let ocupacao = supabase.from("vw_ocupacao_do_dsa").select("fato_id").eq("data", alvo.data);
  let parados = supabase
    .from("dias_parados")
    .select("turma_id, ta_inicial, tempos, motivo, tipo:config_listas(valor)")
    .eq("status", "ativo")
    .eq("data", alvo.data);
  let bloqueantes = supabase
    .from("atividades_nao_letivas")
    .select("id, turma_id, ta_inicial, tempos_consumidos, descricao")
    .eq("status", "ativo")
    .eq("salvo", true)
    .eq("bloqueia_aula", true)
    .eq("data", alvo.data);
  if (alvo.turmaId !== null) {
    const daTurmaOuDeTodas = `turma_id.eq.${alvo.turmaId},turma_id.is.null`;
    ocupacao = ocupacao.eq("turma_id", alvo.turmaId);
    parados = parados.or(daTurmaOuDeTodas);
    bloqueantes = bloqueantes.or(daTurmaOuDeTodas);
  }
  const [ocupacaoRes, feriadosRes, paradosRes, bloqueantesRes] = await Promise.all([
    ocupacao,
    supabase
      .from("feriados")
      .select(`id, descricao, impacto, ${COLUNAS_DA_ABRANGENCIA}`)
      .eq("status", "ativo")
      .eq("impacto", "dia_inteiro")
      .eq("data", alvo.data),
    parados,
    bloqueantes,
  ]);
  const falha =
    ocupacaoRes.error ?? feriadosRes.error ?? paradosRes.error ?? bloqueantesRes.error ?? null;
  if (falha) return { falha: falha as ErroDoBanco };
  const trs = (bloqueantesRes.data ?? []) as {
    id: string;
    turma_id: string | null;
    ta_inicial: number | null;
    tempos_consumidos: number | null;
    descricao: string | null;
  }[];
  const paradas: ParadaDoDia[] = [
    ...linhasComAbrangencia<{ id: string; descricao: string; impacto: string }>(feriadosRes.data)
      .filter((f) => alvo.turmaId === null || alcancaTurma(f.turmas, alvo.turmaId))
      .map((f) => ({
        data: alvo.data,
        turmaId: null,
        taInicial: null,
        tempos: null,
        tipo: "",
        motivo: f.descricao,
      })),
    ...(
      (paradosRes.data ?? []) as unknown as {
        turma_id: string | null;
        ta_inicial: number | null;
        tempos: number | null;
        motivo: string;
        tipo: { valor: string } | null;
      }[]
    ).map((p) => ({
      data: alvo.data,
      turmaId: p.turma_id,
      taInicial: p.ta_inicial,
      tempos: p.tempos,
      tipo: p.tipo?.valor ?? "",
      motivo: p.motivo,
    })),
    ...trs.map((t) => ({
      data: alvo.data,
      turmaId: t.turma_id,
      taInicial: t.ta_inicial,
      tempos: t.tempos_consumidos,
      tipo: "TR",
      motivo: t.descricao ?? "",
    })),
  ];
  /* O TR bloqueante é parada: já sai na lista de paradas, e não conta também como lançamento. */
  const idsDosTrs = new Set(trs.map((t) => t.id));
  const fatos = new Set(
    ((ocupacaoRes.data ?? []) as { fato_id: string | null }[]).flatMap((o) =>
      o.fato_id && !idsDosTrs.has(o.fato_id) ? [o.fato_id] : [],
    ),
  );
  return {
    lancamentos: fatos.size,
    paradas: [...new Set(paradasSobrepostas(paradas, alvo).map(descricaoDaParada))],
  };
}

export async function pararDia(entrada: unknown): Promise<ResultadoDaParada> {
  const conferido = esquemaDePararDia.safeParse(entrada);
  if (!conferido.success) {
    return { ok: false, erro: conferido.error.issues[0]?.message ?? "Dados inválidos." };
  }
  const p = conferido.data;
  const supabase = await criarClienteDeServidor();
  const global = p.alcance === "todas";
  /*
   * D-COR-5: a parada DA TURMA não grava em turma arquivada. A parada GLOBAL segue — ela é do calendário, e o
   * desenho da M4 declara que o global continua alcançando a arquivada (analyze, achado 67; portão de Bernardo).
   */
  if (!global && p.turmaId !== null) {
    const arquivada = await recusaSeTurmaArquivada(supabase, p.turmaId);
    if (arquivada) return { ok: false, erro: arquivada };
    /* Spec 024 (D-4): a semana publicada também recusa parar o dia DA TURMA — use «Fazer alteração». */
    const publicada = await recusaSeSemanaPublicada(supabase, p.turmaId, p.data);
    if (publicada !== null) return { ok: false, erro: publicada };
  }

  const [{ data: tipo }, { data: turma }] = await Promise.all([
    supabase
      .from("config_listas")
      .select("valor, metadados, ativo")
      .eq("id", p.tipoParadaId)
      .eq("lista", "tipos_parada")
      .maybeSingle(),
    /* Spec 023 (D-8): sem turma (o «Parar dia» do Calendário), não há o que ler. */
    p.turmaId === null
      ? Promise.resolve({ data: null })
      : supabase.from("turmas").select("id, curso_id").eq("id", p.turmaId).maybeSingle(),
  ]);
  if (!tipo || tipo.ativo === false)
    return { ok: false, erro: "Escolha um tipo de licença da lista." };
  const meta = (tipo.metadados ?? {}) as { pode_global?: boolean; aceita_tr?: boolean };
  if (global && meta.pode_global === false) {
    return { ok: false, erro: `O tipo ${tipo.valor} é só de uma turma; escolha a turma.` };
  }
  if (p.consomeTempoReserva && meta.aceita_tr === false) {
    return { ok: false, erro: `O tipo ${tipo.valor} não consome Tempo Reserva.` };
  }
  if (p.turmaId !== null && !turma) return { ok: false, erro: "Não encontrei a turma." };

  /* Spec 040 (TC-012): a parte do dia só nos tempos que a turma tem no regime DAQUELA semana. */
  if (!global && turma && !p.diaInteiro && p.taInicial !== null && p.tempos !== null) {
    const recusa = recusaDeTempoForaDoRegime({
      taInicial: p.taInicial,
      tempos: p.tempos,
      temposDoRegime: await temposDoDiaDaTurmaNoServidor(supabase, {
        turmaId: turma.id as string,
        cursoId: turma.curso_id as string,
        data: p.data,
      }),
    });
    if (recusa !== null) return { ok: false, erro: recusa };
  }

  // Os tempos da parada: os informados, ou o dia inteiro do regime quando o TR precisa contar tempos.
  let taInicial = p.diaInteiro ? null : p.taInicial;
  let tempos = p.diaInteiro ? null : p.tempos;
  if (p.consomeTempoReserva && taInicial === null && turma) {
    /* Spec 018 (C-9): o dia inteiro é o do regime da TURMA, senão o do curso, senão 8 (a reserva de antes). */
    const doDia = await temposDoDiaDaTurmaNoServidor(supabase, {
      turmaId: turma.id as string,
      cursoId: turma.curso_id as string,
      /* RD-3 (D-14): o regime da semana do dia parado. */
      data: p.data,
    });
    taInicial = 1;
    tempos = Math.min(12, Math.max(1, Number(doDia ?? 8)));
  }

  if (!p.confirmado) {
    const jaHa = await oQueJaHaNoDia(supabase, {
      data: p.data,
      turmaId: global ? null : p.turmaId,
      taInicial,
      tempos,
    });
    /* Sem conseguir ler o dia não há o que confirmar: recusar é melhor que gravar calado (`RN-DEG-01`). */
    if ("falha" in jaHa) return { ok: false, erro: traduzirRecusa(jaHa.falha) };
    if (jaHa.lancamentos > 0 || jaHa.paradas.length > 0)
      return {
        ok: false,
        erro: "confirmar",
        lancamentosNoDia: jaHa.lancamentos,
        paradasNoDia: jaHa.paradas,
      };
  }

  const sigla = tipo.valor as string;
  let destino: DestinoDaParada;
  let codigo: string;
  let erro: ErroDoBanco | null = null;

  if (p.consomeTempoReserva) {
    destino = "atividade";
    codigo = `DSA-PARADA-${Date.now().toString(36).toUpperCase()}`;
    const r = await supabase.from("atividades_nao_letivas").insert({
      id: randomUUID(),
      codigo,
      categoria_normativa: "TR",
      subtipo: "Tempo Reserva",
      escopo: global ? "global" : "turma",
      turma_id: global ? null : p.turmaId,
      data: p.data,
      ta_inicial: taInicial,
      tempos_consumidos: tempos ?? 1,
      descricao: `${sigla} não prevista — ${p.motivo}`,
      bloqueia_aula: true,
      tipo_parada_id: p.tipoParadaId,
    } as never);
    erro = r.error as ErroDoBanco | null;
  } else if (global && p.diaInteiro) {
    destino = "feriado";
    const id = randomUUID();
    const r = await supabase.from("feriados").insert({
      id,
      ano: Number(p.data.slice(0, 4)),
      data: p.data,
      descricao: `${sigla} — ${p.motivo}`,
      impacto: "dia_inteiro",
      /* Spec 023 (D-16): o tipo vai também na coluna, não só no prefixo do nome. */
      tipo_parada_id: p.tipoParadaId,
    } as never);
    erro = r.error as ErroDoBanco | null;
    const { data: lido } = await supabase
      .from("feriados")
      .select("codigo")
      .eq("id", id)
      .eq("status", "ativo")
      .maybeSingle();
    codigo = (lido?.codigo as string | undefined) ?? id;
  } else {
    destino = "dia_parado";
    const id = randomUUID();
    const r = await supabase.from("dias_parados").insert({
      id,
      turma_id: global ? null : p.turmaId,
      data: p.data,
      ta_inicial: taInicial,
      tempos,
      tipo_parada_id: p.tipoParadaId,
      motivo: p.motivo,
      prevista: p.prevista,
    } as never);
    erro = r.error as ErroDoBanco | null;
    const { data: lido } = await supabase
      .from("dias_parados")
      .select("codigo")
      .eq("id", id)
      .maybeSingle();
    codigo = (lido?.codigo as string | undefined) ?? id;
  }

  if (erro) {
    if (erro.code === "42501")
      return {
        ok: false,
        erro: !global
          ? SEM_PERMISSAO_TURMA
          : sigla === "FR"
            ? FERIADO_E_DO_CALENDARIO
            : SEM_PERMISSAO_GLOBAL,
      };
    return { ok: false, erro: traduzirRecusa(erro) };
  }
  revalidar();
  return { ok: true, destino, codigo };
}

const TABELA_DO_DESTINO = {
  feriado: "feriados",
  dia_parado: "dias_parados",
  atividade: "atividades_nao_letivas",
} as const;

export async function desfazerParada(
  entrada: unknown,
): Promise<{ readonly ok: true } | { readonly ok: false; readonly erro: string }> {
  const conferido = esquemaDeDesfazerParada.safeParse(entrada);
  if (!conferido.success) return { ok: false, erro: "Dados inválidos." };
  const { destino, codigo } = conferido.data;
  const supabase = await criarClienteDeServidor();
  let daTurma = false;
  /*
   * D-COR-5: desfazer a parada DA TURMA também é gravar nela; a global segue (como em `pararDia`). O feriado é do
   * calendário e não tem turma.
   */
  if (destino !== "feriado") {
    const { data: alvo, error: erroDoAlvo } = await supabase
      .from(TABELA_DO_DESTINO[destino] as "dias_parados")
      .select("turma_id, data")
      .eq("codigo", codigo)
      .maybeSingle();
    if (erroDoAlvo) return { ok: false, erro: traduzirRecusa(erroDoAlvo as ErroDoBanco) };
    const lido = alvo as { turma_id: string | null; data: string } | null;
    if (lido !== null && lido.turma_id !== null) {
      daTurma = true;
      const arquivada = await recusaSeTurmaArquivada(supabase, lido.turma_id);
      if (arquivada) return { ok: false, erro: arquivada };
      /* TC-020: a parada DA TURMA em semana publicada não se desfaz, como não se grava. */
      const publicada = await recusaSeSemanaPublicada(supabase, lido.turma_id, lido.data);
      if (publicada !== null) return { ok: false, erro: publicada };
    }
  }
  const { data, error } = await supabase
    .from(TABELA_DO_DESTINO[destino] as "dias_parados")
    .update({ status: "inativo" } as never)
    .eq("codigo", codigo)
    .select("codigo");
  if (error) return { ok: false, erro: traduzirRecusa(error as ErroDoBanco) };
  if (!data || data.length === 0) {
    /*
     * Spec 044, item 2: quem não edita o calendário desfaz a LICENÇA de todas as turmas pela função do banco, que só inativa.
     * Sem a migration a função não existe (`PGRST202`) e a resposta é a de antes.
     */
    const semPermissao = "O seu perfil não pode desfazer esta licença.";
    if (daTurma) return { ok: false, erro: semPermissao };
    const r = await supabase.rpc("desfazer_licenca_de_todas", {
      p_destino: destino,
      p_codigo: codigo,
    });
    if (r.error)
      return {
        ok: false,
        erro: r.error.code === "P0002" ? traduzirRecusa(r.error as ErroDoBanco) : semPermissao,
      };
  }
  revalidar();
  return { ok: true };
}
