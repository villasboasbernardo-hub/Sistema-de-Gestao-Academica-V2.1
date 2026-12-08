/**
 * Os tipos do cronograma (spec 035, Épico 7) — o previsto gravado e o que a grade recebe.
 *
 * ⚠️ **NADA AQUI DISTRIBUI CARGA HORÁRIA** (`RN-DIST-01`): o previsto é o que foi IMPORTADO ou DIGITADO, célula a célula; o
 * executado é o que foi LANÇADO nos DSA. A distribuição automática de uma CH pelas semanas continua sendo a função única de
 * `lib/dominio/distribuicao-semanal.ts`, que este módulo não chama e não reescreve.
 *
 * Datas de calendário são `string` `aaaa-mm-dd` (a convenção da pasta) — nunca `Date`.
 */

/** As linhas da planilha CRONOS, como o banco as guarda (`tipo_linha_cronograma`). */
export type TipoDeLinha =
  | "disciplina"
  | "subitem"
  | "lp"
  | "feriados"
  | "tr"
  | "administracao"
  | "extraclasse"
  | "semana_especial";

/** Uma linha do previsto de uma turma (`cronograma_linhas`). */
export type LinhaDoPrevisto = {
  readonly id: string;
  readonly tipo: TipoDeLinha;
  /** O `id` da linha de disciplina quando `tipo = 'subitem'`. */
  readonly linhaMaeId: string | null;
  readonly disciplinaId: string | null;
  /** Como na planilha: «MAT E FÍSICA APLICADAS À HIDROGRAFIA», «↳ Matemática», «SEGORG», «LHFC». */
  readonly rotulo: string;
  /** A coluna CÓD.: «I», «LP», «SO»… */
  readonly sigla: string | null;
  /** «em sala», «Prática», «RECON» — o subitem por parte. */
  readonly parte: string | null;
  /**
   * O subitem POR INSTRUTOR aponta uma designação da ficha da turma (`turma_disciplina_instrutor`) — emenda de 08/12/2026,
   * D-E11: o cronograma NÃO guarda instrutor. `null` em toda outra linha (e no subitem «a definir»).
   */
  readonly designacaoId: string | null;
  /**
   * Quem ministra, LIDO da ficha (nunca gravado no cronograma): no subitem por instrutor, a designação dele (vazio se ela
   * foi desativada); na linha de disciplina e no subitem por parte, todas as designações ativas da disciplina na turma,
   * com a CH que a ficha calcula (`vw_instrutor_carga_prevista`). Vazio = «a definir».
   */
  readonly instrutores: readonly InstrutorDaLinha[];
  /** A disciplina é de modo simultâneo (`RN-MAT-05`): cada designado recebe a carga inteira. */
  readonly simultaneo: boolean;
  readonly chPrevista: number | null;
  /** `false` na semana especial cuja coluna é «---» na planilha (Treinamento CIAA, Encerramento). */
  readonly contaNaNumeracao: boolean;
  readonly ordem: number;
};

/** O TA de uma linha numa semana (`cronograma_celulas`). `semana` é a segunda-feira. */
export type CelulaDoPrevisto = {
  readonly linhaId: string;
  readonly semana: string;
  readonly ta: number;
};

/** Um instrutor designado na ficha, como a linha o mostra. */
export type InstrutorDaLinha = {
  readonly designacaoId: string;
  readonly instrutorId: string;
  /** A CH dele: a do subitem, no subitem por instrutor; a da ficha (rateio), na linha de disciplina. */
  readonly tempos: number;
};

/** «A definir» é derivado — nunca coluna: disciplina ou subitem sem ninguém designado na ficha. */
export function linhaADefinir(l: Pick<LinhaDoPrevisto, "tipo" | "instrutores">): boolean {
  return (l.tipo === "disciplina" || l.tipo === "subitem") && l.instrutores.length === 0;
}

/** O subitem por instrutor é o subitem SEM parte (a parte — «em sala», «Prática», «RECON» — fica só no cronograma). */
export function ehSubitemPorInstrutor(l: Pick<LinhaDoPrevisto, "tipo" | "parte">): boolean {
  return l.tipo === "subitem" && (l.parte === null || l.parte.trim() === "");
}

/** O instrutor do subitem por instrutor, quando a designação está ativa. */
export function instrutorDoSubitem(l: LinhaDoPrevisto): string | null {
  return l.designacaoId !== null && l.instrutores.length === 1
    ? (l.instrutores[0] as InstrutorDaLinha).instrutorId
    : null;
}

/** Os papéis de cor da legenda da planilha — nomes do TEMA (`--color-cronos-<papel>-*`), nunca a cor. */
export type PapelDaCelula =
  | "disciplina"
  | "linha_mae"
  | "semana_especial"
  | "reserva"
  | "administracao"
  | "extraclasse"
  | "sem_aula"
  | "encerramento"
  | "texto_a_verificar"
  | "fora_do_periodo"
  | "total_fecha"
  | "total_nao_fecha"
  | "vazia";

export const LEGENDA_DA_GRADE: readonly {
  readonly papel: PapelDaCelula;
  readonly texto: string;
}[] = [
  { papel: "disciplina", texto: "Disciplina — carga na semana" },
  { papel: "linha_mae", texto: "Disciplina com subitens — soma automática" },
  { papel: "semana_especial", texto: "Semana especial / LHFC" },
  { papel: "reserva", texto: "Reserva (LP, feriados, TR)" },
  { papel: "administracao", texto: "Administração" },
  { papel: "extraclasse", texto: "Extraclasse" },
  { papel: "sem_aula", texto: "Semana sem aula" },
  { papel: "encerramento", texto: "Encerramento e formatura" },
  { papel: "texto_a_verificar", texto: "Texto na célula de carga — verificar" },
  {
    papel: "fora_do_periodo",
    texto: "Carga fora do período da turma — o período mudou no cadastro",
  },
  { papel: "total_fecha", texto: "TOTAL GERAL da semana = META · carga distribuída = prevista" },
  {
    papel: "total_nao_fecha",
    texto: "TOTAL GERAL ≠ META · carga distribuída ≠ prevista (diferença em RESTANTE)",
  },
];

/** Os rótulos fixos das linhas de total e da META, como na planilha. */
export const ROTULOS = {
  totalDisciplinas: "TOTAL DAS DISCIPLINAS",
  totalReserva: "TOTAL RESERVA (LP + FE + TR)",
  totalAdministracao: "TOTAL ADMINISTRAÇÃO",
  totalExtraclasse: "TOTAL EXTRA-CLASSE",
  totalGeral: "TOTAL GERAL",
  meta: "TA DISPONÍVEIS NA SEMANA (dias do período × TA/dia)",
  lp: "LICENÇA DE PAGAMENTO",
  feriados: "FERIADOS",
  tr: "TEMPO RESERVA",
  administracao: "TEMPO PARA ADMINISTRAÇÃO",
  extraclasse: "EXTRA-CLASSE",
  correto: "CORRETO",
  atencao: "ATENÇÃO",
} as const;

export const SIGLAS = {
  lp: "LP",
  feriados: "FE",
  tr: "TR",
  administracao: "AD",
  extraclasse: "EX",
  totalDisciplinas: "RE",
  totalExtraclasse: "TEC",
  totalGeral: "GE",
  meta: "META",
} as const;
