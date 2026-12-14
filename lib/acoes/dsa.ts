"use server";

/**
 * Server Actions do DSA — **lançar** (`RF-DSA-04`, `RF-AVAL-04` a `06`, `RF-EXTRA-01`, `Q-1`, `Q-7`,
 * `Q-8` · PR 2) e **mover, editar e excluir** (`RF-DSA-07`, `FR-029` a `FR-032`, `Q-12` · PR 4).
 *
 * ⚠️ **`safeParse` NA PRIMEIRA LINHA, SEM EXCEÇÃO.** Server Action é endpoint HTTP de fato.
 *
 * ⚠️ **O `id` É GERADO ANTES E O `insert` VAI SEM `RETURNING`** (gotcha 4.1): `INSERT … RETURNING`
 * exige que a linha passe também pela policy de `SELECT`, e `app.alcanca_turma` é `STABLE` — ela
 * **não enxerga a linha recém-inserida dentro do mesmo comando**. A recusa chegaria como
 * *"new row violates row-level security policy"*, mensagem que aponta para a ESCRITA e faz procurar
 * permissão de criar, que estava certa o tempo todo.
 *
 * ⚠️ **O `codigo` TAMBÉM É GERADO AQUI, e isso é medido:** `registros_aula.codigo`,
 * `avaliacoes.codigo` e `atividades_nao_letivas.codigo` são `NOT NULL` **sem `DEFAULT`** (medido em
 * 05/10/2026) — ao contrário de `unidades_ensino`, que tem sequência. Quem grava tem de nomear.
 *
 * ⚠️ **E O PORTEIRO DE HABILITAÇÃO É A ÚNICA DEFESA — ver a nota de `conferirHabilitacao`.**
 */
import { randomUUID } from "node:crypto";

import { revalidatePath } from "next/cache";

import { traduzirRecusa, type ErroDoBanco } from "@/lib/acoes/traducao-de-recusas";
import {
  avisoDeHabilitacao,
  podeAtuar,
  type Atuacao,
  type VinculoDeHabilitacao,
} from "@/lib/dominio/habilitacao";
import { avaliarODia, avaliarTetosDaSemana, type TetosDoDsa } from "@/lib/dominio/dsa/tetos";
import { COLUNAS_DA_ABRANGENCIA, linhasComAbrangencia } from "@/lib/calendario/abrangencia";
import { feriadosDaTurma } from "@/lib/dominio/calendario";
import { semanaIsoDe } from "@/lib/dominio/carga-semanal";
import { slotDoEstudoIndividual } from "@/lib/dominio/dsa/horario-do-bloco";
import { camposDoEstudoIndividual } from "@/lib/dominio/dsa/rotulos";
import {
  motivoDoBloqueio,
  recusaDeAulaNoDia,
  recusaDeAulaNoTempo,
  paradaQueCobre,
  rotuloDaParada,
  type ParadaDoDia,
  type FeriadoDoCalendario,
} from "@/lib/dominio/dsa/dia-bloqueado";
import { recusaForaDaEtapa } from "@/lib/dominio/dsa/etapa-presencial";
import { alertaForaDoPeriodo } from "@/lib/dominio/dsa/periodo-da-turma";
import {
  categoriaEfetiva,
  categoriaPeloTipo,
  contaComoDoBanco,
  recusaDaDescricaoNaEdicao,
  recusaPelaCategoria,
  type CategoriaDeAtividade,
  type ContaComo,
  type TipoDeAtividade,
} from "@/lib/dominio/categoria-pelo-tipo";
import {
  classificacaoNaEdicao,
  contaComoParaGravar,
  recusaDoVinculo,
} from "@/lib/dominio/atividades/lancamento-de-atividade";
import { avisoDoEmpurrao, empurrarEmCascata, ultimoTempoDoDia } from "@/lib/dominio/dsa/empurrar";
import { responsavelNaEdicao } from "@/lib/dominio/dsa/responsavel-na-edicao";
import { idDoLancamento } from "@/lib/dominio/dsa/posicao-herdada";
import {
  camposDaExclusao,
  estudosIndividuaisParaRemover,
  lancamentosParaLimpar,
} from "@/lib/dominio/dsa/limpar-semana";
import { recusaDosAdicionais } from "@/lib/dominio/dsa/instrutores-adicionais";
import { parPendenteDaAula } from "@/lib/dominio/dsa/instrutores-da-aula";
import {
  numeroDaProximaSessao,
  recusaDaSessaoDeAplicacao,
} from "@/lib/dominio/dsa/sessao-de-aplicacao";
import {
  instrumentoNaGravacao,
  instrumentosOferecidos,
  type InstrumentoOferecido,
} from "@/lib/dominio/dsa/instrumento-da-prova";
import { recusaDoNomeLivre, regraDoResponsavel } from "@/lib/dominio/responsavel";
import type { Json } from "@/lib/tipos/database";
import { datasDaSemanaIso } from "@/lib/dominio/carga-semanal";
import { STATUS_DE_AVALIACAO_VIVA } from "@/lib/dominio/avaliacao-viva";
import { temposDoDiaDaTurmaNoServidor } from "@/lib/acoes/regime-do-dia";
import { recusaSeTurmaArquivada } from "@/lib/acoes/turma-arquivada";
import { criarClienteDeServidor } from "@/lib/supabase/server";
import { ROTA_DA_FICHA_DA_TURMA, ROTA_DO_DSA } from "@/lib/navegacao/endereco-de-turma";
import {
  esquemaDaAtualizacao,
  esquemaDaEdicao,
  esquemaDaExclusao,
  esquemaDoBloco,
  esquemaDoEstudoIndividualDaSemana,
  esquemaDoMovimento,
  type Atualizacao,
  type Bloco,
  type OrigemDoFatoValidada,
} from "@/lib/validacao/dsa";

/** Um aviso que **não** bloqueia (`RN-DEG-02`). */
export type Aviso = { readonly codigo: string; readonly texto: string };

export type ResultadoDoLancamento =
  | { readonly ok: true; readonly id: string; readonly avisos: readonly Aviso[] }
  | { readonly ok: false; readonly mensagem: string; readonly campo?: string };

const falha = (mensagem: string, campo?: string): ResultadoDoLancamento =>
  campo === undefined ? { ok: false, mensagem } : { ok: false, mensagem, campo };

/**
 * Revalida as **três** rotas que mostram o mesmo número.
 *
 * ⚠️ A ficha da turma e o `/inicio` leem a CH executada da mesma view que a grade; revalidar só o
 * DSA deixaria os outros dois com o número velho — e ninguém veria por quê.
 */
function revalidar(): void {
  revalidatePath(ROTA_DO_DSA, "page");
  revalidatePath(ROTA_DA_FICHA_DA_TURMA, "page");
  revalidatePath("/inicio");
}

const primeira = (
  issues: readonly { message: string; path: readonly (string | number | symbol)[] }[],
) => ({
  mensagem: issues[0]?.message ?? "Dados inválidos.",
  campo: issues[0]?.path?.[0] === undefined ? undefined : String(issues[0]?.path?.[0]),
});

/**
 * O porteiro da habilitação (`RN-INST-01`, *Risco: Alto* · `FR-017`).
 *
 * ⚠️ **A SERVER ACTION É A ÚNICA DEFESA, E ISSO FOI MEDIDO EM 05/10/2026.** Não existe FK para
 * `instrutor_disciplina` nem gatilho em `registros_aula`/`avaliacoes`: o **banco não recusa** um
 * instrutor não habilitado. Quem recusa é esta função — e por isso o teste negativo dela confere o
 * **valor no banco** depois da tentativa, não só a mensagem na tela.
 *
 * ⚠️ **E `podeAtuar()` JÁ EXISTIA COM ZERO CONSUMIDORES** (medido): `lib/dominio/habilitacao.ts` foi
 * escrito com teste e nunca foi chamado — a mesma forma de defeito que criou a spec 011
 * (`encerrarSessao()` com teste e nenhum botão). Aqui ele ganha o primeiro consumidor real.
 *
 * ⚠️ **A DELIMITAÇÃO É DO MÓDULO, não daqui:** `EXIGE_HABILITACAO` distingue `ministrar` e
 * `responsavel` (exigem) de `avaliacao` e `vista_de_prova` (não exigem) — a `RN-INST-01` cobra
 * habilitação para **ministrar**, e fiscalizar prova não é ministrar.
 */
async function conferirHabilitacao(
  supabase: Awaited<ReturnType<typeof criarClienteDeServidor>>,
  atuacao: Atuacao,
  instrutorId: string,
  disciplinaId: string,
): Promise<string | null> {
  const [{ data }, { data: daFicha }] = await Promise.all([
    supabase
      .from("instrutor_disciplina")
      .select("instrutor_id, disciplina_id, status")
      .eq("instrutor_id", instrutorId)
      .eq("disciplina_id", disciplinaId),
    supabase
      .from("instrutores")
      .select("nome_completo, status")
      .eq("id", instrutorId)
      .maybeSingle(),
  ]);
  /*
   * ⚠️ **RD-1, D-5 (Bloco 11): o INATIVO não é escolhido no DSA** — a lista não o mostra, e quem o mandar por fora é
   *    recusado aqui, com o vínculo ativo ou não.
   */
  const ficha = daFicha as { nome_completo?: string; status?: string } | null;
  if (ficha && ficha.status !== "ativo") {
    return `${ficha.nome_completo ?? "O instrutor"} está inativo: não pode ser escolhido no DSA.`;
  }

  const vinculos: VinculoDeHabilitacao[] = (
    (data ?? []) as { instrutor_id: string; disciplina_id: string; status: string }[]
  ).map((v) => ({
    instrutorId: v.instrutor_id,
    disciplinaId: v.disciplina_id,
    status: v.status,
  }));

  if (podeAtuar(atuacao, instrutorId, disciplinaId, vinculos)) return null;

  /*
   * ⚠️ A frase **nomeia a habilitação que falta** e diz onde resolver. *"Instrutor não habilitado"*
   * sem o nome da disciplina manda a pessoa adivinhar qual vínculo criar.
   */
  const { data: disciplina } = await supabase
    .from("disciplinas")
    .select("cod_disciplina, nome_disciplina")
    .eq("id", disciplinaId)
    .maybeSingle();
  const nome = ficha?.nome_completo ?? "O instrutor";
  const d = disciplina as { cod_disciplina?: string; nome_disciplina?: string } | null;
  const qual = d ? `${d.cod_disciplina} — ${d.nome_disciplina}` : "nesta disciplina";
  return `${nome} não está habilitado em ${qual}. Habilite-o na ficha do instrutor.`;
}

/**
 * O **aviso** do aplicador sem habilitação na disciplina (spec 014, D-AV-3, FR-043): grava, e a tela diz.
 * ⚠️ A decisão é de `avisoDeHabilitacao` (módulo puro); aqui só se lê o vínculo e os nomes.
 */
async function avisoDoAplicador(
  supabase: Awaited<ReturnType<typeof criarClienteDeServidor>>,
  instrutorId: string,
  disciplinaId: string,
): Promise<string | null> {
  const [{ data: vinc }, { data: instrutor }, { data: disciplina }] = await Promise.all([
    supabase
      .from("instrutor_disciplina")
      .select("instrutor_id, disciplina_id, status")
      .eq("instrutor_id", instrutorId)
      .eq("disciplina_id", disciplinaId),
    supabase.from("instrutores").select("nome_completo").eq("id", instrutorId).maybeSingle(),
    supabase
      .from("disciplinas")
      .select("cod_disciplina, nome_disciplina")
      .eq("id", disciplinaId)
      .maybeSingle(),
  ]);
  const vinculos: VinculoDeHabilitacao[] = (
    (vinc ?? []) as { instrutor_id: string; disciplina_id: string; status: string }[]
  ).map((v) => ({ instrutorId: v.instrutor_id, disciplinaId: v.disciplina_id, status: v.status }));
  const d = disciplina as { cod_disciplina?: string; nome_disciplina?: string } | null;
  return avisoDeHabilitacao("avaliacao", instrutorId, disciplinaId, vinculos, {
    instrutor: (instrutor as { nome_completo?: string } | null)?.nome_completo ?? "O aplicador",
    disciplina: d ? `${d.cod_disciplina} — ${d.nome_disciplina}` : "nesta disciplina",
  });
}

/**
 * O teto recomendado, **lido de `config_parametros`** (Princípio VII, `RNF-NORM-08`).
 *
 * ⚠️ **PARÂMETRO NORMATIVO É DADO, NUNCA CONSTANTE DE CÓDIGO.** O PR B o semeou como
 * `dsa.teto_recomendado_semana`; escrever `25` aqui faria dois lugares para a mesma norma, e o dia
 * em que ela mudasse a tela discordaria do banco.
 *
 * ⚠️ **SÓ O RECOMENDADO, E A CHAVE DO TFM NÃO É MAIS PEDIDA** (`FR-001.3` e D-3 da spec 029): a
 * `RN-DIST-03` (a) foi emendada em 27/10/2026, e `dsa.teto_tfm_semana` (= 6) ficou no banco como
 * **dado inerte**. Pedi-la junto não seria inofensivo: até a emenda, a falta DELA devolvia `null`
 * e calava o recomendado de toda disciplina — e, pelo `return` antecipado de `vereditoDosTetos`,
 * também os alertas do dia. Uma linha que ninguém usa não pode ter esse poder.
 *
 * ⚠️ **AUSENTE, O TETO NÃO É INVENTADO: ele cala.** Um padrão escrito aqui transformaria "não
 * medi" em "o recomendado é 25" — e um alerta por número inventado é pior que alerta nenhum. Com o
 * parâmetro ausente o veredito **da semana** sai neutro, e a semente da migration garante que ele
 * exista.
 */
async function tetosDoBanco(
  supabase: Awaited<ReturnType<typeof criarClienteDeServidor>>,
): Promise<TetosDoDsa | null> {
  const { data } = await supabase
    .from("config_parametros")
    .select("valor")
    .eq("chave", "dsa.teto_recomendado_semana")
    .eq("status", "ativo");
  /*
   * `chave` não é única na tabela (há `ano_vigencia`), então nada de `maybeSingle`, que daria erro com
   * duas linhas e calaria o alerta: vale a última que chega, como o `Map` de antes da emenda fazia.
   */
  const linhas = (data ?? []) as { valor: string }[];
  const recomendado = Number(linhas[linhas.length - 1]?.valor);
  if (!Number.isFinite(recomendado)) return null;
  return { recomendadoSemana: recomendado };
}

/**
 * O veredito dos tetos e do dia para um lançamento de aula — **só alertas** desde 27/10/2026.
 *
 * ⚠️ **NENHUM TETO RECUSA MAIS.** O do TFM (`RN-DIST-03` (a)) era o único que bloqueava, e a emenda
 * de 27/10/2026 o tirou (spec 029, `FR-001`): o TFM passou a disciplina comum do recomendado. As
 * recusas que o DSA conserva não são teto e não passam por aqui — entre elas, o dia bloqueado no
 * calendário (`RN-EVT-04`, `recusaDoCalendario`), o dia fora da etapa presencial (`D-DSA-2`) e a
 * habilitação de quem ministra (`RN-INST-01`). Os chamadores
 * continuam testando `bloqueios` — sempre vazio — porque o tipo do módulo puro o mantém, e porque
 * tirar o teste esconderia uma recusa que alguém voltasse a pôr lá.
 *
 * ⚠️ **A CONTA INCLUI O QUE ESTÁ SENDO GRAVADO**, e o módulo puro diz isso no tipo
 * (*"TA já lançados nesta semana, **incluindo** o que está sendo gravado"*). Avaliar só o que já
 * existe deixaria de avisar exatamente o lançamento que passa do recomendado.
 *
 * ⚠️ **ELE RODA ANTES DO `insert`**, e a ordem nasceu do TFM, que recusava: gravar e depois
 * conferir deixaria a semana acima do teto. Sem bloqueio, ela não muda nada — os alertas acompanham
 * a gravação de qualquer modo —, e fica para não reabrir a corrida no dia em que um bloqueio voltar.
 */
async function vereditoDosTetos(
  supabase: Awaited<ReturnType<typeof criarClienteDeServidor>>,
  entrada: {
    readonly turmaId: string;
    readonly cursoId: string;
    readonly data: string;
    readonly taInicial: number;
    readonly tempos: number;
    readonly disciplinaId: string | null;
    /**
     * O fato a **desconsiderar** na contagem — o próprio, quando se está MOVENDO.
     *
     * ⚠️ **SEM ELE, MOVER UM BLOCO DENTRO DA MESMA SEMANA CONTA O BLOCO DUAS VEZES**: uma disciplina
     * de 15 TA movida de terça para quinta viraria 30 na conta, e o movimento sairia com o alerta do
     * recomendado (25), dizendo que a pessoa passou de um limite que ela não passou. Até a emenda de
     * 27/10/2026 o mesmo erro RECUSAVA um TFM de 6 TA movido; hoje ele só avisaria — e um aviso por
     * conta errada continua pior que aviso nenhum.
     */
    readonly ignorarFatoId?: string;
  },
): Promise<{ readonly bloqueios: readonly string[]; readonly alertas: readonly string[] }> {
  const semana = semanaIsoDe(entrada.data);
  if (semana === null) return { bloqueios: [], alertas: [] };
  /*
   * ⚠️ **SEM O RECOMENDADO, CALA SÓ A SEMANA** (`RN-DEG-01`): a ausência do parâmetro tira o alerta que
   *    depende dele, e não os do DIA (acima do regime, TA excepcional), que não o leem. Até 27/10/2026 o
   *    `null` voltava aqui com um `return` e calava os dois — e o `null` vinha também da chave do TFM.
   */
  const tetos = await tetosDoBanco(supabase);

  /*
   * ⚠️ **O PRÓPRIO SAI PELO ID DO LANÇAMENTO, NÃO PELO `fato_id` DA VIEW** (`RN-AV-12`, 16/10/2026): na sessão de
   *    aplicação e na de vista o `fato_id` é o DA AVALIAÇÃO, e um `.neq("fato_id", <id da sessão>)` não tirava a
   *    sessão movida da conta — ela contava duas vezes. Quem traduz é `idDoLancamento`, o mesmo da grade.
   */
  const ocupacaoDaSemana = supabase
    /* Spec 024 (RP-0): o teto confere a semana como a tela a mostra — o salvo com o rascunho por cima. */
    .from("vw_ocupacao_do_dsa")
    .select("fato_id, origem, sessao_id, data, disciplina_id, tempos_consumidos, ta_final")
    .eq("turma_id", entrada.turmaId)
    .gte("data", semana.segunda)
    .lte("data", semana.domingo);

  const [ocupacaoRes, discRes, temposDoRegime] = await Promise.all([
    ocupacaoDaSemana,
    entrada.disciplinaId === null
      ? Promise.resolve({ data: null })
      : supabase
          .from("disciplinas")
          .select("nome_disciplina")
          .eq("id", entrada.disciplinaId)
          .maybeSingle(),
    /* Spec 018 (C-9, C-16): o regime da TURMA, senão o do curso — o excepcional é o que passa dele. */
    temposDoDiaDaTurmaNoServidor(supabase, {
      turmaId: entrada.turmaId,
      cursoId: entrada.cursoId,
      /* RD-3 (D-14): o regime da SEMANA do lançamento. */
      data: entrada.data,
    }),
  ]);

  const ocupacao = (
    (ocupacaoRes.data ?? []) as {
      fato_id: string;
      origem: string;
      sessao_id: string | null;
      data: string;
      disciplina_id: string | null;
      tempos_consumidos: number | null;
      ta_final: number | null;
    }[]
  ).filter(
    (o) =>
      entrada.ignorarFatoId === undefined ||
      idDoLancamento({ origem: o.origem, fatoId: o.fato_id, sessaoId: o.sessao_id }) !==
        entrada.ignorarFatoId,
  );

  /* O que a disciplina já tem na semana, MAIS o que está entrando. */
  const jaNaSemana = ocupacao
    .filter((o) => entrada.disciplinaId !== null && o.disciplina_id === entrada.disciplinaId)
    .reduce((soma, o) => soma + (o.tempos_consumidos ?? 0), 0);
  const nome = (discRes.data as { nome_disciplina?: string } | null)?.nome_disciplina ?? "";

  const daSemana =
    nome === "" || tetos === null
      ? { bloqueios: [], alertas: [] }
      : avaliarTetosDaSemana([{ nome, taNaSemana: jaNaSemana + entrada.tempos }], tetos);

  /* O dia: o que já há nele, mais o que entra. */
  const noDia = ocupacao
    .filter((o) => o.data === entrada.data)
    .reduce((soma, o) => soma + (o.tempos_consumidos ?? 0), 0);
  const regime = temposDoRegime;
  const doDia = avaliarODia({
    taLancadosNoDia: noDia + entrada.tempos,
    temposDoRegime: regime ?? null,
    /* O TA excepcional é o que passa dos tempos do regime — ele existe e é ALERTA. */
    usouExcepcional: regime != null && entrada.taInicial + entrada.tempos - 1 > regime,
  });

  return {
    bloqueios: [...daSemana.bloqueios, ...doDia.bloqueios],
    alertas: [...daSemana.alertas, ...doDia.alertas],
  };
}

/** A disciplina de um bloco de aula: a da UE quando há UE, a da coluna quando não há. */
async function disciplinaDoBloco(
  supabase: Awaited<ReturnType<typeof criarClienteDeServidor>>,
  bloco: Extract<Bloco, { tipo: "aula" }>,
): Promise<string | null> {
  if (bloco.disciplinaId !== null) return bloco.disciplinaId;
  if (bloco.unidadeEnsinoId === null) return null;
  const { data } = await supabase
    .from("unidades_ensino")
    .select("disciplina_id")
    .eq("id", bloco.unidadeEnsinoId)
    .maybeSingle();
  return (data as { disciplina_id?: string } | null)?.disciplina_id ?? null;
}

/**
 * O porteiro do calendário (`RN-EVT-04`, decisão de Bernardo Villas Boas de 07/10/2026): aula não
 * entra em dia de feriado de dia inteiro **ativo**.
 *
 * ⚠️ **QUEM DECIDE QUAL DIA ESTÁ BLOQUEADO É `motivoDoBloqueio`** — a mesma função que pinta o dia na
 * grade. Aqui só se lê o calendário daquela data; o `status` vem junto e a função o confere, para
 * que o feriado inativado (regra 4) não recuse nada.
 *
 * ⚠️ **A SERVER ACTION É A DEFESA, NÃO A TELA.** A grade marca o dia e abre o formulário mesmo assim:
 * a recusa chega daqui, com a frase da decisão. Não há `CHECK` nem gatilho, de propósito — a carga das
 * planilhas e o histórico podem ter aula num dia que o calendário só bloqueou depois (ver a regra).
 */
async function recusaDoCalendario(
  supabase: Awaited<ReturnType<typeof criarClienteDeServidor>>,
  data: string,
  dataAtual: string | null = null,
  alvo: { turmaId: string; taInicial: number | null; tempos: number | null } | null = null,
): Promise<string | null> {
  const [{ data: linhas }, paradas] = await Promise.all([
    supabase
      .from("feriados")
      .select(`data, descricao, impacto, status, ${COLUNAS_DA_ABRANGENCIA}`)
      .eq("data", data)
      .eq("status", "ativo"),
    alvo === null ? Promise.resolve([] as ParadaDoDia[]) : paradasDoPeriodo(supabase, data, data),
  ]);
  /* Spec 023 (D-4): o feriado de turmas escolhidas só recusa aula nelas. */
  const lidas = linhasComAbrangencia<FeriadoDoCalendario>(linhas);
  const feriados = alvo === null ? lidas : feriadosDaTurma(lidas, alvo.turmaId);
  if (alvo === null) return recusaDeAulaNoDia({ data, dataAtual, feriados });
  return recusaDeAulaNoTempo({ data, dataAtual, feriados, paradas, ...alvo });
}

/**
 * As paradas que bloqueiam aula no período (spec 014, emenda D-AA-13): os dias parados ativos (da
 * turma ou globais) e os TR com `bloqueia_aula`. A RLS recorta as da turma ao alcance de quem lê.
 */
async function paradasDoPeriodo(
  supabase: Awaited<ReturnType<typeof criarClienteDeServidor>>,
  de: string,
  ate: string,
): Promise<ParadaDoDia[]> {
  const [dias, trs] = await Promise.all([
    supabase
      .from("dias_parados")
      .select(
        "data, turma_id, ta_inicial, tempos, motivo, status, tipo:config_listas!dias_parados_tipo_parada_id_fkey(valor)",
      )
      .eq("status", "ativo")
      .gte("data", de)
      .lte("data", ate),
    supabase
      .from("atividades_nao_letivas")
      .select("id, data, turma_id, ta_inicial, tempos_consumidos, descricao, status")
      .eq("status", "ativo")
      .eq("bloqueia_aula", true)
      .gte("data", de)
      .lte("data", ate),
  ]);
  return [
    ...((dias.data ?? []) as unknown as LinhaDeDiaParado[]).map((d) => ({
      data: d.data,
      turmaId: d.turma_id,
      taInicial: d.ta_inicial,
      tempos: d.tempos,
      tipo: d.tipo?.valor ?? "NT",
      motivo: d.motivo,
      status: d.status,
    })),
    ...((trs.data ?? []) as unknown as LinhaDeTrBloqueante[]).map((t) => ({
      data: t.data,
      turmaId: t.turma_id,
      taInicial: t.ta_inicial,
      tempos: t.tempos_consumidos,
      tipo: "TR",
      motivo: t.descricao,
      status: t.status,
      fatoId: t.id,
    })),
  ];
}

type LinhaDeDiaParado = {
  data: string;
  turma_id: string | null;
  ta_inicial: number | null;
  tempos: number | null;
  motivo: string;
  status: string;
  tipo: { valor: string } | null;
};
type LinhaDeTrBloqueante = {
  id: string;
  data: string;
  turma_id: string | null;
  ta_inicial: number | null;
  tempos_consumidos: number | null;
  descricao: string;
  status: string;
};

/**
 * O porteiro da etapa presencial (`D-DSA-2`, decisão de Bernardo Villas Boas de 08/10/2026): turma
 * semipresencial não recebe lançamento em dia fora da etapa presencial cadastrada.
 *
 * ⚠️ **QUEM DECIDE É `recusaForaDaEtapa`** — a mesma função que faz a tela trocar a grade pela frase
 * *"Etapa a distância — sem DSA nesta semana"*. Aqui só se lê a turma.
 *
 * ⚠️ **SEM JANELA NÃO RECUSA** (`RN-DEG-01`): a decisão manda avisar e não bloquear, e quem avisa é a
 * tela. ⚠️ **E TURMA ILEGÍVEL TAMBÉM NÃO**: sem a linha não há modalidade, e a gravação seguinte é
 * quem esbarra na RLS — inventar uma recusa de etapa ali diria uma coisa falsa.
 */
async function recusaDaEtapa(
  supabase: Awaited<ReturnType<typeof criarClienteDeServidor>>,
  turmaId: string | null,
  data: string,
): Promise<{ readonly recusa: string | null; readonly alertaDoPeriodo: string | null }> {
  if (turmaId === null) return { recusa: null, alertaDoPeriodo: null };
  const { data: turma } = await supabase
    .from("turmas")
    .select(
      "modalidade, inicio_etapa_presencial, termino_etapa_presencial, data_inicio, data_termino",
    )
    .eq("id", turmaId)
    .maybeSingle();
  if (!turma) return { recusa: null, alertaDoPeriodo: null };
  return {
    recusa: recusaForaDaEtapa(
      {
        modalidade: (turma.modalidade as string | null) ?? null,
        inicioEtapaPresencial: (turma.inicio_etapa_presencial as string | null) ?? null,
        terminoEtapaPresencial: (turma.termino_etapa_presencial as string | null) ?? null,
      },
      data,
    ),
    /* Bloco 22 (spec 038, TC-037): o dia fora do período da turma é ALERTA, nunca recusa (`RN-DEG-02`). */
    alertaDoPeriodo: alertaForaDoPeriodo(
      {
        inicio: (turma.data_inicio as string | null) ?? null,
        termino: (turma.data_termino as string | null) ?? null,
      },
      data,
    ),
  };
}

/** Uma operação de `public.gravar_lancamentos_em_transacao` — aplicada junto com as outras, ou nada. */
/** Um valor de coluna: os escalares e a lista de texto (`outros_instrutores`, spec 014 FR-046). */
type Valor = string | number | null | readonly string[];

type Operacao = {
  readonly acao: "inserir" | "atualizar";
  readonly tabela: string;
  readonly id?: string;
  readonly campos: Record<string, Valor>;
};

const PALAVRA_DA_ORIGEM: Readonly<Record<string, string>> = {
  aula: "aula",
  avaliacao: "avaliação",
  sessao_aplicacao: "sessão de aplicação",
  vista_prova: "vista de prova",
  atividade_nao_letiva: "atividade",
};

/**
 * A cascata da `D-DSA-3` no dia — **quem decide é `empurrarEmCascata`**, em `lib/dominio/dsa/empurrar.ts`.
 * Aqui só se lê a ocupação da turma naquele dia, o regime e os códigos das disciplinas, e se traduz o
 * resultado em operações para a função transacional.
 *
 * ⚠️ **OS EMPURRADOS FICAM NO MESMO DIA, e por isso feriado, etapa presencial e teto semanal da
 * disciplina não mudam para eles** — o dia é o mesmo do bloco (já conferido), e a semana é a mesma (a
 * soma da disciplina não muda). É o que a decisão chama de *"passa pelas mesmas regras do mover"*.
 * (Até 27/10/2026 o teto semanal em jogo era o do TFM, que recusava; desde a emenda da `RN-DIST-03`
 * (a), o único teto semanal é o recomendado, que só alerta — spec 029, `FR-001`.)
 *
 * ⚠️ **SÓ A OCUPAÇÃO DESTA TURMA** (`turma_id = …`): a atividade global vale para todas e não se empurra.
 */
async function cascataDaTurma(
  supabase: Awaited<ReturnType<typeof criarClienteDeServidor>>,
  entrada: {
    readonly turmaId: string | null;
    readonly cursoId: string | null;
    readonly data: string;
    readonly taInicial: number;
    readonly tempos: number;
    readonly fatoId?: string;
  },
): Promise<
  | { readonly ok: true; readonly operacoes: readonly Operacao[]; readonly aviso: string | null }
  | { readonly ok: false; readonly mensagem: string }
> {
  if (entrada.turmaId === null) return { ok: true, operacoes: [], aviso: null };
  const turmaId = entrada.turmaId;
  const [ocupacaoRes, temposDoRegime, paradas, apoiosRes] = await Promise.all([
    supabase
      /* Spec 024 (RP-0): a cascata empurra o que a tela mostra — o salvo com o rascunho por cima. */
      .from("vw_ocupacao_do_dsa")
      .select("fato_id, origem, ta_inicial, tempos_consumidos, disciplina_id, sessao_id")
      .eq("turma_id", entrada.turmaId)
      .eq("data", entrada.data),
    /* Spec 018 (C-9): a parede da cascata é o último tempo do regime da TURMA, senão o do curso. */
    temposDoDiaDaTurmaNoServidor(supabase, {
      turmaId,
      cursoId: entrada.cursoId,
      data: entrada.data,
    }),
    paradasDoPeriodo(supabase, entrada.data, entrada.data),
    supabase
      .from("atividades_nao_letivas")
      .select("id")
      .eq("turma_id", turmaId)
      .eq("data", entrada.data)
      .eq("categoria_normativa", "Apoio_Individualizado")
      .eq("status", "ativo"),
  ]);
  /*
   * ⚠️ O APOIO INDIVIDUALIZADO CONVIVE COM A AULA NO MESMO TEMPO (spec 014, A-6): não empurra e não é
   *    empurrado — alunos diferentes, atividades diferentes.
   */
  const apoios = new Set(((apoiosRes.data ?? []) as { id: string }[]).map((a) => a.id));
  if (entrada.fatoId !== undefined && apoios.has(entrada.fatoId))
    return { ok: true, operacoes: [], aviso: null };
  // O tempo parado é PAREDE (spec 014, FR-028): a parada da turma ou global não se empurra.
  const daTurma = paradas.filter((p) => p.turmaId === null || p.turmaId === turmaId);
  const naoEmpurraveis = new Set(daTurma.map((p) => p.fatoId).filter((f) => f !== undefined));
  /*
   * ⚠️ **A SESSÃO SE IDENTIFICA PELA SESSÃO** (spec 014, FR-041, T207; `RN-AV-12`, 16/10/2026): a view entrega o
   *    `fato_id` da avaliação e o `sessao_id` da sessão de vista OU de aplicação; com N sessões, N linhas teriam o
   *    mesmo `fato_id`. O id é o da sessão — pela MESMA `idDoLancamento` da grade.
   */
  const linhas = (
    (ocupacaoRes.data ?? []) as {
      fato_id: string;
      origem: string;
      ta_inicial: number | null;
      tempos_consumidos: number | null;
      disciplina_id: string | null;
      sessao_id: string | null;
    }[]
  )
    .map((l) => ({
      ...l,
      fato_id: idDoLancamento({ origem: l.origem, fatoId: l.fato_id, sessaoId: l.sessao_id }),
    }))
    .filter(
      (l) =>
        l.ta_inicial !== null &&
        l.fato_id !== entrada.fatoId &&
        !naoEmpurraveis.has(l.fato_id) &&
        !apoios.has(l.fato_id),
    );

  const ids = [
    ...new Set(linhas.map((l) => l.disciplina_id).filter((d): d is string => d !== null)),
  ];
  const { data: discs } =
    ids.length === 0
      ? { data: [] }
      : await supabase.from("disciplinas").select("id, cod_disciplina").in("id", ids);
  const codigo = new Map(
    ((discs ?? []) as { id: string; cod_disciplina: string }[]).map((d) => [
      d.id,
      d.cod_disciplina,
    ]),
  );
  const origemDe = new Map(linhas.map((l) => [l.fato_id, l.origem]));

  const resultado = empurrarEmCascata({
    bloco: {
      taInicial: entrada.taInicial,
      tempos: entrada.tempos,
      ...(entrada.fatoId === undefined ? {} : { fatoId: entrada.fatoId }),
    },
    doDia: linhas.map((l) => {
      const palavra = PALAVRA_DA_ORIGEM[l.origem] ?? "lançamento";
      const cod = l.disciplina_id === null ? undefined : codigo.get(l.disciplina_id);
      return {
        fatoId: l.fato_id,
        rotulo: cod === undefined ? palavra : `${palavra} de ${cod}`,
        taInicial: l.ta_inicial as number,
        tempos: l.tempos_consumidos ?? 1,
      };
    }),
    ultimoTempo: ultimoTempoDoDia(temposDoRegime),
    data: entrada.data,
    paredes: daTurma.map((p) => ({
      rotulo: rotuloDaParada(p),
      taInicial: p.taInicial,
      tempos: p.tempos,
    })),
  });
  if (resultado.tipo === "recusa") return { ok: false, mensagem: resultado.mensagem };

  const operacoes: Operacao[] = resultado.empurrados.map((e) => {
    const origem = (origemDe.get(e.fatoId) ?? "aula") as OrigemDoFatoValidada;
    return {
      acao: "atualizar",
      tabela: TABELA_DA_ORIGEM[origem],
      id: e.fatoId,
      campos: { ta_inicial: e.paraTa },
    };
  });
  return { ok: true, operacoes, aviso: avisoDoEmpurrao(resultado.empurrados, entrada.data) };
}

/**
 * Os instrumentos que a prova SEM item pode ter (A2 do desenho de 15/10/2026): os ativos de
 * `instrumentos_avaliacao`, menos a OD — pela MESMA função que monta a escolha do formulário.
 */
async function instrumentosDoBanco(
  supabase: Awaited<ReturnType<typeof criarClienteDeServidor>>,
): Promise<readonly InstrumentoOferecido[]> {
  const { data } = await supabase
    .from("config_listas")
    .select("id, valor, rotulo_exibicao, ativo")
    .eq("lista", "instrumentos_avaliacao");
  return instrumentosOferecidos(
    (
      (data ?? []) as {
        id: string;
        valor: string;
        rotulo_exibicao: string | null;
        ativo: boolean;
      }[]
    ).map((l) => ({ id: l.id, valor: l.valor, rotulo: l.rotulo_exibicao, ativo: l.ativo })),
  );
}

/**
 * Aplica as operações numa transação só — devolve a frase da recusa, ou `true`.
 *
 * ⚠️ **SPEC 024 (RP-0): TODA ESCRITA DO DSA É RASCUNHO**, e esta é a única porta: `gravar_rascunho_do_dsa` grava a
 *    inserção como rascunho e a edição de um salvo como a sombra dele (o salvo continua contando até o Salvar), e
 *    recusa semana publicada (RP-1). As formas antigas (`insert`/`update` direto) passaram todas por aqui.
 */
async function gravarEmTransacao(
  supabase: Awaited<ReturnType<typeof criarClienteDeServidor>>,
  operacoes: readonly Operacao[],
  cursoId: string | null,
): Promise<true | string> {
  const { error } = await supabase.rpc("gravar_rascunho_do_dsa", {
    p_operacoes: operacoes as unknown as Json,
  });
  if (error) {
    return traduzirRecusa(
      error as ErroDoBanco,
      await contextoDoCurso(supabase, cursoId, "lançamento"),
    );
  }
  return true;
}

/** Os alertas de sempre, mais o do empurrão (`D-DSA-3`), no formato que a tela lê. */
function comAviso(alertas: readonly string[], empurrao: string | null): readonly Aviso[] {
  return [...alertas, ...(empurrao === null ? [] : [empurrao])].map((texto, i) => ({
    codigo: `alerta-${i}`,
    texto,
  }));
}

/**
 * Grava um bloco (`RF-DSA-04`).
 *
 * ⚠️ **ELA É O CONTRATO DO ÉPICO 12:** o motor de prévia produz `Bloco` por função pura e chama
 * **esta** função. Nada aqui lê formulário.
 */
export async function lancar(entrada: unknown): Promise<ResultadoDoLancamento> {
  const conferido = esquemaDoBloco.safeParse(entrada);
  if (!conferido.success) {
    const { mensagem, campo } = primeira(conferido.error.issues);
    return falha(mensagem, campo);
  }
  const bloco = conferido.data;
  const supabase = await criarClienteDeServidor();
  /* D-COR-5: a turma arquivada é somente leitura — o DSA dela não recebe (spec 017, FR-004.4). */
  if (bloco.turmaId !== null) {
    const arquivada = await recusaSeTurmaArquivada(supabase, bloco.turmaId);
    if (arquivada) return falha(arquivada);
  }
  const id = randomUUID();
  const marca = `DSA-${Date.now().toString(36).toUpperCase()}`;

  /*
   * ⚠️ **`D-DSA-2`: O DIA FORA DA ETAPA PRESENCIAL VEM ANTES DE TUDO, PARA TODO TIPO DE BLOCO.** A
   * semana da etapa a distância não tem DSA — nem aula, nem avaliação, nem atividade —, e a tela
   * que esconde a grade não é a defesa: esta ação é endpoint HTTP de fato.
   */
  const daEtapa = await recusaDaEtapa(supabase, bloco.turmaId, bloco.data);
  if (daEtapa.recusa !== null) return falha(daEtapa.recusa);
  /* Bloco 22 (spec 038, TC-037): o dia fora do período da turma entra como o primeiro aviso, para todo tipo de bloco. */
  const comPeriodo = (alertas: readonly string[]): readonly string[] =>
    daEtapa.alertaDoPeriodo === null ? alertas : [daEtapa.alertaDoPeriodo, ...alertas];

  /*
   * ⚠️ **SPEC 014, FR-011: A CATEGORIA DA ATIVIDADE SAI DO TIPO.** Lê o tipo escolhido, deriva a
   * categoria pela mesma regra do banco e confere as regras que dependem dela antes de gravar.
   */
  let categoriaDaAtividade: CategoriaDeAtividade | null = null;
  /* RA-4 (Bloco 18): o «Conta como» que se grava — a escolha igual ao padrão do tipo vira nula (nula = o padrão). */
  let contaComoDaAtividade: ContaComo | null = null;
  if (bloco.tipo === "atividade") {
    const { data: tipoLido, error: erroDoTipo } = await supabase
      .from("config_listas")
      .select("id, valor, ativo, metadados")
      .eq("id", bloco.tipoAtividadeId)
      .eq("lista", "tipos_atividade")
      .maybeSingle();
    /* «Não li» não é «não existe» (RN-DEG-01): a falha da leitura chega como falha, e não como tipo inválido. */
    if (erroDoTipo) return falha(traduzirRecusa(erroDoTipo as ErroDoBanco));
    categoriaDaAtividade =
      tipoLido === null || tipoLido.ativo === false
        ? null
        : categoriaPeloTipo(tipoLido as unknown as TipoDeAtividade);
    if (categoriaDaAtividade === null) {
      return falha("Escolha um tipo de atividade da lista.", "tipoAtividadeId");
    }
    /* Spec 029, FR-002: a descrição vai junto — só o Estudo Individual a dispensa, e o esquema não sabe a categoria. */
    /*
     * RA-4 (Bloco 18, spec 033): a categoria do TIPO é o padrão; o «Conta como» troca para AEC, TAD ou TR, ou faz a
     * atividade contar como «TA da disciplina» (que exige a disciplina). A recusa é a mesma função, com a escolha.
     */
    contaComoDaAtividade = contaComoParaGravar(categoriaDaAtividade, bloco.contaComo);
    const recusa = recusaPelaCategoria({
      categoria: categoriaDaAtividade,
      turmaId: bloco.turmaId,
      disciplinaId: bloco.disciplinaId,
      quantidadeAlunos: bloco.quantidadeAlunos,
      descricao: bloco.descricao,
      contaComo: contaComoDaAtividade,
    });
    if (recusa !== null) return falha(recusa.mensagem, recusa.campo);
    /* FR-003.3: o vínculo «Cumpre», no máximo um, só na atividade de turma de AEC/TAD/TR. O banco confere o alvo. */
    const doVinculo = recusaDoVinculo({
      categoriaDoTipo: categoriaDaAtividade,
      turmaId: bloco.turmaId,
      atividadePrevistaId: bloco.atividadePrevistaId,
      /* Bloco 22 (TC-031): o evento do catálogo das APOINST segue a mesma regra da APOINST planejada. */
      apoinstId: bloco.apoinstId ?? bloco.apoinstEventoId,
    });
    if (doVinculo !== null) return falha(doVinculo.mensagem, doVinculo.campo);
    if (bloco.apoinstEventoId !== null && bloco.turmaId !== null) {
      const recusaDoEvento = await recusaDoEventoDaTurma(
        supabase,
        bloco.apoinstEventoId,
        bloco.turmaId,
      );
      if (recusaDoEvento !== null) return falha(recusaDoEvento, "apoinstEventoId");
    }
    /*
     * ⚠️ `RN-RESP-1` (15/10/2026): o «outro responsável (nome livre)» só onde a regra da CATEGORIA o aceita — e quem
     *    confere é o servidor, não a tela (a regra de negócio nunca mora só na UI). Hoje toda categoria aceita.
     */
    const semNomeLivre = recusaDoNomeLivre(
      regraDoResponsavel({ tipo: "atividade", categoria: categoriaDaAtividade }),
      bloco.responsavelExterno,
    );
    if (semNomeLivre !== null) return falha(semNomeLivre, "responsavelExterno");
  }

  /*
   * ⚠️ **`RN-AV-12`: A SESSÃO DE APLICAÇÃO É DA PROVA, E A PROVA É LIDA ANTES DA CASCATA** (16/10/2026). O servidor
   *    confere — e não a tela — que ela é desta turma, está viva e foi aplicada no dia ou antes
   *    (`recusaDaSessaoDeAplicacao`); o número é o seguinte ao maior ATIVO, mínimo 2 (`numeroDaProximaSessao`). O
   *    curso dela dá o regime para a cascata, que a sessão empurra como qualquer bloco (`D-DSA-3`).
   */
  let provaDaSessao: { readonly cursoId: string; readonly numero: number } | null = null;
  if (bloco.tipo === "sessao_aplicacao") {
    const [{ data: provaLida, error: erroProva }, { data: sessoesAtivas, error: erroSessoes }] =
      await Promise.all([
        supabase
          .from("avaliacoes")
          .select("turma_id, curso_id, status, data_avaliacao")
          .eq("id", bloco.avaliacaoId)
          .maybeSingle(),
        supabase
          .from("sessoes_de_aplicacao")
          .select("numero")
          .eq("avaliacao_id", bloco.avaliacaoId)
          .eq("status", "ativo"),
      ]);
    if (erroProva) return falha(traduzirRecusa(erroProva as ErroDoBanco));
    if (erroSessoes) return falha(traduzirRecusa(erroSessoes as ErroDoBanco));
    const p = provaLida as {
      turma_id: string;
      curso_id: string;
      status: string;
      data_avaliacao: string | null;
    } | null;
    const recusa = recusaDaSessaoDeAplicacao({
      prova:
        p === null
          ? null
          : { turmaId: p.turma_id, status: p.status, dataAvaliacao: p.data_avaliacao },
      turmaId: bloco.turmaId,
      dia: bloco.data,
    });
    if (recusa !== null || p === null) {
      return falha(recusa ?? "Não encontrei esta prova.", "avaliacaoId");
    }
    provaDaSessao = {
      cursoId: p.curso_id,
      numero: numeroDaProximaSessao(
        ((sessoesAtivas ?? []) as { numero: number }[]).map((x) => x.numero),
      ),
    };
  }
  const cursoDoBloco = "cursoId" in bloco ? bloco.cursoId : (provaDaSessao?.cursoId ?? null);

  /*
   * ⚠️ **`D-DSA-3`: O BLOCO NOVO EMPURRA OS SEGUINTES** (decisão de Bernardo Villas Boas, 08/10/2026,
   * no lugar do aviso de sobreposição). Não cabendo, recusa ANTES de gravar qualquer coisa; cabendo, o
   * lançamento e os empurrados vão numa transação só (`gravarBloco`).
   */
  const cascata = await cascataDaTurma(supabase, {
    /* O Apoio convive com a aula no mesmo tempo (A-6): não empurra ninguém. */
    turmaId: categoriaDaAtividade === "Apoio_Individualizado" ? null : bloco.turmaId,
    cursoId: cursoDoBloco,
    data: bloco.data,
    taInicial: bloco.taInicial,
    tempos: bloco.tempos,
  });
  if (!cascata.ok) return falha(cascata.mensagem);
  const sobreposicao = cascata.aviso;

  /** Grava a linha — sozinha, ou junto com os empurrados numa transação. */
  const gravarBloco = async (
    tabela: string,
    linha: Record<string, Valor>,
    atualizarId?: string,
  ): Promise<string | null> => {
    const principal: Operacao =
      atualizarId === undefined
        ? { acao: "inserir", tabela, campos: linha }
        : { acao: "atualizar", tabela, id: atualizarId, campos: linha };
    const gravado = await gravarEmTransacao(
      supabase,
      [principal, ...cascata.operacoes],
      cursoDoBloco,
    );
    return gravado === true ? null : gravado;
  };

  if (bloco.tipo === "aula") {
    /* ⚠️ `RN-EVT-04`: o dia vem antes de tudo — se o calendário o bloqueia, nada mais importa. */
    const doCalendario = await recusaDoCalendario(supabase, bloco.data, null, {
      turmaId: bloco.turmaId,
      taInicial: bloco.taInicial,
      tempos: bloco.tempos,
    });
    if (doCalendario !== null) return falha(doCalendario);

    const disciplinaId = await disciplinaDoBloco(supabase, bloco);
    if (disciplinaId === null) return falha("Não identifiquei a disciplina da aula.");
    const recusa = await conferirHabilitacao(
      supabase,
      "ministrar",
      bloco.instrutorId,
      disciplinaId,
    );
    if (recusa !== null) return falha(recusa, "instrutorId");
    /*
     * ⚠️ **RD-9 (Bloco 16): OS ADICIONAIS PASSAM PELO MESMO PORTEIRO** — cada um habilitado na disciplina (RD-1), sem
     *    repetir e sem quem ministra. O banco recusa o repetido e o titular também (gatilho), mas a habilitação só
     *    existe aqui, como a de quem ministra.
     */
    const recusaDaLista = recusaDosAdicionais(bloco.instrutorId, bloco.instrutoresAdicionais);
    if (recusaDaLista !== null) return falha(recusaDaLista, "instrutoresAdicionais");
    const recusasDosAdicionais = await Promise.all(
      bloco.instrutoresAdicionais.map((adicional) =>
        conferirHabilitacao(supabase, "ministrar", adicional, disciplinaId),
      ),
    );
    const recusaDoAdicional = recusasDosAdicionais.find((r) => r !== null);
    if (recusaDoAdicional) return falha(recusaDoAdicional, "instrutoresAdicionais");

    /*
     * ⚠️ **NENHUM TETO BLOQUEIA** desde a emenda da `RN-DIST-03` (a), de 27/10/2026 (spec 029,
     * `FR-001`): o TFM, que era o único teto que recusava aqui, passou a disciplina comum do
     * recomendado. O que recusa a aula está acima — o dia fora da etapa presencial (`D-DSA-2`), o dia
     * bloqueado no calendário (`RN-EVT-04`) e a habilitação de quem ministra (`RN-INST-01`). O teto
     * recomendado, o dia além do regime e o TA excepcional são ALERTA, e acompanham a gravação
     * (`RN-DEG-02`): transformá-los em impedimento mudaria a regra. O teste de `bloqueios` fica — ele
     * é sempre vazio, e é o que faria aparecer, como recusa, um bloqueio que alguém voltasse a pôr no
     * módulo puro.
     */
    const veredito = await vereditoDosTetos(supabase, {
      turmaId: bloco.turmaId,
      cursoId: bloco.cursoId,
      data: bloco.data,
      taInicial: bloco.taInicial,
      tempos: bloco.tempos,
      disciplinaId,
    });
    const bloqueio = veredito.bloqueios[0];
    if (bloqueio !== undefined) return falha(bloqueio);

    const erro = await gravarBloco("registros_aula", {
      id,
      codigo: `${marca}-A`,
      data: bloco.data,
      turma_id: bloco.turmaId,
      curso_id: bloco.cursoId,
      unidade_ensino_id: bloco.unidadeEnsinoId,
      disciplina_id: bloco.disciplinaId,
      instrutor_id: bloco.instrutorId,
      instrutores_adicionais: bloco.instrutoresAdicionais,
      ta_inicial: bloco.taInicial,
      tempos_consumidos: bloco.tempos,
      conteudo_resumo: bloco.conteudo,
      metodologia: bloco.tecnica,
      local: bloco.local,
      outros_instrutores: bloco.outrosInstrutores,
    });
    if (erro !== null) return falha(erro);
    revalidar();
    return { ok: true, id, avisos: comAviso(comPeriodo(veredito.alertas), sobreposicao) };
  }

  if (bloco.tipo === "avaliacao") {
    /*
     * ⚠️ **A AVALIAÇÃO NÃO EXIGE HABILITAÇÃO, e isso é a `RN-INST-01` delimitada** — está em
     * `EXIGE_HABILITACAO`, no módulo puro. Chamar o porteiro aqui seria endurecer a regra; não
     * chamá-lo e não dizer por quê seria esquecê-la. Ele é chamado, e devolve `null` por decisão.
     */
    const recusa = await conferirHabilitacao(
      supabase,
      "avaliacao",
      bloco.instrutorId,
      bloco.disciplinaId,
    );
    if (recusa !== null) return falha(recusa, "instrutorId");

    /*
     * ⚠️ **SPEC 014, FR-039: A AVALIAÇÃO APONTA O ITEM DO CURRÍCULO** quando a disciplina tem item — e quem confere é
     *    o servidor, porque o esquema não sabe se a disciplina tem item. O item tem de ser DESTA disciplina (a FK
     *    composta do banco também recusa). Lançar o item já aplicado é ALERTA (edge case, `RN-DEG-02`).
     * ⚠️ **D-AV-3: O APLICADOR SEM HABILITAÇÃO GRAVA COM AVISO**, nunca recusa (`avisoDeHabilitacao`).
     */
    const [{ data: itensDaDisciplina }, { data: jaLigadas }, aviso, oferecidos] = await Promise.all(
      [
        supabase
          .from("avaliacoes_curriculo")
          .select("id")
          .eq("disciplina_id", bloco.disciplinaId)
          .eq("status", "ativo"),
        bloco.avaliacaoCurriculoId === null
          ? Promise.resolve({ data: [] })
          : supabase
              .from("avaliacoes")
              .select("id")
              .eq("turma_id", bloco.turmaId)
              .eq("avaliacao_curriculo_id", bloco.avaliacaoCurriculoId)
              .in("status", [...STATUS_DE_AVALIACAO_VIVA]),
        avisoDoAplicador(supabase, bloco.instrutorId, bloco.disciplinaId),
        /* A2: a lista só é lida quando há instrumento a conferir (prova sem item). */
        bloco.avaliacaoCurriculoId === null && bloco.instrumentoId !== null
          ? instrumentosDoBanco(supabase)
          : Promise.resolve([] as readonly InstrumentoOferecido[]),
      ],
    );
    const itens = (itensDaDisciplina ?? []) as { id: string }[];
    if (itens.length > 0 && bloco.avaliacaoCurriculoId === null) {
      return falha(
        "Escolha qual avaliação do currículo esta prova cumpre.",
        "avaliacaoCurriculoId",
      );
    }
    if (
      bloco.avaliacaoCurriculoId !== null &&
      !itens.some((i) => i.id === bloco.avaliacaoCurriculoId)
    ) {
      return falha("Esta avaliação do currículo não é desta disciplina.", "avaliacaoCurriculoId");
    }
    /*
     * ⚠️ **A2: O INSTRUMENTO DA PROVA SEM ITEM** (desenho de 15/10/2026, aprovado em 16/10/2026): com item, NULO — o
     *    instrumento é o do item; sem item, opcional e só um dos oferecidos (ativos, menos a OD).
     */
    const instrumento = instrumentoNaGravacao({
      avaliacaoCurriculoId: bloco.avaliacaoCurriculoId,
      instrumentoId: bloco.instrumentoId,
      oferecidos,
    });
    if (!instrumento.ok) return falha(instrumento.mensagem, "instrumentoId");
    const alertasDaAvaliacao = [
      ...(aviso === null ? [] : [aviso]),
      ...((jaLigadas ?? []).length > 0
        ? ["Esta avaliação do currículo já tem lançamento: este passa do previsto do currículo."]
        : []),
    ];

    const erro = await gravarBloco("avaliacoes", {
      id,
      codigo: `${marca}-V`,
      turma_id: bloco.turmaId,
      curso_id: bloco.cursoId,
      disciplina_id: bloco.disciplinaId,
      tipo_avaliacao: bloco.tipoAvaliacao,
      data_avaliacao: bloco.data,
      ta_inicial: bloco.taInicial,
      tempos_consumidos: bloco.tempos,
      instrutor_responsavel_id: bloco.instrutorId,
      fiscal_id: bloco.fiscalId,
      nome_fiscal_externo: bloco.nomeFiscalExterno,
      conteudo_resumo: bloco.conteudo,
      metodologia: bloco.tecnica,
      local: bloco.local,
      avaliacao_curriculo_id: bloco.avaliacaoCurriculoId,
      instrumento_id: instrumento.instrumentoId,
      ues_abordadas: bloco.uesAbordadas,
      outros_instrutores: bloco.outrosInstrutores,
    });
    if (erro !== null) return falha(erro);
    revalidar();
    return { ok: true, id, avisos: comAviso(comPeriodo(alertasDaAvaliacao), sobreposicao) };
  }

  if (bloco.tipo === "sessao_aplicacao") {
    /*
     * ⚠️ **`RN-AV-12`: A 2ª, 3ª… SESSÃO DA MESMA PROVA, EM `sessoes_de_aplicacao`** — nunca outra linha de
     *    `avaliacoes` (o «X de Y» conta a prova uma vez). Sem aplicador nem fiscal: são os da avaliação. O código
     *    `SAP-` é do banco (`DEFAULT`), e o `id` vai gerado antes, sem `RETURNING` (gotcha 4.1).
     */
    if (provaDaSessao === null) return falha("Não encontrei esta prova.", "avaliacaoId");
    const erro = await gravarBloco("sessoes_de_aplicacao", {
      id,
      avaliacao_id: bloco.avaliacaoId,
      numero: provaDaSessao.numero,
      data: bloco.data,
      ta_inicial: bloco.taInicial,
      tempos_consumidos: bloco.tempos,
      local: bloco.local,
    });
    if (erro !== null) return falha(erro);
    revalidar();
    return { ok: true, id, avisos: comAviso(comPeriodo([]), sobreposicao) };
  }

  if (bloco.tipo === "vista_prova") {
    /*
     * ⚠️ **A VISTA É UMA SESSÃO DA AVALIAÇÃO, EM `vistas_de_avaliacao`** (spec 014, FR-040, FR-041, T207): a avaliação
     *    continua um fato só (`RN-AVAL-02`) — a sessão aponta para ela e não cria outra avaliação. As colunas de
     *    vista única de `avaliacoes` ficam APOSENTADAS para o DSA; o espelho da E-5 fica inerte para ele.
     * ⚠️ **O NÚMERO É O SEGUINTE AO MAIOR ATIVO**, calculado aqui (`vst_numero_unico` é parcial, só entre ativas).
     * ⚠️ A sessão antes da aplicação é recusada pelo banco (`vista_antes_da_aplicacao`), traduzida.
     */
    const { data: sessoes, error: erroSessoes } = await supabase
      .from("vistas_de_avaliacao")
      .select("numero")
      .eq("avaliacao_id", bloco.avaliacaoId)
      .eq("status", "ativo");
    if (erroSessoes) return falha(traduzirRecusa(erroSessoes as ErroDoBanco));
    const numero =
      ((sessoes ?? []) as { numero: number }[]).reduce((m, x) => Math.max(m, x.numero), 0) + 1;
    const erro = await gravarBloco("vistas_de_avaliacao", {
      id,
      avaliacao_id: bloco.avaliacaoId,
      numero,
      data: bloco.data,
      ta_inicial: bloco.taInicial,
      tempos_consumidos: bloco.tempos,
      local: bloco.local,
      conduz_instrutor_id: bloco.conduzInstrutorId,
      conduz_nome_externo: bloco.conduzNomeExterno,
    });
    if (erro !== null) return falha(erro);
    revalidar();
    return { ok: true, id, avisos: comAviso(comPeriodo([]), sobreposicao) };
  }

  /* A categoria que vale: a do tipo, ou a AEC/TAD/TR escolhida no «Conta como» (o «TA da disciplina» fica com a do tipo). */
  const categoriaGravada =
    categoriaDaAtividade === null
      ? null
      : categoriaEfetiva(categoriaDaAtividade, contaComoDaAtividade);
  const erro = await gravarBloco("atividades_nao_letivas", {
    id,
    codigo: `${marca}-N`,
    /*
     * O banco deriva de novo pelo tipo e pelo «Conta como» (`app.categoria_pelo_tipo`, M2 do Bloco 18); aqui vai a
     * mesma, pela função espelho.
     */
    categoria_normativa: categoriaGravada,
    /* RA-4 (Bloco 18): como a atividade conta — nulo é o padrão do tipo. */
    conta_como: contaComoDaAtividade,
    tipo_atividade_id: bloco.tipoAtividadeId,
    escopo: bloco.turmaId === null ? "global" : "turma",
    turma_id: bloco.turmaId,
    data: bloco.data,
    /* Spec 029, D-5: o Estudo Individual sem «O que é» grava NULO — nada a preenche no lugar da pessoa. */
    descricao: bloco.descricao,
    ta_inicial: bloco.taInicial,
    tempos_consumidos: bloco.tempos,
    local: bloco.local,
    /*
     * ⚠️ **BLOCO 16 (spec 031, FR-004): O ESTUDO INDIVIDUAL NÃO TEM INSTRUTOR** — a tela não pergunta, e o que vier por
     *    fora grava nulo (D-5). As demais atividades continuam com o responsável do cadastro ou de nome livre.
     */
    instrutor_id: categoriaDaAtividade === "Estudo_Individual" ? null : bloco.instrutorId,
    responsavel_externo:
      categoriaDaAtividade === "Estudo_Individual" ? null : bloco.responsavelExterno,
    /* RA-4 (Bloco 18): a OM do palestrante de fora — só com o nome (o esquema recusa a OM sozinha). */
    responsavel_externo_om:
      categoriaDaAtividade === "Estudo_Individual" || bloco.responsavelExterno === null
        ? null
        : bloco.responsavelExternoOm,
    /*
     * A disciplina OPCIONAL da AEC (item 1b, 08/10/2026), ou a OBRIGATÓRIA do «TA da disciplina» (RA-4); o banco confere
     * que é do curso da turma.
     */
    disciplina_id: bloco.disciplinaId,
    quantidade_alunos: bloco.quantidadeAlunos,
    outros_instrutores: bloco.outrosInstrutores,
    /* FR-003.3: o vínculo «Cumpre» (no máximo um); o banco confere que o alvo é do currículo ou da turma. */
    atividade_prevista_id: bloco.atividadePrevistaId,
    apoinst_id: bloco.apoinstId,
    /* Bloco 22 (TC-031): a APOINST do catálogo realizada — a situação do evento sai daqui (`vw_apoinst_eventos_execucao`). */
    apoinst_evento_id: bloco.apoinstEventoId,
  });
  if (erro !== null) return falha(erro);
  revalidar();
  return { ok: true, id, avisos: comAviso(comPeriodo([]), sobreposicao) };
}

export type ResultadoDoEstudoIndividual =
  | {
      readonly ok: true;
      readonly criados: number;
      readonly pulados: readonly string[];
      /** Reteste N5 (13/12/2026): o alerta do TC-037 quando algum dia lançado está fora do período da turma. */
      readonly alertaDoPeriodo: string | null;
    }
  | { readonly ok: false; readonly mensagem: string };

/**
 * O Estudo Individual da semana, **em um clique** (`Q-7`, `D-4`, `D-11`).
 *
 * ⚠️ **ELE OCUPA O SLOT SEGUINTE AO ÚLTIMO TA LANÇADO NAQUELE DIA**, e dura **um** TA, com horário
 * derivado pela mesma regra do relógio — decisão de Bernardo Villas Boas de 05/10/2026, que
 * substituiu a ideia de uma exceção `9x50` no catálogo. Dia vazio recebe o slot 1.
 *
 * ⚠️ **IDEMPOTENTE: dia que já tem Estudo Individual é PULADO, e o nome dele volta na resposta.**
 * Sem isso, clicar duas vezes criaria dois EI por dia — e a tela não teria como dizer que não fez
 * nada. Os pulados são informação, não silêncio.
 *
 * ⚠️ **E O DIA DE FERIADO `dia_inteiro` NÃO RECEBE EI** (`RN-EVT-02`): não há aula, então não há
 * estudo individual a lançar. Impacto parcial ou informativo **recebe**, porque não bloqueia.
 */
export async function lancarEstudoIndividualDaSemana(
  entrada: unknown,
): Promise<ResultadoDoEstudoIndividual> {
  const conferido = esquemaDoEstudoIndividualDaSemana.safeParse(entrada);
  if (!conferido.success) {
    return { ok: false, mensagem: conferido.error.issues[0]?.message ?? "Dados inválidos." };
  }
  const { turmaId, ano, semana } = conferido.data;
  const supabase = await criarClienteDeServidor();
  /* D-COR-5: a turma arquivada é somente leitura (spec 017, FR-004.4). */
  const arquivada = await recusaSeTurmaArquivada(supabase, turmaId);
  if (arquivada) return { ok: false, mensagem: arquivada };

  const dias = datasDaSemanaIso(ano, semana);
  const uteis = dias.slice(0, 5);
  const de = uteis[0];
  const ate = uteis[uteis.length - 1];
  if (de === undefined || ate === undefined) {
    return { ok: false, mensagem: "Não identifiquei a semana." };
  }

  /* ⚠️ Uma rodada só: nenhum `await` dentro de laço. */
  const [ocupacaoRes, feriadosRes, eiRes, turmaRes, paradas] = await Promise.all([
    supabase
      /* Spec 024 (RP-0): o tempo livre do Estudo Individual é o da grade com o rascunho. */
      .from("vw_ocupacao_do_dsa")
      .select("data, ta_final")
      .eq("turma_id", turmaId)
      .gte("data", de)
      .lte("data", ate),
    supabase
      .from("feriados")
      .select(`data, descricao, impacto, status, ${COLUNAS_DA_ABRANGENCIA}`)
      /* ⚠️ Só o feriado ATIVO bloqueia (regra 4) — o inativado deixava o dia sem Estudo Individual. */
      .eq("status", "ativo")
      .gte("data", de)
      .lte("data", ate),
    supabase
      .from("atividades_nao_letivas")
      .select("id, data, rascunho_de, rascunho_exclui")
      .eq("turma_id", turmaId)
      .eq("categoria_normativa", "Estudo_Individual")
      .eq("status", "ativo")
      .gte("data", de)
      .lte("data", ate),
    supabase
      .from("turmas")
      .select(
        "modalidade, inicio_etapa_presencial, termino_etapa_presencial, curso_id, data_inicio, data_termino",
      )
      .eq("id", turmaId)
      .maybeSingle(),
    paradasDoPeriodo(supabase, de, ate),
  ]);
  /*
   * ⚠️ **RD-2 (Bloco 11): O ÚLTIMO TEMPO DO REGIME DA SEMANA** — não o 1º num dia vazio (o defeito). O regime é o da
   *    semana (RD-3, D-14), uma leitura só para os cinco dias.
   */
  const temposDoRegime = await temposDoDiaDaTurmaNoServidor(supabase, {
    turmaId,
    cursoId: (turmaRes.data?.curso_id as string | null | undefined) ?? null,
    data: de,
  });

  /* ⚠️ O dia bloqueado é o da MESMA função da grade e da recusa de aula (`RN-EVT-04`). */
  /* Spec 023 (D-4): só o feriado que alcança a turma pula o dia. */
  const feriados = feriadosDaTurma(
    linhasComAbrangencia<FeriadoDoCalendario>(feriadosRes.data),
    turmaId,
  );
  /*
   * ⚠️ **E O DIA DA ETAPA A DISTÂNCIA TAMBÉM É PULADO** (`D-DSA-2`): a semana que a janela corta ao
   * meio tem DSA, mas o dia de fora não — pela mesma função que recusa o lançamento um a um.
   */
  const turmaDaEtapa = turmaRes.data
    ? {
        modalidade: (turmaRes.data.modalidade as string | null) ?? null,
        inicioEtapaPresencial: (turmaRes.data.inicio_etapa_presencial as string | null) ?? null,
        terminoEtapaPresencial: (turmaRes.data.termino_etapa_presencial as string | null) ?? null,
      }
    : null;
  /*
   * ⚠️ **O EI QUE A GRADE MOSTRA, com o rascunho por cima** (revisão do Bloco 11, RD-4): o salvo excluído pelo cartão ou
   *    pelo *Limpar* continua ativo até o *Salvar minuta*, com uma sombra ativa de exclusão. Contar os dois deixava o dia
   *    sem EI na tela e «já tem» aqui — o botão não repunha o que o *Limpar* tirou.
   */
  const eis = (eiRes.data ?? []) as {
    id: string;
    data: string;
    rascunho_de: string | null;
    rascunho_exclui: boolean;
  }[];
  const sombreados = new Set(eis.flatMap((e) => (e.rascunho_de === null ? [] : [e.rascunho_de])));
  const jaTem = new Set(
    eis.filter((e) => !e.rascunho_exclui && !sombreados.has(e.id)).map((e) => e.data),
  );

  const ultimoTaDoDia = new Map<string, number>();
  for (const o of (ocupacaoRes.data ?? []) as { data: string; ta_final: number | null }[]) {
    if (o.ta_final === null) continue;
    const atual = ultimoTaDoDia.get(o.data) ?? 0;
    if (o.ta_final > atual) ultimoTaDoDia.set(o.data, o.ta_final);
  }

  const marca = `DSA-${Date.now().toString(36).toUpperCase()}`;
  const linhas: Record<string, unknown>[] = [];
  const pulados: string[] = [];
  for (const dia of uteis) {
    if (motivoDoBloqueio(dia, feriados) !== null) {
      pulados.push(dia);
      continue;
    }
    if (turmaDaEtapa !== null && recusaForaDaEtapa(turmaDaEtapa, dia) !== null) {
      pulados.push(dia);
      continue;
    }
    if (jaTem.has(dia)) {
      pulados.push(dia);
      continue;
    }
    const slot = slotDoEstudoIndividual(ultimoTaDoDia.get(dia) ?? null, temposDoRegime);
    if (slot === null) {
      pulados.push(dia);
      continue;
    }
    // ⚠️ Spec 014: o EI automático não cai em tempo parado (dia parado ou TR bloqueante).
    if (paradaQueCobre(paradas, { data: dia, turmaId, taInicial: slot, tempos: 1 }) !== null) {
      pulados.push(dia);
      continue;
    }
    linhas.push({
      id: randomUUID(),
      codigo: `${marca}-EI-${dia}`,
      turma_id: turmaId,
      /* ⚠️ O local é sempre a Biblioteca (decisão de 07/10/2026) — pela função pura, nunca escrito aqui. */
      ...camposDoEstudoIndividual(dia, slot),
    });
  }

  if (linhas.length > 0) {
    /*
     * ⚠️ **UM `insert` COM TODAS AS LINHAS — e isso É a transação.** Cada requisição do PostgREST é
     * uma transação própria, então um `insert` de cinco linhas entra inteiro ou não entra: cinco
     * chamadas separadas deixariam a semana meio lançada se a terceira falhasse.
     */
    const gravado = await gravarEmTransacao(
      supabase,
      linhas.map((campos) => ({
        acao: "inserir" as const,
        tabela: "atividades_nao_letivas",
        campos: campos as Record<string, Valor>,
      })),
      null,
    );
    if (gravado !== true) return { ok: false, mensagem: gravado };
  }
  revalidar();
  /* Reteste N5: o mesmo alerta do lançamento um a um (TC-037), pelo primeiro dia lançado fora do período. */
  const periodo = {
    inicio: (turmaRes.data?.data_inicio as string | null | undefined) ?? null,
    termino: (turmaRes.data?.data_termino as string | null | undefined) ?? null,
  };
  const alertaDoPeriodo =
    linhas
      .map((l) => alertaForaDoPeriodo(periodo, String(l.data)))
      .find((a): a is string => a !== null) ?? null;
  return { ok: true, criados: linhas.length, pulados, alertaDoPeriodo };
}

/* ═════════════════════════════════════════════════════════════════════════════════════════════
 * PR 4 — MOVER, EDITAR E EXCLUIR (`RF-DSA-07`, `FR-029` a `FR-032`, `Q-1`, `Q-12`, critério 7)
 * ═════════════════════════════════════════════════════════════════════════════════════════════ */

/**
 * O retrato do fato antes de mexer nele — **lido pela ORIGEM, nunca procurado nas três tabelas**.
 *
 * ⚠️ **TRÊS TABELAS, E A VISTA É A MESMA LINHA DA AVALIAÇÃO** (`RN-AVAL-02`): aplicação e vista são
 * o **mesmo fato**, em quatro colunas diferentes. Procurar o `fatoId` por tentativa custaria três
 * consultas e daria o veredito errado no dia em que dois identificadores coincidissem.
 *
 * ⚠️ **`origem_migracao_v1` E `editado_em` VÊM JUNTOS, e é por eles que a catraca se antecipa**: a
 * `reg_aula_ue_so_nula_no_historico` aceita UE nula **só** em linha migrada e **nunca editada**.
 */
type FatoDoBanco = {
  readonly data: string | null;
  readonly taInicial: number | null;
  readonly tempos: number | null;
  readonly turmaId: string | null;
  readonly cursoId: string | null;
  readonly disciplinaId: string | null;
  readonly unidadeEnsinoId: string | null;
  readonly herdado: boolean;
  /** A categoria normativa da ATIVIDADE (`RN-RESP-1` decide o nome livre por ela); nas demais origens, `null`. */
  readonly categoria: CategoriaDeAtividade | null;
  /** O item do currículo da AVALIAÇÃO (A2: com item, o instrumento é o dele); nas demais origens, ausente. */
  readonly avaliacaoCurriculoId?: string | null;
  /** Quem ministra a AULA (RD-1: o par final da edição); nas demais origens, ausente. */
  readonly instrutorId?: string | null;
  /** Os instrutores adicionais da AULA (RD-9: o par final de cada um); nas demais origens, ausente. */
  readonly instrutoresAdicionais?: readonly string[];
  /**
   * RA-4 (Bloco 18): a classificação e o vínculo da ATIVIDADE como valem — os da sombra do rascunho, quando há (como o
   * par da aula). ⚠️ A disciplina da atividade mora AQUI e não em `disciplinaId`: lá ela ligaria o porteiro de habilitação
   *    da troca de instrutor, e a atividade não exige habilitado (D-2 da spec 033).
   */
  readonly atividade?: {
    readonly categoriaDoTipo: CategoriaDeAtividade | null;
    readonly contaComo: ContaComo | null;
    readonly disciplinaId: string | null;
    readonly atividadePrevistaId: string | null;
    readonly apoinstId: string | null;
    readonly apoinstEventoId: string | null;
  };
};

async function lerFato(
  supabase: Awaited<ReturnType<typeof criarClienteDeServidor>>,
  origem: OrigemDoFatoValidada,
  fatoId: string,
): Promise<FatoDoBanco | null> {
  if (origem === "aula") {
    const { data } = await supabase
      .from("registros_aula")
      .select(
        "data, ta_inicial, tempos_consumidos, turma_id, curso_id, disciplina_id, unidade_ensino_id, origem_migracao_v1, editado_em, instrutor_id, instrutores_adicionais, salvo",
      )
      .eq("id", fatoId)
      .maybeSingle();
    if (!data) return null;
    const salvoDaLinha = data as {
      data: string;
      ta_inicial: number | null;
      tempos_consumidos: number | null;
      turma_id: string | null;
      curso_id: string | null;
      disciplina_id: string | null;
      unidade_ensino_id: string | null;
      origem_migracao_v1: string | null;
      editado_em: string | null;
      instrutor_id: string | null;
      instrutores_adicionais: string[] | null;
      salvo: boolean | null;
    };
    /*
     * ⚠️ **O PAR PENDENTE MORA NA SOMBRA** (revisão do Bloco 11, RD-1/D-4): com o id de um SALVO que já tem rascunho de
     *    edição, `gravar_rascunho_do_dsa` grava **na sombra** — então o instrutor, a disciplina e a UE que valem depois
     *    da edição são os dela, não os do salvo. Conferir o par pelo salvo deixava duas edições seguidas (o instrutor
     *    numa, a UE na outra) gravarem um par não habilitado sem recusa.
     */
    type LinhaDaSombra = {
      instrutor_id: string | null;
      instrutores_adicionais: string[] | null;
      disciplina_id: string | null;
      unidade_ensino_id: string | null;
      rascunho_exclui: boolean;
    };
    const sombra: LinhaDaSombra | null =
      salvoDaLinha.salvo === true
        ? ((
            await supabase
              .from("registros_aula")
              .select(
                "instrutor_id, instrutores_adicionais, disciplina_id, unidade_ensino_id, rascunho_exclui",
              )
              .eq("rascunho_de", fatoId)
              .eq("status", "ativo")
              .maybeSingle()
          ).data as LinhaDaSombra | null)
        : null;
    const par = parPendenteDaAula(
      {
        instrutorId: salvoDaLinha.instrutor_id,
        disciplinaId: salvoDaLinha.disciplina_id,
        unidadeEnsinoId: salvoDaLinha.unidade_ensino_id,
      },
      sombra === null
        ? null
        : {
            instrutorId: sombra.instrutor_id,
            disciplinaId: sombra.disciplina_id,
            unidadeEnsinoId: sombra.unidade_ensino_id,
            rascunhoExclui: sombra.rascunho_exclui,
          },
    );
    const l = {
      ...salvoDaLinha,
      instrutor_id: par.instrutorId,
      disciplina_id: par.disciplinaId,
      unidade_ensino_id: par.unidadeEnsinoId,
    };
    /*
     * ⚠️ **A DISCIPLINA DE UMA AULA COM UE NÃO ESTÁ NA COLUNA `disciplina_id` — ELA ESTÁ NA UE, e a
     * primeira escrita disto não resolvia isso: o PORTEIRO DA HABILITAÇÃO FICAVA INERTE.** O
     * `CHECK reg_aula_ue_xor_disciplina` proíbe as duas juntas (*"uma fonte só"*), então **toda**
     * aula normal tem `disciplina_id` **nulo** — e com ele nulo o `editar` pulava
     * `conferirHabilitacao` e deixava trocar por quem não é habilitado.
     * ⚠️ **QUEM PEGOU FOI O CASO NEGATIVO DA PONTA A PONTA**, que esperava a frase de recusa e não
     * achou nenhuma: a troca tinha sido **gravada**. O banco não recusa — não há FK nem gatilho de
     * habilitação (medido) —, então a Server Action era a única defesa e estava desligada
     * justamente no caminho comum. É a mesma resolução que `disciplinaDoBloco` faz no `lancar`.
     */
    let disciplinaId = l.disciplina_id;
    if (disciplinaId === null && l.unidade_ensino_id !== null) {
      const { data: ue } = await supabase
        .from("unidades_ensino")
        .select("disciplina_id")
        .eq("id", l.unidade_ensino_id)
        .maybeSingle();
      disciplinaId = (ue as { disciplina_id?: string } | null)?.disciplina_id ?? null;
    }

    return {
      data: l.data,
      taInicial: l.ta_inicial,
      tempos: l.tempos_consumidos,
      turmaId: l.turma_id,
      cursoId: l.curso_id,
      disciplinaId,
      unidadeEnsinoId: l.unidade_ensino_id,
      herdado: l.origem_migracao_v1 !== null && l.editado_em === null,
      categoria: null,
      instrutorId: l.instrutor_id,
      /* RD-9: os adicionais que valem depois da edição — os da sombra, se houver (como o par da RD-1). */
      instrutoresAdicionais:
        (sombra !== null && !sombra.rascunho_exclui
          ? sombra.instrutores_adicionais
          : salvoDaLinha.instrutores_adicionais) ?? [],
    };
  }

  if (origem === "sessao_aplicacao") {
    /*
     * `RN-AV-12` (16/10/2026): a sessão de aplicação é a SESSÃO (`sessoes_de_aplicacao`); turma, curso e disciplina
     * vêm da avaliação. ⚠️ A tabela tem DUAS FKs para `avaliacoes` (a prova e a trilha de «juntar»): o embutido
     * nomeia a da prova, ou o PostgREST recusa por ambiguidade.
     */
    const { data } = await supabase
      .from("sessoes_de_aplicacao")
      .select(
        "data, ta_inicial, tempos_consumidos, origem_migracao_v1, editado_em, avaliacao:avaliacoes!sessoes_de_aplicacao_avaliacao_id_fkey(turma_id, curso_id, disciplina_id)",
      )
      .eq("id", fatoId)
      .maybeSingle();
    if (!data) return null;
    const l = data as unknown as {
      data: string;
      ta_inicial: number | null;
      tempos_consumidos: number | null;
      origem_migracao_v1: string | null;
      editado_em: string | null;
      avaliacao: { turma_id: string; curso_id: string; disciplina_id: string } | null;
    };
    return {
      data: l.data,
      taInicial: l.ta_inicial,
      tempos: l.tempos_consumidos,
      turmaId: l.avaliacao?.turma_id ?? null,
      cursoId: l.avaliacao?.curso_id ?? null,
      disciplinaId: l.avaliacao?.disciplina_id ?? null,
      unidadeEnsinoId: null,
      herdado: l.origem_migracao_v1 !== null && l.editado_em === null,
      categoria: null,
    };
  }

  if (origem === "vista_prova") {
    /* Spec 014, T207: a vista é a SESSÃO (`vistas_de_avaliacao`); turma, curso e disciplina vêm da avaliação. */
    const { data } = await supabase
      .from("vistas_de_avaliacao")
      .select(
        "data, ta_inicial, tempos_consumidos, origem_migracao_v1, editado_em, avaliacao:avaliacoes!vistas_de_avaliacao_avaliacao_id_fkey(turma_id, curso_id, disciplina_id)",
      )
      .eq("id", fatoId)
      .maybeSingle();
    if (!data) return null;
    const l = data as unknown as {
      data: string;
      ta_inicial: number | null;
      tempos_consumidos: number | null;
      origem_migracao_v1: string | null;
      editado_em: string | null;
      avaliacao: { turma_id: string; curso_id: string; disciplina_id: string } | null;
    };
    return {
      data: l.data,
      taInicial: l.ta_inicial,
      tempos: l.tempos_consumidos,
      turmaId: l.avaliacao?.turma_id ?? null,
      cursoId: l.avaliacao?.curso_id ?? null,
      disciplinaId: l.avaliacao?.disciplina_id ?? null,
      unidadeEnsinoId: null,
      herdado: l.origem_migracao_v1 !== null && l.editado_em === null,
      categoria: null,
    };
  }

  if (origem === "avaliacao") {
    const { data } = await supabase
      .from("avaliacoes")
      .select(
        "data_avaliacao, ta_inicial, tempos_consumidos, turma_id, curso_id, disciplina_id, avaliacao_curriculo_id, origem_migracao_v1, editado_em",
      )
      .eq("id", fatoId)
      .maybeSingle();
    if (!data) return null;
    const l = data as {
      data_avaliacao: string;
      ta_inicial: number | null;
      tempos_consumidos: number | null;
      turma_id: string | null;
      curso_id: string | null;
      disciplina_id: string | null;
      avaliacao_curriculo_id: string | null;
      origem_migracao_v1: string | null;
      editado_em: string | null;
    };
    return {
      data: l.data_avaliacao,
      taInicial: l.ta_inicial,
      tempos: l.tempos_consumidos,
      turmaId: l.turma_id,
      cursoId: l.curso_id,
      disciplinaId: l.disciplina_id,
      unidadeEnsinoId: null,
      herdado: l.origem_migracao_v1 !== null && l.editado_em === null,
      categoria: null,
      avaliacaoCurriculoId: l.avaliacao_curriculo_id,
    };
  }

  const { data } = await supabase
    .from("atividades_nao_letivas")
    .select(
      "data, ta_inicial, tempos_consumidos, turma_id, categoria_normativa, origem_migracao_v1, editado_em, salvo, conta_como, disciplina_id, atividade_prevista_id, apoinst_id, apoinst_evento_id, tipo:config_listas!atividades_nao_letivas_tipo_atividade_id_fkey(id, valor, ativo, metadados)",
    )
    .eq("id", fatoId)
    .maybeSingle();
  if (!data) return null;
  type ClassificacaoDaLinha = {
    categoria_normativa: CategoriaDeAtividade | null;
    conta_como: string | null;
    disciplina_id: string | null;
    atividade_prevista_id: string | null;
    apoinst_id: string | null;
    apoinst_evento_id: string | null;
  };
  const l = data as unknown as ClassificacaoDaLinha & {
    data: string;
    ta_inicial: number | null;
    tempos_consumidos: number | null;
    turma_id: string | null;
    origem_migracao_v1: string | null;
    editado_em: string | null;
    salvo: boolean | null;
    tipo: TipoDeAtividade | TipoDeAtividade[] | null;
  };
  /*
   * ⚠️ **A CLASSIFICAÇÃO PENDENTE MORA NA SOMBRA** (o mesmo cuidado do par da aula): com o id de um SALVO que já tem
   *    rascunho de edição, `gravar_rascunho_do_dsa` grava na sombra — e o «Conta como», a disciplina e o vínculo que
   *    valem depois da edição são os dela.
   */
  const sombra: ClassificacaoDaLinha | null =
    l.salvo === true
      ? ((
          await supabase
            .from("atividades_nao_letivas")
            .select(
              "categoria_normativa, conta_como, disciplina_id, atividade_prevista_id, apoinst_id, apoinst_evento_id",
            )
            .eq("rascunho_de", fatoId)
            .eq("status", "ativo")
            .maybeSingle()
        ).data as ClassificacaoDaLinha | null)
      : null;
  const vale = sombra ?? l;
  const tipo = Array.isArray(l.tipo) ? (l.tipo[0] ?? null) : l.tipo;
  return {
    data: l.data,
    taInicial: l.ta_inicial,
    tempos: l.tempos_consumidos,
    turmaId: l.turma_id,
    /* ⚠️ Atividade não letiva **não tem** `curso_id` nem disciplina: ela é de turma ou global. */
    cursoId: null,
    disciplinaId: null,
    unidadeEnsinoId: null,
    herdado: l.origem_migracao_v1 !== null && l.editado_em === null,
    categoria: vale.categoria_normativa,
    atividade: {
      categoriaDoTipo: tipo === null ? null : categoriaPeloTipo(tipo),
      contaComo: contaComoDoBanco(vale.conta_como),
      disciplinaId: vale.disciplina_id,
      atividadePrevistaId: vale.atividade_prevista_id,
      apoinstId: vale.apoinst_id,
      apoinstEventoId: vale.apoinst_evento_id,
    },
  };
}

/**
 * Bloco 22 (spec 038, TC-031): o evento do catálogo das APOINST só vale na turma a que o catálogo o vinculou (ativo,
 * sem «cancelada»/«não realizada»). ⚠️ O banco não confere isto (a coluna não tem gatilho): a conferência é daqui.
 */
async function recusaDoEventoDaTurma(
  supabase: Awaited<ReturnType<typeof criarClienteDeServidor>>,
  eventoId: string,
  turmaId: string,
): Promise<string | null> {
  const { data, error } = await supabase
    .from("apoinst_eventos_turmas")
    .select("evento:apoinst_eventos!inner(status, situacao_manual)")
    .eq("evento_id", eventoId)
    .eq("turma_id", turmaId)
    .eq("status", "ativo")
    .limit(1);
  if (error !== null)
    return "Não foi possível conferir a APOINST do PROENS escolhida; tente de novo.";
  const evento = (
    (data ?? []) as unknown as {
      evento: { status: string; situacao_manual: string | null } | null;
    }[]
  )[0]?.evento;
  if (evento === undefined || evento === null) {
    return "Esta APOINST do PROENS não está vinculada a esta turma.";
  }
  if (evento.status !== "ativo" || evento.situacao_manual !== null) {
    return "Esta APOINST do PROENS está cancelada ou não realizada no catálogo.";
  }
  return null;
}

/**
 * O contexto da recusa por alcance — o que faz a frase dizer **curso fora de oferta** (`FR-032`).
 *
 * ⚠️ **SEM ELE, A RECUSA DE RLS CHEGA COMO «o seu perfil não pode fazer esta alteração neste
 * curso», que é a frase ERRADA quando o problema é o CURSO estar inativo.** `recusaPorAlcance` já
 * sabe dizer a certa — ela só precisa saber que o curso está inativo e qual é a sigla. Deixar o
 * `42501` cru chegar à tela é o que o `FR-032` proíbe nominalmente.
 */
async function contextoDoCurso(
  supabase: Awaited<ReturnType<typeof criarClienteDeServidor>>,
  cursoId: string | null,
  oQueNaoRecebe: string,
): Promise<{ cursoInativo?: boolean; sigla?: string; oQueNaoRecebe: string }> {
  if (cursoId === null) return { oQueNaoRecebe };
  const { data } = await supabase
    .from("cursos")
    .select("codigo, status")
    .eq("id", cursoId)
    .maybeSingle();
  const c = data as { codigo?: string; status?: string } | null;
  if (!c?.codigo) return { oQueNaoRecebe };
  return { cursoInativo: c.status !== "ativo", sigla: c.codigo, oQueNaoRecebe };
}

/**
 * A segunda metade da `Q-1`: **mover ou editar linha histórica sem UE pede a UE no mesmo ato**
 * (`FR-028`).
 *
 * > *"A Unidade de Ensino só pode ser nula em linha MIGRADA e NUNCA EDITADA, ou em disciplina
 * > ISENTA de UE."*
 * > — `comment on constraint reg_aula_ue_so_nula_no_historico`, migration `20261005181116`
 *
 * ⚠️ **MOVER É EDITAR, E O GATILHO CARIMBA `editado_em`.** No instante em que a linha migrada se
 * move, ela **deixa de ser "nunca editada"** e o `CHECK` passa a cobrar a UE — a gravação seria
 * recusada com `23514`, que na tela é *"o banco recusou: um campo não atende à regra"*. A ação
 * antecipa isso e **pede a unidade**, com a frase que diz o que fazer.
 *
 * ⚠️ **DESDE A `D-DSA-1` (08/10/2026) A ISENÇÃO DA `Q-1` É REGRA GERAL:** a linha que aponta a
 * disciplina na coluna não precisa de UE, em curso nenhum — é o que o `CHECK` emendado em
 * `20261008164612` aceita. A condição deixou de depender de `app.disciplina_sem_ue`, e a função
 * deixou de ler `disciplinas` e `cursos` para remontá-la. Sem UE **e** sem disciplina — o estado das
 * 1.566 linhas do ETL —, a catraca continua pedindo a unidade.
 */
function faltaAUnidadeDaCatraca(
  origem: OrigemDoFatoValidada,
  fato: FatoDoBanco,
  unidadeMandada: string | null,
): string | null {
  /*
   * ⚠️ **A CATRACA É DE `registros_aula`, E SÓ DELA — e a primeira escrita disto a aplicava às
   * QUATRO origens, com uma recusa falsa.** `avaliacoes` e `atividades_nao_letivas` **não têm**
   * coluna de unidade de ensino, e `lerFato` devolve `unidadeEnsinoId: null` para elas por
   * construção. Sem este porteiro, **posicionar uma AVALIAÇÃO herdada** da faixa "Sem posição" era
   * recusado com a frase da `UE-1` — um pedido impossível (não há campo a preencher) sobre uma
   * regra que não se aplica.
   * ⚠️ **Quem pegou foi o percurso da `Q-12`**, cujo primeiro item da faixa é justamente a
   * avaliação herdada; e ele só nomeou a causa depois de a espera passar a imprimir a frase da
   * recusa em vez de um `Expected: 0, Received: 1`.
   */
  if (origem !== "aula") return null;
  if (fato.unidadeEnsinoId !== null || unidadeMandada !== null) return null;
  if (!fato.herdado) return null;

  /*
   * ⚠️ **DESDE A `D-DSA-1` (08/10/2026) A LINHA QUE APONTA A DISCIPLINA NÃO PRECISA DE UE, em
   * disciplina NENHUMA** — a isenção da `Q-1` virou regra geral, e o `CHECK` passou a aceitar
   * `disciplina_id` com tópico em qualquer curso. Até ali esta função remontava a isenção lendo
   * `disciplinas` e `cursos`; as duas leituras saíram junto com a condição. Sem UE **e** sem
   * disciplina, a catraca continua pedindo a unidade.
   * ⚠️ Como a UE é nula aqui, `fato.disciplinaId` só pode ter vindo da COLUNA — é ela que o `CHECK` lê.
   */
  if (fato.disciplinaId !== null) return null;

  return (
    "Esta aula veio da migração sem unidade de ensino, e mexer nela passa a exigi-la " +
    "(decisão UE-1). Escolha a unidade de ensino no mesmo ato."
  );
}

/** As colunas de posição de cada origem — é só aqui que a vista difere da aplicação. */
function posicaoPara(
  origem: OrigemDoFatoValidada,
  movimento: { data: string; taInicial: number; tempos?: number | undefined },
): Record<string, string | number> {
  const coluna = origem === "avaliacao" ? "data_avaliacao" : "data";
  return {
    [coluna]: movimento.data,
    ta_inicial: movimento.taInicial,
    ...(movimento.tempos === undefined ? {} : { tempos_consumidos: movimento.tempos }),
  };
}

/** A tabela de cada origem. As sessões (de aplicação e de vista) vivem nas tabelas filhas da avaliação. */
const TABELA_DA_ORIGEM: Readonly<Record<OrigemDoFatoValidada, string>> = {
  aula: "registros_aula",
  avaliacao: "avaliacoes",
  sessao_aplicacao: "sessoes_de_aplicacao",
  vista_prova: "vistas_de_avaliacao",
  atividade_nao_letiva: "atividades_nao_letivas",
};

/**
 * O `UPDATE`, com as **duas** recusas tratadas — devolve a mensagem quando falha, `true` quando grava.
 *
 * ⚠️ **AS DUAS SÃO DIFERENTES E AS DUAS CHEGAM COMO «nada aconteceu»:** o erro do banco vem com
 * código e vira frase por `traduzirRecusa`; a policy de `UPDATE` cujo `USING` não casa responde
 * **sucesso com zero linhas**. Tratar só a primeira faria a tela dizer *"movido"* sobre uma grade
 * que não mudou — e é exatamente a forma do defeito da spec 011, em que a falha ficou invisível e
 * duas conferências seguidas procuraram no lugar errado.
 *
 * ⚠️ **`UPDATE … RETURNING` AQUI É SEGURO, ao contrário do `INSERT`** (gotcha 4.1): o problema de lá
 * é que `app.alcanca_turma` é `STABLE` e **não enxerga a linha recém-inserida** dentro do mesmo
 * comando. A linha que se atualiza **já existe** antes do comando, então a policy de `SELECT` a
 * alcança — e é justamente por isso que a lista vazia aqui significa **recusa**, não invisibilidade.
 */
async function gravarNoFato(
  supabase: Awaited<ReturnType<typeof criarClienteDeServidor>>,
  origem: OrigemDoFatoValidada,
  fatoId: string,
  cursoId: string | null,
  campos: Record<string, Valor>,
): Promise<true | string> {
  /* Spec 024 (RP-0): pelo rascunho — o salvo vira sombra; a recusa de alcance chega como `42501` do RPC. */
  return gravarEmTransacao(
    supabase,
    [{ acao: "atualizar", tabela: TABELA_DA_ORIGEM[origem], id: fatoId, campos }],
    cursoId,
  );
}

/**
 * **Atualizar** um fato de uma vez — o cartão único (ajuste 1 do PR #40, Bernardo Villas Boas,
 * 08/10/2026): dia, tempo, quantos tempos, disciplina/UE, tópico, quem ministra, técnica e local, com
 * **uma** Server Action e **uma** transação. `mover` (o arrastar) e `editar` delegam para cá.
 *
 * ⚠️ **É `UPDATE` DO MESMO REGISTRO** (critério 7): o `id` continua, `criado_por` intacto,
 * `editado_*` carimbado — e os empurrados da `D-DSA-3` também.
 *
 * ⚠️ **OS PORTEIROS, NA ORDEM:** o responsável (`RN-RESP-1`: o nome livre só onde o papel o aceita, por
 * `responsavelNaEdicao`); dia bloqueado no calendário (`RN-EVT-04`, só aula) e etapa presencial
 * (`D-DSA-2`) quando o dia muda; a catraca da UE da linha histórica (`Q-1`); a habilitação de quem
 * ministra (`RN-INST-01`); e a cascata (`D-DSA-3`) quando a posição ou o tamanho mudam. O **teto
 * semanal** é conferido quando o tamanho, o dia ou a disciplina mudam, mas ⚠️ **não é mais porteiro**:
 * até 27/10/2026 o teto de TFM recusava aqui (a dúvida 2 do lote, que valia só no mover e passou a
 * valer no editar); desde a emenda da `RN-DIST-03` (a) (spec 029, `FR-001`) ele só devolve o alerta
 * do recomendado, que acompanha a gravação.
 *
 * ⚠️ **SÓ O QUE MUDOU DISPARA O TETO E A CASCATA**: editar o tópico de uma semana histórica que já
 * passa do recomendado não pode sair com um alerta sobre uma conta que ele não alterou.
 *
 * ⚠️ **CAMPO NÃO MANDADO NÃO É TOCADO.** `undefined` é *"não mandou"*; `null` é *"apague"*.
 */
async function aplicarAtualizacao(a: Atualizacao): Promise<ResultadoDoLancamento> {
  const supabase = await criarClienteDeServidor();
  const fato = await lerFato(supabase, a.origem, a.fatoId);
  if (fato === null) return falha("Não encontrei este lançamento.");
  /* D-COR-5: a turma arquivada é somente leitura — o DSA dela não recebe (spec 017, FR-004.4). */
  if (fato.turmaId !== null) {
    const arquivada = await recusaSeTurmaArquivada(supabase, fato.turmaId);
    if (arquivada) return falha(arquivada);
  }

  /* `RN-RESP-1`: as colunas de quem responde, e a recusa do nome livre onde o papel não o aceita (função pura). */
  /* Bloco 16 (FR-004, D-5): o Estudo Individual não tem instrutor — o que vier por fora não muda nada. */
  const ehEstudoIndividual = fato.categoria === "Estudo_Individual";
  const responsavel = responsavelNaEdicao({
    origem: a.origem,
    categoria: fato.categoria,
    instrutorId: ehEstudoIndividual ? undefined : a.instrutorId,
    responsavelExterno: ehEstudoIndividual ? undefined : a.responsavelExterno,
    /* RA-4 (Bloco 18): a OM anda com o nome de fora — apagar o nome apaga a OM (`ativ_om_so_do_externo`). */
    responsavelExternoOm: ehEstudoIndividual ? undefined : a.responsavelExternoOm,
  });
  if (!responsavel.ok) return falha(responsavel.mensagem, responsavel.campo);

  /*
   * RA-4 (Bloco 18, spec 033): na ATIVIDADE, o «Conta como», a disciplina e o vínculo «Cumpre» — pela mesma regra do
   *    lançar (`recusaPelaCategoria`, `recusaDoVinculo`), conferida sobre o que valerá depois da edição. Nas demais
   *    origens, mandar um deles é recusado: não há onde gravar.
   */
  const daClassificacao =
    a.origem === "atividade_nao_letiva" && fato.atividade !== undefined
      ? classificacaoNaEdicao({
          categoriaDoTipo: fato.atividade.categoriaDoTipo,
          categoriaGravada: fato.categoria,
          turmaId: fato.turmaId,
          gravado: fato.atividade,
          contaComo: a.contaComo,
          disciplinaId: a.disciplinaId,
          atividadePrevistaId: a.atividadePrevistaId,
          apoinstId: a.apoinstId,
        })
      : ({ ok: true, colunas: {} } as const);
  if (!daClassificacao.ok) return falha(daClassificacao.mensagem, daClassificacao.campo);
  if (
    a.origem !== "atividade_nao_letiva" &&
    (a.contaComo !== undefined ||
      a.atividadePrevistaId !== undefined ||
      a.apoinstId !== undefined ||
      a.apoinstEventoId !== undefined)
  ) {
    return falha("«Conta como» e «Cumpre» só existem na atividade.", "contaComo");
  }
  /*
   * Bloco 22 (spec 038, TC-031): o evento do catálogo das APOINST no «Cumpre» da edição — escolhê-lo apaga os outros dois
   * vínculos, e escolher um dos outros apaga o evento (no máximo um, como `ativ_um_vinculo` manda para os dois antigos).
   */
  const doEvento: Record<string, string | null> = {};
  if (a.origem === "atividade_nao_letiva" && fato.atividade !== undefined) {
    if (a.apoinstEventoId !== undefined && a.apoinstEventoId !== fato.atividade.apoinstEventoId) {
      if (a.apoinstEventoId !== null) {
        if (fato.turmaId === null) {
          return falha(
            "A atividade de todas as turmas não cumpre AEC prevista nem APOINST de uma turma.",
            "apoinstEventoId",
          );
        }
        const recusaDoEvento = await recusaDoEventoDaTurma(
          supabase,
          a.apoinstEventoId,
          fato.turmaId,
        );
        if (recusaDoEvento !== null) return falha(recusaDoEvento, "apoinstEventoId");
        doEvento["atividade_prevista_id"] = null;
        doEvento["apoinst_id"] = null;
      }
      doEvento["apoinst_evento_id"] = a.apoinstEventoId;
    } else if (
      fato.atividade.apoinstEventoId !== null &&
      (a.atividadePrevistaId != null || a.apoinstId != null)
    ) {
      doEvento["apoinst_evento_id"] = null;
    }
  }

  /*
   * ⚠️ **SPEC 029, FR-002: APAGAR O «O QUE É» SÓ VALE NO ESTUDO INDIVIDUAL.** `conteudo: null` é «apague» (o cartão o
   *    manda quando a pessoa limpa o campo); fora do EI o banco recusaria pelo `CHECK`
   *    `ativ_descricao_fora_do_estudo_individual` (23514 — até a spec 029, 23502 do NOT NULL), e aqui a recusa chega
   *    como a mesma frase do lançar, antes de qualquer leitura de teto ou cascata. A categoria é a da LINHA (`lerFato`).
   * ⚠️ A condição é a função pura `recusaDaDescricaoNaEdicao` (Vitest nos dois sentidos, em
   *    `tests/unidade/categoria-pelo-tipo.test.ts`); a ligação, por clique, em `dsa-estudo-individual-sem-descricao.spec.ts`.
   */
  const daDescricao = recusaDaDescricaoNaEdicao({
    categoria: a.origem === "atividade_nao_letiva" ? fato.categoria : null,
    conteudo: a.conteudo,
  });
  if (daDescricao !== null) return falha(daDescricao.mensagem, daDescricao.campo);

  const data = a.data ?? fato.data;
  const taInicial = a.taInicial ?? fato.taInicial;
  if (data === null || taInicial === null) {
    return falha("Escolha o dia e o tempo em que este lançamento começa.", "taInicial");
  }
  const tempos = a.tempos ?? fato.tempos ?? 1;
  const mudouDia = data !== fato.data;
  const mudouPosicao = mudouDia || taInicial !== fato.taInicial;
  const mudouTamanho = tempos !== fato.tempos;

  if (a.origem === "aula") {
    const doCalendario = await recusaDoCalendario(supabase, data, fato.data, {
      turmaId: fato.turmaId ?? "",
      taInicial,
      tempos,
    });
    if (doCalendario !== null) return falha(doCalendario);
  }
  /* Bloco 22 (spec 038, TC-037): mover para um dia fora do período da turma avisa, como lançar. */
  let alertaDoPeriodo: string | null = null;
  if (mudouDia) {
    const daEtapa = await recusaDaEtapa(supabase, fato.turmaId, data);
    if (daEtapa.recusa !== null) return falha(daEtapa.recusa);
    alertaDoPeriodo = daEtapa.alertaDoPeriodo;
  }

  /* A disciplina mandada (aula sem UE, `D-DSA-1`) também satisfaz a catraca da linha histórica. */
  if (a.disciplinaId == null) {
    const pedeUnidade = faltaAUnidadeDaCatraca(a.origem, fato, a.unidadeEnsinoId ?? null);
    if (pedeUnidade !== null) return falha(pedeUnidade, "unidadeEnsinoId");
  }

  /* A disciplina da aula DEPOIS da atualização — a da UE nova, a da coluna nova, ou a de sempre. */
  let disciplinaId = fato.disciplinaId;
  if (a.origem === "aula" && a.unidadeEnsinoId != null) {
    const { data: ue } = await supabase
      .from("unidades_ensino")
      .select("disciplina_id")
      .eq("id", a.unidadeEnsinoId)
      .maybeSingle();
    disciplinaId = (ue as { disciplina_id?: string } | null)?.disciplina_id ?? disciplinaId;
  } else if (a.origem === "aula" && a.disciplinaId != null) {
    disciplinaId = a.disciplinaId;
  }
  const mudouDisciplina = disciplinaId !== fato.disciplinaId;

  /*
   * ⚠️ **RD-1, D-4 (Bloco 11): O PAR FINAL.** Na aula, mudar só a disciplina (pela UE) com o mesmo instrutor também
   *    confere — o instrutor de antes pode não ser habilitado na disciplina nova. Sem mudar nenhum dos dois, nada se
   *    confere: a edição do tópico de uma aula histórica não é recusada por um vínculo que não existia.
   */
  const instrutorFinal =
    a.instrutorId ?? (a.origem === "aula" && mudouDisciplina ? (fato.instrutorId ?? null) : null);
  if (instrutorFinal != null && disciplinaId !== null) {
    const atuacao: Atuacao = a.origem === "aula" ? "ministrar" : "avaliacao";
    const recusa = await conferirHabilitacao(supabase, atuacao, instrutorFinal, disciplinaId);
    if (recusa !== null) return falha(recusa, "instrutorId");
  }
  /*
   * ⚠️ **RD-9 (Bloco 16): OS ADICIONAIS, PELO MESMO PAR FINAL.** Mandados, conferem-se todos; não mandados, mas com a
   *    disciplina mudando, os que já estavam também — um adicional de antes pode não ser habilitado na disciplina nova.
   *    O repetido e quem ministra entre eles são recusados com a frase, antes do banco.
   */
  if (a.origem === "aula") {
    const adicionaisFinais =
      a.instrutoresAdicionais ?? (mudouDisciplina ? (fato.instrutoresAdicionais ?? []) : []);
    const quemMinistraFinal = a.instrutorId ?? fato.instrutorId ?? null;
    if (a.instrutoresAdicionais !== undefined || a.instrutorId != null) {
      const recusaDaLista = recusaDosAdicionais(
        quemMinistraFinal,
        a.instrutoresAdicionais ?? fato.instrutoresAdicionais ?? [],
      );
      if (recusaDaLista !== null) return falha(recusaDaLista, "instrutoresAdicionais");
    }
    if (disciplinaId !== null && adicionaisFinais.length > 0) {
      const recusas = await Promise.all(
        adicionaisFinais.map((adicional) =>
          conferirHabilitacao(supabase, "ministrar", adicional, disciplinaId),
        ),
      );
      const recusa = recusas.find((r) => r !== null);
      if (recusa) return falha(recusa, "instrutoresAdicionais");
    }
  }
  /*
   * ⚠️ **D-AV-3 TAMBÉM NA EDIÇÃO** (spec 014, FR-043): trocar o aplicador pelo cartão dá o MESMO aviso que lançar —
   *    grava, e a tela diz; nunca recusa. Sem isto, o aplicador sem habilitação escolhido no lançamento era avisado,
   *    e o mesmo aplicador posto depois pelo cartão passava calado.
   */
  const avisoDaTroca =
    a.origem === "avaliacao" && a.instrutorId != null && disciplinaId !== null
      ? await avisoDoAplicador(supabase, a.instrutorId, disciplinaId)
      : null;

  let alertas: readonly string[] = [];
  if (
    fato.turmaId !== null &&
    fato.cursoId !== null &&
    (mudouTamanho || mudouDia || mudouDisciplina)
  ) {
    const veredito = await vereditoDosTetos(supabase, {
      turmaId: fato.turmaId,
      cursoId: fato.cursoId,
      data,
      taInicial,
      tempos,
      disciplinaId,
      ignorarFatoId: a.fatoId,
    });
    const bloqueio = veredito.bloqueios[0];
    if (bloqueio !== undefined) return falha(bloqueio);
    alertas = veredito.alertas;
  }

  const cascata =
    mudouPosicao || mudouTamanho
      ? await cascataDaTurma(supabase, {
          turmaId: fato.turmaId,
          cursoId: fato.cursoId,
          data,
          taInicial,
          tempos,
          fatoId: a.fatoId,
        })
      : ({ ok: true, operacoes: [], aviso: null } as const);
  if (!cascata.ok) return falha(cascata.mensagem);

  /*
   * ⚠️ **OS NOMES DE COLUNA DIFEREM ENTRE AS TRÊS TABELAS, e mandar o errado dá `42703`.**
   * `atividades_nao_letivas` guarda `descricao` e não tem `metodologia`; `avaliacoes` guarda
   * `instrutor_responsavel_id`; e a **vista** usa `local_vista` e `tempos_consumidos_vista`.
   * ⚠️ **O `tempos` É SEMPRE ESCRITO quando a posição muda** — a catraca irmã
   * `reg_aula_tempos_so_nulo_no_historico` cobra o valor no instante em que a linha histórica é editada.
   */
  const campos: Record<string, Valor> = {
    ...(mudouPosicao || mudouTamanho || fato.tempos === null
      ? posicaoPara(a.origem, { data, taInicial, tempos })
      : {}),
  };
  if (a.local !== undefined) {
    campos["local"] = a.local;
  }
  if (a.origem === "aula") {
    if (a.unidadeEnsinoId !== undefined) {
      campos["unidade_ensino_id"] = a.unidadeEnsinoId;
      if (a.unidadeEnsinoId !== null) campos["disciplina_id"] = null;
    }
    if (a.disciplinaId !== undefined) {
      campos["disciplina_id"] = a.disciplinaId;
      if (a.disciplinaId !== null) campos["unidade_ensino_id"] = null;
    }
    if (a.conteudo !== undefined) campos["conteudo_resumo"] = a.conteudo;
    if (a.tecnica !== undefined) campos["metodologia"] = a.tecnica;
  } else if (a.origem === "avaliacao") {
    if (a.conteudo !== undefined) campos["conteudo_resumo"] = a.conteudo;
    if (a.tecnica !== undefined) campos["metodologia"] = a.tecnica;
  } else if (a.origem === "atividade_nao_letiva") {
    if (a.conteudo !== undefined) campos["descricao"] = a.conteudo;
    /* RA-4 (Bloco 18): `conta_como`, `disciplina_id` e o vínculo — as colunas que `classificacaoNaEdicao` decidiu. */
    Object.assign(campos, daClassificacao.colunas, doEvento);
  }
  /*
   * ⚠️ QUEM RESPONDE (`RN-RESP-1`, FR-043): as colunas saem de `responsavelNaEdicao` — quem ministra, o aplicador da
   *    avaliação, quem conduz a vista (o cadastro apaga o nome de fora) e, na atividade, instrutor do cadastro × nome
   *    livre, que são EXCLUSIVOS (`CHECK ativ_responsavel_exclusivo`): gravar um ZERA o outro. Quem chama o endpoint
   *    só com `instrutorId` numa atividade que tinha nome livre manda, por ela, `responsavel_externo = null` junto —
   *    sem isso o banco recusaria com `23514`. Provado em `tests/unidade/dsa/responsavel-na-edicao.test.ts`.
   */
  Object.assign(campos, responsavel.colunas);
  /* RD-9: os adicionais só existem na AULA. */
  if (a.instrutoresAdicionais !== undefined) {
    if (a.origem !== "aula") {
      return falha("Instrutores adicionais só existem na aula.", "instrutoresAdicionais");
    }
    campos["instrutores_adicionais"] = a.instrutoresAdicionais;
  }
  /* As SESSÕES (de vista e de aplicação) não têm `outros_instrutores`: os demais são os da avaliação. */
  if (
    a.outrosInstrutores !== undefined &&
    a.origem !== "vista_prova" &&
    a.origem !== "sessao_aplicacao"
  ) {
    campos["outros_instrutores"] = a.outrosInstrutores;
  }
  /*
   * ⚠️ **A2 NA EDIÇÃO, A MESMA REGRA DO LANÇAMENTO** (desenho de 15/10/2026): o instrumento é da AVALIAÇÃO; com item
   *    ligado ela grava nulo, sem item só um dos oferecidos — por `instrumentoNaGravacao`, a função do lançar.
   */
  if (a.instrumentoId !== undefined) {
    if (a.origem !== "avaliacao") {
      return falha("O instrumento só existe na avaliação.", "instrumentoId");
    }
    const itemDaProva = fato.avaliacaoCurriculoId ?? null;
    const instrumento = instrumentoNaGravacao({
      avaliacaoCurriculoId: itemDaProva,
      instrumentoId: a.instrumentoId,
      oferecidos:
        itemDaProva === null && a.instrumentoId !== null ? await instrumentosDoBanco(supabase) : [],
    });
    if (!instrumento.ok) return falha(instrumento.mensagem, "instrumentoId");
    campos["instrumento_id"] = instrumento.instrumentoId;
  }

  if (Object.keys(campos).length === 0) {
    return falha("Nada mudou: nenhum campo foi alterado.");
  }

  const gravado =
    cascata.operacoes.length === 0
      ? await gravarNoFato(supabase, a.origem, a.fatoId, fato.cursoId, campos)
      : await gravarEmTransacao(
          supabase,
          [
            { acao: "atualizar", tabela: TABELA_DA_ORIGEM[a.origem], id: a.fatoId, campos },
            ...cascata.operacoes,
          ],
          fato.cursoId,
        );
  if (typeof gravado === "string") return falha(gravado);
  revalidar();
  return {
    ok: true,
    id: a.fatoId,
    avisos: comAviso(
      [
        ...(alertaDoPeriodo === null ? [] : [alertaDoPeriodo]),
        ...(avisoDaTroca === null ? [] : [avisoDaTroca]),
        ...alertas,
      ],
      cascata.aviso,
    ),
  };
}

/** O cartão único: tudo de um lançamento, numa gravação só (ajuste 1 do PR #40). */
export async function atualizar(entrada: unknown): Promise<ResultadoDoLancamento> {
  const conferido = esquemaDaAtualizacao.safeParse(entrada);
  if (!conferido.success) {
    const { mensagem, campo } = primeira(conferido.error.issues);
    return falha(mensagem, campo);
  }
  return aplicarAtualizacao(conferido.data);
}

/**
 * **Mover** — o arrastar-e-soltar da grade (`RF-DSA-07`, `FR-030`). Delega ao núcleo de `atualizar`:
 * os mesmos porteiros, a mesma cascata, a mesma transação.
 */
export async function mover(entrada: unknown): Promise<ResultadoDoLancamento> {
  const conferido = esquemaDoMovimento.safeParse(entrada);
  if (!conferido.success) {
    const { mensagem, campo } = primeira(conferido.error.issues);
    return falha(mensagem, campo);
  }
  const m = conferido.data;
  return aplicarAtualizacao({
    fatoId: m.fatoId,
    origem: m.origem,
    data: m.data,
    taInicial: m.taInicial,
    ...(m.tempos === undefined ? {} : { tempos: m.tempos }),
    ...(m.unidadeEnsinoId === null ? {} : { unidadeEnsinoId: m.unidadeEnsinoId }),
  });
}

/** **Editar** sem mexer na posição (`FR-029`). Delega ao núcleo de `atualizar`. */
export async function editar(entrada: unknown): Promise<ResultadoDoLancamento> {
  const conferido = esquemaDaEdicao.safeParse(entrada);
  if (!conferido.success) {
    const { mensagem, campo } = primeira(conferido.error.issues);
    return falha(mensagem, campo);
  }
  return aplicarAtualizacao(conferido.data);
}

/**
 * **Excluir** um fato — e a exclusão é **lógica** (regra 4, `FR-031`).
 *
 * ⚠️ **ZERO `DELETE`, E A GUARDA CONTA ISSO NO CATÁLOGO INTEIRO.** A asserção de pgTAP que conta
 * `pg_policy.polcmd = 'd'` segue em **zero**, e a regra 4 diz que *"PR que acrescenta `for delete`
 * é rejeitado sem discussão"*. Aqui o que muda é a coluna de situação.
 *
 * ⚠️ **AVALIAÇÃO USA `cancelada`, NÃO `inativo`, e isso não é inconsistência:** `avaliacoes.status`
 * é um ENUM próprio (`status_avaliacao`), medido no tipo gerado — mandar `inativo` ali daria
 * `22P02`, *valor inválido para o enum*.
 *
 * ⚠️ **E EXCLUIR A VISTA NÃO CANCELA A AVALIAÇÃO:** aplicação e vista são o **mesmo fato**
 * (`RN-AVAL-02`), então *"excluir a vista"* é **apagar a segunda data**, não cancelar a prova que
 * já aconteceu. Cancelar a linha inteira apagaria da CHD uma avaliação que foi aplicada.
 */
export async function excluir(entrada: unknown): Promise<ResultadoDoLancamento> {
  const conferido = esquemaDaExclusao.safeParse(entrada);
  if (!conferido.success) {
    const { mensagem, campo } = primeira(conferido.error.issues);
    return falha(mensagem, campo);
  }
  const { fatoId, origem } = conferido.data;
  const supabase = await criarClienteDeServidor();

  const fato = await lerFato(supabase, origem, fatoId);
  if (fato === null) return falha("Não encontrei este lançamento.");
  /* D-COR-5: a turma arquivada é somente leitura — o DSA dela não recebe (spec 017, FR-004.4). */
  if (fato.turmaId !== null) {
    const arquivada = await recusaSeTurmaArquivada(supabase, fato.turmaId);
    if (arquivada) return falha(arquivada);
  }

  /*
   * ⚠️ Spec 014, T207: excluir uma SESSÃO de vista põe `inativo` só nela — a avaliação e as outras sessões ficam.
   * ⚠️ `RN-AV-12` (16/10/2026): o mesmo vale para a SESSÃO DE APLICAÇÃO — excluí-la inativa SÓ a sessão; a prova (a
   *    1ª sessão) continua lançada. Excluir a PROVA continua cancelando a avaliação, e as sessões dela saem de toda
   *    conta porque a view e as somas filtram a avaliação viva.
   */
  /* RD-4 (Bloco 11): a exclusão do cartão é UMA função, a mesma do *Limpar semana*. */
  const campos: Record<string, Valor> = { ...camposDaExclusao(origem) };

  const alterado = await gravarNoFato(supabase, origem, fatoId, fato.cursoId, campos);
  if (typeof alterado === "string") return falha(alterado);
  revalidar();
  return { ok: true, id: fatoId, avisos: [] };
}

/**
 * **Limpar semana** (RD-4, Bloco 11): exclui, de uma vez, os lançamentos da turma na semana — pela MESMA exclusão do
 * cartão (`camposDaExclusao`), em lote, por `gravar_rascunho_do_dsa`.
 *
 * > *"Limpar semana apaga todos os lançamentos da semana com confirmação; em semana publicada só depois de Fazer
 * > alteração; usa a mesma exclusão do cartão, em lote, sem brigar com a trilha imutável."* — Bernardo Villas Boas,
 * > 26/10/2026
 *
 * ⚠️ **O QUE ESTAVA SALVO VIRA RASCUNHO DE EXCLUSÃO** (D-18) e só sai de vez no *Salvar minuta*; *Descartar rascunho*
 *    o desfaz. Nada se apaga (regra 4) e a trilha não recebe evento (D-19): o Limpar é edição, como o cartão.
 * ⚠️ **SEMANA PUBLICADA: QUEM RECUSA É O BANCO** (RP-5, `gravar_rascunho_do_dsa`), até *Fazer alteração*.
 * ⚠️ **A GRADE DA TELA** (`vw_ocupacao_do_dsa`): o que o DSA mostra é o que se limpa — a sombra no lugar do salvo. A
 *    atividade de todas as turmas e a parada do Calendário ficam (D-17).
 */
export async function limparSemanaDoDsa(
  entrada: unknown,
): Promise<
  | { readonly ok: true; readonly excluidos: number }
  | { readonly ok: false; readonly mensagem: string }
> {
  const conferido = esquemaDoEstudoIndividualDaSemana.safeParse(entrada);
  if (!conferido.success) {
    return { ok: false, mensagem: conferido.error.issues[0]?.message ?? "Dados inválidos." };
  }
  const { turmaId, ano, semana } = conferido.data;
  const supabase = await criarClienteDeServidor();
  const arquivada = await recusaSeTurmaArquivada(supabase, turmaId);
  if (arquivada) return { ok: false, mensagem: arquivada };

  const dias = datasDaSemanaIso(ano, semana);
  const de = dias[0];
  const ate = dias[dias.length - 1];
  if (de === undefined || ate === undefined)
    return { ok: false, mensagem: "Não identifiquei a semana." };

  const [gradeRes, paradasRes, turmaRes] = await Promise.all([
    supabase
      .from("vw_ocupacao_do_dsa")
      .select("origem, fato_id, sessao_id, turma_id")
      .eq("turma_id", turmaId)
      .gte("data", de)
      .lte("data", ate),
    supabase
      .from("atividades_nao_letivas")
      .select("id")
      .eq("turma_id", turmaId)
      .eq("bloqueia_aula", true)
      .gte("data", de)
      .lte("data", ate),
    supabase.from("turmas").select("curso_id").eq("id", turmaId).maybeSingle(),
  ]);
  if (gradeRes.error) return { ok: false, mensagem: traduzirRecusa(gradeRes.error as ErroDoBanco) };
  const paradas = new Set(((paradasRes.data ?? []) as { id: string }[]).map((p) => p.id));
  const exclusoes = lancamentosParaLimpar(
    (
      (gradeRes.data ?? []) as {
        origem: string;
        fato_id: string;
        sessao_id: string | null;
        turma_id: string | null;
      }[]
    ).map((l) => ({
      origem: l.origem,
      fatoId: l.fato_id,
      sessaoId: l.sessao_id,
      turmaId: l.turma_id,
      bloqueiaAula: l.origem === "atividade_nao_letiva" && paradas.has(l.fato_id),
    })),
  );
  if (exclusoes.length === 0) return { ok: true, excluidos: 0 };

  const gravado = await gravarEmTransacao(
    supabase,
    exclusoes.map((e) => ({
      acao: "atualizar" as const,
      tabela: TABELA_DA_ORIGEM[e.origem],
      id: e.id,
      campos: { ...camposDaExclusao(e.origem) },
    })),
    ((turmaRes.data as { curso_id?: string } | null)?.curso_id ?? null) || null,
  );
  if (gravado !== true) return { ok: false, mensagem: gravado };
  revalidar();
  return { ok: true, excluidos: exclusoes.length };
}

/**
 * **Remover Estudo Individual da semana** (Bloco 15, spec 030, `FR-004.2`, D-11): o *Limpar semana*, **só com os EI** da
 * turma na semana — a mesma exclusão do cartão (`camposDaExclusao`), em lote, por `gravar_rascunho_do_dsa`.
 *
 * > *"EI excluído NÃO volta sozinho: só pelo botão do EI da semana."* — Bernardo Villas Boas, 29/10/2026
 *
 * ⚠️ **O QUE ESTAVA SALVO VIRA RASCUNHO DE EXCLUSÃO**, como no Limpar: sai de vez no *Salvar minuta* (ou no *Salvar
 *    alteração*), e *Descartar rascunho* o desfaz. Nada se apaga (regra 4). A semana publicada é recusada pelo banco
 *    (RP-5) até *Fazer alteração*.
 * ⚠️ **QUAIS SÃO EI É O BANCO QUE DIZ** (`categoria_normativa`), na mesma rodada da grade: a grade não conhece categoria.
 *    E ele não volta sozinho porque não há mais linha fixa (spec 030, `FR-004.1`): o *Lançar EI* da barra é o caminho.
 */
export async function removerEstudoIndividualDaSemana(
  entrada: unknown,
): Promise<
  | { readonly ok: true; readonly excluidos: number }
  | { readonly ok: false; readonly mensagem: string }
> {
  const conferido = esquemaDoEstudoIndividualDaSemana.safeParse(entrada);
  if (!conferido.success) {
    return { ok: false, mensagem: conferido.error.issues[0]?.message ?? "Dados inválidos." };
  }
  const { turmaId, ano, semana } = conferido.data;
  const supabase = await criarClienteDeServidor();
  const arquivada = await recusaSeTurmaArquivada(supabase, turmaId);
  if (arquivada) return { ok: false, mensagem: arquivada };

  const dias = datasDaSemanaIso(ano, semana);
  const de = dias[0];
  const ate = dias[dias.length - 1];
  if (de === undefined || ate === undefined)
    return { ok: false, mensagem: "Não identifiquei a semana." };

  const [gradeRes, eiRes, turmaRes] = await Promise.all([
    supabase
      .from("vw_ocupacao_do_dsa")
      .select("origem, fato_id, sessao_id, turma_id")
      .eq("turma_id", turmaId)
      .gte("data", de)
      .lte("data", ate),
    supabase
      .from("atividades_nao_letivas")
      .select("id")
      .eq("turma_id", turmaId)
      .eq("categoria_normativa", "Estudo_Individual")
      .eq("status", "ativo")
      .gte("data", de)
      .lte("data", ate),
    supabase.from("turmas").select("curso_id").eq("id", turmaId).maybeSingle(),
  ]);
  if (gradeRes.error) return { ok: false, mensagem: traduzirRecusa(gradeRes.error as ErroDoBanco) };
  if (eiRes.error) return { ok: false, mensagem: traduzirRecusa(eiRes.error as ErroDoBanco) };
  const exclusoes = estudosIndividuaisParaRemover(
    (
      (gradeRes.data ?? []) as {
        origem: string;
        fato_id: string;
        sessao_id: string | null;
        turma_id: string | null;
      }[]
    ).map((l) => ({
      origem: l.origem,
      fatoId: l.fato_id,
      sessaoId: l.sessao_id,
      turmaId: l.turma_id,
      bloqueiaAula: false,
    })),
    new Set(((eiRes.data ?? []) as { id: string }[]).map((e) => e.id)),
  );
  if (exclusoes.length === 0) return { ok: true, excluidos: 0 };

  const gravado = await gravarEmTransacao(
    supabase,
    exclusoes.map((e) => ({
      acao: "atualizar" as const,
      tabela: TABELA_DA_ORIGEM[e.origem],
      id: e.id,
      campos: { ...camposDaExclusao(e.origem) },
    })),
    ((turmaRes.data as { curso_id?: string } | null)?.curso_id ?? null) || null,
  );
  if (gravado !== true) return { ok: false, mensagem: gravado };
  revalidar();
  return { ok: true, excluidos: exclusoes.length };
}
