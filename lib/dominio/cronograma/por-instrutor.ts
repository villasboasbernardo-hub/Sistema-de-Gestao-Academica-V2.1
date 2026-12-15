/**
 * A visão por instrutor — o espelho da aba CARGA POR INSTRUTOR (spec 035, US3, FR-011).
 *
 * > *"Uma linha por instrutor com o total de TA da semana somando todas as turmas do ano e subitens "↳ disciplina – curso"
 * > expansíveis […]. Ordem por posto/graduação; coletivos (LHFC – todos os instrutores, Orientadores) no fim. Coluna TOTAL.
 * > Faixas de cor do total semanal: 1–4, 5–9, 10–15, 16–20 (acima do limite geral de 15), >20."* — pedido de 08/12/2026
 *
 * ⚠️ **QUEM É O INSTRUTOR DA LINHA É A FICHA DA TURMA** (emenda de 08/12/2026, D-E11): o subitem por instrutor é uma
 * designação; a linha de disciplina reparte a semana entre os designados na proporção da CH que a ficha dá
 * (`repartirNaSemana`). Coletivo não existe mais (a ficha não o aceita — D-E14): a linha sem designado vai para «sem instrutor».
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

import { compararCelula, type CelulaComparada } from "./comparacao";
import { repartirNaSemana } from "./designacoes";
import { ministradoPorDisciplina, SEM_DISCIPLINA, type Ministrado } from "./ministrado";
import { segundaDe, type SemanaDaGrade } from "./semanas";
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
  /**
   * No EXECUTADO: quem ministrou (`porInstrutorEDisciplina` de `executadoDaTurma`). Com ele, as linhas saem do que foi
   * LANÇADO — designado ou não —, uma por disciplina; sem ele (previsto), a semana é repartida entre os designados.
   */
  readonly ministrado?: Ministrado;
};

export type SubitemDoInstrutor = {
  /** `turmaId:disciplinaId` — a mesma no previsto e no executado, para a comparação casar pela disciplina, não pela posição. */
  readonly chave: string;
  /** «↳ MATEMÁTICA – C-Ap-HN». */
  readonly rotulo: string;
  /** A linha do previsto de onde veio. */
  readonly linhaId: string;
  readonly turmaId: string;
  readonly turmaCodigo: string;
  readonly disciplinaId: string | null;
  readonly porSemana: ReadonlyMap<string, number>;
  readonly total: number;
};

export type LinhaDoInstrutor = {
  /** O `id` do instrutor. */
  readonly chave: string;
  readonly instrutorId: string | null;
  readonly rotulo: string;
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
 * O EXECUTADO de uma turma, por instrutor (`RN-CRONOS-01`): para cada disciplina, quem a ministrou no DSA — esteja ou não
 * designado — e, com 0, o designado que não deu aula. ⚠️ UMA linha por disciplina e instrutor: a disciplina em partes («em
 * sala», «Prática») não conta a mesma aula duas vezes, porque a soma é da disciplina, nunca da linha da grade.
 */
function executadoPorInstrutor(
  turma: TurmaDaVisao & { readonly ministrado: Ministrado },
  nomeDe: (l: LinhaDoPrevisto) => string,
): { subitens: [string, SubitemDoInstrutor][]; semInstrutor: DisciplinaSemInstrutor[] } {
  const ministrado = ministradoPorDisciplina(turma.ministrado);
  const porId = new Map(turma.linhas.map((l) => [l.id, l]));
  const disciplinas = new Map<
    string,
    { linha: LinhaDoPrevisto; nome: string; ch: number | null; designados: Set<string> }
  >();
  const comSubitens = new Set(turma.linhas.flatMap((l) => (l.linhaMaeId ? [l.linhaMaeId] : [])));
  for (const l of turma.linhas) {
    if (l.tipo !== "disciplina" && l.tipo !== "subitem") continue;
    const mae = l.linhaMaeId ? porId.get(l.linhaMaeId) : undefined;
    const id = mae?.disciplinaId ?? l.disciplinaId ?? `linha:${l.id}`;
    const atual = disciplinas.get(id) ?? {
      linha: mae ?? l,
      nome: nomeDe(l),
      ch: (mae ?? l).chPrevista,
      designados: new Set<string>(),
    };
    /* A mãe com subitens não designa: quem está na visão é quem está nos subitens, como no previsto. */
    if (!comSubitens.has(l.id)) for (const i of l.instrutores) atual.designados.add(i.instrutorId);
    disciplinas.set(id, atual);
  }
  const subitens: [string, SubitemDoInstrutor][] = [];
  const semInstrutor: DisciplinaSemInstrutor[] = [];
  for (const [id, d] of disciplinas) {
    const deu = ministrado.get(id);
    const ids = new Set([...d.designados, ...(deu?.keys() ?? [])]);
    if (ids.size === 0) {
      semInstrutor.push({ turmaCodigo: turma.codigo, rotulo: d.nome, chPrevista: d.ch });
      continue;
    }
    for (const i of ids) {
      const porSemana = deu?.get(i) ?? new Map<string, number>();
      subitens.push([
        i,
        {
          chave: `${turma.id}:${id}`,
          rotulo: `↳ ${d.nome} – ${turma.cursoCodigo}`,
          linhaId: d.linha.id,
          turmaId: turma.id,
          turmaCodigo: turma.codigo,
          disciplinaId: id === SEM_DISCIPLINA ? null : id,
          porSemana,
          total: [...porSemana.values()].reduce((x, y) => x + y, 0),
        },
      ]);
    }
  }
  return { subitens, semInstrutor };
}

/**
 * Monta a visão: por instrutor, as células de TODAS as turmas do ano. No previsto, as linhas em que ele é designado na ficha,
 * com a semana repartida por ela; no executado (`ministrado`), as disciplinas que ele deu no DSA.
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

  for (const turma of entrada.turmas) {
    const maes = new Map(turma.linhas.filter((l) => l.tipo === "disciplina").map((l) => [l.id, l]));
    const comSubitens = new Set(
      turma.linhas
        .filter((l) => l.tipo === "subitem" && l.linhaMaeId)
        .map((l) => l.linhaMaeId as string),
    );
    const nomeDe = (l: LinhaDoPrevisto) =>
      ((l.linhaMaeId ? maes.get(l.linhaMaeId)?.rotulo : undefined) ?? l.rotulo)
        .replace(/^↳\s*/, "")
        .toUpperCase();
    if (turma.ministrado) {
      const ex = executadoPorInstrutor({ ...turma, ministrado: turma.ministrado }, nomeDe);
      for (const [id, x] of ex.subitens) subitensPor.set(id, [...(subitensPor.get(id) ?? []), x]);
      semInstrutor.push(...ex.semInstrutor);
      continue;
    }
    for (const l of turma.linhas) {
      if (l.tipo !== "disciplina" && l.tipo !== "subitem") continue;
      if (l.tipo === "disciplina" && comSubitens.has(l.id)) continue; // a mãe com subitens é a soma deles
      const mae = l.tipo === "subitem" && l.linhaMaeId ? maes.get(l.linhaMaeId) : undefined;
      const nomeDaDisciplina = nomeDe(l);
      const rotulo = `↳ ${nomeDaDisciplina} – ${turma.cursoCodigo}`;
      if (l.instrutores.length === 0) {
        semInstrutor.push({
          turmaCodigo: turma.codigo,
          rotulo: nomeDaDisciplina,
          chPrevista: l.chPrevista,
        });
        continue;
      }
      const porInstrutor = new Map<string, Map<string, number>>();
      for (const seg of segundas) {
        const parcelas = repartirNaSemana(turma.valor(l.id, seg) ?? 0, l.instrutores, l.simultaneo);
        for (const [id, ta] of parcelas) {
          if (ta === 0) continue;
          const m = porInstrutor.get(id) ?? new Map<string, number>();
          m.set(seg, (m.get(seg) ?? 0) + ta);
          porInstrutor.set(id, m);
        }
      }
      const vistos = new Set<string>();
      for (const i of l.instrutores) {
        if (vistos.has(i.instrutorId)) continue;
        vistos.add(i.instrutorId);
        const porSemana = porInstrutor.get(i.instrutorId) ?? new Map<string, number>();
        subitensPor.set(i.instrutorId, [
          ...(subitensPor.get(i.instrutorId) ?? []),
          {
            chave: `${turma.id}:${mae?.disciplinaId ?? l.disciplinaId ?? `linha:${l.id}`}`,
            rotulo,
            linhaId: l.id,
            turmaId: turma.id,
            turmaCodigo: turma.codigo,
            disciplinaId: mae?.disciplinaId ?? l.disciplinaId,
            porSemana,
            total: [...porSemana.values()].reduce((x, y) => x + y, 0),
          },
        ]);
      }
    }
  }

  const linhaDe = (
    chave: string,
    rotulo: string,
    instrutorId: string | null,
    inativo: boolean,
  ): LinhaDoInstrutor => {
    const subitens = subitensPor.get(chave) ?? [];
    const porSemana = new Map<string, number>();
    for (const x of subitens) for (const [seg, ta] of x.porSemana) somarEm(porSemana, seg, ta);
    return {
      chave,
      instrutorId,
      rotulo,
      inativo,
      porSemana,
      total: subitens.reduce((acc, x) => acc + x.total, 0),
      subitens,
    };
  };

  const cadastrados = [...subitensPor.keys()];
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
    return linhaDe(o.id, i ? rotuloDoInstrutor(i) : o.nomeCompleto, o.id, i ? !i.ativo : false);
  });
  return { semanas: entrada.semanas, linhas, semInstrutor, limite: entrada.limite, avisos };
}

export type ParteComparada = {
  readonly chave: string;
  readonly rotulo: string;
  /** Só as semanas com previsto ou executado. */
  readonly celulas: ReadonlyMap<string, CelulaComparada>;
  readonly executado: number;
  /** «200/64». */
  readonly totalTexto: string;
};

export type LinhaComparadaDoInstrutor = ParteComparada & {
  readonly instrutorId: string | null;
  readonly inativo: boolean;
  readonly subitens: readonly ParteComparada[];
};

/**
 * A COMPARAÇÃO por instrutor (`RN-CRONOS-03`: *"a granularidade semanal da comparação é a regra"*): em cada semana prevista OU
 * dada, «previsto/executado»; a prevista que passou e não foi dada sai «p/0», e a que não chegou, «p/—». O total também.
 *
 * ⚠️ O executado tem todo instrutor do previsto (o designado sem aula entra com 0), e por isso é ele que dá as linhas; a união
 *    é feita assim mesmo, para que um previsto sem par nunca desapareça.
 */
export function compararPorInstrutor(entrada: {
  readonly prevista: VisaoPorInstrutor;
  readonly executada: VisaoPorInstrutor;
  readonly hoje: string;
}): readonly LinhaComparadaDoInstrutor[] {
  const hojeSegunda = segundaDe(entrada.hoje);
  const vazio: ReadonlyMap<string, number> = new Map();
  const parte = (
    chave: string,
    rotulo: string,
    p: ReadonlyMap<string, number>,
    e: ReadonlyMap<string, number>,
  ): ParteComparada => {
    const celulas = new Map<string, CelulaComparada>();
    for (const segunda of [...new Set([...p.keys(), ...e.keys()])].sort())
      celulas.set(
        segunda,
        compararCelula({
          segunda,
          previsto: p.get(segunda) ?? 0,
          executado: e.get(segunda) ?? 0,
          hojeSegunda,
        }),
      );
    const soma = (m: ReadonlyMap<string, number>) => [...m.values()].reduce((a, b) => a + b, 0);
    return { chave, rotulo, celulas, executado: soma(e), totalTexto: `${soma(p)}/${soma(e)}` };
  };
  /** Os subitens somados pela chave (a disciplina em partes tem dois no previsto). */
  const porChave = (l: LinhaDoInstrutor | undefined) => {
    const mapa = new Map<string, { rotulo: string; porSemana: Map<string, number> }>();
    for (const s of l?.subitens ?? []) {
      const atual = mapa.get(s.chave) ?? { rotulo: s.rotulo, porSemana: new Map() };
      for (const [seg, ta] of s.porSemana) somarEm(atual.porSemana, seg, ta);
      mapa.set(s.chave, atual);
    }
    return mapa;
  };
  const previstas = new Map(entrada.prevista.linhas.map((l) => [l.chave, l]));
  const executadas = new Set(entrada.executada.linhas.map((l) => l.chave));
  const todas = [
    ...entrada.executada.linhas,
    ...entrada.prevista.linhas.filter((l) => !executadas.has(l.chave)),
  ];
  return todas.map((l) => {
    const p = porChave(previstas.get(l.chave));
    const e = porChave(executadas.has(l.chave) ? l : undefined);
    return {
      ...parte(
        l.chave,
        l.rotulo,
        previstas.get(l.chave)?.porSemana ?? vazio,
        executadas.has(l.chave) ? l.porSemana : vazio,
      ),
      instrutorId: l.instrutorId,
      inativo: l.inativo,
      subitens: [...new Set([...e.keys(), ...p.keys()])].map((chave) =>
        parte(
          chave,
          (e.get(chave) ?? p.get(chave))!.rotulo,
          p.get(chave)?.porSemana ?? vazio,
          e.get(chave)?.porSemana ?? vazio,
        ),
      ),
    };
  });
}
