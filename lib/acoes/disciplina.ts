"use server";

/**
 * Server Actions de **disciplina** (`FR-010` a `FR-024`, `FR-030`).
 *
 * ⚠️ **NENHUMA USA A CHAVE PRIVILEGIADA.** Quem autoriza é a RLS, com a sessão de quem pede — e o
 * caso que discrimina desta fatia depende disso: o **Operador** edita período e instrutores por
 * turma (tem `disciplinas.editar`, `Q-10`) e **não** cria nem exclui disciplina. Com `service_role` a
 * distinção sumiria, e a tela mostraria botões que o banco recusa.
 *
 * ⚠️ **A CRIAÇÃO VAI POR RPC, NÃO POR `insert`** (decisão A-2, 25/09/2026). `criar_disciplina` faz
 * duas coisas na mesma transação: grava a disciplina **e** cria a `turma_disciplina` de cada turma
 * ativa do curso. Um `AFTER INSERT` faria isso também — e colidiria com a ordem do ETL e com quatro
 * amostras de pgTAP, que inserem disciplina antes da turma.
 *
 * ⚠️ **`id` GERADO ANTES, LEITURA EM COMANDO SEPARADO** (gotcha 4.1). `INSERT … RETURNING` exige que
 * a linha passe **também** pela policy de `SELECT`, e o alcance é resolvido por função `STABLE` que
 * não enxerga a linha recém-inserida dentro do mesmo comando: a recusa chega como *"new row violates
 * row-level security policy"*, apontando para a escrita, cuja permissão estava certa o tempo todo.
 *
 * ⚠️ **`UPDATE` BARRADO PELO `USING` DA POLICY NÃO DÁ ERRO** — o motor atualiza zero linhas e responde
 * sucesso. Por isso toda edição aqui confere a **contagem** e trata zero como recusa; sem isso a tela
 * diria "salvo" sem ter salvado nada, que é o gotcha 4 do lado da escrita.
 */
import { revalidatePath } from "next/cache";

import {
  recusaPorAlcance,
  traduzirRecusa,
  type ErroDoBanco,
} from "@/lib/acoes/traducao-de-recusas";
import { comJustificativa, pedeJustificativa } from "@/lib/acoes/justificativa";
import { permissoesDoPerfil, pode } from "@/lib/autorizacao/matriz";
import { usuarioDaSessao } from "@/lib/autorizacao/sessao";
import {
  gravarRealce,
  lerLigacaoDaTurma,
  realceDoPeriodo,
  temLinhaNoCronograma,
} from "@/lib/cronograma/periodos-da-turma";
import type { PlanoDoRealce } from "@/lib/dominio/cronograma/periodos";
import { dataParaLeitura } from "@/lib/formato/data";
import { ROTA_DA_FICHA_DA_TURMA, ROTA_DO_DSA } from "@/lib/navegacao/endereco-de-turma";
import { recusaSeTurmaArquivadaPelaLinha } from "@/lib/acoes/turma-arquivada";
import { criarClienteDeServidor } from "@/lib/supabase/server";
import {
  esquemaDeDisciplina,
  esquemaDeEdicaoDeDisciplina,
  esquemaDeExclusaoDeDisciplina,
  esquemaDePeriodoDaTurma,
  esquemaDeSituacaoDaDisciplina,
} from "@/lib/validacao/disciplina";

export type ResultadoDeDisciplina =
  // ⚠️ `| undefined` explícito: com `exactOptionalPropertyTypes` ligado, `?:` NÃO aceita
  //    `undefined` atribuído — e a criação devolve o `id` que a RPC trouxe, que pode faltar.
  | { readonly ok: true; readonly disciplinaId?: string | undefined }
  | {
      readonly ok: false;
      readonly erro: string;
      /** RC-6: o banco pediu a justificativa — a tela a pergunta e manda de novo. */
      readonly pedeJustificativa?: true | undefined;
    };

const falha = (erro: string): ResultadoDeDisciplina => ({ ok: false, erro });

/** A recusa do banco traduzida — e, quando ela é a falta da justificativa (RC-6), o aviso para a tela pedi-la. */
function falhaDoBanco(error: ErroDoBanco): ResultadoDeDisciplina {
  return pedeJustificativa(error)
    ? { ok: false, erro: traduzirRecusa(error), pedeJustificativa: true }
    : { ok: false, erro: traduzirRecusa(error) };
}

function primeiraMensagem(issues: readonly { message: string }[]): string {
  return issues[0]?.message ?? "Dados inválidos.";
}

function revalidar(): void {
  /* Spec 018 (Bloco 3): a grade de disciplinas mora na aba *Disciplinas* da página do curso. */
  revalidatePath("/cursos/[curso]", "page");
  revalidatePath("/cursos");
  /* Spec 022 (Bloco 7, D-2): a edição do curso e a página própria da disciplina. */
  revalidatePath("/cursos/[curso]/editar", "page");
  revalidatePath("/cursos/[curso]/editar/disciplinas/[disciplina]", "page");
  /*
   * ⚠️ **A FICHA DA TURMA ENTROU NA REVALIDAÇÃO EM 04/10/2026, E A FALTA DELA SERIA SILENCIOSA.**
   *    O período e os instrutores passaram a ser editados na seção de disciplinas da ficha
   *    (`FR-018` da spec 012); sem esta linha, gravar ali deixaria a tela mostrando o valor
   *    **velho**, sem erro nenhum — o gotcha 4 na forma de cache.
   * ⚠️ **É O PADRÃO DE ROTA, NÃO UM ENDEREÇO**, e sai do módulo único: a ação conhece o
   *    `turmaDisciplinaId`, não o código da turma, e descobri-lo custaria uma consulta a mais
   *    só para revalidar uma tela (decisão **D12**).
   */
  revalidatePath(ROTA_DA_FICHA_DA_TURMA, "page");
}

/** Cria a disciplina e, com ela, a grade de cada turma ativa do curso (`FR-010`). */
export async function criarDisciplina(entrada: unknown): Promise<ResultadoDeDisciplina> {
  const conferido = esquemaDeDisciplina.safeParse(entrada);
  if (!conferido.success) return falha(primeiraMensagem(conferido.error.issues));

  const d = conferido.data;
  const supabase = await criarClienteDeServidor();

  const { data, error } = await comJustificativa(
    supabase.rpc("criar_disciplina", {
      p_disciplina: {
        curso_id: d.cursoId,
        /* RC-5: o currículo selecionado; sem ele, o banco usa o único do curso, ou recusa. */
        ...(d.curriculoId ? { curriculo_id: d.curriculoId } : {}),
        cod_disciplina: d.codDisciplina,
        nome_disciplina: d.nomeDisciplina,
        carga_horaria_tempos: d.cargaHorariaTempos,
        ordem_sugerida: d.ordemSugerida ?? null,
        modo_atribuicao_padrao: d.modoAtribuicaoPadrao,
        tecnica_ensino_sugerida: d.tecnicaEnsinoSugerida ?? null,
        local_padrao: d.localPadrao ?? null,
      },
    }),
    d.justificativa,
  ).single();

  if (error) return falhaDoBanco(error as ErroDoBanco);

  revalidar();
  return { ok: true, disciplinaId: (data as { id: string } | null)?.id };
}

/** Edita o cadastro da disciplina (`FR-011`). O curso **não** muda. */
export async function editarDisciplina(entrada: unknown): Promise<ResultadoDeDisciplina> {
  const conferido = esquemaDeEdicaoDeDisciplina.safeParse(entrada);
  if (!conferido.success) return falha(primeiraMensagem(conferido.error.issues));

  const d = conferido.data;
  const supabase = await criarClienteDeServidor();

  const { error, count } = await comJustificativa(
    supabase
      .from("disciplinas")
      .update(
        {
          cod_disciplina: d.codDisciplina,
          nome_disciplina: d.nomeDisciplina,
          carga_horaria_tempos: d.cargaHorariaTempos,
          ordem_sugerida: d.ordemSugerida ?? null,
          modo_atribuicao_padrao: d.modoAtribuicaoPadrao,
          tecnica_ensino_sugerida: d.tecnicaEnsinoSugerida ?? null,
          local_padrao: d.localPadrao ?? null,
          /* Spec 017 (FR-007.1): só quando veio — quem não manda o campo não o apaga. */
          ...(d.nomeNoDsa === undefined ? {} : { nome_no_dsa: d.nomeNoDsa }),
          /* Spec 024 (FR-019): idem para a marca presencial. */
          ...(d.presencial === undefined ? {} : { presencial: d.presencial }),
        },
        { count: "exact" },
      )
      .eq("id", d.disciplinaId),
    d.justificativa,
  );

  if (error) return falhaDoBanco(error as ErroDoBanco);
  // ⚠️ Zero linhas é RECUSA, não sucesso vazio — ver o cabeçalho.
  if (count === 0) return falha(recusaPorAlcance());

  revalidar();
  return { ok: true, disciplinaId: d.disciplinaId };
}

/** Muda só a situação (`FR-013`). Reenviar a linha inteira deixaria uma edição viajar junto. */
async function mudarSituacao(
  entrada: unknown,
  status: "ativo" | "inativo",
): Promise<ResultadoDeDisciplina> {
  const conferido = esquemaDeSituacaoDaDisciplina.safeParse(entrada);
  if (!conferido.success) return falha(primeiraMensagem(conferido.error.issues));

  const supabase = await criarClienteDeServidor();

  // ⚠️ **REATIVAR VAI POR RPC**, e desativar não. `reativar_disciplina` refaz a grade das turmas
  //    ativas — o mesmo trabalho da criação —, e por isso não é um `update` de coluna (decisão A-2).
  if (status === "ativo") {
    const { error } = await comJustificativa(
      supabase.rpc("reativar_disciplina", { p_disciplina_id: conferido.data.disciplinaId }),
      conferido.data.justificativa,
    ).single();
    if (error) return falhaDoBanco(error as ErroDoBanco);
    revalidar();
    return { ok: true, disciplinaId: conferido.data.disciplinaId };
  }

  const { error, count } = await comJustificativa(
    supabase
      .from("disciplinas")
      .update({ status: "inativo" }, { count: "exact" })
      .eq("id", conferido.data.disciplinaId),
    conferido.data.justificativa,
  );

  if (error) return falhaDoBanco(error as ErroDoBanco);
  if (count === 0) return falha(recusaPorAlcance());

  revalidar();
  return { ok: true, disciplinaId: conferido.data.disciplinaId };
}

export async function desativarDisciplina(entrada: unknown): Promise<ResultadoDeDisciplina> {
  return mudarSituacao(entrada, "inativo");
}

export async function reativarDisciplina(entrada: unknown): Promise<ResultadoDeDisciplina> {
  return mudarSituacao(entrada, "ativo");
}

/**
 * Exclusão permanente, com código e rastro (`FR-020` a `FR-024`, D-B1).
 *
 * ⚠️ **NÃO HÁ `delete` AQUI, e não pode haver**: `authenticated` não tem privilégio de `DELETE` e não
 * existe policy de `DELETE` (regra 4). O caminho é a RPC com porteiro, que confere os impedimentos no
 * banco, exige o código e grava o rastro em `exclusoes_registradas` — tabela só de acréscimo.
 */
export async function excluirDisciplina(entrada: unknown): Promise<ResultadoDeDisciplina> {
  const conferido = esquemaDeExclusaoDeDisciplina.safeParse(entrada);
  if (!conferido.success) return falha(primeiraMensagem(conferido.error.issues));

  const supabase = await criarClienteDeServidor();
  const { error } = await supabase.rpc("excluir_disciplina", {
    p_disciplina_id: conferido.data.disciplinaId,
    p_codigo_confirmacao: conferido.data.codigoConfirmacao,
  });

  if (error) return falha(traduzirRecusa(error as ErroDoBanco));

  revalidar();
  return { ok: true };
}

/**
 * O período previsto **daquela turma** (`FR-030`).
 *
 * ⚠️ **O CASO CRÍTICO DA FATIA INTEIRA MORA AQUI.** A escrita é em `turma_disciplina`, filtrada pelo
 * `id` da linha **daquela** turma — nunca por `disciplina_id`. Gravar por disciplina alteraria a
 * previsão em **todas** as turmas de uma vez, e o sintoma seria mudo: a turma editada ficaria certa e
 * as outras mudariam sem ninguém pedir. É o critério 4 do Épico 5, e o e2e o mede.
 *
 * ⚠️ **`origem_periodo` É DERIVADA DAS DATAS, NUNCA ESCOLHIDA PELA TELA**, e o banco cobra isso: o
 * `CHECK` de `turma_disciplina` exige que `nao_informado` venha com **as duas datas nulas**, e que
 * qualquer outro valor venha com `previsao_inicio` preenchida. Mandar um valor independente das datas
 * produziria `23514` numa gravação perfeitamente razoável. O enum aceita
 * `herdado_grade | manual | nao_informado` — medido em 29/09/2026; **não existe `tela`**, e a
 * primeira escrita desta ação mandava exatamente isso.
 */
export type ResultadoDoPeriodo =
  | { readonly ok: true; readonly mensagem: string }
  | {
      readonly ok: false;
      readonly erro: string;
      /** Há semanas com tempos fora do período novo: a tela mostra a frase e, com o sim da pessoa, manda de novo. */
      readonly pedeConfirmacao?: string;
    };

/*
 * ⚠️ **O PERÍODO E AS SEMANAS DO CRONOGRAMA ANDAM JUNTOS** (spec 042): gravado o período, as semanas dele ficam realçadas
 * no previsto com 0, e as de fora saem. Semana com tempos digitados só sai com confirmação, pedida ANTES de gravar
 * qualquer coisa. Quem não edita o cronograma (o Operador, por exemplo) grava o período e recebe o aviso.
 */
export async function definirPeriodoDaTurma(entrada: unknown): Promise<ResultadoDoPeriodo> {
  const conferido = esquemaDePeriodoDaTurma.safeParse(entrada);
  if (!conferido.success) return { ok: false, erro: primeiraMensagem(conferido.error.issues) };

  const p = conferido.data;
  const supabase = await criarClienteDeServidor();
  /* D-COR-5: a turma arquivada é somente leitura (spec 017, FR-004.4). */
  const arquivada = await recusaSeTurmaArquivadaPelaLinha(supabase, p.turmaDisciplinaId);
  if (arquivada) return { ok: false, erro: arquivada };

  // Limpar as duas datas é voltar ao estado "não informado"; informar o início é decisão manual.
  const origem = p.previsaoInicio === null ? "nao_informado" : "manual";
  const termino = p.previsaoInicio === null ? null : p.previsaoTermino;

  const [{ data: linha }, usuario] = await Promise.all([
    supabase
      .from("turma_disciplina")
      .select("turma_id, disciplina_id")
      .eq("id", p.turmaDisciplinaId)
      .maybeSingle(),
    usuarioDaSessao(),
  ]);

  // O que muda nas semanas do cronograma — medido ANTES de gravar, para a confirmação não deixar nada pela metade.
  const periodo = { inicio: p.previsaoInicio, termino };
  let plano: PlanoDoRealce | null = null;
  let editaCronograma = false;
  let temLinha = false;
  if (linha && periodo.inicio !== null && periodo.termino !== null) {
    const [lida, permissoes] = await Promise.all([
      lerLigacaoDaTurma(supabase, linha.turma_id),
      permissoesDoPerfil(usuario?.perfil ?? null),
    ]);
    if ("erro" in lida) return { ok: false, erro: `O período não foi gravado: ${lida.erro}` };
    temLinha = temLinhaNoCronograma(lida, linha.disciplina_id);
    plano = realceDoPeriodo(lida, linha.disciplina_id, periodo);
    editaCronograma = pode(permissoes, "cronograma", "editar");
    const { inicio: de, termino: ate } = lida.turma;
    const foraDaTurma =
      (de !== null && periodo.inicio < de) || (ate !== null && periodo.termino > ate);
    if (p.retirarSemanasComTempos) {
      // A pessoa já viu a pergunta e confirmou.
    } else if (foraDaTurma) {
      // O banco vai recusar este período: perguntar antes seria pedir um sim à toa. Sem o sim, a semana com tempos não sai.
      plano = { ...plano, retirarComTempos: [] };
    } else if (editaCronograma && plano.retirarComTempos.length > 0) {
      const semanas = [...new Set(plano.retirarComTempos.map((c) => c.semana))].sort();
      const tempos = plano.retirarComTempos.reduce((a, c) => a + c.ta, 0);
      const quais = semanas.map((s) => dataParaLeitura(s)).join(", ");
      return {
        ok: false,
        erro: "O período ainda não foi gravado.",
        pedeConfirmacao: `O cronograma tem ${tempos} TA fora deste período, nas semanas de ${quais}. Se gravar, essas semanas saem do cronograma (ficam no histórico).`,
      };
    }
  }

  const { error, count } = await supabase
    .from("turma_disciplina")
    .update(
      {
        previsao_inicio: p.previsaoInicio,
        previsao_termino: termino,
        origem_periodo: origem,
      },
      { count: "exact" },
    )
    .eq("id", p.turmaDisciplinaId);

  if (error) return { ok: false, erro: traduzirRecusa(error as ErroDoBanco) };
  if (count === 0) return { ok: false, erro: recusaPorAlcance() };

  const gravado = "Período gravado nesta turma.";
  let mensagem = gravado;
  if (linha && plano && temLinha) {
    const novas = new Set(plano.criar.map((c) => c.semana)).size;
    const fora = new Set([...plano.retirarVazias, ...plano.retirarComTempos].map((c) => c.semana))
      .size;
    if (novas + fora > 0 && !editaCronograma) {
      mensagem = `${gravado} As semanas do cronograma não mudaram: o seu perfil não edita o cronograma. Peça ao Encarregado ou ao Ajudante da Administração Acadêmica.`;
    } else if (novas + fora > 0) {
      const falhou = await gravarRealce(supabase, linha.turma_id, plano);
      mensagem =
        falhou === null
          ? `${gravado} No cronograma: ${novas} semana(s) realçada(s) com 0 tempos e ${fora} retirada(s).`
          : `${gravado} Atenção: ${falhou}`;
    }
  } else if (periodo.inicio === null || periodo.termino === null) {
    mensagem = `${gravado} Sem as duas datas, as semanas do cronograma ficam como estão.`;
  }

  revalidar();
  revalidatePath("/cronograma");
  revalidatePath("/print/cronograma");
  revalidatePath(ROTA_DO_DSA, "page");
  revalidatePath("/instrutores/[codigo]", "page");
  return { ok: true, mensagem };
}
