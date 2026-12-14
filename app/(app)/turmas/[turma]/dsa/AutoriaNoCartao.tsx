/**
 * Bloco 22 (spec 038, TC-033) — **quem lançou e quem alterou** o lançamento, no topo do cartão (o de edição e o de
 * leitura). As frases são de `frasesDaAutoria`; aqui só se desenha.
 *
 * ⚠️ **«NÃO LI» NÃO É «NÃO HÁ»** (gotcha 4): sem a leitura, a frase diz que não leu — nunca um cartão sem autor que
 *    pareceria lançamento sem dono.
 */
import { frasesDaAutoria, type AutoriaDoLancamento } from "@/lib/dominio/dsa/autoria";

export function AutoriaNoCartao({
  autoria,
  naoLida,
}: {
  readonly autoria: AutoriaDoLancamento | null;
  readonly naoLida: boolean;
}) {
  if (autoria === null) {
    return naoLida ? (
      <p className="text-atrasado-tinta text-xs" data-slot="autoria-do-lancamento">
        Não consegui ler quem lançou ou alterou este lançamento; recarregue a página.
      </p>
    ) : null;
  }
  return (
    <ul className="text-texto-suave flex flex-col text-xs" data-slot="autoria-do-lancamento">
      {frasesDaAutoria(autoria).map((f) => (
        <li key={f}>{f}</li>
      ))}
    </ul>
  );
}
