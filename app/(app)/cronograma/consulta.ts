/**
 * Os tipos e as constantes da tela `/cronograma` (spec 035, Épico 7) — compartilhados pela página, pelas visões e pela
 * impressão. Sem `supabase`: o que lê o banco é `leitura.ts`.
 */
import type { PapelDaCelula } from "@/lib/dominio/cronograma/tipos";

/* Emenda de 08/12/2026 (spec 035, D-E1): a aba Importar saiu — o previsto de 2027 foi lançado uma vez por script, e as
   turmas novas nascem pelo «Criar cronograma» da aba Por turma. */
export const VISOES = [
  "turma",
  "instrutor",
  "disciplina",
  "calendario",
  "salas",
  "apoinst",
] as const;
export type Visao = (typeof VISOES)[number];

export const MODOS = ["previsto", "executado", "comparacao"] as const;
export type Modo = (typeof MODOS)[number];

export const ROTULO_DA_VISAO: Readonly<Record<Visao, string>> = {
  turma: "Por turma",
  instrutor: "Por instrutor",
  disciplina: "Por disciplina",
  calendario: "Calendário PROENS",
  salas: "Salas",
  apoinst: "APOINST",
};

export const ROTULO_DO_MODO: Readonly<Record<Modo, string>> = {
  previsto: "Previsto",
  executado: "Executado",
  comparacao: "Comparação",
};

/** Uma turma do ano como as visões a recebem. */
export type TurmaDoCronograma = {
  readonly id: string;
  readonly codigo: string;
  readonly turma: string | null;
  readonly ano: number;
  readonly cursoId: string;
  readonly cursoCodigo: string;
  readonly nomeCurso: string;
  readonly classificacao: string | null;
  readonly modalidade: string | null;
  readonly status: string;
  readonly dataInicio: string | null;
  readonly dataTermino: string | null;
  readonly inicioEtapaPresencial: string | null;
  readonly terminoEtapaPresencial: string | null;
  readonly salaAlocada: string | null;
  readonly regimeDeHorarioId: string | null;
  readonly arquivada: boolean;
};

/** O código da turma como as visões o escrevem: a arquivada vem marcada (D-E18). */
export function rotuloDaTurma(t: Pick<TurmaDoCronograma, "codigo" | "arquivada">): string {
  return t.arquivada ? `${t.codigo} (arquivada)` : t.codigo;
}

export const AVISO_SEM_PREVISTO =
  "Esta turma não tem cronograma previsto. O que aparece é só o executado.";
/** A nota do modo Previsto (spec 039, TC-005), na tela e na impressão: quem lê só a tabela não confunde plano com aula dada. */
export const NOTA_DO_PREVISTO =
  "Previsto é o planejado, não o que foi dado. O que foi dado, lançado no DSA, está em Executado e em Comparação.";
export const AVISO_SEM_PERIODO =
  "A turma não tem data de início ou de término: não há semanas para a grade.";

export function visaoValida(v: string | number | readonly string[]): Visao {
  return (VISOES as readonly string[]).includes(String(v)) ? (String(v) as Visao) : "turma";
}

export function modoValido(v: string | number | readonly string[]): Modo {
  return (MODOS as readonly string[]).includes(String(v)) ? (String(v) as Modo) : "previsto";
}

/** O nome do papel para quem não vê a cor (`data-tom` e o rótulo acessível). */
export const NOME_DO_PAPEL: Readonly<Record<PapelDaCelula, string>> = {
  disciplina: "disciplina",
  linha_mae: "disciplina com subitens",
  semana_especial: "semana especial",
  reserva: "reserva",
  administracao: "administração",
  extraclasse: "extraclasse",
  sem_aula: "semana sem aula",
  encerramento: "encerramento e formatura",
  texto_a_verificar: "texto a verificar",
  fora_do_periodo: "fora do período da turma",
  total_fecha: "fecha com a meta",
  total_nao_fecha: "não fecha com a meta",
  vazia: "vazia",
};
