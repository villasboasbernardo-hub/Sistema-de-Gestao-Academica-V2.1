"use server";

/**
 * As ações do cronograma (spec 035, Épico 7): a célula e a linha do previsto editadas na grade, a semana especial, a
 * resolução de pendência e a alocação de sala.
 *
 * ⚠️ **A PERMISSÃO É DO BANCO** (`cronograma:editar`: Admin, Encarregado e Ajudante da Adm. Acadêmica; alcance por
 *    `alcanca_turma`): o `42501` vira frase. O botão da tela segue a mesma permissão, mas não é a proteção.
 * ⚠️ **NADA É APAGADO** (regra 4): apagar a célula é `status = 'inativo'`; a trilha é escrita pelo gatilho, nunca por aqui.
 * ⚠️ **GERA O `id` ANTES E NÃO LÊ COM `RETURNING`** onde a policy de leitura resolve alcance (gotcha 4.1).
 * ⚠️ **O CRONOGRAMA NÃO GUARDA INSTRUTOR** (emenda de 08/12/2026, D-E11): escolher o instrutor de uma linha é DESIGNAR na ficha
 *    da turma, pela MESMA ação da ficha (`definirInstrutoresDaTurma`, a RPC com o rateio conferido pelo banco), só com
 *    instrutor HABILITADO na disciplina — a mesma lista que a ficha oferece. O subitem por instrutor aponta a designação.
 * ⚠️ **TODA ESCRITA NO PREVISTO LEVA O PERÍODO À FICHA** (spec 044, item 3): `acompanharPeriodo`, no fim de cada ação. Guardado
 *    por `tests/unidade/cronograma/toda-escrita-sincroniza.test.ts`.
 * ⚠️ Zod na primeira linha.
 */
import { randomUUID } from "node:crypto";

import { revalidatePath } from "next/cache";

import { definirInstrutoresDaTurma } from "@/lib/acoes/atribuicao";
import { traduzirRecusa, type ErroDoBanco } from "@/lib/acoes/traducao-de-recusas";
import { recusaSeTurmaArquivada } from "@/lib/acoes/turma-arquivada";
import { COLUNAS_DA_ABRANGENCIA, linhasComAbrangencia } from "@/lib/calendario/abrangencia";
import { lerDesignacoesDasTurmas } from "@/lib/cronograma/ler-designacoes";
import {
  disciplinaDaLinha,
  gravarRealce,
  lerLigacaoDaTurma,
  levarPeriodosParaAFicha,
  realceDoPeriodo,
  type LigacaoDaTurma,
} from "@/lib/cronograma/periodos-da-turma";
import { alcancaTurma } from "@/lib/dominio/calendario";
import {
  copiarDeOutraTurma,
  loteDaRpc,
  PASSO_DA_ORDEM,
  previstoDoCurriculo,
  somaDosSubitens,
  type DisciplinaDoCurriculo,
} from "@/lib/dominio/cronograma/criacao";
import {
  ligarAsDesignacoes,
  listaParaAFicha,
  type InstrutorParaAFicha,
  type LinhaGravada,
} from "@/lib/dominio/cronograma/designacoes";
import {
  periodosSemSemanas,
  semanasACompletar,
  semanasSemAula,
} from "@/lib/dominio/cronograma/periodos";
import { segundasDaJanela } from "@/lib/dominio/cronograma/semanas";
import { ehSubitemPorInstrutor, type LinhaDoPrevisto } from "@/lib/dominio/cronograma/tipos";
import { dataParaLeitura } from "@/lib/formato/data";
import { ROTA_DA_FICHA_DA_TURMA, ROTA_DO_DSA } from "@/lib/navegacao/endereco-de-turma";
import { criarClienteDeServidor } from "@/lib/supabase/server";
import {
  esquemaDaAlocacao,
  esquemaDaCelula,
  esquemaDaCriacao,
  esquemaDaDivisao,
  esquemaDaJuncao,
  esquemaDaLinha,
  esquemaDaSemanaEspecial,
  esquemaDaSituacaoDaAlocacao,
  esquemaDaSituacaoDaLinha,
  esquemaDaTurmaDoCronograma,
} from "@/lib/validacao/cronograma";

export type RespostaDoCronograma =
  | {
      readonly ok: true;
      readonly mensagem: string;
      readonly id?: string;
      /** Os avisos da criação por cópia (feriado, fora do período, disciplina que não existe no currículo novo). */
      readonly avisos?: readonly string[];
    }
  | { readonly ok: false; readonly erro: string };

const SEM_PERMISSAO =
  "O seu perfil não edita o cronograma (isso é do Admin, do Encarregado e do Ajudante da Administração Acadêmica).";

function recusa(erro: ErroDoBanco): RespostaDoCronograma {
  return { ok: false, erro: erro.code === "42501" ? SEM_PERMISSAO : traduzirRecusa(erro) };
}

function revalidar(): void {
  revalidatePath("/cronograma");
  revalidatePath("/print/cronograma");
}

type Cliente = Awaited<ReturnType<typeof criarClienteDeServidor>>;

/**
 * Specs 042 e 044: depois de uma escrita no previsto, o período na ficha acompanha. `tocadas` são as disciplinas da escrita
 * (ausente = todas) e `antes`, o cronograma de antes dela, para achar a disciplina que deixou de bater por tabela.
 * ⚠️ A escrita já está feita: se o período não grava, a resposta diz, e o aviso do editor continua mostrando a diferença.
 */
async function acompanharPeriodo(
  supabase: Cliente,
  turmaId: string,
  tocadas?: readonly (string | null)[],
  antes?: LigacaoDaTurma | null,
): Promise<{ readonly texto: string; readonly trocas: readonly string[] }> {
  const disciplinas = tocadas?.flatMap((d) => (d === null ? [] : [d]));
  if (disciplinas?.length === 0 && !antes) return { texto: "", trocas: [] };
  const r = await levarPeriodosParaAFicha(supabase, turmaId, disciplinas, antes ?? undefined);
  if (r.gravados.length > 0) {
    revalidatePath(ROTA_DA_FICHA_DA_TURMA, "page");
    revalidatePath(ROTA_DO_DSA, "page");
    revalidatePath("/instrutores/[codigo]", "page");
  }
  const unico = r.gravados.length === 1 ? r.gravados[0] : undefined;
  const feito = unico
    ? ` Período de «${unico.nome}» na página da turma: ${dataParaLeitura(unico.para.inicio)} a ${dataParaLeitura(unico.para.termino)}.`
    : r.gravados.length > 1
      ? ` ${r.gravados.length} períodos atualizados na página da turma.`
      : "";
  return {
    texto: r.erro === null ? feito : `${feito} Atenção: ${r.erro}`,
    trocas: r.gravados.map(
      (g) =>
        `«${g.nome}», período na página da turma: ${g.de.inicio === null ? "não informado" : `${dataParaLeitura(g.de.inicio)} a ${g.de.termino === null ? "—" : dataParaLeitura(g.de.termino)}`} → ${dataParaLeitura(g.para.inicio)} a ${dataParaLeitura(g.para.termino)}.`,
    ),
  };
}

/** O cronograma ANTES da escrita. ⚠️ Sem conseguir ler (`null`), só a disciplina tocada acompanha. */
async function lerAntes(supabase: Cliente, turmaId: string): Promise<LigacaoDaTurma | null> {
  const lida = await lerLigacaoDaTurma(supabase, turmaId);
  return "erro" in lida ? null : lida;
}

/**
 * A primeira semana de uma disciplina que já tinha período na ficha: o resto do período nasce realçado com 0 (spec 044, D-7),
 * senão a sincronização o encolheria a uma semana. Devolve a frase a somar à mensagem.
 */
async function completarOPeriodo(
  supabase: Cliente,
  turmaId: string,
  antes: LigacaoDaTurma | null,
  disciplinaId: string | null,
  linhaId: string,
  semana: string,
): Promise<string> {
  const periodo = antes?.ficha.find((f) => f.disciplinaId === disciplinaId);
  if (antes === null || disciplinaId === null || periodo === undefined) return "";
  const criar = semanasACompletar({
    linhas: antes.linhas,
    celulas: [...antes.celulas, { linhaId, semana, ta: 0 }],
    disciplinaId,
    semana,
    periodo,
  });
  if (criar.length === 0) return "";
  const erro = await gravarRealce(supabase, turmaId, {
    criar,
    retirarVazias: [],
    retirarComTempos: [],
  });
  return erro === null
    ? " As outras semanas do período dela ficaram realçadas com 0."
    : ` Atenção: ${erro}`;
}

/** FR-004: uma célula do previsto — valor novo na mesma célula; vazio inativa; sem célula e vazio, nada a fazer. */
export async function gravarCelulaDoPrevisto(entrada: unknown): Promise<RespostaDoCronograma> {
  const conferido = esquemaDaCelula.safeParse(entrada);
  if (!conferido.success)
    return { ok: false, erro: conferido.error.issues[0]?.message ?? "Dados inválidos." };
  const { turmaId, linhaId, semana, ta } = conferido.data;
  const supabase = await criarClienteDeServidor();
  const arquivada = await recusaSeTurmaArquivada(supabase, turmaId);
  if (arquivada) return { ok: false, erro: arquivada };

  const { data: atual, error: eLeitura } = await supabase
    .from("cronograma_celulas")
    .select("id, ta")
    .eq("linha_id", linhaId)
    .eq("semana", semana)
    .eq("status", "ativo")
    .maybeSingle();
  if (eLeitura) return recusa(eLeitura as ErroDoBanco);
  const [disciplina, antes] = await Promise.all([
    disciplinaDaLinha(supabase, linhaId),
    lerAntes(supabase, turmaId),
  ]);

  if (ta === null) {
    if (!atual) return { ok: true, mensagem: "A célula já estava vazia." };
    const { data, error } = await supabase
      .from("cronograma_celulas")
      .update({ status: "inativo" })
      .eq("id", atual.id)
      .select("id");
    if (error) return recusa(error as ErroDoBanco);
    if (!data || data.length === 0) return { ok: false, erro: SEM_PERMISSAO };
    const periodo = await acompanharPeriodo(supabase, turmaId, [disciplina], antes);
    revalidar();
    return { ok: true, mensagem: `Semana sem aula.${periodo.texto}` };
  }
  let completadas = "";
  if (atual) {
    if (atual.ta === ta) {
      // Regravar o mesmo número também acerta a diferença que o aviso do editor mostra.
      const periodo = await acompanharPeriodo(supabase, turmaId, [disciplina], antes);
      revalidar();
      return { ok: true, mensagem: `Sem mudança.${periodo.texto}` };
    }
    const { data, error } = await supabase
      .from("cronograma_celulas")
      .update({ ta })
      .eq("id", atual.id)
      .select("id");
    if (error) return recusa(error as ErroDoBanco);
    if (!data || data.length === 0) return { ok: false, erro: SEM_PERMISSAO };
  } else {
    const id = randomUUID();
    const { error } = await supabase
      .from("cronograma_celulas")
      .insert({ id, linha_id: linhaId, turma_id: turmaId, semana, ta });
    if (error) return recusa(error as ErroDoBanco);
    completadas = await completarOPeriodo(supabase, turmaId, antes, disciplina, linhaId, semana);
  }
  const periodo = await acompanharPeriodo(supabase, turmaId, [disciplina], antes);
  revalidar();
  return {
    ok: true,
    mensagem: `Gravado: ${ta} TA na semana de ${dataParaLeitura(semana)}.${completadas}${periodo.texto}`,
  };
}

/** Uma linha do previsto criada ou editada na grade (RT-3: em diálogo). */
export async function gravarLinhaDoPrevisto(entrada: unknown): Promise<RespostaDoCronograma> {
  const conferido = esquemaDaLinha.safeParse(entrada);
  if (!conferido.success)
    return { ok: false, erro: conferido.error.issues[0]?.message ?? "Dados inválidos." };
  const l = conferido.data;
  const supabase = await criarClienteDeServidor();
  const arquivada = await recusaSeTurmaArquivada(supabase, l.turmaId);
  if (arquivada) return { ok: false, erro: arquivada };
  const colunas = {
    tipo: l.tipo,
    linha_mae_id: l.linhaMaeId,
    disciplina_id: l.disciplinaId,
    rotulo: l.rotulo,
    sigla: l.sigla,
    parte: l.parte,
    ch_prevista: l.chPrevista,
    conta_na_numeracao: l.contaNaNumeracao,
  };
  const antes = await lerAntes(supabase, l.turmaId);
  const disciplinaDeAntes = antes?.linhas.find((x) => x.id === l.id)?.disciplinaId ?? null;
  let id = l.id ?? null;
  if (id !== null) {
    const { data, error } = await supabase
      .from("cronograma_linhas")
      .update(l.ordem === undefined ? colunas : { ...colunas, ordem: l.ordem })
      .eq("id", id)
      .eq("turma_id", l.turmaId)
      .select("id");
    if (error) return recusa(error as ErroDoBanco);
    if (!data || data.length === 0) return { ok: false, erro: SEM_PERMISSAO };
  } else {
    id = randomUUID();
    const ordem = l.ordem ?? (await proximaOrdem(supabase, l.turmaId));
    const { error } = await supabase
      .from("cronograma_linhas")
      .insert({ id, turma_id: l.turmaId, ...colunas, ordem });
    if (error) return recusa(error as ErroDoBanco);
  }
  const periodo = await acompanharPeriodo(
    supabase,
    l.turmaId,
    [disciplinaDeAntes, await disciplinaDaLinha(supabase, id)],
    antes,
  );
  let mensagem = `${l.id ? "Linha gravada." : "Linha criada."}${periodo.texto}`;
  if (l.instrutorId !== undefined) {
    const r = await designarPelaLinha(supabase, l.turmaId, id, l.instrutorId);
    if (!r.ok) {
      revalidar();
      return { ok: false, erro: `${mensagem} Mas o instrutor não foi gravado: ${r.erro}` };
    }
    if (r.mensagem) mensagem = `${mensagem} ${r.mensagem}`;
  }
  revalidar();
  return { ok: true, mensagem, id };
}

/* ------------------------------------------------------------------ a ficha da turma (D-E11) */

type DesignacaoAtual = {
  readonly tdiId: string;
  readonly instrutorId: string;
  readonly chPrevistaTempos: number | null;
};

type FichaDaDisciplina = {
  readonly turmaDisciplinaId: string;
  readonly chDaDisciplina: number | null;
  readonly simultaneo: boolean;
  readonly atuais: readonly DesignacaoAtual[];
};

/** A linha da turma na ficha (`turma_disciplina`) e quem está designado nela — o estado que a ficha mostra. */
async function fichaDaDisciplina(
  supabase: Cliente,
  turmaId: string,
  disciplinaId: string,
): Promise<FichaDaDisciplina | { readonly erro: string }> {
  const { data: td, error } = await supabase
    .from("turma_disciplina")
    .select("id, disciplina:disciplinas(carga_horaria_tempos, modo_atribuicao_padrao)")
    .eq("turma_id", turmaId)
    .eq("disciplina_id", disciplinaId)
    .eq("status", "ativo")
    .maybeSingle();
  if (error) return { erro: traduzirRecusa(error as ErroDoBanco) };
  if (!td)
    return {
      erro: "a disciplina não está na grade da turma — inclua-a na ficha da turma antes de designar.",
    };
  const d = td as unknown as {
    id: string;
    disciplina: {
      carga_horaria_tempos: number | null;
      modo_atribuicao_padrao: string | null;
    } | null;
  };
  const { data: tdi, error: e2 } = await supabase
    .from("turma_disciplina_instrutor")
    .select("id, instrutor_id, ch_prevista_tempos")
    .eq("turma_disciplina_id", d.id)
    .eq("status", "ativo");
  if (e2) return { erro: traduzirRecusa(e2 as ErroDoBanco) };
  return {
    turmaDisciplinaId: d.id,
    chDaDisciplina: d.disciplina?.carga_horaria_tempos ?? null,
    simultaneo: d.disciplina?.modo_atribuicao_padrao === "simultaneo",
    atuais: (
      (tdi ?? []) as { id: string; instrutor_id: string; ch_prevista_tempos: number | null }[]
    ).map((x) => ({
      tdiId: x.id,
      instrutorId: x.instrutor_id,
      chPrevistaTempos: x.ch_prevista_tempos === null ? null : Number(x.ch_prevista_tempos),
    })),
  };
}

/** A mesma regra da ficha: só se designa quem é HABILITADO na disciplina (`instrutor_disciplina` ativo). */
async function habilitados(
  supabase: Cliente,
  disciplinaId: string,
  instrutores: readonly string[],
): Promise<Set<string>> {
  if (instrutores.length === 0) return new Set();
  const { data } = await supabase
    .from("instrutor_disciplina")
    .select("instrutor_id")
    .eq("disciplina_id", disciplinaId)
    .eq("status", "ativo")
    .in("instrutor_id", [...instrutores]);
  return new Set(((data ?? []) as { instrutor_id: string }[]).map((h) => h.instrutor_id));
}

/**
 * Grava a lista final na ficha pela ação da ficha (só se mudou) e devolve a designação ativa de cada instrutor.
 * ⚠️ É `definirInstrutoresDaTurma`, não um insert daqui: o rateio é conferido pelo gatilho adiado do banco, a turma
 *    arquivada é recusada e a ficha é revalidada — exatamente como quando se designa na ficha.
 */
async function gravarNaFicha(
  supabase: Cliente,
  ficha: FichaDaDisciplina,
  lista: readonly InstrutorParaAFicha[],
): Promise<
  | { readonly ok: true; readonly tdiDe: ReadonlyMap<string, string> }
  | { readonly ok: false; readonly erro: string }
> {
  const igual =
    lista.length === ficha.atuais.length &&
    lista.every((i) =>
      ficha.atuais.some(
        (a) => a.instrutorId === i.instrutorId && a.chPrevistaTempos === i.chPrevistaTempos,
      ),
    );
  if (!igual) {
    const r = await definirInstrutoresDaTurma({
      turmaDisciplinaId: ficha.turmaDisciplinaId,
      instrutores: lista.map((i) => ({
        instrutorId: i.instrutorId,
        chPrevistaTempos: i.chPrevistaTempos,
      })),
      unidades: null,
    });
    if (!r.ok) return { ok: false, erro: r.erro };
  }
  const { data, error } = await supabase
    .from("turma_disciplina_instrutor")
    .select("id, instrutor_id")
    .eq("turma_disciplina_id", ficha.turmaDisciplinaId)
    .eq("status", "ativo");
  if (error) return { ok: false, erro: traduzirRecusa(error as ErroDoBanco) };
  return {
    ok: true,
    tdiDe: new Map(
      ((data ?? []) as { id: string; instrutor_id: string }[]).map((x) => [x.instrutor_id, x.id]),
    ),
  };
}

/**
 * Designa (ou tira) o instrutor de uma linha do cronograma NA FICHA DA TURMA. Linha de disciplina sem subitens: troca o
 * designado (só com um ou nenhum designado — com mais, a escolha é na ficha). Subitem por instrutor: troca o instrutor
 * daquele subitem e liga o subitem à designação. A parte não tem instrutor próprio.
 */
async function designarPelaLinha(
  supabase: Cliente,
  turmaId: string,
  linhaId: string,
  instrutorId: string | null,
): Promise<
  | { readonly ok: true; readonly mensagem: string | null }
  | { readonly ok: false; readonly erro: string }
> {
  const { data: lida } = await supabase
    .from("cronograma_linhas")
    .select(
      "id, tipo, linha_mae_id, disciplina_id, parte, turma_disciplina_instrutor_id, ch_prevista",
    )
    .eq("id", linhaId)
    .eq("turma_id", turmaId)
    .maybeSingle();
  if (!lida) return { ok: false, erro: "a linha não existe mais." };
  const linha = lida as {
    id: string;
    tipo: LinhaDoPrevisto["tipo"];
    linha_mae_id: string | null;
    disciplina_id: string | null;
    parte: string | null;
    turma_disciplina_instrutor_id: string | null;
    ch_prevista: number | null;
  };
  if (linha.tipo !== "disciplina" && linha.tipo !== "subitem")
    return { ok: false, erro: "só a disciplina e o subitem têm instrutor." };
  if (linha.tipo === "subitem" && !ehSubitemPorInstrutor(linha))
    return {
      ok: false,
      erro: "a parte (em sala, Prática, RECON) não tem instrutor próprio — ela segue os designados da disciplina.",
    };
  let disciplinaId = linha.disciplina_id;
  if (disciplinaId === null && linha.linha_mae_id !== null) {
    const { data: mae } = await supabase
      .from("cronograma_linhas")
      .select("disciplina_id")
      .eq("id", linha.linha_mae_id)
      .maybeSingle();
    disciplinaId = (mae?.disciplina_id as string | null | undefined) ?? null;
  }
  if (disciplinaId === null) return { ok: false, erro: "a linha não tem disciplina do currículo." };
  const ficha = await fichaDaDisciplina(supabase, turmaId, disciplinaId);
  if ("erro" in ficha) return { ok: false, erro: ficha.erro };
  if (
    instrutorId !== null &&
    !(await habilitados(supabase, disciplinaId, [instrutorId])).has(instrutorId)
  )
    return {
      ok: false,
      erro: "o instrutor não está habilitado nesta disciplina. Habilite-o no cadastro do instrutor (a mesma regra da ficha da turma).",
    };

  const instrutorDoTdi = new Map(ficha.atuais.map((a) => [a.tdiId, a.instrutorId]));
  const maeId = linha.tipo === "subitem" ? linha.linha_mae_id : linha.id;
  const { data: irmaos } = await supabase
    .from("cronograma_linhas")
    .select("id, parte, turma_disciplina_instrutor_id, ch_prevista")
    .eq("linha_mae_id", maeId as string)
    .eq("status", "ativo");
  const porInstrutor = (
    (irmaos ?? []) as {
      id: string;
      parte: string | null;
      turma_disciplina_instrutor_id: string | null;
      ch_prevista: number | null;
    }[]
  ).filter((x) => ehSubitemPorInstrutor({ tipo: "subitem", parte: x.parte }));

  let sai: string | null;
  if (linha.tipo === "subitem") {
    sai = linha.turma_disciplina_instrutor_id
      ? (instrutorDoTdi.get(linha.turma_disciplina_instrutor_id) ?? null)
      : null;
  } else {
    if (porInstrutor.length > 0)
      return {
        ok: false,
        erro: "a disciplina está dividida por instrutor: escolha o instrutor em cada subitem.",
      };
    if (ficha.atuais.length > 1)
      return {
        ok: false,
        erro: "a disciplina tem mais de um designado — altere a designação na ficha da turma.",
      };
    sai = ficha.atuais[0]?.instrutorId ?? null;
  }
  if (sai === instrutorId) return { ok: true, mensagem: null };

  const subitens = porInstrutor.map((x) =>
    x.id === linha.id
      ? { instrutorId, ch: x.ch_prevista }
      : {
          instrutorId: x.turma_disciplina_instrutor_id
            ? (instrutorDoTdi.get(x.turma_disciplina_instrutor_id) ?? null)
            : null,
          ch: x.ch_prevista,
        },
  );
  const lista = listaParaAFicha({
    atuais: ficha.atuais,
    trocar: { sai, entra: instrutorId },
    subitens,
    chDaDisciplina: ficha.chDaDisciplina,
    simultaneo: ficha.simultaneo,
  });
  const gravado = await gravarNaFicha(supabase, ficha, lista);
  if (!gravado.ok) return gravado;
  if (linha.tipo === "subitem") {
    const tdi = instrutorId === null ? null : (gravado.tdiDe.get(instrutorId) ?? null);
    const { error } = await supabase
      .from("cronograma_linhas")
      .update({ turma_disciplina_instrutor_id: tdi })
      .eq("id", linha.id);
    if (error) return { ok: false, erro: traduzirRecusa(error as ErroDoBanco) };
  }
  return {
    ok: true,
    mensagem:
      instrutorId === null
        ? "O instrutor saiu da designação na ficha da turma."
        : "Designado na ficha da turma.",
  };
}

/**
 * A ordem da linha nova: depois da última linha ativa da turma. ⚠️ A ordem só vale DENTRO do bloco da grade (disciplinas,
 * reserva, administração, extraclasse) e o subitem fica sempre sob a mãe — então «depois de tudo» põe a linha no fim do bloco
 * dela, sem renumerar ninguém (o índice único da ordem ativa não deixa duas linhas no mesmo número).
 */
async function proximaOrdem(supabase: Cliente, turmaId: string): Promise<number> {
  const { data } = await supabase
    .from("cronograma_linhas")
    .select("ordem")
    .eq("turma_id", turmaId)
    .eq("status", "ativo")
    .order("ordem", { ascending: false })
    .limit(1)
    .maybeSingle();
  return ((data?.ordem as number | undefined) ?? 0) + PASSO_DA_ORDEM;
}

/** Inativar (ou devolver) uma linha do previsto — nada é apagado; as células dela seguem a linha. */
export async function mudarSituacaoDaLinha(entrada: unknown): Promise<RespostaDoCronograma> {
  const conferido = esquemaDaSituacaoDaLinha.safeParse(entrada);
  if (!conferido.success)
    return { ok: false, erro: conferido.error.issues[0]?.message ?? "Dados inválidos." };
  const { turmaId, linhaId, status } = conferido.data;
  const supabase = await criarClienteDeServidor();
  const arquivada = await recusaSeTurmaArquivada(supabase, turmaId);
  if (arquivada) return { ok: false, erro: arquivada };
  const antes = await lerAntes(supabase, turmaId);
  const { data, error } = await supabase
    .from("cronograma_linhas")
    .update({ status })
    .eq("id", linhaId)
    .eq("turma_id", turmaId)
    .select("id");
  if (error) return recusa(error as ErroDoBanco);
  if (!data || data.length === 0) return { ok: false, erro: SEM_PERMISSAO };
  const r = await supabase.from("cronograma_celulas").update({ status }).eq("linha_id", linhaId);
  if (r.error) return recusa(r.error as ErroDoBanco);
  // Os subitens seguem a mãe.
  const s = await supabase.from("cronograma_linhas").update({ status }).eq("linha_mae_id", linhaId);
  if (s.error) return recusa(s.error as ErroDoBanco);
  const disciplina = await disciplinaDaLinha(supabase, linhaId);
  const periodo = (await acompanharPeriodo(supabase, turmaId, [disciplina], antes)).texto;
  revalidar();
  return {
    ok: true,
    mensagem: `${status === "inativo" ? "Linha retirada do previsto." : "Linha devolvida ao previsto."}${periodo}`,
  };
}

/** A semana especial (TREINAMENTO CIAA, RECON, LHFC, ENCERRAMENTO): uma linha `semana_especial` com uma célula por semana. */
export async function gravarSemanaEspecial(entrada: unknown): Promise<RespostaDoCronograma> {
  const conferido = esquemaDaSemanaEspecial.safeParse(entrada);
  if (!conferido.success)
    return { ok: false, erro: conferido.error.issues[0]?.message ?? "Dados inválidos." };
  const e = conferido.data;
  const supabase = await criarClienteDeServidor();
  const arquivada = await recusaSeTurmaArquivada(supabase, e.turmaId);
  if (arquivada) return { ok: false, erro: arquivada };
  const antes = await lerAntes(supabase, e.turmaId);
  let id = e.id ?? null;
  if (id === null) {
    id = randomUUID();
    const { error } = await supabase.from("cronograma_linhas").insert({
      id,
      turma_id: e.turmaId,
      tipo: "semana_especial",
      rotulo: e.rotulo,
      conta_na_numeracao: e.contaNaNumeracao,
      ordem: await proximaOrdem(supabase, e.turmaId),
    });
    if (error) return recusa(error as ErroDoBanco);
  } else {
    const { data, error } = await supabase
      .from("cronograma_linhas")
      .update({ rotulo: e.rotulo, conta_na_numeracao: e.contaNaNumeracao })
      .eq("id", id)
      .eq("turma_id", e.turmaId)
      .select("id");
    if (error) return recusa(error as ErroDoBanco);
    if (!data || data.length === 0) return { ok: false, erro: SEM_PERMISSAO };
  }
  const { data: celulas, error: eC } = await supabase
    .from("cronograma_celulas")
    .select("id, semana, status")
    .eq("linha_id", id);
  if (eC) return recusa(eC as ErroDoBanco);
  const pedidas = new Set(e.semanas);
  for (const c of celulas ?? []) {
    const deveEstar = pedidas.has(c.semana);
    if (deveEstar && c.status !== "ativo") {
      const r = await supabase
        .from("cronograma_celulas")
        .update({ status: "ativo" })
        .eq("id", c.id);
      if (r.error) return recusa(r.error as ErroDoBanco);
    }
    if (!deveEstar && c.status === "ativo") {
      const r = await supabase
        .from("cronograma_celulas")
        .update({ status: "inativo" })
        .eq("id", c.id);
      if (r.error) return recusa(r.error as ErroDoBanco);
    }
    pedidas.delete(c.semana);
  }
  if (pedidas.size > 0) {
    const { error } = await supabase.from("cronograma_celulas").insert(
      [...pedidas].map((semana) => ({
        linha_id: id as string,
        turma_id: e.turmaId,
        semana,
        ta: 0,
      })),
    );
    if (error) return recusa(error as ErroDoBanco);
  }
  const periodo = await acompanharPeriodo(supabase, e.turmaId, [], antes);
  revalidar();
  return { ok: true, mensagem: `Semana especial «${e.rotulo}» gravada.${periodo.texto}`, id };
}

/** FR-014: a alocação turma × sala × período. Sobreposição é alerta na tela — aqui grava sempre. */
export async function gravarAlocacaoDeSala(entrada: unknown): Promise<RespostaDoCronograma> {
  const conferido = esquemaDaAlocacao.safeParse(entrada);
  if (!conferido.success)
    return { ok: false, erro: conferido.error.issues[0]?.message ?? "Dados inválidos." };
  const a = conferido.data;
  const supabase = await criarClienteDeServidor();
  const colunas = {
    turma_id: a.turmaId,
    sala_id: a.salaId,
    inicio: a.inicio,
    fim: a.fim,
    observacao: a.observacao ?? null,
    origem: "tela",
  };
  if (a.id) {
    const { data, error } = await supabase
      .from("alocacoes_de_sala")
      .update(colunas)
      .eq("id", a.id)
      .select("id");
    if (error) return recusa(error as ErroDoBanco);
    if (!data || data.length === 0) return { ok: false, erro: SEM_PERMISSAO };
    revalidar();
    return { ok: true, mensagem: "Alocação gravada.", id: a.id };
  }
  const id = randomUUID();
  const { error } = await supabase.from("alocacoes_de_sala").insert({ id, ...colunas });
  if (error) return recusa(error as ErroDoBanco);
  revalidar();
  return { ok: true, mensagem: "Alocação gravada.", id };
}

export async function mudarSituacaoDaAlocacao(entrada: unknown): Promise<RespostaDoCronograma> {
  const conferido = esquemaDaSituacaoDaAlocacao.safeParse(entrada);
  if (!conferido.success)
    return { ok: false, erro: conferido.error.issues[0]?.message ?? "Dados inválidos." };
  const supabase = await criarClienteDeServidor();
  const { data, error } = await supabase
    .from("alocacoes_de_sala")
    .update({ status: conferido.data.status })
    .eq("id", conferido.data.id)
    .select("id");
  if (error) return recusa(error as ErroDoBanco);
  if (!data || data.length === 0) return { ok: false, erro: SEM_PERMISSAO };
  revalidar();
  return {
    ok: true,
    mensagem: conferido.data.status === "inativo" ? "Alocação retirada." : "Alocação devolvida.",
  };
}

/* ------------------------------------------------------------------ emenda de 08/12/2026 (US9 e US10): criar, apagar, dividir, juntar */

type LinhaLidaDoBanco = {
  id: string;
  tipo: LinhaDoPrevisto["tipo"];
  linha_mae_id: string | null;
  disciplina_id: string | null;
  rotulo: string;
  sigla: string | null;
  parte: string | null;
  turma_disciplina_instrutor_id: string | null;
  ch_prevista: number | null;
  conta_na_numeracao: boolean;
  ordem: number;
};

const paraLinha = (l: LinhaLidaDoBanco): LinhaGravada => ({
  id: l.id,
  tipo: l.tipo,
  linhaMaeId: l.linha_mae_id,
  disciplinaId: l.disciplina_id,
  rotulo: l.rotulo,
  sigla: l.sigla,
  parte: l.parte,
  designacaoId: l.turma_disciplina_instrutor_id,
  chPrevista: l.ch_prevista,
  contaNaNumeracao: l.conta_na_numeracao,
  ordem: l.ordem,
});

type TurmaParaCriar = {
  id: string;
  codigo: string;
  curso_id: string;
  curriculo_id: string | null;
  data_inicio: string | null;
  data_termino: string | null;
};

async function lerTurma(supabase: Cliente, id: string): Promise<TurmaParaCriar | null> {
  const { data } = await supabase
    .from("turmas")
    .select("id, codigo, curso_id, curriculo_id, data_inicio, data_termino")
    .eq("id", id)
    .maybeSingle();
  return (data as TurmaParaCriar | null) ?? null;
}

async function disciplinasDoCurriculo(
  supabase: Cliente,
  curriculoId: string | null,
): Promise<DisciplinaDoCurriculo[]> {
  if (curriculoId === null) return [];
  const { data } = await supabase
    .from("disciplinas")
    .select("id, cod_disciplina, nome_disciplina, carga_horaria_tempos, linhagem_id")
    .eq("curriculo_id", curriculoId)
    .eq("status", "ativo");
  return (
    (data ?? []) as {
      id: string;
      cod_disciplina: string;
      nome_disciplina: string;
      carga_horaria_tempos: number | null;
      linhagem_id: string | null;
    }[]
  ).map((d) => ({
    id: d.id,
    codigo: d.cod_disciplina,
    nome: d.nome_disciplina,
    chPrevista: d.carga_horaria_tempos,
    linhagemId: d.linhagem_id,
  }));
}

async function temPrevisto(supabase: Cliente, turmaId: string): Promise<boolean> {
  const { count } = await supabase
    .from("cronograma_linhas")
    .select("id", { count: "exact", head: true })
    .eq("turma_id", turmaId)
    .eq("status", "ativo")
    .neq("tipo", "semana_especial");
  return (count ?? 0) > 0;
}

/** Os dias de feriado ou LP de dia inteiro que alcançam a turma na janela — para o aviso da cópia. */
async function diasBloqueados(
  supabase: Cliente,
  turmaId: string,
  de: string,
  ate: string,
): Promise<{ data: string; descricao: string }[]> {
  const [feriados, paradas] = await Promise.all([
    supabase
      .from("feriados")
      .select(`data, descricao, impacto, ${COLUNAS_DA_ABRANGENCIA}`)
      .eq("status", "ativo")
      .gte("data", de)
      .lte("data", ate),
    supabase
      .from("dias_parados")
      .select("data, motivo, ta_inicial, turma_id")
      .eq("status", "ativo")
      .gte("data", de)
      .lte("data", ate),
  ]);
  const saida: { data: string; descricao: string }[] = [];
  for (const f of linhasComAbrangencia<{ data: string; descricao: string; impacto: string }>(
    feriados.data,
  )) {
    if (f.impacto === "dia_inteiro" && alcancaTurma(f.turmas, turmaId))
      saida.push({ data: f.data.slice(0, 10), descricao: f.descricao });
  }
  for (const p of (paradas.data ?? []) as {
    data: string;
    motivo: string;
    ta_inicial: number | null;
    turma_id: string | null;
  }[]) {
    if (p.ta_inicial === null && (p.turma_id === null || p.turma_id === turmaId))
      saida.push({ data: p.data.slice(0, 10), descricao: p.motivo });
  }
  return saida;
}

/**
 * US9: criar o cronograma de uma turma SEM previsto — do currículo (células vazias) ou copiando outra turma do mesmo curso
 * pela posição da semana. Grava pela RPC `gravar_previsto_da_turma` (tudo ou nada; a RLS e o porteiro valem).
 */
export async function criarCronograma(entrada: unknown): Promise<RespostaDoCronograma> {
  const conferido = esquemaDaCriacao.safeParse(entrada);
  if (!conferido.success)
    return { ok: false, erro: conferido.error.issues[0]?.message ?? "Dados inválidos." };
  const c = conferido.data;
  const supabase = await criarClienteDeServidor();
  const arquivada = await recusaSeTurmaArquivada(supabase, c.turmaId);
  if (arquivada) return { ok: false, erro: arquivada };
  const turma = await lerTurma(supabase, c.turmaId);
  if (turma === null) return { ok: false, erro: "A turma não existe mais." };
  if (await temPrevisto(supabase, turma.id))
    return {
      ok: false,
      erro: "Esta turma já tem cronograma. Edite-o na grade, ou exclua-o antes.",
    };
  const destino = await disciplinasDoCurriculo(supabase, turma.curriculo_id);

  let linhas;
  let avisos: readonly string[] = [];
  if (c.origem === "curriculo") {
    if (destino.length === 0)
      return {
        ok: false,
        erro: "O currículo da turma não tem disciplina ativa para montar a grade.",
      };
    const ficha = await lerLigacaoDaTurma(supabase, turma.id);
    if ("erro" in ficha) return { ok: false, erro: `Não foi possível criar: ${ficha.erro}` };
    // Spec 042: a disciplina com período na ficha já nasce com as semanas realçadas.
    const semAula = semanasSemAula(ficha.linhas, ficha.celulas);
    linhas = previstoDoCurriculo(destino).map((l) => {
      const periodo = ficha.ficha.find((f) => f.disciplinaId === l.disciplinaId);
      const segundas = periodo ? segundasDaJanela(periodo.inicio, periodo.termino) : [];
      return {
        ...l,
        celulas: Object.fromEntries(segundas.filter((s) => !semAula.has(s)).map((s) => [s, 0])),
      };
    });
  } else {
    const origemTurma = await lerTurma(supabase, c.turmaDeOrigemId as string);
    if (origemTurma === null) return { ok: false, erro: "A turma de origem não existe mais." };
    if (origemTurma.curso_id !== turma.curso_id)
      return { ok: false, erro: "Só se copia o cronograma de outra turma do MESMO curso." };
    const segundasDoDestino = segundasDaJanela(turma.data_inicio, turma.data_termino);
    if (segundasDoDestino.length === 0)
      return {
        ok: false,
        erro: "A turma não tem data de início e de término: sem semanas, não há para onde copiar.",
      };
    const [linhasDeOrigem, celulasDeOrigem, disciplinasDeOrigem, bloqueios, designacoes] =
      await Promise.all([
        supabase
          .from("cronograma_linhas")
          .select(
            "id, tipo, linha_mae_id, disciplina_id, rotulo, sigla, parte, turma_disciplina_instrutor_id, ch_prevista, conta_na_numeracao, ordem",
          )
          .eq("turma_id", origemTurma.id)
          .eq("status", "ativo"),
        supabase
          .from("cronograma_celulas")
          .select("linha_id, semana, ta")
          .eq("turma_id", origemTurma.id)
          .eq("status", "ativo")
          .limit(5000),
        disciplinasDoCurriculo(supabase, origemTurma.curriculo_id),
        diasBloqueados(
          supabase,
          turma.id,
          segundasDoDestino[0] as string,
          segundasDoDestino.at(-1) as string,
        ),
        lerDesignacoesDasTurmas(supabase, [origemTurma.id, turma.id]),
      ]);
    if (linhasDeOrigem.error) return recusa(linhasDeOrigem.error as ErroDoBanco);
    const lidas = ligarAsDesignacoes(
      ((linhasDeOrigem.data ?? []) as LinhaLidaDoBanco[]).map(paraLinha),
      designacoes.dados.filter((d) => d.turmaId === origemTurma.id),
    );
    if (!lidas.some((l) => l.tipo !== "semana_especial"))
      return { ok: false, erro: `A ${origemTurma.codigo} não tem cronograma para copiar.` };
    const celulas = (
      (celulasDeOrigem.data ?? []) as { linha_id: string; semana: string; ta: number }[]
    ).map((x) => ({ linhaId: x.linha_id, semana: x.semana, ta: x.ta }));
    // A posição da semana de origem conta da janela da turma de origem — e, se o previsto passa dela, das semanas gravadas.
    const segundasDeOrigem = [
      ...new Set([
        ...segundasDaJanela(origemTurma.data_inicio, origemTurma.data_termino),
        ...celulas.map((x) => x.semana),
      ]),
    ].sort();
    const copia = copiarDeOutraTurma({
      origem: {
        codigo: origemTurma.codigo,
        linhas: lidas,
        celulas,
        segundas: segundasDeOrigem,
        disciplinas: disciplinasDeOrigem,
      },
      destino: {
        segundas: segundasDoDestino,
        disciplinas: destino,
        diasBloqueados: bloqueios,
        designacoes: designacoes.dados.filter((d) => d.turmaId === turma.id),
      },
    });
    linhas = copia.linhas;
    avisos = copia.avisos;
  }

  const { error } = await supabase.rpc("gravar_previsto_da_turma", {
    p_turma: turma.id,
    p_linhas: loteDaRpc(linhas) as never,
  });
  if (error) return recusa(error as ErroDoBanco);
  const r = await acompanharPeriodo(supabase, turma.id);
  avisos = [...avisos, ...r.trocas];
  if (c.origem === "curriculo") {
    const realcadas = linhas.filter((l) => Object.keys(l.celulas).length > 0);
    if (realcadas.length > 0)
      avisos = [
        ...avisos,
        `Com as semanas do período da página da turma já realçadas, com 0: ${realcadas.map((l) => `«${l.rotulo}»`).join(", ")}.`,
      ];
  }
  revalidar();
  return {
    ok: true,
    mensagem:
      c.origem === "curriculo"
        ? `Cronograma criado a partir do currículo: ${linhas.length} linhas, sem carga — preencha na grade.${r.texto}`
        : `Cronograma copiado: ${linhas.length} linhas.${r.texto}`,
    avisos,
  };
}

/** Spec 042: realça, com 0, as semanas das disciplinas que têm período na página da turma e nenhuma semana aqui. */
export async function realcarPeriodosDaFicha(entrada: unknown): Promise<RespostaDoCronograma> {
  const conferido = esquemaDaTurmaDoCronograma.safeParse(entrada);
  if (!conferido.success)
    return { ok: false, erro: conferido.error.issues[0]?.message ?? "Dados inválidos." };
  const { turmaId } = conferido.data;
  const supabase = await criarClienteDeServidor();
  const arquivada = await recusaSeTurmaArquivada(supabase, turmaId);
  if (arquivada) return { ok: false, erro: arquivada };
  const lida = await lerLigacaoDaTurma(supabase, turmaId);
  if ("erro" in lida) return { ok: false, erro: `Nada foi realçado: ${lida.erro}` };
  const disciplinas = periodosSemSemanas(lida);
  const criar = disciplinas.flatMap((f) => realceDoPeriodo(lida, f.disciplinaId, f).criar);
  const erro = await gravarRealce(supabase, turmaId, {
    criar,
    retirarVazias: [],
    retirarComTempos: [],
  });
  const periodo = await acompanharPeriodo(
    supabase,
    turmaId,
    disciplinas.map((d) => d.disciplinaId),
  );
  revalidar();
  return erro === null
    ? {
        ok: true,
        mensagem: `Semanas realçadas com 0 em ${disciplinas.length} disciplina(s).${periodo.texto}`,
      }
    : { ok: false, erro: `Não foi possível: ${erro}` };
}

/** US9: excluir o cronograma da turma — EXCLUSÃO LÓGICA (regra 4): linhas e células inativas, a trilha guarda tudo. */
export async function excluirCronograma(entrada: unknown): Promise<RespostaDoCronograma> {
  const conferido = esquemaDaTurmaDoCronograma.safeParse(entrada);
  if (!conferido.success)
    return { ok: false, erro: conferido.error.issues[0]?.message ?? "Dados inválidos." };
  const { turmaId } = conferido.data;
  const supabase = await criarClienteDeServidor();
  const arquivada = await recusaSeTurmaArquivada(supabase, turmaId);
  if (arquivada) return { ok: false, erro: arquivada };
  const celulas = await supabase
    .from("cronograma_celulas")
    .update({ status: "inativo" })
    .eq("turma_id", turmaId)
    .eq("status", "ativo");
  if (celulas.error) return recusa(celulas.error as ErroDoBanco);
  const { data, error } = await supabase
    .from("cronograma_linhas")
    .update({ status: "inativo" })
    .eq("turma_id", turmaId)
    .eq("status", "ativo")
    .select("id");
  if (error) return recusa(error as ErroDoBanco);
  if (!data || data.length === 0) return { ok: false, erro: SEM_PERMISSAO };
  revalidar();
  return {
    ok: true,
    mensagem: `Cronograma excluído (${data.length} linhas). O histórico continua guardado.`,
  };
}

/**
 * US10: dividir uma disciplina em subitens (por instrutor ou parte). A carga que a disciplina já tinha vai para o PRIMEIRO
 * subitem — a soma da semana não muda —, e o Admin redistribui na grade.
 */
export async function dividirDisciplina(entrada: unknown): Promise<RespostaDoCronograma> {
  const conferido = esquemaDaDivisao.safeParse(entrada);
  if (!conferido.success)
    return { ok: false, erro: conferido.error.issues[0]?.message ?? "Dados inválidos." };
  const { turmaId, linhaId, partes } = conferido.data;
  const supabase = await criarClienteDeServidor();
  const arquivada = await recusaSeTurmaArquivada(supabase, turmaId);
  if (arquivada) return { ok: false, erro: arquivada };
  const [{ data: mae }, { count: subitens }, { data: celulas }] = await Promise.all([
    supabase
      .from("cronograma_linhas")
      .select("id, tipo, disciplina_id, rotulo")
      .eq("id", linhaId)
      .eq("turma_id", turmaId)
      .eq("status", "ativo")
      .maybeSingle(),
    supabase
      .from("cronograma_linhas")
      .select("id", { count: "exact", head: true })
      .eq("linha_mae_id", linhaId)
      .eq("status", "ativo"),
    supabase
      .from("cronograma_celulas")
      .select("id, semana, ta")
      .eq("linha_id", linhaId)
      .eq("status", "ativo"),
  ]);
  if (!mae) return { ok: false, erro: "A linha não existe mais." };
  if (mae.tipo !== "disciplina") return { ok: false, erro: "Só se divide linha de disciplina." };
  if ((subitens ?? 0) > 0)
    return {
      ok: false,
      erro: "A disciplina já está dividida. Junte os subitens antes de dividir de novo.",
    };

  // D-E11: o subitem por instrutor é uma designação da ficha — habilitado, e gravado pela ação da ficha.
  const comInstrutor = [
    ...new Set(partes.map((p) => p.instrutorId).filter((x): x is string => x !== null)),
  ];
  let tdiDe: ReadonlyMap<string, string> = new Map();
  if (comInstrutor.length > 0) {
    const disciplinaId = mae.disciplina_id as string | null;
    if (disciplinaId === null)
      return {
        ok: false,
        erro: "A linha não tem disciplina do currículo: não há a quem designar.",
      };
    const ficha = await fichaDaDisciplina(supabase, turmaId, disciplinaId);
    if ("erro" in ficha) return { ok: false, erro: `Não foi possível designar: ${ficha.erro}` };
    const aptos = await habilitados(supabase, disciplinaId, comInstrutor);
    if (comInstrutor.some((i) => !aptos.has(i)))
      return {
        ok: false,
        erro: "Há instrutor não habilitado nesta disciplina. Habilite-o no cadastro do instrutor (a mesma regra da ficha da turma).",
      };
    const novos = comInstrutor.filter((i) => !ficha.atuais.some((a) => a.instrutorId === i));
    const lista: InstrutorParaAFicha[] =
      novos.length === 0
        ? ficha.atuais.map((a) => ({
            instrutorId: a.instrutorId,
            chPrevistaTempos: a.chPrevistaTempos,
          }))
        : [...ficha.atuais.map((a) => a.instrutorId), ...novos].map((i) => ({
            instrutorId: i,
            chPrevistaTempos: null,
          }));
    const gravado = await gravarNaFicha(supabase, ficha, lista);
    if (!gravado.ok) return { ok: false, erro: `Não foi possível designar: ${gravado.erro}` };
    tdiDe = gravado.tdiDe;
  }

  let ordem = await proximaOrdem(supabase, turmaId);
  const novas = partes.map((p) => {
    const linha = {
      id: randomUUID(),
      turma_id: turmaId,
      tipo: "subitem" as const,
      linha_mae_id: linhaId,
      disciplina_id: mae.disciplina_id as string | null,
      rotulo: `↳ ${p.rotulo}`,
      parte: p.ehParte ? p.rotulo : null,
      turma_disciplina_instrutor_id:
        p.instrutorId === null ? null : (tdiDe.get(p.instrutorId) ?? null),
      ordem,
    };
    ordem += PASSO_DA_ORDEM;
    return linha;
  });
  const { error: eNovas } = await supabase.from("cronograma_linhas").insert(novas);
  if (eNovas) return recusa(eNovas as ErroDoBanco);
  const daMae = (celulas ?? []) as { id: string; semana: string; ta: number }[];
  if (daMae.length > 0) {
    const primeira = novas[0]?.id as string;
    const { error: eMove } = await supabase
      .from("cronograma_celulas")
      .insert(
        daMae.map((c) => ({ linha_id: primeira, turma_id: turmaId, semana: c.semana, ta: c.ta })),
      );
    if (eMove) return recusa(eMove as ErroDoBanco);
    const { error: eSai } = await supabase
      .from("cronograma_celulas")
      .update({ status: "inativo" })
      .in(
        "id",
        daMae.map((c) => c.id),
      );
    if (eSai) return recusa(eSai as ErroDoBanco);
  }
  const periodo = await acompanharPeriodo(supabase, turmaId, [mae.disciplina_id as string | null]);
  revalidar();
  return {
    ok: true,
    mensagem: `«${mae.rotulo}» dividida em ${partes.length}. A carga ficou no primeiro subitem — redistribua na grade.${periodo.texto}`,
  };
}

/** US10: juntar os subitens de volta na disciplina — a mãe fica com a soma por semana, e os subitens saem (inativos). */
export async function juntarSubitens(entrada: unknown): Promise<RespostaDoCronograma> {
  const conferido = esquemaDaJuncao.safeParse(entrada);
  if (!conferido.success)
    return { ok: false, erro: conferido.error.issues[0]?.message ?? "Dados inválidos." };
  const { turmaId, linhaId } = conferido.data;
  const supabase = await criarClienteDeServidor();
  const arquivada = await recusaSeTurmaArquivada(supabase, turmaId);
  if (arquivada) return { ok: false, erro: arquivada };
  const { data: subitens } = await supabase
    .from("cronograma_linhas")
    .select("id")
    .eq("linha_mae_id", linhaId)
    .eq("turma_id", turmaId)
    .eq("status", "ativo");
  const ids = ((subitens ?? []) as { id: string }[]).map((s) => s.id);
  if (ids.length === 0) return { ok: false, erro: "A disciplina não tem subitens para juntar." };
  const [{ data: dosSubitens }, { data: daMae }] = await Promise.all([
    supabase
      .from("cronograma_celulas")
      .select("id, linha_id, semana, ta")
      .in("linha_id", ids)
      .eq("status", "ativo"),
    supabase
      .from("cronograma_celulas")
      .select("id, linha_id, semana, ta")
      .eq("linha_id", linhaId)
      .eq("status", "ativo"),
  ]);
  const celulasDosSubitens = (
    (dosSubitens ?? []) as { id: string; linha_id: string; semana: string; ta: number }[]
  ).map((c) => ({ id: c.id, linhaId: c.linha_id, semana: c.semana, ta: c.ta }));
  const atuais = (
    (daMae ?? []) as { id: string; linha_id: string; semana: string; ta: number }[]
  ).map((c) => ({ id: c.id, linhaId: c.linha_id, semana: c.semana, ta: c.ta }));
  const soma = somaDosSubitens([...celulasDosSubitens, ...atuais]);
  // A mãe ganha células novas com a soma; as antigas dela e as dos subitens saem (inativas).
  const sair = [...celulasDosSubitens, ...atuais].map((c) => c.id);
  if (sair.length > 0) {
    const { error } = await supabase
      .from("cronograma_celulas")
      .update({ status: "inativo" })
      .in("id", sair);
    if (error) return recusa(error as ErroDoBanco);
  }
  // A semana com 0 fica: ela está realçada, só não tem tempos digitados (spec 042).
  const entrar = Object.entries(soma);
  if (entrar.length > 0) {
    const { error } = await supabase
      .from("cronograma_celulas")
      .insert(entrar.map(([semana, ta]) => ({ linha_id: linhaId, turma_id: turmaId, semana, ta })));
    if (error) return recusa(error as ErroDoBanco);
  }
  const { error: eLinhas } = await supabase
    .from("cronograma_linhas")
    .update({ status: "inativo" })
    .in("id", ids);
  if (eLinhas) return recusa(eLinhas as ErroDoBanco);
  const periodo = await acompanharPeriodo(supabase, turmaId, [
    await disciplinaDaLinha(supabase, linhaId),
  ]);
  revalidar();
  return {
    ok: true,
    mensagem: `Subitens juntados de volta (${ids.length}).${periodo.texto}`,
  };
}
