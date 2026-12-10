/**
 * Os papéis da legenda do cronograma → o nome do TOKEN do tema (spec 035, C-18). Nenhuma cor literal aqui: só nomes de
 * trios `--color-<papel>-fundo/tinta/borda` declarados em `app/globals.css`, e a invariante `I-4c` reprova nome inventado.
 *
 * Dois trios são próprios do cronograma (`cronos-disciplina`, `cronos-especial`); os demais reaproveitam os status do
 * domínio, que já existem nos dois temas e já são auditados em contraste. A planilha pintava por hex; o sistema pinta
 * pelo papel — e o número vai no texto de toda célula, nunca só na cor (`RNF-USA-05`).
 */
import type { PapelDaCelula } from "./tipos";

/** O trio de token de cada papel da grade por turma. `null` = sem fundo (a célula vazia). */
export const TOKEN_DO_PAPEL: Readonly<Record<PapelDaCelula, string | null>> = {
  disciplina: "cronos-disciplina",
  linha_mae: "executado",
  semana_especial: "cronos-especial",
  reserva: "reserva",
  administracao: "planejado",
  extraclasse: "conformidade",
  sem_aula: "nao-letivo",
  encerramento: "inativo",
  texto_a_verificar: "atrasado",
  fora_do_periodo: "conflito",
  total_fecha: "executado",
  total_nao_fecha: "conflito",
  vazia: null,
};

/** As cinco faixas do total semanal do instrutor (1–4, 5–9, 10–limite, até limite+5, acima). */
export const TOKEN_DA_FAIXA: Readonly<Record<1 | 2 | 3 | 4 | 5, string>> = {
  1: "planejado",
  2: "executado",
  3: "adiantado",
  4: "atrasado",
  5: "conflito",
};

/** As categorias de curso do Calendário PROENS e da Alocação por sala. */
export const TOKEN_DA_CATEGORIA: Readonly<Record<string, string>> = {
  regular: "planejado",
  expedito: "atrasado",
  especial: "conflito",
  aperfeicoamento_avancado: "adiantado",
  estagio_qualificacao: "conformidade",
  ead_semipresencial: "nao-letivo",
  geral: "inativo",
};

export const TOKEN_DA_SOBREPOSICAO = "conflito";

export function tokenDaCategoria(classificacao: string | null): string {
  return TOKEN_DA_CATEGORIA[classificacao ?? "geral"] ?? "inativo";
}
