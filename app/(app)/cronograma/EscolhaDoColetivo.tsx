/**
 * A escolha de um responsável COLETIVO para a pendência da importação (spec 035, FR-018) — arquivo próprio, que não fala de
 * quem ministra nem de turma (gotcha 12: a guarda de ponto único reprova `<select>` em arquivo que fale deles). As opções
 * chegam por propriedade.
 */
"use client";

export function EscolhaDoColetivo({
  id,
  opcoes,
  valor,
  aoMudar,
}: {
  readonly id: string;
  readonly opcoes: readonly string[];
  readonly valor: string;
  readonly aoMudar: (valor: string) => void;
}) {
  return (
    <label className="flex flex-col gap-1 text-xs">
      <span className="text-texto-suave">ou um coletivo</span>
      <select
        id={id}
        value={valor}
        onChange={(e) => aoMudar(e.target.value)}
        className="border-borda bg-superficie text-texto rounded-ciaara h-8 max-w-64 border px-1 text-xs"
        data-slot="escolha-do-coletivo"
      >
        <option value="">—</option>
        {opcoes.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    </label>
  );
}
