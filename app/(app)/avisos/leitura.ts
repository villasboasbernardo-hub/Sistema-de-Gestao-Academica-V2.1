/**
 * A central de avisos — **a leitura** (spec 022, Bloco 7, FR-004; D-8 e D-9) — servidor.
 *
 * ⚠️ **AS MESMAS LEITURAS DOS QUADROS QUE SAÍRAM DAS PÁGINAS**, numa rodada só (`Promise.all`, nenhuma por linha): as do
 *    curso, do Início, de `/turmas`, da ficha da turma, de `/instrutores` e da ficha do instrutor. Os predicados são os
 *    de sempre, e a tabela da §6 da spec é `montarAvisos`.
 * ⚠️ **O ALCANCE É O DA PESSOA** (D-8): a RLS recorta cada leitura, e nenhum filtro de tela entra — cursos em oferta;
 *    turmas não arquivadas (a arquivada trava a edição, D-COR-5, e o aviso dela não teria onde se resolver); a carga, o
 *    andamento e a vista pelas regras do Início; o conflito da semana de hoje; instrutores ativos (a ficha do inativo
 *    não mostrava alerta, CHK019).
 * ⚠️ **"NÃO PUDE LER" É DITO, NUNCA ZERO** (gotcha 4): a leitura que falha entra em `naoLidos`, com o módulo, e a página
 *    diz que não pôde ler — o que falhou não vira "nenhum aviso".
 */
import {
  lerApoinstDasTurmas,
  lerPalestrasDasTurmas,
  type TurmaDoPlanejado,
} from "../atividades/leitura-do-planejado";
import { lerContagemPresencial } from "../turmas/contagem-presencial";
import { lerRegimesDasSemanas } from "../turmas/regimes-das-semanas";
import { lerDiasBloqueadosAFrente } from "../turmas/dias-bloqueados";
import { COLUNAS_DA_ABRANGENCIA, linhasComAbrangencia } from "@/lib/calendario/abrangencia";
import type { FaixaDoRegime } from "@/lib/dominio/carga-horaria";
import { alertaDeFaixaLigado, CHAVE_DO_ALERTA_DE_FAIXA } from "@/lib/dominio/alerta-de-faixa";
import { diasBloqueadosComLancamento } from "@/lib/dominio/calendario";
import { idsArquivados } from "@/lib/dominio/arquivamento-da-turma";
import { avisosDeAtividades, type TurmaParaAviso } from "@/lib/dominio/atividades/avisos";
import { avisosDoDsa, type AvisosDoDsa, type EventoDaTurma } from "@/lib/dominio/dsa/avisos-do-dsa";
import { lerSemanasAPublicar } from "../turmas/semanas-a-publicar";
import { ehEadPuro } from "@/lib/dominio/dsa/ead-puro";
import type { TipoDeEvento } from "@/lib/dominio/dsa/publicacao";
import { STATUS_DE_AVALIACAO_VIVA } from "@/lib/dominio/avaliacao-viva";
import { alertasDeVista } from "@/lib/dominio/avaliacoes/alertas-de-vista";
import { naturezaPeloTipo } from "@/lib/dominio/avaliacoes/quadro-da-turma";
import { exigeVista, instrumentoDaVista } from "@/lib/dominio/avaliacoes/vista-obrigatoria";
import { AVISOS_INICIAIS, avisosDoCadastro } from "@/lib/dominio/avisos-cadastro-instrutor";
import { avisosDaTurma } from "@/lib/dominio/avisos-da-turma";
import { avisosDoCurso } from "@/lib/dominio/avisos-do-curso";
import type { Aviso, ModuloDeAviso } from "@/lib/dominio/avisos/central";
import { alertaSemCapacitacao } from "@/lib/dominio/alertas-instrutor";
import { avisosAntecipados } from "@/lib/dominio/avisos/antecipados";
import {
  alertaDeDisciplinasAFrente,
  alertaDeDisciplinasAtrasadas,
  resumoAcimaDaFaixa,
  type DisciplinaDoInstrutor,
} from "@/lib/dominio/avisos/carga-do-instrutor";
import { turmaAvisa, turmaEmOferta } from "@/lib/dominio/avisos/vigencia";
import { capacitacaoDoCadastro } from "@/lib/dominio/capacitacao-didatica";
import { cargaPorSemana, janelaDaCarga } from "@/lib/dominio/carga-semanal";
import { curriculoVigenteEm, type CurriculoParaVigencia } from "@/lib/dominio/curriculos";
import { mediaSemanalDaAtribuicao } from "@/lib/dominio/media-semanal";
import { nomeEmTexto } from "@/lib/dominio/nome-instrutor";
import {
  painelDeTurmas,
  semanaDoPainel,
  type AvisoDeTurma,
  type OcupacaoDoPainel,
} from "@/lib/dominio/painel-de-turmas";
import type { criarClienteDeServidor } from "@/lib/supabase/server";
import { contagemNaPrimeira, lerTodasAsPaginas } from "@/lib/supabase/paginacao";

import {
  montarPanorama,
  type CargaDaTurma,
  type CursoDoRecorte,
  type RegimeDoCursoNoBanco,
  type TurmaDoPanorama,
} from "../inicio/panorama";
import {
  COLUNAS_DA_CONFORMIDADE,
  tetosExcedidos,
  type LinhaDaConformidade,
  type LinhaDoPrevisto,
} from "../turmas/tetos-excedidos";
import { montarAvisos, type EntradaDaCentral } from "./montar";

type Cliente = Awaited<ReturnType<typeof criarClienteDeServidor>>;

/** O período da turma embutido na leitura da prevista (spec 029, item 4, `FR-004`). */
type PeriodoEmbutido = {
  readonly data_inicio: string | null;
  readonly data_termino: string | null;
} | null;

export type LeituraDosAvisos = {
  readonly avisos: readonly Aviso[];
  /** Os módulos com alguma leitura que falhou — a página diz "não pude ler", nunca "nenhum aviso". */
  readonly naoLidos: readonly ModuloDeAviso[];
};

type CurriculoDoCurso = CurriculoParaVigencia & {
  readonly proposito: string | null;
  readonly duracao_semanas: number | null;
};

type CursoLido = {
  readonly id: string;
  readonly codigo: string;
  readonly classificacao: string;
  readonly modalidade: string;
  readonly limite_turmas_ano: number | null;
  readonly status: string;
  readonly curriculos: readonly CurriculoDoCurso[] | null;
};

type TurmaLida = TurmaDoPanorama & {
  readonly codigo: string;
  readonly status: string;
  readonly curso_id: string;
  readonly ano_letivo: number;
  readonly data_inicio: string | null;
  readonly sala_alocada: string | null;
  readonly alunos: number | null;
  /** Bloco 18 (RA-3): o currículo DA TURMA, de onde vêm as AEC previstas que ela herda. */
  readonly curriculo_id: string | null;
  readonly curriculo: { readonly duracao_semanas: number | null } | null;
  /** Bloco 22 (TC-034): a etapa presencial da semipresencial — o DSA só existe nela (D-DSA-2 da spec 013). */
  readonly inicio_etapa_presencial?: string | null;
  readonly termino_etapa_presencial?: string | null;
};

/** Bloco 30 (item 10): só a turma do ano vigente avisa (`turmaAvisa`). */
const avisa = (t: TurmaLida, arquivadas: ReadonlySet<string>, hoje: string): boolean =>
  turmaAvisa(
    {
      ano: Number(t.ano_letivo),
      status: t.status,
      dataTermino: t.data_termino ?? null,
      arquivada: arquivadas.has(t.id),
    },
    hoje,
  );

type AvaliacaoLida = {
  id: string;
  tipo_avaliacao: string | null;
  data_avaliacao: string | null;
  status: string;
  avaliacao_curriculo_id: string | null;
  turma: { codigo: string } | null;
  disciplina: { cod_disciplina: string } | null;
  item: { status: string; instrumento: { valor: string | null; metadados: unknown } | null } | null;
  instrumento: { valor: string | null; metadados: unknown } | null;
  vistas_de_avaliacao: { data: string; status: string }[];
  sessoes_de_aplicacao: { data: string; status: string }[] | null;
};

type LinhaDaTurmaLida = {
  readonly id: string;
  readonly turma_id: string;
  readonly previsao_inicio: string | null;
  readonly disciplina: {
    readonly id: string;
    readonly cod_disciplina: string | null;
    readonly codigo: string;
    readonly carga_horaria_tempos: number | null;
  } | null;
};

type OcupacaoLida = {
  turma_id: string | null;
  origem: string | null;
  fato_id: string | null;
  sessao_id: string | null;
  data: string;
  ta_inicial: number;
  ta_final: number;
  instrutor_id: string | null;
  fiscal_id: string | null;
  local: string | null;
};

const COLUNAS_DOS_INSTRUTORES =
  "id, codigo, posto_graduacao, esp_hab_obs, nome_completo, nome_guerra, categoria, om, nip, capacitacoes_didaticas, capacitacao_didatica_a_corrigir, data_inicio_docencia_ciaara, ordem_antiguidade";

/**
 * Spec 023 (FR-013, D-15): os dias do calendário do ano bloqueados com lançamento — só para quem tem
 * `calendario.editar`, que é quem os resolve (quem chama diz, por `comCalendario`). `null` quando a leitura falhou.
 * ⚠️ A permissão chega por parâmetro: esta leitura não conhece a sessão (é chamada também por teste sem servidor).
 */
async function lerAvisosDoCalendario(
  supabase: Cliente,
  ano: number,
  comCalendario: boolean,
): Promise<EntradaDaCentral["calendario"] | null> {
  if (!comCalendario) return [];
  const linhasRes = await supabase
    .from("feriados")
    .select(`codigo, data, descricao, ${COLUNAS_DA_ABRANGENCIA}`)
    .eq("impacto", "dia_inteiro")
    .eq("status", "ativo")
    .gte("data", `${ano}-01-01`)
    .lte("data", `${ano}-12-31`);
  if (linhasRes.error) return null;
  const linhas = linhasComAbrangencia<{ codigo: string; data: string; descricao: string }>(
    linhasRes.data,
  );
  if (linhas.length === 0) return [];
  const ocupacaoRes = await supabase
    .from("vw_ocupacao_ta")
    .select("data, turma_id")
    .in("data", [...new Set(linhas.map((l) => l.data))]);
  if (ocupacaoRes.error) return null;
  return diasBloqueadosComLancamento(
    linhas,
    (ocupacaoRes.data ?? []) as { data: string; turma_id: string | null }[],
  );
}

/** O que a leitura das atividades entrega à montagem — `null` quando alguma leitura falhou. */
type AtividadesLidas = {
  readonly turmas: readonly TurmaParaAviso[];
  readonly obrigatoriasPendentes: ReadonlyMap<
    string,
    readonly { readonly codigo: string; readonly nome: string }[]
  >;
  readonly apoinstAtrasadas: ReadonlyMap<
    string,
    readonly { readonly codigo: string; readonly nome: string; readonly fimPrevisto: string }[]
  >;
};

/**
 * Bloco 18 (spec 033, RA-8, FR-009.1): as AEC previstas e a APOINST das turmas ATIVAS do alcance — sem a arquivada e sem
 * a EAD pura (RT-8; a EAD não tem DSA) —, pelo leitor ÚNICO do planejado (`leitura-do-planejado.ts`), com o cliente da
 * sessão. O veredito (cumprida, atrasada) é das funções puras de `lib/dominio/atividades/`, que o leitor já aplicou.
 *
 * ⚠️ **ENCADEADA NAS PROMESSAS DAS TURMAS**, que a rodada grande também espera: as duas leituras dependem dos ids e do
 *    currículo de cada turma, e começam assim que eles chegam, em paralelo com o resto — nenhuma rodada a mais no fim.
 * ⚠️ **"NÃO LI" É `null`** (gotcha 4): a turma que não pôde ser lida não vira "nenhuma AEC pendente".
 */
async function lerAtividadesDosAvisos(
  supabase: Cliente,
  hoje: string,
  turmasPromessa: PromiseLike<{ readonly data: unknown; readonly error: unknown }>,
  arquivadasPromessa: PromiseLike<{ readonly data: unknown; readonly error: unknown }>,
): Promise<AtividadesLidas | null> {
  const [turmasRes, arquivadasRes] = await Promise.all([turmasPromessa, arquivadasPromessa]);
  if (turmasRes.error || arquivadasRes.error) return null;
  const arquivadas = idsArquivados((arquivadasRes.data ?? []) as { turma_id: string | null }[]);
  const ativas = ((turmasRes.data ?? []) as TurmaLida[]).filter(
    (t) => t.status === "ativa" && avisa(t, arquivadas, hoje) && !ehEadPuro(t.modalidade),
  );
  if (ativas.length === 0) {
    return { turmas: [], obrigatoriasPendentes: new Map(), apoinstAtrasadas: new Map() };
  }
  const doPlanejado: TurmaDoPlanejado[] = ativas.map((t) => ({
    id: t.id,
    codigo: t.codigo,
    curriculoId: t.curriculo_id ?? null,
  }));
  const [palestras, apoinst] = await Promise.all([
    lerPalestrasDasTurmas(doPlanejado, supabase),
    lerApoinstDasTurmas(doPlanejado, hoje, supabase),
  ]);
  if (palestras.erro !== null || apoinst.erro !== null) return null;

  const obrigatoriasPendentes = new Map<string, { codigo: string; nome: string }[]>();
  for (const [turmaId, quadro] of palestras.quadros) {
    obrigatoriasPendentes.set(
      turmaId,
      quadro.obrigatoriasPendentes.map((p) => ({ codigo: p.codigo, nome: p.nome })),
    );
  }
  const apoinstAtrasadas = new Map<
    string,
    { codigo: string; nome: string; fimPrevisto: string }[]
  >();
  for (const linha of apoinst.quadro.linhas) {
    /* A desativada aparece na lista da tela, mas não conta — nem no aviso. */
    if (!linha.ativa || linha.situacao !== "atrasada") continue;
    apoinstAtrasadas.set(linha.turmaId, [
      ...(apoinstAtrasadas.get(linha.turmaId) ?? []),
      { codigo: linha.codigo, nome: linha.nome, fimPrevisto: linha.fimPrevisto },
    ]);
  }
  return {
    turmas: ativas.map((t) => ({
      id: t.id,
      codigo: t.codigo,
      termino: t.data_termino ?? null,
      ativa: true,
      arquivada: false,
      eadPura: false,
    })),
    obrigatoriasPendentes,
    apoinstAtrasadas,
  };
}

/**
 * Bloco 22 (spec 038, TC-034): a trilha de publicação do DSA das turmas ATIVAS do alcance — sem a arquivada e sem a EAD
 * pura (não tem DSA) —, do ano de hoje e do anterior (a última semana encerrada pode ser do ano ISO passado). O veredito
 * é de `avisosDoDsa`. ⚠️ **"NÃO LI" É `null`** (gotcha 4): a trilha que não veio não vira "tudo publicado".
 */
async function lerDsaDosAvisos(
  supabase: Cliente,
  hoje: string,
  turmasPromessa: PromiseLike<{ readonly data: unknown; readonly error: unknown }>,
  arquivadasPromessa: PromiseLike<{ readonly data: unknown; readonly error: unknown }>,
): Promise<AvisosDoDsa | null> {
  const [turmasRes, arquivadasRes] = await Promise.all([turmasPromessa, arquivadasPromessa]);
  if (turmasRes.error || arquivadasRes.error) return null;
  const arquivadas = idsArquivados((arquivadasRes.data ?? []) as { turma_id: string | null }[]);
  const ativas = ((turmasRes.data ?? []) as TurmaLida[]).filter(
    (t) => t.status === "ativa" && avisa(t, arquivadas, hoje) && !ehEadPuro(t.modalidade),
  );
  if (ativas.length === 0) return { encerradasSemPublicar: [], emAlteracao: [] };
  const ano = Number(hoje.slice(0, 4));
  const eventos = await lerTodasAsPaginas((f) =>
    supabase
      .from("dsa_eventos_da_semana")
      .select("turma_id, ano, semana, tipo, ocorrido_em", contagemNaPrimeira(f))
      .in(
        "turma_id",
        ativas.map((t) => t.id),
      )
      .gte("ano", ano - 1)
      .order("ocorrido_em")
      .order("id")
      .range(f.de, f.ate),
  );
  if (eventos.error !== null) return null;
  const linhas = (eventos.data ?? []) as {
    turma_id: string;
    ano: number;
    semana: number;
    tipo: TipoDeEvento;
    ocorrido_em: string;
  }[];
  const codigoDe = new Map(ativas.map((t) => [t.id, t.codigo] as const));
  return avisosDoDsa(
    ativas.map((t) => ({
      codigo: t.codigo,
      inicio: t.data_inicio,
      termino: t.data_termino ?? null,
      inicioEtapaPresencial: t.inicio_etapa_presencial ?? null,
      terminoEtapaPresencial: t.termino_etapa_presencial ?? null,
      duracaoSemanasDoCurso: t.curriculo?.duracao_semanas ?? null,
    })),
    linhas.flatMap((e): EventoDaTurma[] => {
      const turmaCodigo = codigoDe.get(e.turma_id);
      return turmaCodigo === undefined
        ? []
        : [{ turmaCodigo, ano: e.ano, semana: e.semana, tipo: e.tipo, ocorridoEm: e.ocorrido_em }];
    }),
    hoje,
  );
}

/**
 * Bloco 30 (item 10): as disciplinas de cada instrutor nas turmas em oferta, com a execução só das turmas que têm disciplina
 * de fim previsto vencido — as outras não podem estar atrasadas, e não se lê o que não muda a resposta.
 */
async function disciplinasPorInstrutor(
  supabase: Cliente,
  entrada: {
    readonly atribuicoes: readonly {
      readonly instrutor_id: string;
      readonly turma_id: string;
      readonly disciplina_id: string;
      readonly previsao_termino: string | null;
    }[];
    readonly turmas: readonly TurmaLida[];
    readonly linhas: readonly LinhaDaTurmaLida[];
    readonly hoje: string;
  },
): Promise<ReadonlyMap<string, readonly DisciplinaDoInstrutor[]>> {
  const turmaDe = new Map(entrada.turmas.map((t) => [t.id, t] as const));
  const disciplinaDe = new Map(
    entrada.linhas.flatMap((l) => (l.disciplina ? [[l.disciplina.id, l.disciplina] as const] : [])),
  );
  const vencidas = [
    ...new Set(
      entrada.atribuicoes
        .filter((a) => a.previsao_termino !== null && a.previsao_termino < entrada.hoje)
        .map((a) => a.turma_id)
        .filter((id) => turmaDe.has(id)),
    ),
  ];
  const execucoes = await Promise.all(
    vencidas.map((id) =>
      supabase.rpc("execucao_por_disciplina_ate", { p_ate: entrada.hoje, p_turma_id: id }),
    ),
  );
  const executado = new Map<string, number>();
  const lidas = new Set<string>();
  execucoes.forEach((r, n) => {
    const turmaId = vencidas[n];
    if (r.error || turmaId === undefined) return;
    lidas.add(turmaId);
    for (const e of r.data ?? []) {
      executado.set(`${turmaId}:${e.disciplina_id}`, Number(e.ta_executados ?? 0));
    }
  });

  const porInstrutor = new Map<string, DisciplinaDoInstrutor[]>();
  for (const a of entrada.atribuicoes) {
    const turma = turmaDe.get(a.turma_id);
    const disciplina = disciplinaDe.get(a.disciplina_id);
    if (!turma || !disciplina) continue;
    const lista = porInstrutor.get(a.instrutor_id) ?? [];
    lista.push({
      turmaCodigo: turma.codigo,
      codigo: disciplina.cod_disciplina ?? disciplina.codigo,
      termino: a.previsao_termino ?? turma.data_termino ?? null,
      prevista: Number(disciplina.carga_horaria_tempos ?? 0),
      executada: lidas.has(a.turma_id)
        ? (executado.get(`${a.turma_id}:${a.disciplina_id}`) ?? 0)
        : null,
    });
    porInstrutor.set(a.instrutor_id, lista);
  }
  return porInstrutor;
}

export async function lerAvisos(
  supabase: Cliente,
  hoje: string,
  /** Spec 023: a pessoa tem `calendario.editar` — só então entram os avisos do calendário. */
  comCalendario = false,
  /** Spec 046 (item 7): a pessoa publica o DSA — só então entram as semanas que esperam publicação. */
  publicaODsa = false,
): Promise<LeituraDosAvisos> {
  const ano = Number(hoje.slice(0, 4));
  /* Começa já, em paralelo com a leitura grande (nenhum `await` em laço). */
  const calendarioPromessa = lerAvisosDoCalendario(supabase, ano, comCalendario);
  const semana = semanaDoPainel(hoje);
  /*
   * Bloco 18 (RA-8): as turmas e as arquivadas viram promessas antes da rodada grande, porque as atividades as esperam
   * também — `Promise.resolve` dispara cada consulta UMA vez (o construtor do PostgREST consulta a cada `then`).
   */
  const turmasPromessa = Promise.resolve(
    supabase
      .from("turmas")
      .select(
        "id, codigo, status, curso_id, ano_letivo, data_inicio, data_termino, inicio_etapa_presencial, termino_etapa_presencial, modalidade, sala_alocada, alunos, curriculo_id, regime:regimes_de_horario!turmas_regime_do_proprio_curso_fk(regime_tempos), curriculo:curriculos!turmas_curriculo_do_proprio_curso_fk(duracao_semanas)",
      ),
  );
  const arquivadasPromessa = Promise.resolve(
    supabase.from("vw_turmas_arquivadas").select("turma_id"),
  );
  const atividadesPromessa = lerAtividadesDosAvisos(
    supabase,
    hoje,
    turmasPromessa,
    arquivadasPromessa,
  );
  /* Bloco 22 (TC-034): a trilha do DSA, também encadeada nas turmas — em paralelo com a rodada grande. */
  const dsaPromessa = lerDsaDosAvisos(supabase, hoje, turmasPromessa, arquivadasPromessa);
  const aPublicarPromessa = publicaODsa ? lerSemanasAPublicar(supabase, hoje) : Promise.resolve([]);

  const [
    cursosRes,
    turmasRes,
    arquivadasRes,
    cargasRes,
    executadaRes,
    regimesRes,
    feriadosRes,
    conformidadeRes,
    previstosRes,
    avaliacoesRes,
    parametrosDaVistaRes,
    linhasRes,
    comInstrutorRes,
    ocupacaoRes,
    instrutoresRes,
    cargaAnualRes,
    previstaRes,
    presenciais,
    semanasDasTurmas,
    diasBloqueados,
    atividadesLidas,
  ] = await Promise.all([
    supabase
      .from("cursos")
      .select(
        "id, codigo, classificacao, modalidade, limite_turmas_ano, status, curriculos:curriculos!curriculos_curso_id_fkey(versao, vigente_de, status, arquivado_em, proposito, duracao_semanas)",
      ),
    turmasPromessa,
    arquivadasPromessa,
    supabase
      .from("vw_carga_horaria_turma")
      .select(
        "turma_id, turma_codigo, curso_id, curso_codigo, nome_curso, ano_letivo, status_turma, chr_curricular",
      ),
    supabase.rpc("chd_da_turma_ate", { p_ate: hoje }),
    supabase
      .from("vw_cursos_regime_vigente")
      .select("curso_id, regime_padrao_tempos, limite_diario_ead_horas"),
    supabase
      .from("feriados")
      /* Spec 023 (D-4): com as turmas escolhidas, para cada turma descontar só o que a alcança. */
      .select(`data, ${COLUNAS_DA_ABRANGENCIA}`)
      .eq("impacto", "dia_inteiro")
      .eq("status", "ativo")
      .gte("data", hoje),
    supabase.from("vw_conformidade_tetos").select(COLUNAS_DA_CONFORMIDADE),
    supabase
      .from("previstos_proens_turma")
      .select("turma_id, categoria, tempos_previstos")
      .eq("status", "ativo"),
    supabase
      .from("avaliacoes")
      .select(
        "id, tipo_avaliacao, data_avaliacao, status, avaliacao_curriculo_id, turma:turmas!avaliacoes_turma_id_fkey(codigo), disciplina:disciplinas!avaliacoes_disciplina_id_fkey(cod_disciplina), item:avaliacoes_curriculo!avaliacoes_item_da_disciplina(status, instrumento:config_listas!avaliacoes_curriculo_instrumento_id_fkey(valor, metadados)), instrumento:config_listas!avaliacoes_instrumento_id_fkey(valor, metadados), vistas_de_avaliacao(data, status), sessoes_de_aplicacao!sessoes_de_aplicacao_avaliacao_id_fkey(data, status)",
      )
      .in("status", [...STATUS_DE_AVALIACAO_VIVA])
      /* Spec 024 (RP-8): os avisos contam só o salvo — a prova e as sessões dela. */
      .eq("salvo", true)
      .eq("vistas_de_avaliacao.salvo", true)
      .eq("sessoes_de_aplicacao.salvo", true)
      .lte("data_avaliacao", hoje),
    supabase
      .from("config_parametros")
      .select("chave, valor")
      /* Bloco 18 (RA-8, regra 8): as semanas de antecedência do aviso da AEC obrigatória vêm na mesma leitura. */
      .in("chave", [
        "avaliacao.prazo_vista_dias",
        "avaliacao.vence_em_breve_dias",
        "atividades.aviso_aec_semanas",
        /* Spec 044 (item 1): o alerta de faixa semanal, que nasce desligado. */
        CHAVE_DO_ALERTA_DE_FAIXA,
        /* Spec 046 (item 10): a antecedência dos avisos do topo e o limite de disciplinas à frente. */
        "avisos.antecedencia_dias",
        "instrutores.aviso_disciplinas_a_frente",
      ])
      .eq("status", "ativo"),
    lerTodasAsPaginas((f) =>
      supabase
        .from("turma_disciplina")
        .select(
          "id, turma_id, previsao_inicio, disciplina:disciplinas!turma_disciplina_disciplina_id_fkey(id, cod_disciplina, codigo, carga_horaria_tempos)",
          contagemNaPrimeira(f),
        )
        .eq("status", "ativo")
        .order("id")
        .range(f.de, f.ate),
    ),
    lerTodasAsPaginas((f) =>
      supabase
        .from("turma_disciplina_instrutor")
        .select("turma_disciplina_id", contagemNaPrimeira(f))
        .eq("status", "ativo")
        .order("turma_disciplina_id")
        .range(f.de, f.ate),
    ),
    supabase.rpc("ocupacao_para_conflitos", { p_de: semana.de, p_ate: semana.ate }),
    supabase
      .from("vw_instrutores")
      .select(COLUNAS_DOS_INSTRUTORES)
      .eq("status", "ativo")
      .order("ordem_antiguidade"),
    supabase
      .from("vw_instrutor_carga_anual")
      .select("instrutor_id, ano, faixa_semanal_min, faixa_semanal_max")
      /* Item 10: o ano vigente e os que vêm. */
      .gte("ano", ano),
    lerTodasAsPaginas((f) =>
      supabase
        .from("vw_instrutor_carga_prevista")
        /*
         * Spec 029 (item 4, `FR-004`): o período da turma vem embutido, para a janela da carga (`janelaDaCarga`) — a
         * previsão recortada por ele. Na mesma leitura, sem consulta por linha; a view não muda (D-11).
         */
        .select(
          "atribuicao_id, instrutor_id, turma_id, disciplina_id, previsao_inicio, previsao_termino, tempos_previstos, media_semanal, turma:turmas!turma_disciplina_turma_id_fkey(data_inicio, data_termino)",
          contagemNaPrimeira(f),
        )
        /*
         * RT-6 (conferência do PR #90, 24/10/2026): só as atribuições das turmas do ano — a coluna `ano` é o ano da
         * TURMA. A janela que toca o ano, de turma de outro ano, não entra mais (substitui a CHK005). Item 10 do
         * Bloco 30: e as das turmas dos anos que vêm.
         */
        .gte("ano", ano)
        .order("atribuicao_id")
        .range(f.de, f.ate),
    ),
    /* Spec 024 (FR-020): a etapa presencial das semipresenciais. */
    lerContagemPresencial(supabase, hoje),
    /* Spec 029 (`FR-005`): o regime das semanas do DSA — o «em atraso» daqui é o mesmo do Início. */
    lerRegimesDasSemanas(supabase, { hoje }),
    /* Bloco 17 (`RN-SALDO-01`): os dias bloqueados no DSA não contam como dia útil do saldo. */
    lerDiasBloqueadosAFrente(supabase, hoje),
    /* Bloco 18 (RA-8): as AEC previstas e a APOINST das turmas ativas, encadeadas nas turmas acima. */
    atividadesPromessa,
  ]);

  const naoLidos = new Set<ModuloDeAviso>();
  const arquivadas = idsArquivados((arquivadasRes.data ?? []) as { turma_id: string | null }[]);
  if (arquivadasRes.error) naoLidos.add("turmas");

  // ── Cursos: os avisos do quadro da página do curso, dos cursos em oferta ───────────────────────────
  const cursos = (cursosRes.data ?? []) as unknown as CursoLido[];
  const turmas = ((turmasRes.data ?? []) as unknown as TurmaLida[]).filter(
    (t) => !arquivadas.has(t.id),
  );
  /* Item 10: só estas avisam; as outras continuam nas contas (o conflito com «outra turma» não some). */
  const queAvisam = turmas.filter((t) => avisa(t, arquivadas, hoje));
  const idQueAvisa = new Set(queAvisam.map((t) => t.id));
  const codigoQueAvisa = new Set(queAvisam.map((t) => t.codigo));
  if (cursosRes.error) naoLidos.add("cursos");
  const todasAsTurmas = (turmasRes.data ?? []) as unknown as TurmaLida[];
  const doCurso: EntradaDaCentral["cursos"] = turmasRes.error
    ? []
    : cursos
        .filter((c) => c.status === "ativo")
        .map((c) => {
          const vigente = curriculoVigenteEm(c.curriculos ?? [], hoje);
          return {
            sigla: c.codigo,
            avisos: avisosDoCurso(
              {
                duracaoSemanas:
                  vigente?.duracao_semanas == null ? null : Number(vigente.duracao_semanas),
                proposito: vigente?.proposito ?? null,
                limiteTurmasAno: c.limite_turmas_ano === null ? null : Number(c.limite_turmas_ano),
              },
              /* O limite conta TODAS as turmas do curso, as arquivadas também (C-7 da spec 017), como a página. */
              todasAsTurmas
                .filter((t) => t.curso_id === c.id && Number(t.ano_letivo) >= ano)
                .map((t) => ({ ano: Number(t.ano_letivo), status: t.status })),
            ),
          };
        });
  if (turmasRes.error) naoLidos.add("cursos");

  // ── Turmas: tetos excedidos (o curso e o Início) ─────────────────────────────────────────────────
  const modalidade = new Map(turmas.map((t) => [t.id, t.modalidade as string | null] as const));
  const tetos =
    conformidadeRes.error || previstosRes.error
      ? (naoLidos.add("turmas"), [])
      : tetosExcedidos(
          (conformidadeRes.data ?? []) as LinhaDaConformidade[],
          (previstosRes.data ?? []) as LinhaDoPrevisto[],
          modalidade,
        ).filter((e) => codigoQueAvisa.has(e.turmaCodigo));

  // ── Turmas: em atraso (o Início), pelo mesmo panorama e o mesmo `andamentoDaTurma` ───────────────
  /*
   * Spec 029 (`FR-005`; revisão do Bloco 14, achado 7): sem o regime das semanas, o «em atraso» sai pela conta de antes
   * (um TA/dia só) — e a página diz que não pôde ler as turmas, em vez de dar essa lista como a de sempre.
   */
  if (!semanasDasTurmas.lido) naoLidos.add("turmas");
  const atrasadas =
    cargasRes.error || executadaRes.error
      ? (naoLidos.add("turmas"), [])
      : montarPanorama(
          ((cargasRes.data ?? []) as unknown as CargaDaTurma[]).filter((c) =>
            idQueAvisa.has(c.turma_id),
          ),
          cursos as unknown as CursoDoRecorte[],
          turmas,
          (regimesRes.data ?? []) as unknown as RegimeDoCursoNoBanco[],
          linhasComAbrangencia<{ data: string }>(feriadosRes.data),
          hoje,
          new Map(
            ((executadaRes.data ?? []) as { turma_id: string; chd_executada: number }[]).map(
              (e) => [e.turma_id, Number(e.chd_executada)] as const,
            ),
          ),
          presenciais,
          semanasDasTurmas.porTurma,
          diasBloqueados,
        )
          .filter((t) => t.emAtraso)
          .map((t) => t.turmaCodigo);

  // ── Avaliações: as vistas (o Início e a ficha da turma) ──────────────────────────────────────────
  const parametroDaVista = (chave: string, padrao: number) =>
    Number((parametrosDaVistaRes.data ?? []).find((p) => p.chave === chave)?.valor ?? padrao) ||
    padrao;
  if (avaliacoesRes.error) naoLidos.add("avaliacoes");
  const vistas = alertasDeVista(
    ((avaliacoesRes.data ?? []) as unknown as AvaliacaoLida[])
      .filter((a) => a.turma && codigoQueAvisa.has(a.turma.codigo))
      .map((a) => {
        /* Só o item ATIVO conta como ligado, como no Início e na ficha da turma. */
        const item = a.item?.status === "ativo" ? a.item : null;
        const instrumento = instrumentoDaVista(
          a.avaliacao_curriculo_id !== null ? item?.instrumento : a.instrumento,
        );
        return {
          id: a.id,
          turma: a.turma?.codigo ?? "",
          disciplina: a.disciplina?.cod_disciplina ?? "",
          tipo: a.tipo_avaliacao ?? "",
          natureza: naturezaPeloTipo(a.tipo_avaliacao ?? ""),
          estadoDoRegistro: a.status,
          aplicacao: a.data_avaliacao,
          sessoesDeVista: a.vistas_de_avaliacao
            .filter((v) => v.status === "ativo")
            .map((v) => v.data),
          sessoesDeAplicacao: (a.sessoes_de_aplicacao ?? [])
            .filter((v) => v.status === "ativo")
            .map((v) => v.data),
          temItemDeVista: exigeVista({ instrumento }),
          itemLigado: a.avaliacao_curriculo_id !== null && item !== null,
          instrumentoConhecido: a.avaliacao_curriculo_id === null && instrumento !== null,
        };
      }),
    {
      prazoDias: parametroDaVista("avaliacao.prazo_vista_dias", 7),
      venceEmBreveDias: parametroDaVista("avaliacao.vence_em_breve_dias", 2),
      hoje,
    },
  );

  // ── Turmas: o que falta (o painel de `/turmas`), de cada ano com turma em oferta ─────────────────
  const comInstrutor = new Set(
    ((comInstrutorRes.data ?? []) as { turma_disciplina_id: string }[]).map(
      (t) => t.turma_disciplina_id,
    ),
  );
  const linhasDasTurmas = (linhasRes.data ?? []) as unknown as LinhaDaTurmaLida[];
  const linhasDoPainel =
    linhasRes.error || comInstrutorRes.error
      ? null
      : linhasDasTurmas.map((l) => ({
          turmaId: l.turma_id,
          temInstrutor: comInstrutor.has(l.id),
        }));
  const ocupacao: OcupacaoDoPainel[] | null = ocupacaoRes.error
    ? null
    : ((ocupacaoRes.data ?? []) as unknown as OcupacaoLida[]).map((o, n) => ({
        turmaId: o.turma_id,
        chave: `${o.origem ?? "anonima"}:${o.fato_id ?? n}:${o.sessao_id ?? ""}`,
        data: o.data,
        taInicial: Number(o.ta_inicial),
        taFinal: Number(o.ta_final),
        instrutorId: o.instrutor_id,
        fiscalId: o.fiscal_id,
        local: o.local,
      }));
  const anosEmOferta = [...new Set(queAvisam.map((t) => t.ano_letivo))];
  const doPainel: AvisoDeTurma[] = [];
  for (const anoDoPainel of anosEmOferta) {
    const painel = painelDeTurmas({
      ano: Number(anoDoPainel),
      turmas: turmas.map((t) => ({
        id: t.id,
        codigo: t.codigo,
        ano: Number(t.ano_letivo),
        status: t.status,
        dataInicio: t.data_inicio,
        dataTermino: t.data_termino,
        arquivada: false,
      })),
      mostrarArquivadas: false,
      hoje,
      diasDeAviso: null,
      linhas: linhasDoPainel,
      ocupacao,
    });
    doPainel.push(...painel.avisos.filter((a) => codigoQueAvisa.has(a.turmaCodigo)));
    if (painel.naoLidos.length > 0) naoLidos.add("turmas");
  }

  // ── Turmas: o quadro de cadastro da ficha, de cada turma não arquivada ──────────────────────────
  const disciplinasDaTurma = new Map<string, number>();
  for (const l of linhasDoPainel ?? []) {
    disciplinasDaTurma.set(l.turmaId, (disciplinasDaTurma.get(l.turmaId) ?? 0) + 1);
  }
  const daFicha: EntradaDaCentral["daFicha"] = turmasRes.error
    ? (naoLidos.add("turmas"), [])
    : queAvisam.map((t) => ({
        turmaCodigo: t.codigo,
        avisos: avisosDaTurma(
          {
            status: t.status,
            dataInicio: t.data_inicio,
            dataTermino: t.data_termino,
            sala: t.sala_alocada,
            alunos: t.alunos === null ? null : Number(t.alunos),
            /* Sem a leitura das linhas, 1: o aviso "sem disciplina" não acusa o que não foi medido (RN-DEG-02). */
            disciplinasAtivas: linhasDoPainel === null ? 1 : (disciplinasDaTurma.get(t.id) ?? 0),
            duracaoSemanasDoCurso: t.curriculo?.duracao_semanas ?? null,
          },
          hoje,
        ),
      }));

  // ── Instrutores: o quadro de cadastro e os alertas da ficha, dos ativos ──────────────────────────
  if (instrutoresRes.error) naoLidos.add("instrutores");
  const instrutores = (instrutoresRes.data ?? []).map((i) => {
    const capacitacao = capacitacaoDoCadastro(
      i.capacitacoes_didaticas as string[] | null,
      i.capacitacao_didatica_a_corrigir as string | null,
    );
    return {
      id: i.id as string,
      codigo: i.codigo as string,
      nome: nomeEmTexto({
        id: i.id as string,
        pg: i.posto_graduacao as string,
        especialidade: i.esp_hab_obs,
        nomeCompleto: i.nome_completo as string,
        nomeDeGuerra: i.nome_guerra,
      }),
      pg: i.posto_graduacao as string | null,
      especialidade: i.esp_hab_obs as string | null,
      nomeCompleto: i.nome_completo as string | null,
      categoria: i.categoria as string | null,
      om: i.om as string | null,
      nip: i.nip as string | null,
      dataInicioDocenciaCiaara: i.data_inicio_docencia_ciaara as string | null,
      capacitacao,
      capacitacaoACorrigir: (i.capacitacao_didatica_a_corrigir as string | null)?.trim() || null,
    };
  });
  const doCadastro = avisosDoCadastro(instrutores, AVISOS_INICIAIS);

  const faixasDe = new Map<string, Map<number, FaixaDoRegime>>();
  for (const c of cargaAnualRes.data ?? []) {
    if (c.faixa_semanal_min == null || c.faixa_semanal_max == null) continue;
    const doInstrutorPorAno = faixasDe.get(c.instrutor_id as string) ?? new Map();
    doInstrutorPorAno.set(Number(c.ano), {
      minimo: Number(c.faixa_semanal_min),
      maximo: Number(c.faixa_semanal_max),
    });
    faixasDe.set(c.instrutor_id as string, doInstrutorPorAno);
  }
  const janelasDe = new Map<
    string,
    { inicio: string | null; termino: string | null; mediaSemanal: number | null }[]
  >();
  /*
   * ⚠️ A JANELA É A DA CARGA (spec 029, item 4, `FR-004`; D-9 a D-11): a previsão recortada pelo período da turma, e o
   *    período inteiro quando a previsão não o toca — pela MESMA função da ficha do instrutor (`janelaDaCarga`), para o
   *    alerta de faixa daqui e o da ficha nomearem as mesmas semanas. A média cadastrada continua vencendo (D-10); a de
   *    reserva divide pelas semanas da janela da carga.
   */
  const atribuicoes = (previstaRes.data ?? []) as {
    instrutor_id: string;
    turma_id: string;
    disciplina_id: string;
    previsao_inicio: string | null;
    previsao_termino: string | null;
    tempos_previstos: number | null;
    media_semanal: number | null;
    turma: PeriodoEmbutido | PeriodoEmbutido[];
  }[];
  for (const a of atribuicoes) {
    // O tipo gerado lê o embutido da view como lista; o PostgREST devolve objeto (muitos-para-um). As duas formas.
    const turma = Array.isArray(a.turma) ? a.turma[0] : a.turma;
    const janela = janelaDaCarga(
      { inicio: a.previsao_inicio, termino: a.previsao_termino },
      { inicio: turma?.data_inicio ?? null, termino: turma?.data_termino ?? null },
    );
    const media = mediaSemanalDaAtribuicao({
      mediaCadastrada: a.media_semanal === null ? null : Number(a.media_semanal),
      tempos: Number(a.tempos_previstos ?? 0),
      inicio: janela.inicio,
      termino: janela.termino,
    });
    janelasDe.set(a.instrutor_id, [
      ...(janelasDe.get(a.instrutor_id) ?? []),
      { inicio: janela.inicio, termino: janela.termino, mediaSemanal: media },
    ]);
  }
  const semCarga = cargaAnualRes.error !== null || previstaRes.error !== null;
  if (semCarga) naoLidos.add("instrutores");
  const avisaDaFaixa = alertaDeFaixaLigado(parametrosDaVistaRes.data);
  const disciplinasDe = semCarga
    ? null
    : await disciplinasPorInstrutor(supabase, {
        atribuicoes,
        turmas: turmas.filter((t) => turmaEmOferta({ status: t.status, arquivada: false })),
        linhas: linhasDasTurmas,
        hoje,
      });
  const limiteAFrente = parametroDaVista("instrutores.aviso_disciplinas_a_frente", 5);
  const doInstrutor: EntradaDaCentral["doInstrutor"] = instrutores.map((i) => {
    const disciplinas = disciplinasDe?.get(i.id) ?? [];
    return {
      codigo: i.codigo,
      nome: i.nome,
      capacitacaoACorrigir: i.capacitacaoACorrigir,
      alertas: [
        avisaDaFaixa && !semCarga
          ? resumoAcimaDaFaixa(
              cargaPorSemana(janelasDe.get(i.id) ?? []),
              faixasDe.get(i.id) ?? new Map(),
              hoje,
            )
          : null,
        alertaDeDisciplinasAtrasadas(disciplinas, hoje),
        alertaDeDisciplinasAFrente(disciplinas, limiteAFrente, hoje),
        alertaSemCapacitacao(
          { dataInicioDocenciaCiaara: i.dataInicioDocenciaCiaara, capacitacao: i.capacitacao },
          hoje,
        ),
      ].flatMap((a) => (a ? [a] : [])),
    };
  });

  // ── Atividades: a AEC obrigatória perto do fim e a APOINST atrasada (Bloco 18, RA-8) ─────────────────
  /*
   * ⚠️ AS SEMANAS SÃO PARÂMETRO (regra 8), sem número de reserva: sem ele, o aviso da AEC não sai — e a página diz que
   *    não pôde ler as atividades, em vez de dizer que nenhuma está pendente (RN-DEG-01). A APOINST atrasada não
   *    depende dele e sai assim mesmo.
   */
  const valorDasSemanas = parametrosDaVistaRes.error
    ? null
    : ((parametrosDaVistaRes.data ?? []).find((p) => p.chave === "atividades.aviso_aec_semanas")
        ?.valor ?? null);
  const semanasDeAviso =
    valorDasSemanas === null || !Number.isFinite(Number(valorDasSemanas))
      ? null
      : Number(valorDasSemanas);
  if (atividadesLidas === null || semanasDeAviso === null) naoLidos.add("atividades");
  const atividades =
    atividadesLidas === null
      ? { aecPendentes: [], apoinstAtrasadas: [] }
      : avisosDeAtividades({ ...atividadesLidas, hoje, semanasDeAviso });

  // ── O que começa logo: vai ao topo (Bloco 30, item 10) ───────────────────────────────────────────────
  const antecipados = turmasRes.error
    ? []
    : avisosAntecipados({
        turmas: turmas.map((t) => ({
          id: t.id,
          codigo: t.codigo,
          ano: Number(t.ano_letivo),
          status: t.status,
          dataInicio: t.data_inicio,
          dataTermino: t.data_termino ?? null,
          arquivada: false,
        })),
        disciplinas:
          linhasDoPainel === null
            ? null
            : linhasDasTurmas.map((l) => ({
                turmaId: l.turma_id,
                codigo: l.disciplina?.cod_disciplina ?? l.disciplina?.codigo ?? "disciplina",
                inicio: l.previsao_inicio,
                temInstrutor: comInstrutor.has(l.id),
              })),
        hoje,
        dias: parametroDaVista("avisos.antecedencia_dias", 20),
      });

  const calendario = await calendarioPromessa;
  if (calendario === null) naoLidos.add("calendario");
  const dsa = await dsaPromessa;
  const aPublicar = await aPublicarPromessa;
  if (dsa === null || aPublicar === null) naoLidos.add("dsa");

  return {
    avisos: montarAvisos({
      atividades,
      antecipados,
      calendario: calendario ?? [],
      dsa: dsa ?? { encerradasSemPublicar: [], emAlteracao: [] },
      aPublicar: aPublicar ?? [],
      cursos: doCurso,
      tetos,
      atrasadas,
      vistas,
      doPainel,
      daFicha,
      doCadastro,
      doInstrutor,
    }),
    naoLidos: [...naoLidos],
  };
}
