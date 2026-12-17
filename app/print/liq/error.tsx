/**
 * A degradação da LIQ impressa (`RN-DEG-01`). ⚠️ `"use client"` é exigência do Next para `error.tsx`, e a guarda
 * `fronteira-das-telas.test.ts` o cobra. Nenhum texto técnico chega ao papel.
 */
"use client";

import "./impressao.css";

export default function ErroNaLiq({ reset }: { readonly reset: () => void }) {
  return (
    <section role="alert" data-slot="erro-na-impressao">
      <h1>Não foi possível montar a LIQ.</h1>
      <p>Volte à LIQ, na tela de Instrutores, e confira as pendências do trimestre.</p>
      <button type="button" onClick={reset}>
        Tentar de novo
      </button>
    </section>
  );
}
