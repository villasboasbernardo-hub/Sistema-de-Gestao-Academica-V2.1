/**
 * A visão por instrutor — o espelho da aba CARGA POR INSTRUTOR (spec 035, US3, FR-011).
 *
 * > *"Uma linha por instrutor com o total de TA da semana somando todas as turmas do ano e subitens "↳ disciplina – curso"
 * > expansíveis […]. Ordem por posto/graduação; coletivos (LHFC – todos os instrutores, Orientadores) no fim. Coluna TOTAL.
 * > Faixas de cor do total semanal: 1–4, 5–9, 10–15, 16–20 (acima do limite geral de 15), >20."* — pedido de 08/12/2026
 *
 * `RN-ANT-01`: a ordem é a antiguidade do sistema (`ordenarPorAntiguidade`), nunca o texto da planilha.
 *
 * ⚠️ **O LIMITE GERAL É PARÂMETRO** (`cronograma.limite_semanal_instrutor`, 15 por padrão — regra 8): ele recorta a 3ª e a 4ª
 * faixa. As cinco faixas são as do pedido; com o limite em 20, «16–20» vira «até 20» e a quarta faixa começa em 21.
 *
 * `RN-2027-06` não é tocada: a faixa por regime de trabalho (8–12, 16–24, 16–30) continua sendo o alerta da ficha do instrutor;
 * aqui é o limite por semana do planejamento, outra coisa.
 */
import { ordenarPorAntiguidade, type EscalaDeAntiguidade } from "@/lib/dominio/antiguidade";
import { nomeEmTexto } from "@/lib/dominio/nome-instrutor";

import type { SemanaDaGrade } from "./semanas";
import { normalizarTexto } from "./texto";
import type { LinhaDoPrevisto } from "./tipos";

export type InstrutorDaVisao = {
  readonly id: string;
  readonly pg: string;
  /** Especialidade/habilitação — parte do formato do `RF-INSTR-15`; opcional porque a amostra sintética não a tem. */
  readonly especialidade?: string | null;
  readonly nomeCompleto: string;
  readonly nomeDeGuerra: string | null;
  readonly antiguidadeDeclarada?: number | null;
  readonly ativo: boolean;
};

export type TurmaDaVisao = {
  readonly id: string;
  readonly codigo: string;
  readonly cursoCodigo: string;
  readonly linhas: readonly LinhaDoPrevisto[];
  /** `linhaId|segunda` → TA (previsto gravado ou executado da turma, conforme o modo). */
  readonly valor: (linhaId: string, segunda: string) => number | null;
};

export type SubitemDoInstrutor = {
  /** «↳ MATEMÁTICA – C-Ap-HN». */
  readonly rotulo: string;
  readonly turmaId: string;
  readonly turmaCodigo: string;
  readonly disciplinaId: string | null;
  readonly porSemana: ReadonlyMap<string, number>;
  readonly total: number;
};

export type LinhaDoInstrutor = {
  /** O `id` do instrutor, ou `coletivo:<texto normalizado>`. */
  readonly chave: string;
  readonly instrutorId: string | null;
  readonly rotulo: string;
  readonly coletivo: boolean;
  readonly inativo: boolean;
  readonly porSemana: ReadonlyMap<string, number>;
  readonly total: number;
  readonly subitens: readonly SubitemDoInstrutor[];
};

export type DisciplinaSemInstrutor = {
  readonly turmaCodigo: string;
  readonly rotulo: string;
  readonly chPrevista: number | null;
};

export type VisaoPorInstrutor = {
  readonly semanas: readonly SemanaDaGrade[];
  readonly linhas: readonly LinhaDoInstrutor[];
  readonly semInstrutor: readonly DisciplinaSemInstrutor[];
  readonly limite: number;
  readonly avisos: readonly string[];
};

/** A faixa do total semanal: 0 = sem TA; 1 = 1–4; 2 = 5–9; 3 = 10–limite; 4 = limite+1 a limite+5; 5 = acima. */
export function faixaDoTotal(ta: number, limite: number): 0 | 1 | 2 | 3 | 4 | 5 {
  if (ta <= 0) return 0;
  if (ta <= 4) return 1;
  if (ta <= 9) return 2;
  if (ta <= limite) return 3;
  if (ta <= limite + 5) return 4;
  return 5;
}

/** Os textos da legenda, com o limite. */
export function legendaDasFaixas(
  limite: number,
): readonly { readonly faixa: 1 | 2 | 3 | 4 | 5; readonly texto: string }[] {
  return [
    { faixa: 1, texto: "1 a 4 TA" },
    { faixa: 2, texto: "5 a 9 TA" },
    { faixa: 3, texto: `10 a ${limite} TA` },
    { faixa: 4, texto: `${limite + 1} a ${limite + 5} TA — acima do limite geral de ${limite}` },
    { faixa: 5, texto: `mais de ${limite + 5} TA` },
  ];
}

/** O rótulo do instrutor como a aba escreve: posto + nome de guerra (ou o nome completo). */
/**
 * O rótulo da linha do instrutor — o formato do `RF-INSTR-15` (`P/G Especialidade Nome Completo`), pelo ponto único
 * `nomeEmTexto`, nunca montado aqui (`SC-005` da spec 006).
 */
export function rotuloDoInstrutor(
  i: Pick<InstrutorDaVisao, "pg" | "nomeCompleto" | "nomeDeGuerra" | "especialidade">,
): string {
  return nomeEmTexto({
    id: "",
    pg: i.pg,
    especialidade: i.especialidade ?? null,
    nomeCompleto: i.nomeCompleto,
    nomeDeGuerra: i.nomeDeGuerra,
  });
}

function somarEm(mapa: Map<string, number>, chave: string, ta: number) {
  mapa.set(chave, (mapa.get(chave) ?? 0) + ta);
}

/**
 * Monta a visão: por instrutor (ou coletivo), as células de TODAS as turmas do ano em que ele aparece como instrutor da linha.
 * No executado, quem chama passa `valor` já atribuído a quem ministrou; aqui a chave é o `instrutorId` da linha.
 */
export function visaoPorInstrutor(entrada: {
  readonly semanas: readonly SemanaDaGrade[];
  readonly turmas: readonly TurmaDaVisao[];
  readonly instrutores: readonly InstrutorDaVisao[];
  readonly escala: EscalaDeAntiguidade;
  readonly limite: number;
}): VisaoPorInstrutor {
  const segundas = entrada.semanas.map((s) => s.segunda);
  const instrutores = new Map(entrada.instrutores.map((i) => [i.id, i]));
  const subitensPor = new Map<string, SubitemDoInstrutor[]>();
  const semInstrutor: DisciplinaSemInstrutor[] = [];
  const coletivos = new Map<string, string>();

  for (const turma of entrada.turmas) {
    const maes = new Map(turma.linhas.filter((l) => l.tipo === "disciplina").map((l) => [l.id, l]));
    const comSubitens = new Set(
      turma.linhas
        .filter((l) => l.tipo === "subitem" && l.linhaMaeId)
        .map((l) => l.linhaMaeId as string),
    );
    for (const l of turma.linhas) {
      if (l.tipo !== "disciplina" && l.tipo !== "subitem") continue;
      if (l.tipo === "disciplina" && comSubitens.has(l.id)) continue; // a mãe com subitens é a soma deles
      const porSemana = new Map<string, number>();
      for (const s of segundas) {
        const v = turma.valor(l.id, s);
        if (v !== null && v !== 0) porSemana.set(s, v);
      }
      const total = [...porSemana.values()].reduce((a, b) => a + b, 0);
      const mae = l.tipo === "subitem" && l.linhaMaeId ? maes.get(l.linhaMaeId) : undefined;
      const nomeDaDisciplina = (mae?.rotulo ?? l.rotulo).replace(/^↳\s*/, "").toUpperCase();
      const rotulo = `↳ ${nomeDaDisciplina} – ${turma.cursoCodigo}`;
      const chave =
        l.instrutorId ??
        (l.responsavelColetivo ? `coletivo:${normalizarTexto(l.responsavelColetivo)}` : null);
      if (chave === null) {
        semInstrutor.push({
          turmaCodigo: turma.codigo,
          rotulo: nomeDaDisciplina,
          chPrevista: l.chPrevista,
        });
        continue;
      }
      if (l.responsavelColetivo && !coletivos.has(chave))
        coletivos.set(chave, l.responsavelColetivo);
      subitensPor.set(chave, [
        ...(subitensPor.get(chave) ?? []),
        {
          rotulo,
          turmaId: turma.id,
          turmaCodigo: turma.codigo,
          disciplinaId: mae?.disciplinaId ?? l.disciplinaId,
          porSemana,
          total,
        },
      ]);
    }
  }

  const linhaDe = (
    chave: string,
    rotulo: string,
    coletivo: boolean,
    instrutorId: string | null,
    inativo: boolean,
  ): LinhaDoInstrutor => {
    const subitens = subitensPor.get(chave) ?? [];
    const porSemana = new Map<string, number>();
    for (const s of subitens) for (const [seg, ta] of s.porSemana) somarEm(porSemana, seg, ta);
    return {
      chave,
      instrutorId,
      rotulo,
      coletivo,
      inativo,
      porSemana,
      total: subitens.reduce((a, s) => a + s.total, 0),
      subitens,
    };
  };

  const cadastrados = [...subitensPor.keys()].filter((k) => !k.startsWith("coletivo:"));
  const avisos: string[] = [];
  const paraOrdenar = cadastrados.map((id) => {
    const i = instrutores.get(id);
    if (i === undefined) avisos.push(`Instrutor ${id} do previsto não está no cadastro recebido.`);
    return {
      id,
      pg: i?.pg ?? "",
      nomeCompleto: i?.nomeCompleto ?? id,
      ...(i?.antiguidadeDeclarada !== undefined
        ? { antiguidadeDeclarada: i.antiguidadeDeclarada }
        : {}),
    };
  });
  const ordenacao = ordenarPorAntiguidade(paraOrdenar, entrada.escala);
  avisos.push(...ordenacao.avisos.map((a) => a.mensagem));

  const linhas: LinhaDoInstrutor[] = ordenacao.ordenados.map((o) => {
    const i = instrutores.get(o.id);
    return linhaDe(
      o.id,
      i ? rotuloDoInstrutor(i) : o.nomeCompleto,
      false,
      o.id,
      i ? !i.ativo : false,
    );
  });
  for (const [chave, texto] of [...coletivos].sort((a, b) => a[1].localeCompare(b[1], "pt-BR"))) {
    linhas.push(linhaDe(chave, texto, true, null, false));
  }
  return { semanas: entrada.semanas, linhas, semInstrutor, limite: entrada.limite, avisos };
}
