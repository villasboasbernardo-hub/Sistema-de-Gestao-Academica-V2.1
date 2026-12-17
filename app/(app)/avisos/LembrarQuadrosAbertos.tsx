/**
 * Bloco 31 (DS-005 do agente de design): o quadro aberto fica no endereço (`?abertos=`). Quem segue um aviso e volta acha a
 * página como deixou — o quadro não fecha sozinho.
 *
 * ⚠️ **O QUADRO CONTINUA `<details>` DO NAVEGADOR** (`QuadroDeAvisos`): abre sem JavaScript, pelo teclado e pelo leitor de
 *    tela. Este componente só escuta a troca e a escreve na URL, sem desenhar nada e sem pedir nada ao servidor.
 */
"use client";

import { useEffect } from "react";

import { useParametro } from "@/lib/navegacao/usar-parametro";

export function LembrarQuadrosAbertos() {
  const [, definirAbertos] = useParametro("/avisos", "abertos");

  useEffect(() => {
    const aoTrocar = (e: Event) => {
      const alvo = e.target;
      if (!(alvo instanceof HTMLDetailsElement) || !alvo.dataset.modulo) return;
      const abertos = [...document.querySelectorAll<HTMLDetailsElement>("details[data-modulo]")]
        .filter((d) => d.open)
        .map((d) => d.dataset.modulo as string);
      void definirAbertos(abertos as never);
    };
    /* `toggle` não sobe pela árvore: escuta-se na captura. */
    document.addEventListener("toggle", aoTrocar, true);
    return () => document.removeEventListener("toggle", aoTrocar, true);
  }, [definirAbertos]);

  return null;
}
