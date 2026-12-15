/**
 * O seletor de instrutor da visão por instrutor — o canônico `SeletorInstrutor` (RN-ANT-01, gotcha 12), escrevendo
 * `?instrutor=` (o código) na URL; vazio = a visão geral.
 */
"use client";

import { SeletorInstrutor } from "@/components/ciaara/seletor-instrutor";
import type { EscalaDeAntiguidade } from "@/lib/dominio/antiguidade";
import { useParametro } from "@/lib/navegacao/usar-parametro";

export type InstrutorParaEscolher = {
  readonly id: string;
  readonly codigo: string;
  readonly pg: string;
  readonly especialidade: string | null;
  readonly nomeCompleto: string;
  readonly nomeDeGuerra: string | null;
  readonly antiguidadeDeclarada: number | null;
};

export function EscolhaDoInstrutor({
  instrutores,
  escala,
  valor,
}: {
  readonly instrutores: readonly InstrutorParaEscolher[];
  readonly escala: EscalaDeAntiguidade;
  readonly valor: string;
}) {
  const [, definir] = useParametro("/cronograma", "instrutor");
  const porId = new Map(instrutores.map((i) => [i.id, i.codigo]));
  const escolhido = instrutores.find((i) => i.codigo === valor);
  return (
    <div className="flex items-end gap-2">
      <SeletorInstrutor
        rotulo="Instrutor (vazio = visão geral)"
        instrutores={instrutores.map((i) => ({
          id: i.id,
          pg: i.pg,
          especialidade: i.especialidade,
          nomeCompleto: i.nomeCompleto,
          nomeDeGuerra: i.nomeDeGuerra,
          antiguidadeDeclarada: i.antiguidadeDeclarada,
        }))}
        escala={escala}
        {...(escolhido ? { valor: escolhido.id } : {})}
        aoMudar={(id) => void definir(porId.get(id) ?? null)}
        vazio={{
          motivo: "sem-dado",
          detalhe: "Nenhum instrutor tem tempo previsto nem lançado neste ano.",
        }}
        className="min-w-72"
      />
      {escolhido ? (
        <button
          type="button"
          className="text-marca text-sm underline"
          onClick={() => void definir(null)}
          data-slot="visao-geral"
        >
          Visão geral
        </button>
      ) : null}
    </div>
  );
}
