/**
 * A montagem da grade de UMA turma, por modo — compartilhada pela tela e pela impressão (spec 035). Sem React: só compõe o
 * domínio com o que `leitura.ts` trouxe.
 */
import { compararLinha, type CelulaComparada } from "@/lib/dominio/cronograma/comparacao";
import { valorDoExecutado } from "@/lib/dominio/cronograma/executado";
import { montarGrade, valorDasCelulas, type GradePorTurma } from "@/lib/dominio/cronograma/grade";
import { rotuloDoInstrutor, type InstrutorDaVisao } from "@/lib/dominio/cronograma/por-instrutor";
import { comSemanasForaDoPeriodo, type SemanaDaGrade } from "@/lib/dominio/cronograma/semanas";
import {
  instrutorDoSubitem,
  type CelulaDoPrevisto,
  type LinhaDoPrevisto,
} from "@/lib/dominio/cronograma/tipos";

import type { Modo } from "./consulta";
import { executadoPronto, type FatosDaTurma, type MetaDaTurma } from "./leitura";

export type GradeMontada = {
  readonly grade: GradePorTurma;
  readonly instrutorDaLinha: (chave: string) => string | null;
  readonly comparacao?: ReadonlyMap<
    string,
    {
      readonly celulas: readonly CelulaComparada[];
      readonly executadaAteHoje: number;
      readonly saldo: number | null;
    }
  >;
  /** O Estudo Individual por semana (fora das linhas), no executado e na comparação. */
  readonly estudoIndividual: ReadonlyMap<string, number>;
  /** TA de disciplina sem linha na grade (`RN-DEG-01`: informado, nunca perdido). */
  readonly semLinha: number;
};

export function montarGradeDaTurma(entrada: {
  readonly modo: Modo;
  readonly semanas: readonly SemanaDaGrade[];
  readonly linhas: readonly LinhaDoPrevisto[];
  readonly celulas: readonly CelulaDoPrevisto[];
  readonly fatos: FatosDaTurma;
  readonly meta: MetaDaTurma;
  readonly instrutores: ReadonlyMap<string, InstrutorDaVisao>;
  readonly hoje: string;
  readonly editavel: boolean;
}): GradeMontada {
  const { modo, linhas, hoje } = entrada;
  // D-E15: o período é o do cadastro; a carga que ficou fora dele aparece marcada, nunca some.
  const semanas = comSemanasForaDoPeriodo(
    entrada.semanas,
    entrada.celulas.filter((c) => c.ta !== 0).map((c) => c.semana),
  );
  const porId = new Map(linhas.map((l) => [l.id, l]));
  /** D-E11: os designados na ficha da turma, com a CH de cada um; `null` = ninguém («a definir»). */
  const instrutorDaLinha = (chave: string): string | null => {
    const l = porId.get(chave);
    if (!l || l.instrutores.length === 0) return null;
    const nomes = l.instrutores.map((d) => {
      const i = entrada.instrutores.get(d.instrutorId);
      const nome = i ? rotuloDoInstrutor(i) : "instrutor fora do cadastro";
      return l.instrutores.length > 1 || l.tipo === "disciplina" ? `${nome} (${d.tempos})` : nome;
    });
    return nomes.join(" · ");
  };
  const meta = entrada.meta.meta;
  const previsto = valorDasCelulas(entrada.celulas);

  if (modo === "previsto") {
    return {
      grade: montarGrade({ semanas, linhas, valor: previsto, meta, editavel: entrada.editavel }),
      instrutorDaLinha,
      estudoIndividual: new Map(),
      semLinha: 0,
    };
  }

  const ex = executadoPronto({ semanas, linhas, fatos: entrada.fatos, meta: entrada.meta, hoje });
  const daTurma = valorDoExecutado(ex.daTurma, hoje);
  const porInstrutor = (linhaId: string, segunda: string): number | null => {
    const l = porId.get(linhaId);
    if (!l || l.tipo !== "subitem" || !l.disciplinaId) return daTurma(linhaId, segunda);
    if (segunda > hoje.slice(0, 10)) return null;
    const instrutor = instrutorDoSubitem(l);
    if (instrutor)
      return (
        ex.porInstrutor.porInstrutorEDisciplina.get(`${instrutor}|${l.disciplinaId}|${segunda}`) ??
        0
      );
    return 0;
  };
  const semLinha = [...ex.daTurma.semLinha.values()].reduce((a, b) => a + b, 0);

  if (modo === "executado") {
    return {
      grade: montarGrade({
        semanas,
        linhas,
        valor: porInstrutor,
        valorDaLinhaMae: daTurma,
        meta,
        editavel: false,
      }),
      instrutorDaLinha,
      estudoIndividual: ex.daTurma.estudoIndividual,
      semLinha,
    };
  }

  const gradePrevista = montarGrade({ semanas, linhas, valor: previsto, meta, editavel: false });
  const gradeExecutada = montarGrade({
    semanas,
    linhas,
    valor: porInstrutor,
    valorDaLinhaMae: daTurma,
    meta,
    editavel: false,
  });
  const executadaPorChave = new Map(gradeExecutada.linhas.map((l) => [l.chave, l]));
  const comparacao = new Map<
    string,
    { celulas: readonly CelulaComparada[]; executadaAteHoje: number; saldo: number | null }
  >();
  for (const lp of gradePrevista.linhas) {
    if (lp.tipo === "meta") continue;
    const le = executadaPorChave.get(lp.chave);
    const previstoDe = (s: string) => lp.celulas.find((c) => c.segunda === s)?.ta ?? null;
    const executadoDe = (s: string) => le?.celulas.find((c) => c.segunda === s)?.ta ?? null;
    const c = compararLinha({
      chave: lp.chave,
      semanas,
      previsto: previstoDe,
      executado: executadoDe,
      chPrevista: lp.chPrevista,
      hoje,
    });
    comparacao.set(lp.chave, {
      celulas: c.celulas,
      executadaAteHoje: c.executadaAteHoje,
      saldo: c.saldo,
    });
  }
  return {
    grade: gradePrevista,
    instrutorDaLinha,
    comparacao,
    estudoIndividual: ex.daTurma.estudoIndividual,
    semLinha,
  };
}
