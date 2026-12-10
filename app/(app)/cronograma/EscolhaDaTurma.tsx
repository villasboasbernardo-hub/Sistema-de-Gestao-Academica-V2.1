/**
 * O seletor de turma da visão por turma — o canônico `SeletorTurma` (gotcha 12), escrevendo `?turma=` (o código) na URL.
 */
"use client";

import { SeletorTurma, type TurmaParaExibir } from "@/components/ciaara/seletor-turma";
import { useParametro } from "@/lib/navegacao/usar-parametro";

export function EscolhaDaTurma({
  turmas,
  valor,
}: {
  readonly turmas: readonly TurmaParaExibir[];
  readonly valor: string;
}) {
  const [, definirTurma] = useParametro("/cronograma", "turma");
  return (
    <SeletorTurma
      id="cronograma-turma"
      rotulo="Turma"
      turmas={turmas}
      valor={valor}
      aoMudar={(codigo) => void definirTurma(codigo)}
      className="min-w-72"
    />
  );
}
