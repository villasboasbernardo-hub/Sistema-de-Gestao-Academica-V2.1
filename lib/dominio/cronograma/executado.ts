/**
 * O EXECUTADO — o que foi lançado nos DSA, somado por semana e distribuído nas linhas da grade (spec 035, US2, FR-005 a FR-007).
 *
 * > *"EXECUTADO: calculado do que foi registrado nos DSA (aulas, avaliações, atividades, LP/feriados, TR, AD, extraclasse),
 * > somado por semana (segunda a sábado) e atribuído ao instrutor que efetivamente ministrou. Semanas futuras em branco. Só
 * > leitura."* — pedido de 08/12/2026
 *
 * `RN-CRONOS-01`: *"A execução real de uma turma é sempre calculada a partir da soma dos registros de aula efetivamente
 * lançados — nunca da atribuição/planejamento de instrutor à matéria."* — os fatos chegam prontos de quem lê o banco
 * (`vw_chd_por_fato` para a turma; a view por instrutor para o instrutor); esta função só os põe nas linhas e semanas.
 *
 * `RN-CRONOS-02`: as categorias não letivas (LP, feriados, TR, administração, extraclasse) são totalizadas À PARTE, nunca
 * somadas à execução de uma disciplina; o Estudo Individual fica fora de todas as linhas e sai num total próprio.
 *
 * ⚠️ **A AULA COM DOIS INSTRUTORES (RD-9) CONTA UMA VEZ NA TURMA E INTEIRA EM CADA INSTRUTOR**: quando a linha da disciplina
 * tem subitens por instrutor, a aula vai para o subitem de CADA instrutor dela — e a mãe recebe a soma dos subitens? Não: a mãe
 * recebe a aula UMA vez. Por isso a função devolve dois mapas, `porLinha` (a turma, uma vez) e `porInstrutor` (cada um, inteiro).
 */
import { SEM_DISCIPLINA } from "./ministrado";
import { segundaDe, entreSegundaESabado, type SemanaDaGrade } from "./semanas";
import { normalizarTexto } from "./texto";
import { instrutorDoSubitem, type LinhaDoPrevisto, type TipoDeLinha } from "./tipos";

/** A categoria do fato para a grade. `CHD` vai à disciplina; as demais às linhas não letivas; `EI` fica fora. */
export type CategoriaDoFato = "CHD" | "LP" | "FE" | "TR" | "AD" | "AEC" | "EI";

export type FatoExecutado = {
  readonly data: string;
  readonly tempos: number;
  readonly categoria: CategoriaDoFato;
  readonly disciplinaId: string | null;
  /** Quem ministrou — o instrutor da aula e cada adicional; vazio quando não há. */
  readonly instrutorIds: readonly string[];
  /** O tipo/sigla da atividade (AEC), para casar com a linha de extraclasse («SEGORG», «Palestra»…). */
  readonly tipo: string | null;
};

export type ExecutadoDaTurma = {
  /** `linhaId|segunda` → TA. */
  readonly porLinha: ReadonlyMap<string, number>;
  /** `instrutorId|segunda` → TA (cada instrutor com os TA inteiros). */
  readonly porInstrutor: ReadonlyMap<string, number>;
  /** `instrutorId|disciplinaId|segunda` → TA de CHD — quem ministrou o quê (visão por instrutor, coluna Instrutor). */
  readonly porInstrutorEDisciplina: ReadonlyMap<string, number>;
  /** O Estudo Individual por semana — fora de toda linha (`RF-CRONOS-04`). */
  readonly estudoIndividual: ReadonlyMap<string, number>;
  /** TA de fato com disciplina que não tem linha na grade — informado, nunca perdido em silêncio (`RN-DEG-01`). */
  readonly semLinha: ReadonlyMap<string, number>;
};

const TIPO_DA_CATEGORIA: Readonly<Record<Exclude<CategoriaDoFato, "CHD" | "EI">, TipoDeLinha>> = {
  LP: "lp",
  FE: "feriados",
  TR: "tr",
  AD: "administracao",
  AEC: "extraclasse",
};

function somarEm(mapa: Map<string, number>, chave: string, ta: number) {
  mapa.set(chave, (mapa.get(chave) ?? 0) + ta);
}

/** As linhas padrão de uma turma SEM previsto (só executado): uma por disciplina e as cinco não letivas. */
export function linhasPadraoDoExecutado(
  disciplinas: readonly {
    readonly id: string;
    readonly codigo: string;
    readonly nome: string;
    readonly chPrevista: number | null;
  }[],
): readonly LinhaDoPrevisto[] {
  const base = (
    id: string,
    tipo: TipoDeLinha,
    sigla: string,
    rotulo: string,
    ordem: number,
  ): LinhaDoPrevisto => ({
    id,
    tipo,
    linhaMaeId: null,
    disciplinaId: null,
    rotulo,
    sigla,
    parte: null,
    designacaoId: null,
    instrutores: [],
    simultaneo: false,
    chPrevista: null,
    contaNaNumeracao: true,
    ordem,
  });
  const linhas: LinhaDoPrevisto[] = disciplinas.map((d, i) => ({
    ...base(`disc:${d.id}`, "disciplina", d.codigo, d.nome, i + 1),
    disciplinaId: d.id,
    chPrevista: d.chPrevista,
  }));
  const n = disciplinas.length;
  linhas.push(
    base("lp", "lp", "LP", "LICENÇA DE PAGAMENTO", n + 1),
    base("feriados", "feriados", "FE", "FERIADOS", n + 2),
    base("tr", "tr", "TR", "TEMPO RESERVA", n + 3),
    base("administracao", "administracao", "AD", "TEMPO PARA ADMINISTRAÇÃO", n + 4),
    base("extraclasse", "extraclasse", "EX", "EXTRA-CLASSE", n + 5),
  );
  return linhas;
}

/**
 * Distribui os fatos nas linhas e semanas. Semana depois de `hoje` não entra (fica em branco na grade); a corrente entra
 * com o que já foi lançado. Domingo não conta.
 */
export function executadoDaTurma(entrada: {
  readonly semanas: readonly SemanaDaGrade[];
  readonly linhas: readonly LinhaDoPrevisto[];
  readonly fatos: readonly FatoExecutado[];
  /** `aaaa-mm-dd` em São Paulo — passado por quem chama, nunca o relógio do servidor. */
  readonly hoje: string;
}): ExecutadoDaTurma {
  const porLinha = new Map<string, number>();
  const porInstrutor = new Map<string, number>();
  const porInstrutorEDisciplina = new Map<string, number>();
  const estudoIndividual = new Map<string, number>();
  const semLinha = new Map<string, number>();
  const segundas = new Set(entrada.semanas.map((s) => s.segunda));
  const hojeSegunda = segundaDe(entrada.hoje);

  const linhas = entrada.linhas.filter((l) => l.tipo !== "semana_especial");
  const porDisciplina = new Map<string, LinhaDoPrevisto>();
  const subitens = new Map<string, LinhaDoPrevisto[]>();
  const primeiraDoTipo = new Map<TipoDeLinha, LinhaDoPrevisto>();
  const extraclasses: LinhaDoPrevisto[] = [];
  for (const l of [...linhas].sort((a, b) => a.ordem - b.ordem)) {
    if (l.tipo === "disciplina" && l.disciplinaId !== null && !porDisciplina.has(l.disciplinaId))
      porDisciplina.set(l.disciplinaId, l);
    if (l.tipo === "subitem" && l.linhaMaeId !== null)
      subitens.set(l.linhaMaeId, [...(subitens.get(l.linhaMaeId) ?? []), l]);
    if (!primeiraDoTipo.has(l.tipo)) primeiraDoTipo.set(l.tipo, l);
    if (l.tipo === "extraclasse") extraclasses.push(l);
  }
  const extraclasseGenerica =
    extraclasses.find((l) => l.sigla === "EX" || /extra/i.test(l.rotulo)) ??
    extraclasses[0] ??
    null;

  const linhaDeExtraclasse = (tipo: string | null): LinhaDoPrevisto | null => {
    if (tipo !== null) {
      const chave = normalizarTexto(tipo);
      const porSiglaOuRotulo = extraclasses.find(
        (l) =>
          (l.sigla !== null && normalizarTexto(l.sigla) === chave) ||
          normalizarTexto(l.rotulo) === chave,
      );
      if (porSiglaOuRotulo) return porSiglaOuRotulo;
    }
    return extraclasseGenerica;
  };

  for (const f of entrada.fatos) {
    if (f.tempos <= 0 || !entreSegundaESabado(f.data)) continue;
    const segunda = segundaDe(f.data);
    if (segunda === null || !segundas.has(segunda)) continue;
    if (hojeSegunda !== null && segunda > hojeSegunda) continue;

    if (f.categoria === "EI") {
      somarEm(estudoIndividual, segunda, f.tempos);
      continue;
    }
    for (const i of f.instrutorIds) {
      somarEm(porInstrutor, `${i}|${segunda}`, f.tempos);
      /* Só a CHD é execução da disciplina (`RN-CRONOS-02`): a AEC ligada a uma disciplina conta ao instrutor, não a ela. */
      if (f.categoria === "CHD")
        somarEm(
          porInstrutorEDisciplina,
          `${i}|${f.disciplinaId ?? SEM_DISCIPLINA}|${segunda}`,
          f.tempos,
        );
    }
    if (f.categoria === "CHD") {
      /* A aula sem disciplina só tem linha quando a visão do ano lhe dá uma (`linhasDasDisciplinasSemLinha`). */
      const mae = porDisciplina.get(f.disciplinaId ?? SEM_DISCIPLINA);
      if (mae === undefined) {
        somarEm(semLinha, `${f.disciplinaId ?? SEM_DISCIPLINA}|${segunda}`, f.tempos);
        continue;
      }
      const filhos = subitens.get(mae.id) ?? [];
      const doInstrutor = filhos.find((s) => {
        const i = instrutorDoSubitem(s);
        return i !== null && f.instrutorIds.includes(i);
      });
      // A turma conta a aula UMA vez: no subitem do (primeiro) instrutor dela, ou na mãe.
      somarEm(porLinha, `${(doInstrutor ?? mae).id}|${segunda}`, f.tempos);
      continue;
    }
    const linha =
      f.categoria === "AEC"
        ? linhaDeExtraclasse(f.tipo)
        : (primeiraDoTipo.get(TIPO_DA_CATEGORIA[f.categoria]) ?? null);
    if (linha === null) somarEm(semLinha, `${f.categoria}|${segunda}`, f.tempos);
    else somarEm(porLinha, `${linha.id}|${segunda}`, f.tempos);
  }
  return { porLinha, porInstrutor, porInstrutorEDisciplina, estudoIndividual, semLinha };
}

/** O `valor` da grade a partir do executado — e `null` (branco) nas semanas depois de hoje. */
export function valorDoExecutado(executado: ExecutadoDaTurma, hoje: string) {
  const hojeSegunda = segundaDe(hoje);
  return (linhaId: string, segunda: string): number | null => {
    if (hojeSegunda !== null && segunda > hojeSegunda) return null;
    return executado.porLinha.get(`${linhaId}|${segunda}`) ?? 0;
  };
}

/** Um dia (ou parte dele) parado: o feriado de dia inteiro, a licença, a parada. Sem `parte`, o dia inteiro. */
export type DiaBloqueadoDaTurma = {
  readonly data: string;
  readonly tipo: "LP" | "FE";
  readonly parte?: { readonly taInicial: number; readonly tempos: number } | null;
};

/**
 * Os fatos de reserva de uma turma — LP, feriados e paradas — em TA. O dia inteiro vale os TA/dia da turma no dia
 * (`temposPorDia`; `null` = sem regime → o dia não vira TA); a parte do dia vale os tempos gravados (spec 040, TC-002).
 *
 * ⚠️ **NENHUM TEMPO CONTA DUAS VEZES**: no dia com duas linhas de dia inteiro (feriado e licença), vale a primeira — quem
 *    chama manda o feriado antes, que é de todas as turmas —, e a parte do dia só conta o que ainda não está parado.
 */
export function fatosDeReserva(entrada: {
  readonly diasBloqueados: readonly DiaBloqueadoDaTurma[];
  readonly temposPorDia: (data: string) => number | null;
}): readonly FatoExecutado[] {
  const inteiros = new Set<string>();
  const ocupados = new Map<string, Set<number>>();
  const fatos: FatoExecutado[] = [];
  const contar = (data: string, tipo: "LP" | "FE", tempos: number) => {
    if (tempos > 0)
      fatos.push({
        data,
        tempos,
        categoria: tipo,
        disciplinaId: null,
        instrutorIds: [],
        tipo: null,
      });
  };
  for (const d of entrada.diasBloqueados) {
    if (d.parte || inteiros.has(d.data)) continue;
    inteiros.add(d.data);
    contar(d.data, d.tipo, entrada.temposPorDia(d.data) ?? 0);
  }
  for (const d of entrada.diasBloqueados) {
    if (!d.parte || inteiros.has(d.data)) continue;
    const doDia = ocupados.get(d.data) ?? new Set<number>();
    const antes = doDia.size;
    for (let n = 0; n < d.parte.tempos; n++) doDia.add(d.parte.taInicial + n);
    ocupados.set(d.data, doDia);
    contar(d.data, d.tipo, doDia.size - antes);
  }
  return fatos;
}
