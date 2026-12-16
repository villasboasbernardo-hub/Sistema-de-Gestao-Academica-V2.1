/**
 * A semana em tabela, dias nas linhas e turnos nas colunas (spec 044, item 14). A mesma na ficha e no formulário: quem chama
 * diz o que vai em cada célula.
 *
 * ⚠️ A cor não é a única via: cada célula traz o símbolo e a palavra.
 */
import { Check, X } from "lucide-react";
import { cn } from "cn";

import {
  DIAS_DA_GRADE,
  ROTULO_DA_DISPOSICAO,
  TURNOS_DA_GRADE,
  type CelulaDaSemana,
  type Disposicao,
} from "@/lib/dominio/disponibilidade-semanal";

const FUNDO: Readonly<Record<Disposicao | "indiferente", string>> = {
  preferencia: "border-executado-borda bg-executado-fundo text-executado-tinta",
  nunca: "border-conflito-borda bg-conflito-fundo text-conflito-tinta",
  indiferente: "border-borda bg-superficie text-texto-suave",
};

export const classeDaCelula = (disposicao: Disposicao | undefined) =>
  cn(
    "rounded-ciaara flex w-full items-center justify-center gap-1 border px-2 py-1 text-xs",
    FUNDO[disposicao ?? "indiferente"],
  );

export function ConteudoDaCelula({ disposicao }: { readonly disposicao: Disposicao | undefined }) {
  return (
    <>
      {disposicao === "preferencia" ? <Check aria-hidden className="size-3.5" /> : null}
      {disposicao === "nunca" ? <X aria-hidden className="size-3.5" /> : null}
      {ROTULO_DA_DISPOSICAO[disposicao ?? "indiferente"]}
    </>
  );
}

export function TabelaDaSemana({
  celula,
}: {
  readonly celula: (chave: CelulaDaSemana, rotulo: string) => React.ReactNode;
}) {
  return (
    <table className="w-full max-w-md text-sm" data-slot="grade-da-semana">
      <caption className="sr-only">Preferências e restrições por dia e turno</caption>
      <thead>
        <tr>
          <td />
          {TURNOS_DA_GRADE.map((t) => (
            <th key={t.chave} scope="col" className="text-texto-suave px-1 pb-1 font-medium">
              {t.rotulo}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {DIAS_DA_GRADE.map((d) => (
          <tr key={d.chave}>
            <th scope="row" className="text-texto py-0.5 pr-2 text-left font-normal">
              {d.rotulo}
            </th>
            {TURNOS_DA_GRADE.map((t) => (
              <td key={t.chave} className="px-1 py-0.5">
                {celula(`${d.chave}_${t.chave}`, `${d.rotulo}, ${t.rotulo.toLowerCase()}`)}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
