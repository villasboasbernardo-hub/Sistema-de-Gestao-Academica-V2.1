/**
 * As frases curtas acima das grades do cronograma (spec 039, Bloco 23), na tela e no papel: a nota do PREVISTO (TC-005) e o
 * que foi lançado e não cabe na grade, nomeado (TC-009), e de onde são os TA fora do DSA que a grade conta (spec 040).
 */
import type { AvisoDoExecutado } from "@/lib/dominio/cronograma/ministrado";

import { NOTA_DO_PREVISTO, type Modo } from "./consulta";

export function NotaDoPrevisto({ modo }: { readonly modo: Modo }) {
  if (modo !== "previsto") return null;
  return (
    <p className="text-texto-suave text-sm" data-slot="nota-do-previsto">
      {NOTA_DO_PREVISTO}
    </p>
  );
}

const SLOT: Readonly<Record<AvisoDoExecutado["tipo"], string>> = {
  sem_linha: "aviso-sem-linha",
  fora_do_periodo: "aviso-lancado-fora-do-periodo",
  fora_do_dsa: "aviso-fora-do-dsa",
};

export function AvisosDoExecutado({ avisos }: { readonly avisos: readonly AvisoDoExecutado[] }) {
  return avisos.map((a) => (
    <p
      key={a.texto}
      role="status"
      /* O que não coube na grade pede correção; a origem do TA fora do DSA só informa. */
      className={
        a.tipo === "fora_do_dsa" ? "text-texto-suave text-sm" : "text-atrasado-tinta text-sm"
      }
      data-slot={SLOT[a.tipo]}
    >
      {a.texto}
    </p>
  ));
}
