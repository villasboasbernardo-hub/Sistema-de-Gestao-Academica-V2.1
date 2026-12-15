/**
 * A leitura da aba Calendário (spec 023, Bloco 8: FR-006 a FR-008) — o ano escolhido inteiro, em uma rodada.
 *
 * ⚠️ **AS INATIVAS VÊM JUNTO** (D-10): sem elas não haveria como reativar. **A EXCLUÍDA, NÃO** (D-COR-7, spec 027):
 *    excluir é tirar da lista, e a linha fica no banco, inativa, com quem e quando.
 * ⚠️ **AS PARADAS ENTRAM, SÓ AS ATIVAS** (D-9): a de todas as turmas e, desde a spec 040 (item 3), a de UMA turma — com a
 *    turma e os tempos, a do «Parar dia» comum e a que consome Tempo Reserva. A RLS recorta pelas turmas alcançadas.
 * ⚠️ **O TIPO DA LINHA ANTIGA SAI DA SIGLA DO NOME** (`tipoDaLinha`, D-2) — sem migration de dado.
 * ⚠️ Nenhum `await` em laço: uma rodada de leituras independentes, e uma segunda só para a contagem de lançamentos nas
 *    datas das linhas (que depende da primeira).
 */
import { COLUNAS_DA_ABRANGENCIA, linhasComAbrangencia } from "@/lib/calendario/abrangencia";
import { idsArquivados } from "@/lib/dominio/arquivamento-da-turma";
import {
  diasBloqueadosComLancamento,
  rotuloDaAbrangencia,
  tipoDaLinha,
} from "@/lib/dominio/calendario";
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
};

const IMPACTOS = new Set(["dia_inteiro", "parcial", "informativo"]);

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
            "id, codigo, data, turma_id, ta_inicial, tempos, motivo, tipo:config_listas(valor, rotulo_exibicao)",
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
            "id, codigo, data, turma_id, ta_inicial, tempos:tempos_consumidos, motivo:descricao, tipo:config_listas!tipo_parada_id(valor, rotulo_exibicao)",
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
  const ocupacaoRes =
    datas.length === 0
      ? { data: [], error: null }
      : await supabase.from("vw_ocupacao_ta").select("data, turma_id").in("data", datas);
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
        : (codigoDaTurma.get(p.turma_id) ?? "turma de outro ano"),
    situacao: "ativo",
    tempos:
      p.ta_inicial === null
        ? null
        : { inicio: p.ta_inicial, fim: p.ta_inicial + (p.tempos ?? 1) - 1 },
    lancamentosNoDia: 0,
  });
  const linhasDeParada = [
    ...((paradasRes.data ?? []) as unknown as ParadaLida[]).map((p) =>
      linhaDaParada(p, "dia_parado"),
    ),
    ...((reservasRes.data ?? []) as unknown as ParadaLida[]).map((p) =>
      linhaDaParada(p, "atividade"),
    ),
  ];

  const paraEscolher = (t: (typeof todosOsTipos)[number]): TipoDoCalendario => ({
    id: t.id,
    sigla: t.valor,
    rotulo: t.rotulo_exibicao ?? t.valor,
  });
  const erros = [feriadosRes, paradasRes, reservasRes, tiposRes, turmasRes].filter((r) => r.error);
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
