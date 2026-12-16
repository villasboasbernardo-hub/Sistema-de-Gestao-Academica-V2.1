/**
 * A montagem das visões do ANO — por instrutor e por disciplina —, compartilhada pela tela e pela impressão (spec 035).
 * Lê todas as turmas do ano e devolve, por turma, as linhas, o previsto e o executado.
 *
 * ⚠️ **O EXECUTADO SÃO DUAS CONTAS, DE DUAS FONTES (spec 039, TC-003)**: o da disciplina vem de `vw_chd_por_fato`, a fonte da
 *    visão por turma e da ficha, em que a aula com N instrutores conta UMA vez; o de quem ministrou vem dos fatos por
 *    instrutor, em que ela conta inteira em cada um. Antes a disciplina era somada dos fatos por instrutor, e a aula a seis
 *    contava seis vezes.
 */
import { executadoDaTurma } from "@/lib/dominio/cronograma/executado";
import { valorDasCelulas } from "@/lib/dominio/cronograma/grade";
import {
  avisosDoExecutado,
  linhasDasDisciplinasSemLinha,
  type AvisoDoExecutado,
  type Ministrado,
} from "@/lib/dominio/cronograma/ministrado";
import {
  comSemanasForaDoPeriodo,
  segundaDe,
  semanasDoAnoLetivo,
  type SemanaDaGrade,
} from "@/lib/dominio/cronograma/semanas";
import type { LinhaDoPrevisto } from "@/lib/dominio/cronograma/tipos";

import { rotuloDaTurma, type Modo, type TurmaDoCronograma } from "./consulta";
import {
  disciplinasDosFatos,
  lerDisciplinasDasTurmas,
  lerFatos,
  lerNomesDasDisciplinas,
  lerPrevisto,
  linhasDaGrade,
  semanasDaGrade,
  type Cliente,
  type DisciplinaDaTurma,
} from "./leitura";

export type TurmaMontada = {
  readonly turma: TurmaDoCronograma;
  readonly linhas: readonly LinhaDoPrevisto[];
  readonly previsto: (linhaId: string, segunda: string) => number | null;
  /** O executado da TURMA na linha: a aula uma vez. */
  readonly executado: (linhaId: string, segunda: string) => number | null;
  /** Quem ministrou o quê (`instrutor|disciplina|segunda` → TA): a aula inteira em cada instrutor. */
  readonly ministrado: Ministrado;
  /** O que foi lançado e não cabe na grade da turma, nomeado; só do instrutor ou só da disciplina, quando pedido. */
  readonly avisos: (so?: {
    readonly instrutorId?: string;
    readonly disciplinaIds?: ReadonlySet<string>;
  }) => readonly AvisoDoExecutado[];
};

export async function montarTurmasDoAno(entrada: {
  readonly supabase: Cliente;
  readonly turmas: readonly TurmaDoCronograma[];
  readonly modo: Modo;
  readonly hoje: string;
}): Promise<{
  readonly semanas: readonly SemanaDaGrade[];
  readonly montadas: readonly TurmaMontada[];
  readonly erro: string | null;
}> {
  const semanasDoAno = semanasDoAnoLetivo(entrada.turmas);
  if (entrada.turmas.length === 0 || semanasDoAno.length === 0)
    return { semanas: semanasDoAno, montadas: [], erro: null };
  const ids = entrada.turmas.map((t) => t.id);
  const [previstos, fatos, disciplinas] = await Promise.all([
    lerPrevisto(entrada.supabase, ids),
    entrada.modo === "previsto" ? Promise.resolve(null) : lerFatos(entrada.supabase, ids),
    /* D-E18: no executado e na comparação, a turma SEM previsto entra com as linhas padrão (uma por disciplina). */
    entrada.modo === "previsto"
      ? Promise.resolve(new Map<string, readonly DisciplinaDaTurma[]>())
      : lerDisciplinasDasTurmas(entrada.supabase, ids),
  ]);
  const nomes = await lerNomesDasDisciplinas(entrada.supabase, [
    ...new Set([...(fatos?.values() ?? [])].flatMap(disciplinasDosFatos)),
  ]);

  const hojeSegunda = segundaDe(entrada.hoje);
  const jaFoi = (data: string) => {
    const s = segundaDe(data);
    return s !== null && (hojeSegunda === null || s <= hojeSegunda);
  };
  /* A aula dada numa semana fora do ano das turmas ainda é aula dada: a semana entra na tabela, em ordem. */
  const semanas = comSemanasForaDoPeriodo(
    semanasDoAno,
    [...(fatos?.values() ?? [])].flatMap((f) =>
      [...f.daTurma, ...f.porInstrutor].flatMap((x) =>
        x.categoria === "CHD" && jaFoi(x.data) ? [segundaDe(x.data) as string] : [],
      ),
    ),
  );

  const montadas: TurmaMontada[] = [];
  for (const turma of entrada.turmas) {
    const p = previstos.dados.get(turma.id);
    const temPrevisto = p?.temPrevisto === true;
    if (!temPrevisto && entrada.modo === "previsto") continue; // o previsto do ano é do que tem previsto
    const daGrade = linhasDaGrade(p, disciplinas.get(turma.id) ?? []);
    const previsto = valorDasCelulas(temPrevisto ? p.celulas : []);
    const f = fatos?.get(turma.id);
    if (!f) {
      montadas.push({
        turma,
        linhas: daGrade,
        previsto,
        executado: () => null,
        ministrado: new Map(),
        avisos: () => [],
      });
      continue;
    }
    const linhas = [
      ...daGrade,
      ...linhasDasDisciplinasSemLinha(
        daGrade,
        [...f.daTurma, ...f.porInstrutor].filter((x) => jaFoi(x.data)),
        nomes,
      ),
    ];
    const comum = { semanas, linhas, hoje: entrada.hoje };
    const daTurma = executadoDaTurma({ ...comum, fatos: f.daTurma });
    const porInstrutor = executadoDaTurma({ ...comum, fatos: f.porInstrutor });
    montadas.push({
      turma,
      linhas,
      previsto,
      executado: (linhaId, segunda) =>
        hojeSegunda !== null && segunda > hojeSegunda
          ? null
          : (daTurma.porLinha.get(`${linhaId}|${segunda}`) ?? 0),
      ministrado: porInstrutor.porInstrutorEDisciplina,
      avisos: (so) =>
        avisosDoExecutado({
          semanas: semanasDaGrade(turma, p),
          linhas: daGrade,
          fatos: (so?.instrutorId
            ? f.porInstrutor.filter((x) => x.instrutorIds.includes(so.instrutorId as string))
            : f.daTurma
          ).filter(
            (x) =>
              !so?.disciplinaIds ||
              (x.disciplinaId !== null && so.disciplinaIds.has(x.disciplinaId)),
          ),
          disciplinas: nomes,
          foraDoDsa: f.foraDoDsa.filter(
            (l) =>
              (!so?.instrutorId || l.instrutorId === so.instrutorId) &&
              (!so?.disciplinaIds ||
                (l.disciplinaId !== null && so.disciplinaIds.has(l.disciplinaId))),
          ),
          hoje: entrada.hoje,
          onde: "na grade da turma",
        }).map((a) => ({ ...a, texto: `${rotuloDaTurma(turma)}: ${a.texto}` })),
    });
  }
  const erro = previstos.erro ?? [...(fatos?.values() ?? [])].find((f) => f.erro)?.erro ?? null;
  return { semanas, montadas, erro };
}

/** O `valor` do modo: previsto, executado, ou — na comparação — o executado (a célula escreve «p/e» com os dois). */
export function valorDoModo(
  t: TurmaMontada,
  modo: Modo,
): (linhaId: string, segunda: string) => number | null {
  return modo === "previsto" ? t.previsto : t.executado;
}
