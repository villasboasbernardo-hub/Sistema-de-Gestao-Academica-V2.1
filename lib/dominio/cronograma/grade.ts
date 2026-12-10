/**
 * A grade por turma — o espelho da aba CRONOS (spec 035, US1, FR-004, FR-008, FR-010).
 *
 * > *"Linhas na ordem da planilha: disciplinas (código romano + nome), com subitens "↳" […]; TOTAL DAS DISCIPLINAS; bloco
 * > Reserva (LP, Feriados, TR, Total reserva); Administração (AD); bloco Extraclasse […]; TOTAL GERAL; META […]. Colunas à
 * > direita: CH prevista, CH distribuída, SITUAÇÃO (CORRETO/ATENÇÃO), CH restante, INSTRUTOR."* — pedido de 08/12/2026
 *
 * ⚠️ **AS LINHAS DE TOTAL E A META NÃO SÃO GRAVADAS — são calculadas aqui** (C-14), como as fórmulas da planilha. A META vem de
 * quem chama (`capacidadeDaSemana` × regime da semana), porque ela depende do calendário e do regime, não do previsto.
 *
 * ⚠️ **A SITUAÇÃO É A DA PLANILHA**: CORRETO quando a distribuída (soma das semanas) é igual à prevista; ATENÇÃO quando não.
 * A comparação previsto × executado por semana (`RN-CRONOS-03`) mora em `comparacao.ts`, não aqui.
 *
 * ⚠️ **A LINHA-MÃE SOMA OS SUBITENS E O QUE ELA MESMA TEM**: na planilha a mãe não recebe carga própria; no executado, a aula
 * cujo instrutor não é de nenhum subitem cai na mãe — e a soma da turma continua certa.
 *
 * ⚠️ **NENHUMA COR AQUI, SÓ O PAPEL** (`PapelDaCelula`): quem desenha traduz para o token do tema.
 */
import type { SemanaDaGrade } from "./semanas";
import {
  LEGENDA_DA_GRADE,
  ROTULOS,
  SIGLAS,
  linhaADefinir,
  type InstrutorDaLinha,
  type LinhaDoPrevisto,
  type PapelDaCelula,
  type TipoDeLinha,
} from "./tipos";

export type ValorDaCelula = (linhaId: string, segunda: string) => number | null;

export type CelulaDaGrade = {
  readonly segunda: string;
  /** `null` = vazia (ou futura, no executado). */
  readonly ta: number | null;
  readonly papel: PapelDaCelula;
  /** O texto da semana especial, quando a célula está numa semana rotulada. */
  readonly texto: string | null;
};

export type LinhaDaGrade = {
  /** O `id` da linha do previsto, ou um nome fixo nas linhas calculadas (`total:disciplinas`…). */
  readonly chave: string;
  readonly tipo: TipoDeLinha | "total" | "meta";
  /** 0 = linha; 1 = subitem («↳»). */
  readonly nivel: 0 | 1;
  readonly sigla: string | null;
  readonly rotulo: string;
  readonly disciplinaId: string | null;
  /** Os designados na ficha da turma (D-E11) — lidos, nunca gravados no cronograma. */
  readonly instrutores: readonly InstrutorDaLinha[];
  /** «A definir» (disciplina/subitem sem ninguém designado na ficha). */
  readonly aDefinir: boolean;
  readonly celulas: readonly CelulaDaGrade[];
  readonly chPrevista: number | null;
  readonly distribuida: number;
  readonly situacao: "CORRETO" | "ATENÇÃO" | null;
  readonly restante: number | null;
  /** Só a célula de linha gravada é editável (a de total, a da mãe com subitens e a META não). */
  readonly editavel: boolean;
  readonly temSubitens: boolean;
};

export type GradePorTurma = {
  readonly semanas: readonly SemanaDaGrade[];
  readonly linhas: readonly LinhaDaGrade[];
  readonly legenda: typeof LEGENDA_DA_GRADE;
  /** As semanas cujo TOTAL GERAL ≠ META (as que a legenda destaca). */
  readonly semanasForaDaMeta: readonly string[];
};

const PAPEL_DO_TIPO: Readonly<Record<TipoDeLinha, PapelDaCelula>> = {
  disciplina: "disciplina",
  subitem: "disciplina",
  lp: "reserva",
  feriados: "reserva",
  tr: "reserva",
  administracao: "administracao",
  extraclasse: "extraclasse",
  semana_especial: "semana_especial",
};

/** O papel de uma semana especial: encerramento, sem aula (não conta) ou especial (conta — LHFC, RECON). */
export function papelDaSemanaEspecial(semana: SemanaDaGrade): PapelDaCelula | null {
  if (semana.rotuloEspecial === null) return null;
  if (semana.numero !== null) return "semana_especial";
  return /encerramento|formatura/i.test(semana.rotuloEspecial) ? "encerramento" : "sem_aula";
}

function somar(valores: readonly (number | null)[]): number {
  return valores.reduce<number>((s, v) => s + (v ?? 0), 0);
}

function celulasDe(
  semanas: readonly SemanaDaGrade[],
  valor: (segunda: string) => number | null,
  papel: PapelDaCelula,
): CelulaDaGrade[] {
  return semanas.map((s) => {
    const especial = papelDaSemanaEspecial(s);
    const ta = valor(s.segunda);
    const fora: PapelDaCelula | null = s.foraDoPeriodo && ta !== null ? "fora_do_periodo" : null;
    return {
      segunda: s.segunda,
      ta,
      papel: fora ?? especial ?? (ta === null ? "vazia" : papel),
      texto: s.rotuloEspecial,
    };
  });
}

function linhaCalculada(
  chave: string,
  tipo: "total" | "meta",
  sigla: string | null,
  rotulo: string,
  semanas: readonly SemanaDaGrade[],
  valor: (segunda: string) => number | null,
  chPrevista: number | null,
  papelDaCelula: (segunda: string, ta: number | null) => PapelDaCelula,
): LinhaDaGrade {
  const celulas = semanas.map((s) => {
    const ta = valor(s.segunda);
    return { segunda: s.segunda, ta, papel: papelDaCelula(s.segunda, ta), texto: null };
  });
  const distribuida = somar(celulas.map((c) => c.ta));
  return {
    chave,
    tipo,
    nivel: 0,
    sigla,
    rotulo,
    disciplinaId: null,
    instrutores: [],
    aDefinir: false,
    celulas,
    chPrevista,
    distribuida,
    situacao: chPrevista === null ? null : distribuida === chPrevista ? "CORRETO" : "ATENÇÃO",
    restante: chPrevista === null ? null : chPrevista - distribuida,
    editavel: false,
    temSubitens: false,
  };
}

/**
 * Monta a grade. `valor(linhaId, segunda)` dá o TA da célula (previsto gravado, ou executado somado); `meta(segunda)` dá os
 * TA disponíveis da semana, ou `null` quando não há regime (a META sai vazia, e nenhuma semana é marcada fora dela).
 */
export function montarGrade(entrada: {
  readonly semanas: readonly SemanaDaGrade[];
  readonly linhas: readonly LinhaDoPrevisto[];
  readonly valor: ValorDaCelula;
  readonly meta: (segunda: string) => number | null;
  /** `false` no executado e na comparação: nada é editável. */
  readonly editavel: boolean;
  /**
   * O valor da LINHA-MÃE com subitens, quando não é a soma deles: no executado, a mãe recebe o total da turma
   * (`vw_chd_por_fato`, uma vez por aula) e os subitens o que cada instrutor deu (a aula a dois conta inteira nos dois) —
   * somar os subitens contaria a aula duas vezes na turma (FR-007). Sem isto, a mãe é a soma (o previsto da planilha).
   */
  readonly valorDaLinhaMae?: ValorDaCelula;
}): GradePorTurma {
  const { semanas } = entrada;
  const linhas = [...entrada.linhas]
    .filter((l) => l.tipo !== "semana_especial")
    .sort((a, b) => a.ordem - b.ordem);
  const subitensDe = new Map<string, LinhaDoPrevisto[]>();
  for (const l of linhas) {
    if (l.tipo === "subitem" && l.linhaMaeId !== null) {
      const lista = subitensDe.get(l.linhaMaeId) ?? [];
      lista.push(l);
      subitensDe.set(l.linhaMaeId, lista);
    }
  }

  const porSemana = (ids: readonly string[]) => (segunda: string) => {
    const valores = ids.map((id) => entrada.valor(id, segunda));
    return valores.every((v) => v === null) ? null : somar(valores);
  };

  const linhaGravada = (l: LinhaDoPrevisto, nivel: 0 | 1): LinhaDaGrade => {
    const subitens = subitensDe.get(l.id) ?? [];
    const temSubitens = subitens.length > 0;
    const ids = [l.id, ...subitens.map((s) => s.id)];
    const papel: PapelDaCelula = temSubitens ? "linha_mae" : PAPEL_DO_TIPO[l.tipo];
    const valorDaMae = entrada.valorDaLinhaMae;
    const celulas = celulasDe(
      semanas,
      temSubitens && valorDaMae ? (segunda) => valorDaMae(l.id, segunda) : porSemana(ids),
      papel,
    );
    const chPrevista =
      l.chPrevista ?? (temSubitens ? somar(subitens.map((s) => s.chPrevista)) : null);
    const distribuida = somar(celulas.map((c) => c.ta));
    return {
      chave: l.id,
      tipo: l.tipo,
      nivel,
      sigla: l.sigla,
      rotulo: l.rotulo,
      disciplinaId: l.disciplinaId,
      instrutores: l.instrutores,
      aDefinir: linhaADefinir(l),
      celulas,
      chPrevista,
      distribuida,
      situacao: chPrevista === null ? null : distribuida === chPrevista ? "CORRETO" : "ATENÇÃO",
      restante: chPrevista === null ? null : chPrevista - distribuida,
      editavel: entrada.editavel && !temSubitens,
      temSubitens,
    };
  };

  const saida: LinhaDaGrade[] = [];
  const bloco = (tipos: readonly TipoDeLinha[]): LinhaDaGrade[] => {
    const doBloco: LinhaDaGrade[] = [];
    for (const l of linhas) {
      if (!tipos.includes(l.tipo) || l.tipo === "subitem") continue;
      doBloco.push(linhaGravada(l, 0));
      for (const s of subitensDe.get(l.id) ?? []) doBloco.push(linhaGravada(s, 1));
    }
    return doBloco;
  };
  const somaDoBloco = (b: readonly LinhaDaGrade[]) => (segunda: string) => {
    const topo = b.filter((l) => l.nivel === 0);
    const valores = topo.map((l) => l.celulas.find((c) => c.segunda === segunda)?.ta ?? null);
    return valores.every((v) => v === null) ? null : somar(valores);
  };
  const prevista = (b: readonly LinhaDaGrade[]) => {
    const topo = b.filter((l) => l.nivel === 0);
    return topo.length === 0 || topo.every((l) => l.chPrevista === null)
      ? null
      : somar(topo.map((l) => l.chPrevista));
  };
  const neutro = (_: string, ta: number | null): PapelDaCelula =>
    ta === null ? "vazia" : "disciplina";

  const disciplinas = bloco(["disciplina", "subitem"]);
  saida.push(...disciplinas);
  const totalDisciplinas = linhaCalculada(
    "total:disciplinas",
    "total",
    SIGLAS.totalDisciplinas,
    ROTULOS.totalDisciplinas,
    semanas,
    somaDoBloco(disciplinas),
    prevista(disciplinas),
    neutro,
  );
  saida.push(totalDisciplinas);

  const reserva = bloco(["lp", "feriados", "tr"]);
  saida.push(...reserva);
  const totalReserva = linhaCalculada(
    "total:reserva",
    "total",
    null,
    ROTULOS.totalReserva,
    semanas,
    somaDoBloco(reserva),
    prevista(reserva),
    (_, ta) => (ta === null ? "vazia" : "reserva"),
  );
  saida.push(totalReserva);

  const administracao = bloco(["administracao"]);
  saida.push(...administracao);
  const totalAdministracao = linhaCalculada(
    "total:administracao",
    "total",
    null,
    ROTULOS.totalAdministracao,
    semanas,
    somaDoBloco(administracao),
    prevista(administracao),
    (_, ta) => (ta === null ? "vazia" : "administracao"),
  );
  saida.push(totalAdministracao);

  const extraclasse = bloco(["extraclasse"]);
  saida.push(...extraclasse);
  const totalExtraclasse = linhaCalculada(
    "total:extraclasse",
    "total",
    SIGLAS.totalExtraclasse,
    ROTULOS.totalExtraclasse,
    semanas,
    somaDoBloco(extraclasse),
    prevista(extraclasse),
    (_, ta) => (ta === null ? "vazia" : "extraclasse"),
  );
  saida.push(totalExtraclasse);

  const totais = [totalDisciplinas, totalReserva, totalAdministracao, totalExtraclasse];
  const geral = (segunda: string) => {
    const valores = totais.map((t) => t.celulas.find((c) => c.segunda === segunda)?.ta ?? null);
    return valores.every((v) => v === null) ? null : somar(valores);
  };
  const semanasForaDaMeta: string[] = [];
  const totalGeral = linhaCalculada(
    "total:geral",
    "total",
    SIGLAS.totalGeral,
    ROTULOS.totalGeral,
    semanas,
    geral,
    prevista(totais),
    (segunda, ta) => {
      const m = entrada.meta(segunda);
      if (m === null) return ta === null ? "vazia" : "disciplina";
      const fecha = (ta ?? 0) === m;
      if (!fecha) semanasForaDaMeta.push(segunda);
      return fecha ? "total_fecha" : "total_nao_fecha";
    },
  );
  saida.push(totalGeral);

  saida.push(
    linhaCalculada(
      "meta",
      "meta",
      SIGLAS.meta,
      ROTULOS.meta,
      semanas,
      entrada.meta,
      null,
      (_, ta) => (ta === null ? "vazia" : "disciplina"),
    ),
  );

  return { semanas, linhas: saida, legenda: LEGENDA_DA_GRADE, semanasForaDaMeta };
}

/** O valor de uma célula a partir da lista gravada — o `valor` do previsto. */
export function valorDasCelulas(
  celulas: readonly { readonly linhaId: string; readonly semana: string; readonly ta: number }[],
): ValorDaCelula {
  const mapa = new Map<string, number>();
  for (const c of celulas)
    mapa.set(`${c.linhaId}|${c.semana}`, (mapa.get(`${c.linhaId}|${c.semana}`) ?? 0) + c.ta);
  return (linhaId, segunda) => mapa.get(`${linhaId}|${segunda}`) ?? null;
}
