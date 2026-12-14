/**
 * Bloco 22 (spec 038, achado TC-033 do teste crítico de 10/12/2026) — **quem lançou e quem alterou** um lançamento do
 * DSA, para o cartão.
 *
 * > *"Nenhuma tela diz quem lançou ou alterou um lançamento"* — critério de aceite: *"D3 em ≤ 2 cliques"* (abrir a semana
 * > e clicar no cartão). Prioridade dada por Bernardo Villas Boas na ordem de 13/12/2026.
 *
 * ⚠️ **O AUTOR É O CARIMBO DO BANCO** (`criado_por`/`editado_por`, que só `app.set_auditoria()` põe, a partir de
 *    `auth.uid()`): este módulo não inventa autor. O rascunho de alteração (RP-0) é uma linha própria, com
 *    `rascunho_de` apontando o salvo — quem a criou é quem pediu a alteração que ainda não foi salva.
 * ⚠️ **«ÚLTIMA GRAVAÇÃO», NÃO «ALTERADO»** (reteste N2 de 13/12/2026): `editado_por`/`editado_em` são carimbados a cada
 *    `UPDATE`, e salvar a minuta ou a alteração também faz `UPDATE` — então o carimbo diz quem gravou por último, não quem
 *    mudou o conteúdo. Guardar «quem mudou» à parte seria coluna nova (migration); a frase passa a dizer o que mede.
 * ⚠️ **O NOME SEGUE O PADRÃO DA FICHA** (C-22): sai de `usuarios`, que só quem tem `usuarios.ler` lê; para os demais o
 *    autor é *«outra conta»* — nunca o id cru. Sem carimbo (a carga da v2.0, ou gravação sem sessão), a frase própria.
 *
 * Função pura: nada de `supabase`, `next` nem `react`.
 */
import { instanteComHoraParaLeitura } from "@/lib/formato/data";

export const AUTOR_DESCONHECIDO = "outra conta";
export const SEM_AUTOR = "sem autor registrado (carga ou sistema)";

/** Uma linha de lançamento como o banco a guarda (aula, avaliação, atividade, sessão ou vista). */
export type LinhaDeAutoria = {
  readonly id: string;
  /** O salvo de que esta linha é o rascunho de alteração (RP-0); nulo na linha salva. */
  readonly rascunhoDe: string | null;
  readonly criadoPor: string | null;
  readonly criadoEm: string;
  readonly editadoPor: string | null;
  readonly editadoEm: string | null;
  /**
   * A linha está viva (`status` fora de `inativo`/`cancelada`). Reteste N3 (13/12/2026): o rascunho de uma alteração já
   * salva ou publicada fica inativo, e não pode continuar dizendo «Alteração em rascunho».
   */
  readonly ativa: boolean;
};

export type AutoriaDoLancamento = {
  readonly lancadoPor: string;
  readonly lancadoEm: string;
  readonly alteradoPor: string | null;
  readonly alteradoEm: string | null;
  /** A alteração pedida e ainda não salva (o rascunho sobre o salvo). */
  readonly rascunhoPor: string | null;
  readonly rascunhoEm: string | null;
};

/** O carimbo de edição é o da própria criação (ou não há): não houve gravação depois. */
function semGravacaoPosterior(l: LinhaDeAutoria): boolean {
  return l.editadoEm === null || Date.parse(l.editadoEm) === Date.parse(l.criadoEm);
}

function nomeDe(id: string | null, nomes: ReadonlyMap<string, string>): string {
  if (id === null) return SEM_AUTOR;
  return nomes.get(id) ?? AUTOR_DESCONHECIDO;
}

/**
 * A autoria de cada lançamento, pelo id — do salvo **e** do rascunho dele (a grade mostra um ou outro, conforme a
 * semana; os dois devolvem a mesma autoria, com a alteração em rascunho).
 */
export function autoriaDosLancamentos(
  linhas: readonly LinhaDeAutoria[],
  nomes: ReadonlyMap<string, string>,
): ReadonlyMap<string, AutoriaDoLancamento> {
  const porId = new Map(linhas.map((l) => [l.id, l] as const));
  const resultado = new Map<string, AutoriaDoLancamento>();
  const propria = (l: LinhaDeAutoria): AutoriaDoLancamento => ({
    lancadoPor: nomeDe(l.criadoPor, nomes),
    lancadoEm: l.criadoEm,
    alteradoPor: semGravacaoPosterior(l) ? null : nomeDe(l.editadoPor, nomes),
    alteradoEm: semGravacaoPosterior(l) ? null : l.editadoEm,
    rascunhoPor: null,
    rascunhoEm: null,
  });
  for (const l of linhas) {
    if (l.rascunhoDe !== null && !l.ativa) continue;
    if (l.rascunhoDe === null) {
      if (!resultado.has(l.id)) resultado.set(l.id, propria(l));
      continue;
    }
    const salvo = porId.get(l.rascunhoDe);
    if (salvo === undefined) {
      /* O rascunho de um lançamento NOVO (ainda não salvo) é o próprio lançamento. */
      resultado.set(l.id, propria(l));
      continue;
    }
    const comRascunho: AutoriaDoLancamento = {
      ...propria(salvo),
      rascunhoPor: nomeDe(l.criadoPor, nomes),
      rascunhoEm: l.criadoEm,
    };
    resultado.set(salvo.id, comRascunho);
    resultado.set(l.id, comRascunho);
  }
  return resultado;
}

/** As frases do cartão, na ordem em que aconteceram. */
export function frasesDaAutoria(a: AutoriaDoLancamento): readonly string[] {
  return [
    `Lançado por ${a.lancadoPor} em ${instanteComHoraParaLeitura(a.lancadoEm)}`,
    ...(a.alteradoPor !== null && a.alteradoEm !== null
      ? [`Última gravação por ${a.alteradoPor} em ${instanteComHoraParaLeitura(a.alteradoEm)}`]
      : []),
    ...(a.rascunhoPor !== null && a.rascunhoEm !== null
      ? [
          `Alteração em rascunho por ${a.rascunhoPor} em ${instanteComHoraParaLeitura(a.rascunhoEm)}`,
        ]
      : []),
  ];
}
