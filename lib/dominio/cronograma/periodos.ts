/**
 * O período da disciplina na turma ↔ as semanas realçadas do cronograma previsto (spec 042, Bloco 26).
 *
 * > *"a data de início e término das disciplinas na página da turma tem que bater com a data do primeiro dia da semana em
 * > que a disciplina começa e o último dia da semana em que a disciplina termina, de acordo com as datas de início e término
 * > do curso, e vice-versa"* — pedido de Bernardo Villas Boas, 15/12/2026
 *
 * ⚠️ **SEMANA REALÇADA É CÉLULA GRAVADA, INCLUSIVE COM 0.** Sem célula = sem aula. O 0 é estado válido: a semana está no
 *    período e o operador ainda não digitou os tempos.
 * ⚠️ **NADA AQUI DISTRIBUI CARGA** (`RN-DIST-01`): a semana nasce com 0, e quem digita os tempos é a pessoa.
 * ⚠️ **A SEMANA É A ISO DE `semanas.ts`**: nenhuma conta de calendário nasce aqui além de «segunda + 4 dias».
 * ⚠️ **O CRONOGRAMA MANDA** (spec 044, item 3): toda escrita nele deixa a ficha batendo, sem botão.
 * ⚠️ O período começa no primeiro DIA ÚTIL da primeira semana (spec 044, item 6) e termina na sexta da última (D-2 da 042),
 *    como no cabeçalho da grade: o feriado só desloca o início.
 */
import { segundaDe, segundasDaJanela } from "./semanas";
import type { CelulaDoPrevisto, LinhaDoPrevisto } from "./tipos";

export type Periodo = { readonly inicio: string; readonly termino: string };

/** As datas como a ficha as guarda: qualquer uma pode faltar. */
export type PeriodoDaFicha = { readonly inicio: string | null; readonly termino: string | null };

type LinhaParaPeriodo = Pick<LinhaDoPrevisto, "id" | "tipo" | "linhaMaeId" | "disciplinaId">;

/** Nenhum dia sem expediente conhecido. */
const NENHUM: ReadonlySet<string> = new Set();

const sextaDe = (segunda: string): string => andar(segunda, 4);

function andar(data: string, dias: number): string {
  const [a, m, d] = data.split("-").map(Number);
  return new Date(Date.UTC(a ?? 1970, (m ?? 1) - 1, (d ?? 1) + dias)).toISOString().slice(0, 10);
}
/** O último dia (domingo) da semana anterior à da data, e o primeiro (segunda) da seguinte. */
const fimDaSemanaAnterior = (data: string) => andar(segundaDe(data) ?? data, -1);
const inicioDaSemanaSeguinte = (data: string) => andar(segundaDe(data) ?? data, 7);

/** As linhas do previsto que são da disciplina: a linha dela e os subitens (que podem não repetir a disciplina). */
export function linhasDaDisciplina<T extends LinhaParaPeriodo>(
  linhas: readonly T[],
  disciplinaId: string,
): readonly T[] {
  const maes = new Set(
    linhas
      .filter((l) => l.tipo === "disciplina" && l.disciplinaId === disciplinaId)
      .map((l) => l.id),
  );
  return linhas.filter(
    (l) =>
      maes.has(l.id) || (l.tipo === "subitem" && l.linhaMaeId !== null && maes.has(l.linhaMaeId)),
  );
}

/** As linhas em que se digita: a disciplina sem subitens, ou cada subitem dela. */
export function linhasEditaveis<T extends LinhaParaPeriodo>(
  daDisciplina: readonly T[],
): readonly T[] {
  return daDisciplina.filter((l) => !daDisciplina.some((s) => s.linhaMaeId === l.id));
}

/**
 * O primeiro dia útil de `inicio` até `termino`, na mesma semana. ⚠️ Semana inteira sem dia útil: fica o `inicio` (D-11 da
 * spec 044) — não há data melhor dentro dela, e passar para a semana seguinte faria o período não bater com as semanas.
 */
function primeiroDiaUtil(inicio: string, termino: string, feriados: ReadonlySet<string>): string {
  for (let dia = inicio; dia <= termino; dia = andar(dia, 1)) if (!feriados.has(dia)) return dia;
  return inicio;
}

/**
 * Cronograma → turma: da primeira à última semana realçada, limitado às datas da turma. `null` quando não há semana
 * realçada dentro das datas da turma — e aí o período da ficha não é tocado.
 * `feriados`: as datas de dia inteiro do calendário que alcançam a turma; só o início as pula (spec 044, item 6).
 */
export function periodoDasSemanas(
  segundas: Iterable<string>,
  turma: PeriodoDaFicha,
  feriados: ReadonlySet<string> = NENHUM,
): Periodo | null {
  const dentro = [...new Set(segundas)]
    .map((s) => {
      const sexta = sextaDe(s);
      return {
        inicio: turma.inicio !== null && turma.inicio > s ? turma.inicio : s,
        termino: turma.termino !== null && turma.termino < sexta ? turma.termino : sexta,
      };
    })
    .filter((p) => p.inicio <= p.termino)
    .sort((a, b) => a.inicio.localeCompare(b.inicio));
  const primeira = dentro[0];
  const ultima = dentro.at(-1);
  return primeira && ultima
    ? {
        inicio: primeiroDiaUtil(primeira.inicio, primeira.termino, feriados),
        termino: ultima.termino,
      }
    : null;
}

/**
 * O período a gravar na ficha, ou `null` quando ela já bate com as semanas. ⚠️ A data que a pessoa digitou no meio da
 * semana FICA quando a semana é a mesma (D-3): digitar tempos numa célula não troca uma quarta-feira pela segunda.
 * ⚠️ Também fica a data que passa da última semana realçada só por semanas «---» (sem aula): essas nunca são realçadas
 *    (D-4), e sem isto o período que termina no Encerramento divergiria para sempre.
 * ⚠️ O início gravado num feriado passa para o dia útil: ficar ali contrariaria o item 6 da spec 044.
 */
export function periodoAGravar(
  atual: PeriodoDaFicha,
  segundas: Iterable<string>,
  turma: PeriodoDaFicha,
  semAula: ReadonlySet<string> = NENHUM,
  feriados: ReadonlySet<string> = NENHUM,
): Periodo | null {
  const novo = periodoDasSemanas(segundas, turma, feriados);
  if (novo === null) return null;
  const naTurma = (d: string) =>
    (turma.inicio === null || d >= turma.inicio) && (turma.termino === null || d <= turma.termino);
  const soSemAula = (de: string, ate: string) =>
    de <= ate && segundasDaJanela(de, ate).every((s) => semAula.has(s));
  const { inicio: i, termino: t } = atual;
  const ficaInicio =
    i !== null &&
    naTurma(i) &&
    !feriados.has(i) &&
    (segundaDe(i) === segundaDe(novo.inicio) || soSemAula(i, fimDaSemanaAnterior(novo.inicio)));
  const ficaTermino =
    t !== null &&
    naTurma(t) &&
    (segundaDe(t) === segundaDe(novo.termino) ||
      soSemAula(inicioDaSemanaSeguinte(novo.termino), t));
  const inicio = ficaInicio ? i : novo.inicio;
  const termino = ficaTermino ? t : novo.termino;
  // Curso de um dia só na semana: a data mantida não pode inverter o período.
  const final = inicio <= termino ? { inicio, termino } : novo;
  return final.inicio === atual.inicio && final.termino === atual.termino ? null : final;
}

/** Turma → cronograma: o que muda nas células da disciplina quando o período dela é este. */
export type PlanoDoRealce = {
  /** As semanas a realçar, com 0. */
  readonly criar: readonly { readonly linhaId: string; readonly semana: string }[];
  /** As semanas fora do período que estão com 0: saem sem pergunta. */
  readonly retirarVazias: readonly CelulaDoPrevisto[];
  /** As semanas fora do período com tempos digitados: só saem com confirmação. */
  readonly retirarComTempos: readonly CelulaDoPrevisto[];
};

/**
 * ⚠️ **SÓ CRIA O QUE FALTA; NUNCA MUDA O TEMPO DE UMA CÉLULA QUE FICA.** A semana já realçada em um subitem conta como
 *    realçada; a que não está em nenhum nasce em todos, e a pessoa digita em quem dá a aula (D-5).
 * ⚠️ **A SEMANA VAZIA ENTRE DUAS REALÇADAS FICA VAZIA** (D-10): é «sem aula», decisão de quem montou o cronograma. Só nasce
 *    semana antes da primeira ou depois da última que fica no período.
 * ⚠️ Sem as duas datas não há semanas a comparar: o plano sai vazio (D-6).
 */
export function planoDoRealce(entrada: {
  readonly linhas: readonly LinhaParaPeriodo[];
  readonly celulas: readonly CelulaDoPrevisto[];
  readonly disciplinaId: string;
  readonly periodo: PeriodoDaFicha;
  /** As segundas das semanas especiais «---» (sem aula): não são realçadas (D-4). */
  readonly semAula: ReadonlySet<string>;
}): PlanoDoRealce {
  const cobertas = segundasDaJanela(entrada.periodo.inicio, entrada.periodo.termino);
  if (cobertas.length === 0) return { criar: [], retirarVazias: [], retirarComTempos: [] };
  const linhas = linhasDaDisciplina(entrada.linhas, entrada.disciplinaId);
  const ids = new Set(linhas.map((l) => l.id));
  const celulas = entrada.celulas.filter((c) => ids.has(c.linhaId));
  const realcadas = new Set(celulas.map((c) => c.semana));
  const noPeriodo = new Set(cobertas);
  const fora = celulas.filter((c) => !noPeriodo.has(c.semana));
  const ficam = cobertas.filter((s) => realcadas.has(s));
  const primeira = ficam[0];
  const ultima = ficam.at(-1);
  const lacuna = (s: string) =>
    primeira !== undefined && ultima !== undefined && s > primeira && s < ultima;
  return {
    criar: cobertas
      .filter((s) => !realcadas.has(s) && !lacuna(s) && !entrada.semAula.has(s))
      .flatMap((semana) => linhasEditaveis(linhas).map((l) => ({ linhaId: l.id, semana }))),
    retirarVazias: fora.filter((c) => c.ta === 0),
    retirarComTempos: fora.filter((c) => c.ta > 0),
  };
}

/** As segundas das semanas especiais que não contam na numeração (Treinamento CIAA, Encerramento). */
export function semanasSemAula(
  linhas: readonly Pick<LinhaDoPrevisto, "id" | "tipo" | "contaNaNumeracao">[],
  celulas: readonly CelulaDoPrevisto[],
): ReadonlySet<string> {
  const especiais = new Set(
    linhas.filter((l) => l.tipo === "semana_especial" && !l.contaNaNumeracao).map((l) => l.id),
  );
  return new Set(celulas.filter((c) => especiais.has(c.linhaId)).map((c) => c.semana));
}

export type PeriodoDaDisciplina = PeriodoDaFicha & {
  readonly turmaDisciplinaId: string;
  readonly disciplinaId: string;
  readonly nome: string;
};

export type MudancaDePeriodo = {
  readonly turmaDisciplinaId: string;
  readonly disciplinaId: string;
  readonly nome: string;
  readonly de: PeriodoDaFicha;
  readonly para: Periodo;
};

type LinhaDaTurma = LinhaParaPeriodo & Pick<LinhaDoPrevisto, "contaNaNumeracao">;

function semanasDaDisciplina(
  de: {
    readonly linhas: readonly LinhaParaPeriodo[];
    readonly celulas: readonly CelulaDoPrevisto[];
  },
  disciplinaId: string,
): readonly string[] {
  const ids = new Set(linhasDaDisciplina(de.linhas, disciplinaId).map((l) => l.id));
  return de.celulas.filter((c) => ids.has(c.linhaId)).map((c) => c.semana);
}

/** As disciplinas com linha no cronograma e período na ficha, mas sem semana realçada nenhuma: falta o sentido inverso. */
export function periodosSemSemanas(entrada: {
  readonly linhas: readonly LinhaDaTurma[];
  readonly celulas: readonly CelulaDoPrevisto[];
  readonly ficha: readonly PeriodoDaDisciplina[];
}): readonly PeriodoDaDisciplina[] {
  const semAula = semanasSemAula(entrada.linhas, entrada.celulas);
  return entrada.ficha.filter(
    (f) =>
      semanasDaDisciplina(entrada, f.disciplinaId).length === 0 &&
      planoDoRealce({ ...entrada, disciplinaId: f.disciplinaId, periodo: f, semAula }).criar
        .length > 0,
  );
}

export type EntradaDasDivergencias = {
  readonly linhas: readonly LinhaDaTurma[];
  readonly celulas: readonly CelulaDoPrevisto[];
  readonly turma: PeriodoDaFicha;
  readonly ficha: readonly PeriodoDaDisciplina[];
  /** As datas de dia inteiro do calendário que alcançam a turma. */
  readonly feriados?: ReadonlySet<string>;
};

/** O que gravar na ficha para ela bater com as semanas do cronograma, disciplina a disciplina. */
export function periodosADivergir(entrada: EntradaDasDivergencias): readonly MudancaDePeriodo[] {
  const semAula = semanasSemAula(entrada.linhas, entrada.celulas);
  return entrada.ficha.flatMap((f) => {
    const para = periodoAGravar(
      f,
      semanasDaDisciplina(entrada, f.disciplinaId),
      entrada.turma,
      semAula,
      entrada.feriados,
    );
    return para === null
      ? []
      : [
          {
            turmaDisciplinaId: f.turmaDisciplinaId,
            disciplinaId: f.disciplinaId,
            nome: f.nome,
            de: { inicio: f.inicio, termino: f.termino },
            para,
          },
        ];
  });
}

/**
 * As divergências que a TELA avisa (spec 044, D-12): as de SEMANA. ⚠️ O início que está na segunda-feira de feriado não é
 * aviso: um feriado cadastrado depois acenderia o aviso em toda turma, sem ninguém ter mexido no cronograma. O dia se
 * acerta na próxima escrita.
 */
export function divergenciasDeSemana(entrada: EntradaDasDivergencias): readonly MudancaDePeriodo[] {
  const deSemana = new Set(
    periodosADivergir({ ...entrada, feriados: NENHUM }).map((m) => m.turmaDisciplinaId),
  );
  return periodosADivergir(entrada).filter((m) => deSemana.has(m.turmaDisciplinaId));
}

/**
 * O que a escrita no cronograma leva à ficha (spec 044, D-6): a disciplina tocada, por inteiro, e a que deixou de bater POR
 * CAUSA dela — a semana especial que sai, por exemplo. ⚠️ A diferença antiga de OUTRA disciplina não é tocada: ela está no
 * aviso, e quem editou uma linha não decidiu sobre as demais. Sem `tocadas`, todas (criação e carga).
 */
export function periodosAposEscrita(
  depois: EntradaDasDivergencias,
  tocadas?: readonly string[],
  antes?: EntradaDasDivergencias,
): readonly MudancaDePeriodo[] {
  const todas = periodosADivergir(depois);
  if (tocadas === undefined) return todas;
  if (antes === undefined) return todas.filter((m) => tocadas.includes(m.disciplinaId));
  const deSemana = new Set(divergenciasDeSemana(depois).map((m) => m.turmaDisciplinaId));
  const jaDivergiam = new Set(divergenciasDeSemana(antes).map((m) => m.turmaDisciplinaId));
  return todas.filter(
    (m) =>
      tocadas.includes(m.disciplinaId) ||
      (deSemana.has(m.turmaDisciplinaId) && !jaDivergiam.has(m.turmaDisciplinaId)),
  );
}

/**
 * A primeira semana de uma disciplina que tinha período na ficha e nenhuma semana no cronograma (spec 044, D-7). Dentro do
 * período: as outras semanas dele, a realçar com 0 — sem isto, a primeira célula encolheria o período à semana dela. Fora
 * do período, ou sem as duas datas: nada; valem as semanas do cronograma.
 */
export function semanasACompletar(entrada: {
  readonly linhas: readonly LinhaDaTurma[];
  /** Já com a semana nova. */
  readonly celulas: readonly CelulaDoPrevisto[];
  readonly disciplinaId: string;
  readonly semana: string;
  readonly periodo: PeriodoDaFicha;
}): PlanoDoRealce["criar"] {
  const { semana, periodo } = entrada;
  const doPeriodo = segundasDaJanela(periodo.inicio, periodo.termino);
  const semanas = new Set(semanasDaDisciplina(entrada, entrada.disciplinaId));
  if (!doPeriodo.includes(semana) || semanas.size !== 1 || !semanas.has(semana)) return [];
  return planoDoRealce({
    ...entrada,
    semAula: semanasSemAula(entrada.linhas, entrada.celulas),
  }).criar;
}
