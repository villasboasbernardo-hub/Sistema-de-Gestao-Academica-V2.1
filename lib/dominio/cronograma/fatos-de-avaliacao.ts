/**
 * As avaliações no EXECUTADO DO INSTRUTOR — aplicação, sessões e vistas (spec 039, FR-004; TC-004).
 *
 * `RN-INST-04`: *"a carga horária ministrada no ano, somada dos registros efetivos do ano corrente (incluindo aulas,
 * avaliações fiscalizadas e atividades sob responsabilidade do instrutor)"*.
 *
 * ⚠️ **A REGRA DE ATRIBUIÇÃO É A DE `vw_instrutor_carga_anual`, e não outra**: a aplicação e as sessões (`RN-AV-12`) vão ao
 *    responsável da avaliação; a vista, a quem a conduz e, sem ele, ao responsável; só de avaliação viva e salva; TA nulo é
 *    zero. O FISCAL fica à parte (a view o conta em `ta_fiscalizado`) — aqui ele não entra.
 * ⚠️ **SÓ PARA O INSTRUTOR**: na turma e na disciplina estes TA já vêm de `vw_chd_por_fato`. Somá-los lá contaria em dobro.
 *
 * Módulo puro.
 */
import { STATUS_DE_AVALIACAO_VIVA } from "@/lib/dominio/avaliacao-viva";

/** Um fato do instrutor, com a turma e de onde veio (`aula`, `atividade`, `fora_do_dsa`, `avaliacao`, `sessao`, `vista`). */
export type FatoDoInstrutor = {
  readonly turmaId: string;
  readonly disciplinaId: string | null;
  readonly data: string;
  readonly tempos: number;
  readonly instrutorId: string;
  /** `CHD` ou a categoria não letiva da atividade. */
  readonly categoria: string;
  readonly origem: string;
};

type Lancamento = {
  readonly data: string;
  readonly tempos: number | null;
  readonly status: string;
  readonly salvo: boolean;
};

export type AvaliacaoDoInstrutor = {
  readonly turmaId: string;
  readonly disciplinaId: string | null;
  readonly status: string;
  readonly salvo: boolean;
  readonly responsavelId: string | null;
  readonly data: string;
  readonly tempos: number | null;
  readonly sessoes: readonly Lancamento[];
  readonly vistas: readonly (Lancamento & { readonly conduzId: string | null })[];
};

export function fatosDeAvaliacao(
  avaliacoes: readonly AvaliacaoDoInstrutor[],
): readonly FatoDoInstrutor[] {
  const vivos: readonly string[] = STATUS_DE_AVALIACAO_VIVA;
  return avaliacoes
    .filter((a) => a.salvo && vivos.includes(a.status))
    .flatMap((a) => {
      const fato = (
        instrutorId: string | null,
        data: string,
        tempos: number | null,
        origem: string,
      ): FatoDoInstrutor[] =>
        instrutorId === null || !tempos
          ? []
          : [
              {
                turmaId: a.turmaId,
                disciplinaId: a.disciplinaId,
                data,
                tempos,
                instrutorId,
                categoria: "CHD",
                origem,
              },
            ];
      const valem = <T extends Lancamento>(lista: readonly T[]) =>
        lista.filter((l) => l.status === "ativo" && l.salvo);
      return [
        ...fato(a.responsavelId, a.data, a.tempos, "avaliacao"),
        ...valem(a.sessoes).flatMap((s) => fato(a.responsavelId, s.data, s.tempos, "sessao")),
        ...valem(a.vistas).flatMap((v) =>
          fato(v.conduzId ?? a.responsavelId, v.data, v.tempos, "vista"),
        ),
      ];
    });
}
