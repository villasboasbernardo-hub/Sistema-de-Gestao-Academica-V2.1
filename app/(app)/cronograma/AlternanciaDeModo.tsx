/**
 * Previsto | Executado | Comparação — a alternância das visões por turma, por instrutor e por disciplina (spec 035, US2).
 * O modo mora na URL (`?modo=`) e SUBSTITUI o histórico: trocar o modo é refinar a mesma tela.
 */
"use client";

import { cn } from "cn";
import { useParametro } from "@/lib/navegacao/usar-parametro";

import { MODOS, ROTULO_DO_MODO, type Modo } from "./consulta";

export function AlternanciaDeModo({
  modo,
  semPrevisto,
}: {
  readonly modo: Modo;
  /** Turma sem previsto: só o Executado existe; os outros dois ficam indisponíveis, com o motivo na dica. */
  readonly semPrevisto: boolean;
}) {
  const [, definirModo] = useParametro("/cronograma", "modo");
  return (
    <div
      role="radiogroup"
      aria-label="Previsto, executado ou comparação"
      className="border-borda inline-flex rounded-md border"
      data-slot="alternancia-de-modo"
    >
      {MODOS.map((m) => {
        const indisponivel = semPrevisto && m !== "executado";
        return (
          <button
            key={m}
            type="button"
            role="radio"
            aria-checked={modo === m}
            data-modo={m}
            disabled={indisponivel}
            title={indisponivel ? "Esta turma não tem cronograma previsto." : undefined}
            onClick={() => void definirModo(m)}
            className={cn(
              "px-3 py-1.5 text-sm first:rounded-l-md last:rounded-r-md",
              modo === m
                ? "bg-marca text-marca-contraste font-semibold"
                : "text-texto-suave hover:bg-superficie-2",
              indisponivel && "cursor-not-allowed opacity-50",
            )}
          >
            {ROTULO_DO_MODO[m]}
          </button>
        );
      })}
    </div>
  );
}
