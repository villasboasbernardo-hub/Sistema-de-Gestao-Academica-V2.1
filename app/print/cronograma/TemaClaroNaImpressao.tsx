/**
 * Papel não tem tema (spec 035, FR-022): a rota de impressão do cronograma tira a classe `dark` do documento enquanto está
 * aberta e a devolve ao sair — SEM tocar na preferência guardada da pessoa. Os tokens do tema claro são os que o papel
 * imprime; não há cor literal aqui (a única exceção de cor literal do projeto é o CSS do DSA).
 */
"use client";

import * as React from "react";

export function TemaClaroNaImpressao() {
  React.useEffect(() => {
    const raiz = document.documentElement;
    const estavaEscuro = raiz.classList.contains("dark");
    raiz.classList.remove("dark");
    return () => {
      if (estavaEscuro) raiz.classList.add("dark");
    };
  }, []);
  return null;
}
