/**
 * A leitura da aba Calendário (spec 023, Bloco 8: FR-006 a FR-008) — o ano escolhido inteiro, em uma rodada.
 *
 * ⚠️ **AS INATIVAS VÊM JUNTO** (D-10): sem elas não haveria como reativar. **A EXCLUÍDA, NÃO** (D-COR-7, spec 027):
 *    excluir é tirar da lista, e a linha fica no banco, inativa, com quem e quando.
 * ⚠️ **AS PARADAS ENTRAM, SÓ AS ATIVAS** (D-9): a de todas as turmas e, desde a spec 040 (item 3), a de UMA turma — com a
 *    turma e os tempos, a do «Parar dia» comum e a que consome Tempo Reserva. A RLS recorta pelas turmas alcançadas.
 * ⚠️ **O TIPO DA LINHA ANTIGA SAI DA SIGLA DO NOME** (`tipoDaLinha`, D-2) — sem migration de dado.
 * ⚠️ Nenhum `await` em laço: uma rodada de leituras independentes, e uma segunda que depende da primeira — a contagem de
 *    lançamentos nas datas das linhas e as semanas publicadas das turmas com parada.
 */
import { COLUNAS_DA_ABRANGENCIA, linhasComAbrangencia } from "@/lib/calendario/abrangencia";
import { idsArquivados } from "@/lib/dominio/arquivamento-da-turma";
import {
  diasBloqueadosComLancamento,
  rotuloDaAbrangencia,
  tipoDaLinha,
} from "@/lib/dominio/calendario";
import { semanaIsoDe } from "@/lib/dominio/carga-semanal";
import { situacaoDaSemana, type EventoDaSemana } from "@/lib/dominio/dsa/publicacao";
import { emOrdemDeTurma } from "@/lib/dominio/ordem-de-cursos";
import { contagemNaPrimeira, lerTodasAsPaginas } from "@/lib/supabase/paginacao";
import type { criarClienteDeServidor } from "@/lib/supabase/server";

type Cliente = Awaited<ReturnType<typeof criarClienteDeServidor>>;

export type TipoDoCalendario = {
  readonly id: string;
  readonly sigla: string;
  readonly rotulo: string;
};

export type TurmaParaEscolher = { readonly id: string; readonly codigo: string };

export type LinhaDoCalendario = {
  /** `feriado` (a linha do calendário) ou `parada` (a de parte do dia de todas, e toda parada de uma turma). */
  readonly origem: "feriado" | "parada";
  /** Na parada: a turma dela (nulo = todas as turmas) e onde está gravada, para o *Desfazer*. */
  readonly turmaId: string | null;
  readonly destino: "feriado" | "dia_parado" | "atividade";
  /** Na parada de uma turma: o que faz o servidor recusar o *Desfazer* (TC-020 e TC-021). */
  readonly turmaArquivada: boolean;
  readonly semanaPublicada: boolean;
  readonly id: string;
  readonly codigo: string;
  readonly data: string;
  readonly nome: string;
  readonly tipoId: string | null;
  readonly tipoSigla: string | null;
  readonly tipoRotulo: string;
  readonly impacto: "dia_inteiro" | "parcial" | "informativo";
  /** Os ids das turmas escolhidas ativas (vazio = todas). */
  readonly turmas: readonly string[];
  readonly abrangencia: string;
  readonly situacao: "ativo" | "inativo";
  /** Na parada de parte do dia: os tempos. */
  readonly tempos: { readonly inicio: number; readonly fim: number } | null;
  /** Lançamentos já no dia nas turmas que a linha alcança (para a confirmação de reativar e a resposta). */
  readonly lancamentosNoDia: number;
};

export type DadosDoCalendario = {
  readonly linhas: readonly LinhaDoCalendario[];
  /** Os tipos que alcançam todas as turmas (o cadastro de linha usa só estes). */
  readonly tipos: readonly TipoDoCalendario[];
  /** Todos os tipos: a parada de uma turma aceita também os que são só de turma. */
  readonly tiposDaTurma: readonly TipoDoCalendario[];
  readonly turmas: readonly TurmaParaEscolher[];
  readonly erro: string | null;
};

type ParadaLida = {
  id: string;
  codigo: string;
  data: string;
  turma_id: string | null;
  ta_inicial: number | null;
  motivo: string | null;
  tempos: number | null;
  tipo: { valor: string; rotulo_exibicao: string | null } | null;
  /** O código vem da própria linha: a turma da parada pode ser de outro ano letivo. */
  turma: { codigo: string } | null;
};

const IMPACTOS = new Set(["dia_inteiro", "parcial", "informativo"]);

const chaveDaSemana = (turmaId: string, ano: number, semana: number) =>
  `${turmaId}|${ano}|${semana}`;

/**
 * As semanas PUBLICADAS E TRAVADAS das turmas com parada, pela mesma regra do DSA (`situacaoDaSemana`): com alteração aberta a
 * semana não entra. Decide só o que a tela oferece; quem recusa é `desfazerParada`.
 */
async function lerSemanasPublicadas(
  supabase: Cliente,
  paradas: readonly { readonly turma_id: string | null; readonly data: string }[],
): Promise<{ readonly travadas: ReadonlySet<string>; readonly error: unknown }> {
  const turmas = [...new Set(paradas.flatMap((p) => (p.turma_id === null ? [] : [p.turma_id])))];
  const semanas = paradas.flatMap((p) => semanaIsoDe(p.data) ?? []);
  if (turmas.length === 0) return { travadas: new Set(), error: null };
  const res = await lerTodasAsPaginas((f) =>
    supabase
      .from("dsa_eventos_da_semana")
      .select("id, turma_id, ano, semana, tipo, numero, ocorrido_em", contagemNaPrimeira(f))
      .in("turma_id", turmas)
      .in("ano", [...new Set(semanas.map((s) => s.ano))])
      .in("semana", [...new Set(semanas.map((s) => s.numero))])
      .in("tipo", ["publicado", "alteracao_publicada", "alteracao_iniciada"])
      .order("ocorrido_em")
      .order("id")
      .range(f.de, f.ate),
  );
  const porSemana = new Map<string, EventoDaSemana[]>();
  for (const e of (res.data ?? []) as unknown as {
    turma_id: string;
    ano: number;
    semana: number;
    tipo: EventoDaSemana["tipo"];
    numero: number | null;
    ocorrido_em: string;
  }[]) {
    const chave = chaveDaSemana(e.turma_id, e.ano, e.semana);
    const evento = {
      tipo: e.tipo,
      ocorridoEm: e.ocorrido_em,
      numero: e.numero,
      autor: null,
      justificativa: null,
      hoje: null,
    };
    porSemana.set(chave, [...(porSemana.get(chave) ?? []), evento]);
  }
  return {
    travadas: new Set(
      [...porSemana].flatMap(([chave, eventos]) =>
        situacaoDaSemana(eventos, 0, false).travada ? [chave] : [],
      ),
    ),
    error: res.error,
  };
}

export async function lerCalendario(supabase: Cliente, ano: number): Promise<DadosDoCalendario> {
  const de = `${ano}-01-01`;
  const ate = `${ano}-12-31`;
  const [feriadosRes, paradasRes, reservasRes, tiposRes, turmasRes, arquivadasRes] =
    await Promise.all([
      supabase
        .from("feriados")
        .select(
          `id, codigo, data, descricao, impacto, status, tipo_parada_id, tipo:config_listas(valor, rotulo_exibicao), ${COLUNAS_DA_ABRANGENCIA}`,
        )
        /* D-COR-7 (spec 027): a linha EXCLUÍDA some da lista — também das inativas, que a lista mostra (D-10). */
        .is("excluido_em", null)
        .gte("data", de)
        .lte("data", ate)
        .order("data")
        .order("codigo"),
      /* Paginadas: com a parada por turma, o ano pode passar do teto de linhas de uma resposta. */
      lerTodasAsPaginas((f) =>
        supabase
          .from("dias_parados")
          .select(
            "id, codigo, data, turma_id, ta_inicial, tempos, motivo, turma:turmas(codigo), tipo:config_listas(valor, rotulo_exibicao)",
            contagemNaPrimeira(f),
          )
          .eq("status", "ativo")
          .gte("data", de)
          .lte("data", ate)
          .order("data")
          .order("id")
          .range(f.de, f.ate),
      ),
      /* A parada que consome Tempo Reserva mora em `atividades_nao_letivas` (Q-13). */
      lerTodasAsPaginas((f) =>
        supabase
          .from("atividades_nao_letivas")
          .select(
            "id, codigo, data, turma_id, ta_inicial, tempos:tempos_consumidos, motivo:descricao, turma:turmas(codigo), tipo:config_listas!tipo_parada_id(valor, rotulo_exibicao)",
            contagemNaPrimeira(f),
          )
          .eq("status", "ativo")
          .eq("bloqueia_aula", true)
          .eq("salvo", true)
          .gte("data", de)
          .lte("data", ate)
          .order("data")
          .order("id")
          .range(f.de, f.ate),
      ),
      supabase
        .from("config_listas")
        .select("id, valor, rotulo_exibicao, metadados, ordem")
        .eq("lista", "tipos_parada")
        .eq("ativo", true)
        .order("ordem"),
      supabase
        .from("turmas")
        .select("id, codigo, ano_letivo, curso:cursos(codigo, classificacao)")
        .eq("ano_letivo", ano),
      supabase.from("vw_turmas_arquivadas").select("turma_id"),
    ]);

  const todosOsTipos = (tiposRes.data ?? []) as {
    id: string;
    valor: string;
    rotulo_exibicao: string | null;
    metadados: { pode_global?: boolean } | null;
  }[];
  const siglas = todosOsTipos.map((t) => t.valor);
  /* D-14: o cadastro oferece só os tipos com alcance global (NT é só de turma). */
  const globais = todosOsTipos.filter((t) => t.metadados?.pode_global !== false);
  const rotuloDaSigla = new Map(todosOsTipos.map((t) => [t.valor, t.rotulo_exibicao ?? t.valor]));

  const arquivadas = idsArquivados((arquivadasRes.data ?? []) as { turma_id: string | null }[]);
  const turmasDoAno = emOrdemDeTurma(
    (
      (turmasRes.data ?? []) as unknown as {
        id: string;
        codigo: string;
        ano_letivo: number;
        curso: { codigo: string; classificacao: string | null } | null;
      }[]
    ).map((t) => ({
      id: t.id,
      codigo: t.codigo,
      cursoCodigo: t.curso?.codigo ?? "",
      cursoClassificacao: t.curso?.classificacao ?? null,
      ano: Number(t.ano_letivo),
    })),
  );
  const codigoDaTurma = new Map(turmasDoAno.map((t) => [t.id, t.codigo]));
  /* D-17: as turmas não arquivadas do ano. */
  const turmas = turmasDoAno
    .filter((t) => !arquivadas.has(t.id))
    .map((t) => ({ id: t.id, codigo: t.codigo }));

  const feriados = linhasComAbrangencia<{
    id: string;
    codigo: string;
    data: string;
    descricao: string;
    impacto: string;
    status: string;
    tipo_parada_id: string | null;
    tipo: { valor: string; rotulo_exibicao: string | null } | null;
  }>(feriadosRes.data);

  /* Os lançamentos nas datas das linhas de dia inteiro (para reativar e para o aviso). */
  const datas = [
    ...new Set(feriados.filter((f) => f.impacto === "dia_inteiro").map((f) => f.data)),
  ];
  const paradasLidas = (paradasRes.data ?? []) as unknown as ParadaLida[];
  const reservasLidas = (reservasRes.data ?? []) as unknown as ParadaLida[];
  const [ocupacaoRes, publicadasRes] = await Promise.all([
    datas.length === 0
      ? { data: [], error: null }
      : supabase.from("vw_ocupacao_ta").select("data, turma_id").in("data", datas),
    lerSemanasPublicadas(supabase, [...paradasLidas, ...reservasLidas]),
  ]);
  const semanaPublicada = (p: ParadaLida): boolean => {
    const semana = semanaIsoDe(p.data);
    return (
      p.turma_id !== null &&
      semana !== null &&
      publicadasRes.travadas.has(chaveDaSemana(p.turma_id, semana.ano, semana.numero))
    );
  };
  const contagem = new Map(
    diasBloqueadosComLancamento(feriados, (ocupacaoRes.data ?? []) as never).map((d) => [
      d.codigo,
      d.lancamentos,
    ]),
  );

  const linhasDeFeriado: LinhaDoCalendario[] = feriados.map((f) => {
    const sigla = tipoDaLinha({ tipo: f.tipo?.valor ?? null, descricao: f.descricao }, siglas);
    return {
      origem: "feriado",
      turmaId: null,
      destino: "feriado",
      turmaArquivada: false,
      semanaPublicada: false,
      id: f.id,
      codigo: f.codigo,
      data: f.data,
      nome: f.descricao,
      tipoId: f.tipo_parada_id,
      tipoSigla: sigla,
      tipoRotulo: sigla === null ? "não informado" : (rotuloDaSigla.get(sigla) ?? sigla),
      impacto: (IMPACTOS.has(f.impacto)
        ? f.impacto
        : "informativo") as LinhaDoCalendario["impacto"],
      turmas: f.turmas,
      abrangencia: rotuloDaAbrangencia(
        f.turmas.map((id) => codigoDaTurma.get(id) ?? "turma de outro ano"),
      ),
      situacao: f.status === "ativo" ? "ativo" : "inativo",
      tempos: null,
      lancamentosNoDia: contagem.get(f.codigo) ?? 0,
    };
  });

  const linhaDaParada = (
    p: ParadaLida,
    destino: LinhaDoCalendario["destino"],
  ): LinhaDoCalendario => ({
    origem: "parada",
    turmaId: p.turma_id,
    destino,
    turmaArquivada: p.turma_id !== null && arquivadas.has(p.turma_id),
    semanaPublicada: semanaPublicada(p),
    id: p.id,
    codigo: p.codigo,
    data: p.data,
    nome: p.motivo ?? "",
    tipoId: null,
    tipoSigla: p.tipo?.valor ?? null,
    tipoRotulo: p.tipo?.rotulo_exibicao ?? p.tipo?.valor ?? "não informado",
    impacto: p.ta_inicial === null ? "dia_inteiro" : "parcial",
    turmas: p.turma_id === null ? [] : [p.turma_id],
    abrangencia:
      p.turma_id === null
        ? "Todas as turmas"
        : (p.turma?.codigo ?? codigoDaTurma.get(p.turma_id) ?? "turma de outro ano"),
    situacao: "ativo",
    tempos:
      p.ta_inicial === null
        ? null
        : { inicio: p.ta_inicial, fim: p.ta_inicial + (p.tempos ?? 1) - 1 },
    lancamentosNoDia: 0,
  });
  const linhasDeParada = [
    ...paradasLidas.map((p) => linhaDaParada(p, "dia_parado")),
    ...reservasLidas.map((p) => linhaDaParada(p, "atividade")),
  ];

  const paraEscolher = (t: (typeof todosOsTipos)[number]): TipoDoCalendario => ({
    id: t.id,
    sigla: t.valor,
    rotulo: t.rotulo_exibicao ?? t.valor,
  });
  const erros = [
    feriadosRes,
    paradasRes,
    reservasRes,
    tiposRes,
    turmasRes,
    arquivadasRes,
    publicadasRes,
  ].filter((r) => r.error);
  return {
    linhas: [...linhasDeFeriado, ...linhasDeParada].sort(
      (a, b) => a.data.localeCompare(b.data) || a.codigo.localeCompare(b.codigo),
    ),
    tipos: globais.map(paraEscolher),
    tiposDaTurma: todosOsTipos.map(paraEscolher),
    turmas,
    erro: erros.length > 0 ? "Parte do calendário não pôde ser lida agora. Tente de novo." : null,
  };
}
