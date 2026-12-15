/**
 * A tabela semanal do ano — a visão por instrutor (linha-mãe com subitens «↳» expansíveis) e a por disciplina (uma linha por
 * turma) — folha de cliente por causa do +/− (spec 035, US3 e US4). O cabeçalho é o do ano (meses e «dd–dd»); os totais
 * semanais do instrutor levam a FAIXA (`data-faixa`), com o número no texto.
 *
 * ⚠️ As cores são tokens, pelo nome (`cores.ts`); o estado dos +/− é efêmero de UI (o inicial vem de `?expandir=`).
 */
"use client";

import * as React from "react";

import { cn } from "cn";
import { gruposDeMes } from "@/lib/dominio/cronograma/cabecalho";
import { TOKEN_DA_FAIXA } from "@/lib/dominio/cronograma/cores";
import { faixaDoTotal } from "@/lib/dominio/cronograma/por-instrutor";
import type { SemanaDaGrade } from "@/lib/dominio/cronograma/semanas";

export type LinhaDaTabelaDoAno = {
  readonly chave: string;
  readonly rotulo: string;
  /** 0 = linha-mãe; 1 = subitem. */
  readonly nivel: 0 | 1;
  readonly chaveDaMae: string | null;
  /** `segunda` → o texto da célula («9», «10/7»); o número para a faixa vem em `porSemanaTa`. */
  readonly porSemana: Readonly<Record<string, string>>;
  readonly porSemanaTa: Readonly<Record<string, number>>;
  readonly total: number;
  readonly totalTexto: string;
  readonly inativo?: boolean;
  /** As colunas à direita além do TOTAL (a visão por disciplina usa instrutor, prevista, distribuída). */
  readonly extras?: readonly string[];
};

/**
 * A largura da coluna de nomes (spec 039 §2.1, TC-020 e TC-022): FIXA, com quebra de linha, a mesma nos três modos, na tela e
 * no papel. ⚠️ Ela fica presa à esquerda: com o nome numa linha só, no celular cobria as semanas, e em A3 empurrava dezembro
 * e o TOTAL para fora da folha. A largura vai num bloco DENTRO da célula — `max-width` em célula de tabela é indefinido no CSS.
 */
const COLUNA_DE_NOMES = "w-32 break-words whitespace-normal sm:w-72";

const CLASSE_DA_FAIXA: Readonly<Record<string, string>> = {
  planejado: "bg-planejado-fundo text-planejado-tinta",
  executado: "bg-executado-fundo text-executado-tinta",
  adiantado: "bg-adiantado-fundo text-adiantado-tinta",
  atrasado: "bg-atrasado-fundo text-atrasado-tinta",
  conflito: "bg-conflito-fundo text-conflito-tinta",
};

export function classeDaFaixa(ta: number, limite: number): string {
  const faixa = faixaDoTotal(ta, limite);
  if (faixa === 0) return "";
  return CLASSE_DA_FAIXA[TOKEN_DA_FAIXA[faixa]] ?? "";
}

export function TabelaDoAno({
  semanas,
  linhas,
  limite,
  rotulo,
  expandirInicial,
  colunasExtras = [],
  comFaixas = true,
  comExpansao = true,
}: {
  readonly semanas: readonly SemanaDaGrade[];
  readonly linhas: readonly LinhaDaTabelaDoAno[];
  readonly limite: number;
  readonly rotulo: string;
  readonly expandirInicial: "todos" | "nenhum" | "";
  readonly colunasExtras?: readonly string[];
  readonly comFaixas?: boolean;
  readonly comExpansao?: boolean;
}) {
  const maes = linhas.filter((l) => l.nivel === 0).map((l) => l.chave);
  const [abertas, definirAbertas] = React.useState<ReadonlySet<string>>(
    () => new Set(expandirInicial === "todos" ? maes : []),
  );
  /* O `?expandir=` manda quando muda — ajuste de estado durante a renderização, não em efeito (`set-state-in-effect`). */
  const [expandirVisto, definirExpandirVisto] = React.useState(expandirInicial);
  if (expandirVisto !== expandirInicial) {
    definirExpandirVisto(expandirInicial);
    definirAbertas(new Set(expandirInicial === "todos" ? maes : []));
  }
  const alternar = (chave: string) =>
    definirAbertas((atual) => {
      const proximo = new Set(atual);
      if (proximo.has(chave)) proximo.delete(chave);
      else proximo.add(chave);
      return proximo;
    });

  return (
    <div className="flex flex-col gap-2" data-slot="tabela-do-ano">
      {comExpansao ? (
        <div className="flex gap-2 text-xs">
          <button
            type="button"
            className="text-marca underline"
            onClick={() => definirAbertas(new Set(maes))}
            data-slot="expandir-todos"
          >
            Expandir todos
          </button>
          <button
            type="button"
            className="text-marca underline"
            onClick={() => definirAbertas(new Set())}
            data-slot="recolher-todos"
          >
            Recolher todos
          </button>
        </div>
      ) : null}
      <div className="border-borda min-w-0 overflow-x-auto rounded-md border">
        <table className="w-full border-collapse text-xs" aria-label={rotulo}>
          <thead>
            {(["mes", "faixa"] as const).map((linha, i) => (
              <tr key={linha} className="bg-superficie-2 text-texto-suave">
                {i === 0 ? (
                  <th
                    rowSpan={2}
                    scope="col"
                    className="border-borda bg-superficie-2 sticky top-0 left-0 z-20 border-r border-b p-1 text-left align-bottom font-medium"
                  >
                    <div className={COLUNA_DE_NOMES}>{rotulo}</div>
                  </th>
                ) : null}
                {linha === "mes"
                  ? gruposDeMes(semanas).map((g, k) => (
                      <th
                        key={`mes-${k}`}
                        scope="colgroup"
                        colSpan={g.semanas}
                        className="border-borda sticky top-0 z-10 border-l border-b px-1 py-0.5 text-center font-medium"
                        data-slot="mes-mesclado"
                      >
                        {g.mes}
                      </th>
                    ))
                  : semanas.map((s) => (
                      <th
                        key={`faixa-${s.segunda}`}
                        scope="col"
                        className="border-borda sticky z-10 min-w-9 border-l border-b px-1 py-0.5 text-center font-medium"
                        style={{ top: "1.5rem" }}
                      >
                        {s.faixa}
                      </th>
                    ))}
                {i === 0
                  ? ["TOTAL", ...colunasExtras].map((c) => (
                      <th
                        key={c}
                        rowSpan={2}
                        scope="col"
                        className="border-borda sticky top-0 z-10 min-w-14 border-l border-b p-1 text-center align-bottom font-medium"
                      >
                        {c}
                      </th>
                    ))
                  : null}
              </tr>
            ))}
          </thead>
          <tbody>
            {linhas.map((l) => {
              if (
                l.nivel === 1 &&
                l.chaveDaMae !== null &&
                comExpansao &&
                !abertas.has(l.chaveDaMae)
              )
                return null;
              const temFilhos = l.nivel === 0 && linhas.some((x) => x.chaveDaMae === l.chave);
              return (
                <tr
                  key={l.chave}
                  data-linha={l.chave}
                  data-nivel={l.nivel}
                  className={cn(l.nivel === 0 && "font-semibold", l.inativo && "opacity-70")}
                >
                  <th
                    scope="row"
                    className={cn(
                      "border-borda bg-superficie sticky left-0 z-10 border-r border-b p-1 text-left font-medium",
                      l.nivel === 1 && "font-normal",
                    )}
                  >
                    <div className={cn(COLUNA_DE_NOMES, l.nivel === 1 && "pl-4")}>
                      {temFilhos && comExpansao ? (
                        <button
                          type="button"
                          aria-expanded={abertas.has(l.chave)}
                          aria-label={`${abertas.has(l.chave) ? "Recolher" : "Expandir"} ${l.rotulo}`}
                          onClick={() => alternar(l.chave)}
                          className="text-marca mr-1 inline-block w-4"
                          data-slot="alternar-subitens"
                        >
                          {abertas.has(l.chave) ? "−" : "+"}
                        </button>
                      ) : null}
                      {l.rotulo}
                      {/* veste: a dica «inativo» ao lado do rótulo — texto fixo, nunca valor */}
                      {l.inativo ? (
                        <span className="text-texto-tenue ml-1 text-[10px]">inativo</span>
                      ) : null}
                    </div>
                  </th>
                  {semanas.map((s) => {
                    const texto = l.porSemana[s.segunda] ?? "";
                    const ta = l.porSemanaTa[s.segunda] ?? 0;
                    const pinta = comFaixas && l.nivel === 0 && ta > 0;
                    return (
                      <td
                        key={s.segunda}
                        data-faixa={pinta ? faixaDoTotal(ta, limite) : undefined}
                        aria-label={`${l.rotulo}, semana de ${s.faixa}: ${texto || "vazia"}`}
                        className={cn(
                          "border-borda border-l border-b p-1 text-center tabular-nums",
                          pinta && classeDaFaixa(ta, limite),
                        )}
                      >
                        {texto}
                      </td>
                    );
                  })}
                  <td className="border-borda bg-superficie-2 border-l border-b p-1 text-center font-semibold tabular-nums">
                    {l.totalTexto}
                  </td>
                  {(l.extras ?? colunasExtras.map(() => "")).map((e, i) => (
                    <td
                      key={i}
                      className="border-borda border-l border-b p-1 text-center whitespace-nowrap"
                    >
                      {e}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
