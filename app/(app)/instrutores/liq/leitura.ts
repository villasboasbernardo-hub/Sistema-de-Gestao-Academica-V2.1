/**
 * A leitura da LIQ de um trimestre — spec 048, US1 e US2. **Uma função só para a prévia e para o papel**: a tela das
 * pendências e `/print/liq` leem o MESMO dado, pelo mesmo caminho, e não podem discordar (a lição do `D-5` do DSA).
 *
 * ⚠️ **SÓ LEITURA** (`FR-013`): nenhuma tabela nova, nada gravado. As regras moram em `lib/dominio/liq.ts`.
 * ⚠️ **QUEM FOI SELECIONADO VEM DE `turma_disciplina_instrutor`** (`FR-008`, spec 034), nunca de `instrutor_disciplina`.
 * ⚠️ **ERRO DE LEITURA NÃO VIRA DOCUMENTO** (`RN-DEG-01`): uma LIQ montada com metade do dado afirmaria que não há
 *    instrutor onde há. A função devolve o motivo, e quem chama mostra o motivo em vez do papel.
 * ⚠️ **AS TURMAS SÃO AS DO ANO E AS DO ANO ANTERIOR**: a turma de 2025 que termina em fevereiro cruza o 1º trimestre.
 */
import { escalaDeLinhas } from "@/lib/dominio/antiguidade";
import { agruparPorCursoENome } from "@/lib/dominio/habilitacao-por-curso";
import {
  cargaPrevistaNoTrimestre,
  linhasDosHabilitados,
  pendenciasDaLiq,
  periodoDoTrimestre,
  secaoDosSelecionados,
  type GrupoDosSelecionados,
  type InstrutorDaLiq,
  type LinhaDosHabilitados,
  type PendenciaDaLiq,
  type Periodo,
  type TurmaDaLiq,
  type Trimestre,
} from "@/lib/dominio/liq";
import { contagemNaPrimeira, lerTodasAsPaginas } from "@/lib/supabase/paginacao";
import type { criarClienteDeServidor } from "@/lib/supabase/server";

import { comSigla, type LinhaDeCurriculo } from "../catalogo";

type Cliente = Awaited<ReturnType<typeof criarClienteDeServidor>>;

/**
 * As chaves do Comandante em `config_parametros` (`FR-002`: *"nome e posto lidos de `config_parametros`, nunca no
 * código"*). ⚠️ Sem as linhas, o bloco de assinatura sai com o nome em branco, para preencher à mão.
 */
export const CHAVE_DO_NOME_DO_COMANDANTE = "liq.comandante_nome";
export const CHAVE_DO_POSTO_DO_COMANDANTE = "liq.comandante_posto";

export type DadosDaLiq = {
  readonly ano: number;
  readonly trimestre: Trimestre;
  readonly periodo: Periodo;
  /** O motivo de a leitura não ter vindo inteira — com ele, nada é montado. */
  readonly erro: string | null;
  readonly habilitados: readonly LinhaDosHabilitados[];
  readonly selecionados: readonly GrupoDosSelecionados[];
  readonly pendencias: readonly PendenciaDaLiq[];
  readonly comandante: { readonly nome: string; readonly posto: string };
};

type LinhaDeInstrutor = {
  id: string;
  codigo: string;
  posto_graduacao: string | null;
  esp_hab_obs: string | null;
  nome_completo: string | null;
  om: string | null;
  dep_divisao: string | null;
  data_assuncao_setor: string | null;
  formacao_principal_secundaria: string | null;
  antiguidade_declarada_num: number | null;
  status: string | null;
};
type LinhaDaTurma = {
  id: string;
  codigo: string;
  curso_id: string;
  turma: string | null;
  ano_letivo: number;
  status: string;
  data_inicio: string | null;
  data_termino: string | null;
};
type LinhaDaGrade = {
  id: string;
  turma_id: string;
  disciplina_id: string;
  previsao_inicio: string | null;
  previsao_termino: string | null;
};
type LinhaDeDesignacao = { instrutor_id: string; turma_disciplina_id: string };
type LinhaDeCarga = {
  instrutor_id: string | null;
  turma_id: string | null;
  tempos_previstos: number | null;
  previsao_inicio: string | null;
  previsao_termino: string | null;
};

export async function lerDadosDaLiq(
  supabase: Cliente,
  ano: number,
  trimestre: Trimestre,
): Promise<DadosDaLiq> {
  const periodo = periodoDoTrimestre(ano, trimestre);
  const anos = [ano - 1, ano];
  const vazio = {
    ano,
    trimestre,
    periodo,
    habilitados: [],
    selecionados: [],
    pendencias: [],
    comandante: { nome: "", posto: "" },
  };

  const [
    instrutoresRes,
    escalaRes,
    vinculosRes,
    disciplinasRes,
    cursosRes,
    curriculosRes,
    turmasRes,
    arquivadasRes,
    gradeRes,
    designacoesRes,
    cargaRes,
    parametrosRes,
  ] = await Promise.all([
    supabase
      .from("vw_instrutores")
      .select(
        "id, codigo, posto_graduacao, esp_hab_obs, nome_completo, om, dep_divisao, data_assuncao_setor, formacao_principal_secundaria, antiguidade_declarada_num, status",
      )
      .order("ordem_antiguidade"),
    supabase
      .from("config_listas")
      .select("valor, ordem, ativo")
      .eq("lista", "escala_antiguidade")
      .order("ordem"),
    lerTodasAsPaginas((f) =>
      supabase
        .from("instrutor_disciplina")
        .select("id, instrutor_id, disciplina_id", contagemNaPrimeira(f))
        .eq("status", "ativo")
        .order("id")
        .range(f.de, f.ate),
    ),
    lerTodasAsPaginas((f) =>
      supabase
        .from("disciplinas")
        .select("id, nome_disciplina, curso_id, curriculo_id, status", contagemNaPrimeira(f))
        .order("id")
        .range(f.de, f.ate),
    ),
    supabase.from("cursos").select("id, codigo, status, classificacao"),
    supabase.from("curriculos").select("id, curso_id, versao, vigente_de").eq("status", "ativo"),
    supabase
      .from("turmas")
      .select("id, codigo, curso_id, turma, ano_letivo, status, data_inicio, data_termino")
      .in("ano_letivo", anos),
    supabase.from("vw_turmas_arquivadas").select("turma_id"),
    lerTodasAsPaginas((f) =>
      supabase
        .from("turma_disciplina")
        .select(
          "id, turma_id, disciplina_id, previsao_inicio, previsao_termino, turmas!inner(ano_letivo)",
          contagemNaPrimeira(f),
        )
        .eq("status", "ativo")
        .in("turmas.ano_letivo", anos)
        .order("id")
        .range(f.de, f.ate),
    ),
    lerTodasAsPaginas((f) =>
      supabase
        .from("turma_disciplina_instrutor")
        .select(
          "id, instrutor_id, turma_disciplina_id, turma_disciplina!inner(status, turmas!inner(ano_letivo))",
          contagemNaPrimeira(f),
        )
        .eq("status", "ativo")
        .eq("turma_disciplina.status", "ativo")
        .in("turma_disciplina.turmas.ano_letivo", anos)
        .order("id")
        .range(f.de, f.ate),
    ),
    lerTodasAsPaginas((f) =>
      supabase
        .from("vw_instrutor_carga_prevista")
        .select(
          "atribuicao_id, instrutor_id, turma_id, tempos_previstos, previsao_inicio, previsao_termino",
          contagemNaPrimeira(f),
        )
        .in("ano", anos)
        .order("atribuicao_id")
        .range(f.de, f.ate),
    ),
    supabase
      .from("config_parametros")
      .select("chave, valor")
      .in("chave", [CHAVE_DO_NOME_DO_COMANDANTE, CHAVE_DO_POSTO_DO_COMANDANTE]),
  ]);

  const falhas = [
    instrutoresRes.error && "os instrutores",
    escalaRes.error && "a escala de antiguidade",
    vinculosRes.error && "as habilitações",
    disciplinasRes.error && "as disciplinas",
    cursosRes.error && "os cursos",
    curriculosRes.error && "os currículos",
    turmasRes.error && "as turmas",
    arquivadasRes.error && "as turmas arquivadas",
    gradeRes.error && "os períodos das disciplinas",
    designacoesRes.error && "os instrutores selecionados",
    cargaRes.error && "a carga prevista",
  ].filter((f): f is string => typeof f === "string");
  if (falhas.length > 0) {
    return { ...vazio, erro: `não foi possível ler ${falhas.join(", ")} — recarregue a página` };
  }

  const escala = escalaDeLinhas(
    (escalaRes.data ?? []).map((e) => ({
      valor: e.valor,
      ordem: Number(e.ordem),
      ativo: e.ativo !== false,
    })),
  );
  const instrutores: InstrutorDaLiq[] = ((instrutoresRes.data ?? []) as LinhaDeInstrutor[]).map(
    (i) => ({
      id: i.id,
      codigo: i.codigo,
      pg: i.posto_graduacao ?? "",
      especialidade: i.esp_hab_obs,
      nomeCompleto: i.nome_completo ?? "",
      om: i.om,
      depDivisao: i.dep_divisao,
      assuncao: i.data_assuncao_setor,
      formacao: i.formacao_principal_secundaria,
      antiguidadeDeclarada: i.antiguidade_declarada_num,
      ativo: i.status === "ativo",
    }),
  );

  /* As habilitações agrupadas por curso e nome UMA vez (spec 043), e distribuídas por instrutor na ordem dos grupos. */
  const disciplinas = (disciplinasRes.data ?? []) as {
    id: string;
    nome_disciplina: string;
    curso_id: string;
    curriculo_id: string | null;
    status: string;
  }[];
  const cursos = (cursosRes.data ?? []) as {
    id: string;
    codigo: string;
    status: string | null;
    classificacao: string | null;
  }[];
  const grupos = agruparPorCursoENome(
    comSigla(disciplinas, cursos, (curriculosRes.data ?? []) as LinhaDeCurriculo[]),
  );
  const grupoDaVersao = new Map<string, number>();
  grupos.forEach((g, n) => g.versoes.forEach((v) => grupoDaVersao.set(v.id, n)));
  const gruposPorInstrutor = new Map<string, Set<number>>();
  for (const v of (vinculosRes.data ?? []) as {
    instrutor_id: string;
    disciplina_id: string | null;
  }[]) {
    const n = v.disciplina_id ? grupoDaVersao.get(v.disciplina_id) : undefined;
    if (n === undefined) continue;
    gruposPorInstrutor.set(
      v.instrutor_id,
      (gruposPorInstrutor.get(v.instrutor_id) ?? new Set()).add(n),
    );
  }
  const habilitadas = new Map(
    [...gruposPorInstrutor].map(([id, ns]) => [
      id,
      grupos.flatMap((g, n) => (ns.has(n) ? [`${g.nome} (${g.sigla})`] : [])),
    ]),
  );

  const arquivadas = new Set(
    ((arquivadasRes.data ?? []) as { turma_id: string | null }[]).flatMap((a) =>
      a.turma_id ? [a.turma_id] : [],
    ),
  );
  const cursoPorId = new Map(cursos.map((c) => [c.id, c]));
  const turmas: TurmaDaLiq[] = ((turmasRes.data ?? []) as LinhaDaTurma[]).map((t) => ({
    id: t.id,
    codigo: t.codigo,
    cursoCodigo: cursoPorId.get(t.curso_id)?.codigo ?? t.codigo,
    cursoClassificacao: cursoPorId.get(t.curso_id)?.classificacao ?? null,
    rotulo: t.turma,
    ano: t.ano_letivo,
    status: t.status,
    arquivada: arquivadas.has(t.id),
    inicio: t.data_inicio,
    termino: t.data_termino,
  }));
  const turmasQueContam = new Set(
    turmas.filter((t) => t.status !== "cancelada").map((t) => t.id), // a arquivada conta (FX-103)
  );
  const nomeDaDisciplina = new Map(disciplinas.map((d) => [d.id, d.nome_disciplina]));
  const linhas = ((gradeRes.data ?? []) as LinhaDaGrade[]).map((l) => ({
    id: l.id,
    turmaId: l.turma_id,
    disciplina: nomeDaDisciplina.get(l.disciplina_id) ?? "",
    inicio: l.previsao_inicio,
    termino: l.previsao_termino,
  }));
  const designacoes = ((designacoesRes.data ?? []) as LinhaDeDesignacao[]).map((d) => ({
    linhaId: d.turma_disciplina_id,
    instrutorId: d.instrutor_id,
  }));

  const carga = cargaPrevistaNoTrimestre(
    ((cargaRes.data ?? []) as LinhaDeCarga[]).flatMap((c) =>
      c.instrutor_id && c.turma_id && turmasQueContam.has(c.turma_id)
        ? [
            {
              instrutorId: c.instrutor_id,
              tempos: Number(c.tempos_previstos ?? 0),
              inicio: c.previsao_inicio,
              termino: c.previsao_termino,
            },
          ]
        : [],
    ),
    periodo,
  );

  const parametro = (chave: string) =>
    ((parametrosRes.data ?? []) as { chave: string; valor: string | null }[])
      .find((p) => p.chave === chave)
      ?.valor?.trim() ?? "";

  return {
    ...vazio,
    erro: null,
    habilitados: linhasDosHabilitados({
      instrutores,
      habilitadas,
      carga,
      escala,
      referencia: periodo.inicio,
    }),
    selecionados: secaoDosSelecionados({
      turmas,
      linhas,
      designacoes,
      instrutores,
      escala,
      periodo,
    }),
    pendencias: pendenciasDaLiq({ turmas, linhas, designacoes, periodo }),
    comandante: {
      nome: parametro(CHAVE_DO_NOME_DO_COMANDANTE),
      posto: parametro(CHAVE_DO_POSTO_DO_COMANDANTE),
    },
  };
}
