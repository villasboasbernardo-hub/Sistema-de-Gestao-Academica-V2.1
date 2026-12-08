/**
 * Normalização de texto para CASAR o que a planilha escreve com o que o cadastro guarda (spec 035, C-8 e C-9).
 *
 * ⚠️ **ISTO NÃO ALTERA DADO**: é leitura tolerante de uma chave — sem acento, sem caixa, sem pontuação, espaços simples. O
 * mesmo que `app.normalizar_texto()` faz no banco, para a comparação em memória da importação.
 */

const PONTUACAO = /[.,;:!?'"“”‘’()[\]{}/\\|–—-]+/g;

export function normalizarTexto(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(PONTUACAO, " ")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/** As abreviações que a planilha CRONOS usa nos nomes de disciplina, expandidas antes de comparar (C-9). */
const ABREVIACOES: readonly (readonly [RegExp, string])[] = [
  [/\binfo\b/g, "informatica"],
  [/\bnav\b/g, "navegacao"],
  [/\bhidro\b/g, "hidrografia"],
  [/\bhidrog\b/g, "hidrografia"],
  [/\baplic\b/g, "aplicada"],
  [/\brem\b/g, "remoto"],
  [/\baer\b/g, "aereo"],
  [/\bsist\b/g, "sistemas"],
  [/\batmosf\b/g, "atmosfericos"],
  [/\bpropag\b/g, "propagacao"],
  [/\blevan\b/g, "levantamento"],
  [/\bmat\b/g, "matematica"],
  [/\bfis\b/g, "fisica"],
  [/\bmet\b/g, "meteorologia"],
  [/\boceano\b/g, "oceanografia"],
  [/\be\b/g, ""],
  [/\bda\b|\bde\b|\bdo\b|\bdas\b|\bdos\b|\ba\b|\bo\b|\bas\b|\bos\b|\bem\b|\bsobre\b|\bpara\b/g, ""],
];

/** O nome de disciplina pronto para comparar: normalizado, com as abreviações expandidas e sem as palavras de ligação. */
export function chaveDeDisciplina(nome: string): string {
  let n = normalizarTexto(nome);
  for (const [de, para] of ABREVIACOES) n = n.replace(de, para);
  return n.replace(/\s+/g, " ").trim();
}

/** As palavras (≥ 3 letras) de uma chave — para o casamento por prefixo quando a planilha corta a palavra («APLIC.»). */
export function palavras(chave: string): readonly string[] {
  return chave.split(" ").filter((p) => p.length >= 3);
}

/**
 * Duas chaves casam quando são iguais, ou quando toda palavra de uma é prefixo de uma palavra da outra na mesma ordem
 * (a planilha abrevia por corte: «PROPAG.» ↔ «propagacao»).
 */
export function chavesCasam(a: string, b: string): boolean {
  if (a === b) return true;
  const pa = palavras(a);
  const pb = palavras(b);
  if (pa.length === 0 || pa.length !== pb.length) return false;
  return pa.every((p, i) => {
    const q = pb[i] as string;
    return p === q || p.startsWith(q) || q.startsWith(p);
  });
}
