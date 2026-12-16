/**
 * O «precisa publicar» do Início — spec 046 (item 7): as semanas salvas que esperam o Encarregado ou o Ajudante, cada uma com o
 * ícone do carimbo e o caminho de um clique até o DSA dela.
 *
 * ⚠️ SEM MARCADOR DE CLIENTE: são links. A lista inteira está em *Avisos*; aqui cabem as primeiras.
 */
import { Stamp } from "lucide-react";
import Link from "next/link";

import type { SemanaAPublicar } from "@/lib/dominio/dsa/a-publicar";
import { datasDaSemanaIso } from "@/lib/dominio/carga-semanal";
import { intervaloDeDatas } from "@/lib/formato/data";
import { enderecoDoDsa } from "@/lib/navegacao/endereco-de-turma";

const CABEM = 6;

export function PrecisaPublicar({ semanas }: { readonly semanas: readonly SemanaAPublicar[] }) {
  if (semanas.length === 0) return null;
  const classe =
    "border-borda-forte bg-atrasado-fundo text-atrasado-tinta rounded-ciaara inline-flex items-center gap-1.5 border px-2 py-1 text-sm font-medium hover:underline";
  return (
    <nav
      aria-label="DSA que precisa publicar"
      className="flex flex-wrap items-center gap-2"
      data-slot="precisa-publicar"
    >
      <span className="text-texto-suave text-sm">Precisa publicar:</span>
      {semanas.slice(0, CABEM).map((s) => {
        const dias = datasDaSemanaIso(s.ano, s.semana);
        return (
          <Link
            key={`${s.turmaCodigo}-${s.ano}-${s.semana}`}
            href={enderecoDoDsa(s.turmaCodigo, { ano: s.ano, semana: s.semana })}
            className={classe}
            data-slot="semana-a-publicar"
          >
            <Stamp aria-hidden className="size-4" />
            {s.turmaCodigo} · {intervaloDeDatas(dias[0], dias.at(-1))}
            {s.alteracao ? " · alteração" : ""}
          </Link>
        );
      })}
      {semanas.length > CABEM ? (
        <Link href="/avisos" className="text-texto text-sm underline underline-offset-2">
          mais {semanas.length - CABEM}
        </Link>
      ) : null}
    </nav>
  );
}
