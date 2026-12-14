/**
 * Bloco 22 (spec 038, achado TC-036) — os **demais instrutores** fora da aula (avaliação, atividade): o seletor do
 * cadastro **e** o «outro (nome livre)».
 *
 * > *"TC-036: seletor com instrutores cadastrados + opção 'outro (nome livre)'."* — Bernardo Villas Boas, 13/12/2026
 *
 * ⚠️ **A GRAVAÇÃO NÃO MUDA**: `outros_instrutores text[]` (até 5 nomes de até 120 caracteres, spec 014, FR-046) — o
 *    escolhido do cadastro entra pelo nome como sai no papel (`nomeParaDsa`), e o livre como foi escrito. Guardar o id
 *    seria a junção da `PEND-014-1`, que é migration e não está nesta ordem.
 * ⚠️ **O NOME LIVRE QUE FICOU NO CAMPO VAI JUNTO** — quem escreveu e não clicou em «Acrescentar» não perde o nome; o
 *    «/» separa, como no documento.
 *
 * Função pura: nada de `supabase`, `next` nem `react`.
 */

export const MAXIMO_DE_DEMAIS = 5;

/** O nome acrescentado ao fim, sem repetir, sem vazio e sem passar de cinco. */
export function acrescentarDemais(atuais: readonly string[], nome: string): string[] {
  const limpo = nome.trim();
  if (limpo === "" || atuais.includes(limpo) || atuais.length >= MAXIMO_DE_DEMAIS) {
    return [...atuais];
  }
  return [...atuais, limpo];
}

/** A lista que vai gravada: os escolhidos e o que ainda está escrito no campo livre. */
export function demaisParaGravar(escolhidos: readonly string[], livre: string): string[] {
  return livre.split("/").reduce((lista, nome) => acrescentarDemais(lista, nome), [...escolhidos]);
}
