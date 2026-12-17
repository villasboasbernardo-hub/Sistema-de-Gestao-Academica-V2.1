/**
 * Bloco 32 (resposta 5 de Bernardo, 17/12/2026): dar ciência de um aviso, ou de um quadro inteiro. O aviso sai do número do
 * sininho e continua na lista, como discrepância, até o dado ser corrigido.
 *
 * ⚠️ **A CIÊNCIA É DESTE NAVEGADOR**, como o visto (D-10 da spec 022): sem banco. Noutro computador, o aviso volta a contar.
 */
"use client";

import { CheckIcon } from "lucide-react";
import { useSyncExternalStore } from "react";

import { Button } from "@/components/ui/button";
import { assinarCiencia, cientesGuardados, darCiencia } from "@/components/casca/vistas-dos-avisos";

export function CienciaDoAviso({
  chaves,
  rotulo = "Ciente",
}: {
  readonly chaves: readonly string[];
  readonly rotulo?: string;
}) {
  /* O navegador é a fonte: o texto guardado, lido de novo a cada ciência (o evento avisa). No servidor, nada. */
  const guardado = useSyncExternalStore(assinarCiencia, cientesGuardados, () => null);
  const cientes = guardado === null ? null : (JSON.parse(guardado) as readonly string[]);

  /* Antes de ler o navegador, nada: o botão não pisca de «ciente» para «dar ciência». */
  if (cientes === null) return null;
  const todas = chaves.every((c) => cientes.includes(c));
  if (todas) {
    return (
      <span className="text-texto-suave inline-flex items-center gap-1 text-xs" data-slot="ciente">
        <CheckIcon aria-hidden="true" className="size-3.5" />
        Ciente
      </span>
    );
  }
  return (
    <Button
      type="button"
      variant="outline"
      size="xs"
      onClick={() => darCiencia(chaves)}
      data-slot="dar-ciencia"
    >
      {rotulo}
    </Button>
  );
}
