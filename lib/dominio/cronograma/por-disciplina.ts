/**
 * A visão por disciplina (spec 035, US4, FR-012): uma linha por turma/curso em que a disciplina ocorre no ano.
 *
 * > *"Seletor de disciplina: uma linha por turma/curso em que ela ocorre (carga semanal, instrutor, CH prevista/distribuída),
 * > com o mesmo cabeçalho semanal do ano. Serve para disciplinas que aparecem em vários cursos (Meteorologia, Oceanografia,
 * > TFM...)."* — pedido de 08/12/2026
 *
 * ⚠️ **A DISCIPLINA É IDENTIFICADA PELO NOME NORMALIZADO** (`chaveDeDisciplina`), não pela linhagem: a «Meteorologia» do CAHO e
 * a do C-Ap-HN são linhagens diferentes no banco, e o que a Divisão quer ver é a disciplina «Meteorologia» em todos os cursos.
 */
import type { SemanaDaGrade } from "./semanas";
import { chaveDeDisciplina } from "./texto";
import type { LinhaDoPrevisto } from "./tipos";

export type TurmaParaDisciplina = {
  readonly id: string;
  readonly codigo: string;
  readonly cursoCodigo: string;
  readonly linhas: readonly LinhaDoPrevisto[];
  readonly valor: (linhaId: string, segunda: string) => number | null;
  /** O rótulo dos designados de cada linha na ficha da turma, resolvido por quem chama (D-E11); `null` = «a definir». */
  readonly instrutorDaLinha: (linha: LinhaDoPrevisto) => string | null;
  /** No executado e na comparação: quem ministrou a disciplina (spec 039, TC-008) — vence a lista dos subitens. */
  readonly instrutoresDaDisciplina?: (mae: LinhaDoPrevisto) => string | null;
};

export type OpcaoDeDisciplina = {
  readonly chave: string;
  readonly rotulo: string;
  readonly turmas: number;
};

export type LinhaPorDisciplina = {
  readonly turmaId: string;
  readonly turmaCodigo: string;
  readonly cursoCodigo: string;
  readonly rotulo: string;
  readonly instrutor: string | null;
  readonly porSemana: ReadonlyMap<string, number>;
  readonly chPrevista: number | null;
  readonly distribuida: number;
};

/** As disciplinas que existem nas turmas do ano, pela chave normalizada, com o primeiro rótulo visto. */
export function opcoesDeDisciplina(
  turmas: readonly { readonly linhas: readonly LinhaDoPrevisto[] }[],
): readonly OpcaoDeDisciplina[] {
  const mapa = new Map<string, { rotulo: string; turmas: number }>();
  for (const t of turmas) {
    const vistas = new Set<string>();
    for (const l of t.linhas) {
      if (l.tipo !== "disciplina") continue;
      const chave = chaveDeDisciplina(l.rotulo);
      if (chave === "" || vistas.has(chave)) continue;
      vistas.add(chave);
      const atual = mapa.get(chave);
      mapa.set(chave, { rotulo: atual?.rotulo ?? l.rotulo, turmas: (atual?.turmas ?? 0) + 1 });
    }
  }
  return [...mapa]
    .map(([chave, v]) => ({ chave, rotulo: v.rotulo, turmas: v.turmas }))
    .sort((a, b) => a.rotulo.localeCompare(b.rotulo, "pt-BR"));
}

/** As linhas da disciplina escolhida, uma por turma (a mãe com subitens soma; os subitens aparecem com «↳»). */
export function visaoPorDisciplina(entrada: {
  readonly chave: string;
  readonly semanas: readonly SemanaDaGrade[];
  readonly turmas: readonly TurmaParaDisciplina[];
}): readonly LinhaPorDisciplina[] {
  const saida: LinhaPorDisciplina[] = [];
  for (const t of entrada.turmas) {
    const maes = t.linhas.filter(
      (l) => l.tipo === "disciplina" && chaveDeDisciplina(l.rotulo) === entrada.chave,
    );
    for (const mae of maes) {
      const subitens = t.linhas.filter((l) => l.tipo === "subitem" && l.linhaMaeId === mae.id);
      const ids = [mae.id, ...subitens.map((s) => s.id)];
      const porSemana = new Map<string, number>();
      for (const s of entrada.semanas) {
        const soma = ids.reduce((a, id) => a + (t.valor(id, s.segunda) ?? 0), 0);
        if (soma !== 0) porSemana.set(s.segunda, soma);
      }
      const distribuida = [...porSemana.values()].reduce((a, b) => a + b, 0);
      saida.push({
        turmaId: t.id,
        turmaCodigo: t.codigo,
        cursoCodigo: t.cursoCodigo,
        rotulo: mae.rotulo,
        instrutor: t.instrutoresDaDisciplina
          ? t.instrutoresDaDisciplina(mae)
          : subitens.length > 0
            ? subitens.map((s) => t.instrutorDaLinha(s) ?? "a definir").join(" · ")
            : t.instrutorDaLinha(mae),
        porSemana,
        chPrevista:
          mae.chPrevista ??
          (subitens.length ? subitens.reduce((a, s) => a + (s.chPrevista ?? 0), 0) : null),
        distribuida,
      });
    }
  }
  return saida;
}
