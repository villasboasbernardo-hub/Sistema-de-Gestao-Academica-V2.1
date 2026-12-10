/**
 * O seletor de disciplina da visão por disciplina (spec 035, US4) — arquivo PRÓPRIO, que não menciona instrutor nem turma
 * (gotcha 12: a guarda de ponto único reprova `<select>` em arquivo que fale de instrutor ou de turma). Escreve `?disciplina=`.
 */
"use client";

import { useParametro } from "@/lib/navegacao/usar-parametro";

export function EscolhaDaDisciplina({
  opcoes,
  valor,
}: {
  readonly opcoes: readonly {
    readonly chave: string;
    readonly rotulo: string;
    readonly turmas: number;
  }[];
  readonly valor: string;
}) {
  const [, definir] = useParametro("/cronograma", "disciplina");
  return (
    <label className="flex min-w-72 flex-col gap-1 text-sm">
      <span className="text-texto-suave">Disciplina</span>
      <select
        id="cronograma-disciplina"
        value={valor}
        onChange={(e) => void definir(e.target.value)}
        className="border-borda bg-superficie text-texto rounded-ciaara h-9 border px-2 text-sm"
        data-slot="escolha-da-disciplina"
      >
        <option value="">Escolha a disciplina</option>
        {opcoes.map((o) => (
          <option key={o.chave} value={o.chave}>
            {o.rotulo} ({o.turmas})
          </option>
        ))}
      </select>
    </label>
  );
}
