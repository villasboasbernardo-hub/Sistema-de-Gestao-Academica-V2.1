/**
 * A leitura da publicação da semana do DSA — spec 024 (Bloco 9, RP-3): a trilha `dsa_eventos_da_semana`, com o nome
 * de quem fez, e o número de rascunhos da semana.
 *
 * ⚠️ **SÓ LEITURA**: quem grava é `lib/acoes/publicacao-do-dsa.ts`, pelas funções do banco.
 * ⚠️ **O NOME DE QUEM FEZ PODE NÃO VIR** (a RLS de `usuarios` recorta por perfil): sem ele, o histórico diz «outra
 *    conta» (Bloco 22, TC-033), nunca um nome inventado nem o id.
 */
import "server-only";

import {
  versaoVigentePorTurma,
  type EventoDaSemana,
  type TipoDeEvento,
} from "@/lib/dominio/dsa/publicacao";
import { AUTOR_DESCONHECIDO } from "@/lib/dominio/dsa/autoria";
import { bancoTem } from "@/lib/banco/capacidades";
import type { criarClienteDeServidor } from "@/lib/supabase/server";

type Cliente = Awaited<ReturnType<typeof criarClienteDeServidor>>;

export type EventoComRetrato = EventoDaSemana & {
  /** O documento publicado (só nas publicações). */
  readonly dados: unknown;
};

export type PublicacaoDaSemana = {
  readonly eventos: readonly EventoComRetrato[];
  readonly rascunhos: number;
  /** Spec 046 (item 7): os mexidos depois do último Salvar. Nulo no banco em que salvar ainda registra a alteração. */
  readonly porSalvar: number | null;
  /** A leitura falhou — a tela não oferece publicar sobre o que não leu. */
  readonly erro: boolean;
};

export async function lerPublicacaoDaSemana(
  supabase: Cliente,
  entrada: {
    readonly turmaId: string;
    readonly ano: number;
    readonly numero: number;
    readonly de: string;
    readonly ate: string;
  },
): Promise<PublicacaoDaSemana> {
  const peloEncarregado = await bancoTem("publicacao_pelo_encarregado");
  const [eventosRes, rascunhosRes, porSalvarRes] = await Promise.all([
    supabase
      .from("dsa_eventos_da_semana")
      .select("tipo, numero, justificativa, retrato, autor_id, ocorrido_em")
      .eq("turma_id", entrada.turmaId)
      .eq("ano", entrada.ano)
      .eq("semana", entrada.numero)
      .order("ocorrido_em"),
    supabase.rpc("quantos_rascunhos_na_semana", {
      p_turma: entrada.turmaId,
      p_de: entrada.de,
      p_ate: entrada.ate,
    }),
    peloEncarregado
      ? supabase.rpc("rascunhos_por_salvar_na_semana", {
          p_turma: entrada.turmaId,
          p_ano: entrada.ano,
          p_semana: entrada.numero,
          p_de: entrada.de,
          p_ate: entrada.ate,
        })
      : null,
  ]);
  const linhas = (eventosRes.data ?? []) as {
    tipo: TipoDeEvento;
    numero: number | null;
    justificativa: string | null;
    retrato: { hoje?: string; dados?: unknown } | null;
    autor_id: string | null;
    ocorrido_em: string;
  }[];
  const autores = [
    ...new Set(linhas.map((l) => l.autor_id).filter((id): id is string => id !== null)),
  ];
  const nomes = new Map<string, string>();
  if (autores.length > 0) {
    const { data } = await supabase
      .from("usuarios")
      .select("auth_user_id, nome_exibicao, nome")
      .in("auth_user_id", autores);
    for (const u of (data ?? []) as {
      auth_user_id: string;
      nome_exibicao: string | null;
      nome: string;
    }[]) {
      nomes.set(u.auth_user_id, u.nome_exibicao ?? u.nome);
    }
  }
  return {
    eventos: linhas.map((l) => ({
      tipo: l.tipo,
      numero: l.numero,
      justificativa: l.justificativa,
      ocorridoEm: l.ocorrido_em,
      /* Bloco 22 (TC-033): o autor que o perfil não lê é «outra conta» — a versão nunca sai sem dizer que tem autor. */
      autor: l.autor_id === null ? null : (nomes.get(l.autor_id) ?? AUTOR_DESCONHECIDO),
      hoje: l.retrato?.hoje ?? null,
      dados: l.retrato?.dados ?? null,
    })),
    rascunhos: Number(rascunhosRes.data ?? 0),
    porSalvar: porSalvarRes === null ? null : Number(porSalvarRes.data ?? 0),
    erro:
      eventosRes.error !== null ||
      rascunhosRes.error !== null ||
      (porSalvarRes?.error ?? null) !== null,
  };
}

/** A versão que vale de uma turma na semana (RD-7): o retrato publicado. */
export type PublicadoDaTurma = {
  readonly turmaId: string;
  /** 0 = a original; N = a ALT N. */
  readonly numero: number;
  readonly ocorridoEm: string;
  /** O documento publicado (`DadosDoDocumento`), como o retrato o guardou. */
  readonly dados: unknown;
};

/**
 * Os DSA PUBLICADOS de uma semana, de todas as turmas que a sessão alcança (RD-7, Bloco 11): a última versão publicada
 * de cada uma — a original ou a ALT mais recente —, nunca rascunho nem salvo. A MESMA trilha e o MESMO retrato que o
 * histórico e o *Reimprimir* do DSA leem (`lerPublicacaoDaSemana`); quem escolhe a versão é `versaoVigentePorTurma`.
 * ⚠️ **A RLS RECORTA** (`registros_aula.ler` + alcance): o perfil vê o publicado das turmas que alcança.
 */
export async function lerPublicadosDaSemana(
  supabase: Cliente,
  entrada: { readonly ano: number; readonly numero: number },
): Promise<{ readonly publicados: readonly PublicadoDaTurma[]; readonly erro: boolean }> {
  const { data, error } = await supabase
    .from("dsa_eventos_da_semana")
    .select("turma_id, tipo, numero, retrato, ocorrido_em")
    .eq("ano", entrada.ano)
    .eq("semana", entrada.numero)
    .in("tipo", ["publicado", "alteracao_publicada"])
    .order("ocorrido_em");
  const linhas = (data ?? []) as {
    turma_id: string;
    tipo: string;
    numero: number | null;
    retrato: { dados?: unknown } | null;
    ocorrido_em: string;
  }[];
  const vigentes = versaoVigentePorTurma(
    linhas.map((l) => ({
      turmaId: l.turma_id,
      tipo: l.tipo,
      numero: l.numero,
      ocorridoEm: l.ocorrido_em,
      retrato: l.retrato?.dados ?? null,
    })),
  );
  return {
    publicados: vigentes
      .filter((v) => v.retrato !== null)
      .map((v) => ({
        turmaId: v.turmaId,
        numero: v.numero,
        ocorridoEm: v.ocorridoEm,
        dados: v.retrato,
      })),
    erro: error !== null,
  };
}
