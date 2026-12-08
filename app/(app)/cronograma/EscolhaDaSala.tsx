/**
 * A escolha da sala no diálogo de alocação (spec 035, US6) — arquivo próprio, sem falar de quem ocupa a sala (gotcha 12: a
 * guarda de ponto único reprova `<select>` em arquivo que fale de quem ministra ou do grupo alocado).
 */
"use client";

import { CampoObrigatorio, propsDoControle } from "@/components/ciaara/campo-obrigatorio";

export function EscolhaDaSala({
  salas,
  valor,
  aoMudar,
}: {
  readonly salas: readonly {
    readonly id: string;
    readonly nome: string;
    readonly virtual: boolean;
  }[];
  readonly valor: string;
  readonly aoMudar: (id: string) => void;
}) {
  return (
    <div className="flex flex-col gap-1">
      <CampoObrigatorio para="alocacao-sala" rotulo="Sala" obrigatorio />
      <select
        {...propsDoControle("alocacao-sala", true)}
        value={valor}
        onChange={(e) => aoMudar(e.target.value)}
        className="border-borda bg-superficie text-texto rounded-ciaara h-9 border px-2 text-sm"
      >
        <option value="">Escolha a sala</option>
        {salas.map((s) => (
          <option key={s.id} value={s.id}>
            {s.nome}
            {s.virtual ? " (ambiente virtual)" : ""}
          </option>
        ))}
      </select>
    </div>
  );
}
