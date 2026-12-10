/**
 * A busca da lista «Datas dos cursos» (spec 035, US5): um campo que filtra as cinco colunas, escrito na URL (`?busca=`), com
 * o *Limpar filtros* canônico.
 */
"use client";

import { BotaoLimparFiltros } from "@/components/ciaara/botao-limpar-filtros";
import { Input } from "@/components/ui/input";
import { useParametro } from "@/lib/navegacao/usar-parametro";

export function BuscaNaLista({ valor }: { readonly valor: string }) {
  const [, definir] = useParametro("/cronograma", "busca");
  return (
    <div className="flex items-end gap-2">
      <label className="flex flex-col gap-1 text-sm">
        <span className="text-texto-suave">Filtrar (classificação, curso, turma, início, fim)</span>
        <Input
          id="busca-das-datas"
          defaultValue={valor}
          onChange={(e) => void definir(e.target.value)}
          className="w-72"
          data-slot="busca-das-datas"
        />
      </label>
      <BotaoLimparFiltros haFiltroAtivo={valor !== ""} aoLimpar={() => void definir(null)} />
    </div>
  );
}
