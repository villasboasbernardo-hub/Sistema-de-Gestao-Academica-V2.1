/**
 * Quem MINISTROU cada disciplina, e o que não coube na grade (spec 039, Bloco 23).
 *
 * `RN-CRONOS-01`: *"A execução real de uma turma é sempre calculada a partir da soma dos registros de aula efetivamente
 * lançados — nunca da atribuição/planejamento de instrutor à matéria, que é uma informação de intenção, não de execução."*
 *
 * ⚠️ **A DESIGNAÇÃO CONTINUA SENDO A DA FICHA (D-E11)**: ela é o Previsto. Aqui se lê quem deu a aula, que pode ser outro.
 *
 * Módulo puro.
 */
import { avisoForaDoDsa, type LancamentoForaDoDsa } from "@/lib/dominio/ta-fora-do-dsa";
import { dataParaLeitura } from "@/lib/formato/data";

import type { FatoExecutado } from "./executado";
import { entreSegundaESabado, segundaDe, type SemanaDaGrade } from "./semanas";
import { ehSubitemPorInstrutor, instrutorDoSubitem, type LinhaDoPrevisto } from "./tipos";

/** A chave da disciplina de um fato sem disciplina (a aula migrada sem unidade de ensino) — nunca perdido em silêncio. */
export const SEM_DISCIPLINA = "sem_disciplina";

/** Como a aula migrada sem disciplina nem unidade de ensino se chama onde a disciplina apareceria. */
export const ROTULO_SEM_DISCIPLINA = "AULA SEM DISCIPLINA";

/** `instrutorId|disciplinaId|segunda` → TA: o `porInstrutorEDisciplina` de `executadoDaTurma`. */
export type Ministrado = ReadonlyMap<string, number>;

/** `disciplinaId` → `instrutorId` → `segunda` → TA. */
export function ministradoPorDisciplina(
  ministrado: Ministrado,
): ReadonlyMap<string, ReadonlyMap<string, ReadonlyMap<string, number>>> {
  const saida = new Map<string, Map<string, Map<string, number>>>();
  for (const [chave, ta] of ministrado) {
    const [instrutor, disciplina, segunda] = chave.split("|") as [string, string, string];
    const daDisciplina = saida.get(disciplina) ?? new Map<string, Map<string, number>>();
    const doInstrutor = daDisciplina.get(instrutor) ?? new Map<string, number>();
    doInstrutor.set(segunda, (doInstrutor.get(segunda) ?? 0) + ta);
    daDisciplina.set(instrutor, doInstrutor);
    saida.set(disciplina, daDisciplina);
  }
  return saida;
}

const somaDe = (m: ReadonlyMap<string, number> | undefined) =>
  m === undefined ? 0 : [...m.values()].reduce((a, b) => a + b, 0);

/** Os modos da tela, sem importar a tela. */
export type ModoDaColuna = "previsto" | "executado" | "comparacao";

/**
 * A coluna INSTRUTOR de uma linha. Previsto: os designados na ficha, com a CH de cada um (`null` = «a definir»). Executado:
 * quem ministrou, com os TA lançados («—» quando ninguém deu). Comparação: a união, «previsto/executado».
 */
export function textoDosInstrutores(entrada: {
  readonly modo: ModoDaColuna;
  readonly linha: LinhaDoPrevisto;
  readonly ministrado: Ministrado;
  /** Os instrutores na ordem de antiguidade (`RN-ANT-01`) — a de quem leu o cadastro. */
  readonly ordem: readonly string[];
  readonly rotulo: (instrutorId: string) => string;
}): string | null {
  const { modo, linha: l, rotulo } = entrada;
  if (l.tipo !== "disciplina" && l.tipo !== "subitem") return null;
  if (modo === "previsto") {
    if (l.instrutores.length === 0) return null;
    return l.instrutores
      .map((d) =>
        l.instrutores.length > 1 || l.tipo === "disciplina"
          ? `${rotulo(d.instrutorId)} (${d.tempos})`
          : rotulo(d.instrutorId),
      )
      .join(" · ");
  }
  /* A parte («em sala», «Prática») não está no lançamento: quem deu aparece na linha da disciplina. */
  if (l.tipo === "subitem" && !ehSubitemPorInstrutor(l)) return "—";
  const daDisciplina =
    ministradoPorDisciplina(entrada.ministrado).get(l.disciplinaId ?? SEM_DISCIPLINA) ?? new Map();
  const doSubitem = instrutorDoSubitem(l);
  if (l.tipo === "subitem" && doSubitem === null) return null;
  const designados = new Map(l.instrutores.map((d) => [d.instrutorId, d.tempos]));
  const ids =
    l.tipo === "subitem"
      ? [doSubitem as string]
      : [
          ...new Set([
            ...(modo === "comparacao" ? designados.keys() : []),
            ...(daDisciplina.keys() as Iterable<string>),
          ]),
        ];
  if (ids.length === 0) return modo === "comparacao" ? null : "—";
  const posicao = new Map(entrada.ordem.map((id, i) => [id, i]));
  const fim = entrada.ordem.length;
  return ids
    .sort((a, b) => (posicao.get(a) ?? fim) - (posicao.get(b) ?? fim))
    .map((id) => {
      const dado = somaDe(daDisciplina.get(id));
      return modo === "comparacao"
        ? `${rotulo(id)} (${designados.get(id) ?? 0}/${dado})`
        : `${rotulo(id)} (${dado})`;
    })
    .join(" · ");
}

/** O código e o nome da disciplina, para nomear o que ficou fora da grade. */
export type DisciplinaNomeada = { readonly codigo: string; readonly nome: string };

const semLinhaNaGrade = (linhas: readonly LinhaDoPrevisto[]) => {
  const comLinha = new Set(
    linhas.flatMap((l) => (l.tipo === "disciplina" && l.disciplinaId ? [l.disciplinaId] : [])),
  );
  return (f: FatoExecutado) =>
    f.categoria === "CHD" &&
    f.tempos > 0 &&
    (f.disciplinaId === null || !comLinha.has(f.disciplinaId));
};

/**
 * As linhas das disciplinas que têm lançamento e não têm linha no previsto nem na grade da ficha — só para as visões do ANO
 * no Executado e na Comparação, onde quem deu precisa de linha. Nada é gravado: o previsto da turma não muda.
 */
export function linhasDasDisciplinasSemLinha(
  linhas: readonly LinhaDoPrevisto[],
  fatos: readonly FatoExecutado[],
  disciplinas: ReadonlyMap<string, DisciplinaNomeada>,
): readonly LinhaDoPrevisto[] {
  const ids = [
    ...new Set(fatos.filter(semLinhaNaGrade(linhas)).map((f) => f.disciplinaId ?? SEM_DISCIPLINA)),
  ];
  const ultima = Math.max(0, ...linhas.map((l) => l.ordem));
  return ids.map((id, i) => ({
    id: `sem-linha:${id}`,
    tipo: "disciplina",
    linhaMaeId: null,
    disciplinaId: id,
    rotulo:
      id === SEM_DISCIPLINA
        ? ROTULO_SEM_DISCIPLINA
        : (disciplinas.get(id)?.nome ?? "DISCIPLINA SEM NOME NO CADASTRO"),
    sigla: disciplinas.get(id)?.codigo ?? null,
    parte: null,
    designacaoId: null,
    instrutores: [],
    simultaneo: false,
    chPrevista: null,
    contaNaNumeracao: true,
    ordem: ultima + i + 1,
  }));
}

export type AvisoDoExecutado = {
  /** `fora_do_dsa` (spec 040): TA que contam aqui e não estão no DSA, com a origem. */
  readonly tipo: "sem_linha" | "fora_do_periodo" | "fora_do_dsa";
  readonly texto: string;
};

/**
 * O que foi lançado e não cabe na grade da turma, NOMEADO (`RN-DEG-01`: informado, nunca perdido): a disciplina sem linha e a
 * semana fora do período. O futuro não entra: ainda não é executado.
 */
export function avisosDoExecutado(entrada: {
  readonly semanas: readonly SemanaDaGrade[];
  readonly linhas: readonly LinhaDoPrevisto[];
  readonly fatos: readonly FatoExecutado[];
  readonly disciplinas: ReadonlyMap<string, DisciplinaNomeada>;
  readonly hoje: string;
  /** Os TA fora do DSA que estão em `fatos`, com a origem: o aviso é obrigatório (Bernardo, 15/12/2026). */
  readonly foraDoDsa?: readonly LancamentoForaDoDsa[];
  /** «nesta grade» na visão por turma; nas do ano, quem chama diz qual. */
  readonly onde?: string;
}): readonly AvisoDoExecutado[] {
  const segundas = new Set(entrada.semanas.map((s) => s.segunda));
  const hojeSegunda = segundaDe(entrada.hoje);
  const semLinha = semLinhaNaGrade(entrada.linhas);
  const semPar = new Map<string, number>();
  const fora = new Map<string, { ta: number; semanas: Set<string> }>();
  for (const f of entrada.fatos) {
    if (f.categoria !== "CHD" || f.tempos <= 0 || !entreSegundaESabado(f.data)) continue;
    const segunda = segundaDe(f.data);
    if (segunda === null || (hojeSegunda !== null && segunda > hojeSegunda)) continue;
    const id = f.disciplinaId ?? SEM_DISCIPLINA;
    if (!segundas.has(segunda)) {
      const atual = fora.get(id) ?? { ta: 0, semanas: new Set<string>() };
      atual.ta += f.tempos;
      atual.semanas.add(segunda);
      fora.set(id, atual);
    } else if (semLinha(f)) semPar.set(id, (semPar.get(id) ?? 0) + f.tempos);
  }
  const nome = (id: string) => {
    if (id === SEM_DISCIPLINA) return ROTULO_SEM_DISCIPLINA.toLowerCase();
    const d = entrada.disciplinas.get(id);
    return d ? `${d.codigo} — ${d.nome}` : "disciplina sem nome no cadastro";
  };
  const lancados = (ta: number) => (ta === 1 ? "1 TA lançado" : `${ta} TA lançados`);
  const avisos: AvisoDoExecutado[] = [];
  const deFora = avisoForaDoDsa(
    (entrada.foraDoDsa ?? []).filter((l) => {
      const segunda = segundaDe(l.data);
      return (
        segunda !== null &&
        entreSegundaESabado(l.data) &&
        (hojeSegunda === null || segunda <= hojeSegunda)
      );
    }),
  );
  if (deFora !== null) avisos.push({ tipo: "fora_do_dsa", texto: deFora });
  if (semPar.size > 0)
    avisos.push({
      tipo: "sem_linha",
      texto: `${lancados(somaDe(semPar))} em disciplina que não tem linha ${entrada.onde ?? "nesta grade"}: ${[
        ...semPar,
      ]
        .map(([id, ta]) => `${nome(id)} (${ta} TA)`)
        .join("; ")}.`,
    });
  if (fora.size > 0)
    avisos.push({
      tipo: "fora_do_periodo",
      texto: `${lancados([...fora.values()].reduce((a, x) => a + x.ta, 0))} fora do período da turma, sem semana na grade dela: ${[
        ...fora,
      ]
        .map(
          ([id, x]) =>
            `${nome(id)} (${x.ta} TA, semana de ${[...x.semanas].sort().map(dataParaLeitura).join(", ")})`,
        )
        .join("; ")}.`,
    });
  return avisos;
}
