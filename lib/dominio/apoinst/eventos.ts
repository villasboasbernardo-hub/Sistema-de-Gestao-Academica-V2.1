/**
 * Spec 035 (Épico 7), terceira emenda de 08/12/2026 — D-E20: o catálogo anual das APOINST do PROENS e a situação de cada
 * evento a partir dos lançamentos do DSA.
 *
 * > *"Data planejada = mês (época) do PROENS; dia/período exato opcional, editável pelo Admin. (…) Situação: planejada /
 * > realizada (com as datas do DSA) / não realizada / cancelada; destaque realizada fora da época prevista."* — Bernardo
 * > Villas Boas, 08/12/2026, item 4
 *
 * ⚠️ **A SITUAÇÃO É DERIVADA, NUNCA GRAVADA**: só «cancelada» e «não realizada» são marcadas à mão (com justificativa);
 *    «realizada» é ter lançamento salvo vinculado, e «planejada» é o resto. O «hoje» vem de quem chama.
 * ⚠️ **A FAIXA PLANEJADA** é o dia exato quando há, senão a época (1º dia do mês inicial ao último do mês final).
 * ⚠️ **«FORA DA ÉPOCA»**: o lançamento vinculado com data fora da faixa planejada — destaque, nunca recusa (`RN-DEG-02`).
 *
 * Função pura: nada de `supabase`, `next` nem `react` (imposto por ESLint).
 */

export const SITUACOES_DO_EVENTO = [
  "planejada",
  "realizada",
  "nao_realizada",
  "cancelada",
] as const;
export type SituacaoDoEvento = (typeof SITUACOES_DO_EVENTO)[number];

export const ROTULO_DA_SITUACAO_DO_EVENTO: Readonly<Record<SituacaoDoEvento, string>> = {
  planejada: "Planejada",
  realizada: "Realizada",
  nao_realizada: "Não realizada",
  cancelada: "Cancelada",
};

export const TIPOS_DO_EVENTO = ["evento", "apoio_diverso"] as const;
export type TipoDoEvento = (typeof TIPOS_DO_EVENTO)[number];

export const ROTULO_DO_TIPO: Readonly<Record<TipoDoEvento, string>> = {
  evento: "Evento operativo",
  apoio_diverso: "Apoio diverso",
};

const MESES_DO_PROENS: Readonly<Record<string, number>> = {
  JAN: 1,
  FEV: 2,
  MAR: 3,
  ABR: 4,
  MAI: 5,
  JUN: 6,
  JUL: 7,
  AGO: 8,
  SET: 9,
  OUT: 10,
  NOV: 11,
  DEZ: 12,
};

const dois = (n: number) => String(n).padStart(2, "0");
const ultimoDia = (ano: number, mes: number) => new Date(Date.UTC(ano, mes, 0)).getUTCDate();

/**
 * A época como o PROENS escreve («NOV», «NOV a DEZ», «AGO ou SET», «JAN a NOV») → o 1º dia do mês inicial e o último do
 * mês final. `null` quando o texto não traz mês (a tela diz «época a definir»).
 */
export function faixaDaEpoca(
  ano: number,
  texto: string,
): { readonly inicio: string; readonly fim: string } | null {
  const meses = texto
    .toUpperCase()
    .split(/\s+(?:A|OU|E)\s+|\s*[-–/]\s*/)
    .map((t) => MESES_DO_PROENS[t.trim().slice(0, 3)])
    .filter((m): m is number => m !== undefined);
  if (meses.length === 0) return null;
  const de = Math.min(...meses);
  const ate = Math.max(...meses);
  return {
    inicio: `${ano}-${dois(de)}-01`,
    fim: `${ano}-${dois(ate)}-${dois(ultimoDia(ano, ate))}`,
  };
}

export type EventoDoCatalogo = {
  readonly id: string;
  readonly codigo: string;
  readonly ano: number;
  readonly numero: number;
  readonly tipo: TipoDoEvento;
  readonly comissao: string;
  readonly atividade: string;
  readonly cursoProens: string | null;
  readonly epocaTexto: string;
  readonly epocaInicio: string;
  readonly epocaFim: string;
  readonly dias: number | null;
  readonly diasDeMar: number | null;
  readonly pernoite: boolean | null;
  readonly meios: string | null;
  readonly diretiva: string | null;
  readonly prioridade: number | null;
  readonly conjugadaCom: number | null;
  readonly observacoes: string | null;
  readonly inicioPlanejado: string | null;
  readonly fimPlanejado: string | null;
  readonly situacaoManual: "cancelada" | "nao_realizada" | null;
  readonly justificativa: string | null;
  readonly ativo: boolean;
  /** As turmas vinculadas (código e id), em ordem. */
  readonly turmas: readonly { readonly id: string; readonly codigo: string }[];
};

/** A execução lida da view, por evento × turma. */
export type ExecucaoDoEvento = {
  readonly eventoId: string;
  readonly turmaId: string;
  readonly lancamentos: number;
  readonly ta: number;
  readonly primeiraData: string;
  readonly ultimaData: string;
};

/** A faixa planejada do evento: o dia exato, senão a época. */
export function faixaPlanejada(
  e: Pick<EventoDoCatalogo, "inicioPlanejado" | "fimPlanejado" | "epocaInicio" | "epocaFim">,
): { readonly inicio: string; readonly fim: string; readonly exata: boolean } {
  if (e.inicioPlanejado && e.fimPlanejado)
    return { inicio: e.inicioPlanejado, fim: e.fimPlanejado, exata: true };
  return { inicio: e.epocaInicio, fim: e.epocaFim, exata: false };
}

export type LinhaDoEvento = EventoDoCatalogo & {
  readonly situacao: SituacaoDoEvento;
  readonly planejada: { readonly inicio: string; readonly fim: string; readonly exata: boolean };
  /** A faixa realizada (da primeira à última data dos lançamentos vinculados), ou `null`. */
  readonly realizada: { readonly inicio: string; readonly fim: string } | null;
  /** A data marcada no DSA para o evento que ainda não começou, ou `null`. */
  readonly programada: { readonly inicio: string; readonly fim: string } | null;
  readonly lancamentos: number;
  readonly ta: number;
  /** Há lançamento vinculado com data fora da faixa planejada. */
  readonly foraDaEpoca: boolean;
};

/**
 * Bloco 30 (spec 046, item 6): o lançamento em data futura só PLANEJA o evento; ele passa a realizado no dia seguinte ao
 * primeiro lançamento (a view entrega a data, não a hora).
 */
function jaComecou(x: ExecucaoDoEvento, hoje: string): boolean {
  return x.lancamentos > 0 && x.primeiraData < hoje.slice(0, 10);
}

/** A situação de UM evento, pela regra da D-E20. */
export function situacaoDoEvento(
  e: Pick<
    EventoDoCatalogo,
    "situacaoManual" | "epocaInicio" | "epocaFim" | "inicioPlanejado" | "fimPlanejado"
  >,
  execucoes: readonly ExecucaoDoEvento[],
  hoje: string,
): SituacaoDoEvento {
  if (e.situacaoManual === "cancelada") return "cancelada";
  if (execucoes.some((x) => jaComecou(x, hoje))) return "realizada";
  if (e.situacaoManual === "nao_realizada") return "nao_realizada";
  if (faixaPlanejada(e).fim < hoje.slice(0, 10)) return "nao_realizada";
  return "planejada";
}

/** As linhas do catálogo com a situação, a faixa realizada e o «fora da época», pelo nº. */
export function linhasDoCatalogo(entrada: {
  readonly eventos: readonly EventoDoCatalogo[];
  readonly execucoes: readonly ExecucaoDoEvento[];
  readonly hoje: string;
}): readonly LinhaDoEvento[] {
  const porEvento = new Map<string, ExecucaoDoEvento[]>();
  for (const x of entrada.execucoes) {
    const lista = porEvento.get(x.eventoId) ?? [];
    lista.push(x);
    porEvento.set(x.eventoId, lista);
  }
  return [...entrada.eventos]
    .sort((a, b) => a.tipo.localeCompare(b.tipo) || a.numero - b.numero)
    .map((e) => {
      const execucoes = porEvento.get(e.id) ?? [];
      const planejada = faixaPlanejada(e);
      const faixaDe = (xs: readonly ExecucaoDoEvento[]) => {
        const datas = xs.flatMap((x) => [x.primeiraData, x.ultimaData]).sort();
        return datas.length > 0
          ? { inicio: datas[0] as string, fim: datas.at(-1) as string }
          : null;
      };
      const noDsa = faixaDe(execucoes);
      const realizada = faixaDe(execucoes.filter((x) => jaComecou(x, entrada.hoje)));
      return {
        ...e,
        situacao: situacaoDoEvento(e, execucoes, entrada.hoje),
        planejada,
        realizada,
        programada: realizada === null ? noDsa : null,
        lancamentos: execucoes.reduce((s, x) => s + x.lancamentos, 0),
        ta: execucoes.reduce((s, x) => s + x.ta, 0),
        foraDaEpoca:
          noDsa !== null && (noDsa.inicio < planejada.inicio || noDsa.fim > planejada.fim),
      };
    });
}

export type FiltroDoCatalogo = {
  readonly curso: string;
  readonly meio: string;
  readonly situacao: string;
};

export function situacaoDoEventoValida(s: string): s is SituacaoDoEvento {
  return (SITUACOES_DO_EVENTO as readonly string[]).includes(s);
}

/** O filtro da tela: por curso (sigla, no texto do PROENS ou nas turmas), por meio (texto) e por situação. */
export function filtrarCatalogo(
  linhas: readonly LinhaDoEvento[],
  filtro: FiltroDoCatalogo,
): readonly LinhaDoEvento[] {
  const curso = filtro.curso.trim().toLowerCase();
  const meio = filtro.meio.trim().toLowerCase();
  return linhas.filter((l) => {
    if (
      curso !== "" &&
      !(l.cursoProens ?? "").toLowerCase().includes(curso) &&
      !l.turmas.some((t) => t.codigo.toLowerCase().includes(curso))
    )
      return false;
    if (meio !== "" && !(l.meios ?? "").toLowerCase().includes(meio)) return false;
    if (filtro.situacao !== "" && l.situacao !== filtro.situacao) return false;
    return true;
  });
}

/** As opções de curso e de meio que as linhas trazem (para os seletores). */
export function opcoesDoCatalogo(linhas: readonly LinhaDoEvento[]): {
  readonly cursos: readonly string[];
  readonly meios: readonly string[];
} {
  const cursos = new Set<string>();
  const meios = new Set<string>();
  for (const l of linhas) {
    for (const t of l.turmas) cursos.add(t.codigo.replace(/\s+(T\d\s+)?\d{4}$/, ""));
    for (const m of (l.meios ?? "").split("/")) {
      const limpo = m.replace(/^\s*\d+\s*/, "").trim();
      if (limpo) meios.add(limpo);
    }
  }
  return {
    cursos: [...cursos].sort((a, b) => a.localeCompare(b, "pt-BR")),
    meios: [...meios].sort((a, b) => a.localeCompare(b, "pt-BR")),
  };
}

/** As semanas (segundas-feiras) que uma faixa de datas toca, dentro das semanas da grade. */
export function semanasDaFaixa(
  semanas: readonly { readonly segunda: string; readonly dias: readonly string[] }[],
  faixa: { readonly inicio: string; readonly fim: string },
): readonly string[] {
  return semanas
    .filter((s) => {
      const ultimo = s.dias.at(-1) ?? s.segunda;
      return s.segunda <= faixa.fim && ultimo >= faixa.inicio;
    })
    .map((s) => s.segunda);
}
