/**
 * A habilitação por CURSO e NOME, e não por currículo (spec 043; apoio à `RN-INST-01`).
 *
 * > *"existem várias disciplinas que se repetem pro mesmo curso variando conforme versões do currículo (…) seria
 * > interessante não separar por currículo disciplinas que têm o mesmo nome, mas por curso."* — Bernardo Villas Boas,
 * > 15/12/2026
 *
 * ⚠️ **A REGRA E O DADO NÃO MUDAM.** A habilitação continua sendo um vínculo por disciplina (`instrutor_disciplina`), e
 *    cada currículo tem a sua: é por ela que o DSA, a ficha da turma e o cronograma perguntam. O que se agrupa é a LINHA
 *    da tela — marcar a linha marca todas as versões.
 * ⚠️ **O PONTO FINAL NÃO FAZ OUTRO NOME.** Medido na cópia do remoto de 15/12/2026: das 290 disciplinas ativas, espaço e
 *    caixa deixam 226 linhas; sem o ponto final, 189. Nada além disso é tolerado: abreviação («TFM.» × «TREINAMENTO
 *    FÍSICO MILITAR»), acento e pontuação do meio continuam separando, porque juntar seria supor.
 * ⚠️ **PARTE É UM ESTADO, E NÃO SE CORRIGE SOZINHO**: quem está habilitado só numa versão aparece assim, e só o clique
 *    completa. Completar ao abrir gravaria habilitação que ninguém deu.
 *
 * Função pura: nada de `supabase`, `next` nem `react`.
 */

/** Uma disciplina de um currículo — a unidade em que o banco grava a habilitação. */
export type VersaoDaDisciplina = {
  readonly id: string;
  readonly nome: string;
  readonly cursoId: string;
  /** A sigla do curso (`cursos.codigo`). */
  readonly sigla: string;
  /** De qual currículo é; `null` quando o curso só tem um. ⚠️ Versão `0` é o currículo desativado (`comSigla`). */
  readonly curriculo: { readonly versao: number; readonly rotulo: string } | null;
};

export type DisciplinaDoCurso<T extends VersaoDaDisciplina> = {
  readonly chave: string;
  /** O nome como está na versão mais nova. */
  readonly nome: string;
  readonly sigla: string;
  /** Da mais antiga à mais nova. */
  readonly versoes: readonly T[];
};

/** Quanto da linha está marcado. */
export type MarcaDoGrupo = "todas" | "parte" | "nenhuma";

/** A versão é de currículo em uso? A do desativado não conta para a linha estar completa. */
const emUso = (v: VersaoDaDisciplina) => v.curriculo?.versao !== 0;

/** O nome pronto para comparar: sem caixa, com espaços simples e sem o ponto final. Nunca é mostrado. */
export function chaveDoNome(nome: string): string {
  return nome
    .toLocaleLowerCase("pt-BR")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[\s.]+$/, "");
}

/** Uma linha por curso e nome, em ordem de curso e de nome. */
export function agruparPorCursoENome<T extends VersaoDaDisciplina>(
  disciplinas: readonly T[],
): DisciplinaDoCurso<T>[] {
  const grupos = new Map<string, T[]>();
  for (const d of disciplinas) {
    const chave = `${d.cursoId}|${chaveDoNome(d.nome)}`;
    const grupo = grupos.get(chave);
    if (grupo) grupo.push(d);
    else grupos.set(chave, [d]);
  }
  return [...grupos]
    .flatMap(([chave, soltas]) => {
      const versoes = [...soltas].sort(
        (a, b) => (a.curriculo?.versao ?? 0) - (b.curriculo?.versao ?? 0),
      );
      const maisNova = versoes.at(-1);
      return maisNova ? [{ chave, nome: maisNova.nome, sigla: maisNova.sigla, versoes }] : [];
    })
    .sort(
      (a, b) => a.sigla.localeCompare(b.sigla, "pt-BR") || a.nome.localeCompare(b.nome, "pt-BR"),
    );
}

export function marcaDoGrupo(
  grupo: DisciplinaDoCurso<VersaoDaDisciplina>,
  marcadas: ReadonlySet<string>,
): MarcaDoGrupo {
  if (!grupo.versoes.some((v) => marcadas.has(v.id))) return "nenhuma";
  /* Faltar só no currículo desativado não é faltar: ninguém mais dá aula por ele (spec 043). */
  const contam = grupo.versoes.some(emUso) ? grupo.versoes.filter(emUso) : grupo.versoes;
  return contam.every((v) => marcadas.has(v.id)) ? "todas" : "parte";
}

/** O clique na linha: a que está inteira sai de todas as versões; a vazia ou em parte entra em todas. */
export function alternarGrupo(
  grupo: DisciplinaDoCurso<VersaoDaDisciplina>,
  marcadas: ReadonlySet<string>,
): ReadonlySet<string> {
  const proximas = new Set(marcadas);
  const tirar = marcaDoGrupo(grupo, marcadas) === "todas";
  for (const v of grupo.versoes) {
    if (tirar) proximas.delete(v.id);
    else proximas.add(v.id);
  }
  return proximas;
}

/** Os currículos das versões, o desativado por último, para o texto discreto da linha; `null` quando o curso só tem um. */
export function resumoDasVersoes(versoes: readonly VersaoDaDisciplina[]): string | null {
  const emOrdem = [...versoes.filter(emUso), ...versoes.filter((v) => !emUso(v))];
  const rotulos = new Set(emOrdem.flatMap((v) => (v.curriculo ? [v.curriculo.rotulo] : [])));
  return rotulos.size === 0 ? null : [...rotulos].join(" · ");
}
