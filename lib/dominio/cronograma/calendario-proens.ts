/**
 * O Calendário PROENS — a grade anual das turmas por classificação, e as divergências com o PROENS importado (spec 035, US5,
 * FR-013).
 *
 * > *"Grade anual por semana (04/01 a 17/12), turmas agrupadas por classificação com contagem ("CURSOS REGULARES · 5", "CURSOS
 * > EXPEDITOS · 7"...), coluna PERÍODO, barra colorida por categoria nas semanas da turma, legenda. Turmas "A definir" aparecem
 * > sem barra. […] As datas vêm das turmas do sistema, não da planilha."* — pedido de 08/12/2026
 *
 * A ordem dos grupos é a canônica (`ORDEM_DAS_CLASSIFICACOES`, Bloco 7); dentro do grupo, `compararTurmas`.
 */
import { ORDEM_DAS_CLASSIFICACOES, compararTurmas } from "@/lib/dominio/ordem-de-cursos";
import { diaMes } from "@/lib/formato/data";

import { segundasDaJanela, type SemanaDaGrade } from "./semanas";
import { normalizarTexto } from "./texto";

export type TurmaDoCalendario = {
  readonly id: string;
  readonly codigo: string;
  readonly cursoCodigo: string;
  readonly nomeCurso: string;
  readonly classificacao: string | null;
  readonly ano: number;
  readonly dataInicio: string | null;
  readonly dataTermino: string | null;
  /** «T1», «T2» ou nulo — para o rótulo da linha. */
  readonly turma: string | null;
};

export const TITULO_DO_GRUPO: Readonly<Record<string, string>> = {
  regular: "CURSOS REGULARES",
  expedito: "CURSOS EXPEDITOS",
  especial: "CURSOS ESPECIAIS",
  aperfeicoamento_avancado: "CURSOS DE APERFEIÇOAMENTO AVANÇADO",
  estagio_qualificacao: "ESTÁGIOS DE QUALIFICAÇÃO",
  ead_semipresencial: "EAD E SEMIPRESENCIAIS",
  geral: "OUTROS",
};

export const A_DEFINIR = "A definir";

export type LinhaDoCalendario = {
  readonly turmaId: string;
  readonly turmaCodigo: string;
  readonly rotulo: string;
  /** «05/01 – 17/12», ou «A definir». */
  readonly periodo: string;
  /** As segundas-feiras das semanas com barra. Vazio = sem barra. */
  readonly semanas: readonly string[];
  readonly classificacao: string;
};

export type GrupoDoCalendario = {
  readonly classificacao: string;
  readonly titulo: string;
  readonly contagem: number;
  readonly linhas: readonly LinhaDoCalendario[];
};

const ddmm = (d: string) => diaMes(d);

/** O período como a planilha escreve: «dd/mm – dd/mm». */
export function periodoDaTurma(t: {
  readonly dataInicio: string | null;
  readonly dataTermino: string | null;
}): string {
  if (!t.dataInicio || !t.dataTermino) return A_DEFINIR;
  return `${ddmm(t.dataInicio)} – ${ddmm(t.dataTermino)}`;
}

/** O rótulo da linha: a sigla do curso, com a turma quando há mais de uma no ano («C-EXP-OBS-ME (T1)»). */
export function rotuloDaLinha(t: TurmaDoCalendario, quantasDoCurso: number): string {
  return quantasDoCurso > 1 && t.turma ? `${t.cursoCodigo} (${t.turma})` : t.cursoCodigo;
}

export function gruposDoCalendario(
  turmas: readonly TurmaDoCalendario[],
  semanasDoAno: readonly SemanaDaGrade[],
): readonly GrupoDoCalendario[] {
  const segundasDoAno = new Set(semanasDoAno.map((s) => s.segunda));
  const porCurso = new Map<string, number>();
  for (const t of turmas) porCurso.set(t.cursoCodigo, (porCurso.get(t.cursoCodigo) ?? 0) + 1);
  const ordenadas = [...turmas].sort((a, b) =>
    compararTurmas(
      {
        codigo: a.codigo,
        cursoCodigo: a.cursoCodigo,
        cursoClassificacao: a.classificacao,
        ano: a.ano,
      },
      {
        codigo: b.codigo,
        cursoCodigo: b.cursoCodigo,
        cursoClassificacao: b.classificacao,
        ano: b.ano,
      },
    ),
  );
  const grupos = new Map<string, LinhaDoCalendario[]>();
  for (const t of ordenadas) {
    const classificacao = t.classificacao ?? "geral";
    const semanas = segundasDaJanela(t.dataInicio, t.dataTermino).filter((s) =>
      segundasDoAno.has(s),
    );
    const linha: LinhaDoCalendario = {
      turmaId: t.id,
      turmaCodigo: t.codigo,
      rotulo: rotuloDaLinha(t, porCurso.get(t.cursoCodigo) ?? 1),
      periodo: periodoDaTurma(t),
      semanas,
      classificacao,
    };
    grupos.set(classificacao, [...(grupos.get(classificacao) ?? []), linha]);
  }
  const ordem = [
    ...ORDEM_DAS_CLASSIFICACOES,
    ...[...grupos.keys()].filter(
      (c) => !(ORDEM_DAS_CLASSIFICACOES as readonly string[]).includes(c),
    ),
  ];
  return ordem
    .filter((c) => grupos.has(c))
    .map((c) => {
      const linhas = grupos.get(c) as LinhaDoCalendario[];
      return {
        classificacao: c,
        titulo: TITULO_DO_GRUPO[c] ?? c.toUpperCase(),
        contagem: linhas.length,
        linhas,
      };
    });
}

/** Uma linha da aba *Datas dos cursos* do PROENS, já lida. */
export type DataLidaDoProens = {
  readonly classificacao: string;
  readonly curso: string;
  readonly turma: string;
  readonly inicio: string | null;
  readonly fim: string | null;
};

export type DivergenciaDeData = {
  readonly turmaCodigo: string | null;
  readonly cursoDoProens: string;
  readonly turmaDoProens: string;
  readonly campo: "inicio" | "fim" | "turma";
  readonly proens: string | null;
  readonly sistema: string | null;
};

/**
 * As divergências entre o PROENS lido e as turmas do sistema — só LISTADAS (nada muda nas turmas). O casamento da turma é de
 * quem chama (`casarTurma` da importação); aqui chega a turma do sistema ou `null`.
 */
export function divergenciasDeDatas(
  pares: readonly { readonly lida: DataLidaDoProens; readonly turma: TurmaDoCalendario | null }[],
): readonly DivergenciaDeData[] {
  const saida: DivergenciaDeData[] = [];
  for (const { lida, turma } of pares) {
    const base = { cursoDoProens: lida.curso, turmaDoProens: lida.turma };
    if (turma === null) {
      saida.push({
        ...base,
        turmaCodigo: null,
        campo: "turma",
        proens: `${lida.curso} ${lida.turma}`,
        sistema: null,
      });
      continue;
    }
    if ((lida.inicio ?? null) !== (turma.dataInicio ?? null))
      saida.push({
        ...base,
        turmaCodigo: turma.codigo,
        campo: "inicio",
        proens: lida.inicio,
        sistema: turma.dataInicio,
      });
    if ((lida.fim ?? null) !== (turma.dataTermino ?? null))
      saida.push({
        ...base,
        turmaCodigo: turma.codigo,
        campo: "fim",
        proens: lida.fim,
        sistema: turma.dataTermino,
      });
  }
  return saida;
}

/** O título do grupo como a planilha o escreve, com a contagem: «CURSOS REGULARES · 5». */
export function tituloComContagem(grupo: GrupoDoCalendario): string {
  return `${grupo.titulo}  ·  ${grupo.contagem}`;
}

/** A classificação a partir do texto da planilha («Regular», «Aperfeiçoamento Avançado», «Estágio de Qualificação»). */
export function classificacaoDoTexto(texto: string): string | null {
  const t = normalizarTexto(texto);
  if (t.startsWith("regular")) return "regular";
  if (t.startsWith("expedit")) return "expedito";
  if (t.startsWith("especial")) return "especial";
  if (t.includes("aperfeicoamento")) return "aperfeicoamento_avancado";
  if (t.includes("estagio")) return "estagio_qualificacao";
  return null;
}
