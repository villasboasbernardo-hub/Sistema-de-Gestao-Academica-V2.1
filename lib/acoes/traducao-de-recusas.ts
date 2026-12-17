/**
 * Tradução das recusas do banco para quem está na tela (`FR-042`, `FR-021.4`, `RN-DEG-01`).
 *
 * ⚠️ **QUEM NEGA É O BANCO; ESTE MÓDULO SÓ DIZ COMO A NEGATIVA CHEGA À PESSOA.** Nenhuma decisão de
 * negócio mora aqui — se uma regra pudesse ser respondida por esta camada, ela estaria implementada
 * na interface, que o BRIEF §2 proíbe. O que existe aqui é vocabulário.
 *
 * ⚠️ **O DISCRIMINADOR É `SQLSTATE` + `HINT`, NUNCA O TEXTO DO `message`.** A chave do `HINT` é nossa,
 * declarada nas migrations; o `message` é da plataforma. Onde não há chave — `UNIQUE`, `CHECK`,
 * `NOT NULL` —, o discriminador é o **nome da restrição**, que também é nosso. O `message` cru
 * **nunca** é repassado: ele vai para o log do servidor.
 *
 * ⚠️ **AS CHAVES FORAM MEDIDAS NO BANCO, não copiadas do contrato** — `pg_proc.prosrc` sem comentário
 * (regra 9.1.1 do `CLAUDE.md`) e `pg_constraint`, banco local, 23/09/2026. **Duas divergências
 * achadas, e a primeira seria muda:** o contrato §2 nomeia `vigencia_parametro_imutavel` e o banco
 * emite **`vigencia_imutavel`** — escrever a do contrato faria a tradução nunca disparar, e a pessoa
 * receberia a frase genérica sem que nada acusasse; e o banco emitia **`vigencia_cancelada_imutavel`**,
 * que o contrato não listava. ✅ **O contrato §2 foi emendado em 23/09/2026** *(decisão de Bernardo
 * Villas Boas)* e agora nomeia as duas, com os `DETAIL` remedidos na mesma leitura.
 *
 * Origem: `specs/009-cursos-e-turmas/contracts/escritas-recusas-e-avisos.md` §2.
 */

import { recusaDeExclusao } from "@/lib/dominio/recusa-de-exclusao";
import {
  FRASE_ADICIONAL_E_QUEM_MINISTRA,
  FRASE_ADICIONAL_REPETIDO,
} from "@/lib/dominio/dsa/instrutores-adicionais";
import { RECUSA_DA_TURMA_ARQUIVADA } from "@/lib/dominio/arquivamento-da-turma";
import { FRASE_DA_ESCOLHA_TRAVADA } from "@/lib/dominio/regime-da-turma";
import { dataIlegivel, dataParaLeitura } from "@/lib/formato/data";
import {
  chavesDaRecusa,
  motivoDoImpedimento,
  type TipoExcluivel,
} from "@/lib/dominio/exclusao-de-disciplina";

/** O formato do erro do PostgREST — e de qualquer coisa que o imite. */
export type ErroDoBanco = {
  readonly code?: string | null;
  readonly message: string;
  /** A chave estável da recusa de negócio — nossa, não da plataforma. */
  readonly hint?: string | null;
  /** O `DETAIL` do `raise`, que as recusas desta fatia mandam como JSON. */
  readonly details?: string | null;
};

/**
 * O que a **ação** sabe e o banco não tem como dizer.
 *
 * ⚠️ **`cursoInativo` É LIDO ANTES DE TRADUZIR, e não adivinhado aqui.** A RLS recusa igual nos dois
 * casos — curso inativo e curso fora do escopo —, e quem distingue é a ação, lendo a situação do
 * curso, que é legível no escopo (`FR-017.1`). Ausente, vale a frase que não afirma nada sobre o
 * curso: não saber não pode virar afirmação.
 */
export type ContextoDaRecusa = {
  /** A sigla que a pessoa digitou, para as mensagens que a nomeiam. */
  readonly sigla?: string;
  /** O que a escrita ia acrescentar: `"turma nova"`, `"vigência nova"`. */
  readonly oQueNaoRecebe?: string;
  /** A situação do curso, lida pela ação antes de traduzir. */
  readonly cursoInativo?: boolean;
  /** A turma que já ocupa o rótulo no ano, lida pela ação depois do `23505`. */
  readonly turmaOcupante?: {
    readonly codigo: string;
    readonly rotulo: string | null;
    readonly sigla: string;
    readonly ano: number;
  };
  /** A gravação é o cancelamento da última vigência `padrao` do curso. */
  readonly cancelandoVigencia?: boolean;
  /** Rótulo de tela de cada coluna, para o `23502`. Completa o padrão, não o substitui. */
  readonly rotuloDaColuna?: Readonly<Record<string, string>>;
};

/**
 * O `DETAIL` lido como objeto, ou vazio.
 *
 * ⚠️ **LER O `DETAIL` É OPCIONAL, E A MENSAGEM PRECISA FUNCIONAR SEM ELE.** Ele chega como texto e
 * pode não ser JSON — foi o que quebrou o auxiliar de recusa do pgTAP em 17/09/2026, com uma violação
 * de `EXCLUDE` cujo `DETAIL` é frase corrida. Aqui a falha de leitura degrada, nunca estoura.
 */
function detalhe(erro: ErroDoBanco): Record<string, unknown> {
  if (!erro.details) return {};
  try {
    const lido: unknown = JSON.parse(erro.details);
    return typeof lido === "object" && lido !== null ? (lido as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

const texto = (v: unknown): string | undefined =>
  typeof v === "string" && v.trim() !== "" ? v : undefined;

const numero = (v: unknown): number | undefined =>
  typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : undefined;

const lista = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];

/** `[{codigo, status}]` — o formato que `guardar_situacao_do_curso` monta para as turmas pendentes. */
function codigosDeTurma(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  return v
    .map((t) =>
      typeof t === "object" && t !== null ? texto((t as { codigo?: unknown }).codigo) : undefined,
    )
    .filter((c): c is string => c !== undefined);
}

/** `a, b e c` — a enumeração que se lê em voz alta. */
function enumerar(itens: readonly string[]): string {
  if (itens.length <= 1) return itens[0] ?? "";
  return `${itens.slice(0, -1).join(", ")} e ${itens[itens.length - 1]}`;
}

/**
 * O rótulo de tela de cada coluna obrigatória desta fatia.
 *
 * ⚠️ NÃO É TRADUÇÃO DE SCHEMA, É VOCABULÁRIO DE TELA. Coluna fora desta lista vira frase legível a
 * partir do próprio nome — o que degrada, mas nunca deixa a pessoa sem saber o que faltou.
 */
const ROTULO_PADRAO: Readonly<Record<string, string>> = {
  codigo: "Sigla",
  nome_curso: "Nome do curso",
  classificacao: "Classificação",
  modalidade: "Modalidade",
  duracao_dias: "Duração em dias",
  curso_id: "Curso",
  ano_letivo: "Ano letivo",
  status: "Situação",
  sala_alocada: "Sala",
  valor: "Nome da sala",
  vigente_de: "Data a partir da qual vale",
  regime_tempos: "Tempos de aula por dia",
  ta_duracao_min: "Duração do TA",
  tipo: "Tipo de regime",
};

function rotuloDe(coluna: string, contexto: ContextoDaRecusa): string {
  const declarado = contexto.rotuloDaColuna?.[coluna] ?? ROTULO_PADRAO[coluna];
  if (declarado) return declarado;
  const legivel = coluna.replaceAll("_", " ");
  return legivel.charAt(0).toUpperCase() + legivel.slice(1);
}

/**
 * A mensagem de cada restrição sem chave estável, pelo **nome da restrição**.
 *
 * ⚠️ O NOME É NOSSO E ESTÁVEL — declarado nas migrations, conferido em `pg_constraint` no banco local
 * em 23/09/2026. Não é o texto do erro da plataforma, que pode mudar de redação.
 */
const MENSAGEM_DA_RESTRICAO: Readonly<Record<string, string>> = {
  turmas_rotulo_forma: "O rótulo da turma é T seguido do número — T1, T2.",
  config_listas_sala_com_natureza: "Informe se a sala é física ou ambiente virtual.",
  cursos_classificacao_nao_geral: "Esta classificação não é aceita para curso.",
  turmas_periodo_coerente: "A data de término não pode ser anterior à data de início.",
  turmas_ano_valido: "O ano letivo informado não é aceito.",
  cursos_duracao_dias_positiva: "A duração em dias tem de ser maior que zero.",
  cursos_duracao_semanas_positiva: "A duração em semanas tem de ser maior que zero.",
  cursos_limite_turmas_positivo: "O limite de turmas por ano tem de ser maior que zero.",

  // ── Fatia (b), 29/09/2026 — nomes LIDOS de `pg_constraint` e `pg_indexes` no banco local ──────
  // ⚠️ `uq_disciplinas_curriculo_cod_ativo` é índice ÚNICO PARCIAL — `where status = 'ativo'`. É ele que
  //    faz a `Q-04` valer: desativar uma disciplina LIBERA o código para outra no mesmo currículo.
  //    Spec 021 (Bloco 6): a unicidade passou de "no curso" para "no currículo" (era `uq_disciplinas_curso_cod_ativo`).
  uq_disciplinas_curriculo_cod_ativo:
    "Já existe uma disciplina ativa com este código neste currículo — escolha outro.",
  ue_unica_na_disciplina:
    "Já existe uma unidade de ensino com este número nesta disciplina — escolha outro.",
  tdu_ue_unica_na_turma:
    "Esta unidade de ensino já está atribuída a um instrutor nesta turma. Cada unidade tem exatamente um.",
  disciplinas_carga_positiva: "A carga horária da disciplina tem de ser maior que zero.",
  disciplinas_janela_coerente: "A previsão de término não pode ser anterior à previsão de início.",
  disciplinas_modo_padrao_concreto:
    "O modo de atribuição da disciplina tem de ser dividido ou simultâneo.",
  ue_ch_positiva: "A carga horária da unidade de ensino tem de ser maior que zero.",
  ue_numero_positivo: "O número da unidade de ensino tem de ser maior que zero.",
  ue_topico_nao_vazio: "Informe o tópico da unidade de ensino.",

  // ── Spec 013, PR 2 (05/10/2026) — os nomes das restrições que o PR B criou ───────────────────
  // ⚠️ **SEM ESTAS FRASES, A RECUSA CHEGA COMO «violação de restrição»** e a pessoa não descobre o
  //    que fazer. Cada uma tem irmã no `116_dsa.sql`: lá se prova que o banco recusa; aqui, que a
  //    tela explica. Os nomes foram LIDOS de `pg_constraint`, não escritos de memória.
  reg_aula_ue_ou_disciplina: "Aula sem unidade de ensino precisa do tópico escrito.",
  reg_aula_ue_so_nula_no_historico: "Esta disciplina tem unidades de ensino: escolha uma.",
  reg_aula_ue_xor_disciplina: "Informe a unidade de ensino ou a disciplina, não as duas.",
  reg_aula_instrutor_obrigatorio:
    "Aula precisa de instrutor. Atribua um à disciplina nesta turma antes de lançar.",
  reg_aula_disciplina_do_curso: "Esta disciplina não é do curso desta turma.",
  reg_aula_ta_valido: "O Tempo de Aula vai de 1 a 12.",
  reg_aula_tempos_positivos: "O bloco tem de ter de 1 a 12 tempos.",
  ativ_estudo_individual_de_turma: "Estudo Individual é sempre de uma turma, nunca global.",
  ativ_responsavel_exclusivo:
    "Escolha um instrutor do cadastro ou escreva o responsável de fora, não os dois.",
  ativ_escopo_coerente: "Atividade de turma precisa da turma; a global não aceita turma.",
  ativ_ta_valido: "O Tempo de Aula vai de 1 a 12.",
  ativ_tempos_positivos: "A atividade tem de ter de 1 a 12 tempos.",
  // ── Spec 014, PR 1 (14/10/2026) — nomes LIDOS de `pg_constraint`/`pg_indexes` no banco local ──
  ativ_tipo_obrigatorio: "Escolha o tipo da atividade na lista.",
  // ── Bloco 3 (spec 018) — nomes da migration `20261020025815` ─────────────────────────────────────
  regimes_de_horario_nome_ativo_uq:
    "Já existe um regime ativo com este nome neste curso — escolha outro nome.",
  regimes_de_horario_tarde_depois_da_manha:
    "O início da tarde tem de ser depois do início da manhã.",
  turmas_regime_do_proprio_curso_fk: "O regime escolhido não é do curso desta turma.",
  ativ_bloqueio_so_tr:
    "Só o Tempo Reserva com o tipo de licença informado pode bloquear os tempos de aula.",
  ativ_alunos_so_apoio: "A quantidade de alunos só se informa no Apoio Individualizado.",
  // ── Bloco 18 (spec 033) — os CHECKs da M1 (`20261103140231`) e o ampliado da M2 ─────────────────────
  ativ_conta_como_valido: "Escolha como a atividade conta: TA da disciplina, AEC, TAD ou TR.",
  ativ_conta_como_chd_com_disciplina: "«TA da disciplina» exige a disciplina da turma.",
  ativ_conta_como_sem_bloqueio: "A licença do dia (bloqueio) não troca a classificação.",
  ativ_conta_como_com_tipo: "Escolha o tipo da atividade antes de dizer como ela conta.",
  ativ_um_vinculo: "A atividade cumpre uma AEC prevista OU uma APOINST, não as duas.",
  ativ_vinculo_so_de_turma:
    "A atividade de todas as turmas não cumpre AEC prevista nem APOINST de uma turma.",
  ativ_om_so_do_externo:
    "A OM é do responsável de fora (escreva o nome junto, até 120 letras na OM).",
  ativ_disciplina_so_aec_da_turma:
    "Só a AEC e o «TA da disciplina» levam disciplina, e a disciplina da turma.",
  apoinst_periodo_valido: "O fim previsto da APOINST tem de ser no início previsto ou depois.",
  apoinst_disciplina_da_turma: "A disciplina da APOINST tem de ser desta turma.",
  marcacoes_de_atividade_um_alvo: "Marque uma AEC prevista OU uma APOINST.",
  ativ_quantidade_alunos_positiva: "A quantidade de alunos tem de ser maior que zero.",
  // ── Spec 029 (Bloco 14, item 2) — migration `20261028182926`. A ação recusa antes, com a frase de
  //    `recusaPelaCategoria`; esta é a da chamada direta, e a do tipo de Estudo Individual recategorizado
  //    com linha ativa sem descrição (a consequência aceita na D-7).
  ativ_descricao_fora_do_estudo_individual:
    "Escreva o que é a atividade. Só o Estudo Individual pode ficar sem o «O que é».",
  atividades_nao_letivas_tipo_parada_id_fkey: "O tipo de licença escolhido não está na lista.",
  atividades_nao_letivas_tipo_atividade_id_fkey: "O tipo de atividade escolhido não está na lista.",
  dpa_global_so_parte_do_dia:
    "Licença de todas as turmas o dia inteiro é feriado: registre no calendário.",
  dpa_tempos_coerentes: "Informe o primeiro tempo e quantos tempos param, ou nenhum dos dois.",
  dias_parados_tipo_parada_id_fkey: "O tipo de licença escolhido não está na lista.",
  dias_parados_motivo_check: "Escreva o motivo da licença (ao menos três letras).",
  // Spec 021 (Bloco 6): um limite por categoria e CURRÍCULO (era `limite_unico`, por curso).
  limite_unico_na_versao:
    "Este currículo já tem limite ativo para esta categoria. Edite o existente em vez de criar outro.",
  // Spec 021 (Bloco 6, RC-1): as regras que eram das colunas do curso, agora no currículo — o mesmo texto.
  curriculos_duracao_semanas_positiva: "A duração em semanas tem de ser maior que zero.",
  curriculos_duracao_dias_positiva: "A duração em dias tem de ser maior que zero.",
  // Spec 014, PR 1.1 (E-3).
  previsto_unico:
    "Esta turma já tem previsto do PROENS para esta categoria. Edite o existente em vez de criar outro.",
  // Spec 014, PR 4 (E-4): as avaliações do currículo e as sessões de vista.
  avc_numero_unico:
    "Esta disciplina já tem uma avaliação com este instrumento e este número. Use o número seguinte.",
  avct_unico:
    "Esta turma já tem ajuste para esta avaliação. Edite o existente em vez de criar outro.",
  vst_numero_unico: "Esta avaliação já tem uma sessão de vista com este número.",
  avc_fonte_se_curriculo:
    "Avaliação de origem currículo precisa do arquivo e da página do currículo.",
  avc_ta_com_origem: "Todo tempo de avaliação precisa dizer de onde vem (currículo ou arbitrado).",
  avc_origem_ue_coerente:
    "A unidade de ensino da avaliação precisa dizer de onde vem: do currículo, ou decidida pela Divisão com a data.",
  avc_ue_da_disciplina: "A unidade de ensino escolhida não é desta disciplina.",
  avc_disciplina_do_curso: "A disciplina escolhida não é deste curso.",
  avaliacoes_item_da_disciplina: "A avaliação do currículo escolhida é de outra disciplina.",
  vst_conduz_exclusivo:
    "Quem conduz a vista é um instrutor do cadastro ou um nome externo, nunca os dois.",
};

/**
 * A recusa por alcance — as **duas** frases em que a RLS chega, e a que vale para `UPDATE` que não
 * achou linha.
 *
 * ⚠️ **`UPDATE` BARRADO PELO `USING` DA POLICY NÃO DÁ ERRO NENHUM**: o motor atualiza zero linhas e
 * responde sucesso. Só o `WITH CHECK` gera `42501`. Sem tratar zero linhas como recusa, a tela diria
 * "salvo" sem ter salvado nada — é o gotcha nº 4 do `CLAUDE.md` do lado da escrita.
 */
export function recusaPorAlcance(contexto: ContextoDaRecusa = {}): string {
  if (contexto.cursoInativo && contexto.sigla) {
    const oQue = contexto.oQueNaoRecebe ?? "alterações";
    return `O curso ${contexto.sigla} está inativo e não recebe ${oQue}.`;
  }
  return "O seu perfil não pode fazer esta alteração neste curso.";
}

/** As recusas que chegam com chave estável no `HINT`. */
function porChave(
  chave: string,
  erro: ErroDoBanco,
  contexto: ContextoDaRecusa,
): string | undefined {
  const d = detalhe(erro);

  switch (chave) {
    case "curso_com_turma_pendente": {
      const codigos = codigosDeTurma(d.turmas);
      if (codigos.length === 0) {
        return (
          "Não é possível desativar: o curso tem turma planejada ou ativa. " +
          "Conclua ou cancele cada uma primeiro."
        );
      }
      return (
        `Não é possível desativar: ${codigos.length} turma(s) planejada(s) ou ativa(s) — ` +
        `${codigos.join(", ")}. Conclua ou cancele cada uma primeiro.`
      );
    }

    case "curso_inativo_so_reativa":
      return "O curso está inativo. Reative-o antes de editar.";

    case "situacao_sem_permissao":
      return "O seu perfil não desativa nem reativa curso.";

    /*
     * `public.conflitos_da_semana` (migration `20261005181116`, Q-17 da spec 013) levanta esta
     * chave nos **dois** ramos do porteiro dela: sem `registros_aula.ler` e sem alcance para a
     * turma. A frase é a mesma porque, para quem lê, as duas são a mesma coisa — e dizer qual
     * das duas foi contaria ao visitante **que a turma existe**, que é o oposto do que a função
     * faz (ela devolve o conflito sem o dado alheio).
     *
     * ⚠️ Ela NÃO vai para `SEM_FRASE_DE_TELA`: a função é consumida pela grade do DSA, então a
     * recusa chega a uma tela de verdade. Sem o caso aqui, cairia na frase genérica de `42501`
     * — *"o seu perfil não pode fazer esta alteração neste curso"* —, que fala de ALTERAÇÃO
     * numa consulta e manda a pessoa procurar permissão de escrita que não é o problema.
     */
    case "sem_alcance":
      return "O seu perfil não alcança esta turma.";

    case "sigla_de_outro_curso": {
      const sigla = texto(d.sigla) ?? contexto.sigla;
      const dono = texto(d.curso_sigla_atual);
      const nome = texto(d.curso_nome);
      const deixada = texto(d.deixada_em);
      if (!sigla || !dono || !deixada) {
        return (
          "A sigla já identificou outro curso e continua nos códigos das turmas dele. " +
          "Escolha outra sigla."
        );
      }
      const comNome = nome ? ` — ${nome} —` : "";
      const ate = dataParaLeitura(deixada);
      // ⚠️ Data ilegível cai no genérico acima, pelo mesmo critério das outras três frases.
      if (dataIlegivel(ate)) {
        return (
          "A sigla já identificou outro curso e continua nos códigos das turmas dele. " +
          "Escolha outra sigla."
        );
      }
      return (
        `A sigla ${sigla} identificou o curso ${dono}${comNome} até ${ate}, e continua nos ` +
        `códigos das turmas dele. Escolha outra sigla.`
      );
    }

    case "curso_sem_regime":
      return contexto.cancelandoVigencia
        ? "Esta é a única vigência padrão do curso; registre a que a substitui."
        : "Todo curso tem regime de horário. Informe o regime padrão junto com o curso.";

    // Spec 014, PR 1 (E-1): o tipo da atividade é da lista, e só os tipos com categoria servem.
    case "tipo_de_atividade_inexistente":
      return "O tipo de atividade escolhido não está na lista. Escolha um tipo da lista.";
    case "tipo_de_atividade_sem_categoria":
      return (
        "Este tipo não é de atividade: aula, avaliação e vista se lançam como aula. " +
        "Escolha um tipo de atividade."
      );
    case "categoria_de_tipo_invalida":
      return "A categoria escolhida não é AEC, TAD, TR, Estudo Individual nem Apoio Individualizado.";
    case "uso_de_tipo_invalido":
      return "O uso do tipo não é reconhecido.";
    // Spec 035 (Épico 7, terceira emenda, D-E20/D-E21): o catálogo das APOINST e a exclusão com registros.
    case "sem_permissao":
      return "O seu perfil não tem permissão para esta ação.";
    case "lancamento_nao_encontrado":
      return "O lançamento não é uma APOINST ativa, ou o seu perfil não o alcança.";
    case "evento_nao_encontrado":
      return "O evento do catálogo não existe ou está inativo.";
    // Spec 014, PR 1.1 (E-3): a trilha do previsto não se reescreve.
    case "trilha_do_previsto_imutavel":
      return "O histórico do previsto não se altera. Para corrigir, grave o valor novo no previsto.";
    // Spec 014, PR 4 (E-4): o arbitrado e a vista antes da prova.
    case "arbitrado_sem_permissao":
      return "O seu perfil não define o tempo arbitrado nem nomeia a unidade de ensino de uma avaliação.";
    // Spec 014, PR 5 (condição da D5.3): a trilha do arbitrado não se reescreve.
    case "trilha_do_arbitrado_imutavel":
      return "O histórico do arbitrado não se altera. Para corrigir, grave o valor novo na avaliação do currículo.";
    case "vista_antes_da_aplicacao":
      return "A vista não pode ser antes da aplicação da prova. Escolha uma data a partir do dia da prova.";
    // Spec 024 (Bloco 9): a publicação do DSA (RP-0 a RP-5).
    case "semana_do_dsa_publicada":
      return "Esta semana do DSA está publicada. Para mudar, use «Fazer alteração» (a alteração pede justificativa).";
    case "semana_do_dsa_nao_publicada":
      return "Esta semana do DSA ainda não foi publicada: não há o que alterar.";
    case "semana_do_dsa_nao_salva":
      return "Salve a semana antes de publicar (e não deixe rascunho por salvar).";
    /* Bloco 11 (RD-3): a semana salva ou publicada nunca muda de regime de tempos. */
    /* Bloco 16 (ajuste D): o ajuste manual da avaliação — só de acréscimo, e da própria turma. */
    case "ajuste_de_avaliacao_imutavel":
      return "Um ajuste gravado não se altera. Para corrigir, grave um ajuste novo — ele vai para o histórico.";
    case "ajuste_fora_da_turma":
      return "Esta avaliação não é desta turma.";
    /* Bloco 18 (spec 033): o «Conta como», as AEC previstas, a APOINST planejada, a marcação à mão e o vínculo. */
    case "conta_como_fora_da_cht":
      return "Este tipo não conta como AEC, TAD, TR nem como TA da disciplina: a classificação dele não se troca.";
    case "aec_prevista_de_outro_curriculo":
      return "A AEC prevista não muda de currículo: desative-a e cadastre outra no currículo certo.";
    case "aec_prevista_tipo_sem_aec":
      return "A AEC prevista tem de ser de um tipo de atividade de classificação AEC.";
    case "apoinst_de_outra_turma":
      return "A APOINST não muda de turma: desative-a e cadastre outra na turma certa.";
    case "apoinst_antes_do_ano_inicial":
      return "A APOINST planejada vale só para as turmas do ano inicial em diante; as anteriores ficam como estão.";
    /* Bloco 28 (spec 044, item 16): habilitar um instrutor pela turma. */
    case "habilitacao_fora_do_escopo":
      return "Este curso também tem turma presencial, e a habilitação valeria para ela. Peça à Divisão de Administração Acadêmica.";
    case "instrutor_inativo_ou_inexistente":
      return "Este instrutor não está mais ativo no cadastro. Recarregue a página e escolha outro.";
    case "apoinst_instrutor_nao_designado":
      return "O instrutor responsável tem de ser designado na disciplina desta turma.";
    case "marcacao_de_atividade_imutavel":
      return "Uma marcação gravada não se altera. Para corrigir, grave uma marcação nova — ela vai para o histórico.";
    case "marcacao_fora_da_turma":
      return "Esta AEC prevista ou APOINST não é desta turma.";
    case "vinculo_fora_do_curriculo_da_turma":
      return "A AEC prevista escolhida não é do currículo desta turma (ou está desativada).";
    case "vinculo_fora_da_turma":
      return "A APOINST escolhida não é desta turma (ou está desativada).";
    /* Bloco 16 (RD-9): os instrutores adicionais da aula, conferidos pelo gatilho. */
    case "instrutor_adicional_inexistente":
      return "Um dos instrutores adicionais não existe no cadastro. Escolha-os pela lista.";
    case "instrutor_adicional_repetido":
      return FRASE_ADICIONAL_REPETIDO;
    case "instrutor_adicional_e_quem_ministra":
      return FRASE_ADICIONAL_E_QUEM_MINISTRA;
    case "semana_do_dsa_salva":
      return "Esta semana já foi salva: o regime de tempos dela não muda mais. Escolha a partir de uma semana não salva.";
    case "regime_de_outro_curso":
      return "O regime escolhido não é um regime ativo do curso desta turma.";
    case "alteracao_sem_justificativa":
      return "Escreva a justificativa da alteração (ao menos 10 caracteres).";
    case "dsa_so_o_encarregado_publica":
      return "O seu perfil salva o DSA, mas não publica: quem publica é o Encarregado ou o Ajudante da divisão.";
    case "dsa_fora_do_alcance":
      return "O seu perfil não lança o DSA desta turma.";
    case "lancamento_salvo_so_pelo_salvar":
      return "Este lançamento já está salvo: a mudança vai como rascunho, pelo DSA, e passa a contar no «Salvar a semana».";
    // Spec 014, emenda de 15/10/2026 (E-6, 16/10/2026): as sessões de aplicação, o instrumento e «juntar».
    case "sessao_antes_da_aplicacao":
      return "Mais um dia da prova não pode ser antes do 1º dia dela. Escolha uma data a partir do dia da prova.";
    // Spec 014, E-7 (16/10/2026): o outro lado — a 1ª aplicação não passa das sessões dela.
    case "aplicacao_depois_das_sessoes":
      return (
        "O 1º dia da prova não pode ficar depois dos outros dias de aplicação dela. " +
        "Escolha um dia até o 2º dia de aplicação, ou mova os outros dias antes."
      );
    case "instrumento_fora_da_lista":
      return "O instrumento escolhido não é um instrumento de avaliação. Escolha um da lista.";
    case "instrumento_diferente_do_item":
      return "O instrumento não é o da avaliação do currículo escolhida. Deixe o instrumento em branco ou troque a avaliação do currículo.";
    case "juntar_sem_permissao":
      return "O seu perfil não junta uma avaliação como sessão de outra prova.";
    case "juntar_a_si_mesma":
      return "Escolha duas avaliações diferentes: a prova e a que vira sessão dela.";
    case "juntar_fora_do_alcance":
      return "Uma das avaliações não está ao seu alcance. Recarregue a página e confira a turma.";
    case "juntar_outra_disciplina":
      return "Só se junta avaliação da mesma turma e da mesma disciplina.";
    case "juntar_avaliacao_nao_viva":
      return "Uma das avaliações já foi cancelada ou substituída pela planilha. Recarregue a página.";
    case "juntar_anterior_a_prova":
      return "A avaliação que vira sessão tem de ser aplicada no dia da prova ou depois dele.";
    case "juntar_prova_com_sessoes":
      return "A avaliação escolhida já tem sessões de aplicação. Junte a prova a ela, ou exclua as sessões antes.";
    case "trilha_da_juntada_imutavel":
      return "O registro da junção não se altera: quem juntou, quando e a avaliação juntada ficam como foram gravados.";

    case "codigo_de_turma_divergente":
    case "codigo_de_turma_imutavel":
      return "O código da turma é gerado pelo sistema e não muda.";

    // ── Bloco 2 (spec 017) ─────────────────────────────────────────────────────────────────────────
    case "ta_fora_linha_divergente":
      return "A turma e a disciplina do registro não são as da linha da turma. Abra a disciplina pela ficha e registre de novo.";
    case "ta_fora_linha_inativa":
      return "A disciplina não está ativa nesta turma: não recebe TA fora do DSA.";
    case "ta_fora_so_desfaz":
      return "O registro de TA fora do DSA não se edita: desfaça-o e registre de novo com o valor certo.";
    case "turma_fora_do_alcance":
      return "O seu perfil não alcança esta turma, ou ela não existe mais.";
    case "turma_inexistente":
      return "A turma não existe mais.";
    case "turma_ja_arquivada":
      return "A turma já está arquivada.";
    case "turma_arquivada":
      // A mesma frase da trava do servidor — uma só, para a recusa do banco e a da tela (D-COR-5, M4).
      return RECUSA_DA_TURMA_ARQUIVADA;
    case "turma_nao_arquivada":
      return "A turma não está arquivada.";
    case "janela_de_uma_semana":
      return "O painel lê a ocupação de uma semana por vez.";

    // ── Bloco 3 (spec 018) — os regimes de horário nomeados ───────────────────────────────────────
    case "regime_curricular_imutavel":
      return "A quantidade de TA por dia e a duração do TA decorrem do currículo e não mudam. Para outro par, cadastre outro regime.";
    case "regime_em_uso_com_lancamento":
      return "O horário deste regime não muda mais: uma turma que o usa já tem lançamento no DSA. Para outro horário, cadastre outro regime.";
    case "sem_permissao_de_desativar":
      return "O seu perfil não inativa nem reativa regime de horário.";
    case "regime_da_turma_travado":
      // A mesma frase da tela (o campo travado na ficha), num lugar só.
      return FRASE_DA_ESCOLHA_TRAVADA;
    case "regime_inativo":
      return "O regime de horário escolhido está inativo. Escolha um regime ativo do curso.";

    // ── Spec 021 (Bloco 6): o currículo — na tela, "currículo", nunca "versão" (RC-12) ─────────────
    case "curriculo_da_turma_travado":
      return "O currículo desta turma não pode mais mudar: ela já tem lançamento no DSA.";
    case "versao_inativa":
      return "O currículo escolhido não é um currículo ativo (e não arquivado) do curso da turma.";
    case "disciplina_de_outra_versao":
      return "A disciplina, a unidade de ensino ou a avaliação escolhida é de outro currículo, e não do que rege esta turma.";
    case "versao_obrigatoria":
      return "Este curso tem mais de um currículo: escolha em qual deles gravar.";
    case "versao_em_uso":
      return "Este currículo é seguido por turma e não pode ser desativado.";
    // Spec 021, PR 2 — a cópia (RC-7, RC-2), a correção do currículo em uso (RC-6) e o arquivamento (RC-10).
    case "curriculo_em_uso":
      return (
        "Este currículo é seguido por turma que já tem lançamento: só os perfis com " +
        "essa permissão o corrigem, com justificativa. Completar o que estava vazio é livre."
      );
    case "justificativa_obrigatoria":
      return "Este currículo é seguido por turma que já tem lançamento: a correção precisa de justificativa.";
    case "curriculo_sem_permissao":
      return "O seu perfil não cria currículo neste curso (ou o curso não está em oferta).";
    case "curriculo_sem_vigencia":
      return "Informe a partir de quando o currículo novo vale.";
    case "ja_ha_curriculo_futuro":
      return "O curso já tem um currículo futuro: edite-o em vez de criar outro.";
    case "curriculo_antes_do_mais_novo":
      return "O currículo novo tem de começar depois do mais novo que o curso já tem.";
    case "curriculo_sem_vigente":
      return "O curso não tem currículo vigente para copiar.";
    case "curriculo_nao_passado":
      return "Só se arquiva currículo passado: este é o vigente ou o futuro do curso.";
    case "curriculo_com_turma_nao_arquivada":
      return "Este currículo ainda é seguido por turma não arquivada: arquive as turmas antes.";
    case "arquivamento_de_curriculo_sem_permissao":
      return "O seu perfil não arquiva currículo.";

    // ── Spec 044 (item 2) — a licença de todas as turmas
    case "licenca_de_todas_inexistente":
      return "Esta licença já foi desfeita, ou é um feriado, que só o calendário muda.";

    // ── Spec 035 (Épico 7) — o cronograma previsto ─────────────────────────────────────────────────
    case "cronograma_sem_permissao":
      return "O seu perfil não tem a permissão de editar o cronograma.";
    case "cronograma_lote_invalido":
      return "O cronograma chegou vazio ou malformado para gravar. Recarregue a página e tente de novo.";
    case "cronograma_subitem_sem_mae":
      return "Um subitem «↳» chegou sem a disciplina que o abriga. Recarregue a página e tente de novo.";
    case "cronograma_linha_de_outra_turma":
      return "A linha do previsto não é desta turma. Recarregue a página e tente de novo.";
    case "cronograma_linha_inexistente":
      return "A linha do previsto não existe mais. Recarregue a página: ela pode ter sido retirada.";
    case "cronograma_celula_turma_divergente":
      return "A célula aponta para uma linha de outra turma. Recarregue a página e tente de novo.";
    case "cronograma_designacao_de_outra_linha":
      return "A designação escolhida não é desta turma e desta disciplina. Recarregue a página e escolha o instrutor de novo.";
    case "trilha_do_cronograma_imutavel":
      return "A trilha do cronograma é só de acréscimo: quem alterou, quando e o valor anterior ficam como foram gravados.";

    case "sala_fora_da_lista": {
      const valor = texto(d.valor);
      const qual = valor ? `A sala ${valor} não está` : "A sala escolhida não está";
      return `${qual} na lista de salas. Salas novas são acrescentadas em Administração › Salas.`;
    }

    case "vigencia_imutavel":
      return (
        "Vigência registrada não muda. Para mudar o regime a partir de uma data, " +
        "registre nova vigência."
      );

    // ⚠️ Chave que o contrato §2 não lista — ver o cabeçalho. As três recusas de
    // `guardar_vigencia_de_regime` que a emitem dizem a mesma coisa por caminhos diferentes:
    // vigência cancelada não recebe alteração nenhuma, nem volta atrás.
    case "vigencia_cancelada_imutavel":
      return (
        "Esta vigência está cancelada e não recebe alteração nem volta a valer. " +
        "Registre uma vigência nova a partir da data que passa a valer."
      );

    case "vigencia_sem_sucessora":
      return "Uma vigência só é encerrada quando a seguinte é registrada.";

    case "vigencia_com_lancamento": {
      const total = numero(d.total);
      const tipo = texto(d.tipo);
      const data = texto(d.data);
      const turma = texto(d.turma);
      const atividade = texto(d.atividade);
      const fim = "Para mudar o regime, registre nova vigência a partir de uma data.";

      /*
       * ⚠️ **A DATA VEM DO `detail` DO BANCO, E NÃO É CONFIÁVEL COMO ISO** — ela sai de `JSON.parse`
       *    de um erro, e uma RPC futura pode mandar outra coisa. `dataParaLeitura` devolve "—" nesse
       *    caso, e *"a atividade X de —"* é pior que a frase genérica que já existe três linhas
       *    acima: é `RN-DEG-01` ao contrário, afirmando o que não se sabe. Ilegível cai no genérico.
       */
      const dia = dataParaLeitura(data);
      if (total === undefined || !data || dataIlegivel(dia)) {
        return `Esta vigência já tem lançamento que depende dela. ${fim}`;
      }
      const primeiro = atividade
        ? `a atividade ${atividade} de ${dia}${turma ? `, alcançada pela turma ${turma}` : ""}`
        : `${tipo ?? "lançamento"} de ${dia}${turma ? ` em ${turma}` : ""}`;
      const ponta = pontaAusente(texto(d.ponta_ausente), turma);
      return `Esta vigência já tem ${total} lançamento(s) — o primeiro: ${primeiro}. ${ponta}${fim}`;
    }

    case "vigencia_reinterpretaria_lancamento": {
      const desde = texto(d.vigente_de);
      const total = numero(d.total);
      const ultimo = texto(d.ultimo_lancamento);
      const diaDesde = dataParaLeitura(desde);
      const diaUltimo = dataParaLeitura(ultimo);
      if (
        !desde ||
        total === undefined ||
        !ultimo ||
        dataIlegivel(diaDesde) ||
        dataIlegivel(diaUltimo)
      ) {
        return (
          "Uma vigência a partir desta data mudaria o horário de lançamentos já gravados. " +
          "Escolha uma data posterior."
        );
      }
      return (
        `Uma vigência a partir de ${diaDesde} mudaria o horário de ${total} lançamento(s) já ` +
        `gravado(s) — o último em ${diaUltimo}. Escolha uma data posterior.`
      );
    }

    // ══════════════════════════════════════════════════════════════════════════════════════════
    // Fatia (b) — disciplinas, unidades de ensino e rateio
    // ⚠️ AS CHAVES FORAM LIDAS DE `pg_proc.prosrc` SEM COMENTÁRIO (regra 9.1.1), banco local,
    //    29/09/2026 — não copiadas do contrato. O contrato §2 já divergiu do banco uma vez, e a
    //    divergência era MUDA: a tradução simplesmente nunca disparava.
    // ══════════════════════════════════════════════════════════════════════════════════════════

    case "registro_com_historico": {
      /* Spec 025 (Bloco 10): turma, linha do calendário, regime, item do currículo e sala têm frase própria. */
      const doBloco10 = recusaDeExclusao(erro.message);
      if (doBloco10) return doBloco10;
      /*
       * ⚠️ **A LISTA DE IMPEDIMENTOS É NOMEADA AQUI, e não na tela.** A primeira escrita devolvia só
       * a frase de fundo e deixava o diálogo extrair a lista — mas o diálogo recebe **esta** frase,
       * já traduzida, e a lista tinha ficado para trás na mensagem do banco. O resultado era uma
       * recusa correta que não dizia **o quê** prende o registro, que é a única informação útil ali
       * (`FR-022`). Medido pelo e2e, em 29/09/2026.
       */
      const chaves = chavesDaRecusa(erro.message);
      const tipo: TipoExcluivel = erro.message.startsWith("unidade_com_historico")
        ? "unidade_de_ensino"
        : "disciplina";
      return (
        motivoDoImpedimento(chaves, tipo) ??
        "Este registro tem histórico e não pode ser excluído. " +
          "Desative em vez de excluir — o histórico fica de pé e a desativação é reversível."
      );
    }

    /*
     * As duas de `public.gravar_lancamentos_em_transacao` (D-DSA-3, 08/10/2026). ⚠️ A primeira é
     * estado que a Server Action evita — ela monta as operações —, então chegar aqui é defeito, e a
     * frase pede o suporte em vez de mandar a pessoa tentar outra coisa.
     */
    case "operacoes_invalidas":
      return "Erro interno ao gravar o lançamento e os que ele empurra: nada foi gravado. Avise o suporte.";

    case "lancamento_fora_do_alcance":
      return "Um dos lançamentos que seriam empurrados está fora do seu alcance, então nada foi gravado.";

    case "codigo_nao_confere":
      return "O código digitado não confere. Confira e digite de novo — a exclusão é permanente.";

    case "rastro_imutavel":
      return (
        "O rastro de exclusão não pode ser alterado nem apagado. " +
        "Corrigir um rastro é registrar um evento novo, nunca reescrever o antigo."
      );

    /* Spec 027 (D-COR-7): a linha excluída do calendário congela — não há lixeira nem restaurar. */
    case "linha_do_calendario_excluida":
      return "Esta linha foi excluída do calendário e não se altera mais. Se precisar, cadastre uma nova na mesma data.";

    /*
     * As quatro da trilha de contas (spec 011, PR 2). ⚠️ **As três últimas descrevem estados que a
     * tela já evita** — a Server Action confere sessão e perfil Admin antes de chamar o banco —, e
     * por isso elas chegariam aqui vindas de chamada direta. **Traduzi-las mesmo assim é o barato:**
     * a alternativa é a frase genérica, que manda a pessoa adivinhar, e a guarda de cobertura existe
     * justamente para que ninguém decida por nós que uma chave "nunca chega à tela".
     */
    case "auditoria_imutavel":
      return (
        "O registro de auditoria não pode ser alterado nem apagado. " +
        "Corrigir um registro é gravar um evento novo, nunca reescrever o antigo."
      );

    case "permissao_travada":
      return "Esta permissão não muda: as do Admin são fixas, e o que é só do Admin ou vale para todas as turmas não passa a este perfil.";

    case "permissoes_mudaram":
      return "As permissões deste perfil foram mudadas por outra pessoa enquanto a tabela estava aberta. Ela foi atualizada: confira e refaça a sua mudança.";

    case "auditoria_sem_autor":
      return "Sua sessão expirou antes de o registro ser gravado. Entre de novo e repita a ação.";

    case "auditoria_sem_permissao":
      return "Registrar ação sobre conta é restrito ao perfil Administrador.";

    /*
     * As seis da exclusão de conta (M3 da spec 011). ⚠️ **Elas chegam à tela de verdade**: o diálogo
     * da lista chama a ação, e o porteiro do banco é a última palavra — a conferência da regra pura,
     * que vem antes, existe para a frase ser legível, não para substituir esta.
     */
    case "conta_sem_sessao":
      return "Sua sessão expirou antes de a exclusão acontecer. Entre de novo e repita.";

    case "conta_sem_permissao":
      return "Excluir conta é restrito ao perfil Administrador.";

    case "conta_inexistente":
      return "Esta conta não existe mais — alguém pode tê-la excluído antes. Recarregue a lista.";

    case "conta_ja_excluida":
      return "Esta conta já foi excluída.";

    case "conta_propria":
      return (
        "Ninguém exclui a própria conta. Peça a outro Administrador — é o que evita que alguém " +
        "se tranque fora do sistema sem perceber."
      );

    case "ultimo_admin":
      return (
        "Não é possível excluir esta conta: ela é o último Administrador ativo, e o sistema " +
        "precisa de pelo menos um. Promova outra conta a Administrador antes."
      );

    case "auditoria_sem_codigo":
      return (
        "Esta conta não tem código legível, e o registro de auditoria depende dele para ser " +
        "reconferível depois. Avise o suporte: a conta precisa de código antes da ação."
      );

    case "periodo_fora_da_janela": {
      const turma = typeof d?.["turma"] === "string" ? d["turma"] : undefined;
      const inicio = typeof d?.["data_inicio"] === "string" ? d["data_inicio"] : undefined;
      const termino = typeof d?.["data_termino"] === "string" ? d["data_termino"] : undefined;
      // ⚠️ A frase traz A JANELA, e não só o veredito: quem está corrigindo a previsão precisa saber
      //    entre que datas ela cabe, senão tenta de novo às cegas.
      const de = dataParaLeitura(inicio);
      const ate = dataParaLeitura(termino);
      if (turma && inicio && termino && !dataIlegivel(de) && !dataIlegivel(ate)) {
        return `O período previsto tem de caber na janela da turma ${turma}, de ${de} a ${ate}.`;
      }
      return "O período previsto tem de caber na janela da turma.";
    }

    case "rateio_nao_fecha": {
      const soma = d?.["soma"];
      const ch = d?.["carga_horaria_tempos"];
      const modo = d?.["modo"];
      if (modo === "simultaneo" && typeof ch === "number") {
        return (
          `No modo simultâneo cada instrutor recebe a carga horária INTEGRAL da disciplina ` +
          `(${ch} tempos) — as parcelas não são digitadas.`
        );
      }
      if (typeof soma === "number" && typeof ch === "number") {
        const diferenca = ch - soma;
        return (
          `As parcelas somam ${soma} tempos e a disciplina tem ${ch}. ` +
          (diferenca > 0 ? `Faltam ${diferenca}.` : `Passam ${-diferenca}.`)
        );
      }
      return "A soma das parcelas precisa ser igual à carga horária da disciplina.";
    }

    case "rateio_incompleto":
      return (
        "Informe a parcela de TODOS os instrutores, ou de nenhum. " +
        "Deixar parte em branco não divide o resto — quem não tem parcela ficaria com zero."
      );

    case "ue_sem_instrutor": {
      const atribuidas = d?.["atribuidas"];
      const unidades = d?.["unidades"];
      if (typeof atribuidas === "number" && typeof unidades === "number") {
        return (
          `Faltam unidades de ensino sem instrutor: ${atribuidas} de ${unidades} atribuídas. ` +
          `No rateio por unidade, todas precisam estar atribuídas.`
        );
      }
      return "No rateio por unidade de ensino, toda unidade precisa ter um instrutor.";
    }

    case "ue_sem_instrutor_ativo":
      return (
        "Há unidade de ensino atribuída a um instrutor que não está mais ativo nesta disciplina. " +
        "Atribua a unidade a quem está na turma."
      );

    case "rateio_por_ue_com_ta":
      return (
        "Escolha um modo só: por unidade de ensino OU por tempos digitados. " +
        "No rateio por unidade a carga de cada um é a soma das unidades dele, e não é digitada."
      );

    case "vigencia_inexistente":
      return "Não há vigência de regime para esta data neste curso.";

    case "habilitacao_em_curso_inativo": {
      const nomes = lista(d.disciplinas);
      if (nomes.length === 0) {
        return "A disciplina é de curso inativo e não recebe habilitação nova.";
      }
      return nomes.length === 1
        ? `${nomes[0]} é de curso inativo e não recebe habilitação nova.`
        : `${enumerar(nomes)} são de curso inativo e não recebem habilitação nova.`;
    }

    default:
      return undefined;
  }
}

/** A frase que explica por que uma turma alcança um lançamento que parece fora da janela dela. */
function pontaAusente(ponta: string | undefined, turma: string | undefined): string {
  if (!ponta) return "";
  const qual = ponta === "termino" ? "sem data de término" : "sem data de início";
  const dela = turma ? `A turma ${turma} está` : "A turma está";
  return `${dela} ${qual}, e por isso alcança esse lançamento. `;
}

/** A recusa pelo nome da restrição, quando não há chave estável. */
function porRestricao(erro: ErroDoBanco, contexto: ContextoDaRecusa): string | undefined {
  if (erro.message.includes("cursos_codigo_key")) {
    return contexto.sigla
      ? `Já existe curso com a sigla ${contexto.sigla}.`
      : "Já existe curso com esta sigla.";
  }

  /*
   * ⚠️ **SÃO DUAS RESTRIÇÕES PARA A MESMA COLISÃO, e qual delas morde primeiro não é escolha de
   *    ninguém.** `turmas.codigo` é derivado de (sigla, rótulo, ano) pelo gatilho, então `T1` repetida
   *    em 2027 viola `turmas_unica_por_ano` **e** `turmas_codigo_key` — e o motor relata a que ele
   *    conferiu antes. Medido em 23/09/2026: na criação veio `turmas_codigo_key`, na edição veio
   *    `turmas_unica_por_ano`, e a primeira caía no 23505 genérico, que não diz **qual** turma ocupa.
   *    Para quem lê a tela as duas são o mesmo fato.
   */
  if (erro.message.includes("turmas_unica_por_ano") || erro.message.includes("turmas_codigo_key")) {
    const t = contexto.turmaOcupante;
    if (!t) return "Já existe turma com este rótulo neste curso e ano. Escolha outro rótulo.";
    const comOuSem = t.rotulo ? `com o rótulo ${t.rotulo}` : "sem rótulo";
    return `Já existe a turma ${t.codigo} ${comOuSem} em ${t.sigla} ${t.ano}. Escolha outro rótulo.`;
  }

  for (const [restricao, mensagem] of Object.entries(MENSAGEM_DA_RESTRICAO)) {
    if (erro.message.includes(restricao)) return mensagem;
  }
  return undefined;
}

/**
 * As quatro numerações que o **sistema** gera, e o que dizer de cada uma.
 *
 * ⚠️ **A LISTA NÃO É OPINIÃO: ELA FOI MEDIDA NO CATÁLOGO.** São exatamente as colunas `codigo` com
 * `DEFAULT` que chama função geradora — `app.proximo_codigo_*` —, e é o mesmo critério do gotcha 5.2
 * do `CLAUDE.md`. `cursos`, `disciplinas` e `usuarios` **não** têm `DEFAULT`: ali o código é
 * digitado, e *"escolha outro"* é a frase certa.
 *
 * ⚠️ **`turmas` FICA DE FORA DE PROPÓSITO, e não por esquecimento.** O código dela é gerado por
 * **gatilho** a partir de sigla, rótulo e ano — mas a colisão que acontece de verdade é a do
 * **rótulo**, que a pessoa escolhe, e ela já é traduzida acima com o nome da turma que ocupa o
 * lugar. Mandá-la para cá trocaria uma mensagem acionável por um pedido de suporte.
 */
const NUMERACAO_INTERNA: Readonly<Record<string, string>> = {
  curso_regime_historico_codigo_key: "a numeração das vigências de regime",
  turma_disciplina_codigo_key: "a numeração da grade da turma",
  instrutor_disciplina_codigo_key: "a numeração dos vínculos de instrutor",
  instrutores_codigo_key: "a numeração dos instrutores",
  // ── Fatia (b) — os três códigos GERADOS desta fatia ──────────────────────────────────────────
  // ⚠️ Estes são gerados pelo sistema (`DIS-`, `UE-`, `TDU-`): a frase é de **erro interno de
  //    numeração**, pedindo o suporte, porque mandar a pessoa "escolher outro" é mandar fazer o
  //    impossível (gotcha 9). O que ela escolhe — `cod_disciplina`, `numero_ue` — é traduzido pelo
  //    nome da restrição, acima, com "escolha outro".
  disciplinas_codigo_key: "a numeração das disciplinas",
  unidades_ensino_codigo_key: "a numeração das unidades de ensino",
  turma_disciplina_unidade_codigo_key: "a numeração da atribuição por unidade de ensino",
  // Spec 014, PR 1: os dois códigos GERADOS da E-2 (`DPA-`, `FER-`).
  dias_parados_codigo_key: "a numeração dos dias parados",
  feriados_codigo_key: "a numeração do calendário",
  // Spec 014, PR 4 (E-4): `AVC-` e `VST-`.
  avaliacoes_curriculo_codigo_key: "a numeração das avaliações do currículo",
  vistas_de_avaliacao_codigo_key: "a numeração das sessões de vista",
  // Spec 014, emenda de 15/10 (E-6): `SAP-` — faltava aqui, embora estivesse em `SEQUENCIAS_DE_CODIGO`.
  sessoes_de_aplicacao_codigo_key: "a numeração das sessões de aplicação",
  // Bloco 2 (spec 017): `TFD-`.
  ta_fora_do_dsa_codigo_key: "a numeração dos TA fora do DSA",
  // Bloco 3 (spec 018): `RGH-`.
  regimes_de_horario_codigo_key: "a numeração dos regimes de horário",
};

/** Qual numeração interna estourou, se foi uma delas. */
function numeracaoInterna(mensagem: string): string | undefined {
  for (const [restricao, oQue] of Object.entries(NUMERACAO_INTERNA)) {
    if (mensagem.includes(restricao)) return oQue;
  }
  return undefined;
}

/** A coluna nomeada por um `23502`, se o motor a nomeou. */
function colunaObrigatoria(mensagem: string): string | undefined {
  return /column "([a-z_]+)"/.exec(mensagem)?.[1];
}

/**
 * Traduz a recusa do banco para a mensagem de negócio.
 *
 * ⚠️ **A ORDEM É DELIBERADA: chave estável primeiro.** `situacao_sem_permissao` chega como `42501`,
 * o mesmo código da RLS — se o genérico viesse antes, a pessoa leria "o seu perfil não pode fazer
 * esta alteração neste curso" quando o problema é outro, e iria procurar permissão de curso em vez
 * de permissão de situação.
 */
export function traduzirRecusa(erro: ErroDoBanco, contexto: ContextoDaRecusa = {}): string {
  const chave = erro.hint?.trim();
  if (chave) {
    const pelaChave = porChave(chave, erro, contexto);
    if (pelaChave) return pelaChave;
  }

  const pelaRestricao = porRestricao(erro, contexto);
  if (pelaRestricao) return pelaRestricao;

  switch (erro.code) {
    case "23502": {
      const coluna = colunaObrigatoria(erro.message);
      return coluna
        ? `${rotuloDe(coluna, contexto)} é obrigatório.`
        : "Um campo obrigatório não foi informado.";
    }
    case "42501":
      return recusaPorAlcance(contexto);
    case "40P01":
      return "Outra gravação no mesmo curso aconteceu ao mesmo tempo. Tente de novo.";
    case "23514":
      return "O banco recusou a gravação: um campo não atende à regra.";
    case "23505": {
      /*
       * ⚠️ **"ESCOLHA OUTRO" SÓ VALE ONDE A PESSOA ESCOLHE.** Quando a unicidade violada é a de uma
       *    coluna de **código gerado pelo sistema**, mandar escolher outro valor é mandar fazer o
       *    impossível: aquele número sai de uma sequência, e nenhum campo da tela o controla. Medido
       *    em 24/09/2026, na conferência de Bernardo: criar curso no local dava *"Já existe um
       *    registro com este valor. Escolha outro."* com dados **inéditos** — a pessoa conferia a
       *    sigla três vezes procurando o engano dela num defeito de numeração do sistema.
       */
      const numeracao = numeracaoInterna(erro.message);
      if (numeracao) {
        return (
          `Erro interno de numeração: ${numeracao} gerou um código que já existe. ` +
          `Avise o suporte — mudar o que você digitou não resolve, porque este valor não é ` +
          `escolhido por você.`
        );
      }
      return "Já existe um registro com este valor. Escolha outro.";
    }
    case "23503":
      return "Esta gravação aponta para um registro que não existe mais. Recarregue a página.";
    default:
      break;
  }

  // ⚠️ O TEXTO CRU VAI PARA O LOG, NUNCA PARA A TELA. Repassá-lo foi o vazamento que o PR #13
  //    corrigiu no reenvio de convite.
  console.error("[CIAARA-11] recusa do banco sem tradução:", erro);
  return "Não foi possível gravar. Nada foi alterado.";
}
