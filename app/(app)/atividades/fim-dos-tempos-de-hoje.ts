/**
 * Bloco 30 (spec 046, item 6) — a que horas acaba, HOJE, cada tempo de aula de cada turma: é o que separa a atividade
 * planejada da cumprida no próprio dia (`jaOcorreu`).
 *
 * ⚠️ **SÓ LÊ QUANDO HÁ ATIVIDADE HOJE**: quem chama passa as turmas com lançamento no dia; sem nenhuma, não há consulta.
 * ⚠️ **O REGIME É O GRAVADO COM A SEMANA** (RD-3, `dsa_regime_da_semana`): a semana salva guarda o retrato do regime dela.
 *    Sem retrato (o regime do curso), vale a vigência do curso na data; o relógio sai de `relogioDaSemana`, o mesmo do DSA.
 * ⚠️ **SEM HORÁRIO, NULO** (RN-DEG-01): falha de leitura, EAD ou semana sem registro devolvem nulo, e a atividade fica
 *    planejada até o dia acabar.
 */
import { semanaIsoDe } from "@/lib/dominio/carga-semanal";
import { relogioDaSemana, tempoDeAula, type Relogio } from "@/lib/dominio/dsa/horario-do-bloco";
import { vigenteDoCursoEm } from "@/lib/dominio/vigencia-de-regime";
import type { criarClienteDeServidor } from "@/lib/supabase/server";

import {
  COLUNAS_DA_VIGENCIA,
  COLUNAS_DO_CATALOGO,
  regimeParaRelogio,
  retratoDaSemanaComoVigencia,
  tempoDoCatalogo,
  vigenciaDoBanco,
  type LinhaDeVigencia,
  type LinhaDoCatalogo,
  type LinhaDoRegimeDaSemana,
  type VigenciaComCatalogo,
} from "../turmas/[turma]/dsa/consulta";

type Cliente = Awaited<ReturnType<typeof criarClienteDeServidor>>;

/** `HH:MM` do fim do último tempo do lançamento, hoje — ou nulo quando o horário não é conhecido. */
export type FimDoTempo = (l: {
  readonly turmaId: string | null;
  readonly taInicial: number | null;
  readonly tempos: number | null;
}) => string | null;

const SEM_HORARIO: FimDoTempo = () => null;

export async function lerFimDosTemposDeHoje(
  supabase: Cliente,
  turmaIds: readonly string[],
  hoje: string,
): Promise<FimDoTempo> {
  const semana = semanaIsoDe(hoje);
  if (turmaIds.length === 0 || semana === null) return SEM_HORARIO;
  const ids = [...new Set(turmaIds)];

  const [registros, turmas] = await Promise.all([
    supabase
      .from("dsa_regime_da_semana")
      .select(
        "turma_id, ano, semana, origem, regime_de_horario_id, regime_tempos, ta_duracao_min, intervalo_manha_min, intervalo_tarde_min, hora_inicio_manha, hora_inicio_tarde, configuracao_horario_id",
      )
      .in("turma_id", ids)
      .eq("ano", semana.ano)
      .eq("semana", semana.numero)
      .eq("status", "ativo"),
    supabase.from("turmas").select("id, curso_id").in("id", ids),
  ]);
  if (registros.error || turmas.error) return SEM_HORARIO;

  const cursos = new Map(
    ((turmas.data ?? []) as { id: string; curso_id: string }[]).map((t) => [t.id, t.curso_id]),
  );
  const vigenciasRes = await supabase
    .from("curso_regime_historico")
    .select(`curso_id, ${COLUNAS_DA_VIGENCIA}`)
    .in("curso_id", [...new Set(cursos.values())])
    .eq("status", "ativo");
  const vigencias = (vigenciasRes.data ?? []) as unknown as (LinhaDeVigencia & {
    curso_id: string;
  })[];

  const regimes = new Map<string, VigenciaComCatalogo>();
  for (const r of (registros.data ?? []) as unknown as (LinhaDoRegimeDaSemana & {
    turma_id: string;
  })[]) {
    const regime =
      retratoDaSemanaComoVigencia(r) ??
      vigenteDoCursoEm(
        vigencias.filter((v) => v.curso_id === cursos.get(r.turma_id)).map(vigenciaDoBanco),
        hoje,
      );
    if (regime !== null) regimes.set(r.turma_id, regime);
  }

  const configuracoes = [
    ...new Set([...regimes.values()].map((r) => r.configuracaoHorarioId)),
  ].filter((c): c is string => c !== null);
  const catalogoRes =
    configuracoes.length === 0
      ? { data: [], error: null }
      : await supabase
          .from("horarios_tempos_aula")
          .select(`${COLUNAS_DO_CATALOGO}, configuracao_id`)
          .in("configuracao_id", configuracoes)
          .order("tempo_numero");
  if (catalogoRes.error) return SEM_HORARIO;
  const catalogo = (catalogoRes.data ?? []) as unknown as (LinhaDoCatalogo & {
    configuracao_id: string;
  })[];

  const relogios = new Map<string, Relogio | null>(
    [...regimes].map(([turmaId, regime]) => [
      turmaId,
      relogioDaSemana({
        regime: regimeParaRelogio(regime),
        catalogo: catalogo
          .filter((c) => c.configuracao_id === regime.configuracaoHorarioId)
          .map(tempoDoCatalogo),
      }),
    ]),
  );
  return ({ turmaId, taInicial, tempos }) => {
    const relogio = turmaId === null ? null : (relogios.get(turmaId) ?? null);
    if (relogio === null || taInicial === null || tempos === null) return null;
    return tempoDeAula(relogio, taInicial + tempos - 1)?.fim.slice(0, 5) ?? null;
  };
}
