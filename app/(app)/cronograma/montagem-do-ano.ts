/**
 * A montagem das visões do ANO — por instrutor e por disciplina —, compartilhada pela tela e pela impressão (spec 035).
 * Lê todas as turmas do ano e devolve, por turma, as linhas e o `valor(linhaId, segunda)` do modo pedido.
 */
import { executadoDaTurma, linhasPadraoDoExecutado } from "@/lib/dominio/cronograma/executado";
import { valorDasCelulas } from "@/lib/dominio/cronograma/grade";
import {
  semanasDaTurma,
  semanasDoAnoLetivo,
  type SemanaDaGrade,
} from "@/lib/dominio/cronograma/semanas";
import { instrutorDoSubitem, type LinhaDoPrevisto } from "@/lib/dominio/cronograma/tipos";

import type { Modo, TurmaDoCronograma } from "./consulta";
import {
  lerDisciplinasDasTurmas,
  lerFatos,
  lerPrevisto,
  type Cliente,
  type DisciplinaDaTurma,
  type PrevistoDaTurma,
} from "./leitura";

export type TurmaMontada = {
  readonly turma: TurmaDoCronograma;
  readonly linhas: readonly LinhaDoPrevisto[];
  readonly previsto: (linhaId: string, segunda: string) => number | null;
  readonly executado: (linhaId: string, segunda: string) => number | null;
  /**
   * O executado de UM instrutor numa linha (visão por instrutor): o que ele ministrou na disciplina da linha. ⚠️ Conta
   * uma vez por disciplina — só na primeira linha em que ele aparece —, senão a parte «em sala» e a «Prática», que
   * listam os mesmos designados, somariam a mesma aula duas vezes.
   */
  readonly executadoDoInstrutor: (
    linhaId: string,
    instrutorId: string,
    segunda: string,
  ) => number | null;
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
  const semanas = semanasDoAnoLetivo(entrada.turmas);
  if (entrada.turmas.length === 0 || semanas.length === 0)
    return { semanas, montadas: [], erro: null };
  const ids = entrada.turmas.map((t) => t.id);
  const de = semanas[0]!.segunda;
  const ate = semanas.at(-1)!.dias.at(-1)!;
  const [previstos, fatos, disciplinas] = await Promise.all([
    lerPrevisto(entrada.supabase, ids),
    entrada.modo === "previsto" ? Promise.resolve(null) : lerFatos(entrada.supabase, ids, de, ate),
    /* D-E18: no executado e na comparação, a turma SEM previsto entra com as linhas padrão (uma por disciplina). */
    entrada.modo === "previsto"
      ? Promise.resolve(new Map<string, readonly DisciplinaDaTurma[]>())
      : lerDisciplinasDasTurmas(entrada.supabase, ids),
  ]);
  const montadas: TurmaMontada[] = [];
  for (const turma of entrada.turmas) {
    const p = previstos.dados.get(turma.id);
    const semPrevisto = !p || !p.temPrevisto;
    if (semPrevisto && entrada.modo === "previsto") continue; // o previsto do ano é do que tem previsto
    const padrao = semPrevisto
      ? linhasPadraoDoExecutado(
          [...(disciplinas.get(turma.id) ?? [])].sort((a, b) =>
            a.codigo.localeCompare(b.codigo, "pt-BR", { numeric: true }),
          ),
        )
      : [];
    if (semPrevisto && padrao.length === 0) continue; // sem grade na ficha, nada a mostrar
    const linhas = semPrevisto ? padrao : (p as PrevistoDaTurma).linhas;
    const previsto = valorDasCelulas(semPrevisto ? [] : (p as PrevistoDaTurma).celulas);
    let executado: TurmaMontada["executado"] = () => null;
    let executadoDoInstrutor: TurmaMontada["executadoDoInstrutor"] = () => null;
    const f = fatos?.get(turma.id);
    if (f) {
      const semanasDaTurmaAtual = semanasDaTurma({
        turma: {
          modalidade: turma.modalidade,
          inicioEtapaPresencial: turma.inicioEtapaPresencial,
          terminoEtapaPresencial: turma.terminoEtapaPresencial,
          dataInicio: turma.dataInicio,
          dataTermino: turma.dataTermino,
        },
        especiais: semPrevisto ? [] : (p as PrevistoDaTurma).especiais,
      });
      const ex = executadoDaTurma({
        semanas: semanasDaTurmaAtual,
        linhas,
        fatos: f.porInstrutor,
        hoje: entrada.hoje,
      });
      const porId = new Map(linhas.map((l) => [l.id, l]));
      const hojeSegunda = entrada.hoje.slice(0, 10);
      executado = (linhaId, segunda) => {
        const l = porId.get(linhaId);
        if (!l || segunda > hojeSegunda) return null;
        const instrutor = instrutorDoSubitem(l);
        const disciplina = disciplinaDe(l);
        if (instrutor && disciplina)
          return ex.porInstrutorEDisciplina.get(`${instrutor}|${disciplina}|${segunda}`) ?? 0;
        return ex.porLinha.get(`${linhaId}|${segunda}`) ?? 0;
      };
      const disciplinaDe = (l: LinhaDoPrevisto): string | null =>
        l.disciplinaId ?? (l.linhaMaeId ? (porId.get(l.linhaMaeId)?.disciplinaId ?? null) : null);
      const primeira = new Map<string, string>();
      const maes = new Set(linhas.flatMap((l) => (l.linhaMaeId ? [l.linhaMaeId] : [])));
      for (const l of [...linhas].sort((a, b) => a.ordem - b.ordem)) {
        const d = disciplinaDe(l);
        if (d === null || maes.has(l.id)) continue; // a mãe com subitens não entra na visão por instrutor
        for (const i of l.instrutores)
          if (!primeira.has(`${i.instrutorId}|${d}`)) primeira.set(`${i.instrutorId}|${d}`, l.id);
      }
      executadoDoInstrutor = (linhaId, instrutorId, segunda) => {
        const l = porId.get(linhaId);
        if (!l || segunda > hojeSegunda) return null;
        const d = disciplinaDe(l);
        if (d === null || primeira.get(`${instrutorId}|${d}`) !== linhaId) return 0;
        return ex.porInstrutorEDisciplina.get(`${instrutorId}|${d}|${segunda}`) ?? 0;
      };
    }
    montadas.push({ turma, linhas, previsto, executado, executadoDoInstrutor });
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
