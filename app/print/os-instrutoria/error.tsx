/**
 * A degradação da OS impressa (`RN-DEG-01`). ⚠️ `"use client"` é exigência do Next para `error.tsx`, e a guarda
 * `fronteira-das-telas.test.ts` o cobra. Nenhum texto técnico chega ao papel.
 */
"use client";

import "./impressao.css";

export default function ErroNaOs({ reset }: { readonly reset: () => void }) {
  return (
    <section role="alert" data-slot="erro-na-impressao">
      <h1>Não foi possível montar a OS de Instrutoria.</h1>
      <p>Volte à OS de Instrutoria, na tela de Instrutores, e tente de novo.</p>
      <button type="button" onClick={reset}>
        Tentar de novo
      </button>
    </section>
  );
}
