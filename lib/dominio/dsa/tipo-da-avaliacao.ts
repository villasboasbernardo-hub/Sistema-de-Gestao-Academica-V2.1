/**
 * Bloco 22 (spec 038, achado TC-029) — **o tipo da avaliação** no formulário do DSA: o sugerido pelo instrumento do
 * item do currículo, e a lista oferecida sem a marcação da carga.
 *
 * > TC-029: *"Tipo da avaliação exigido mesmo com o item do currículo; opção «Nao informado (execucao orfa)»"* —
 * > critério: *"sem recusa de tipo quando o item tem tipo"*.
 *
 * ⚠️ **SUGERIR, NUNCA IMPOR**: o tipo continua obrigatório e editável; o item só pré-preenche quando o nome do
 *    instrumento dele é o nome de um tipo da lista (Prova Escrita, Prova Prática, Prova Oral) ou é um trabalho
 *    (→ «Trabalho»). Prova Mista e os demais não têm tipo correspondente: a pessoa escolhe (D-7 da spec 038).
 * ⚠️ **A MARCAÇÃO DA CARGA NÃO É OFERECIDA**: «Nao informado (execucao orfa)» nasceu do ETL para avaliações da v2.0 sem
 *    tipo (`Avaliacoes.tipo_avaliacao:usado_sem_cadastro`); as linhas que a usam continuam como estão (nada muda no
 *    dado), mas ninguém a escolhe para uma avaliação nova.
 *
 * Função pura: nada de `supabase`, `next` nem `react`.
 */

const normalizar = (texto: string): string =>
  texto.normalize("NFD").replace(/[̀-ͯ]/g, "").trim().toLowerCase();

/** O valor que marca a carga de avaliação sem tipo — reconhecido pelo começo, sem acento. */
const MARCACAO_DA_CARGA = /^nao informado/;

export function tiposParaEscolher(tipos: readonly string[]): readonly string[] {
  return tipos.filter((t) => !MARCACAO_DA_CARGA.test(normalizar(t)));
}

/**
 * O tipo sugerido pelo item (`PM 2 (UE 3)` → a sigla `PM`), pelo nome do instrumento da lista (`PM — Prova Mista`).
 * Nulo quando não há correspondência.
 */
export function tipoPeloItem(
  rotuloDoItem: string,
  instrumentos: readonly { readonly valor: string; readonly rotulo: string }[],
  tipos: readonly string[],
): string | null {
  const sigla = rotuloDoItem.trim().split(/\s+/)[0]?.toUpperCase() ?? "";
  const instrumento = instrumentos.find((i) => i.valor.trim().toUpperCase() === sigla);
  if (instrumento === undefined) return null;
  const nome = normalizar(instrumento.rotulo.split("—").slice(1).join("—") || instrumento.rotulo);
  const oferecidos = tiposParaEscolher(tipos);
  const igual = oferecidos.find((t) => normalizar(t) === nome);
  if (igual !== undefined) return igual;
  if (nome.startsWith("trabalho")) {
    return oferecidos.find((t) => normalizar(t) === "trabalho") ?? null;
  }
  return null;
}
