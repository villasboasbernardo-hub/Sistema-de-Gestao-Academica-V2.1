/**
 * A leitura de UMA aba CRONOS do arquivo de cronogramas da Divisão (spec 035, US7, FR-016; `contracts/importacao.md`).
 *
 * Geometria medida no `CRONOS_2027_v13` em 08/12/2026 (research R-1): L1 título «<turma> — CRONOS (<de> a <até>) — <N> TA por
 * semana»; L4 títulos (A `CÓD.`, B `DISCIPLINAS`, C… «dd–dd», depois CARGA HORÁRIA PREVISTA · DISTRIBUÍDA · SITUAÇÃO · RESTANTE ·
 * INSTRUTOR); L5 a segunda-feira (data) de cada semana; L6 o número ou «---»; L7+ as linhas até LEGENDA.
 *
 * ⚠️ **AS LINHAS DE TOTAL NÃO SÃO IMPORTADAS** (C-14): são recalculadas pela grade; o valor lido fica para CONFERIR (pendência
 * informativa quando diverge). A META idem.
 *
 * ⚠️ **TEXTO NUMA CÉLULA DE CARGA** é semana especial quando está em maiúsculas (≥ 4 letras) numa linha de disciplina ou de
 * subitem — a planilha escreve «TREINAMENTO CIAA», «LHFC», «ENCERRAMENTO E FORMATURA» mesclados sobre a primeira linha, e o
 * CAHO escreve «RECON» e «LHFC» numa célula só, dentro do subitem da disciplina (medido no v13, 08/12/2026: linha 18 da aba
 * CAHO). Qualquer outro texto («q») é pendência `celula_com_texto` e a célula fica vazia.
 *
 * Função pura: recebe a aba já lida (`lib/planilha/leitura.ts`) e devolve linhas, células, semanas especiais e pendências.
 */
import { dataDaSerie, mesclaDe, valorEm, type AbaLida, type ValorLido } from "./planilha";

import { normalizarTexto } from "@/lib/dominio/cronograma/texto";
import type { TipoDeLinha } from "@/lib/dominio/cronograma/tipos";

export type PendenciaLida = {
  readonly tipo:
    | "celula_com_texto"
    | "celula_nao_inteira"
    | "total_diverge"
    | "meta_diverge"
    | "sem_semanas"
    | "sem_titulo";
  readonly descricao: string;
  readonly dados: Readonly<Record<string, unknown>>;
};

export type LinhaLida = {
  readonly tipo: Exclude<TipoDeLinha, "semana_especial">;
  readonly sigla: string | null;
  readonly rotulo: string;
  readonly parte: string | null;
  /** O texto da coluna INSTRUTOR (ou o do subitem depois de «–»); `null` em branco = «a definir». */
  readonly instrutorTexto: string | null;
  readonly chPrevista: number | null;
  /** `segunda` → TA, só as preenchidas. */
  readonly celulas: ReadonlyMap<string, number>;
  readonly subitens: readonly LinhaLida[];
  /** A linha da planilha — para a pendência apontar. */
  readonly linhaDaPlanilha: number;
};

export type SemanaEspecialLida = {
  readonly segunda: string;
  readonly rotulo: string;
  readonly contaNaNumeracao: boolean;
};

export type SemanaLida = {
  readonly coluna: number;
  readonly segunda: string;
  /** O número da planilha, ou `null` para «---». */
  readonly numero: number | null;
};

export type AbaCronosLida = {
  readonly nomeDaAba: string;
  readonly titulo: string;
  /** «C-Ap-HN 2027», «C-Exp-OBS-ME 01/2027» — o que vem antes de « — CRONOS». */
  readonly nomeDaTurma: string;
  readonly taPorSemanaDeclarado: number | null;
  readonly taPorDiaDeclarado: number | null;
  readonly semanas: readonly SemanaLida[];
  readonly linhas: readonly LinhaLida[];
  readonly especiais: readonly SemanaEspecialLida[];
  /** A linha META lida, `segunda` → TA (vazia quando a aba não tem META). */
  readonly metaLida: ReadonlyMap<string, number>;
  /** Os totais lidos, por rótulo, para conferir com a grade. */
  readonly totaisLidos: readonly {
    readonly rotulo: string;
    readonly porSemana: ReadonlyMap<string, number>;
    readonly prevista: number | null;
  }[];
  readonly pendencias: readonly PendenciaLida[];
};

const texto = (v: ValorLido | undefined): string | null =>
  typeof v === "string" && v.trim() !== "" ? v.trim() : null;
const numero = (v: ValorLido | undefined): number | null =>
  typeof v === "number" && Number.isFinite(v) ? v : null;

/** As abas do arquivo que são cronogramas de turma: tudo menos PREMISSAS e CARGA POR INSTRUTOR. */
export function ehAbaDeTurma(nome: string): boolean {
  const n = normalizarTexto(nome);
  return n !== "premissas" && n !== "carga por instrutor";
}

const SIGLAS_FIXAS: Readonly<
  Record<string, Exclude<TipoDeLinha, "semana_especial" | "disciplina" | "subitem">>
> = {
  lp: "lp",
  fe: "feriados",
  tr: "tr",
  ta: "administracao",
  ad: "administracao",
};

const EH_TOTAL = (sigla: string | null, rotulo: string | null) =>
  ["re", "tec", "ge"].includes(normalizarTexto(sigla ?? "")) ||
  normalizarTexto(rotulo ?? "").startsWith("total");

/** «↳ Matemática – 2ºTen (RM2-T) Fulana» → rótulo, instrutor e parte. */
export function separarSubitem(textoDoSubitem: string): {
  readonly rotulo: string;
  readonly instrutorTexto: string | null;
  readonly parte: string | null;
} {
  const semSeta = textoDoSubitem.replace(/^↳\s*/, "").trim();
  const i = Math.max(
    semSeta.lastIndexOf(" – "),
    semSeta.lastIndexOf(" - "),
    semSeta.lastIndexOf(" — "),
  );
  const rotulo = (i >= 0 ? semSeta.slice(0, i) : semSeta).trim();
  const instrutorTexto = i >= 0 ? semSeta.slice(i + 3).trim() || null : null;
  const parte = /\b(em sala|pr[aá]tica\b[^,]*|recon)\b/i.exec(rotulo)?.[0]?.trim() ?? null;
  return { rotulo, instrutorTexto, parte };
}

export function lerTitulo(
  titulo: string | null,
): Pick<AbaCronosLida, "nomeDaTurma" | "taPorSemanaDeclarado" | "taPorDiaDeclarado"> {
  if (titulo === null)
    return { nomeDaTurma: "", taPorSemanaDeclarado: null, taPorDiaDeclarado: null };
  const nome = titulo.split(/\s[—–-]\sCRONOS/i)[0]?.trim() ?? titulo.trim();
  const semana = /(\d+)\s*TA por semana/i.exec(titulo);
  const dia = /(\d+)\s*TA\s*\/\s*dia/i.exec(titulo);
  return {
    nomeDaTurma: nome,
    taPorSemanaDeclarado: semana ? Number(semana[1]) : null,
    taPorDiaDeclarado: dia ? Number(dia[1]) : null,
  };
}

export function lerAbaCronos(aba: AbaLida): AbaCronosLida {
  const pendencias: PendenciaLida[] = [];
  const titulo = texto(valorEm(aba, 1, 1));
  if (titulo === null)
    pendencias.push({
      tipo: "sem_titulo",
      descricao: `A aba «${aba.nome}» não tem o título na célula A1.`,
      dados: {},
    });
  const cabecalho = lerTitulo(titulo);

  // As colunas: da C até a coluna cujo título tem «PREVISTA»; a de INSTRUTOR pelo título.
  let colunaPrevista: number | null = null;
  let colunaInstrutor: number | null = null;
  const semanas: SemanaLida[] = [];
  for (let c = 3; c <= 80; c++) {
    const t = texto(valorEm(aba, 4, c));
    if (t !== null && /prevista/i.test(t)) {
      colunaPrevista = c;
    }
    if (t !== null && /instrutor/i.test(t)) colunaInstrutor = c;
    if (colunaPrevista !== null) {
      if (colunaInstrutor !== null) break;
      continue;
    }
    const serie = numero(valorEm(aba, 5, c));
    if (serie === null) continue;
    const n = valorEm(aba, 6, c);
    semanas.push({
      coluna: c,
      segunda: dataDaSerie(serie),
      numero: typeof n === "number" ? n : null,
    });
  }
  if (semanas.length === 0)
    pendencias.push({
      tipo: "sem_semanas",
      descricao: `A aba «${aba.nome}» não tem colunas de semana (linha 5 sem datas).`,
      dados: {},
    });

  const especiais = new Map<string, SemanaEspecialLida>();
  const linhas: LinhaLida[] = [];
  const totaisLidos: AbaCronosLida["totaisLidos"][number][] = [];
  const metaLida = new Map<string, number>();
  let ultimaDisciplina: { readonly linha: LinhaLida; readonly subitens: LinhaLida[] } | null = null;
  let bloco: "disciplinas" | "reserva" | "administracao" | "extraclasse" | "fim" = "disciplinas";
  let vazias = 0;

  /** `aceitaEspecial`: a linha de disciplina ou de subitem pode trazer o rótulo de uma semana especial; as de reserva, não. */
  const lerCelulas = (r: number, aceitaEspecial: boolean): Map<string, number> => {
    const celulas = new Map<string, number>();
    for (const s of semanas) {
      const v = valorEm(aba, r, s.coluna);
      if (v === undefined) continue;
      if (typeof v === "number") {
        if (Number.isInteger(v) && v >= 0) {
          if (v > 0) celulas.set(s.segunda, v);
        } else {
          pendencias.push({
            tipo: "celula_nao_inteira",
            descricao: `Valor não inteiro (${v}) na linha ${r}, semana de ${s.segunda}.`,
            dados: { linha: r, semana: s.segunda, valor: v },
          });
        }
        continue;
      }
      if (typeof v === "boolean") continue;
      const t = v.trim();
      if (t === "") continue;
      const maiusculo = t === t.toUpperCase() && t.replace(/[^A-ZÀ-Ü]/g, "").length >= 4;
      if (aceitaEspecial && maiusculo) {
        const mescla = mesclaDe(aba, r, s.coluna);
        const colunas = mescla
          ? semanas.filter((x) => x.coluna >= mescla.de && x.coluna <= mescla.ate)
          : [s];
        for (const col of colunas) {
          if (!especiais.has(col.segunda))
            especiais.set(col.segunda, {
              segunda: col.segunda,
              rotulo: t,
              contaNaNumeracao: col.numero !== null,
            });
        }
        continue;
      }
      pendencias.push({
        tipo: "celula_com_texto",
        descricao: `Texto «${t}» na célula de carga da linha ${r}, semana de ${s.segunda} — a célula ficou vazia.`,
        dados: { linha: r, semana: s.segunda, texto: t },
      });
    }
    return celulas;
  };

  for (let r = 7; r <= 400 && bloco !== "fim"; r++) {
    const a = texto(valorEm(aba, r, 1));
    const b = texto(valorEm(aba, r, 2));
    if (a === null && b === null) {
      vazias += 1;
      if (vazias >= 3) break;
      continue;
    }
    vazias = 0;
    const nb = normalizarTexto(b ?? "");
    const na = normalizarTexto(a ?? "");
    if (nb.startsWith("legenda") || nb.startsWith("como usar")) break;
    if (na === "meta" || nb.startsWith("ta disponiveis")) {
      for (const s of semanas) {
        const v = numero(valorEm(aba, r, s.coluna));
        if (v !== null) metaLida.set(s.segunda, v);
      }
      bloco = "fim";
      continue;
    }
    if (EH_TOTAL(a, b)) {
      const porSemana = new Map<string, number>();
      for (const s of semanas) {
        const v = numero(valorEm(aba, r, s.coluna));
        if (v !== null) porSemana.set(s.segunda, v);
      }
      totaisLidos.push({
        rotulo: b ?? a ?? "",
        porSemana,
        prevista: colunaPrevista === null ? null : numero(valorEm(aba, r, colunaPrevista)),
      });
      if (na === "re") bloco = "reserva";
      else if (nb.startsWith("total reserva")) bloco = "administracao";
      else if (nb.startsWith("total administracao")) bloco = "extraclasse";
      else if (na === "tec" || nb.startsWith("total extra")) bloco = "extraclasse";
      continue;
    }
    const chPrevista = colunaPrevista === null ? null : numero(valorEm(aba, r, colunaPrevista));
    const instrutorTexto =
      colunaInstrutor === null ? null : texto(valorEm(aba, r, colunaInstrutor));

    if (b !== null && b.startsWith("↳")) {
      const partes = separarSubitem(b);
      const sub: LinhaLida = {
        tipo: "subitem",
        sigla: null,
        rotulo: `↳ ${partes.rotulo}`,
        parte: partes.parte,
        instrutorTexto: partes.instrutorTexto ?? instrutorTexto,
        chPrevista,
        celulas: lerCelulas(r, true),
        subitens: [],
        linhaDaPlanilha: r,
      };
      if (ultimaDisciplina) ultimaDisciplina.subitens.push(sub);
      else linhas.push({ ...sub, tipo: "disciplina" });
      continue;
    }

    const fixa = SIGLAS_FIXAS[na];
    let tipo: LinhaLida["tipo"];
    if (fixa !== undefined && bloco !== "disciplinas") tipo = fixa;
    else if (bloco === "reserva") tipo = "tr";
    else if (bloco === "administracao") tipo = "administracao";
    else if (bloco === "extraclasse") tipo = "extraclasse";
    else tipo = "disciplina";

    const linha: LinhaLida = {
      tipo,
      sigla: a,
      rotulo: b ?? a ?? "",
      parte: null,
      instrutorTexto,
      chPrevista,
      celulas: lerCelulas(r, tipo === "disciplina"),
      subitens: [],
      linhaDaPlanilha: r,
    };
    if (tipo === "disciplina") {
      const subitens: LinhaLida[] = [];
      const comSubitens = { ...linha, subitens };
      linhas.push(comSubitens);
      ultimaDisciplina = { linha: comSubitens, subitens };
    } else {
      linhas.push(linha);
      ultimaDisciplina = null;
    }
  }

  // A mãe com subitens traz as fórmulas de soma com o valor em cache: as células dela são a soma dos subitens, e a grade
  // recalcula — ficar com as duas contaria a disciplina duas vezes (medido no v13: 1.259 em vez de 1.145).
  const semSomaNaMae = linhas.map((l) =>
    l.subitens.length > 0 ? { ...l, celulas: new Map<string, number>() } : l,
  );

  return {
    nomeDaAba: aba.nome,
    titulo: titulo ?? "",
    ...cabecalho,
    semanas,
    linhas: semSomaNaMae,
    especiais: [...especiais.values()],
    metaLida,
    totaisLidos,
    pendencias,
  };
}

/** A soma das células de uma linha (com os subitens quando há). */
export function distribuidaDaLinha(l: LinhaLida): number {
  const propria = [...l.celulas.values()].reduce((a, b) => a + b, 0);
  return propria + l.subitens.reduce((a, s) => a + distribuidaDaLinha(s), 0);
}
