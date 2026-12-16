/**
 * A grade que se edita: cada célula é um botão que passa de indiferente a preferência, a nunca, e volta (spec 044, item 14).
 *
 * ⚠️ O nome do botão diz o dia, o turno e o valor, e a mudança é anunciada: o leitor de tela não costuma reler o nome do botão que já
 *    tem o foco.
 */
import { useState } from "react";

import {
  alternarCelula,
  ROTULO_DA_DISPOSICAO,
  type CelulaDaSemana,
  type GradeSemanal,
} from "@/lib/dominio/disponibilidade-semanal";

import { classeDaCelula, ConteudoDaCelula, TabelaDaSemana } from "./TabelaDaSemana";

export function GradeDeDisponibilidade({
  grade,
  aoMudar,
}: {
  readonly grade: GradeSemanal;
  readonly aoMudar: (grade: GradeSemanal) => void;
}) {
  const [anuncio, setAnuncio] = useState("");
  const descrever = (g: GradeSemanal, chave: CelulaDaSemana, rotulo: string) =>
    `${rotulo}: ${ROTULO_DA_DISPOSICAO[g[chave] ?? "indiferente"]}`;

  return (
    <fieldset className="flex flex-col gap-2 sm:col-span-2">
      <legend className="text-texto text-sm">Preferências e restrições da semana</legend>
      <p className="text-texto-suave text-xs">
        Clique na célula para mudar: preferência, nunca e, de novo, indiferente.
      </p>
      <TabelaDaSemana
        celula={(chave, rotulo) => (
          <button
            type="button"
            aria-label={descrever(grade, chave, rotulo)}
            className={`${classeDaCelula(grade[chave])} focus-visible:ring-marca cursor-pointer focus-visible:ring-2 focus-visible:outline-none`}
            onClick={() => {
              const proxima = alternarCelula(grade, chave);
              aoMudar(proxima);
              setAnuncio(descrever(proxima, chave, rotulo));
            }}
          >
            <ConteudoDaCelula disposicao={grade[chave]} />
          </button>
        )}
      />
      <span role="status" className="sr-only">
        {anuncio}
      </span>
    </fieldset>
  );
}
