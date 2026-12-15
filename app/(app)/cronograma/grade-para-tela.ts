/**
 * O que a grade do servidor vira para a tela — por modo (spec 035). Módulo PURO, sem `"use client"`: é chamado pelo
 * Server Component da visão e pela impressão, e importado pela folha de cliente para o recálculo local.
 *
 * ⚠️ Ele nasceu dentro de `GradeDoCronograma.tsx` e o build passou — mas em execução o Next recusou: *"Attempted to call
 *    paraTela() from the server but paraTela is on the client"*. Função exportada de arquivo `"use client"` é referência de
 *    cliente, não função (gotcha 1): o que o servidor chama mora em arquivo sem o marcador.
 */
import type { CelulaComparada } from "@/lib/dominio/cronograma/comparacao";
import type { GradePorTurma } from "@/lib/dominio/cronograma/grade";
import type { SemanaDaGrade } from "@/lib/dominio/cronograma/semanas";
import type { PapelDaCelula } from "@/lib/dominio/cronograma/tipos";

export type CelulaDaTela = {
  readonly texto: string;
  readonly papel: PapelDaCelula;
  readonly rotuloEspecial: string | null;
  /** Só na comparação. */
  readonly comparada?: CelulaComparada;
};

export type LinhaDaTela = {
  readonly chave: string;
  readonly tipo: string;
  readonly nivel: 0 | 1;
  readonly sigla: string | null;
  readonly rotulo: string;
  readonly instrutor: string | null;
  readonly aDefinir: boolean;
  readonly celulas: readonly CelulaDaTela[];
  readonly chPrevista: number | null;
  readonly distribuida: number | null;
  readonly situacao: string | null;
  readonly restante: number | null;
  /** A CH executada até hoje e o saldo (só na comparação). */
  readonly executadaAteHoje?: number;
  readonly saldo?: number | null;
  readonly editavel: boolean;
  readonly ehTotal: boolean;
};

export type GradeParaTela = {
  readonly semanas: readonly SemanaDaGrade[];
  readonly linhas: readonly LinhaDaTela[];
  readonly legenda: readonly { readonly papel: PapelDaCelula; readonly texto: string }[];
};

export type ComparacaoDaGrade = ReadonlyMap<
  string,
  {
    readonly celulas: readonly CelulaComparada[];
    readonly executadaAteHoje: number;
    readonly saldo: number | null;
  }
>;

export function paraTela(
  grade: GradePorTurma,
  instrutorDaLinha: (chave: string) => string | null,
  comparacao?: ComparacaoDaGrade,
): GradeParaTela {
  return {
    semanas: grade.semanas,
    legenda: grade.legenda,
    linhas: grade.linhas.map((l) => {
      const comparada = comparacao?.get(l.chave);
      return {
        chave: l.chave,
        tipo: l.tipo,
        nivel: l.nivel,
        sigla: l.sigla,
        rotulo: l.rotulo,
        instrutor: instrutorDaLinha(l.chave),
        /* «a definir» é do Previsto: no Executado a coluna diz quem deu, designado ou não (spec 039, TC-008). */
        aDefinir: l.aDefinir && instrutorDaLinha(l.chave) === null,
        celulas: l.celulas.map((c, i) => {
          const comp = comparada?.celulas[i];
          return {
            texto: comp ? comp.texto : c.ta === null ? "" : String(c.ta),
            papel: comp
              ? comp.tom === "atencao"
                ? "total_nao_fecha"
                : c.papel === "vazia" && comp.texto === ""
                  ? "vazia"
                  : c.papel
              : c.papel,
            rotuloEspecial: c.texto,
            ...(comp ? { comparada: comp } : {}),
          };
        }),
        chPrevista: l.chPrevista,
        distribuida: l.tipo === "meta" ? null : l.distribuida,
        situacao: l.situacao,
        restante: l.restante,
        ...(comparada
          ? { executadaAteHoje: comparada.executadaAteHoje, saldo: comparada.saldo }
          : {}),
        editavel: l.editavel,
        ehTotal: l.tipo === "total" || l.tipo === "meta",
      };
    }),
  };
}
