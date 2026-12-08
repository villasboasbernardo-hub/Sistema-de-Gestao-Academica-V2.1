/**
 * As abas do cronograma — Por turma · Por instrutor · Por disciplina · Calendário PROENS · Salas (· Importar, só o Admin) —
 * folha de cliente (spec 035, FR-010 a FR-014; RT-4). A aba mora na URL (`?visao=`) e empilha histórico, como as de Atividades.
 */
"use client";

import * as React from "react";

import { cn } from "cn";
import { useParametro } from "@/lib/navegacao/usar-parametro";

import { ROTULO_DA_VISAO, VISOES, type Visao } from "./consulta";

export function AbasDoCronograma({
  children,
  comImportacao,
}: {
  readonly children: React.ReactNode;
  /** A aba Importar só existe para quem tem `cronograma:editar` (FR-003). */
  readonly comImportacao: boolean;
}) {
  const [visao, definirVisao] = useParametro("/cronograma", "visao");
  const abas = VISOES.filter((v) => comImportacao || v !== "importar");
  const atual: Visao = abas.find((v) => v === visao) ?? "turma";

  return (
    <div className="flex flex-col gap-4" data-slot="abas-do-cronograma">
      <div
        role="tablist"
        aria-label="Visões do cronograma"
        className="border-borda flex flex-wrap gap-1 border-b"
      >
        {abas.map((v) => (
          <button
            key={v}
            type="button"
            role="tab"
            id={`aba-${v}`}
            aria-selected={atual === v}
            aria-controls={`painel-${v}`}
            data-aba={v}
            onClick={() => void definirVisao(v)}
            className={cn(
              "-mb-px border-b-2 px-3 py-2 text-sm",
              atual === v
                ? "border-marca text-texto font-semibold"
                : "text-texto-suave hover:text-texto border-transparent",
            )}
          >
            {ROTULO_DA_VISAO[v]}
          </button>
        ))}
      </div>
      <div
        role="tabpanel"
        id={`painel-${atual}`}
        aria-labelledby={`aba-${atual}`}
        className="flex flex-col gap-4"
      >
        {children}
      </div>
    </div>
  );
}
