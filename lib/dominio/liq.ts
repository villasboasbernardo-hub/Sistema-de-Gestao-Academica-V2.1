/**
 * A LIQ (Lista de Instrutores Qualificados) por trimestre — spec 048, US1 e US2 (NORMHIDRO nº 30-23, item 3.2 e Anexo A).
 *
 * `RN-LIQ-01` — o trimestre.
 * > *"Trimestre civil (1º jan–mar … 4º out–dez), como no modelo real ("01/07/2026 a 30/09/2026")."* — spec 048, Assumptions
 *
 * `RN-LIQ-02` — o tempo no setor.
 * > *"Tempo no setor **derivado** da data de assunção, nunca digitado."* — spec 048, `FR-003`
 *
 * `RN-LIQ-03` — a carga horária da seção 1.
 * > *"A coluna Carga Horária do modelo real é do trimestre, não do ano"* — spec 048, Achados; *"Sempre **derivada**, nunca
 * > digitada"* — `FR-004`. ⚠️ **PREVISTA, e não executada** (Q1, adotada por padrão): a LIQ é emitida no começo do
 * > trimestre e *"vigorará"* nele — o executado do trimestre sairia zero para todos.
 *
 * `RN-LIQ-04` — a seção 1.
 * > *"Seção 1 MUST listar todo instrutor ativo com pelo menos uma habilitação ativa (`instrutor_disciplina`), ordenado por
 * > antiguidade (RN-ANT-01, desempate pela antiguidade declarada)."* — `FR-003`; *"Seção 1, coluna Obs: **sempre
 * > vazia**"* — `FR-005` (LIQ-2, regra 11 do `CLAUDE.md`).
 *
 * `RN-LIQ-05` — a seção 2 e as pendências.
 * > *"Seção 2 MUST listar, por curso/turma ativa cujo período cruza o trimestre, cada disciplina de `turma_disciplina` cujo
 * > período cruza o trimestre, com o período **recortado ao trimestre** em formato naval (`01JUL a 17JUL`), os instrutores
 * > de `turma_disciplina_instrutor` (posto/graduação + nome; civil com "Prof.") e a OM de cada um. Sufixo de turma (T1/T2)
 * > só quando o curso tiver mais de uma turma no ano."* — `FR-006`; *"A seleção de instrutor da seção 2 e da validação MUST
 * > vir de `turma_disciplina_instrutor`, nunca só de `instrutor_disciplina` (spec 034)."* — `FR-008`
 *
 * Função pura: nada de `supabase`, `next` nem `react` (regra 9 do `CLAUDE.md`).
 */
import { ordenarPorAntiguidade, type EscalaDeAntiguidade } from "@/lib/dominio/antiguidade";
import { ehMilitar } from "@/lib/dominio/militar-ou-civil";
import { compararCursos } from "@/lib/dominio/ordem-de-cursos";
import { postoComSigla } from "@/lib/dominio/sigla-do-instrutor";
import { dataNavalComAno, periodoNaval } from "@/lib/formato/data";

export const TRIMESTRES = [1, 2, 3, 4] as const;
export type Trimestre = (typeof TRIMESTRES)[number];

/** Um intervalo de datas `AAAA-MM-DD`, os dois dias inclusive. */
export type Periodo = { readonly inicio: string; readonly termino: string };

const ULTIMO_DIA = ["03-31", "06-30", "09-30", "12-31"] as const;

export function ehTrimestre(valor: number): valor is Trimestre {
  return (TRIMESTRES as readonly number[]).includes(valor);
}

/** `RN-LIQ-01` — o primeiro e o último dia do trimestre civil. */
export function periodoDoTrimestre(ano: number, trimestre: Trimestre): Periodo {
  const mesInicial = String((trimestre - 1) * 3 + 1).padStart(2, "0");
  return { inicio: `${ano}-${mesInicial}-01`, termino: `${ano}-${ULTIMO_DIA[trimestre - 1]}` };
}

/** `RN-LIQ-01` — o trimestre de uma data `AAAA-MM-DD`. */
export function trimestreDaData(iso: string): Trimestre {
  const mes = Number(/^\d{4}-(\d{2})/.exec(iso)?.[1] ?? "1");
  const t = Math.floor((mes - 1) / 3) + 1;
  return ehTrimestre(t) ? t : 1;
}

/**
 * O número do ofício do cabeçalho (`Anexo do Of nº 66/2026, do CIAARA.`) — digitado na prévia, só para o papel, nunca
 * gravado (spec 048, Assumptions). ⚠️ Ele vai para o `content` da margem da página impressa: só fica o que um número de
 * ofício tem (letra, algarismo, `/`, `.`, `-`, `º`, espaço), até 20 caracteres. Vazio vira a linha para preencher à mão.
 */
export function numeroDoOficio(digitado: string, ano: number): string {
  const limpo = digitado
    .replace(/[^\p{L}\p{N}º°/.\- ]/gu, "")
    .trim()
    .slice(0, 20)
    .trim();
  return limpo === "" ? `____/${ano}` : limpo;
}

/** O trimestre que a tela abre: o de hoje no ano de hoje; o 1º em qualquer outro ano. */
export function trimestrePadrao(ano: number, hoje: string): Trimestre {
  return hoje.startsWith(`${ano}-`) ? trimestreDaData(hoje) : 1;
}

/**
 * `RN-LIQ-05` — o pedaço do período que cai dentro do recorte, ou `null` quando não cruza (ou falta data).
 * ⚠️ Comparação de texto: `AAAA-MM-DD` ordena como data.
 */
export function recortarAoPeriodo(
  inicio: string | null,
  termino: string | null,
  recorte: Periodo,
): Periodo | null {
  if (!inicio || !termino) return null;
  const de = inicio > recorte.inicio ? inicio : recorte.inicio;
  const ate = termino < recorte.termino ? termino : recorte.termino;
  return de <= ate ? { inicio: de, termino: ate } : null;
}

function emDias(iso: string): number {
  const [a, m, d] = iso.split("-").map(Number) as [number, number, number];
  return Date.UTC(a, m - 1, d) / 86_400_000;
}

/** Dias corridos de `inicio` a `termino`, os dois inclusive. */
function diasDe(periodo: Periodo): number {
  return emDias(periodo.termino) - emDias(periodo.inicio) + 1;
}

/** `RN-LIQ-02` — anos e meses completos entre a assunção e a referência. Sem assunção, vazio. */
export function tempoNoSetor(assuncao: string | null, referencia: string): string {
  const de = /^(\d{4})-(\d{2})-(\d{2})$/.exec(assuncao ?? "");
  const ate = /^(\d{4})-(\d{2})-(\d{2})$/.exec(referencia);
  if (!de || !ate) return "";
  let meses = (Number(ate[1]) - Number(de[1])) * 12 + (Number(ate[2]) - Number(de[2]));
  if (Number(ate[3]) < Number(de[3])) meses -= 1;
  if (meses < 1) return "menos de 1 mês";
  const anos = Math.floor(meses / 12);
  const resto = meses % 12;
  const partes = [
    anos > 0 ? `${anos} ${anos === 1 ? "ano" : "anos"}` : "",
    resto > 0 ? `${resto} ${resto === 1 ? "mês" : "meses"}` : "",
  ].filter((p) => p !== "");
  return partes.join(" e ");
}

/** Uma designação com a carga prevista dela (`vw_instrutor_carga_prevista`) e o período da disciplina na turma. */
export type AtribuicaoPrevista = {
  readonly instrutorId: string;
  readonly tempos: number;
  readonly inicio: string | null;
  readonly termino: string | null;
};

/**
 * `RN-LIQ-03` — a carga prevista de cada instrutor no trimestre: cada designação contribui com os tempos dela na proporção
 * dos dias do período da disciplina que caem no trimestre. Arredondada ao tempo inteiro, por instrutor.
 * ⚠️ Designação sem período não entra: é pendência da LIQ (US2), e um número inventado aqui a esconderia.
 */
export function cargaPrevistaNoTrimestre(
  atribuicoes: readonly AtribuicaoPrevista[],
  trimestre: Periodo,
): ReadonlyMap<string, number> {
  const somas = new Map<string, number>();
  for (const a of atribuicoes) {
    if (!a.inicio || !a.termino || !(a.tempos > 0)) continue;
    const dentro = recortarAoPeriodo(a.inicio, a.termino, trimestre);
    if (!dentro) continue;
    const parte = (a.tempos * diasDe(dentro)) / diasDe({ inicio: a.inicio, termino: a.termino });
    somas.set(a.instrutorId, (somas.get(a.instrutorId) ?? 0) + parte);
  }
  return new Map([...somas].map(([id, v]) => [id, Math.round(v)]));
}

/** O instrutor como a LIQ o lê de `vw_instrutores`. */
export type InstrutorDaLiq = {
  readonly id: string;
  readonly codigo: string;
  readonly pg: string;
  readonly especialidade: string | null;
  readonly nomeCompleto: string;
  readonly om: string | null;
  readonly depDivisao: string | null;
  readonly assuncao: string | null;
  readonly formacao: string | null;
  readonly antiguidadeDeclarada: number | null;
  readonly ativo: boolean;
};

/** O posto da coluna P/G: o do militar com a sigla (`CF (T)`, `SO-HN`); o civil é «Prof.» (spec 048, `FR-006`). */
function postoNaLiq(pg: string, especialidade: string | null): string {
  return ehMilitar(pg) ? postoComSigla(pg, especialidade) : "Prof.";
}

/** O nome do instrutor na seção 2: `CF (T) NOME COMPLETO`, ou `Prof. NOME COMPLETO` para o civil — como no modelo real. */
export function rotuloDoInstrutorNaLiq(i: {
  readonly pg: string;
  readonly especialidade: string | null;
  readonly nomeCompleto: string;
}): string {
  return [postoNaLiq(i.pg, i.especialidade), i.nomeCompleto.trim().toLocaleUpperCase("pt-BR")]
    .filter((p) => p !== "")
    .join(" ");
}

/** Uma linha da seção 1, com as oito colunas do modelo (o tempo no setor vai na mesma célula da assunção). */
export type LinhaDosHabilitados = {
  readonly codigo: string;
  readonly pg: string;
  readonly nome: string;
  readonly omDivisao: string;
  readonly assuncao: string;
  readonly tempoNoSetor: string;
  readonly formacao: string;
  readonly disciplinas: string;
  readonly carga: string;
  /** ⚠️ SEMPRE vazia (LIQ-2, regra 11): o impedimento é escrito à mão depois de impresso. */
  readonly obs: "";
};

/**
 * `RN-LIQ-04` — a seção 1: o instrutor ativo com pelo menos uma habilitação, em antiguidade.
 * `habilitadas` traz, por instrutor, as disciplinas já agrupadas por curso e nome (spec 043), no texto `Nome (SIGLA)`.
 */
export function linhasDosHabilitados(entrada: {
  readonly instrutores: readonly InstrutorDaLiq[];
  readonly habilitadas: ReadonlyMap<string, readonly string[]>;
  readonly carga: ReadonlyMap<string, number>;
  readonly escala: EscalaDeAntiguidade;
  /** A data contra a qual se conta o tempo no setor — o início do trimestre. */
  readonly referencia: string;
}): LinhaDosHabilitados[] {
  const elegiveis = entrada.instrutores.filter(
    (i) => i.ativo && (entrada.habilitadas.get(i.id)?.length ?? 0) > 0,
  );
  const { ordenados } = ordenarPorAntiguidade(elegiveis, entrada.escala);
  return ordenados.map((i) => ({
    codigo: i.codigo,
    pg: postoNaLiq(i.pg, i.especialidade),
    nome: i.nomeCompleto.trim().toLocaleUpperCase("pt-BR"),
    omDivisao: [i.om, i.depDivisao].filter((p) => p && p.trim() !== "").join(" / "),
    assuncao: dataNavalComAno(i.assuncao),
    tempoNoSetor: tempoNoSetor(i.assuncao, entrada.referencia),
    formacao: i.formacao?.trim() ?? "",
    disciplinas: (entrada.habilitadas.get(i.id) ?? []).join("; "),
    carga: `${entrada.carga.get(i.id) ?? 0} HA`,
    obs: "",
  }));
}

/** A turma como a LIQ a lê. */
export type TurmaDaLiq = {
  readonly id: string;
  readonly codigo: string;
  readonly cursoCodigo: string;
  readonly cursoClassificacao: string | null;
  /** O rótulo da turma no curso (`T2`), ou `null`. */
  readonly rotulo: string | null;
  readonly ano: number;
  readonly status: string;
  readonly arquivada: boolean;
  readonly inicio: string | null;
  readonly termino: string | null;
};

/** Uma linha de `turma_disciplina`: a disciplina e o período previsto dela na turma. */
export type LinhaDaTurmaNaLiq = {
  readonly id: string;
  readonly turmaId: string;
  readonly disciplina: string;
  readonly inicio: string | null;
  readonly termino: string | null;
};

/** Uma linha de `turma_disciplina_instrutor`: quem foi SELECIONADO na turma. */
export type DesignacaoNaLiq = { readonly linhaId: string; readonly instrutorId: string };

/**
 * Turma cancelada fica fora da seção 2, das pendências e da OS. ⚠️ A ARQUIVADA CONTA (agente de fluxo, 17/12/2026,
 * FX-102 e FX-103): arquivar é o fim normal da turma concluída, e tirá-la apagava do trimestre passado as aulas que
 * aconteceram (em 2026, de 110 a 439 aulas por trimestre). As pendências dela também contam, marcadas `arquivada`: sem
 * isso, a LIQ com dezenas de «a definir» dizia «0 pendências» e saía como final (crítico, 18/12/2026, TC-001).
 */
function turmaConta(t: TurmaDaLiq): boolean {
  return t.status !== "cancelada";
}

/**
 * Q3 da spec 048 (recomendação adotada): **pendência é alerta, não bloqueio** — a LIQ sai como MINUTA, e cada lugar sem
 * período ou sem instrutor selecionado sai com esta marca, para a pessoa ver no papel o que falta.
 */
export const A_DEFINIR = "a definir";

/** O instrutor numa célula da seção 2. */
export type SelecionadoNaLiq = { readonly rotulo: string; readonly om: string };

export type LinhaDosSelecionados = {
  readonly disciplina: string;
  readonly periodo: string;
  readonly instrutores: readonly SelecionadoNaLiq[];
};

/** Um grupo da seção 2: o curso (com o sufixo da turma quando ele tem mais de uma no ano) e as disciplinas dele. */
export type GrupoDosSelecionados = {
  readonly curso: string;
  readonly linhas: readonly LinhaDosSelecionados[];
};

/** O rótulo do grupo: a sigla, e o sufixo só quando o curso tem mais de uma turma (que conta) no mesmo ano. */
function rotuloDoGrupo(t: TurmaDaLiq, turmas: readonly TurmaDaLiq[]): string {
  const doAno = turmas.filter(
    (o) => turmaConta(o) && o.cursoCodigo === t.cursoCodigo && o.ano === t.ano,
  );
  if (doAno.length <= 1) return t.cursoCodigo;
  return `${t.cursoCodigo} ${t.rotulo?.trim() || t.codigo}`;
}

/**
 * `RN-LIQ-05` — a seção 2: por curso/turma, cada disciplina que cruza o trimestre, com quem foi selecionado na turma.
 * ⚠️ Com pendência a linha NÃO some (Q3, minuta): sem instrutor selecionado sai «a definir» no instrutor; sem período,
 *    em turma que cruza o trimestre, sai «a definir» no período, depois das datadas.
 */
export function secaoDosSelecionados(entrada: {
  readonly turmas: readonly TurmaDaLiq[];
  readonly linhas: readonly LinhaDaTurmaNaLiq[];
  readonly designacoes: readonly DesignacaoNaLiq[];
  readonly instrutores: readonly InstrutorDaLiq[];
  readonly escala: EscalaDeAntiguidade;
  readonly periodo: Periodo;
}): GrupoDosSelecionados[] {
  const porId = new Map(entrada.instrutores.map((i) => [i.id, i]));
  const selecionados = new Map<string, InstrutorDaLiq[]>();
  for (const d of entrada.designacoes) {
    const quem = porId.get(d.instrutorId);
    if (!quem) continue;
    const lista = selecionados.get(d.linhaId) ?? [];
    if (!lista.some((x) => x.id === quem.id)) lista.push(quem);
    selecionados.set(d.linhaId, lista);
  }

  const turmas = entrada.turmas
    .filter(turmaConta)
    .sort(
      (a, b) =>
        compararCursos(
          { codigo: a.cursoCodigo, classificacao: a.cursoClassificacao },
          { codigo: b.cursoCodigo, classificacao: b.cursoClassificacao },
        ) || a.codigo.localeCompare(b.codigo, "pt-BR"),
    );

  return turmas.flatMap((t) => {
    const linhas = entrada.linhas
      .filter((l) => l.turmaId === t.id)
      .flatMap((l): { l: LinhaDaTurmaNaLiq; recorte: Periodo | null; quem: InstrutorDaLiq[] }[] => {
        const quem = selecionados.get(l.id) ?? [];
        /* Sem período: entra (como «a definir») quando a TURMA cruza o trimestre — a mesma regra da pendência. */
        if (!l.inicio || !l.termino)
          return recortarAoPeriodo(t.inicio, t.termino, entrada.periodo)
            ? [{ l, recorte: null, quem }]
            : [];
        const recorte = recortarAoPeriodo(l.inicio, l.termino, entrada.periodo);
        return recorte ? [{ l, recorte, quem }] : [];
      })
      .sort(
        (a, b) =>
          (a.recorte?.inicio ?? "9999").localeCompare(b.recorte?.inicio ?? "9999") ||
          a.l.disciplina.localeCompare(b.l.disciplina, "pt-BR"),
      )
      .map(({ l, recorte, quem }) => ({
        disciplina: l.disciplina.trim().toLocaleUpperCase("pt-BR"),
        periodo: recorte ? periodoNaval(recorte) : A_DEFINIR,
        instrutores:
          quem.length === 0
            ? [{ rotulo: A_DEFINIR, om: "" }]
            : ordenarPorAntiguidade(quem, entrada.escala).ordenados.map((i) => ({
                rotulo: rotuloDoInstrutorNaLiq(i),
                om: i.om?.trim() ?? "",
              })),
      }));
    return linhas.length > 0 ? [{ curso: rotuloDoGrupo(t, entrada.turmas), linhas }] : [];
  });
}

export type PendenciaDaLiq = {
  readonly tipo: "sem_periodo" | "sem_instrutor";
  readonly turmaCodigo: string;
  readonly curso: string;
  readonly disciplina: string;
  /** A turma já está arquivada: conta para a minuta, e a tela não oferece a correção. */
  readonly arquivada: boolean;
};

/** A LIQ sai como MINUTA enquanto houver um lugar «a definir» no próprio papel: a faixa nunca discorda das linhas. */
export function saiComoMinuta(grupos: readonly GrupoDosSelecionados[]): boolean {
  return grupos.some((g) =>
    g.linhas.some(
      (l) => l.periodo === A_DEFINIR || l.instrutores.some((i) => i.rotulo === A_DEFINIR),
    ),
  );
}

/**
 * `RN-LIQ-05` (US2) — todas as pendências do trimestre de uma vez: disciplina sem período, em turma cujo período cruza o
 * trimestre; e disciplina cujo período cruza o trimestre sem ninguém SELECIONADO na turma — mesmo com habilitados.
 * ⚠️ Turma sem datas não se sabe se cruza: não gera pendência de período (o aviso de turma sem data é de outra tela).
 */
export function pendenciasDaLiq(entrada: {
  readonly turmas: readonly TurmaDaLiq[];
  readonly linhas: readonly LinhaDaTurmaNaLiq[];
  readonly designacoes: readonly DesignacaoNaLiq[];
  readonly periodo: Periodo;
}): PendenciaDaLiq[] {
  const comSelecionado = new Set(entrada.designacoes.map((d) => d.linhaId));
  const turmas = new Map(entrada.turmas.filter(turmaConta).map((t) => [t.id, t]));
  const pendencias: PendenciaDaLiq[] = [];
  for (const l of entrada.linhas) {
    const t = turmas.get(l.turmaId);
    if (!t) continue;
    const base = {
      turmaCodigo: t.codigo,
      curso: t.cursoCodigo,
      disciplina: l.disciplina,
      arquivada: t.arquivada,
    };
    if (!l.inicio || !l.termino) {
      if (recortarAoPeriodo(t.inicio, t.termino, entrada.periodo))
        pendencias.push({ tipo: "sem_periodo", ...base });
      continue;
    }
    if (recortarAoPeriodo(l.inicio, l.termino, entrada.periodo) && !comSelecionado.has(l.id))
      pendencias.push({ tipo: "sem_instrutor", ...base });
  }
  return pendencias.sort(
    (a, b) =>
      (a.tipo === b.tipo ? 0 : a.tipo === "sem_periodo" ? -1 : 1) ||
      a.turmaCodigo.localeCompare(b.turmaCodigo, "pt-BR") ||
      a.disciplina.localeCompare(b.disciplina, "pt-BR"),
  );
}
