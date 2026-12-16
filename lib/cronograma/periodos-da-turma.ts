/**
 * A ligação entre o período da disciplina na turma (`turma_disciplina`) e as semanas do cronograma previsto
 * (`cronograma_celulas`) — spec 042, Bloco 26. A regra é de `lib/dominio/cronograma/periodos.ts`; aqui só se lê e se grava.
 *
 * ⚠️ **A PERMISSÃO É DO BANCO, DOS DOIS LADOS**: o período pede `disciplinas:editar`; a célula, `cronograma:editar` (Admin,
 *    Encarregado e Ajudante da Adm. Acadêmica, spec 044). Quem só tem a primeira grava o período e recebe o aviso de que as
 *    semanas ficaram como estavam.
 * ⚠️ **NÃO É SERVER ACTION**: recebe o cliente da sessão de quem grava e é chamado pelas ações, que conferem a turma arquivada.
 * ⚠️ **NADA É APAGADO** (regra 4): a semana que sai fica inativa, com a trilha do gatilho.
 */
import { COLUNAS_DA_ABRANGENCIA, linhasComAbrangencia } from "@/lib/calendario/abrangencia";
import { datasQueAlcancam } from "@/lib/dominio/calendario";
import {
  linhasDaDisciplina,
  linhasEditaveis,
  periodosAposEscrita,
  planoDoRealce,
  semanasSemAula,
  type MudancaDePeriodo,
  type PeriodoDaDisciplina,
  type PeriodoDaFicha,
  type PlanoDoRealce,
} from "@/lib/dominio/cronograma/periodos";
import type { CelulaDoPrevisto, LinhaDoPrevisto } from "@/lib/dominio/cronograma/tipos";
import { contagemNaPrimeira, lerTodasAsPaginas } from "@/lib/supabase/paginacao";
import type { criarClienteDeServidor } from "@/lib/supabase/server";

type Cliente = Awaited<ReturnType<typeof criarClienteDeServidor>>;
type LinhaDaLigacao = Pick<
  LinhaDoPrevisto,
  "id" | "tipo" | "linhaMaeId" | "disciplinaId" | "contaNaNumeracao"
>;

export type LigacaoDaTurma = {
  readonly turma: PeriodoDaFicha;
  readonly linhas: readonly LinhaDaLigacao[];
  readonly celulas: readonly CelulaDoPrevisto[];
  readonly ficha: readonly PeriodoDaDisciplina[];
  /** Os feriados e licenças de dia inteiro do calendário que alcançam a turma: deslocam o início (spec 044, item 6). */
  readonly feriados: ReadonlySet<string>;
};

/**
 * As datas de dia inteiro do calendário que alcançam a turma. ⚠️ Sem conseguir ler, vazio: o início fica na segunda, como era
 * antes da spec 044 — não vale recusar a edição por isso (`RN-DEG-01`).
 */
export async function lerFeriadosDaTurma(
  supabase: Cliente,
  turmaId: string,
): Promise<ReadonlySet<string>> {
  const { data } = await lerTodasAsPaginas((f) =>
    supabase
      .from("feriados")
      .select(`data, ${COLUNAS_DA_ABRANGENCIA}`, contagemNaPrimeira(f))
      .eq("status", "ativo")
      .eq("impacto", "dia_inteiro")
      .order("id")
      .range(f.de, f.ate),
  );
  return new Set(
    datasQueAlcancam(linhasComAbrangencia<{ data: string }>(data as unknown[] | null), turmaId).map(
      (d) => d.slice(0, 10),
    ),
  );
}

/** O período de cada disciplina ativa na ficha da turma; `null` quando a leitura falha. */
export async function lerPeriodosDaFicha(
  supabase: Cliente,
  turmaId: string,
): Promise<readonly PeriodoDaDisciplina[] | null> {
  const { data, error } = await supabase
    .from("turma_disciplina")
    .select(
      "id, disciplina_id, previsao_inicio, previsao_termino, disciplina:disciplinas(nome_disciplina)",
    )
    .eq("turma_id", turmaId)
    .eq("status", "ativo");
  if (error) return null;
  return (
    (data ?? []) as unknown as {
      id: string;
      disciplina_id: string;
      previsao_inicio: string | null;
      previsao_termino: string | null;
      disciplina: { nome_disciplina: string } | null;
    }[]
  ).map((d) => ({
    turmaDisciplinaId: d.id,
    disciplinaId: d.disciplina_id,
    nome: d.disciplina?.nome_disciplina ?? "Disciplina",
    inicio: d.previsao_inicio,
    termino: d.previsao_termino,
  }));
}

/** As datas da turma, o previsto ativo e o período de cada disciplina na ficha. */
export async function lerLigacaoDaTurma(
  supabase: Cliente,
  turmaId: string,
): Promise<LigacaoDaTurma | { readonly erro: string }> {
  const [turma, linhas, celulas, ficha, feriados] = await Promise.all([
    supabase.from("turmas").select("data_inicio, data_termino").eq("id", turmaId).maybeSingle(),
    supabase
      .from("cronograma_linhas")
      .select("id, tipo, linha_mae_id, disciplina_id, conta_na_numeracao")
      .eq("turma_id", turmaId)
      .eq("status", "ativo"),
    lerTodasAsPaginas((f) =>
      supabase
        .from("cronograma_celulas")
        .select("linha_id, semana, ta", contagemNaPrimeira(f))
        .eq("turma_id", turmaId)
        .eq("status", "ativo")
        .order("id")
        .range(f.de, f.ate),
    ),
    lerPeriodosDaFicha(supabase, turmaId),
    lerFeriadosDaTurma(supabase, turmaId),
  ]);
  const erro = turma.error ?? linhas.error ?? celulas.error;
  if (erro || ficha === null || !turma.data)
    return { erro: "não foi possível ler o cronograma e os períodos da turma." };
  return {
    turma: { inicio: turma.data.data_inicio, termino: turma.data.data_termino },
    linhas: (linhas.data ?? []).map((l) => ({
      id: l.id,
      tipo: l.tipo,
      linhaMaeId: l.linha_mae_id,
      disciplinaId: l.disciplina_id,
      contaNaNumeracao: l.conta_na_numeracao,
    })),
    celulas: ((celulas.data ?? []) as { linha_id: string; semana: string; ta: number }[]).map(
      (c) => ({ linhaId: c.linha_id, semana: c.semana, ta: c.ta }),
    ),
    ficha,
    feriados,
  };
}

export type PeriodosLevados = {
  readonly gravados: readonly MudancaDePeriodo[];
  /** A frase do que não gravou, ou `null`. */
  readonly erro: string | null;
};

/**
 * Cronograma → turma: grava na ficha o período que sai das semanas realçadas. `disciplinas` são as tocadas pela escrita, e
 * `antes`, o cronograma lido antes dela (`periodosAposEscrita`); sem as duas, todas.
 * ⚠️ `origem_periodo = 'manual'`: o `CHECK` do banco não tem outro valor para período gravado pelo sistema, e é ele que
 *    faz o gatilho conferir as datas da turma.
 */
export async function levarPeriodosParaAFicha(
  supabase: Cliente,
  turmaId: string,
  disciplinas?: readonly string[],
  antes?: LigacaoDaTurma,
): Promise<PeriodosLevados> {
  const lida = await lerLigacaoDaTurma(supabase, turmaId);
  if ("erro" in lida) return { gravados: [], erro: lida.erro };
  const mudancas = periodosAposEscrita(lida, disciplinas, antes);
  const respostas = await Promise.all(
    mudancas.map((m) =>
      supabase
        .from("turma_disciplina")
        .update(
          {
            previsao_inicio: m.para.inicio,
            previsao_termino: m.para.termino,
            origem_periodo: "manual",
          },
          { count: "exact" },
        )
        .eq("id", m.turmaDisciplinaId),
    ),
  );
  const gravou = respostas.map((r) => !r.error && r.count === 1);
  const recusadas = mudancas.filter((_, i) => !gravou[i]).map((m) => `«${m.nome}»`);
  return {
    gravados: mudancas.filter((_, i) => gravou[i]),
    erro:
      recusadas.length === 0
        ? null
        : `o período de ${recusadas.join(", ")} não foi gravado na página da turma.`,
  };
}

/** A disciplina de uma linha do previsto (a do subitem pode estar só na linha-mãe); `null` na linha que não é de disciplina. */
export async function disciplinaDaLinha(
  supabase: Cliente,
  linhaId: string,
): Promise<string | null> {
  const { data } = await supabase
    .from("cronograma_linhas")
    .select("tipo, disciplina_id, linha_mae_id")
    .eq("id", linhaId)
    .maybeSingle();
  if (!data || (data.tipo !== "disciplina" && data.tipo !== "subitem")) return null;
  if (data.disciplina_id !== null || data.linha_mae_id === null) return data.disciplina_id;
  const { data: mae } = await supabase
    .from("cronograma_linhas")
    .select("disciplina_id")
    .eq("id", data.linha_mae_id)
    .maybeSingle();
  return mae?.disciplina_id ?? null;
}

/** Turma → cronograma: o que mudaria nas semanas da disciplina com este período. */
export function realceDoPeriodo(
  lida: LigacaoDaTurma,
  disciplinaId: string,
  periodo: PeriodoDaFicha,
): PlanoDoRealce {
  return planoDoRealce({
    linhas: lida.linhas,
    celulas: lida.celulas,
    disciplinaId,
    periodo,
    semAula: semanasSemAula(lida.linhas, lida.celulas),
  });
}

/** A disciplina tem linha no cronograma da turma? Sem linha não há semana a realçar. */
export function temLinhaNoCronograma(lida: LigacaoDaTurma, disciplinaId: string): boolean {
  return linhasEditaveis(linhasDaDisciplina(lida.linhas, disciplinaId)).length > 0;
}

/** Grava o plano: as semanas novas com 0 e as de fora inativas. Devolve a frase do erro, ou `null`. */
export async function gravarRealce(
  supabase: Cliente,
  turmaId: string,
  plano: PlanoDoRealce,
): Promise<string | null> {
  if (plano.criar.length > 0) {
    const { error } = await supabase.from("cronograma_celulas").insert(
      plano.criar.map((c) => ({
        linha_id: c.linhaId,
        turma_id: turmaId,
        semana: c.semana,
        ta: 0,
      })),
    );
    if (error) return "as semanas novas não foram realçadas no cronograma.";
  }
  const sair = [...plano.retirarVazias, ...plano.retirarComTempos];
  const porLinha = new Map<string, string[]>();
  for (const c of sair) porLinha.set(c.linhaId, [...(porLinha.get(c.linhaId) ?? []), c.semana]);
  const respostas = await Promise.all(
    [...porLinha].map(([linhaId, semanas]) =>
      supabase
        .from("cronograma_celulas")
        .update({ status: "inativo" }, { count: "exact" })
        .eq("linha_id", linhaId)
        .eq("status", "ativo")
        .in("semana", semanas),
    ),
  );
  return respostas.some((r) => r.error || r.count === 0)
    ? "as semanas fora do período não saíram do cronograma."
    : null;
}
