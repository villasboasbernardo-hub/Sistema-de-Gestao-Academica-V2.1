/**
 * A criação do cronograma previsto de uma turma pela tela — emenda de 08/12/2026 à spec 035 (US9, FR-023 a FR-025).
 *
 * > *"Para turma sem cronograma: botão "Criar cronograma" (Admin) com duas opções: a) A partir do currículo: grade com as
 * > semanas do período da turma, as disciplinas do currículo com a CH prevista, as linhas especiais vazias e META calculada
 * > […]. b) Copiar de outra turma do mesmo curso (ex.: 2028 a partir de 2027, T2 a partir de T1): copia semana a semana
 * > pela posição (semana 1 → semana 1), com instrutores e linhas especiais; avisa o que cai em feriado/LP ou fora do período
 * > e o que não existe no currículo da turma nova."* — Bernardo Villas Boas, 08/12/2026
 *
 * ⚠️ **NADA AQUI DISTRIBUI CARGA HORÁRIA** (`RN-DIST-01`): a opção (a) nasce com as células VAZIAS — quem preenche é o Admin
 *    —, e a (b) COPIA o que a outra turma já tem, posição a posição. A META é da grade (calendário × regime), não daqui.
 * ⚠️ **A DISCIPLINA DA CÓPIA É CASADA PELA LINHAGEM** (a mesma disciplina em currículos diferentes, RC-1); sem linhagem, pelo
 *    código; sem código, pelo nome normalizado. A linha cuja disciplina não existe no currículo da turma nova NÃO é copiada
 *    (D-E6) — ela vira aviso, para o Admin decidir.
 * ⚠️ **A CH PREVISTA DA DISCIPLINA COPIADA É A DO CURRÍCULO DA TURMA NOVA** (D-E7): a distribuição copiada fica como estava, e a
 *    SITUAÇÃO da grade mostra ATENÇÃO onde as duas não fecham.
 * ⚠️ **O INSTRUTOR NÃO É COPIADO, É PROCURADO NA FICHA DA TURMA NOVA** (D-E11): o subitem por instrutor só fica ligado se o
 *    mesmo instrutor estiver designado para a mesma disciplina na turma nova; senão nasce «a definir», com aviso.
 */
import { diaMes } from "@/lib/formato/data";

import { normalizarTexto } from "./texto";
import {
  ROTULOS,
  SIGLAS,
  instrutorDoSubitem,
  type CelulaDoPrevisto,
  type LinhaDoPrevisto,
  type TipoDeLinha,
} from "./tipos";

/** O passo da `ordem` das linhas criadas: deixa espaço entre elas (a ordem só vale dentro do bloco da grade). */
export const PASSO_DA_ORDEM = 10;

/** Uma linha para a RPC `gravar_previsto_da_turma` — `chave` liga o subitem à mãe dentro do lote. */
export type LinhaNova = {
  readonly chave: string;
  readonly chaveDaMae: string | null;
  readonly tipo: TipoDeLinha;
  readonly disciplinaId: string | null;
  readonly rotulo: string;
  readonly sigla: string | null;
  readonly parte: string | null;
  /** A designação da ficha da turma (subitem por instrutor) — o cronograma não guarda instrutor (D-E11). */
  readonly designacaoId: string | null;
  readonly chPrevista: number | null;
  readonly contaNaNumeracao: boolean;
  readonly ordem: number;
  /** `segunda` → TA. */
  readonly celulas: Readonly<Record<string, number>>;
};

/** Uma disciplina do currículo da turma. */
export type DisciplinaDoCurriculo = {
  readonly id: string;
  readonly codigo: string;
  readonly nome: string;
  readonly chPrevista: number | null;
  /** A mesma disciplina em outro currículo do curso tem a mesma linhagem (RC-1). */
  readonly linhagemId: string | null;
};

const ESPECIAIS_VAZIAS: readonly { tipo: TipoDeLinha; sigla: string; rotulo: string }[] = [
  { tipo: "lp", sigla: SIGLAS.lp, rotulo: ROTULOS.lp },
  { tipo: "feriados", sigla: SIGLAS.feriados, rotulo: ROTULOS.feriados },
  { tipo: "tr", sigla: SIGLAS.tr, rotulo: ROTULOS.tr },
  { tipo: "administracao", sigla: SIGLAS.administracao, rotulo: ROTULOS.administracao },
  { tipo: "extraclasse", sigla: SIGLAS.extraclasse, rotulo: ROTULOS.extraclasse },
];

/** As disciplinas na ordem natural do código («II» antes de «X», «2» antes de «10»). */
export function emOrdemDeCodigo<T extends { readonly codigo: string }>(lista: readonly T[]): T[] {
  return [...lista].sort((a, b) => a.codigo.localeCompare(b.codigo, "pt-BR", { numeric: true }));
}

/**
 * (a) A partir do currículo: uma linha por disciplina, com a CH prevista do currículo, e as cinco linhas não letivas
 * (LP, FE, TR, AD, extraclasse) — todas sem célula.
 */
export function previstoDoCurriculo(disciplinas: readonly DisciplinaDoCurriculo[]): LinhaNova[] {
  const linhas: LinhaNova[] = [];
  let ordem = 0;
  const proxima = () => (ordem += PASSO_DA_ORDEM);
  for (const d of emOrdemDeCodigo(disciplinas)) {
    linhas.push({
      chave: `disc:${d.id}`,
      chaveDaMae: null,
      tipo: "disciplina",
      disciplinaId: d.id,
      rotulo: d.nome.toLocaleUpperCase("pt-BR"), // como o CRONOS escreve
      sigla: d.codigo,
      parte: null,
      designacaoId: null,
      chPrevista: d.chPrevista,
      contaNaNumeracao: true,
      ordem: proxima(),
      celulas: {},
    });
  }
  for (const e of ESPECIAIS_VAZIAS) {
    linhas.push({
      chave: e.tipo,
      chaveDaMae: null,
      tipo: e.tipo,
      disciplinaId: null,
      rotulo: e.rotulo,
      sigla: e.sigla,
      parte: null,
      designacaoId: null,
      chPrevista: null,
      contaNaNumeracao: true,
      ordem: proxima(),
      celulas: {},
    });
  }
  return linhas;
}

/** A disciplina do currículo novo que corresponde à de origem: linhagem → código → nome normalizado. */
export function disciplinaCorrespondente(
  origem: DisciplinaDoCurriculo,
  destino: readonly DisciplinaDoCurriculo[],
): DisciplinaDoCurriculo | null {
  if (origem.linhagemId !== null) {
    const porLinhagem = destino.filter((d) => d.linhagemId === origem.linhagemId);
    if (porLinhagem.length === 1) return porLinhagem[0] as DisciplinaDoCurriculo;
  }
  const porCodigo = destino.filter(
    (d) => normalizarTexto(d.codigo) === normalizarTexto(origem.codigo),
  );
  if (porCodigo.length === 1) return porCodigo[0] as DisciplinaDoCurriculo;
  const porNome = destino.filter((d) => normalizarTexto(d.nome) === normalizarTexto(origem.nome));
  return porNome.length === 1 ? (porNome[0] as DisciplinaDoCurriculo) : null;
}

export type DiaBloqueado = { readonly data: string; readonly descricao: string };

/** O resultado da cópia: o lote para gravar e os avisos para o Admin. */
export type CopiaDoCronograma = {
  readonly linhas: readonly LinhaNova[];
  readonly avisos: readonly string[];
};

const somarDias = (data: string, n: number): string => {
  const [a, m, d] = data.split("-").map(Number);
  return new Date(Date.UTC(a ?? 1970, (m ?? 1) - 1, (d ?? 1) + n)).toISOString().slice(0, 10);
};

/**
 * (b) Copiar o previsto de outra turma do mesmo curso, semana a semana PELA POSIÇÃO: a k-ésima semana da origem vai para a
 * k-ésima semana da turma nova. Avisa: a disciplina que não existe no currículo novo (a linha e os subitens não vêm), a
 * carga que cai fora do período da turma nova (não vem), a carga que cai em semana com feriado ou LP de dia inteiro (vem,
 * e o Admin confere) e a CH do currículo novo diferente da de origem.
 */
export function copiarDeOutraTurma(entrada: {
  readonly origem: {
    readonly codigo: string;
    readonly linhas: readonly LinhaDoPrevisto[];
    readonly celulas: readonly CelulaDoPrevisto[];
    readonly segundas: readonly string[];
    readonly disciplinas: readonly DisciplinaDoCurriculo[];
  };
  readonly destino: {
    readonly segundas: readonly string[];
    readonly disciplinas: readonly DisciplinaDoCurriculo[];
    readonly diasBloqueados: readonly DiaBloqueado[];
    /** As designações ativas da ficha da turma nova. */
    readonly designacoes: readonly {
      readonly id: string;
      readonly disciplinaId: string;
      readonly instrutorId: string;
    }[];
  };
}): CopiaDoCronograma {
  const { origem, destino } = entrada;
  const avisos: string[] = [];
  const posicao = new Map(origem.segundas.map((s, i) => [s, i]));
  const disciplinaDeOrigem = new Map(origem.disciplinas.map((d) => [d.id, d]));
  const bloqueiosDaSemana = (segunda: string): DiaBloqueado[] => {
    const sabado = somarDias(segunda, 5);
    return destino.diasBloqueados.filter((b) => b.data >= segunda && b.data <= sabado);
  };

  // A RPC liga o subitem à mãe pela chave dentro do lote: a mãe vem SEMPRE antes dos subitens dela.
  const porOrdem = [...origem.linhas].sort((a, b) => a.ordem - b.ordem);
  const linhas = porOrdem
    .filter((l) => l.tipo !== "subitem")
    .flatMap((l) => [l, ...porOrdem.filter((s) => s.tipo === "subitem" && s.linhaMaeId === l.id)]);
  const fora = new Map<string, number>();
  const bloqueadas = new Map<string, { descricao: string; ta: number }>();
  const puladas = new Set<string>();
  /** A disciplina da turma nova de cada linha-mãe já copiada (o subitem sem disciplina própria herda a dela). */
  const disciplinaDaMae = new Map<string, string>();
  const saida: LinhaNova[] = [];
  let ordem = 0;

  for (const l of linhas) {
    // O subitem segue a mãe: mãe pulada, subitem pulado.
    if (l.tipo === "subitem" && l.linhaMaeId !== null && puladas.has(l.linhaMaeId)) {
      puladas.add(l.id);
      continue;
    }
    let disciplinaId: string | null = null;
    let chPrevista = l.chPrevista;
    if (l.disciplinaId !== null && (l.tipo === "disciplina" || l.tipo === "subitem")) {
      const de = disciplinaDeOrigem.get(l.disciplinaId);
      const para = de ? disciplinaCorrespondente(de, destino.disciplinas) : null;
      if (para === null) {
        if (l.tipo === "disciplina") {
          puladas.add(l.id);
          avisos.push(
            `«${l.rotulo}» não existe no currículo da turma nova — a linha e os subitens não foram copiados.`,
          );
          continue;
        }
      } else {
        disciplinaId = para.id;
        if (
          l.tipo === "disciplina" &&
          para.chPrevista !== null &&
          para.chPrevista !== l.chPrevista
        ) {
          avisos.push(
            `«${l.rotulo}»: CH do currículo da turma nova ${para.chPrevista} (a de origem era ${l.chPrevista ?? "—"}). A distribuição copiada não muda — confira a SITUAÇÃO.`,
          );
          chPrevista = para.chPrevista;
        }
      }
    }

    const celulas: Record<string, number> = {};
    for (const c of origem.celulas.filter((x) => x.linhaId === l.id)) {
      const i = posicao.get(c.semana);
      const alvo = i === undefined ? undefined : destino.segundas[i];
      if (alvo === undefined) {
        if (c.ta > 0) fora.set(l.rotulo, (fora.get(l.rotulo) ?? 0) + c.ta);
        continue;
      }
      celulas[alvo] = (celulas[alvo] ?? 0) + c.ta;
      if (c.ta > 0 && l.tipo !== "semana_especial") {
        const b = bloqueiosDaSemana(alvo);
        if (b.length > 0) {
          const atual = bloqueadas.get(alvo) ?? {
            descricao: b.map((x) => x.descricao).join("; "),
            ta: 0,
          };
          bloqueadas.set(alvo, { ...atual, ta: atual.ta + c.ta });
        }
      }
    }

    let designacaoId: string | null = null;
    const instrutorDeOrigem = instrutorDoSubitem(l);
    if (instrutorDeOrigem !== null) {
      const disciplinaDoSubitem = disciplinaId ?? disciplinaDaMae.get(l.linhaMaeId ?? "") ?? null;
      const d = destino.designacoes.find(
        (x) => x.disciplinaId === disciplinaDoSubitem && x.instrutorId === instrutorDeOrigem,
      );
      if (d) designacaoId = d.id;
      else
        avisos.push(
          `«${l.rotulo}»: o instrutor do subitem não está designado para a disciplina na ficha da turma nova — o subitem fica «a definir».`,
        );
    }

    ordem += PASSO_DA_ORDEM;
    if (l.tipo === "disciplina" && disciplinaId !== null) disciplinaDaMae.set(l.id, disciplinaId);
    saida.push({
      chave: l.id,
      chaveDaMae: l.tipo === "subitem" ? l.linhaMaeId : null,
      tipo: l.tipo,
      disciplinaId,
      rotulo: l.rotulo,
      sigla: l.sigla,
      parte: l.parte,
      designacaoId,
      chPrevista,
      contaNaNumeracao: l.contaNaNumeracao,
      ordem,
      celulas,
    });
  }

  for (const [rotulo, ta] of fora)
    avisos.push(
      `«${rotulo}»: ${ta} TA caíam depois da última semana da turma nova e não foram copiados.`,
    );
  for (const [segunda, b] of [...bloqueadas].sort(([a], [c]) => a.localeCompare(c)))
    avisos.push(
      `Semana de ${diaMes(segunda)}: ${b.ta} TA copiados para semana com ${b.descricao} — confira.`,
    );
  if (origem.segundas.length !== destino.segundas.length)
    avisos.push(
      `A ${origem.codigo} tem ${origem.segundas.length} semanas e a turma nova ${destino.segundas.length}: a cópia vai pela posição (semana 1 → semana 1).`,
    );
  return { linhas: saida, avisos };
}

/** O lote no formato da RPC `gravar_previsto_da_turma`. */
export function loteDaRpc(linhas: readonly LinhaNova[]): unknown[] {
  return linhas.map((l) => ({
    chave: l.chave,
    chave_da_mae: l.chaveDaMae,
    id_existente: null,
    tipo: l.tipo,
    disciplina_id: l.disciplinaId,
    rotulo: l.rotulo,
    sigla: l.sigla,
    parte: l.parte,
    turma_disciplina_instrutor_id: l.designacaoId,
    ch_prevista: l.chPrevista,
    conta_na_numeracao: l.contaNaNumeracao,
    ordem: l.ordem,
    celulas: l.celulas,
  }));
}

/** Juntar os subitens de volta na mãe: a soma por semana (a mãe fica com a carga; os subitens saem). */
export function somaDosSubitens(celulas: readonly CelulaDoPrevisto[]): Record<string, number> {
  const soma: Record<string, number> = {};
  for (const c of celulas) soma[c.semana] = (soma[c.semana] ?? 0) + c.ta;
  return soma;
}
