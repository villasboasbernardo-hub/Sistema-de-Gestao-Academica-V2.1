/**
 * A leitura da OS de Instrutoria — spec 048, US3 (por trimestre) e US4 (por curso, ao encerrar). **Uma função só para a
 * tela e para o papel**, como a LIQ.
 *
 * ⚠️ **SÓ O EXECUTADO** (`FR-010`): `registros_aula` ativos e salvos (o rascunho do DSA não conta), nunca o previsto, e
 *    **só a categoria aula** (Q5): a AEC fica fora; TAD, TR, EI, avaliação e atividade não letiva nem moram nesta tabela.
 * ⚠️ **POR TRIMESTRE, PELA DATA DO REGISTRO** (spec 028 da v2.0), nunca pela janela da turma; cortado em hoje
 *    (`corteDoExecutado`). **POR TURMA, TODAS AS AULAS DELA.**
 * ⚠️ **TURMA CANCELADA OU ARQUIVADA FICA FORA** (spec 048, Edge Cases) — inclusive da soma de conferência.
 * ⚠️ **A DISCIPLINA VEM DO REGISTRO OU DA UNIDADE DE ENSINO**: o lançamento antigo não tem `disciplina_id` e chega pela UE.
 * ⚠️ **ERRO DE LEITURA NÃO VIRA DOCUMENTO** (`RN-DEG-01`): devolve o motivo.
 */
import { escalaDeLinhas } from "@/lib/dominio/antiguidade";
import { capacitacaoDoCadastro, temCapacitacao } from "@/lib/dominio/capacitacao-didatica";
import { periodoDoTrimestre, type Trimestre } from "@/lib/dominio/liq";
import {
  CATEGORIA_QUE_CONTA_NA_OS,
  corteDoExecutado,
  montarOs,
  type AulaDaOs,
  type CorteDoExecutado,
  type OsDeInstrutoria,
} from "@/lib/dominio/os-de-instrutoria";
import { dataParaLeitura } from "@/lib/formato/data";
import { contagemNaPrimeira, lerTodasAsPaginas } from "@/lib/supabase/paginacao";
import type { criarClienteDeServidor } from "@/lib/supabase/server";

type Cliente = Awaited<ReturnType<typeof criarClienteDeServidor>>;

export type DadosDaOs = {
  /** O recorte, para o cabeçalho: *"3º trimestre de 2026 — 01/07/2026 a 30/09/2026"* ou *"Turma CAHO 2026"*. */
  readonly recorte: string;
  /** *"parcial até DD/MM/AAAA"* quando o recorte foi cortado em hoje; senão `null`. */
  readonly parcial: string | null;
  readonly erro: string | null;
  readonly os: OsDeInstrutoria | null;
};

type LinhaDoRegistro = {
  id: string;
  data: string;
  categoria_normativa: string;
  tempos_consumidos: number | null;
  instrutor_id: string | null;
  instrutores_adicionais: string[] | null;
  turma_id: string;
  disciplina_id: string | null;
  ue: { disciplina_id: string | null } | null;
};
type LinhaDeInstrutor = {
  id: string;
  posto_graduacao: string | null;
  esp_hab_obs: string | null;
  nome_completo: string | null;
  nip: string | null;
  capacitacoes_didaticas: string[] | null;
  capacitacao_didatica_a_corrigir: string | null;
  antiguidade_declarada_num: number | null;
};

async function lerExecutado(
  supabase: Cliente,
  filtro: { readonly turmaId: string | null; readonly corte: CorteDoExecutado },
): Promise<{ readonly erro: string | null; readonly os: OsDeInstrutoria | null }> {
  const { turmaId, corte } = filtro;
  const [registrosRes, turmasRes, arquivadasRes, disciplinasRes, instrutoresRes, escalaRes] =
    await Promise.all([
      lerTodasAsPaginas((f) => {
        let consulta = supabase
          .from("registros_aula")
          .select(
            "id, data, categoria_normativa, tempos_consumidos, instrutor_id, instrutores_adicionais, turma_id, disciplina_id, ue:unidades_ensino!registros_aula_unidade_ensino_id_fkey(disciplina_id)",
            contagemNaPrimeira(f),
          )
          .eq("status", "ativo")
          .eq("salvo", true)
          /* Q5: só a categoria aula — a AEC lançada no DSA fica fora (a regra mora em `montarOs`; aqui só poupa leitura). */
          .eq("categoria_normativa", CATEGORIA_QUE_CONTA_NA_OS);
        if (turmaId) consulta = consulta.eq("turma_id", turmaId);
        if (corte.de) consulta = consulta.gte("data", corte.de);
        if (corte.ate) consulta = consulta.lte("data", corte.ate);
        return consulta.order("id").range(f.de, f.ate);
      }),
      supabase.from("turmas").select("id, codigo, status"),
      supabase.from("vw_turmas_arquivadas").select("turma_id"),
      lerTodasAsPaginas((f) =>
        supabase
          .from("disciplinas")
          .select("id, nome_disciplina", contagemNaPrimeira(f))
          .order("id")
          .range(f.de, f.ate),
      ),
      supabase
        .from("vw_instrutores")
        .select(
          "id, posto_graduacao, esp_hab_obs, nome_completo, nip, capacitacoes_didaticas, capacitacao_didatica_a_corrigir, antiguidade_declarada_num",
        )
        .order("ordem_antiguidade"),
      supabase
        .from("config_listas")
        .select("valor, ordem, ativo")
        .eq("lista", "escala_antiguidade")
        .order("ordem"),
    ]);

  const falhas = [
    registrosRes.error && "as aulas registradas",
    turmasRes.error && "as turmas",
    arquivadasRes.error && "as turmas arquivadas",
    disciplinasRes.error && "as disciplinas",
    instrutoresRes.error && "os instrutores",
    escalaRes.error && "a escala de antiguidade",
  ].filter((f): f is string => typeof f === "string");
  if (falhas.length > 0)
    return { erro: `não foi possível ler ${falhas.join(", ")} — recarregue a página`, os: null };

  const arquivadas = new Set(
    ((arquivadasRes.data ?? []) as { turma_id: string | null }[]).flatMap((a) =>
      a.turma_id ? [a.turma_id] : [],
    ),
  );
  const turmas = new Map(
    ((turmasRes.data ?? []) as { id: string; codigo: string; status: string }[])
      .filter((t) => t.status !== "cancelada" && !arquivadas.has(t.id))
      .map((t) => [t.id, { codigo: t.codigo }]),
  );
  const aulas: AulaDaOs[] = ((registrosRes.data ?? []) as LinhaDoRegistro[])
    .filter((r) => turmas.has(r.turma_id))
    .map((r) => ({
      id: r.id,
      data: r.data,
      tempos: Number(r.tempos_consumidos ?? 0),
      instrutorId: r.instrutor_id,
      adicionais: r.instrutores_adicionais ?? [],
      turmaId: r.turma_id,
      disciplinaId: r.disciplina_id ?? r.ue?.disciplina_id ?? null,
      categoria: r.categoria_normativa,
    }));

  return {
    erro: null,
    os: montarOs({
      aulas,
      turmas,
      disciplinas: new Map(
        ((disciplinasRes.data ?? []) as { id: string; nome_disciplina: string }[]).map((d) => [
          d.id,
          d.nome_disciplina,
        ]),
      ),
      instrutores: ((instrutoresRes.data ?? []) as LinhaDeInstrutor[]).map((i) => ({
        id: i.id,
        pg: i.posto_graduacao ?? "",
        especialidade: i.esp_hab_obs,
        nomeCompleto: i.nome_completo ?? "",
        nip: i.nip,
        capacitado: temCapacitacao(
          capacitacaoDoCadastro(i.capacitacoes_didaticas, i.capacitacao_didatica_a_corrigir),
        ),
        antiguidadeDeclarada: i.antiguidade_declarada_num,
      })),
      escala: escalaDeLinhas(
        (escalaRes.data ?? []).map((e) => ({
          valor: e.valor,
          ordem: Number(e.ordem),
          ativo: e.ativo !== false,
        })),
      ),
    }),
  };
}

/** US3 — a OS de um trimestre, pela data do registro, cortada em hoje. */
export async function lerOsDoTrimestre(
  supabase: Cliente,
  ano: number,
  trimestre: Trimestre,
  hoje: string,
): Promise<DadosDaOs> {
  const periodo = periodoDoTrimestre(ano, trimestre);
  const recorte = `${trimestre}º trimestre de ${ano} — de ${dataParaLeitura(periodo.inicio)} a ${dataParaLeitura(periodo.termino)}`;
  const corte = corteDoExecutado(periodo, hoje);
  if (corte === null) {
    const vazia: OsDeInstrutoria = {
      blocos: [],
      totalGeral: 0,
      temposDosRegistros: 0,
      temposSemInstrutor: 0,
    };
    return { recorte, parcial: null, erro: null, os: vazia };
  }
  const lido = await lerExecutado(supabase, { turmaId: null, corte });
  return {
    recorte,
    parcial: corte.parcialAte
      ? `trimestre em curso: parcial até ${dataParaLeitura(corte.parcialAte)}`
      : null,
    ...lido,
  };
}

/** US4 — a OS de uma turma, do início ao fim; turma não concluída vai até hoje, com o aviso. `null`: turma não achada. */
export async function lerOsDaTurma(
  supabase: Cliente,
  codigo: string,
  hoje: string,
): Promise<DadosDaOs | null> {
  const { data: turma } = await supabase
    .from("turmas")
    .select("id, codigo, status")
    .eq("codigo", codigo)
    .maybeSingle();
  if (!turma) return null;
  const corte = corteDoExecutado(null, hoje, { concluida: turma.status === "concluida" });
  if (corte === null) return null;
  const lido = await lerExecutado(supabase, { turmaId: turma.id as string, corte });
  return {
    recorte: `Turma ${turma.codigo as string}`,
    parcial: corte.parcialAte
      ? `turma em andamento: parcial até ${dataParaLeitura(corte.parcialAte)}`
      : null,
    ...lido,
  };
}
