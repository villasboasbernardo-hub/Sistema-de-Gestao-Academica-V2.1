/** O interruptor de um alerta — folha de cliente (spec 044, item 1). O estado é escrito, e não só a posição da chave. */
"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { mudarAlertaDeFaixa } from "@/lib/acoes/alertas";

export function InterruptorDoAlerta({
  ligado,
  rotulo,
}: {
  readonly ligado: boolean;
  readonly rotulo: string;
}) {
  const router = useRouter();
  const [gravando, iniciar] = React.useTransition();
  const [erro, definirErro] = React.useState<string | null>(null);

  const mudar = () =>
    iniciar(async () => {
      const resposta = await mudarAlertaDeFaixa({ ligado: !ligado });
      definirErro(resposta.ok ? null : resposta.erro);
      if (resposta.ok) router.refresh();
    });

  return (
    <div className="flex flex-col items-end gap-1">
      <Button
        type="button"
        role="switch"
        aria-checked={ligado}
        aria-label={rotulo}
        variant={ligado ? "default" : "outline"}
        disabled={gravando}
        onClick={mudar}
        data-slot="interruptor-do-alerta"
      >
        {ligado ? "Ligado" : "Desligado"}
      </Button>
      {erro ? (
        <p role="alert" className="text-conflito-tinta text-sm">
          {erro}
        </p>
      ) : null}
    </div>
  );
}
