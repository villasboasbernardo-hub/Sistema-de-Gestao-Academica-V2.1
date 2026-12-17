/**
 * A OS de Instrutoria — spec 048, US3 e US4 (NORMHIDRO nº 30-23, item 3.9: contagem do tempo de instrução).
 *
 * `RN-OS-01` — o agrupamento.
 * > *"A OS MUST agrupar por instrutor (mesclado), uma linha por curso+disciplina com Início (1ª aula), Término (última
 * > aula) e Tempos (soma de `tempos_consumidos`), ordenada por antiguidade; colunas `Posto/Grad. | NIP | Nome | Téc. de
 * > Ens. | Início | Término | Curso | Disciplina | Tempos`."* — spec 048, `FR-011`; *"Instrutor sem aula no recorte não
 * > aparece. "Téc. de Ens." é SIM quando a capacitação didática está preenchida."* — US3, cenário 4.
 *
 * `RN-OS-02` — o que conta.
 * > *"A OS MUST ler só `registros_aula` (executado)"* — `FR-010`; *"Aula registrada sem instrutor (`instrutor_id` nulo):
 * > não entra na OS e aparece como aviso ("N tempos sem instrutor")."* — Edge Cases. ⚠️ O instrutor adicional conta a
 * > aula inteira, a mesma regra de `vw_instrutor_carga_anual`. E só a **categoria aula** conta (Q5, recomendação
 * > adotada sem resposta de Bernardo): AEC, TAD, TR, EI, avaliação e atividade não letiva ficam fora.
 *
 * `RN-OS-03` — até onde vai o executado.
 * > *"no recorte por trimestre, pela **data do registro**; no recorte por curso, todas as aulas da turma"* — `FR-010`;
 * > *"Turma ainda em andamento também gera, com o aviso "turma em andamento: parcial até DD/MM/AAAA""* — US4 (Q7).
 * > ⚠️ O registro de data futura é aula LANÇADA À FRENTE no DSA, não executada: o corte é hoje.
 *
 * Função pura: nada de `supabase`, `next` nem `react` (regra 9 do `CLAUDE.md`).
 */
import { ordenarPorAntiguidade, type EscalaDeAntiguidade } from "@/lib/dominio/antiguidade";
import type { Periodo } from "@/lib/dominio/liq";
import { ehMilitar } from "@/lib/dominio/militar-ou-civil";
import { postoComSigla } from "@/lib/dominio/sigla-do-instrutor";
import { dataParaLeitura } from "@/lib/formato/data";

/** Um registro de aula do recorte, como a leitura o entrega. */
export type AulaDaOs = {
  readonly id: string;
  readonly data: string;
  readonly tempos: number;
  readonly instrutorId: string | null;
  readonly adicionais: readonly string[];
  readonly turmaId: string;
  readonly disciplinaId: string | null;
  /** `registros_aula.categoria_normativa`. Só `aula` conta (Q5): a AEC lançada no DSA fica fora. */
  readonly categoria: string;
};

/** Q5 da spec 048 (recomendação adotada): a OS conta só a categoria aula — AEC, TAD, TR, EI, avaliação e atividade não
 *  letiva ficam fora. As quatro últimas nem moram em `registros_aula`; a AEC mora, e sai aqui. */
export const CATEGORIA_QUE_CONTA_NA_OS = "aula";

/** O instrutor como a OS o lê. `capacitado` = capacitação didática preenchida. */
export type InstrutorDaOs = {
  readonly id: string;
  readonly pg: string;
  readonly especialidade: string | null;
  readonly nomeCompleto: string;
  readonly nip: string | null;
  readonly capacitado: boolean;
  readonly antiguidadeDeclarada: number | null;
};

export type LinhaDaOs = {
  readonly curso: string;
  readonly disciplina: string;
  readonly inicio: string;
  readonly termino: string;
  readonly tempos: number;
};

export type BlocoDaOs = {
  readonly instrutor: {
    readonly pg: string;
    readonly nip: string;
    readonly nome: string;
    readonly tecnicaDeEnsino: "SIM" | "NÃO";
  };
  readonly linhas: readonly LinhaDaOs[];
  readonly total: number;
};

export type OsDeInstrutoria = {
  readonly blocos: readonly BlocoDaOs[];
  /** A soma dos totais dos instrutores (o adicional conta a aula inteira). */
  readonly totalGeral: number;
  /** A soma dos tempos dos registros do recorte, cada registro uma vez — a conferência com o DSA (SC-004). */
  readonly temposDosRegistros: number;
  readonly temposSemInstrutor: number;
};

/** `RN-OS-01` e `RN-OS-02` — a OS montada a partir dos registros do recorte. */
export function montarOs(entrada: {
  readonly aulas: readonly AulaDaOs[];
  readonly turmas: ReadonlyMap<string, { readonly codigo: string }>;
  readonly disciplinas: ReadonlyMap<string, string>;
  readonly instrutores: readonly InstrutorDaOs[];
  readonly escala: EscalaDeAntiguidade;
}): OsDeInstrutoria {
  type Acumulado = {
    curso: string;
    disciplina: string;
    inicio: string;
    termino: string;
    tempos: number;
  };
  const porInstrutor = new Map<string, Map<string, Acumulado>>();
  let temposDosRegistros = 0;
  let temposSemInstrutor = 0;

  const creditar = (instrutorId: string, a: AulaDaOs) => {
    const linhas = porInstrutor.get(instrutorId) ?? new Map<string, Acumulado>();
    const chave = `${a.turmaId}|${a.disciplinaId ?? ""}`;
    const atual = linhas.get(chave);
    if (atual) {
      if (a.data < atual.inicio) atual.inicio = a.data;
      if (a.data > atual.termino) atual.termino = a.data;
      atual.tempos += a.tempos;
    } else {
      linhas.set(chave, {
        curso: entrada.turmas.get(a.turmaId)?.codigo ?? "",
        disciplina: (a.disciplinaId && entrada.disciplinas.get(a.disciplinaId)) || "",
        inicio: a.data,
        termino: a.data,
        tempos: a.tempos,
      });
    }
    porInstrutor.set(instrutorId, linhas);
  };

  for (const a of entrada.aulas) {
    if (a.categoria !== CATEGORIA_QUE_CONTA_NA_OS) continue;
    temposDosRegistros += a.tempos;
    if (a.instrutorId === null) temposSemInstrutor += a.tempos;
    const quem = new Set([...(a.instrutorId ? [a.instrutorId] : []), ...a.adicionais]);
    for (const id of quem) creditar(id, a);
  }

  const comAula = entrada.instrutores.filter((i) => porInstrutor.has(i.id));
  const { ordenados } = ordenarPorAntiguidade(comAula, entrada.escala);
  const blocos = ordenados.map((i) => {
    const linhas = [...(porInstrutor.get(i.id)?.values() ?? [])]
      .sort(
        (a, b) =>
          a.inicio.localeCompare(b.inicio) ||
          a.curso.localeCompare(b.curso, "pt-BR") ||
          a.disciplina.localeCompare(b.disciplina, "pt-BR"),
      )
      .map((l) => ({
        ...l,
        inicio: dataParaLeitura(l.inicio),
        termino: dataParaLeitura(l.termino),
      }));
    return {
      instrutor: {
        pg: ehMilitar(i.pg) ? postoComSigla(i.pg, i.especialidade) : "Prof.",
        nip: i.nip?.trim() ?? "",
        nome: i.nomeCompleto.trim(),
        tecnicaDeEnsino: i.capacitado ? ("SIM" as const) : ("NÃO" as const),
      },
      linhas,
      total: linhas.reduce((s, l) => s + l.tempos, 0),
    };
  });

  return {
    blocos,
    totalGeral: blocos.reduce((s, b) => s + b.total, 0),
    temposDosRegistros,
    temposSemInstrutor,
  };
}

/** O corte do executado: `de`/`ate` inclusivos (`null` = sem limite) e, quando cortado em hoje, a data do aviso. */
export type CorteDoExecutado = {
  readonly de: string | null;
  readonly ate: string | null;
  readonly parcialAte: string | null;
};

/**
 * `RN-OS-03` — até onde a OS lê. Por trimestre: o trimestre, cortado em hoje (trimestre futuro: nada). Por turma: tudo,
 * e a turma ainda não concluída vai até hoje, com o aviso de parcial.
 */
export function corteDoExecutado(
  periodo: Periodo | null,
  hoje: string,
  turma?: { readonly concluida: boolean },
): CorteDoExecutado | null {
  if (periodo === null) {
    return turma?.concluida
      ? { de: null, ate: null, parcialAte: null }
      : { de: null, ate: hoje, parcialAte: hoje };
  }
  if (hoje < periodo.inicio) return null;
  if (hoje >= periodo.termino)
    return { de: periodo.inicio, ate: periodo.termino, parcialAte: null };
  return { de: periodo.inicio, ate: hoje, parcialAte: hoje };
}
