/**
 * A leitura do cronograma (spec 035, Épico 7) — o que a tela e a impressão leem do banco, pela MESMA função (como o DSA).
 *
 * ⚠️ **O EXECUTADO DA TURMA VEM DE `vw_chd_por_fato`** — a base da ficha, do DSA e do saldo (SC-004): o cronograma não é o
 *    4º lugar que soma CHD. O executado POR INSTRUTOR vem de `lib/cronograma/ler-fatos-por-instrutor.ts` (abre os adicionais
 *    e traz as avaliações, sessões e vistas — spec 039).
 * ⚠️ **A META É `capacidadeDaSemana` × o regime da semana** (`regimeDaSemana`, a mesma resolução do DSA), descontando o
 *    feriado de dia inteiro que alcança a turma e o dia parado de dia inteiro (FR-008).
 * ⚠️ **TUDO EM PÁGINAS DE 1.000** onde pode passar disso (`lerTodasAsPaginas`, DP-5): o `max_rows` corta sem erro.
 * ⚠️ «NÃO HÁ» × «VOCÊ NÃO VÊ» (gotcha 4): quem lê devolve `error` quando há erro, e lista vazia quando a RLS nega — a tela
 *    distingue pela permissão.
 */
import { COLUNAS_DA_ABRANGENCIA, linhasComAbrangencia } from "@/lib/calendario/abrangencia";
import { escalaDeLinhas, type EscalaDeAntiguidade } from "@/lib/dominio/antiguidade";
import { alcancaTurma } from "@/lib/dominio/calendario";
import type {
  AlocacaoDeSala,
  OcupacaoAnonima,
  SalaDaGrade,
} from "@/lib/dominio/cronograma/alocacao-de-salas";
import {
  executadoDaTurma,
  fatosDeReserva,
  linhasPadraoDoExecutado,
  type DiaBloqueadoDaTurma,
  type ExecutadoDaTurma,
  type FatoExecutado,
} from "@/lib/dominio/cronograma/executado";
import {
  semanasDaTurma,
  type SemanaDaGrade,
  type SemanaEspecial,
} from "@/lib/dominio/cronograma/semanas";
import type { CelulaDoPrevisto, LinhaDoPrevisto } from "@/lib/dominio/cronograma/tipos";
import { ligarAsDesignacoes, type LinhaGravada } from "@/lib/dominio/cronograma/designacoes";
import { lerDesignacoesDasTurmas } from "@/lib/cronograma/ler-designacoes";
import { lerFatosPorInstrutor } from "@/lib/cronograma/ler-fatos-por-instrutor";
import { lerTaForaDoDsa } from "@/lib/cronograma/ler-ta-fora-do-dsa";
import type { LancamentoForaDoDsa } from "@/lib/dominio/ta-fora-do-dsa";
import type { DisciplinaNomeada } from "@/lib/dominio/cronograma/ministrado";
import { capacidadeDaSemana, type FeriadoDaSemana } from "@/lib/dominio/dsa/capacidade";
import { regimeDaSemana } from "@/lib/dominio/dsa/regime-da-semana";
import type { InstrutorDaVisao } from "@/lib/dominio/cronograma/por-instrutor";
import { contagemNaPrimeira, lerTodasAsPaginas } from "@/lib/supabase/paginacao";
import type { criarClienteDeServidor } from "@/lib/supabase/server";

import type { TurmaDoCronograma } from "./consulta";

export type Cliente = Awaited<ReturnType<typeof criarClienteDeServidor>>;

type Resultado<T> = { readonly dados: T; readonly erro: string | null };

const erroDe = (e: { message: string } | null | undefined) => (e ? e.message : null);

/* ------------------------------------------------------------------ turmas */

export async function lerTurmasDoAno(
  supabase: Cliente,
  ano: number,
): Promise<Resultado<readonly TurmaDoCronograma[]>> {
  const [{ data, error }, { data: arquivadas }] = await Promise.all([
    supabase
      .from("turmas")
      .select(
        "id, codigo, turma, ano_letivo, status, modalidade, data_inicio, data_termino, inicio_etapa_presencial, termino_etapa_presencial, sala_alocada, regime_de_horario_id, curso:cursos(id, codigo, nome_curso, classificacao)",
      )
      .eq("ano_letivo", ano),
    supabase.from("vw_turmas_arquivadas").select("turma_id"),
  ]);
  const setArquivadas = new Set(
    ((arquivadas ?? []) as { turma_id: string | null }[]).map((a) => a.turma_id),
  );
  const turmas = (
    (data ?? []) as unknown as {
      id: string;
      codigo: string;
      turma: string | null;
      ano_letivo: number;
      status: string;
      modalidade: string | null;
      data_inicio: string | null;
      data_termino: string | null;
      inicio_etapa_presencial: string | null;
      termino_etapa_presencial: string | null;
      sala_alocada: string | null;
      regime_de_horario_id: string | null;
      curso: {
        id: string;
        codigo: string;
        nome_curso: string;
        classificacao: string | null;
      } | null;
    }[]
  ).map((t) => ({
    id: t.id,
    codigo: t.codigo,
    turma: t.turma,
    ano: t.ano_letivo,
    cursoId: t.curso?.id ?? "",
    cursoCodigo: t.curso?.codigo ?? "",
    nomeCurso: t.curso?.nome_curso ?? "",
    classificacao: t.curso?.classificacao ?? null,
    modalidade: t.modalidade,
    status: t.status,
    dataInicio: t.data_inicio,
    dataTermino: t.data_termino,
    inicioEtapaPresencial: t.inicio_etapa_presencial,
    terminoEtapaPresencial: t.termino_etapa_presencial,
    salaAlocada: t.sala_alocada,
    regimeDeHorarioId: t.regime_de_horario_id,
    arquivada: setArquivadas.has(t.id),
  }));
  return { dados: turmas, erro: erroDe(error) };
}

/* ------------------------------------------------------------------ o previsto */

export type PrevistoDaTurma = {
  readonly linhas: readonly LinhaDoPrevisto[];
  readonly celulas: readonly CelulaDoPrevisto[];
  readonly especiais: readonly SemanaEspecial[];
  readonly temPrevisto: boolean;
};

export async function lerPrevisto(
  supabase: Cliente,
  turmaIds: readonly string[],
): Promise<Resultado<ReadonlyMap<string, PrevistoDaTurma>>> {
  const vazio = new Map<string, PrevistoDaTurma>();
  if (turmaIds.length === 0) return { dados: vazio, erro: null };
  const [linhas, celulas, designacoes] = await Promise.all([
    lerTodasAsPaginas((f) =>
      supabase
        .from("cronograma_linhas")
        .select("*", contagemNaPrimeira(f))
        .in("turma_id", [...turmaIds])
        .eq("status", "ativo")
        .order("ordem")
        .range(f.de, f.ate),
    ),
    lerTodasAsPaginas((f) =>
      supabase
        .from("cronograma_celulas")
        .select("linha_id, turma_id, semana, ta", contagemNaPrimeira(f))
        .in("turma_id", [...turmaIds])
        .eq("status", "ativo")
        .order("id")
        .range(f.de, f.ate),
    ),
    // D-E11: quem ministra é a FICHA da turma — o cronograma não guarda instrutor.
    lerDesignacoesDasTurmas(supabase, turmaIds),
  ]);
  const erro = linhas.error?.message ?? celulas.error?.message ?? designacoes.erro ?? null;
  const porTurma = new Map<string, { linhas: LinhaGravada[]; celulas: CelulaDoPrevisto[] }>();
  for (const l of (linhas.data ?? []) as Record<string, unknown>[]) {
    const t = l.turma_id as string;
    const atual = porTurma.get(t) ?? { linhas: [], celulas: [] };
    atual.linhas.push({
      id: l.id as string,
      tipo: l.tipo as LinhaDoPrevisto["tipo"],
      linhaMaeId: (l.linha_mae_id as string | null) ?? null,
      disciplinaId: (l.disciplina_id as string | null) ?? null,
      rotulo: l.rotulo as string,
      sigla: (l.sigla as string | null) ?? null,
      parte: (l.parte as string | null) ?? null,
      designacaoId: (l.turma_disciplina_instrutor_id as string | null) ?? null,
      chPrevista: (l.ch_prevista as number | null) ?? null,
      contaNaNumeracao: l.conta_na_numeracao as boolean,
      ordem: l.ordem as number,
    });
    porTurma.set(t, atual);
  }
  for (const c of (celulas.data ?? []) as {
    linha_id: string;
    turma_id: string;
    semana: string;
    ta: number;
  }[]) {
    const atual = porTurma.get(c.turma_id) ?? { linhas: [], celulas: [] };
    atual.celulas.push({ linhaId: c.linha_id, semana: c.semana, ta: c.ta });
    porTurma.set(c.turma_id, atual);
  }
  for (const id of turmaIds) {
    const gravadas = porTurma.get(id) ?? { linhas: [], celulas: [] };
    const p = {
      linhas: ligarAsDesignacoes(
        gravadas.linhas,
        designacoes.dados.filter((d) => d.turmaId === id),
      ),
      celulas: gravadas.celulas,
    };
    const especiais: SemanaEspecial[] = [];
    for (const l of p.linhas.filter((x) => x.tipo === "semana_especial")) {
      for (const c of p.celulas.filter((x) => x.linhaId === l.id))
        especiais.push({
          segunda: c.semana,
          rotulo: l.rotulo,
          contaNaNumeracao: l.contaNaNumeracao,
        });
    }
    vazio.set(id, {
      linhas: p.linhas,
      celulas: p.celulas,
      especiais,
      temPrevisto: p.linhas.some((l) => l.tipo !== "semana_especial"),
    });
  }
  return { dados: vazio, erro };
}

/* ------------------------------------------------------------------ os habilitados (a lista que a ficha oferece — D-E11) */

/** `disciplinaId` → os instrutores habilitados nela (`instrutor_disciplina` ativo). */
export async function lerHabilitados(
  supabase: Cliente,
  disciplinaIds: readonly string[],
): Promise<Readonly<Record<string, readonly string[]>>> {
  const ids = [...new Set(disciplinaIds)];
  if (ids.length === 0) return {};
  const { data } = await supabase
    .from("instrutor_disciplina")
    .select("instrutor_id, disciplina_id")
    .in("disciplina_id", ids)
    .eq("status", "ativo")
    .limit(5000);
  const mapa: Record<string, string[]> = {};
  for (const h of (data ?? []) as { instrutor_id: string; disciplina_id: string | null }[]) {
    if (!h.disciplina_id) continue;
    (mapa[h.disciplina_id] ??= []).push(h.instrutor_id);
  }
  return mapa;
}

/* ------------------------------------------------------------------ as disciplinas da turma (para a turma sem previsto) */

export type DisciplinaDaTurma = {
  readonly id: string;
  readonly codigo: string;
  readonly nome: string;
  readonly chPrevista: number | null;
};

export async function lerDisciplinasDasTurmas(
  supabase: Cliente,
  turmaIds: readonly string[],
): Promise<ReadonlyMap<string, readonly DisciplinaDaTurma[]>> {
  const mapa = new Map<string, DisciplinaDaTurma[]>();
  if (turmaIds.length === 0) return mapa;
  const { data } = await supabase
    .from("turma_disciplina")
    .select(
      "turma_id, disciplina:disciplinas(id, cod_disciplina, nome_disciplina, carga_horaria_tempos)",
    )
    .in("turma_id", [...turmaIds])
    .eq("status", "ativo");
  for (const l of (data ?? []) as unknown as {
    turma_id: string;
    disciplina: {
      id: string;
      cod_disciplina: string;
      nome_disciplina: string;
      carga_horaria_tempos: number | null;
    } | null;
  }[]) {
    if (!l.disciplina) continue;
    mapa.set(l.turma_id, [
      ...(mapa.get(l.turma_id) ?? []),
      {
        id: l.disciplina.id,
        codigo: l.disciplina.cod_disciplina,
        nome: l.disciplina.nome_disciplina,
        chPrevista: l.disciplina.carga_horaria_tempos,
      },
    ]);
  }
  return mapa;
}

/** O código e o nome das disciplinas que têm lançamento e não têm linha na grade — para o aviso as nomear (TC-009). */
export async function lerNomesDasDisciplinas(
  supabase: Cliente,
  ids: readonly string[],
): Promise<ReadonlyMap<string, DisciplinaNomeada>> {
  if (ids.length === 0) return new Map();
  const { data } = await supabase
    .from("disciplinas")
    .select("id, cod_disciplina, nome_disciplina")
    .in("id", [...ids]);
  return new Map(
    ((data ?? []) as { id: string; cod_disciplina: string; nome_disciplina: string }[]).map((d) => [
      d.id,
      { codigo: d.cod_disciplina, nome: d.nome_disciplina },
    ]),
  );
}

/** As disciplinas com CHD lançada na turma, dos dois lados da leitura. */
export function disciplinasDosFatos(fatos: FatosDaTurma): readonly string[] {
  return [
    ...new Set(
      [...fatos.daTurma, ...fatos.porInstrutor].flatMap((f) =>
        f.categoria === "CHD" && f.disciplinaId ? [f.disciplinaId] : [],
      ),
    ),
  ];
}

/** As linhas da grade de uma turma: as do previsto, ou as padrão (uma por disciplina + as cinco) quando não há previsto. */
export function linhasDaGrade(
  previsto: PrevistoDaTurma | undefined,
  disciplinas: readonly DisciplinaDaTurma[],
): readonly LinhaDoPrevisto[] {
  if (previsto?.temPrevisto) return previsto.linhas;
  return linhasPadraoDoExecutado(
    [...disciplinas].sort((a, b) => a.codigo.localeCompare(b.codigo, "pt-BR", { numeric: true })),
  );
}

/* ------------------------------------------------------------------ o regime e a META */

export type MetaDaTurma = {
  /** A segunda-feira → TA disponíveis (`null` = sem regime). */
  readonly meta: (segunda: string) => number | null;
  /** TA/dia no dia (para o valor em TA do LP e do feriado). */
  readonly temposPorDia: (data: string) => number | null;
  /**
   * Os dias parados da turma na janela, com o tipo: feriado de dia inteiro e parada, de dia inteiro ou de parte (`parte`).
   * ⚠️ A parte do dia conta no EXECUTADO com os tempos dela e não reduz a META (spec 040, TC-002).
   */
  readonly diasBloqueados: readonly (DiaBloqueadoDaTurma & { readonly descricao: string })[];
};

export async function lerMeta(
  supabase: Cliente,
  turma: TurmaDoCronograma,
  semanas: readonly SemanaDaGrade[],
): Promise<MetaDaTurma> {
  const de = semanas[0]?.segunda;
  const ate = semanas.at(-1)?.dias.at(-1);
  const vazio: MetaDaTurma = { meta: () => null, temposPorDia: () => null, diasBloqueados: [] };
  if (!de || !ate) return vazio;
  const anos = [...new Set(semanas.map((s) => s.iso.ano))];
  const [regimeDoCurso, regimeDaTurma, registros, vigencias, feriados, paradas, tiposDeParada] =
    await Promise.all([
      supabase
        .from("vw_cursos_regime_vigente")
        .select("regime_padrao_tempos, limite_diario_ead_horas")
        .eq("curso_id", turma.cursoId)
        .maybeSingle(),
      turma.regimeDeHorarioId
        ? supabase
            .from("regimes_de_horario")
            .select("regime_tempos")
            .eq("id", turma.regimeDeHorarioId)
            .maybeSingle()
        : Promise.resolve({ data: null }),
      supabase
        .from("dsa_regime_da_semana")
        .select("ano, semana, origem, regime_tempos")
        .eq("turma_id", turma.id)
        .eq("status", "ativo")
        .in("ano", anos),
      supabase
        .from("turma_regime_vigencia")
        .select("vigente_de, regime:regimes_de_horario(regime_tempos)")
        .eq("turma_id", turma.id)
        .eq("status", "ativo"),
      /* FR-015 da spec 023: toda leitura de `feriados` pede a abrangência junto, e filtra pela turma antes de decidir. */
      supabase
        .from("feriados")
        .select(`id, data, descricao, impacto, tipo_parada_id, ${COLUNAS_DA_ABRANGENCIA}`)
        .eq("status", "ativo")
        .gte("data", de)
        .lte("data", ate),
      supabase
        .from("dias_parados")
        .select("data, ta_inicial, tempos, tipo_parada_id, motivo, turma_id")
        .eq("status", "ativo")
        .gte("data", de)
        .lte("data", ate)
        .order("data")
        .order("ta_inicial")
        .order("codigo"),
      supabase.from("config_listas").select("id, valor").eq("lista", "tipos_parada"),
    ]);
  const doCurso =
    (regimeDoCurso.data as {
      regime_padrao_tempos: number | null;
      limite_diario_ead_horas: number | null;
    } | null) ?? null;
  const daTurma = (regimeDaTurma.data as { regime_tempos: number } | null)?.regime_tempos ?? null;
  const porSemana = new Map<
    string,
    { regime: number | null; origem: "gravado" | "so_esta_semana" }
  >();
  for (const r of (registros.data ?? []) as {
    ano: number;
    semana: number;
    origem: string;
    regime_tempos: number | null;
  }[]) {
    porSemana.set(`${r.ano}-${r.semana}`, {
      /* Regime nulo na semana gravada é o DO CURSO (como no DSA e no andamento), e não «sem regime» — spec 040, TC-001. */
      regime: r.regime_tempos ?? doCurso?.regime_padrao_tempos ?? null,
      origem: r.origem === "so_esta_semana" ? "so_esta_semana" : "gravado",
    });
  }
  const vigenciasDaTurma = (
    (vigencias.data ?? []) as unknown as {
      vigente_de: string;
      regime: { regime_tempos: number } | null;
    }[]
  ).map((v) => ({
    vigenteDe: v.vigente_de,
    regime: v.regime?.regime_tempos ?? null,
  }));
  const tipoPorId = new Map(
    ((tiposDeParada.data ?? []) as { id: string; valor: string }[]).map((t) => [t.id, t.valor]),
  );
  const diasBloqueados: (DiaBloqueadoDaTurma & { descricao: string })[] = [];
  for (const f of linhasComAbrangencia<{
    id: string;
    data: string;
    descricao: string;
    impacto: string;
    tipo_parada_id: string | null;
  }>(feriados.data)) {
    if (!alcancaTurma(f.turmas, turma.id)) continue;
    if (f.impacto !== "dia_inteiro") continue;
    const tipo = f.tipo_parada_id ? tipoPorId.get(f.tipo_parada_id) : undefined;
    diasBloqueados.push({
      data: f.data.slice(0, 10),
      tipo: tipo === "LP" ? "LP" : "FE",
      descricao: f.descricao,
    });
  }
  for (const p of (paradas.data ?? []) as {
    data: string;
    ta_inicial: number | null;
    tempos: number | null;
    tipo_parada_id: string;
    motivo: string;
    turma_id: string | null;
  }[]) {
    if (p.turma_id !== null && p.turma_id !== turma.id) continue;
    const tipo = tipoPorId.get(p.tipo_parada_id);
    diasBloqueados.push({
      data: p.data.slice(0, 10),
      tipo: tipo === "LP" ? "LP" : "FE",
      descricao: p.motivo,
      parte: p.ta_inicial === null ? null : { taInicial: p.ta_inicial, tempos: p.tempos ?? 0 },
    });
  }
  /* Só o dia inteiro reduz a META: a parte do dia não zera o dia. */
  const bloqueios: FeriadoDaSemana[] = diasBloqueados
    .filter((d) => !d.parte)
    .map((d) => ({ data: d.data, descricao: d.descricao, impacto: "dia_inteiro" }));
  const semanaDe = new Map(semanas.map((s) => [s.segunda, s]));

  const temposDaSemana = (segunda: string): number | null => {
    const s = semanaDe.get(segunda);
    if (!s) return null;
    if (s.fase === "a_distancia") return doCurso?.limite_diario_ead_horas ?? null;
    const r = regimeDaSemana<number | null>({
      segunda,
      registro: porSemana.get(`${s.iso.ano}-${s.iso.numero}`) ?? null,
      vigenciasDaTurma,
      daTurma,
      doCurso: doCurso?.regime_padrao_tempos ?? null,
    });
    return r.regime;
  };
  const semanaDoDia = (data: string): SemanaDaGrade | undefined =>
    semanas.find((s) => s.dias.includes(data.slice(0, 10)));
  return {
    meta: (segunda) => {
      const s = semanaDe.get(segunda);
      if (!s) return null;
      if (s.rotuloEspecial !== null && s.numero === null) return 0;
      const cap = capacidadeDaSemana({
        dias: s.dias.slice(0, 5),
        feriados: bloqueios,
        temposPorDia: temposDaSemana(segunda),
      });
      return cap ? cap.ta : null;
    },
    temposPorDia: (data) => {
      const s = semanaDoDia(data);
      return s ? temposDaSemana(s.segunda) : null;
    },
    diasBloqueados,
  };
}

/* ------------------------------------------------------------------ o executado */

export type FatosDaTurma = {
  readonly daTurma: readonly FatoExecutado[];
  readonly porInstrutor: readonly FatoExecutado[];
  /** Os TA fora do DSA que já estão nos dois acima, com a origem — só para o aviso (spec 040); nunca somar de novo. */
  readonly foraDoDsa: readonly LancamentoForaDoDsa[];
  readonly erro: string | null;
};

const categoriaDaAtividade = (
  categoria: string,
  contaComo: string | null,
): FatoExecutado["categoria"] => {
  if (contaComo === "CHD") return "CHD";
  if (categoria === "AEC") return "AEC";
  if (categoria === "TAD") return "AD";
  if (categoria === "TR") return "TR";
  return "EI";
};

/**
 * Os fatos das turmas — TODOS, sem recorte de data: o que caiu fora do período da turma é nomeado no aviso (TC-009), e antes
 * a leitura o cortava sem dizer. ⚠️ `daTurma` é de `vw_chd_por_fato` (a aula uma vez, avaliações incluídas); `porInstrutor` é
 * de `lerFatosPorInstrutor` (a aula inteira em cada um, avaliações ao responsável). Os dois nunca se somam.
 */
export async function lerFatos(
  supabase: Cliente,
  turmaIds: readonly string[],
): Promise<ReadonlyMap<string, FatosDaTurma>> {
  const mapa = new Map<
    string,
    {
      daTurma: FatoExecutado[];
      porInstrutor: FatoExecutado[];
      foraDoDsa: LancamentoForaDoDsa[];
      erro: string | null;
    }
  >();
  for (const id of turmaIds)
    mapa.set(id, { daTurma: [], porInstrutor: [], foraDoDsa: [], erro: null });
  if (turmaIds.length === 0) return mapa;
  const [chd, atividades, porInstrutor, foraDoDsa] = await Promise.all([
    lerTodasAsPaginas((f) =>
      supabase
        .from("vw_chd_por_fato")
        .select("turma_id, disciplina_id, data, tempos, origem", contagemNaPrimeira(f))
        .in("turma_id", [...turmaIds])
        /* Ordem total nas colunas lidas: as páginas vêm em paralelo, e só por `data` uma linha poderia sair em duas. */
        .order("data")
        .order("turma_id")
        .order("disciplina_id")
        .order("origem")
        .order("tempos")
        .range(f.de, f.ate),
    ),
    lerTodasAsPaginas((f) =>
      supabase
        .from("atividades_nao_letivas")
        .select(
          "turma_id, data, tempos_consumidos, categoria_normativa, conta_como, instrutor_id, tipo:config_listas!atividades_nao_letivas_tipo_atividade_id_fkey(valor)",
          contagemNaPrimeira(f),
        )
        .in("turma_id", [...turmaIds])
        .eq("status", "ativo")
        .eq("salvo", true)
        .order("id")
        .range(f.de, f.ate),
    ),
    lerFatosPorInstrutor(supabase, turmaIds),
    lerTaForaDoDsa(supabase, { turmaIds }),
  ]);
  const erro =
    chd.error?.message ?? atividades.error?.message ?? porInstrutor.erro ?? foraDoDsa.erro ?? null;
  for (const l of foraDoDsa.dados) mapa.get(l.turmaId)?.foraDoDsa.push(l);
  for (const r of (chd.data ?? []) as {
    turma_id: string;
    disciplina_id: string | null;
    data: string;
    tempos: number;
  }[]) {
    mapa.get(r.turma_id)?.daTurma.push({
      data: r.data,
      tempos: Number(r.tempos),
      categoria: "CHD",
      disciplinaId: r.disciplina_id,
      instrutorIds: [],
      tipo: null,
    });
  }
  for (const a of (atividades.data ?? []) as unknown as {
    turma_id: string;
    data: string;
    tempos_consumidos: number;
    categoria_normativa: string;
    conta_como: string | null;
    instrutor_id: string | null;
    tipo: { valor: string } | null;
  }[]) {
    const categoria = categoriaDaAtividade(a.categoria_normativa, a.conta_como);
    if (categoria === "CHD") continue; // já está em vw_chd_por_fato
    mapa.get(a.turma_id)?.daTurma.push({
      data: a.data,
      tempos: a.tempos_consumidos,
      categoria,
      disciplinaId: null,
      instrutorIds: a.instrutor_id ? [a.instrutor_id] : [],
      tipo: a.tipo?.valor ?? null,
    });
  }
  for (const r of porInstrutor.dados) {
    mapa.get(r.turmaId)?.porInstrutor.push({
      data: r.data,
      tempos: r.tempos,
      categoria: categoriaDaAtividade(r.categoria, r.categoria === "CHD" ? "CHD" : null),
      disciplinaId: r.disciplinaId,
      instrutorIds: [r.instrutorId],
      tipo: null,
    });
  }
  for (const v of mapa.values()) (v as { erro: string | null }).erro = erro;
  return mapa;
}

/** O executado de uma turma pronto para a grade: o da turma (uma vez por aula) e o por instrutor (inteiro em cada um). */
export function executadoPronto(entrada: {
  readonly semanas: readonly SemanaDaGrade[];
  readonly linhas: readonly LinhaDoPrevisto[];
  readonly fatos: FatosDaTurma;
  readonly meta: MetaDaTurma;
  readonly hoje: string;
}): { readonly daTurma: ExecutadoDaTurma; readonly porInstrutor: ExecutadoDaTurma } {
  const reserva = fatosDeReserva({
    diasBloqueados: entrada.meta.diasBloqueados,
    temposPorDia: entrada.meta.temposPorDia,
  });
  return {
    daTurma: executadoDaTurma({
      semanas: entrada.semanas,
      linhas: entrada.linhas,
      fatos: [...entrada.fatos.daTurma, ...reserva],
      hoje: entrada.hoje,
    }),
    porInstrutor: executadoDaTurma({
      semanas: entrada.semanas,
      linhas: entrada.linhas,
      fatos: entrada.fatos.porInstrutor,
      hoje: entrada.hoje,
    }),
  };
}

/** As semanas da grade de uma turma, com as especiais do previsto. */
export function semanasDaGrade(
  turma: TurmaDoCronograma,
  previsto: PrevistoDaTurma | undefined,
): readonly SemanaDaGrade[] {
  return semanasDaTurma({
    turma: {
      modalidade: turma.modalidade,
      inicioEtapaPresencial: turma.inicioEtapaPresencial,
      terminoEtapaPresencial: turma.terminoEtapaPresencial,
      dataInicio: turma.dataInicio,
      dataTermino: turma.dataTermino,
    },
    especiais: previsto?.especiais ?? [],
  });
}

/* ------------------------------------------------------------------ instrutores, escala, parâmetro */

/**
 * Os instrutores (ativos e inativos — o inativo ainda tem linha no previsto), **na antiguidade do banco** (`RN-ANT-01`,
 * `SC-002.1`: toda lista de instrutor pede `ordem_antiguidade`; a visão reordena com `ordenarPorAntiguidade` por cima).
 */
export async function lerInstrutores(
  supabase: Cliente,
): Promise<Resultado<readonly (InstrutorDaVisao & { readonly codigo: string })[]>> {
  const { data, error } = await supabase
    .from("vw_instrutores")
    .select(
      "id, codigo, posto_graduacao, esp_hab_obs, nome_completo, nome_guerra, antiguidade_declarada_num, status",
    )
    .order("ordem_antiguidade");
  return {
    dados: (
      (data ?? []) as {
        id: string;
        codigo: string;
        posto_graduacao: string;
        esp_hab_obs: string | null;
        nome_completo: string;
        nome_guerra: string | null;
        antiguidade_declarada_num: number | null;
        status: string;
      }[]
    ).map((i) => ({
      id: i.id,
      codigo: i.codigo,
      pg: i.posto_graduacao,
      especialidade: i.esp_hab_obs,
      nomeCompleto: i.nome_completo,
      nomeDeGuerra: i.nome_guerra,
      antiguidadeDeclarada: i.antiguidade_declarada_num,
      ativo: i.status === "ativo",
    })),
    erro: erroDe(error),
  };
}

export async function lerEscala(supabase: Cliente): Promise<EscalaDeAntiguidade> {
  const { data } = await supabase
    .from("config_listas")
    .select("valor, ordem, ativo")
    .eq("lista", "escala_antiguidade");
  return escalaDeLinhas(
    ((data ?? []) as { valor: string; ordem: number | null; ativo: boolean }[]).map((l) => ({
      valor: l.valor,
      ordem: l.ordem ?? 0,
      ativo: l.ativo,
    })),
  );
}

export async function lerLimiteSemanal(supabase: Cliente): Promise<number> {
  const { data } = await supabase
    .from("config_parametros")
    .select("valor")
    .eq("chave", "cronograma.limite_semanal_instrutor")
    .eq("status", "ativo")
    .maybeSingle();
  const n = Number(data?.valor);
  return Number.isInteger(n) && n > 0 ? n : 15;
}

/* ------------------------------------------------------------------ salas e alocações */

export async function lerSalas(supabase: Cliente): Promise<readonly SalaDaGrade[]> {
  const { data } = await supabase
    .from("config_listas")
    .select("id, valor, ativo, metadados, ordem")
    .eq("lista", "salas")
    .order("ordem");
  return ((data ?? []) as { id: string; valor: string; ativo: boolean; metadados: unknown }[]).map(
    (s) => ({
      id: s.id,
      nome: s.valor,
      virtual:
        typeof s.metadados === "object" &&
        s.metadados !== null &&
        (s.metadados as { ambiente_virtual?: unknown }).ambiente_virtual === true,
      ativa: s.ativo,
    }),
  );
}

export async function lerAlocacoes(
  supabase: Cliente,
  turmas: readonly TurmaDoCronograma[],
): Promise<
  Resultado<
    readonly (AlocacaoDeSala & { readonly observacao: string | null; readonly origem: string })[]
  >
> {
  if (turmas.length === 0) return { dados: [], erro: null };
  const porId = new Map(turmas.map((t) => [t.id, t]));
  const { data, error } = await supabase
    .from("alocacoes_de_sala")
    .select("id, turma_id, sala_id, inicio, fim, origem, observacao")
    .in(
      "turma_id",
      turmas.map((t) => t.id),
    )
    .eq("status", "ativo")
    .order("inicio");
  return {
    dados: (
      (data ?? []) as {
        id: string;
        turma_id: string;
        sala_id: string;
        inicio: string;
        fim: string;
        origem: string;
        observacao: string | null;
      }[]
    ).map((a) => {
      const t = porId.get(a.turma_id);
      return {
        id: a.id,
        salaId: a.sala_id,
        turmaId: a.turma_id,
        turmaCodigo: t?.codigo ?? a.turma_id,
        cursoCodigo: t?.cursoCodigo ?? "",
        classificacao: t?.classificacao ?? null,
        inicio: a.inicio,
        fim: a.fim,
        observacao: a.observacao,
        origem: a.origem,
      };
    }),
    erro: erroDe(error),
  };
}

/**
 * As salas ocupadas por turma que a pessoa não vê, sem dizer qual (Bloco 25). Vazio para quem não é restrito a EAD.
 */
export async function lerOcupacaoForaDoAlcance(
  supabase: Cliente,
  ano: number,
): Promise<Resultado<readonly OcupacaoAnonima[]>> {
  const { data, error } = await supabase.rpc("ocupacao_de_salas_fora_do_alcance", { p_ano: ano });
  return {
    dados: ((data ?? []) as { sala_id: string; inicio: string; fim: string }[]).map((o) => ({
      salaId: o.sala_id,
      inicio: o.inicio,
      fim: o.fim,
    })),
    erro: erroDe(error),
  };
}

/** As turmas do MESMO curso (qualquer ano) que já têm cronograma previsto — as candidatas à cópia (US9). */
export async function lerTurmasComPrevistoDoCurso(
  supabase: Cliente,
  cursoId: string,
  exceto: string,
): Promise<readonly { readonly id: string; readonly rotulo: string }[]> {
  const { data: turmas } = await supabase
    .from("turmas")
    .select("id, codigo, ano_letivo")
    .eq("curso_id", cursoId)
    .neq("id", exceto)
    .order("ano_letivo", { ascending: false });
  const lista = (turmas ?? []) as { id: string; codigo: string; ano_letivo: number }[];
  if (lista.length === 0) return [];
  const { data: linhas } = await supabase
    .from("cronograma_linhas")
    .select("turma_id")
    .in(
      "turma_id",
      lista.map((t) => t.id),
    )
    .eq("status", "ativo")
    .neq("tipo", "semana_especial")
    .limit(5000);
  const comPrevisto = new Set(((linhas ?? []) as { turma_id: string }[]).map((l) => l.turma_id));
  return lista.filter((t) => comPrevisto.has(t.id)).map((t) => ({ id: t.id, rotulo: t.codigo }));
}
