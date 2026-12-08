/**
 * O cronograma LIGADO à ficha da turma — emenda de 08/12/2026 à spec 035 (D-E11 a D-E14).
 *
 * > *"O cronograma NÃO guarda instrutor. Cada linha de disciplina mostra os instrutores DESIGNADOS na ficha da turma para
 * > aquela disciplina (a mesma designação que a ficha e o DSA usam), com a CH de cada um. Sem designação = "a definir".
 * > Subitem por instrutor = uma designação da ficha. Subitem por parte (em sala / Prática / RECON) continua só no
 * > cronograma. […] Uma fonte só: o que muda numa tela aparece na outra."* — Bernardo Villas Boas, 08/12/2026
 *
 * ⚠️ **A CH DE CADA DESIGNADO É A DA FICHA** (`vw_instrutor_carga_prevista`, o rateio do `RN-MAT-05` nos cinco casos): este
 *    módulo não rateia a CH da disciplina — só reparte, semana a semana, o TA da linha entre os designados na proporção que
 *    a ficha já deu (visão por instrutor do PREVISTO). O executado por instrutor continua vindo dos lançamentos.
 * ⚠️ **QUEM ESCREVE NA FICHA É A RPC DA FICHA** (`definir_instrutores_da_turma`), pela mesma Server Action; aqui só se monta
 *    a lista que ela recebe (`listaParaAFicha`), com a regra de parcelas escrita uma vez.
 *
 * Módulo puro.
 */
import type { InstrutorDaLinha, LinhaDoPrevisto } from "./tipos";
import { ehSubitemPorInstrutor } from "./tipos";

/** Uma designação ativa da ficha, como `vw_instrutor_carga_prevista` a devolve. */
export type DesignacaoDaFicha = {
  readonly id: string;
  readonly turmaId: string;
  readonly disciplinaId: string;
  readonly instrutorId: string;
  /** A CH prevista dele na disciplina (o rateio da ficha). */
  readonly tempos: number;
  readonly simultaneo: boolean;
};

/** A linha como o banco a guarda — sem os instrutores, que são lidos da ficha. */
export type LinhaGravada = Omit<LinhaDoPrevisto, "instrutores" | "simultaneo">;

/**
 * Liga as linhas gravadas às designações da ficha (`turmaId` da turma das linhas). A disciplina do subitem é a da mãe
 * quando o subitem não a tem.
 */
export function ligarAsDesignacoes(
  linhas: readonly LinhaGravada[],
  designacoes: readonly DesignacaoDaFicha[],
): LinhaDoPrevisto[] {
  const porId = new Map(designacoes.map((d) => [d.id, d]));
  const daDisciplina = new Map<string, DesignacaoDaFicha[]>();
  for (const d of designacoes)
    daDisciplina.set(d.disciplinaId, [...(daDisciplina.get(d.disciplinaId) ?? []), d]);
  const maes = new Map(linhas.map((l) => [l.id, l]));
  const comoDaLinha = (d: DesignacaoDaFicha, tempos: number): InstrutorDaLinha => ({
    designacaoId: d.id,
    instrutorId: d.instrutorId,
    tempos,
  });
  return linhas.map((l) => {
    const disciplinaId =
      l.disciplinaId ??
      (l.linhaMaeId !== null ? (maes.get(l.linhaMaeId)?.disciplinaId ?? null) : null);
    const todas = disciplinaId === null ? [] : (daDisciplina.get(disciplinaId) ?? []);
    const simultaneo = todas.some((d) => d.simultaneo);
    if (l.tipo !== "disciplina" && l.tipo !== "subitem")
      return { ...l, instrutores: [], simultaneo: false };
    if (ehSubitemPorInstrutor(l)) {
      const d = l.designacaoId === null ? undefined : porId.get(l.designacaoId);
      return {
        ...l,
        instrutores: d ? [comoDaLinha(d, l.chPrevista ?? d.tempos)] : [],
        simultaneo,
      };
    }
    return { ...l, instrutores: todas.map((d) => comoDaLinha(d, d.tempos)), simultaneo };
  });
}

/**
 * Reparte o TA de uma semana entre os designados da linha, na proporção da CH de cada um (maiores restos; empate na ordem
 * da lista). Simultâneo: cada um recebe o TA inteiro (`RN-MAT-05`). Sem designado: nada.
 */
export function repartirNaSemana(
  ta: number,
  instrutores: readonly InstrutorDaLinha[],
  simultaneo: boolean,
): Map<string, number> {
  const saida = new Map<string, number>();
  if (instrutores.length === 0 || ta === 0) return saida;
  if (simultaneo || instrutores.length === 1) {
    for (const i of instrutores) saida.set(i.instrutorId, ta);
    return saida;
  }
  const soma = instrutores.reduce((a, i) => a + Math.max(0, i.tempos), 0);
  const pesos = instrutores.map((i) => (soma === 0 ? 1 : Math.max(0, i.tempos)));
  const somaPesos = pesos.reduce((a, b) => a + b, 0);
  const brutos = pesos.map((p) => (ta * p) / somaPesos);
  const inteiros = brutos.map((b) => Math.floor(b));
  let falta = ta - inteiros.reduce((a, b) => a + b, 0);
  const ordem = brutos
    .map((b, i) => ({ i, resto: b - Math.floor(b) }))
    .sort((a, b) => b.resto - a.resto || a.i - b.i);
  for (const { i } of ordem) {
    if (falta <= 0) break;
    inteiros[i] = (inteiros[i] as number) + 1;
    falta -= 1;
  }
  instrutores.forEach((i, k) => {
    const v = inteiros[k] as number;
    if (v !== 0) saida.set(i.instrutorId, (saida.get(i.instrutorId) ?? 0) + v);
  });
  return saida;
}

/** Um instrutor na lista que a ficha recebe (`definirInstrutoresDaTurma`). */
export type InstrutorParaAFicha = {
  readonly instrutorId: string;
  readonly chPrevistaTempos: number | null;
};

/**
 * A lista FINAL de designados de uma disciplina depois de uma mudança feita no cronograma — o que a ficha recebe (a lista
 * é o estado final, não um delta: `definirInstrutoresDaTurma`).
 *
 * - Parte das designações ATIVAS (ninguém some da ficha por causa do cronograma, exceto quem é trocado).
 * - `trocar`: o instrutor que sai (o do subitem editado) e o que entra; `null` em `sai` = o subitem estava «a definir».
 * - As parcelas: quando os subitens por instrutor cobrem TODOS os designados e somam a CH da disciplina (e o modo não é
 *   simultâneo), cada um recebe a soma dos seus subitens (caso 4); quando a troca é pura (um sai, outro entra no lugar)
 *   e a ficha já tinha parcelas, quem entra herda a de quem saiu; nos demais casos, nenhuma parcela — a ficha divide
 *   igual (caso 3), que sempre fecha. ⚠️ Nunca uma lista que a ficha recusaria por soma (`rateio_nao_fecha`).
 */
export function listaParaAFicha(entrada: {
  readonly atuais: readonly {
    readonly instrutorId: string;
    readonly chPrevistaTempos: number | null;
  }[];
  readonly trocar: { readonly sai: string | null; readonly entra: string | null };
  /** Os subitens por instrutor da disciplina DEPOIS da mudança: o instrutor de cada um (ou `null`) e a CH. */
  readonly subitens: readonly { readonly instrutorId: string | null; readonly ch: number | null }[];
  readonly chDaDisciplina: number | null;
  readonly simultaneo: boolean;
}): InstrutorParaAFicha[] {
  const { atuais, trocar } = entrada;
  const ids = atuais.map((a) => a.instrutorId);
  const aindaUsado = (id: string) => entrada.subitens.some((s) => s.instrutorId === id);
  let lista = [...ids];
  if (trocar.sai !== null && !aindaUsado(trocar.sai)) lista = lista.filter((i) => i !== trocar.sai);
  if (trocar.entra !== null && !lista.includes(trocar.entra)) lista.push(trocar.entra);

  const doSubitem = new Map<string, number>();
  let todosComInstrutor = entrada.subitens.length > 0;
  for (const s of entrada.subitens) {
    if (s.instrutorId === null) {
      todosComInstrutor = false;
      continue;
    }
    doSubitem.set(s.instrutorId, (doSubitem.get(s.instrutorId) ?? 0) + (s.ch ?? 0));
  }
  const somaDosSubitens = [...doSubitem.values()].reduce((a, b) => a + b, 0);
  if (
    !entrada.simultaneo &&
    todosComInstrutor &&
    entrada.chDaDisciplina !== null &&
    somaDosSubitens === entrada.chDaDisciplina &&
    lista.length === doSubitem.size &&
    lista.every((i) => doSubitem.has(i))
  )
    return lista.map((i) => ({ instrutorId: i, chPrevistaTempos: doSubitem.get(i) as number }));

  const comParcela = atuais.length > 0 && atuais.every((a) => a.chPrevistaTempos !== null);
  const trocaPura =
    trocar.sai !== null &&
    trocar.entra !== null &&
    !ids.includes(trocar.entra) &&
    !aindaUsado(trocar.sai) &&
    lista.length === ids.length;
  if (comParcela && trocaPura) {
    const parcela = new Map(atuais.map((a) => [a.instrutorId, a.chPrevistaTempos as number]));
    return lista.map((i) => ({
      instrutorId: i,
      chPrevistaTempos:
        i === trocar.entra
          ? (parcela.get(trocar.sai as string) as number)
          : (parcela.get(i) as number),
    }));
  }
  return lista.map((i) => ({ instrutorId: i, chPrevistaTempos: null }));
}
