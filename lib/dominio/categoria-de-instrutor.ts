/**
 * A categoria do instrutor: as quatro opções, e as grafias antigas que valem o mesmo (spec 044, item 12).
 *
 * ⚠️ **O BANCO PODE AINDA TER A GRAFIA ANTIGA.** A migration que a unifica entra depois do código; até lá, `Militar da Ativa` e
 *    `SCNS` são lidos, filtrados e contados como a opção de hoje. Toda comparação de categoria passa por aqui.
 */
import { postoPorExtenso } from "./posto-por-extenso";

const SERVIDOR_CIVIL = postoPorExtenso("SC");

export const CATEGORIAS_DE_INSTRUTOR = [
  { valor: "Militar da ativa", rotulo: "Militar da ativa" },
  { valor: SERVIDOR_CIVIL, rotulo: SERVIDOR_CIVIL },
  { valor: "TTC", rotulo: "Tarefa por Tempo Certo (TTC)" },
  { valor: "MMN", rotulo: "Magistério Militar Naval (MMN)" },
] as const;

const GRAFIAS_ANTIGAS: ReadonlyMap<string, string> = new Map([
  ["Militar da Ativa", "Militar da ativa"],
  ["SCNS", SERVIDOR_CIVIL],
]);

/** A categoria na grafia de hoje. Texto que não é de nenhuma das quatro fica como veio. */
export function categoriaDeHoje(categoria: string): string {
  const texto = categoria.trim();
  return GRAFIAS_ANTIGAS.get(texto) ?? texto;
}

/** Todas as grafias de uma categoria, para o filtro achar as linhas antigas e as novas. */
export function grafiasDaCategoria(categoria: string): readonly string[] {
  const hoje = categoriaDeHoje(categoria);
  return [hoje, ...[...GRAFIAS_ANTIGAS.keys()].filter((g) => GRAFIAS_ANTIGAS.get(g) === hoje)];
}

export function rotuloDaCategoria(categoria: string): string {
  const hoje = categoriaDeHoje(categoria);
  return CATEGORIAS_DE_INSTRUTOR.find((c) => c.valor === hoje)?.rotulo ?? hoje;
}
