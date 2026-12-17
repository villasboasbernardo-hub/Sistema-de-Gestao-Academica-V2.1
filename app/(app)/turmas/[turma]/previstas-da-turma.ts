/**
 * Bloco 30 (spec 046, item 8) — as contagens dos cartões *Palestras* e *APOINST* da turma, pelos mesmos leitores das abas
 * (`leitura-do-planejado.ts` e o catálogo do PROENS): o número do cartão e o da aba não podem divergir.
 *
 * ⚠️ **NULO = NÃO SEI** (gotcha 4, RN-DEG-01): sem a permissão ou com a leitura falha, o cartão não sai; «0 de 0» seria
 *    dizer que nada está previsto.
 */
import { pode, type Permissoes } from "@/lib/autorizacao/matriz";
import { lerCatalogoDoAno } from "@/lib/cronograma/ler-apoinst";
import {
  contagemDeApoinst,
  eventosDaTurma,
  type ContagemDeApoinst,
} from "@/lib/dominio/apoinst/da-turma";
import type { criarClienteDeServidor } from "@/lib/supabase/server";

import {
  lerApoinstDasTurmas,
  lerPalestrasDasTurmas,
  type TurmaDoPlanejado,
} from "../../atividades/leitura-do-planejado";

export async function lerPrevistasDaTurma(
  supabase: Awaited<ReturnType<typeof criarClienteDeServidor>>,
  entrada: {
    readonly permissoes: Permissoes;
    readonly turma: TurmaDoPlanejado;
    readonly ano: number;
    readonly hoje: string;
  },
): Promise<{
  readonly palestras: ContagemDeApoinst | null;
  readonly apoinst: ContagemDeApoinst | null;
}> {
  if (!pode(entrada.permissoes, "atividades_nao_letivas", "ler")) {
    return { palestras: null, apoinst: null };
  }
  const { turma } = entrada;
  const [palestras, planejadas, catalogo] = await Promise.all([
    lerPalestrasDasTurmas([turma], supabase),
    lerApoinstDasTurmas([turma], entrada.hoje, supabase),
    lerCatalogoDoAno(supabase, entrada.ano),
  ]);
  const quadro = palestras.quadros.get(turma.id);
  return {
    palestras:
      palestras.erro !== null || quadro === undefined || !pode(entrada.permissoes, "cursos", "ler")
        ? null
        : { feitas: quadro.cumpridas, previstas: quadro.total },
    apoinst:
      planejadas.erro !== null || catalogo.erro !== null
        ? null
        : contagemDeApoinst(
            eventosDaTurma({
              turmaId: turma.id,
              eventos: catalogo.eventos,
              execucoes: catalogo.execucoes,
              hoje: entrada.hoje,
            }),
            planejadas.quadro.linhas,
          ),
  };
}
