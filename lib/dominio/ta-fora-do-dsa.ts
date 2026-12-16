/**
 * D-COR-3 — os TA FORA DO DSA, na execução da turma e da disciplina.
 *
 * > *"A turma pode registrar tempos de aula que **não** estão em DSA (atividade fora dos tempos convencionais, aula
 * > que virou EAD, histórico de curso antigo), com quantidade, disciplina, instrutor quando houver e **observação
 * > obrigatória**. Esses TA **somam** na CH executada e no saldo, e a tela mostra os dois separados: *"45 TA
 * > executados · 40 no DSA · 5 fora do DSA"*."* — decisão D-COR-3 de Bernardo Villas Boas, 16/10/2026
 *
 * ⚠️ **QUEM SOMA É O BANCO** (spec 017, M1): os TA fora do DSA entram nas três somas da CHD, e a "até hoje" os corta
 *    pela data deles. Este módulo só **separa** o total que já veio somado, para a tela dizer quanto é de cada lado.
 * ⚠️ **TypeScript puro** (Princípio II). Datas `aaaa-mm-dd`, comparadas como texto (a ordem ISO é a do calendário).
 */

import { dataParaLeitura } from "@/lib/formato/data";

export type RegistroForaDoDsa = {
  readonly data: string;
  readonly tempos: number;
  readonly status: string;
};

/** Os TA fora do DSA **ativos** com data até o dia (inclusive) — o mesmo corte da "até hoje" do banco (D-COR-2). */
export function foraDoDsaAte(registros: readonly RegistroForaDoDsa[], ate: string): number {
  return registros
    .filter((r) => r.status === "ativo" && r.data <= ate)
    .reduce((soma, r) => soma + r.tempos, 0);
}

export type ExecucaoSeparada = {
  readonly total: number;
  readonly noDsa: number;
  readonly foraDoDsa: number;
  /** *"45 TA executados · 40 no DSA · 5 fora do DSA"*; sem fora do DSA, só *"40 TA executados"*. */
  readonly texto: string;
};

const executados = (n: number) => `${n} TA ${n === 1 ? "executado" : "executados"}`;

/**
 * Separa o total executado (que já inclui o fora do DSA) nos dois lados.
 *
 * ⚠️ **"No DSA" nunca sai negativo**: se o fora do DSA vier maior que o total (leituras de momentos diferentes),
 *    o lado do DSA é 0 — número inventado seria pior que o zero.
 */
export function execucaoSeparada(entrada: {
  readonly total: number;
  readonly foraDoDsa: number;
}): ExecucaoSeparada {
  const { total, foraDoDsa } = entrada;
  const noDsa = Math.max(0, total - foraDoDsa);
  const texto =
    foraDoDsa > 0
      ? `${executados(total)} · ${noDsa} no DSA · ${foraDoDsa} fora do DSA`
      : executados(total);
  return { total, noDsa, foraDoDsa, texto };
}

/** Um TA fora do DSA com a **origem** (a observação obrigatória): o que o cronograma e as telas do instrutor mostram. */
export type LancamentoForaDoDsa = {
  readonly turmaId: string;
  readonly disciplinaId: string | null;
  readonly instrutorId: string | null;
  readonly data: string;
  readonly tempos: number;
  readonly observacao: string;
};

export const somaForaDoDsa = (lancamentos: readonly { readonly tempos: number }[]): number =>
  lancamentos.reduce((soma, l) => soma + l.tempos, 0);

/**
 * De onde são os TA fora do DSA, para quem lê o número que os inclui (spec 040, item 1).
 *
 * > *"Pode colocar os tempos de aula de fora do DSA contando no cronograma e na ficha dos instrutores, desde que com um
 * > aviso dizendo de onde são (EAD e etc...)."* — Bernardo Villas Boas, 15/12/2026
 *
 * «25 TA fora do DSA: Conteúdo Ministrado EAD (12/01/2026).» ⚠️ **A ORIGEM É O TEXTO GRAVADO**, sem interpretação: a tabela
 * não tem campo de origem (PEND-040-3). `null` = nenhum TA fora do DSA, nenhum aviso.
 */
export function avisoForaDoDsa(lancamentos: readonly LancamentoForaDoDsa[]): string | null {
  const valem = lancamentos.filter((l) => l.tempos > 0);
  if (valem.length === 0) return null;
  const porOrigem = new Map<string, { origem: string; ta: number; datas: Set<string> }>();
  for (const l of valem) {
    const origem = l.observacao.trim().replace(/\s+/g, " ").replace(/\.+$/, "");
    const chave = origem.toLocaleLowerCase("pt-BR");
    const atual = porOrigem.get(chave) ?? { origem, ta: 0, datas: new Set<string>() };
    atual.ta += l.tempos;
    atual.datas.add(l.data);
    porOrigem.set(chave, atual);
  }
  const origens = [...porOrigem.values()].sort((a, b) => b.ta - a.ta);
  const textos = origens.map((o) => {
    const datas = [...o.datas].sort().map(dataParaLeitura).join(", ");
    return origens.length === 1 ? `${o.origem} (${datas})` : `${o.origem} (${o.ta} TA, ${datas})`;
  });
  return `${somaForaDoDsa(valem)} TA fora do DSA: ${textos.join("; ")}.`;
}
