/**
 * Bloco 30 (spec 046, item 10) — um quadro RETRÁTIL da página Avisos: o título e a contagem sempre à vista, a lista ao abrir.
 *
 * ⚠️ **`<details>` DO NAVEGADOR, SEM MARCADOR DE CLIENTE**: abre pelo teclado e pelo leitor de tela, funciona antes de o
 *    JavaScript chegar, e a busca da página (Ctrl+F) acha o que está fechado.
 * ⚠️ **A CONTAGEM NÃO SE RECOLHE** (RNF-USA-04): o aviso nunca some da tela.
 */
import { ChevronDownIcon, ClockAlertIcon } from "lucide-react";
import Link from "next/link";

import { cn } from "cn";
import type { Aviso } from "@/lib/dominio/avisos/central";

import { CienciaDoAviso } from "./CienciaDoAviso";

export function QuadroDeAvisos({
  id,
  rotulo,
  avisos,
  prioritario = false,
  aberto = prioritario,
}: {
  readonly id: string;
  readonly rotulo: string;
  readonly avisos: readonly Aviso[];
  readonly prioritario?: boolean;
  /** Bloco 31 (DS-005): aberto pelo endereço; sem ele, só o quadro do topo. */
  readonly aberto?: boolean;
}) {
  return (
    <details
      open={aberto}
      data-modulo={id}
      className={cn(
        "group rounded-ciaara border",
        prioritario ? "border-atrasado-tinta" : "border-borda",
      )}
    >
      <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2 [&::-webkit-details-marker]:hidden">
        {prioritario ? (
          <ClockAlertIcon aria-hidden="true" className="text-atrasado-tinta size-4" />
        ) : null}
        <h2 className="text-texto text-base font-semibold">{rotulo}</h2>
        <span className="text-texto-suave text-sm tabular-nums" data-slot="contagem-do-modulo">
          {avisos.length}
        </span>
        <ChevronDownIcon
          aria-hidden="true"
          className="text-texto-suave ml-auto size-4 transition-transform group-open:rotate-180 motion-reduce:transition-none"
        />
      </summary>
      {/* Bloco 32 (resposta 5): a ciência tira do número do sininho; o aviso fica aqui até ser resolvido. */}
      <div className="border-borda flex justify-end border-t px-3 py-1.5">
        <CienciaDoAviso chaves={avisos.map((a) => a.chave)} rotulo="Ciente de todos" />
      </div>
      <ul className="border-borda flex flex-col border-t">
        {avisos.map((a) => (
          <li
            key={a.chave}
            className="border-borda flex items-start gap-3 border-b px-3 py-2 last:border-b-0"
            data-aviso={a.chave}
          >
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <Link
                href={a.destino}
                className="text-texto text-sm font-medium underline-offset-2 hover:underline"
              >
                {a.titulo}
              </Link>
              {a.detalhe ? <span className="text-texto-suave text-sm">{a.detalhe}</span> : null}
            </div>
            <CienciaDoAviso chaves={[a.chave]} />
          </li>
        ))}
      </ul>
    </details>
  );
}
