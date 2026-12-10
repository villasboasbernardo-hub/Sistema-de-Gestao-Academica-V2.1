/**
 * As ações da linha do catálogo das APOINST — *Alterar* e *Vincular lançamento* — **folha de cliente** (spec 035, D-E20):
 * a resposta da ação aparece ao lado dos ícones e a página relê.
 */
"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

import type { EventoDoCatalogo } from "@/lib/dominio/apoinst/eventos";

import {
  AlterarEvento,
  VincularLancamentos,
  type LancamentoParaVincular,
  type TurmaDoAnoParaVinculo,
} from "./EdicaoDoEvento";

export function AcoesDoCatalogo({
  evento,
  turmas,
  lancamentos,
}: {
  readonly evento: EventoDoCatalogo;
  readonly turmas: readonly TurmaDoAnoParaVinculo[];
  readonly lancamentos: readonly LancamentoParaVincular[];
}) {
  const router = useRouter();
  const [resposta, definirResposta] = React.useState<string | null>(null);
  const aoGravar = (m: string) => {
    definirResposta(m);
    router.refresh();
  };
  return (
    <span className="inline-flex items-center gap-1" data-slot="acoes-do-evento">
      <AlterarEvento evento={evento} turmas={turmas} aoGravar={aoGravar} />
      <VincularLancamentos evento={evento} lancamentos={lancamentos} aoGravar={aoGravar} />
      {resposta ? (
        <span
          role="status"
          className="text-executado-tinta text-[11px]"
          data-slot="resposta-do-evento"
        >
          {resposta}
        </span>
      ) : null}
    </span>
  );
}
