/**
 * A PRÉVIA da importação — o previsto gravado da turma × o lido do arquivo: o que entra, o que muda, o que sai (spec 035, FR-019;
 * C-13). «A mesma lógica de prévia do DSA»: nada é gravado até a confirmação, e a diferença é mostrada célula a célula.
 *
 * ⚠️ **A CHAVE NATURAL DA LINHA É (tipo, sigla, rótulo, parte, mãe)** — nunca o `id`: a planilha não tem `id`, e é por ela que a
 * reimportação acha a linha de antes. Mudar o rótulo de uma linha na planilha é «sai + entra», e a prévia mostra assim.
 *
 * ⚠️ **IDEMPOTÊNCIA É INVARIANTE** (SC-003): o mesmo arquivo sobre o previsto que ele gerou dá `entra = muda = sai = []`.
 */
import { normalizarTexto } from "@/lib/dominio/cronograma/texto";
import type {
  CelulaDoPrevisto,
  LinhaDoPrevisto,
  TipoDeLinha,
} from "@/lib/dominio/cronograma/tipos";

/** O texto da coluna INSTRUTOR e o resultado do casamento. */
export type QuemDaPlanilha = {
  readonly texto: string | null;
  readonly tipo: "casado" | "coletivo" | "a_definir" | "sem_par" | "ambiguo";
  /** Os códigos dos candidatos, no ambíguo. */
  readonly candidatos: readonly string[];
};

/** Uma linha pronta para gravar (sem `id`), com as células dela. */
export type LinhaParaGravar = {
  readonly tipo: TipoDeLinha;
  readonly chaveDaMae: string | null;
  readonly disciplinaId: string | null;
  readonly rotulo: string;
  readonly sigla: string | null;
  readonly parte: string | null;
  /**
   * O instrutor que o casamento achou para o texto da coluna INSTRUTOR. ⚠️ NÃO é gravado no cronograma (D-E11): o gerador
   * o transforma em DESIGNAÇÃO na ficha da turma quando é único e habilitado; senão a linha fica «a definir».
   */
  readonly instrutorId: string | null;
  /** O que a planilha escreve e o que o casamento deu — só para o relatório (nunca vai ao banco: traz nome de pessoa). */
  readonly quem: QuemDaPlanilha;
  readonly chPrevista: number | null;
  readonly contaNaNumeracao: boolean;
  readonly ordem: number;
  /** `segunda` → TA. */
  readonly celulas: ReadonlyMap<string, number>;
};

export function chaveNatural(
  l: {
    readonly tipo: TipoDeLinha;
    readonly sigla: string | null;
    readonly rotulo: string;
    readonly parte: string | null;
  },
  chaveDaMae: string | null,
): string {
  return [
    chaveDaMae ?? "",
    l.tipo,
    normalizarTexto(l.sigla ?? ""),
    normalizarTexto(l.rotulo),
    normalizarTexto(l.parte ?? ""),
  ].join("|");
}

export type MudancaDeCelula = {
  readonly chave: string;
  readonly rotulo: string;
  readonly semana: string;
  readonly antes: number | null;
  readonly depois: number | null;
};

export type MudancaDeLinha = {
  readonly chave: string;
  readonly rotulo: string;
  readonly campo: "disciplina" | "ch_prevista" | "ordem" | "conta_na_numeracao";
  readonly antes: string | number | boolean | null;
  readonly depois: string | number | boolean | null;
};

export type PreviaDaTurma = {
  readonly entra: readonly LinhaParaGravar[];
  readonly sai: readonly LinhaDoPrevisto[];
  readonly celulas: readonly MudancaDeCelula[];
  readonly linhas: readonly MudancaDeLinha[];
  readonly semMudanca: boolean;
  /** A linha lida → o `id` da gravada que ela substitui (para a RPC atualizar em vez de inserir). */
  readonly idExistente: ReadonlyMap<string, string>;
};

export function previaDaTurma(entrada: {
  readonly linhasAtuais: readonly LinhaDoPrevisto[];
  readonly celulasAtuais: readonly CelulaDoPrevisto[];
  readonly lidas: readonly LinhaParaGravar[];
}): PreviaDaTurma {
  const porId = new Map(entrada.linhasAtuais.map((l) => [l.id, l]));
  const chaveDaAtual = (l: LinhaDoPrevisto): string => {
    const mae = l.linhaMaeId === null ? null : porId.get(l.linhaMaeId);
    return chaveNatural(l, mae ? chaveNatural(mae, null) : null);
  };
  const atuais = new Map(entrada.linhasAtuais.map((l) => [chaveDaAtual(l), l]));
  // ⚠️ Chave da linha → (semana → TA), em DOIS níveis: a chave da mãe é PREFIXO da chave do subitem, e um mapa de
  //    texto concatenado faria a mãe enxergar as células do filho (foi o defeito achado pelo teste do subitem).
  const celulasAtuais = new Map<string, Map<string, number>>();
  for (const c of entrada.celulasAtuais) {
    const l = porId.get(c.linhaId);
    if (!l) continue;
    const chave = chaveDaAtual(l);
    const daLinha = celulasAtuais.get(chave) ?? new Map<string, number>();
    daLinha.set(c.semana, (daLinha.get(c.semana) ?? 0) + c.ta);
    celulasAtuais.set(chave, daLinha);
  }

  const entra: LinhaParaGravar[] = [];
  const celulas: MudancaDeCelula[] = [];
  const linhas: MudancaDeLinha[] = [];
  const idExistente = new Map<string, string>();
  const vistas = new Set<string>();

  for (const lida of entrada.lidas) {
    const chave = chaveNatural(lida, lida.chaveDaMae);
    vistas.add(chave);
    const atual = atuais.get(chave);
    if (atual === undefined) {
      entra.push(lida);
      for (const [semana, ta] of lida.celulas)
        celulas.push({ chave, rotulo: lida.rotulo, semana, antes: null, depois: ta });
      continue;
    }
    idExistente.set(chave, atual.id);
    const campo = (
      nome: MudancaDeLinha["campo"],
      antes: MudancaDeLinha["antes"],
      depois: MudancaDeLinha["depois"],
    ) => {
      if (antes !== depois) linhas.push({ chave, rotulo: lida.rotulo, campo: nome, antes, depois });
    };
    campo("disciplina", atual.disciplinaId, lida.disciplinaId);
    campo("ch_prevista", atual.chPrevista, lida.chPrevista);
    campo("ordem", atual.ordem, lida.ordem);
    campo("conta_na_numeracao", atual.contaNaNumeracao, lida.contaNaNumeracao);
    const daLinha = celulasAtuais.get(chave) ?? new Map<string, number>();
    const semanas = new Set<string>([...lida.celulas.keys(), ...daLinha.keys()]);
    for (const semana of [...semanas].sort()) {
      const antes = daLinha.get(semana) ?? null;
      const depois = lida.celulas.get(semana) ?? null;
      if (antes !== depois) celulas.push({ chave, rotulo: lida.rotulo, semana, antes, depois });
    }
  }
  const sai = entrada.linhasAtuais.filter((l) => !vistas.has(chaveDaAtual(l)));
  return {
    entra,
    sai,
    celulas,
    linhas,
    semMudanca:
      entra.length === 0 && sai.length === 0 && celulas.length === 0 && linhas.length === 0,
    idExistente,
  };
}

/** O resumo em uma frase: «3 linhas entram, 2 saem, 14 células mudam». */
export function resumoDaPrevia(p: PreviaDaTurma): string {
  if (p.semMudanca) return "Nenhuma mudança.";
  const partes: string[] = [];
  if (p.entra.length) partes.push(`${p.entra.length} linha(s) entra(m)`);
  if (p.sai.length) partes.push(`${p.sai.length} sai(em)`);
  if (p.celulas.length) partes.push(`${p.celulas.length} célula(s) muda(m)`);
  if (p.linhas.length) partes.push(`${p.linhas.length} campo(s) de linha muda(m)`);
  return partes.join(", ") + ".";
}
