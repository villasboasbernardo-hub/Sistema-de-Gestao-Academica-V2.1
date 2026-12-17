/**
 * RA-2, RA-3 e RA-5 (Bloco 18, spec 033) — as AEC PREVISTAS do currículo, na turma: a cumprir, em andamento, cumprida.
 *
 * > *"RA-2 AEC previstas pertencem ao CURRÍCULO (RC-1): nome, tipo, TA previstos, disciplina opcional, obrigatória
 * > sim/não. RA-3 A turma herda as AEC previstas do seu currículo como 'a cumprir'. Palestra fora do currículo entra sem
 * > vínculo e CONTA no limite de AEC do currículo (limite é de tempo, não de conteúdo). RA-5 Palestra prevista fica
 * > CUMPRIDA por lançamento vinculado no DSA (data, palestrante, local vêm do lançamento) OU marcada à mão pelo trio
 * > (…) com justificativa obrigatória e trilha."* — Bernardo Villas Boas, 03/11/2026
 *
 * ⚠️ **CUMPRIDA PELOS TA** (D-7 da spec 033): os lançamentos vinculados (salvos e ativos — quem chama só passa esses,
 *    RP-8) somam os TA previstos; com parte, **em andamento**; sem TA previsto («não definido», nunca zero), ao primeiro
 *    lançamento. A marcação à mão mais recente («cumprida») vence; «a_cumprir» a desfaz.
 * ⚠️ **PLANEJADA ANTES DE CUMPRIDA** (Bloco 30, spec 046, item 6, pedido de 16/12/2026): o lançamento em data futura não
 *    cumpre; ele deixa a prevista **planejada** (com data, quem faz e onde) e só cumpre quando o tempo dele passa
 *    (`realizado`, de `ja-ocorreu.ts`). Saiu do DSA, volta a «a cumprir».
 * ⚠️ **NADA SE COPIA PARA A TURMA**: a lista é a do currículo da turma, lida na hora (RA-3).
 * ⚠️ **A AVULSA NÃO ENTRA AQUI**: a palestra sem vínculo é listada por quem chama e já conta no limite pela categoria
 *    (a view soma por `categoria_normativa`) — contá-la de novo seria a dupla contagem que a RA-3 proíbe.
 *
 * Função pura: nada de `supabase`, `next` nem `react` (imposto por ESLint).
 */
import {
  historicoPorAlvo,
  marcadaAMao,
  type MarcacaoDeAtividade,
  type MarcacaoNoHistorico,
} from "./marcacoes";

export type AecPrevista = {
  readonly id: string;
  readonly codigo: string;
  readonly nome: string;
  readonly tipoValor: string;
  readonly tipoRotulo: string;
  /** Nulo = o currículo não diz («não definido»). */
  readonly taPrevistos: number | null;
  readonly disciplina: {
    readonly id: string;
    readonly codigo: string;
    readonly nome: string;
  } | null;
  readonly obrigatoria: boolean;
  readonly ordem: number;
  /** A ligação com o PROENS do ano (spec 046, item 9); ausente quando o PROENS não a cita. */
  readonly proens?: PrevistaNoProens;
};

export type PrevistaNoProens = {
  /** `true`: só o PROENS a prevê, e vale só para esta turma. `false`: é do currículo, e o PROENS dá a época. */
  readonly soDoProens: boolean;
  /** A época do PROENS; nula quando ele só diz «ao longo do ano». */
  readonly epoca: { readonly inicio: string; readonly fim: string } | null;
};

/**
 * As previstas de UMA turma: as do currículo dela, com a época do PROENS, e as que só o PROENS prevê ligadas a ELA. A do
 * PROENS de outra turma do mesmo currículo fica de fora (por isso `idsSoDoProens` traz todas, e não só as ligadas).
 */
export function previstasDaTurma(
  doCurriculo: readonly AecPrevista[],
  idsSoDoProens: ReadonlySet<string>,
  ligadas: ReadonlyMap<string, PrevistaNoProens>,
): readonly AecPrevista[] {
  return doCurriculo.flatMap((p) => {
    const proens = ligadas.get(p.id);
    if (proens !== undefined) return [{ ...p, proens }];
    return idsSoDoProens.has(p.id) ? [] : [p];
  });
}

/** Um lançamento SALVO e ATIVO vinculado a uma AEC prevista. */
export type LancamentoVinculado = {
  readonly codigo: string;
  readonly alvoId: string;
  readonly data: string;
  readonly ta: number;
  /** «Nome (OM)», o instrutor, ou nulo. */
  readonly responsavel: string | null;
  readonly local: string | null;
  /** O tempo dele já passou (`jaOcorreu`)? Em data futura, o lançamento só planeja. */
  readonly realizado: boolean;
};

export type SituacaoDaPrevista =
  "a_cumprir" | "planejada" | "em_andamento" | "cumprida" | "cumprida_a_mao";

export const ROTULO_DA_SITUACAO_DA_PREVISTA: Readonly<Record<SituacaoDaPrevista, string>> = {
  a_cumprir: "A cumprir",
  planejada: "Planejada",
  em_andamento: "Em andamento",
  cumprida: "Cumprida",
  cumprida_a_mao: "Cumprida (à mão)",
};

export function ehCumprida(situacao: SituacaoDaPrevista): boolean {
  return situacao === "cumprida" || situacao === "cumprida_a_mao";
}

/** A situação de UMA AEC prevista. */
export function situacaoDaPrevista(entrada: {
  readonly taPrevistos: number | null;
  /** Os TA e os lançamentos cujo tempo já passou. */
  readonly taRealizados: number;
  readonly realizados: number;
  /** Todos os vinculados, com os de data futura. */
  readonly lancamentos: number;
  readonly marcacao: MarcacaoNoHistorico | null;
}): SituacaoDaPrevista {
  if (entrada.marcacao !== null) return "cumprida_a_mao";
  if (entrada.lancamentos === 0) return "a_cumprir";
  if (entrada.realizados === 0) return "planejada";
  if (entrada.taPrevistos === null) return "cumprida";
  return entrada.taRealizados >= entrada.taPrevistos ? "cumprida" : "em_andamento";
}

/**
 * A obrigatória que ainda pede providência: nem cumprida, nem inteira no DSA. A que já está toda programada não é
 * pendência de ninguém (o aviso da RA-8 pede para pôr no DSA, e ela já está lá).
 */
export function obrigatoriaPendente(l: {
  readonly obrigatoria: boolean;
  readonly situacao: SituacaoDaPrevista;
  readonly taPrevistos: number | null;
  readonly taLancados: number;
  readonly lancamentos: readonly unknown[];
}): boolean {
  if (!l.obrigatoria || ehCumprida(l.situacao) || l.lancamentos.length === 0) {
    return l.obrigatoria && !ehCumprida(l.situacao);
  }
  return l.taPrevistos !== null && l.taLancados < l.taPrevistos;
}

export type LinhaDaPrevista = AecPrevista & {
  readonly situacao: SituacaoDaPrevista;
  /** Os TA no DSA, com os de data futura. */
  readonly taLancados: number;
  /** Só os TA cujo tempo já passou. */
  readonly taRealizados: number;
  readonly lancamentos: readonly LancamentoVinculado[];
  readonly primeiraData: string | null;
  readonly ultimaData: string | null;
  readonly responsaveis: readonly string[];
  readonly locais: readonly string[];
  readonly historico: readonly MarcacaoNoHistorico[];
  /** A marcação à mão que vale, com a data informada (quando houver). */
  readonly marcacao: MarcacaoNoHistorico | null;
};

export type QuadroDasPrevistas = {
  readonly linhas: readonly LinhaDaPrevista[];
  readonly total: number;
  readonly cumpridas: number;
  /** As obrigatórias que ainda pedem providência (RA-8, `obrigatoriaPendente`). */
  readonly obrigatoriasPendentes: readonly LinhaDaPrevista[];
  /** Σ TA previstos das que têm número; as sem número são nomeadas à parte (RN-DEG-01). */
  readonly taPrevistos: number;
  readonly semTaPrevisto: readonly string[];
};

function unicos(valores: readonly (string | null)[]): string[] {
  return [...new Set(valores.filter((v): v is string => v !== null && v.trim() !== ""))];
}

/** O quadro das AEC previstas de UMA turma, na ordem do currículo. */
export function quadroDasPrevistas(entrada: {
  readonly previstas: readonly AecPrevista[];
  readonly lancamentos: readonly LancamentoVinculado[];
  readonly marcacoes: readonly MarcacaoDeAtividade[];
}): QuadroDasPrevistas {
  const historicos = historicoPorAlvo(entrada.marcacoes, (m) => m.atividadePrevistaId);
  const porAlvo = new Map<string, LancamentoVinculado[]>();
  for (const l of entrada.lancamentos) {
    const lista = porAlvo.get(l.alvoId) ?? [];
    lista.push(l);
    porAlvo.set(l.alvoId, lista);
  }
  const linhas = [...entrada.previstas]
    .sort((a, b) => a.ordem - b.ordem || a.nome.localeCompare(b.nome, "pt-BR"))
    .map((p): LinhaDaPrevista => {
      const lancamentos = [...(porAlvo.get(p.id) ?? [])].sort((a, b) =>
        a.data.localeCompare(b.data),
      );
      const taLancados = lancamentos.reduce((s, l) => s + l.ta, 0);
      const realizados = lancamentos.filter((l) => l.realizado);
      const taRealizados = realizados.reduce((s, l) => s + l.ta, 0);
      const historico = historicos.get(p.id) ?? [];
      const marcacao = marcadaAMao(historico);
      return {
        ...p,
        situacao: situacaoDaPrevista({
          taPrevistos: p.taPrevistos,
          taRealizados,
          realizados: realizados.length,
          lancamentos: lancamentos.length,
          marcacao,
        }),
        taLancados,
        taRealizados,
        lancamentos,
        primeiraData: lancamentos[0]?.data ?? marcacao?.dataRealizada ?? null,
        ultimaData: lancamentos.at(-1)?.data ?? marcacao?.dataRealizada ?? null,
        responsaveis: unicos(lancamentos.map((l) => l.responsavel)),
        locais: unicos(lancamentos.map((l) => l.local)),
        historico,
        marcacao,
      };
    });
  return {
    linhas,
    total: linhas.length,
    cumpridas: linhas.filter((l) => ehCumprida(l.situacao)).length,
    obrigatoriasPendentes: linhas.filter(obrigatoriaPendente),
    taPrevistos: linhas.reduce((s, l) => s + (l.taPrevistos ?? 0), 0),
    semTaPrevisto: linhas.filter((l) => l.taPrevistos === null).map((l) => l.nome),
  };
}
