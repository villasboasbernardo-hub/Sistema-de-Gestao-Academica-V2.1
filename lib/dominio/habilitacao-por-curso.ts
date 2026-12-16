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
 * ⚠️ **QUANDO DOIS NOMES SÃO A MESMA DISCIPLINA** (spec 044, itens 8 e 17): mesmo curso e mesmo nome depois de tirar caixa,
 *    acento, pontuação, artigo, plural e as abreviações conhecidas; ou nomes que diferem por um erro de digitação e nunca
 *    estão juntos num currículo. Número e algarismo romano sempre contam. `linhagem_id` não é prova: no C-Ap-FR ela junta
 *    disciplinas diferentes.
 * ⚠️ **A MESMA REGRA EXISTE EM SQL** (`app.chave_da_disciplina`, `app.grafia_parecida`, `app.versoes_da_disciplina`): é por
 *    ela que o currículo novo herda a habilitação. Os casos são um só, em `supabase/tests/163_mesma_disciplina.sql`.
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

const ABREVIACOES: Readonly<Record<string, string>> = {
  tfm: "treinamento fisico militar",
  info: "informatica",
  aux: "auxilio",
  nav: "navegacao",
  equip: "equipamento",
  hidro: "hidrografico",
  adm: "administracao",
  ferra: "ferramenta",
  i: "1",
  ii: "2",
  iii: "3",
  iv: "4",
  v: "5",
  vi: "6",
  vii: "7",
  viii: "8",
  ix: "9",
  x: "10",
};

const SEM_PESO = new Set("a as o os de da do das dos ao aos em na no nas nos".split(" "));

/** O singular, só para comparar. */
function singular(palavra: string): string {
  if (!/^[a-z]{4,}$/.test(palavra)) return palavra;
  if (/(oes|aes)$/.test(palavra)) return `${palavra.slice(0, -3)}ao`;
  if (/(ais|eis|ois|uis)$/.test(palavra)) return `${palavra.slice(0, -2)}l`;
  if (/ns$/.test(palavra)) return `${palavra.slice(0, -2)}m`;
  if (/^.{4,}(res|zes)$/.test(palavra)) return palavra.slice(0, -2);
  return /[^s]s$/.test(palavra) ? palavra.slice(0, -1) : palavra;
}

/** O nome pronto para comparar. Nunca é mostrado. */
export function chaveDoNome(nome: string): string {
  const limpo = nome
    .replace(/[ºª°]/g, "")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
  const palavras = limpo
    .split(" ")
    /* A letra que fecha o nome não é artigo: «MÓDULO A» não é «MÓDULO». */
    .filter((p, n, todas) => n === todas.length - 1 || !SEM_PESO.has(p))
    .flatMap((p) => (ABREVIACOES[p] ?? p).split(" "))
    .map(singular);
  return palavras.join(" ");
}

/** Duas chaves que diferem por UM erro de digitação, numa palavra só, de sete letras ou mais e sem número. */
export function grafiaParecida(chaveA: string, chaveB: string): boolean {
  if (chaveA === chaveB) return true;
  const a = chaveA.split(" ");
  const b = chaveB.split(" ");
  if (a.length !== b.length) return false;
  const diferentes = a.flatMap((x, k) => (x === b[k] ? [] : [[x, b[k] ?? ""] as const]));
  const [par] = diferentes;
  if (!par || diferentes.length > 1) return false;
  const [x, y] = par;
  if (!/^[a-z]{7,}$/.test(x) || !/^[a-z]{7,}$/.test(y)) return false;
  let i = 0;
  while (i < Math.min(x.length, y.length) && x[i] === y[i]) i += 1;
  /* A partir da primeira letra diferente: trocada, sobrando, faltando, ou duas invertidas. */
  return (
    x.slice(i + 1) === y.slice(i + 1) ||
    x.slice(i + 1) === y.slice(i) ||
    x.slice(i) === y.slice(i + 1) ||
    (x[i] === y[i + 1] && x[i + 1] === y[i] && x.slice(i + 2) === y.slice(i + 2))
  );
}

type NomeNoCurriculo = { readonly chave: string; readonly curriculo: string };

/**
 * Cada chave do curso e a chave que a representa. ⚠️ A grafia parecida só junta nomes que NUNCA estão juntos num currículo:
 * dois nomes do mesmo currículo são duas disciplinas, por mais parecidos que sejam.
 */
function representantes(nomes: readonly NomeNoCurriculo[]): ReadonlyMap<string, string> {
  const curriculos = new Map<string, Set<string>>();
  for (const n of nomes)
    curriculos.set(n.chave, (curriculos.get(n.chave) ?? new Set<string>()).add(n.curriculo));
  const chaves = [...curriculos.keys()];
  const juntos = (a: string, b: string) =>
    [...(curriculos.get(a) ?? [])].some((c) => curriculos.get(b)?.has(c));
  const de = new Map<string, string>();
  for (const inicio of chaves) {
    if (de.has(inicio)) continue;
    const fila = [inicio];
    de.set(inicio, inicio);
    for (const atual of fila)
      for (const outra of chaves)
        if (!de.has(outra) && grafiaParecida(atual, outra) && !juntos(atual, outra)) {
          de.set(outra, inicio);
          fila.push(outra);
        }
  }
  return de;
}

/** Uma linha por curso e disciplina, em ordem de curso e de nome. */
export function agruparPorCursoENome<T extends VersaoDaDisciplina>(
  disciplinas: readonly T[],
): DisciplinaDoCurso<T>[] {
  const porCurso = new Map<string, { readonly d: T; readonly chave: string }[]>();
  for (const d of disciplinas) {
    const doCurso = porCurso.get(d.cursoId) ?? [];
    doCurso.push({ d, chave: chaveDoNome(d.nome) });
    porCurso.set(d.cursoId, doCurso);
  }
  const grupos = new Map<string, T[]>();
  for (const [cursoId, doCurso] of porCurso) {
    const de = representantes(
      doCurso.map((x) => ({ chave: x.chave, curriculo: String(x.d.curriculo?.versao ?? "único") })),
    );
    for (const { d, chave } of doCurso) {
      const grupo = `${cursoId}|${de.get(chave) ?? chave}`;
      const lista = grupos.get(grupo);
      if (lista) lista.push(d);
      else grupos.set(grupo, [d]);
    }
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

/** As linhas já agrupadas, em blocos por curso, na mesma ordem (spec 044, item 7). */
export function emBlocosPorCurso<L extends { readonly sigla: string }>(
  linhas: readonly L[],
): readonly { readonly sigla: string; readonly linhas: readonly L[] }[] {
  const blocos = new Map<string, L[]>();
  for (const l of linhas) blocos.set(l.sigla, [...(blocos.get(l.sigla) ?? []), l]);
  return [...blocos].map(([sigla, doCurso]) => ({ sigla, linhas: doCurso }));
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
