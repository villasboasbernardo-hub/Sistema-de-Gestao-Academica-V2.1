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
 * ⚠️ O primeiro e o último dia da semana são a segunda e a sexta, como no cabeçalho da grade; o feriado não é descontado (D-2).
 */
import { segundaDe, segundasDaJanela } from "./semanas";
import type { CelulaDoPrevisto, LinhaDoPrevisto } from "./tipos";

export type Periodo = { readonly inicio: string; readonly termino: string };

/** As datas como a ficha as guarda: qualquer uma pode faltar. */
export type PeriodoDaFicha = { readonly inicio: string | null; readonly termino: string | null };

type LinhaParaPeriodo = Pick<LinhaDoPrevisto, "id" | "tipo" | "linhaMaeId" | "disciplinaId">;

function sextaDe(segunda: string): string {
  const [a, m, d] = segunda.split("-").map(Number);
  return new Date(Date.UTC(a ?? 1970, (m ?? 1) - 1, (d ?? 1) + 4)).toISOString().slice(0, 10);
}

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
 * Cronograma → turma: da primeira à última semana realçada, limitado às datas da turma. `null` quando não há semana
 * realçada dentro das datas da turma — e aí o período da ficha não é tocado.
 */
export function periodoDasSemanas(
  segundas: Iterable<string>,
  turma: PeriodoDaFicha,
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
  return primeira && ultima ? { inicio: primeira.inicio, termino: ultima.termino } : null;
}

/**
 * O período a gravar na ficha, ou `null` quando ela já bate com as semanas. ⚠️ A data que a pessoa digitou no meio da
 * semana FICA quando a semana é a mesma (D-3): digitar tempos numa célula não troca uma quarta-feira pela segunda.
 */
export function periodoAGravar(
  atual: PeriodoDaFicha,
  segundas: Iterable<string>,
  turma: PeriodoDaFicha,
): Periodo | null {
  const novo = periodoDasSemanas(segundas, turma);
  if (novo === null) return null;
  const naTurma = (d: string) =>
    (turma.inicio === null || d >= turma.inicio) && (turma.termino === null || d <= turma.termino);
  const manter = (data: string | null, nova: string): string =>
    data !== null && naTurma(data) && segundaDe(data) === segundaDe(nova) ? data : nova;
  const inicio = manter(atual.inicio, novo.inicio);
  const termino = manter(atual.termino, novo.termino);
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
  return {
    criar: cobertas
      .filter((s) => !realcadas.has(s) && !entrada.semAula.has(s))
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
  readonly nome: string;
  readonly de: PeriodoDaFicha;
  readonly para: Periodo;
};

/** As disciplinas da turma cujo período na ficha não bate com as semanas do cronograma. */
export function periodosADivergir(entrada: {
  readonly linhas: readonly LinhaParaPeriodo[];
  readonly celulas: readonly CelulaDoPrevisto[];
  readonly turma: PeriodoDaFicha;
  readonly ficha: readonly PeriodoDaDisciplina[];
}): readonly MudancaDePeriodo[] {
  return entrada.ficha.flatMap((f) => {
    const ids = new Set(linhasDaDisciplina(entrada.linhas, f.disciplinaId).map((l) => l.id));
    const semanas = entrada.celulas.filter((c) => ids.has(c.linhaId)).map((c) => c.semana);
    const para = periodoAGravar(f, semanas, entrada.turma);
    return para === null
      ? []
      : [
          {
            turmaDisciplinaId: f.turmaDisciplinaId,
            nome: f.nome,
            de: { inicio: f.inicio, termino: f.termino },
            para,
          },
        ];
  });
}
