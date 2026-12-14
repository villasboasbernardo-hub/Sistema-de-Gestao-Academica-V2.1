/**
 * A leitura da semana do DSA — **sem I/O, testável sem banco** (`RF-DSA-01`, `RF-DSA-02`).
 *
 * ⚠️ **NENHUMA REGRA DE DOMÍNIO MORA AQUI.** Quem monta a grade é `montarSemana()`, quem deriva o
 * relógio é `relogioDaSemana()`, e quem resolve a vigência é `vigenteEm()` — os três em
 * `lib/dominio/`. Este arquivo mapeia **linha do banco → tipo do domínio**, declara as colunas
 * lidas e escreve os endereços. É a fronteira, não o cálculo.
 *
 * ⚠️ **A RESOLUÇÃO DA VIGÊNCIA É A `vigenteEm` QUE JÁ EXISTE, e isso foi uma decisão, não um
 * atalho.** O banco tem `app.fn_regime_vigente(curso, data, tipo)` — mas ela vive em `app`, e **o
 * PostgREST não expõe esse schema** (medido na spec 011: `PGRST202`, que se lê como *"a função não
 * existe"* e significa *"não é alcançável pela interface de dados"*). As saídas eram três: criar um
 * invólucro em `public` (**migration nova**, que esta fatia não tem), reescrever a resolução aqui
 * (**segunda implementação** da `RN-2027-09`), ou usar a função pura que `lib/dominio/
 * vigencia-de-regime.ts` **já tem**, com a data como argumento e a mesma leitura de pontas que o
 * banco faz (`vigente_ate` nulo é ponta aberta, janela inclusiva nas duas). A terceira é a única
 * que não cria nem migration nem segunda verdade.
 */
import {
  type Relogio,
  type RegimeParaRelogio,
  type TempoDoCatalogo,
} from "@/lib/dominio/dsa/horario-do-bloco";
import type { FatoDaSemana } from "@/lib/dominio/dsa/grade";
import { idDoLancamento, type OrigemDoFato } from "@/lib/dominio/dsa/posicao-herdada";
import { rotuloDaSessaoDeAplicacao } from "@/lib/dominio/dsa/sessao-de-aplicacao";
import { responsavelDoFato, rotuloDaVistaDeProva } from "@/lib/dominio/dsa/rotulos";
import type { FeriadoDaSemana } from "@/lib/dominio/dsa/capacidade";
import {
  datasDaSemanaIso,
  janelaDaCarga,
  type IntervaloDeDatas,
} from "@/lib/dominio/carga-semanal";
import type { VigenciaDoHistorico } from "@/lib/dominio/vigencia-de-regime";
import {
  quadroDaDisciplina,
  type LancamentoParaSituacao,
  type QuadroDaDisciplina,
} from "@/lib/dominio/dsa/situacao";
import { dataParaLeitura } from "@/lib/formato/data";
import { enderecoDoDsa, ROTA_DO_DSA } from "@/lib/navegacao/endereco-de-turma";

/** Nunca `select *`. */
export const COLUNAS_DA_TURMA_DO_DSA =
  "id, codigo, turma, ano_letivo, status, modalidade, sala_alocada, alunos, curso_id, curriculo_id, data_inicio, data_termino, inicio_etapa_presencial, termino_etapa_presencial";

export const COLUNAS_DA_OCUPACAO =
  "turma_id, data, ta_inicial, ta_final, tempos_consumidos, origem, fato_id, disciplina_id, instrutor_id, fiscal_id, local, herdado, sessao_id, numero_sessao";

export const COLUNAS_DA_VIGENCIA =
  "id, codigo, tipo_regime, status, vigente_de, vigente_ate, regime_tempos, ta_duracao_min, intervalo_manha_min, intervalo_tarde_min, hora_inicio_manha, hora_inicio_tarde, limite_diario_ead_horas, fundamento_curricular, motivo, configuracao_horario_id";

/**
 * Spec 023 (Bloco 8): o código e o tipo (para a faixa de paradas) e as turmas escolhidas (a abrangência, D-4) vêm junto.
 */
export const COLUNAS_DO_FERIADO =
  "codigo, data, descricao, impacto, tipo:config_listas(valor), feriado_turma(turma_id, status)";

/** ⚠️ As colunas reais de `horarios_tempos_aula`, medidas: `tempo_numero`, não `numero_ta`. */
export const COLUNAS_DO_CATALOGO = "tempo_numero, periodo, tipo_tempo, hora_inicio, hora_fim";

/*
 * ⚠️ **A ESCOLHA DA SEMANA E A REGRA DO EAD PURO MORAM EM `lib/dominio/dsa/` DESDE 08/10/2026**
 * (conferência do PR #40). A escolha passou a escrever o aviso inteiro — o que a página colava à mão
 * (*"Abrimos a semana corrente"*) mentia quando o ano era trocado e a semana mantida —, e o EAD puro
 * ganhou a frase que quatro telas mostram. Reexportadas aqui para quem já as importava desta rota.
 */
export { semanaEscolhida } from "@/lib/dominio/dsa/semana-escolhida";
export { ehEadPuro } from "@/lib/dominio/dsa/ead-puro";

/**
 * Os dias da semana na tela — cinco, ou **seis com o sábado**.
 *
 * ⚠️ **O SÁBADO ENTRA POR DOIS MOTIVOS INDEPENDENTES, e o segundo não é opcional**: porque o
 * operador o abriu (`?sabado=sim`, `Q-4`) **ou** porque há lançamento nele. Esconder um lançamento
 * gravado porque um parâmetro de tela está em `nao` seria esconder um fato — e a planilha vigente
 * do `C-Ap-HN` tem **oito** sábados lançados (medido).
 */
export function diasDaTela(entrada: {
  readonly ano: number;
  readonly numero: number;
  readonly sabadoPedido: boolean;
  /** As datas que têm algum lançamento, de qualquer origem. */
  readonly datasComLancamento: readonly string[];
}): { readonly dias: readonly string[]; readonly sabadoAberto: boolean } {
  const seis = datasDaSemanaIso(entrada.ano, entrada.numero);
  const sabado = seis[5];
  const temLancamentoNoSabado = sabado !== undefined && entrada.datasComLancamento.includes(sabado);
  const aberto = entrada.sabadoPedido || temLancamentoNoSabado;
  return { dias: aberto ? seis : seis.slice(0, 5), sabadoAberto: aberto };
}

/** Uma linha de `curso_regime_historico`, como o PostgREST a entrega. */
export type LinhaDeVigencia = {
  readonly id: string;
  readonly codigo: string;
  readonly tipo_regime: string;
  readonly status: string;
  readonly vigente_de: string;
  readonly vigente_ate: string | null;
  readonly regime_tempos: number;
  readonly ta_duracao_min: number;
  readonly intervalo_manha_min: number;
  readonly intervalo_tarde_min: number;
  readonly hora_inicio_manha: string | null;
  readonly hora_inicio_tarde: string | null;
  readonly limite_diario_ead_horas: number | null;
  readonly fundamento_curricular: string | null;
  readonly motivo: string | null;
  readonly configuracao_horario_id: string | null;
};

export type VigenciaComCatalogo = VigenciaDoHistorico & {
  readonly configuracaoHorarioId: string | null;
};

export function vigenciaDoBanco(linha: LinhaDeVigencia): VigenciaComCatalogo {
  return {
    id: linha.id,
    codigo: linha.codigo,
    tipo: linha.tipo_regime === "excecao" ? "excecao" : "padrao",
    status: linha.status,
    vigenteDe: linha.vigente_de,
    vigenteAte: linha.vigente_ate,
    regimeTempos: linha.regime_tempos,
    taDuracaoMin: linha.ta_duracao_min,
    intervaloManhaMin: linha.intervalo_manha_min,
    intervaloTardeMin: linha.intervalo_tarde_min,
    horaInicioManha: linha.hora_inicio_manha,
    horaInicioTarde: linha.hora_inicio_tarde,
    limiteDiarioEadHoras: linha.limite_diario_ead_horas,
    fundamentoCurricular: linha.fundamento_curricular,
    motivo: linha.motivo,
    configuracaoHorarioId: linha.configuracao_horario_id,
  };
}

/**
 * O regime nomeado que a turma escolheu (spec 018, Bloco 3), embutido pela FK composta — o regime é do curso da turma.
 */
export const COLUNAS_DO_REGIME_DA_TURMA =
  "regime:regimes_de_horario!turmas_regime_do_proprio_curso_fk(id, codigo, regime_tempos, ta_duracao_min, intervalo_manha_min, intervalo_tarde_min, hora_inicio_manha, hora_inicio_tarde, configuracao_horario_id)";

export type LinhaDoRegimeDaTurma = {
  readonly id: string;
  readonly codigo: string;
  readonly regime_tempos: number;
  readonly ta_duracao_min: number;
  readonly intervalo_manha_min: number;
  readonly intervalo_tarde_min: number;
  readonly hora_inicio_manha: string | null;
  readonly hora_inicio_tarde: string | null;
  readonly configuracao_horario_id: string | null;
};

/** As colunas de um regime nomeado, com o nome — para a vigência «desde» e as opções do relógio (RD-3, Bloco 11). */
export const COLUNAS_DO_REGIME_NOMEADO =
  "id, codigo, nome, regime_tempos, ta_duracao_min, intervalo_manha_min, intervalo_tarde_min, hora_inicio_manha, hora_inicio_tarde, configuracao_horario_id";

export type LinhaDoRegimeNomeado = LinhaDoRegimeDaTurma & { readonly nome: string };

/** Uma linha de `dsa_regime_da_semana` (RD-3): o regime de UMA semana, com o retrato do nomeado. */
export type LinhaDoRegimeDaSemana = {
  readonly ano: number;
  readonly semana: number;
  readonly origem: string;
  readonly regime_de_horario_id: string | null;
  readonly regime_tempos: number | null;
  readonly ta_duracao_min: number | null;
  readonly intervalo_manha_min: number | null;
  readonly intervalo_tarde_min: number | null;
  readonly hora_inicio_manha: string | null;
  readonly hora_inicio_tarde: string | null;
  readonly configuracao_horario_id: string | null;
  readonly regime?: { readonly codigo?: string | null; readonly nome?: string | null } | null;
};

/** O retrato gravado com a semana como a vigência dela; nulo = o regime do curso (sem retrato). */
export function retratoDaSemanaComoVigencia(
  linha: LinhaDoRegimeDaSemana,
): VigenciaComCatalogo | null {
  if (linha.regime_de_horario_id === null || linha.regime_tempos === null) return null;
  return regimeDaTurmaComoVigencia({
    id: linha.regime_de_horario_id,
    codigo: linha.regime?.codigo ?? "",
    regime_tempos: linha.regime_tempos,
    ta_duracao_min: linha.ta_duracao_min ?? 45,
    intervalo_manha_min: linha.intervalo_manha_min ?? 0,
    intervalo_tarde_min: linha.intervalo_tarde_min ?? 0,
    hora_inicio_manha: linha.hora_inicio_manha,
    hora_inicio_tarde: linha.hora_inicio_tarde,
    configuracao_horario_id: linha.configuracao_horario_id,
  });
}

/**
 * O regime da turma como a VIGÊNCIA de toda semana dela: é ele que o relógio, a capacidade e os TA declarados usam, no
 * lugar da padrão e da exceção do curso (C-9 da spec 018).
 *
 * ⚠️ **SEM DATA, DE PROPÓSITO**: o regime nomeado não tem vigência — a troca de regime por semana ficou para depois, e
 *    a escolha trava no primeiro lançamento (`RF-HOR-05`), então nenhuma semana já lançada muda de regime.
 * ⚠️ **INATIVO CONTINUA VALENDO** para a turma que já o usa (C-11): o `status` aqui é o da vigência, sempre ativo.
 */
export function regimeDaTurmaComoVigencia(
  linha: LinhaDoRegimeDaTurma | null | undefined,
): VigenciaComCatalogo | null {
  if (!linha) return null;
  return {
    id: linha.id,
    codigo: linha.codigo,
    tipo: "padrao",
    status: "ativo",
    vigenteDe: "0001-01-01",
    vigenteAte: null,
    regimeTempos: linha.regime_tempos,
    taDuracaoMin: linha.ta_duracao_min,
    intervaloManhaMin: linha.intervalo_manha_min,
    intervaloTardeMin: linha.intervalo_tarde_min,
    horaInicioManha: linha.hora_inicio_manha,
    horaInicioTarde: linha.hora_inicio_tarde,
    limiteDiarioEadHoras: null,
    fundamentoCurricular: null,
    motivo: null,
    configuracaoHorarioId: linha.configuracao_horario_id,
  };
}

/**
 * A vigência virada no formato que o relógio consome.
 *
 * ⚠️ `hora_inicio_manha` chega como `HH:MM:SS` do Postgres e o relógio espera `HH:MM` — o corte é
 * aqui, na fronteira, e não dentro do módulo puro, que não deve conhecer formato de banco.
 */
export function regimeParaRelogio(v: VigenciaComCatalogo): RegimeParaRelogio {
  const hhmm = (t: string | null) => (t === null ? null : t.slice(0, 5));
  return {
    regimeTempos: v.regimeTempos,
    taDuracaoMin: v.taDuracaoMin,
    intervaloManhaMin: v.intervaloManhaMin,
    intervaloTardeMin: v.intervaloTardeMin,
    horaInicioManha: hhmm(v.horaInicioManha),
    horaInicioTarde: hhmm(v.horaInicioTarde),
    configuracaoHorarioId: v.configuracaoHorarioId,
  };
}

/** Uma linha de `vw_ocupacao_ta`, como o PostgREST a entrega. */
export type LinhaDaOcupacao = {
  readonly turma_id: string | null;
  readonly data: string;
  readonly ta_inicial: number | null;
  readonly tempos_consumidos: number | null;
  readonly origem: string;
  readonly fato_id: string;
  readonly disciplina_id: string | null;
  readonly instrutor_id: string | null;
  readonly fiscal_id: string | null;
  readonly local: string | null;
  readonly herdado: boolean;
  /**
   * Spec 014 (E-5 e E-6): a SESSÃO — só nas linhas `vista_prova` e `sessao_aplicacao` (a 2ª, 3ª… sessão de
   * aplicação, `RN-AV-12`). Nelas o `fato_id` é o da avaliação.
   */
  readonly sessao_id?: string | null;
  readonly numero_sessao?: number | null;
  /** Spec 024 (RP-0): só em `vw_ocupacao_do_dsa` — a linha é rascunho. */
  readonly rascunho?: boolean | null;
};

/**
 * O que as três tabelas dizem de um fato e a view da ocupação não traz.
 *
 * ⚠️ **OS TRÊS ÚLTIMOS CAMPOS SÃO OPCIONAIS PORQUE SÓ UMA ORIGEM OS TEM:** `aplicadaEm` e
 * `tecnicaDaVista` são da avaliação (servem à vista de prova, que divide a linha com a aplicação), e
 * `externo` é da atividade não letiva (`responsavel_externo`, texto livre que a view não expõe por
 * não participar de conflito).
 */
export type ConteudoDoFato = {
  readonly conteudo: string | null;
  readonly tecnica: string | null;
  /** A data da APLICAÇÃO da prova, já em `DD/MM/AAAA` — a referência que o rótulo da vista leva. */
  readonly aplicadaEm?: string | null | undefined;
  /** O nome da técnica da vista (a do catálogo com sigla `EO`), ou nulo se o catálogo não a tem. */
  readonly tecnicaDaVista?: string | null | undefined;
  /** `atividades_nao_letivas.responsavel_externo` — o NOME do responsável de fora. */
  readonly externo?: string | null | undefined;
  /** RA-4 (Bloco 18): `atividades_nao_letivas.responsavel_externo_om` — a grade e o papel mostram «Nome (OM)». */
  readonly externoOm?: string | null | undefined;
  /*
   * RA-4 (Bloco 18): o que o cartão de edição da atividade reabre — o «Conta como» gravado, a classificação do TIPO (o
   * padrão dele), o vínculo «Cumpre» e se a atividade é de todas as turmas.
   */
  readonly contaComo?: string | null | undefined;
  readonly categoriaDoTipo?: string | null | undefined;
  readonly atividadePrevistaId?: string | null | undefined;
  readonly apoinstId?: string | null | undefined;
  readonly apoinstEventoId?: string | null | undefined;
  readonly global?: boolean | undefined;
  /** `avaliacoes.nome_fiscal_externo` — o fiscal que não é do cadastro (`RN-INST-01`). */
  readonly fiscalExterno?: string | null | undefined;
  /**
   * `atividades_nao_letivas.disciplina_id` — a disciplina OPCIONAL da AEC (item 1b, 08/10/2026).
   * ⚠️ Ela vem da TABELA, e não da view: `vw_ocupacao_ta` não a expõe de propósito, porque a
   * disciplina da view alimenta o teto e a CH por disciplina, e AEC não é CHD.
   */
  readonly disciplinaId?: string | null | undefined;
  /** `registros_aula.unidade_ensino_id` — para o cartão único reabrir com a UE gravada. */
  readonly unidadeEnsinoId?: string | null | undefined;
  /** `registros_aula.disciplina_id`, a da COLUNA (aula sem UE, `D-DSA-1`). */
  readonly disciplinaColuna?: string | null | undefined;
  /** Apoio Individualizado (spec 014, A-6): convive com a aula no mesmo tempo sem conflito. */
  readonly apoio?: boolean | undefined;
  /** O tópico GRAVADO, cru — o `conteudo` acima pode ser o tipo da avaliação, para exibir. */
  readonly conteudoGravado?: string | null | undefined;
  /** Spec 014, FR-046: os demais instrutores, como vieram — o 2º nome de *"CC A. / 1ºTen B."*. */
  readonly outros?: readonly string[] | undefined;
  /** Bloco 16 (RD-9): os instrutores ADICIONAIS da aula, por id (`registros_aula.instrutores_adicionais`). */
  readonly adicionais?: readonly string[] | undefined;
  /** Spec 014, FR-043: quem conduz a sessão de vista, quando é de fora do cadastro. */
  readonly conduzExterno?: string | null | undefined;
  /** Spec 014, FR-033: a faixa *"U.E. 3 a 6"* da avaliação, que não consome TA de UE. */
  readonly uesAbordadas?: string | null | undefined;
  /** A2 (16/10/2026): o instrumento da AVALIAÇÃO sem item (`avaliacoes.instrumento_id`), para o cartão reabrir com ele. */
  readonly instrumentoId?: string | null | undefined;
  /** O item do currículo da AVALIAÇÃO — com item, o cartão não oferece instrumento (é o do item). */
  readonly avaliacaoCurriculoId?: string | null | undefined;
  /**
   * `codigo` e `criado_em` do lançamento (da sessão, na vista e na 2ª aplicação em diante) — a ordem estável de
   * dois lançamentos no mesmo TA (FR-012.3 da spec 016). Nunca o `fato_id`, que muda a cada carga.
   */
  readonly codigo?: string | null | undefined;
  readonly criadoEm?: string | null | undefined;
};

/** As origens que `vw_ocupacao_ta` declara — a que não estiver aqui cai em `aula` (e é o que não pode acontecer). */
const ORIGENS_DA_OCUPACAO: ReadonlySet<string> = new Set<OrigemDoFato>([
  "aula",
  "avaliacao",
  "sessao_aplicacao",
  "vista_prova",
  "atividade_nao_letiva",
]);

/**
 * A linha da view virada `FatoDaSemana`.
 *
 * ⚠️ **OS NOMES LEGÍVEIS CHEGAM POR MAPA, não por junção na view.** `vw_ocupacao_ta` entrega
 * `disciplina_id` e `instrutor_id`; o código da disciplina e o nome do instrutor vêm de duas
 * leituras próprias, feitas **na mesma rodada de `Promise.all`**. Juntá-los na view obrigaria a
 * recriá-la só para a tela, e a view é insumo do conflito e do Épico 12 também.
 */
export function fatoDaOcupacao(
  linha: LinhaDaOcupacao,
  nomes: {
    readonly disciplinas: ReadonlyMap<string, string>;
    readonly instrutores: ReadonlyMap<string, string>;
    readonly conteudos: ReadonlyMap<string, ConteudoDoFato>;
  },
): FatoDaSemana {
  /*
   * ⚠️ **A SESSÃO SE IDENTIFICA PELA SESSÃO** (spec 014, FR-041; `RN-AV-12`, 16/10/2026): com N sessões — de vista
   *    ou de aplicação —, várias linhas têm o mesmo `fato_id` (o da avaliação). O id do fato é o da sessão — é ele
   *    que as ações recebem —, e o conteúdo é o da sessão (que leva o da avaliação). Quem decide é `idDoLancamento`.
   */
  const idDoFato = idDoLancamento({
    origem: linha.origem,
    fatoId: linha.fato_id,
    sessaoId: linha.sessao_id,
  });
  const extra = nomes.conteudos.get(idDoFato) ?? nomes.conteudos.get(linha.fato_id);
  /*
   * ⚠️ **A VISTA E A APLICAÇÃO SÃO A MESMA LINHA DE `avaliacoes`** (`RN-AVAL-02`): chegam com o
   * mesmo `fato_id`, e portanto com o mesmo conteúdo e a mesma técnica. Quem as separa é a
   * `origem` da ocupação — e sem usá-la aqui as duas saíam iguais na grade e no papel (medido em
   * 06/10/2026: a vista imprimia *"Prova Escrita"*, T/E *"PM"*).
   */
  const ehVista = linha.origem === "vista_prova";
  /*
   * ⚠️ **A SESSÃO DE APLICAÇÃO É A MESMA PROVA** (`RN-AV-12`): o mesmo aplicador, o mesmo fiscal, a mesma técnica e o
   *    mesmo tópico da avaliação — o que muda é o dia, o tempo e a marca *"· sessão N"* no rótulo.
   */
  const ehSessaoDeAplicacao = linha.origem === "sessao_aplicacao";
  const ehAplicacao = linha.origem === "avaliacao" || ehSessaoDeAplicacao;
  /*
   * ⚠️ O FISCAL ENTRA NA COLUNA DO INSTRUTOR COM `(FISCAL)`, que é como o documento assinado o
   * escreve (`RF-INSTR-15`, medido nos PDFs). Sem a marca, a coluna diria um nome que não é o de
   * quem ministrou.
   *
   * ⚠️ **NA APLICAÇÃO DA PROVA O FISCAL VEM PRIMEIRO; NA VISTA, O RESPONSÁVEL** — medido em
   * 06/10/2026 nas 19 provas do `C-Esp-ME 2026`: o DSA assinado traz o fiscal na linha da aplicação
   * e quem conduz a vista na linha da vista. As duas são a MESMA linha de `avaliacoes`, e o fiscal
   * só aparecia quando não havia responsável — ou seja, sumia de toda prova com os dois cadastrados.
   * Fora da aplicação a ordem não muda: quem ministra, e o fiscal só na falta dele.
   */
  const doCadastro = (id: string | null): string | null =>
    id === null ? null : (nomes.instrutores.get(id) ?? null);
  const nomeDoFiscal = doCadastro(linha.fiscal_id) ?? (extra?.fiscalExterno?.trim() || null);
  const fiscal = nomeDoFiscal === null ? null : `${nomeDoFiscal} (FISCAL)`;
  /*
   * ⚠️ Na VISTA, quem conduz de FORA do cadastro vem primeiro: a view entrega `coalesce(quem conduz, responsável)`
   *    como `instrutor_id`, e sem esta ordem o responsável da avaliação apagaria o nome externo da sessão (FR-043).
   */
  const ministrante =
    (ehVista ? extra?.conduzExterno?.trim() || null : null) ?? doCadastro(linha.instrutor_id);
  const principal = ehAplicacao ? (fiscal ?? ministrante) : (ministrante ?? fiscal);
  /*
   * Spec 014, FR-046: o 2º nome aparece onde o 1º aparece — *"CC A. / 1ºTen B."*.
   * ⚠️ O 1º é decidido ANTES de juntar os demais, com o responsável de fora do cadastro incluído (`responsavelDoFato`):
   *    juntar ao `principal` nulo da atividade sem instrutor fazia os demais SUMIREM da grade e do papel (achado pela
   *    ponta a ponta da T208, 15/10/2026). Sem 1º nenhum, os demais aparecem sozinhos — gravados, nunca invisíveis.
   */
  /*
   * Bloco 16 (RD-9): os ADICIONAIS do cadastro vêm antes do texto livre antigo, na ordem gravada (a de antiguidade, que a
   * tela grava). Um id que o perfil não lê (RLS) não vira nome inventado: fica de fora.
   */
  const nomesDosAdicionais = (extra?.adicionais ?? [])
    .map((id) => nomes.instrutores.get(id) ?? null)
    .filter((n): n is string => n !== null && n.trim() !== "");
  const outros = [...nomesDosAdicionais, ...(extra?.outros ?? [])].filter((n) => n.trim() !== "");
  const primeiro = responsavelDoFato(principal, extra?.externo, extra?.externoOm);
  const responsavel =
    outros.length === 0
      ? primeiro
      : [...(primeiro === null ? [] : [primeiro]), ...outros].join(" / ");
  /* O tópico da prova, com a faixa de UEs quando o título ainda não a traz (a planilha a escreve no próprio título). */
  const daProva =
    extra?.uesAbordadas && !(extra.conteudo ?? "").includes(extra.uesAbordadas)
      ? `${extra?.conteudo ?? ""} (${extra.uesAbordadas})`
      : (extra?.conteudo ?? null);
  return {
    fatoId: idDoFato,
    origem: ORIGENS_DA_OCUPACAO.has(linha.origem) ? (linha.origem as OrigemDoFato) : "aula",
    data: linha.data,
    taInicial: linha.ta_inicial,
    tempos: linha.tempos_consumidos,
    herdado: linha.herdado,
    ...(linha.rascunho ? { rascunho: true } : {}),
    disciplina: (() => {
      /* A da view (aula, avaliação, vista); na falta, a da AEC, que só a tabela tem. */
      const id = linha.disciplina_id ?? extra?.disciplinaId ?? null;
      return id !== null ? (nomes.disciplinas.get(id) ?? null) : null;
    })(),
    conteudo: ehVista
      ? `${rotuloDaVistaDeProva({ prova: extra?.conteudo, aplicadaEm: extra?.aplicadaEm })}${
          (linha.numero_sessao ?? 1) > 1 ? ` — sessão ${linha.numero_sessao}` : ""
        }`
      : ehSessaoDeAplicacao
        ? rotuloDaSessaoDeAplicacao({ prova: daProva, numero: linha.numero_sessao })
        : linha.origem === "avaliacao"
          ? daProva
          : (extra?.conteudo ?? null),
    tecnica: ehVista ? (extra?.tecnicaDaVista ?? null) : (extra?.tecnica ?? null),
    /* ⚠️ Sem instrutor, entra o responsável de fora do cadastro — ver `responsavelDoFato`, acima. */
    instrutor: responsavel,
    local: linha.local,
    ...(extra?.apoio === true ? { apoio: true } : {}),
    codigo: extra?.codigo ?? null,
    criadoEm: extra?.criadoEm ?? null,
    /* ⚠️ O GRAVADO, CRU — é dele que o cartão único se preenche (ajuste 2 do PR #40). */
    gravado: {
      instrutorId: linha.instrutor_id,
      unidadeEnsinoId: extra?.unidadeEnsinoId ?? null,
      disciplinaId: extra?.disciplinaColuna ?? extra?.disciplinaId ?? null,
      conteudo:
        extra?.conteudoGravado !== undefined ? extra.conteudoGravado : (extra?.conteudo ?? null),
      tecnica: extra?.tecnica ?? null,
      local: linha.local,
      /* `RN-RESP-1`: o nome livre da atividade, para o cartão reabrir com ele (e não o apagar sem querer). */
      responsavelExterno: linha.origem === "atividade_nao_letiva" ? (extra?.externo ?? null) : null,
      /* RA-4 (Bloco 18): a OM, o «Conta como», a classificação do tipo e o vínculo da ATIVIDADE, para o cartão. */
      ...(linha.origem === "atividade_nao_letiva"
        ? {
            responsavelExternoOm: extra?.externoOm ?? null,
            contaComo: extra?.contaComo ?? null,
            categoriaDoTipo: extra?.categoriaDoTipo ?? null,
            atividadePrevistaId: extra?.atividadePrevistaId ?? null,
            apoinstId: extra?.apoinstId ?? null,
            apoinstEventoId: extra?.apoinstEventoId ?? null,
            global: extra?.global === true,
          }
        : {}),
      /* Bloco 16 (RD-9): os adicionais da AULA, para o cartão reabrir com eles. */
      ...(linha.origem === "aula" ? { instrutoresAdicionais: extra?.adicionais ?? [] } : {}),
      /* A2: o instrumento e o item da AVALIAÇÃO (a 1ª sessão) — só ela os edita. */
      ...(linha.origem === "avaliacao"
        ? {
            instrumentoId: extra?.instrumentoId ?? null,
            avaliacaoCurriculoId: extra?.avaliacaoCurriculoId ?? null,
          }
        : {}),
    },
  };
}

/** Uma linha de `feriados`. */
export type LinhaDeFeriado = {
  readonly data: string;
  readonly descricao: string;
  readonly impacto: string;
};

export function feriadoDoBanco(linha: LinhaDeFeriado): FeriadoDaSemana {
  return {
    data: linha.data,
    descricao: linha.descricao,
    impacto:
      linha.impacto === "dia_inteiro" || linha.impacto === "parcial"
        ? linha.impacto
        : "informativo",
  };
}

/** O catálogo de horários da configuração, quando a vigência aponta para uma. */
export type LinhaDoCatalogo = {
  readonly tempo_numero: number;
  readonly hora_inicio: string;
  readonly hora_fim: string;
  readonly periodo: string;
  readonly tipo_tempo: string;
};

/**
 * ⚠️ `horaInicio` e `horaFim` vão **como vêm**: o tipo as declara *"armazenada, não derivada"*, e
 * o módulo puro aceita `HH:MM` ou `HH:MM:SS`. Cortar aqui seria decidir formato no lugar dele.
 */
export function tempoDoCatalogo(linha: LinhaDoCatalogo): TempoDoCatalogo {
  return {
    tempoNumero: linha.tempo_numero,
    horaInicio: linha.hora_inicio,
    horaFim: linha.hora_fim,
    periodo: linha.periodo === "tarde" ? "tarde" : "manha",
    tipoTempo: linha.tipo_tempo === "excepcional" ? "excepcional" : "normal",
  };
}

/**
 * O rótulo da semana no cabeçalho: `06/04/2026 a 10/04/2026`.
 *
 * ⚠️ **A DATA SAI DE `dataParaLeitura`, O PONTO ÚNICO — e a primeira versão disto cortava a string
 * ISO à mão.** `formato-de-data.test.ts` reprovou, e com razão: a spec 012 reduziu **quatro** donos
 * do formato de data a um, e um `slice(8, 10)` aqui seria o quinto. O rótulo ficou com o ano nas
 * duas pontas em vez de `DD/MM` — mais largo, e sem um segundo dono.
 */
export function rotuloDaSemana(dias: readonly string[]): string {
  const primeiro = dias[0];
  const ultimo = dias[dias.length - 1];
  if (primeiro === undefined || ultimo === undefined) return "";
  return `${dataParaLeitura(primeiro)} a ${dataParaLeitura(ultimo)}`;
}

/** Uma linha de `vw_disciplinas_execucao`, no mínimo que o quadro precisa. */
export type ExecucaoParaQuadro = {
  readonly disciplinaId: string;
  readonly codigo: string;
  readonly nome: string;
  readonly prevista: number;
  /**
   * `previsao_inicio_efetiva` / `previsao_termino_efetiva` da view — insumo da situação `atrasada`
   * (item 8 da conferência do PR #40, 08/10/2026). **Opcionais**: o rodapé do papel não as usa, e
   * sem elas a disciplina simplesmente não é marcada atrasada (`RN-DEG-01`).
   */
  readonly previsaoInicio?: string | null;
  readonly previsaoTermino?: string | null;
};

/** Um Tempo de Aula ocupado, de `vw_ocupacao_ta`, **de qualquer data até o corte**. */
export type OcupacaoAcumulada = {
  readonly fatoId: string;
  readonly data: string;
  readonly disciplinaId: string | null;
  readonly ta: number;
};

/**
 * Os quadros de situação da semana — **composição, sem regra nova** (`RF-DSA-05`, `RN-CRONOS-03`).
 *
 * ⚠️ **QUEM DECIDE A SITUAÇÃO, O ACUMULADO E O «À FRENTE» É `quadroDaDisciplina`**, em
 * `lib/dominio/dsa/situacao.ts`, com teste ao lado. Aqui só se agrupa a ocupação por disciplina e
 * se repassa o corte e as previsões. Reescrever a precedência dos degraus faria a `RF-DSA-05` ter duas
 * implementações, e a segunda esqueceria que **conflitou vence concluída** — ou que concluída nunca é
 * atrasada.
 *
 * ⚠️ **A ORDEM DE SAÍDA É A DA VIEW, e não é aqui que se ordena**: o rodapé do papel também passa por
 * esta função (`execucaoAteASemana`). A ordem natural do código pedida em 08/10/2026 vale para o painel
 * (`PainelDeSituacao`) **e, desde o Bloco 2 (spec 017, FR-008), para o rodapé do papel** — quem ordena
 * lá é `tabelaDeCh`, pela mesma `emOrdemNaturalDoCodigo`. Ordenar aqui seria um terceiro lugar.
 *
 * ⚠️ **A DISCIPLINA DE UM FATO VEM DA VIEW, que já a resolve pela UE** — `vw_ocupacao_ta` entrega
 * `disciplina_id` preenchido mesmo quando a coluna da aula é nula, porque a UE **é** a disciplina.
 * Resolver isso aqui seria a segunda tradução do mesmo caminho.
 *
 * ⚠️ **A PREVISÃO PASSA PELA JANELA DA CARGA ANTES DA SITUAÇÃO** (Bloco 15, spec 030, item 11 — `PEND-029-1`; D-21):
 * *"a situação 'Atrasada' usa a janela da carga"* — Bernardo Villas Boas, 29/10/2026. A previsão da view
 * (`previsao_*_efetiva`: linha da turma → disciplina → turma) é **recortada pelo período da turma**, e vira o período
 * inteiro quando não o toca, pela MESMA `janelaDaCarga` da ficha do instrutor e de Avisos (D-9 da spec 029). Medido no
 * remoto em 29/10/2026: a CAHO 2027 herdava a previsão de 2026 e saía «Atrasada» em 19 disciplinas, sem ter começado. A
 * view não muda. ⚠️ `periodoDaTurma` é OBRIGATÓRIO para que nenhum leitor (tela, papel, planilha) esqueça o recorte;
 * turma sem período passa as pontas nulas, e a previsão vale como veio (`FR-004.3` da spec 029).
 *
 * ⚠️ **`emConflito` É O CONJUNTO DOS FATOS MARCADOS NA SEMANA ABERTA, e esse limite é DECLARADO:**
 * o conflito se calcula contra a ocupação das **outras turmas**, que `conflitos_da_semana` entrega
 * por janela de datas. Pedi-la para o período inteiro da turma seria comparar as 1.566 linhas da
 * base com alguns milhares de alheias **a cada abertura de tela** — e um conflito de março que
 * ninguém tratou não é mais acionável. Fica como dúvida registrada para o Bernardo.
 */
export function quadrosDaSemana(entrada: {
  readonly execucao: readonly ExecucaoParaQuadro[];
  readonly ocupacao: readonly OcupacaoAcumulada[];
  readonly emConflito: ReadonlySet<string>;
  /** O último dia da semana selecionada — o corte do acumulado. */
  readonly ateODia: string;
  /**
   * Hoje — marca o lançado à frente e é a referência do atraso; **não corta o cálculo** (`Q-2`).
   */
  readonly hoje: string;
  /** O período da turma (`data_inicio`/`data_termino`) — o recorte da previsão (`PEND-029-1`). */
  readonly periodoDaTurma: IntervaloDeDatas;
}): readonly (QuadroDaDisciplina & { readonly codigo: string; readonly nome: string })[] {
  const porDisciplina = new Map<string, LancamentoParaSituacao[]>();
  for (const o of entrada.ocupacao) {
    if (o.disciplinaId === null) continue;
    const lista = porDisciplina.get(o.disciplinaId) ?? [];
    lista.push({ data: o.data, ta: o.ta, temConflito: entrada.emConflito.has(o.fatoId) });
    porDisciplina.set(o.disciplinaId, lista);
  }

  return entrada.execucao.map((d) => {
    const janela = janelaDaCarga(
      { inicio: d.previsaoInicio || null, termino: d.previsaoTermino || null },
      entrada.periodoDaTurma,
    );
    return {
      ...quadroDaDisciplina({
        disciplina: {
          disciplinaId: d.disciplinaId,
          chPrevistaTempos: d.prevista,
          lancamentos: porDisciplina.get(d.disciplinaId) ?? [],
          previsaoInicio: janela.inicio,
          previsaoTermino: janela.termino,
        },
        ateODia: entrada.ateODia,
        hoje: entrada.hoje,
      }),
      codigo: d.codigo,
      nome: d.nome,
    };
  });
}

/**
 * A tabela de CH do **rodapé impresso**, com a cumprida **acumulada até a semana do documento**
 * (`RN-CRONOS-03`, `RF-PDF-01`).
 *
 * ⚠️ **MEDIDO EM 06/10/2026, na carga piloto do `C-Exp-Obs-ME 2026`:** o papel imprimia o
 * `ta_executados` da view — o **total** da turma — em toda semana (50 e 65 nas quatro), enquanto o
 * painel da grade, na mesma semana, dizia 18 e 15. Um DSA da primeira semana reimpresso depois saía
 * dizendo que a disciplina estava concluída.
 *
 * ⚠️ **ELA NÃO CALCULA: REPASSA.** O acumulado é o de `quadrosDaSemana` — o MESMO número do painel
 * de situação —, que por sua vez sai de `quadroDaDisciplina`. O rodapé e a tela deixam de poder
 * discordar porque deixam de ter contas separadas.
 *
 * ⚠️ **O CORTE É O FIM DA SEMANA DO DOCUMENTO, NUNCA «HOJE»** (`Q-2`): o lançamento futuro dentro
 * da semana **conta**, e o rodapé já declara quantos TA estão à frente.
 */
export function execucaoAteASemana(entrada: {
  readonly execucao: readonly ExecucaoParaQuadro[];
  readonly ocupacao: readonly OcupacaoAcumulada[];
  /** O último dia da semana do documento. */
  readonly ateODia: string;
}): readonly {
  readonly codigo: string;
  readonly nome: string;
  readonly prevista: number;
  readonly cumprida: number;
}[] {
  return quadrosDaSemana({
    execucao: entrada.execucao,
    ocupacao: entrada.ocupacao,
    /* O rodapé não desenha conflito nem «à frente»: os dois campos não entram no que ele usa. */
    emConflito: new Set<string>(),
    ateODia: entrada.ateODia,
    hoje: entrada.ateODia,
    /* Nem a situação: o rodapé usa só a CH prevista e a acumulada, que não dependem da janela. */
    periodoDaTurma: { inicio: null, termino: null },
  }).map((q) => ({
    codigo: q.codigo,
    nome: q.nome,
    prevista: q.chPrevista,
    cumprida: q.chAcumulada,
  }));
}

/** Uma UE do currículo do curso — `unidades_ensino`, só as ativas. */
export type UnidadeDoCurriculo = {
  readonly id: string;
  readonly disciplinaId: string;
  readonly numero: number;
  readonly topico: string;
  readonly prevista: number;
};

/** O que a turma já lançou na UE, como `vw_unidades_ensino_execucao` o soma (sem data). */
export type ExecucaoDaUnidade = {
  readonly unidadeId: string;
  readonly lancada: number;
  /** `ta_saldo` da view — fica NEGATIVO quando a UE passa da prevista. */
  readonly saldo: number;
};

/** Uma aula ativa da turma, de qualquer data até o fim da semana aberta. */
export type AulaDaUnidade = {
  readonly unidadeId: string | null;
  /** Nulo em linha histórica — conta zero, o padrão da pasta para o que não foi medido. */
  readonly tempos: number | null;
};

/**
 * As unidades de ensino da turma — **todas as do currículo**, com dois números de lançado.
 *
 * ⚠️ **A LISTA PARTE DO CURRÍCULO, E A VIEW SÓ COMPLETA OS NÚMEROS** (medido no catálogo do banco
 * local em 08/10/2026, na definição de `vw_unidades_ensino_execucao`). A view agrupa por `r.turma_id`
 * de um `LEFT JOIN`: a UE que a turma ainda não deu sai com `turma_id` NULO, e a leitura filtrada pela
 * turma a descartava. Numa turma nova, o formulário não oferecia unidade NENHUMA, e a cascata do item 3
 * sairia vazia justamente na disciplina que ainda não começou.
 *
 * ⚠️ **SÃO DOIS LANÇADOS, E CADA TELA USA O SEU:**
 *   · `lancada`/`restante` — o da turma inteira, **sem data**: é o que o formulário mostra ao lado de
 *     cada UE, porque quem lança quer saber quanto resta dela, e não quanto restava na semana aberta;
 *   · `lancadaAteASemana` — o acumulado **até o fim da semana aberta**, o MESMO corte da linha da
 *     disciplina no painel de situação (`RN-CRONOS-03`, `Q-2`). Com cortes diferentes na mesma tabela,
 *     a semana 10 mostraria a disciplina *Aguardando início* com uma UE dela *Em andamento*.
 */
export function unidadesDaTurma(entrada: {
  readonly curriculo: readonly UnidadeDoCurriculo[];
  readonly execucao: readonly ExecucaoDaUnidade[];
  readonly aulasAteASemana: readonly AulaDaUnidade[];
}): readonly (UnidadeDoCurriculo & {
  readonly lancada: number;
  readonly restante: number;
  readonly lancadaAteASemana: number;
})[] {
  const execucao = new Map(entrada.execucao.map((e) => [e.unidadeId, e]));
  const ateASemana = new Map<string, number>();
  for (const a of entrada.aulasAteASemana) {
    if (a.unidadeId === null) continue;
    ateASemana.set(a.unidadeId, (ateASemana.get(a.unidadeId) ?? 0) + (a.tempos ?? 0));
  }
  return entrada.curriculo.map((u) => {
    const e = execucao.get(u.id);
    return {
      ...u,
      lancada: e?.lancada ?? 0,
      restante: e?.saldo ?? u.prevista,
      lancadaAteASemana: ateASemana.get(u.id) ?? 0,
    };
  });
}

/** Reexportados: quem monta endereço de turma é `lib/navegacao/endereco-de-turma.ts`, sempre. */
export { enderecoDoDsa, ROTA_DO_DSA };
export type { Relogio };
