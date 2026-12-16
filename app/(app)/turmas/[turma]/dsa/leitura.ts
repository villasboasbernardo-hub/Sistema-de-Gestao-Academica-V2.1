/**
 * A leitura da semana do DSA no banco — **o ponto único**, para a tela e para o papel
 * (`RF-DSA-01`, `RF-PDF-01` · spec 013, PR 1 e PR 3).
 *
 * ⚠️ **ESTE ARQUIVO NASCEU NO PR 3, E A RAZÃO É A RAZÃO DE SER DA SPEC INTEIRA.** A rota de
 * impressão precisa **da mesma semana** que a tela mostra: a mesma grade, o mesmo relógio, as
 * mesmas três tabelas, o mesmo tratamento de feriado. Com dois leitores, a primeira divergência
 * entre tela e papel seria **invisível** — e é exatamente o `D-5` e o `D-6` da planilha, onde o
 * ESPELHO e a IMPRESSÃO liam linhas diferentes do mesmo dado e **ninguém via**, até a inspeção da
 * CAC contar 11.918 erros.
 *
 * > *"Toda regra de cálculo nasce em `lib/dominio/dsa/` como função PURA […]. Coluna derivada:
 * > `GENERATED ALWAYS` ou VIEW. **Nunca uma segunda fonte de verdade.**"*
 * > — `CLAUDE.md`, restrição `R-1` da spec 013 e convenções de banco
 *
 * ⚠️ **ELE É A FRONTEIRA, E NÃO TEM REGRA DENTRO.** Quem monta a grade é `montarSemana()`, quem
 * deriva o relógio é `relogioDaSemana()`, quem resolve a vigência é `vigenteEm()`, quem monta o
 * nome é `nomeParaDsa()`. Aqui só há `select`, mapa e `Promise.all`. O irmão `consulta.ts` declara
 * as colunas e converte linha → tipo, **sem I/O** — é por isso que ele continua testável sem banco
 * e este arquivo não.
 *
 * ⚠️ **UMA RODADA DE `Promise.all`, E NENHUM `await` DENTRO DE LAÇO.** A única exceção é o catálogo
 * de horários, que **depende** de qual vigência venceu: ele é um `await` a mais, **fora de laço**, e
 * só acontece quando a vigência aponta para uma configuração. Medido em 05/10/2026: **nenhuma** das
 * vigências reais aponta, então hoje esse caminho não roda.
 *
 * ⚠️ **DESDE A SPEC 015 A LEITURA TEM DUAS METADES** (R-2): `lerPeriodoDoDsa` faz as consultas com a
 * janela de um período inteiro, e `montarSemanaDoDsa` recorta dele a semana e monta a grade. A tela e
 * o papel continuam chamando `lerSemanaDoDsa`, que é as duas metades com a janela de uma semana; a
 * planilha de contingência lê o ano uma vez e monta cada semana pela MESMA função. Não há segunda
 * montagem — e um invariante (`tests/invariantes/leitura-do-periodo.test.ts`) prova, semana a semana,
 * que a semana recortada do período é a semana lida sozinha.
 *
 * ⚠️ **E TODA LISTA VEM EM PÁGINAS ATÉ ACABAR** (`DP-5`, `lib/supabase/paginacao.ts`), com ordem total
 * — a que a consulta já tinha, mais o `codigo` (ou outra chave única) de desempate. Medido em
 * 09/10/2026: com 1.114 TA numa turma, o teto de 1.000 linhas fazia o rodapé e o painel dizerem 1.004
 * e o nº do DSA errar em 3 a 4 semanas — sem erro nenhum na tela. (O nº do DSA virou a semana do curso
 * em 17/10/2026, spec 016, e não lê mais lançamento; a CH continua dependendo de ler tudo.)
 */
import { STATUS_DE_AVALIACAO_VIVA } from "@/lib/dominio/avaliacao-viva";
import {
  escalaDeLinhas,
  ordenarPorAntiguidade,
  type EscalaDeAntiguidade,
} from "@/lib/dominio/antiguidade";
import {
  detectarConflitos,
  type MarcaDeConflito,
  type OcupacaoDeTa,
  type OcupacaoPropria,
} from "@/lib/dominio/dsa/conflitos";
import {
  categoriaPeloTipo,
  tiposOferecidos,
  type TipoDeAtividade,
} from "@/lib/dominio/categoria-pelo-tipo";
import { rotuloDoTipo } from "@/lib/dominio/atividades/grupos";
import { montarSemana, type FatoDaSemana, type Semana } from "@/lib/dominio/dsa/grade";
import {
  instrumentosOferecidos,
  type InstrumentoOferecido,
} from "@/lib/dominio/dsa/instrumento-da-prova";
import { idDoLancamento } from "@/lib/dominio/dsa/posicao-herdada";
import type {
  AtribuicaoPorDisciplina,
  AtribuicaoPorUnidade,
} from "@/lib/dominio/dsa/pre-preenchimento";
import { rotuloDaSessaoDeAplicacao } from "@/lib/dominio/dsa/sessao-de-aplicacao";
import { relogioDaSemana, type Relogio } from "@/lib/dominio/dsa/horario-do-bloco";
import type { ExecucaoDaDisciplina, TecnicaDoCatalogo } from "@/lib/dominio/dsa/impressao";
import {
  conteudoDaAtividade,
  conteudoDaAvaliacao,
  tecnicaDaVistaDeProva,
} from "@/lib/dominio/dsa/rotulos";
import type { ResponsavelDoCurso } from "@/lib/dominio/dsa/assinaturas";
import { nomeParaDsa, type InstrutorParaExibir } from "@/lib/dominio/nome-instrutor";
import { emOrdemNaturalDoCodigo } from "@/lib/dominio/ordem-natural";
import { dataParaLeitura } from "@/lib/formato/data";
import { contagemNaPrimeira, lerTodasAsPaginas } from "@/lib/supabase/paginacao";
import type { criarClienteDeServidor } from "@/lib/supabase/server";

import {
  avaliacoesAteASemana,
  ofertaDaDisciplina,
  rotuloDoItem,
  type ItemOferecido,
  type ItemParaOferta,
} from "@/lib/dominio/dsa/itens-da-disciplina";
import { naturezaPeloTipo } from "@/lib/dominio/avaliacoes/quadro-da-turma";
import { linhasComAbrangencia } from "@/lib/calendario/abrangencia";
import { feriadosDaTurma, tipoDaLinha } from "@/lib/dominio/calendario";
import type { NaturezaDaAvaliacao } from "@/lib/dominio/avaliacoes/situacao";
import {
  COLUNAS_DA_OCUPACAO,
  COLUNAS_DA_VIGENCIA,
  COLUNAS_DO_CATALOGO,
  COLUNAS_DO_FERIADO,
  COLUNAS_DO_REGIME_DA_TURMA,
  COLUNAS_DO_REGIME_NOMEADO,
  diasDaTela,
  fatoDaOcupacao,
  feriadoDoBanco,
  regimeDaTurmaComoVigencia,
  regimeParaRelogio,
  retratoDaSemanaComoVigencia,
  tempoDoCatalogo,
  unidadesDaTurma,
  vigenciaDoBanco,
  type ConteudoDoFato,
  type LinhaDaOcupacao,
  type LinhaDeFeriado,
  type LinhaDeVigencia,
  type LinhaDoCatalogo,
  type LinhaDoRegimeDaSemana,
  type LinhaDoRegimeDaTurma,
  type LinhaDoRegimeNomeado,
  type OcupacaoAcumulada,
  type VigenciaComCatalogo,
} from "./consulta";
import type { HabilitacaoAtiva } from "@/lib/dominio/dsa/instrutores-da-aula";
import { regimeDaSemana, type FonteDoRegime } from "@/lib/dominio/dsa/regime-da-semana";
import { semanaIsoDe } from "@/lib/dominio/carga-semanal";
import { vigenteDoCursoEm } from "@/lib/dominio/vigencia-de-regime";

/** O cliente de servidor, como a rota o cria. Tipo emprestado para não reimplementá-lo. */
type ClienteDeServidor = Awaited<ReturnType<typeof criarClienteDeServidor>>;

/** Uma unidade de ensino oferecida à turma, com a CH prevista, a lançada e a restante (`P-3`). */
/** Um tipo de atividade oferecido, com a categoria que ele dá (spec 014, FR-011). */
export type TipoOferecido = {
  readonly id: string;
  readonly valor: string;
  /**
   * RA-1 (Bloco 18, FR-001.2): o nome do tipo NA TELA — o rótulo do catálogo (`rotulo_exibicao`), senão o valor. O
   * valor continua a chave que o gatilho, a sincronização e o ETL casam (decisão 4: «Atividade Extracurricular» é o
   * valor, «Atividade Extraclasse» o rótulo).
   */
  readonly rotulo: string;
  readonly categoria: string;
};

export type UnidadeLida = {
  readonly id: string;
  readonly disciplinaId: string;
  readonly disciplinaCodigo: string;
  readonly numero: number;
  readonly topico: string;
  readonly prevista: number;
  /** Lançada pela turma inteira, sem data — o número do formulário. */
  readonly lancada: number;
  readonly restante: number;
  /** Lançada até o fim da semana aberta — o número da cascata do painel de situação. */
  readonly lancadaAteASemana: number;
  /** `unidades_ensino.tecnica_ensino_sugerida`, ou a da disciplina — o palpite da T/E (FR-012.2). */
  readonly tecnicaSugerida: string | null;
  /**
   * Spec 014, FR-034 (PEND-E8-1): a avaliação prevista e lançada NA UE, até a semana — a prova e a vista que o
   * currículo computa nela. Sem item na UE, as duas ficam em zero.
   */
  readonly prova: { readonly prevista: number; readonly lancada: number };
  readonly vista: { readonly prevista: number; readonly lancada: number };
};

/**
 * Uma disciplina da turma, para o formulário de lançamento.
 *
 * ⚠️ **ATÉ 08/10/2026 ESTE TIPO ERA SÓ DA DISCIPLINA ISENTA DE UE** (`Q-1`), a única em que a aula
 * podia ser lançada sem unidade. A `D-DSA-1` abriu o caminho para **qualquer** disciplina, e o
 * formulário passou a pedir a disciplina **antes** da unidade (item 1 do comando de correções).
 */
export type DisciplinaLida = {
  readonly id: string;
  readonly codigo: string;
  readonly nome: string;
};

/**
 * Uma avaliação da turma que pode receber a VISTA DE PROVA (`RF-AVAL-05`, `RN-AVAL-02`).
 *
 * ⚠️ **ELA NÃO É DA SEMANA**: a vista costuma cair dias depois da aplicação, e muitas vezes em outra
 * semana. Por isso a leitura é da turma inteira, e não da janela da grade.
 */
export type AvaliacaoParaVista = {
  readonly id: string;
  readonly disciplinaId: string;
  readonly tipo: string;
  /** `aaaa-mm-dd`. */
  readonly aplicadaEm: string | null;
  readonly titulo: string | null;
  /** Os números das sessões de vista ATIVAS (spec 014, FR-040). */
  readonly sessoes: readonly number[];
  /**
   * Os números das SESSÕES DE APLICAÇÃO ativas (2, 3…; `RN-AV-12`, 16/10/2026) — a mesma prova serve ao
   * «Dia de aplicação» do formulário, que abre a seguinte (`numeroDaProximaSessao`).
   */
  readonly sessoesDeAplicacao: readonly number[];
  /** O item do currículo que ela cumpre; nulo = sem item. */
  readonly itemId: string | null;
  /** O número da sessão que um lançamento novo abre — o seguinte ao maior ativo. */
  readonly proximaSessao: number;
  /** O rótulo da vista, com a avaliação do currículo quando ligada (`ofertaDaDisciplina`). */
  readonly rotulo: string;
};

/** Uma avaliação do currículo oferecida ao formulário, por disciplina (spec 014, FR-032). */
export type AvaliacaoDoCurriculoOferecida = ItemOferecido & { readonly disciplinaId: string };

/**
 * Spec 023 (Bloco 8, FR-001): a linha do calendário de dia inteiro que alcança a turma na semana — o que a faixa de
 * paradas mostra com *Desfazer*. Ela NÃO entra nas `paradas` do domínio: a grade e o papel já a mostram como dia
 * bloqueado, e o papel não muda (FR-017).
 */
export type FeriadoNaFaixa = {
  readonly codigo: string;
  readonly data: string;
  readonly descricao: string;
  /** A sigla do tipo (`tipoDaLinha`), ou `null` quando não informado. */
  readonly tipo: string | null;
  /** O tipo está na coluna, e não só no prefixo do nome (spec 044, item 2). */
  readonly tipoGravado: boolean;
  /** `true` quando a linha é de turmas escolhidas (não de todas). */
  readonly restrito: boolean;
  /** Quantas turmas escolhidas (0 = todas). */
  readonly turmasEscolhidas: number;
};

export type SemanaDoDsa = {
  /** Spec 023: os feriados de dia inteiro da semana, para a faixa de paradas. */
  readonly feriadosNaFaixa: readonly FeriadoNaFaixa[];
  readonly semana: Semana;
  readonly relogio: Relogio | null;
  readonly dias: readonly string[];
  readonly sabadoAberto: boolean;
  /** As datas desta semana que têm lançamento — insumo do `?sabado=`. */
  readonly datasComLancamento: readonly string[];
  readonly cursoCodigo: string | null;
  /** `curriculos.duracao_semanas` do currículo DA TURMA (spec 021, RC-1; era `cursos.duracao_semanas`) — o T da semana do curso (D-COR-1, Q-1; spec 016, FR-009.3). */
  readonly duracaoSemanasDoCurso: number | null;
  readonly cursoPorCompetencias: boolean;
  readonly unidades: readonly UnidadeLida[];
  /**
   * As atribuições da turma, em antiguidade — os dois primeiros degraus da sugestão de instrutor
   * (`preencherLancamento`, FR-012.2 da spec 016).
   */
  readonly atribuicoesPorUe: readonly AtribuicaoPorUnidade[];
  readonly atribuicoesPorDisciplina: readonly AtribuicaoPorDisciplina[];
  /** RD-1 (Bloco 11): as habilitações ativas — a lista de quem ministra a aula sai daqui, pela disciplina. */
  readonly habilitacoes: readonly HabilitacaoAtiva[];
  /** RD-3 (Bloco 11): o regime de tempos desta semana, de onde ele vem, e as opções do relógio. */
  readonly regimeDaSemana: {
    readonly fonte: FonteDoRegime;
    /** Nulo = o regime do curso. */
    readonly regimeId: string | null;
    readonly nome: string;
    readonly tempos: number | null;
  };
  readonly regimesOferecidos: readonly {
    readonly id: string | null;
    readonly nome: string;
    readonly tempos: number | null;
  }[];
  /** A semana tem lançamento SALVO da turma (D-11) — com a trilha, decide se o relógio ainda muda. */
  readonly temLancamentoSalvo: boolean;
  /**
   * As listas que a leitura não conseguiu ler (FR-012.1 da spec 016; `RN-DEG-01`): a tela as diz, em vez
   * de mostrar o vazio como se não houvesse dado.
   */
  readonly errosDeLeitura: readonly { readonly lista: string; readonly mensagem: string }[];
  /** As disciplinas ATIVAS do curso da turma — a segunda escolha do formulário, depois do tipo. */
  readonly disciplinas: readonly DisciplinaLida[];
  readonly avaliacoesParaVista: readonly AvaliacaoParaVista[];
  /** As avaliações do currículo de cada disciplina — a oferta do formulário (FR-032, `ofertaDaDisciplina`). */
  readonly avaliacoesDoCurriculo: readonly AvaliacaoDoCurriculoOferecida[];
  /** Spec 014, FR-057: *"X de Y avaliações aplicadas"* por disciplina, da mesma oferta (prova e trabalho). */
  readonly avaliacoesPorDisciplina: readonly {
    readonly disciplinaId: string;
    readonly aplicadas: number;
    readonly previstas: number;
    /** Avaliações lançadas SEM item do currículo até a semana: não somem da conta (14/10/2026). */
    readonly semItem: number;
  }[];
  readonly instrutores: readonly InstrutorParaExibir[];
  readonly escala: EscalaDeAntiguidade;
  /** Os nomes das técnicas, para o seletor. */
  readonly tecnicas: readonly string[];
  /** As técnicas **com a sigla** dos `metadados` — o que a coluna T/E do papel usa (`T040`). */
  readonly tecnicasComSigla: readonly TecnicaDoCatalogo[];
  readonly tiposDeAvaliacao: readonly string[];
  /**
   * Os instrumentos da prova SEM item do currículo (A2 do desenho de 15/10/2026): os ativos de
   * `instrumentos_avaliacao`, menos a OD — por `instrumentosOferecidos`, a mesma função que a Server Action usa.
   */
  readonly instrumentos: readonly InstrumentoOferecido[];
  /**
   * Os TIPOS de atividade que o formulário oferece (spec 014, FR-011): ativos e com categoria, pela
   * mesma regra do banco (`categoriaPeloTipo`). A categoria vem do tipo, nunca o contrário.
   */
  readonly subtipos: readonly TipoOferecido[];
  /**
   * Os fatos que são **Estudo Individual**, por `id`.
   *
   * ⚠️ **ELE EXISTE PORQUE `FatoDaSemana` NÃO CARREGA A `categoria_normativa`** — ela é de
   * gravação, e o fato é de exibição. Sem este conjunto, o papel imprimiria o EI **duas vezes**:
   * como linha comum e como a linha fixa do pé do dia. Adivinhá-lo pelo subtipo seria inventar,
   * porque o subtipo é lista administrável.
   */
  readonly idsDeEstudoIndividual: ReadonlySet<string>;
  /**
   * As marcas de conflito, por `fatoId` — **já prontas** (`RN-CONF-01`, `Q-17`).
   *
   * ⚠️ **O CONFLITO É CALCULADO EM MEMÓRIA, SEM TABELA DE CONFLITOS**, e o dado alheio **não** chega
   * aqui: `public.conflitos_da_semana` é `SECURITY DEFINER` e devolve **só** a ocupação (data, TA,
   * instrutor, fiscal, sala) das outras turmas — sem `turma_id` e sem `fato_id`. É o desenho da
   * `Q-17`: o Operador de alcance restrito **vê que há conflito** sem ler o DSA de um curso que não
   * alcança.
   */
  readonly marcasDeConflito: ReadonlyMap<string, MarcaDeConflito>;
  /**
   * A ocupação da turma **de qualquer data até o fim da semana aberta** — o insumo do acumulado.
   *
   * ⚠️ **ELA NÃO É A OCUPAÇÃO DA SEMANA, e a diferença é a `RN-CRONOS-03`:** a CH acumulada é a de
   * **todo** o período até o corte, e a semana aberta é só a janela que se desenha. Reaproveitar a
   * leitura da semana daria um acumulado que recomeça do zero a cada navegação.
   */
  readonly ocupacaoAcumulada: readonly OcupacaoAcumulada[];
};

/**
 * O dado CRU de um período, tal como as consultas o devolvem — sem regra nenhuma (R-2 da spec 015).
 *
 * ⚠️ **AS LISTAS FICAM `unknown[]` DE PROPÓSITO**: o molde de cada linha continua onde sempre esteve,
 * na montagem. Tipá-las aqui seria reescrever a leitura, e esta refatoração não muda comportamento.
 */
export type DadosDoPeriodo = {
  readonly ocupacao: readonly unknown[];
  readonly aulas: readonly unknown[];
  readonly avaliacoes: readonly unknown[];
  readonly atividades: readonly unknown[];
  readonly vigencias: readonly unknown[];
  readonly feriados: readonly unknown[];
  /** Spec 014: os dias parados (da turma e globais) e os TR bloqueantes do período. */
  readonly diasParados?: readonly unknown[];
  readonly trsBloqueantes?: readonly unknown[];
  readonly turmaId?: string;
  readonly curso: unknown;
  readonly disciplinas: readonly unknown[];
  readonly ueExecucao: readonly unknown[];
  readonly listas: readonly unknown[];
  readonly atribuicoes: readonly unknown[];
  readonly atribuicoesPorDisciplina: readonly unknown[];
  readonly instrutores: readonly unknown[];
  readonly acumulada: readonly unknown[];
  /**
   * `PEND-016-5` (spec 017): os fatos de CHD que NÃO ocupam TA na grade — o lançamento sem `ta_inicial` e o TA fora
   * do DSA (D-COR-3) —, de `vw_chd_por_fato` com `sem_posicao`, `data <= ate`. Disjuntos de `acumulada`, que só tem
   * `ta_inicial` preenchido (medido na definição de `vw_ocupacao_ta`, 19/10/2026).
   */
  readonly semPosicao?: readonly unknown[];
  readonly paraVista: readonly unknown[];
  readonly curriculo: readonly unknown[];
  readonly aulasPorUe: readonly unknown[];
  /** `horarios_tempos_aula` de TODA configuração que alguma vigência do curso aponta. */
  readonly catalogo: readonly unknown[];
  /**
   * Spec 018 (Bloco 3): o regime nomeado que a turma escolheu, ou `null` (o regime vigente do curso, como antes).
   * Opcional para as montagens de teste, que não o têm.
   */
  readonly regimeDaTurma?: unknown;
  /** RD-1 (Bloco 11): as habilitações ativas nas disciplinas do curso. Opcional para as montagens de teste. */
  readonly habilitacoes?: readonly unknown[];
  /** RD-3 (Bloco 11): as linhas de `dsa_regime_da_semana`, as vigências «desde» e os regimes nomeados do curso. */
  readonly regimesDasSemanas?: readonly unknown[];
  readonly vigenciasDoRegime?: readonly unknown[];
  readonly regimesDoCurso?: readonly unknown[];
  /** Vazio quando não se pediu (`comConflitos: false`) — a grade sai sem marca, como no erro. */
  readonly conflitos: readonly unknown[];
  /** Spec 014: as sessões de vista ativas da turma no período (FR-040) e os itens do currículo do curso. */
  readonly sessoes?: readonly unknown[];
  /** `RN-AV-12` (16/10/2026): as SESSÕES DE APLICAÇÃO ativas (2ª em diante) da turma no período. */
  readonly sessoesDeAplicacao?: readonly unknown[];
  readonly itensDoCurriculo?: readonly unknown[];
  /**
   * As consultas que falharam, pelo nome da lista. ⚠️ **A TELA IGNORA, COMO SEMPRE IGNOROU** — consulta
   * que falha vira lista vazia e a tela degrada (`RN-DEG-01`). Quem precisa recusar, como a planilha
   * (`FR-006` da spec 015), olha aqui.
   *
   * ⚠️ **HAVIA UM ERRO QUE ACONTECIA SEMPRE, medido em 09/10/2026 ao expor esta lista, e consertado em
   * 18/10/2026** (spec 016, FR-012.1): a consulta das atribuições por UE pedia
   * `turma_disciplina_unidade.turma_id`, coluna que **não existe** (a tabela se liga à turma por
   * `turma_disciplina_id`). Entrou assim em 07/10/2026 (`9c62669`) e falhou calada até aqui — era por isso
   * que a tela nunca sugeria instrutor por UE. Desde então a lista chega à tela (`errosDeLeitura`).
   */
  readonly erros: readonly { readonly lista: string; readonly mensagem: string }[];
};

/** A lista lida, ou vazia — e a mensagem guardada, quando falhou. */
function listaOuVazia(
  resposta: {
    readonly data: unknown[] | null;
    readonly error: { readonly message: string } | null;
  },
  erros: { lista: string; mensagem: string }[],
  lista: string,
): readonly unknown[] {
  if (resposta.error) erros.push({ lista, mensagem: resposta.error.message });
  return resposta.data ?? [];
}

/**
 * Lê um período inteiro numa rodada — as mesmas consultas que a semana sempre fez, com a janela do
 * período (`de..ate` nas da semana, `≤ ate` nas acumuladas), e TODA lista em páginas até acabar
 * (`DP-5`). O catálogo de horários é a única leitura dependente: ele precisa saber quais
 * configurações as vigências apontam, e por isso vem numa segunda ida, fora de laço.
 *
 * ⚠️ **A JANELA DA CONSULTA DA SEMANA É SEMPRE OS SEIS DIAS, com o sábado incluído** — quem chama por
 * `lerSemanaDoDsa` não depende de `?sabado=`: é justamente lendo o sábado que se descobre se há
 * lançamento nele, e, se houver, a coluna aparece mesmo sem o parâmetro (`Q-4`).
 */
export async function lerPeriodoDoDsa(
  supabase: ClienteDeServidor,
  entrada: {
    readonly turmaId: string;
    readonly cursoId: string;
    readonly de: string;
    readonly ate: string;
    readonly comConflitos: boolean;
    /**
     * Spec 024 (RP-0): a TELA do DSA vê o rascunho por cima do salvo (a grade e o conteúdo dos cartões); o papel, a
     * planilha e toda conta veem só o salvo (RP-8). Ausente = só o salvo.
     */
    readonly comRascunho?: boolean;
  },
): Promise<DadosDoPeriodo> {
  const { turmaId, cursoId, de, ate } = entrada;
  const comRascunho = entrada.comRascunho === true;

  const [
    ocupacaoRes,
    aulasRes,
    avaliacoesRes,
    atividadesRes,
    vigenciasRes,
    feriadosRes,
    cursoRes,
    discRes,
    ueExecRes,
    listasRes,
    atribRes,
    instrRes,
    acumuladaRes,
    paraVistaRes,
    curriculoRes,
    aulasPorUeRes,
    conflitosRes,
    diasParadosRes,
    trsBloqueantesRes,
    sessoesRes,
    itensRes,
    sessoesDeAplicacaoRes,
    atribDiscRes,
    semPosicaoRes,
    regimeDaTurmaRes,
    habilitacoesRes,
    regimesDasSemanasRes,
    vigenciasDoRegimeRes,
    regimesDoCursoRes,
  ] = await Promise.all([
    /*
     * ⚠️ `turma_id is null` entra: é a atividade GLOBAL, que vale para toda turma (`V-7`).
     * ⚠️ **`sessao_id` FECHA A ORDEM TOTAL** (`DP-5`): duas sessões da MESMA prova no mesmo dia — de vista ou de
     *    aplicação (`RN-AV-12`) — têm a mesma data, o mesmo `fato_id` e a mesma origem, e sem o desempate a página
     *    seguinte podia repetir uma e pular a outra.
     */
    lerTodasAsPaginas((f) =>
      supabase
        /* Spec 024 (RP-0): a tela lê a grade com o rascunho por cima; o papel e a planilha, só o salvo. */
        .from(comRascunho ? "vw_ocupacao_do_dsa" : "vw_ocupacao_ta")
        .select(
          comRascunho ? `${COLUNAS_DA_OCUPACAO}, rascunho` : COLUNAS_DA_OCUPACAO,
          contagemNaPrimeira(f),
        )
        .or(`turma_id.eq.${turmaId},turma_id.is.null`)
        .gte("data", de)
        .lte("data", ate)
        .order("data")
        .order("fato_id")
        .order("origem")
        .order("sessao_id", { nullsFirst: true })
        .range(f.de, f.ate),
    ),
    lerTodasAsPaginas((f) =>
      supabase
        .from("registros_aula")
        .select(
          "id, codigo, criado_em, data, ta_inicial, tempos_consumidos, conteudo_resumo, metodologia, status, unidade_ensino_id, disciplina_id, outros_instrutores, instrutores_adicionais",
          contagemNaPrimeira(f),
        )
        .eq("turma_id", turmaId)
        .eq("status", "ativo")
        .in("salvo", comRascunho ? [true, false] : [true])
        .gte("data", de)
        .lte("data", ate)
        .order("codigo")
        .range(f.de, f.ate),
    ),
    lerTodasAsPaginas((f) =>
      supabase
        .from("avaliacoes")
        .select(
          "id, codigo, criado_em, data_avaliacao, ta_inicial, tipo_avaliacao, conteudo_resumo, metodologia, nome_fiscal_externo, status, avaliacao_curriculo_id, instrumento_id, ues_abordadas, outros_instrutores",
          contagemNaPrimeira(f),
        )
        .eq("turma_id", turmaId)
        .in("status", [...STATUS_DE_AVALIACAO_VIVA])
        .in("salvo", comRascunho ? [true, false] : [true])
        /*
         * ⚠️ Spec 014, FR-040: a vista é SESSÃO, e uma sessão da semana pode ser de prova aplicada semanas antes.
         *    Toda avaliação viva até o fim do período (a vista nunca vem antes da aplicação); a montagem recorta.
         */
        .lte("data_avaliacao", ate)
        .order("codigo")
        .range(f.de, f.ate),
    ),
    lerTodasAsPaginas((f) =>
      supabase
        .from("atividades_nao_letivas")
        .select(
          "id, codigo, criado_em, data, ta_inicial, categoria_normativa, subtipo, descricao, responsavel_externo, status, turma_id, disciplina_id, bloqueia_aula, outros_instrutores, tipo_atividade_id, conta_como, responsavel_externo_om, atividade_prevista_id, apoinst_id, apoinst_evento_id",
          contagemNaPrimeira(f),
        )
        .or(`turma_id.eq.${turmaId},turma_id.is.null`)
        .eq("status", "ativo")
        .in("salvo", comRascunho ? [true, false] : [true])
        .gte("data", de)
        .lte("data", ate)
        .order("codigo")
        .range(f.de, f.ate),
    ),
    /*
     * ⚠️ TODAS as vigências do curso, e quem escolhe é `vigenteEm` na DATA DA SEMANA
     * (`RN-2027-09`) — ver a nota de `consulta.ts` sobre por que não é a função do banco.
     */
    lerTodasAsPaginas((f) =>
      supabase
        .from("curso_regime_historico")
        .select(COLUNAS_DA_VIGENCIA, contagemNaPrimeira(f))
        .eq("curso_id", cursoId)
        .eq("status", "ativo")
        .order("codigo")
        .range(f.de, f.ate),
    ),
    /*
     * ⚠️ **SÓ O FERIADO ATIVO** (regra 4: exclusão é lógica). Medido em 06/10/2026: um dia
     * inativado no calendário continuava bloqueando a grade e o papel, porque esta leitura não
     * olhava o `status` — e nada na tela dizia por quê.
     */
    lerTodasAsPaginas((f) =>
      supabase
        .from("feriados")
        .select(COLUNAS_DO_FERIADO, contagemNaPrimeira(f))
        .eq("status", "ativo")
        .gte("data", de)
        .lte("data", ate)
        .order("codigo")
        .range(f.de, f.ate),
    ),
    /* Spec 021 (Bloco 6, RC-1): o modelo e a duração são do currículo DA TURMA; a sigla, do curso. */
    supabase
      .from("turmas")
      .select(
        "curriculo_id, curso:cursos!turmas_curso_id_fkey(codigo), curriculo:curriculos!turmas_curriculo_do_proprio_curso_fk(curriculo_modelo, duracao_semanas)",
      )
      .eq("id", turmaId)
      .maybeSingle(),
    lerTodasAsPaginas((f) =>
      supabase
        .from("disciplinas")
        .select(
          "id, cod_disciplina, nome_disciplina, sem_unidades_ensino, status, tecnica_ensino_sugerida, curriculo_id",
          contagemNaPrimeira(f),
        )
        .eq("curso_id", cursoId)
        /* Só a ordem de ENTRADA (e a estabilidade da paginação): a ordem do campo «Disciplina» sai de
           `emOrdemNaturalDoCodigo`, mais abaixo (Bloco 21, TC-012). */
        .order("cod_disciplina", { ascending: true })
        .order("codigo")
        .range(f.de, f.ate),
    ),
    lerTodasAsPaginas((f) =>
      supabase
        .from("vw_unidades_ensino_execucao")
        .select(
          "unidade_ensino_id, disciplina_id, numero_ue, topico, ch_prevista_tempos, ta_executados, ta_saldo, turma_id",
          contagemNaPrimeira(f),
        )
        .eq("turma_id", turmaId)
        .order("unidade_ensino_id")
        .range(f.de, f.ate),
    ),
    lerTodasAsPaginas((f) =>
      supabase
        .from("config_listas")
        .select("id, lista, valor, rotulo_exibicao, ordem, ativo, metadados", contagemNaPrimeira(f))
        .in("lista", [
          "metodologias",
          "tipos_avaliacao",
          "tipos_atividade",
          "escala_antiguidade",
          /* A2 (16/10/2026): o instrumento da prova sem item do currículo. */
          "instrumentos_avaliacao",
          /* Spec 023: as siglas do tipo da linha do calendário (a faixa de paradas lê o prefixo do nome). */
          "tipos_parada",
        ])
        .eq("ativo", true)
        .order("ordem")
        .order("id")
        .range(f.de, f.ate),
    ),
    lerTodasAsPaginas((f) =>
      supabase
        /*
         * ⚠️ **PELA LINHA DA TURMA, E SÓ A ATIVA** (FR-012.1 da spec 016): a tabela se liga à turma por
         *    `turma_disciplina_id`, e a consulta antiga filtrava por um `turma_id` que ela não tem — falhava
         *    sempre, e a lista chegava vazia. A mesma consulta da planilha de contingência.
         * ⚠️ **"ATIVA" VALE PARA AS DUAS PONTAS** (dúvida 2 da conferência do PR #68, Bernardo Villas Boas,
         *    18/10/2026): a atribuição ativa numa linha de turma já inativa não sugere ninguém. Medido na cópia
         *    `remoto-20261017-005738.sql`: 2 linhas nessa situação. O mesmo filtro na consulta abaixo.
         */
        .from("turma_disciplina_unidade")
        .select(
          "unidade_ensino_id, instrutor_id, turma_disciplina!inner(turma_id)",
          contagemNaPrimeira(f),
        )
        .eq("turma_disciplina.turma_id", turmaId)
        .eq("turma_disciplina.status", "ativo")
        .eq("status", "ativo")
        .order("codigo")
        .range(f.de, f.ate),
    ),
    /*
     * ⚠️ **A LEITURA VEM DE `vw_instrutores` E PEDE `ordem_antiguidade` AO BANCO** (`SC-002.1`,
     * `RN-ANT-01`, *Risco: Alto*). A guarda é **ampla de propósito** (gotcha 12): ela cobra a ordem
     * de **toda** leitura de lista de instrutor, mesmo quando a tela só monta um mapa de nomes.
     */
    lerTodasAsPaginas((f) =>
      supabase
        .from("vw_instrutores")
        .select(
          "id, codigo, posto_graduacao, esp_hab_obs, nome_completo, nome_guerra, ordem_antiguidade, status",
          contagemNaPrimeira(f),
        )
        .order("ordem_antiguidade")
        .order("codigo")
        .range(f.de, f.ate),
    ),
    /*
     * ⚠️ **A OCUPAÇÃO ACUMULADA — `data <= ate`, SEM piso** (`RN-CRONOS-03`, `RF-DSA-05`). Ela entra
     * na MESMA rodada de `Promise.all`: é independente das outras doze, e em sequência seria uma
     * ida a mais ao banco por abertura de tela.
     * ⚠️ **E ela NÃO filtra por `hoje`** — é a decisão da `Q-2`: o único corte é o da semana
     * selecionada, e o lançamento futuro **conta**, marcado.
     * ⚠️ **E É A LISTA QUE O TETO DE 1.000 CORTAVA PRIMEIRO** — ela cresce com a turma inteira (`DP-5`).
     */
    lerTodasAsPaginas((f) =>
      supabase
        .from("vw_ocupacao_ta")
        /* `origem` e `sessao_id` dão o id do LANÇAMENTO (`idDoLancamento`), o mesmo das marcas de conflito. */
        .select(
          "fato_id, origem, sessao_id, data, disciplina_id, tempos_consumidos",
          contagemNaPrimeira(f),
        )
        .eq("turma_id", turmaId)
        .lte("data", ate)
        .order("data")
        .order("fato_id")
        .order("origem")
        .order("sessao_id", { nullsFirst: true })
        .range(f.de, f.ate),
    ),
    /* As avaliações da turma inteira, para o tipo «Vista de prova» do formulário (item 1). */
    lerTodasAsPaginas((f) =>
      supabase
        .from("avaliacoes")
        /*
         * `RN-AV-12` (16/10/2026): as SESSÕES DE APLICAÇÃO vêm junto — o número da próxima, e o TA delas na prova da
         * UE. ⚠️ A tabela tem DUAS FKs para `avaliacoes` (a prova e a trilha de «juntar»): o embutido nomeia a da prova.
         */
        .select(
          "id, salvo, disciplina_id, tipo_avaliacao, data_avaliacao, conteudo_resumo, avaliacao_curriculo_id, tempos_consumidos, vistas_de_avaliacao(numero, status, data, tempos_consumidos, salvo, rascunho_de), sessoes_de_aplicacao!sessoes_de_aplicacao_avaliacao_id_fkey(numero, status, data, tempos_consumidos, salvo, rascunho_de)",
          contagemNaPrimeira(f),
        )
        .eq("turma_id", turmaId)
        .in("status", [...STATUS_DE_AVALIACAO_VIVA])
        /*
         * Spec 024: a TELA oferece para a vista e a sessão a prova salva E a nova em rascunho — lançar a prova e a vista
         * na mesma semana, antes do «Salvar», é o uso normal (RP-0); o papel e a planilha, só a salva. Sombra de edição
         * (`rascunho_de`) fica de fora: ela repetiria a prova. ⚠️ A CONTAGEM da situação por UE soma só o salvo (RP-8),
         * abaixo, em `vivasPorItem`; as sessões embutidas trazem `salvo` e `rascunho_de` para isso.
         */
        .in("salvo", comRascunho ? [true, false] : [true])
        .is("rascunho_de", null)
        .order("data_avaliacao")
        .order("codigo")
        .range(f.de, f.ate),
    ),
    /*
     * ⚠️ **AS UNIDADES PARTEM DO CURRÍCULO DO CURSO** — a view de execução, filtrada pela turma,
     * descartava a UE que a turma ainda não deu (ver `unidadesDaTurma`).
     */
    lerTodasAsPaginas((f) =>
      supabase
        .from("unidades_ensino")
        .select(
          "id, disciplina_id, numero_ue, topico, ch_prevista_tempos, tecnica_ensino_sugerida",
          contagemNaPrimeira(f),
        )
        .eq("curso_id", cursoId)
        .eq("status", "ativo")
        .order("numero_ue", { ascending: true })
        .order("codigo")
        .range(f.de, f.ate),
    ),
    /*
     * As aulas da turma com UE, até o fim da semana aberta — o corte da cascata do painel (item 3).
     * ⚠️ A `data` vem junto desde a spec 015: é por ela que a montagem recorta o período à semana.
     */
    lerTodasAsPaginas((f) =>
      supabase
        .from("registros_aula")
        .select("unidade_ensino_id, tempos_consumidos, data", contagemNaPrimeira(f))
        .eq("turma_id", turmaId)
        .eq("status", "ativo")
        /* Spec 024 (RP-8): a situação por UE conta só o salvo. */
        .eq("salvo", true)
        .not("unidade_ensino_id", "is", null)
        .lte("data", ate)
        .order("codigo")
        .range(f.de, f.ate),
    ),
    /*
     * ⚠️ **O CONFLITO ENTRE TURMAS VEM DO BANCO, pela função com porteiro** (`Q-17`, `T093`). Ela é
     * `SECURITY DEFINER` porque a RLS **esconderia** a turma alheia — e é justamente a existência da
     * sobreposição que precisa ser vista. O que ela **não** devolve é de quem é a aula.
     *
     * ⚠️ **ERRO AQUI DEGRADA PARA «sem marcas», NUNCA PARA EXCEÇÃO** (`RN-DEG-01`): a grade continua
     * desenhada, sem a sinalização. ⚠️ **E isso é um risco DECLARADO, não esquecido:** um conflito
     * deixaria de aparecer em silêncio. Ele é aceitável porque o conflito é **sinalização e nunca
     * bloqueio** (`RN-CONF-01`) — nada depende dele para gravar —, e porque o porteiro da função
     * recusa pelas mesmas duas condições que a página já conferiu antes de chegar aqui.
     *
     * ⚠️ **Desde a spec 015 ela sai na MESMA rodada** — não depende de nada lido antes — e também em
     * páginas: ela devolve a ocupação das OUTRAS turmas, e o teto de 1.000 vale para ela igual.
     */
    entrada.comConflitos
      ? lerTodasAsPaginas((f) =>
          supabase
            .rpc(
              "conflitos_da_semana",
              { p_turma_id: turmaId, p_de: de, p_ate: ate },
              contagemNaPrimeira(f),
            )
            .order("data")
            .order("ta_inicial")
            .order("ta_final")
            .order("instrutor_id")
            .order("fiscal_id")
            .order("local")
            .range(f.de, f.ate),
        )
      : Promise.resolve({ data: [], error: null }),
    /*
     * ⚠️ **SPEC 014 (emenda D-AA-13): AS PARADAS DA SEMANA** — os dias parados da turma e os globais
     *    (`turma_id` nulo) e os TR com `bloqueia_aula`. A grade os marca; a Server Action recusa aula.
     */
    supabase
      .from("dias_parados")
      .select(
        "codigo, data, turma_id, ta_inicial, tempos, motivo, status, tipo:config_listas!dias_parados_tipo_parada_id_fkey(valor)",
      )
      .eq("status", "ativo")
      .or(`turma_id.eq.${turmaId},turma_id.is.null`)
      .gte("data", de)
      .lte("data", ate),
    supabase
      .from("atividades_nao_letivas")
      .select("codigo, data, turma_id, ta_inicial, tempos_consumidos, descricao, status")
      .eq("status", "ativo")
      .eq("salvo", true)
      .eq("bloqueia_aula", true)
      .or(`turma_id.eq.${turmaId},turma_id.is.null`)
      .gte("data", de)
      .lte("data", ate),
    /*
     * Spec 014, FR-040 e FR-043: as SESSÕES de vista da turma no período, com quem conduz de fora do cadastro (a
     * view da ocupação traz o `instrutor_id` de quem conduz, não o nome externo).
     */
    lerTodasAsPaginas((f) =>
      supabase
        .from("vistas_de_avaliacao")
        .select(
          "id, codigo, criado_em, avaliacao_id, numero, data, conduz_nome_externo, avaliacao:avaliacoes!vistas_de_avaliacao_avaliacao_id_fkey!inner(turma_id)",
          contagemNaPrimeira(f),
        )
        .eq("avaliacao.turma_id", turmaId)
        .eq("status", "ativo")
        .in("salvo", comRascunho ? [true, false] : [true])
        .gte("data", de)
        .lte("data", ate)
        .order("data")
        .order("id")
        .range(f.de, f.ate),
    ),
    /* Spec 014, FR-032: as avaliações do currículo do curso — a oferta do formulário, por disciplina. */
    lerTodasAsPaginas((f) =>
      supabase
        .from("avaliacoes_curriculo")
        .select(
          "id, disciplina_id, ordem, numero, ta_aplicacao, ta_vista, unidade_ensino_id, unidade:unidades_ensino!avaliacoes_curriculo_unidade_ensino_id_fkey(numero_ue), instrumento:config_listas!avaliacoes_curriculo_instrumento_id_fkey(valor, metadados)",
          contagemNaPrimeira(f),
        )
        .eq("curso_id", cursoId)
        .eq("status", "ativo")
        .order("disciplina_id")
        .order("ordem")
        .range(f.de, f.ate),
    ),
    /*
     * `RN-AV-12` (16/10/2026): as SESSÕES DE APLICAÇÃO (2ª em diante) da turma no período — o conteúdo de cada uma é
     * o da prova, e é por elas que a prova aplicada semanas antes entra na leitura da semana da sessão.
     */
    lerTodasAsPaginas((f) =>
      supabase
        .from("sessoes_de_aplicacao")
        .select(
          "id, codigo, criado_em, avaliacao_id, numero, data, ta_inicial, avaliacao:avaliacoes!sessoes_de_aplicacao_avaliacao_id_fkey!inner(turma_id, status)",
          contagemNaPrimeira(f),
        )
        .eq("avaliacao.turma_id", turmaId)
        /* A prova cancelada leva as sessões junto (a view também as tira): só as da prova VIVA. */
        .in("avaliacao.status", [...STATUS_DE_AVALIACAO_VIVA])
        .eq("status", "ativo")
        .in("salvo", comRascunho ? [true, false] : [true])
        .gte("data", de)
        .lte("data", ate)
        .order("data")
        .order("id")
        .range(f.de, f.ate),
    ),
    /*
     * O segundo degrau da sugestão de instrutor (FR-012.2 da spec 016; `FR-014` da spec 013): quem está
     * atribuído a cada DISCIPLINA nesta turma. A tela não lia esta tabela, e o degrau não existia.
     */
    lerTodasAsPaginas((f) =>
      supabase
        .from("turma_disciplina_instrutor")
        .select(
          "instrutor_id, turma_disciplina!inner(turma_id, disciplina_id)",
          contagemNaPrimeira(f),
        )
        .eq("turma_disciplina.turma_id", turmaId)
        .eq("turma_disciplina.status", "ativo")
        .eq("status", "ativo")
        .order("codigo")
        .range(f.de, f.ate),
    ),
    /*
     * ⚠️ **`PEND-016-5`: O ACUMULADO SOMA TAMBÉM O QUE NÃO TEM POSIÇÃO** (decisão de Bernardo Villas Boas, 19/10/2026,
     *    na conferência do PR #69; resolvida na spec 017): o lançamento histórico sem `ta_inicial` e o TA fora do DSA
     *    entram na CH executada do `/inicio`, da ficha e de `/turmas`, e a situação do DSA ficava de fora.
     * ⚠️ **`tempos > 0`**: as vistas históricas sem `ta_inicial` têm 0 TA (medido na cópia de 19/10/2026: 102) e não
     *    somam nada. A ordem não é total — linhas iguais são indistinguíveis para a soma, e a página não a muda.
     */
    lerTodasAsPaginas((f) =>
      supabase
        .from("vw_chd_por_fato")
        .select("origem, data, disciplina_id, tempos", contagemNaPrimeira(f))
        .eq("turma_id", turmaId)
        .eq("sem_posicao", true)
        .gt("tempos", 0)
        .lte("data", ate)
        .order("data")
        .order("origem")
        .order("disciplina_id")
        .order("tempos")
        .range(f.de, f.ate),
    ),
    /* Spec 018 (Bloco 3): o regime nomeado da turma, quando ela escolheu um (C-9). */
    supabase.from("turmas").select(COLUNAS_DO_REGIME_DA_TURMA).eq("id", turmaId).maybeSingle(),
    /*
     * RD-1 (Bloco 11): as habilitações ATIVAS nas disciplinas do curso — a lista de quem ministra a aula é só dos
     * habilitados na disciplina dela.
     */
    lerTodasAsPaginas((f) =>
      supabase
        .from("instrutor_disciplina")
        .select(
          "instrutor_id, disciplina_id, disciplina:disciplinas!inner(curso_id)",
          contagemNaPrimeira(f),
        )
        .eq("status", "ativo")
        .eq("disciplina.curso_id", cursoId)
        .order("disciplina_id")
        .order("instrutor_id")
        .range(f.de, f.ate),
    ),
    /* RD-3 (Bloco 11): o regime gravado ou «só esta semana» de cada semana da turma, e o «desde» dela. */
    supabase
      .from("dsa_regime_da_semana")
      .select(
        "ano, semana, origem, regime_de_horario_id, regime_tempos, ta_duracao_min, intervalo_manha_min, intervalo_tarde_min, hora_inicio_manha, hora_inicio_tarde, configuracao_horario_id, regime:regimes_de_horario(codigo, nome)",
      )
      .eq("turma_id", turmaId)
      .eq("status", "ativo"),
    supabase
      .from("turma_regime_vigencia")
      .select(`vigente_de, regime:regimes_de_horario(${COLUNAS_DO_REGIME_NOMEADO})`)
      .eq("turma_id", turmaId)
      .eq("status", "ativo")
      .order("vigente_de"),
    /* RD-3, D-12: os regimes nomeados ATIVOS do curso — as opções do relógio, ao lado do regime do curso. */
    supabase
      .from("regimes_de_horario")
      .select(`${COLUNAS_DO_REGIME_NOMEADO}, curriculo_id`)
      .eq("curso_id", cursoId)
      .eq("status", "ativo")
      .order("regime_tempos")
      .order("nome"),
  ]);

  const erros: { lista: string; mensagem: string }[] = [];
  const vigencias = listaOuVazia(vigenciasRes, erros, "vigências");
  /*
   * ⚠️ A FALHA DE LEITURA DO REGIME DA TURMA APARECE COMO ERRO DA LEITURA, e o DSA cai no regime do curso com o aviso —
   *    nunca um regime inventado (`RN-DEG-01`).
   */
  const regimeDaTurma = regimeDaTurmaRes.error
    ? (erros.push({ lista: "regime da turma", mensagem: regimeDaTurmaRes.error.message }), null)
    : (((regimeDaTurmaRes.data as { regime?: unknown } | null)?.regime ??
        null) as LinhaDoRegimeDaTurma | null);
  const regimesDasSemanas = listaOuVazia(regimesDasSemanasRes, erros, "regime das semanas");
  const vigenciasDoRegime = listaOuVazia(vigenciasDoRegimeRes, erros, "regime desde a semana");
  /* D-12: os nomeados do CURRÍCULO DA TURMA — os mesmos que *Editar turma* oferece (spec 018, C-18). */
  const regimesDoCurso = listaOuVazia(regimesDoCursoRes, erros, "regimes do curso");
  const configuracoes = [
    ...new Set(
      [
        ...(vigencias as unknown as LinhaDeVigencia[]).map(
          (v) => vigenciaDoBanco(v).configuracaoHorarioId,
        ),
        regimeDaTurma?.configuracao_horario_id ?? null,
        /* RD-3: o catálogo que o regime de alguma semana aponta também vem. */
        ...(regimesDasSemanas as { configuracao_horario_id?: string | null }[]).map(
          (r) => r.configuracao_horario_id ?? null,
        ),
        ...(
          vigenciasDoRegime as { regime?: { configuracao_horario_id?: string | null } | null }[]
        ).map((v) => v.regime?.configuracao_horario_id ?? null),
        ...(regimesDoCurso as { configuracao_horario_id?: string | null }[]).map(
          (r) => r.configuracao_horario_id ?? null,
        ),
      ].filter((id): id is string => typeof id === "string" && id !== ""),
    ),
  ];
  const catalogoRes =
    configuracoes.length === 0
      ? { data: [], error: null }
      : await lerTodasAsPaginas((f) =>
          supabase
            .from("horarios_tempos_aula")
            .select(`${COLUNAS_DO_CATALOGO}, configuracao_id`, contagemNaPrimeira(f))
            .in("configuracao_id", configuracoes)
            .order("configuracao_id")
            .order("tempo_numero")
            .order("id")
            .range(f.de, f.ate),
        );

  /*
   * ⚠️ SPEC 021 (Bloco 6, RC-4): AS DISCIPLINAS, AS UEs E AS AVALIAÇÕES DO CURRÍCULO SÃO AS DO CURRÍCULO DA TURMA. Elas
   *    são lidas pelo curso, na mesma rodada, e recortadas aqui: com dois currículos, o curso traria os dois — e o
   *    formulário do lançamento ofereceria disciplina que o banco recusa para esta turma (FR-002.3).
   */
  const curriculoDaTurma =
    ((cursoRes.data as { curriculo_id?: string | null } | null)?.curriculo_id ?? null) || null;
  const disciplinasDoCurriculo = listaOuVazia(discRes, erros, "disciplinas").filter(
    (d) =>
      curriculoDaTurma === null ||
      (d as { curriculo_id?: string | null }).curriculo_id === curriculoDaTurma,
  );
  const doCurriculo = new Set(disciplinasDoCurriculo.map((d) => String(campo(d, "id"))));
  const daDisciplinaDoCurriculo = (l: unknown) =>
    curriculoDaTurma === null || doCurriculo.has(String(campo(l, "disciplina_id")));

  return {
    ocupacao: listaOuVazia(ocupacaoRes, erros, "ocupação"),
    aulas: listaOuVazia(aulasRes, erros, "aulas"),
    avaliacoes: listaOuVazia(avaliacoesRes, erros, "avaliações"),
    atividades: listaOuVazia(atividadesRes, erros, "atividades"),
    vigencias,
    /* Spec 023 (D-4): só as linhas do calendário que alcançam a turma — a grade, o papel e a planilha herdam. */
    feriados: feriadosDaTurma(
      linhasComAbrangencia<Record<string, unknown>>(listaOuVazia(feriadosRes, erros, "feriados")),
      turmaId,
    ),
    curso: cursoRes.error
      ? (erros.push({ lista: "curso", mensagem: cursoRes.error.message }), null)
      : cursoRes.data,
    disciplinas: disciplinasDoCurriculo,
    ueExecucao: listaOuVazia(ueExecRes, erros, "unidades da turma"),
    listas: listaOuVazia(listasRes, erros, "listas"),
    atribuicoes: listaOuVazia(atribRes, erros, "atribuições por UE"),
    atribuicoesPorDisciplina: listaOuVazia(atribDiscRes, erros, "atribuições por disciplina"),
    instrutores: listaOuVazia(instrRes, erros, "instrutores"),
    acumulada: listaOuVazia(acumuladaRes, erros, "ocupação acumulada"),
    semPosicao: listaOuVazia(semPosicaoRes, erros, "lançamentos sem posição"),
    paraVista: listaOuVazia(paraVistaRes, erros, "avaliações para vista"),
    sessoes: listaOuVazia(sessoesRes, erros, "sessões de vista"),
    sessoesDeAplicacao: listaOuVazia(sessoesDeAplicacaoRes, erros, "sessões de aplicação"),
    itensDoCurriculo: listaOuVazia(itensRes, erros, "avaliações do currículo").filter(
      daDisciplinaDoCurriculo,
    ),
    curriculo: listaOuVazia(curriculoRes, erros, "currículo").filter(daDisciplinaDoCurriculo),
    aulasPorUe: listaOuVazia(aulasPorUeRes, erros, "aulas por UE"),
    catalogo: listaOuVazia(catalogoRes, erros, "catálogo de horários"),
    regimeDaTurma,
    habilitacoes: listaOuVazia(habilitacoesRes, erros, "habilitações"),
    regimesDasSemanas,
    vigenciasDoRegime,
    regimesDoCurso: (regimesDoCurso as { curriculo_id?: string | null }[]).filter(
      (r) => curriculoDaTurma === null || r.curriculo_id === curriculoDaTurma,
    ),
    conflitos: listaOuVazia(conflitosRes, erros, "conflitos"),
    diasParados: listaOuVazia(diasParadosRes, erros, "dias parados"),
    trsBloqueantes: listaOuVazia(trsBloqueantesRes, erros, "TR bloqueantes"),
    turmaId,
    erros,
  };
}

/** O campo de uma linha crua, para o recorte por data. */
function campo(linha: unknown, nome: string): unknown {
  return (linha as Record<string, unknown>)[nome];
}

/**
 * Monta a semana a partir dos dados de um período que a contém — **a mesma montagem** para a tela, o
 * papel e a planilha de contingência (R-2 da spec 015).
 *
 * ⚠️ **O RECORTE É O QUE A CONSULTA DA SEMANA FAZIA**: a semana nos seis dias (as consultas que tinham
 * `de..ate`), e tudo até o fim da semana nas acumuladas (as que tinham só `≤ ate`). O resto é o texto
 * de antes, sem uma linha de regra nova.
 */
export function montarSemanaDoDsa(
  dados: DadosDoPeriodo,
  entrada: {
    readonly ano: number;
    readonly numero: number;
    readonly sabadoPedido: boolean;
    readonly hoje: string;
  },
): SemanaDoDsa {
  const todosOsSeis = diasDaTela({
    ano: entrada.ano,
    numero: entrada.numero,
    sabadoPedido: true,
    datasComLancamento: [],
  }).dias;
  const de = todosOsSeis[0] ?? entrada.hoje;
  const ate = todosOsSeis[todosOsSeis.length - 1] ?? entrada.hoje;
  const naSemana = (data: unknown) => typeof data === "string" && data >= de && data <= ate;
  const ateOFim = (data: unknown) => typeof data === "string" && data <= ate;

  /* As mesmas respostas que a rodada da semana devolvia — recortadas do período. */
  const ocupacaoRes = { data: dados.ocupacao.filter((l) => naSemana(campo(l, "data"))) };
  const aulasRes = { data: dados.aulas.filter((l) => naSemana(campo(l, "data"))) };
  /* Spec 014, FR-040: a avaliação entra na semana pela aplicação OU por uma sessão de vista na semana. */
  const sessoesDaSemana = (dados.sessoes ?? []).filter((l) => naSemana(campo(l, "data"))) as {
    id: string;
    codigo?: string | null;
    criado_em?: string | null;
    avaliacao_id: string;
    numero: number;
    conduz_nome_externo: string | null;
  }[];
  /*
   * `RN-AV-12` (16/10/2026): e pela SESSÃO DE APLICAÇÃO na semana — a 2ª sessão de uma prova aplicada semanas antes
   * precisa do conteúdo dela.
   */
  const sessoesDeAplicacaoDaSemana = (dados.sessoesDeAplicacao ?? []).filter((l) =>
    naSemana(campo(l, "data")),
  ) as {
    id: string;
    codigo?: string | null;
    criado_em?: string | null;
    avaliacao_id: string;
    numero: number;
    data: string;
    ta_inicial: number | null;
  }[];
  const comSessaoNaSemana = new Set([
    ...sessoesDaSemana.map((v) => v.avaliacao_id),
    ...sessoesDeAplicacaoDaSemana.map((p) => p.avaliacao_id),
  ]);
  const avaliacoesRes = {
    data: dados.avaliacoes.filter(
      (l) => naSemana(campo(l, "data_avaliacao")) || comSessaoNaSemana.has(String(campo(l, "id"))),
    ),
  };
  const atividadesRes = { data: dados.atividades.filter((l) => naSemana(campo(l, "data"))) };
  const vigenciasRes = { data: dados.vigencias };
  const feriadosRes = { data: dados.feriados.filter((l) => naSemana(campo(l, "data"))) };
  const cursoRes = { data: dados.curso };
  const discRes = { data: dados.disciplinas };
  const ueExecRes = { data: dados.ueExecucao };
  const listasRes = { data: dados.listas };
  const atribRes = { data: dados.atribuicoes };
  const instrRes = { data: dados.instrutores };
  const acumuladaRes = { data: dados.acumulada.filter((l) => ateOFim(campo(l, "data"))) };
  const semPosicaoRes = {
    data: (dados.semPosicao ?? []).filter((l) => ateOFim(campo(l, "data"))),
  };
  const paraVistaRes = { data: dados.paraVista };
  const curriculoRes = { data: dados.curriculo };
  const aulasPorUeRes = { data: dados.aulasPorUe.filter((l) => ateOFim(campo(l, "data"))) };
  const conflitosRes = { data: dados.conflitos.filter((l) => naSemana(campo(l, "data"))) };

  const vigencias = ((vigenciasRes.data ?? []) as unknown as LinhaDeVigencia[]).map(
    vigenciaDoBanco,
  );
  const primeiroDia = todosOsSeis[0] ?? entrada.hoje;
  /*
   * A exceção vence a padrão quando as duas cobrem a data — é o desenho de `tipo_regime`. E o regime NOMEADO que a
   * turma escolheu (spec 018, C-9) vence os dois: sem escolha, `daTurma` é nulo e tudo fica como antes.
   */
  const daTurma = regimeDaTurmaComoVigencia(
    dados.regimeDaTurma as LinhaDoRegimeDaTurma | null | undefined,
  );
  /*
   * ⚠️ **RD-3 (Bloco 11): O REGIME DA SEMANA** — o gravado com ela ou o «só esta semana» > o «desde» > o de *Editar
   *    turma* > o do curso, por `regimeDaSemana`, a mesma das ações (D-14). A tela, a prévia, o papel e a planilha
   *    montam por aqui.
   */
  const doCurso = vigenteDoCursoEm(vigencias, primeiroDia);
  const isoDaSemana = semanaIsoDe(primeiroDia);
  const linhaDaSemana =
    isoDaSemana === null
      ? undefined
      : ((dados.regimesDasSemanas ?? []) as LinhaDoRegimeDaSemana[]).find(
          (r) => Number(r.ano) === isoDaSemana.ano && Number(r.semana) === isoDaSemana.numero,
        );
  const linhasDesde = (dados.vigenciasDoRegime ?? []) as {
    vigente_de: string;
    regime: LinhaDoRegimeNomeado | null;
  }[];
  const resolvido = regimeDaSemana<VigenciaComCatalogo | null>({
    segunda: primeiroDia,
    registro:
      linhaDaSemana === undefined
        ? null
        : {
            regime: retratoDaSemanaComoVigencia(linhaDaSemana) ?? doCurso,
            origem: linhaDaSemana.origem === "gravado" ? "gravado" : "so_esta_semana",
          },
    vigenciasDaTurma: linhasDesde.map((v) => ({
      vigenteDe: v.vigente_de,
      regime: regimeDaTurmaComoVigencia(v.regime),
    })),
    daTurma,
    doCurso,
  });
  const vigente = resolvido.regime;
  /* O nome do regime em uso, para o relógio: o nomeado pelo nome dele; o do curso, como tal. */
  const nomeDoNomeado = new Map<string, string>([
    ...((dados.regimesDoCurso ?? []) as LinhaDoRegimeNomeado[]).map((r) => [r.id, r.nome] as const),
    ...linhasDesde.flatMap((v) => (v.regime ? [[v.regime.id, v.regime.nome] as const] : [])),
    ...(linhaDaSemana?.regime_de_horario_id
      ? [[linhaDaSemana.regime_de_horario_id, linhaDaSemana.regime?.nome ?? "Regime"] as const]
      : []),
  ]);
  const regimeEmUsoId = vigente !== null && vigente !== doCurso ? vigente.id : null;
  const regimeDaSemanaLido = {
    fonte: resolvido.fonte,
    regimeId: regimeEmUsoId,
    nome:
      regimeEmUsoId === null
        ? "Regime do curso"
        : (nomeDoNomeado.get(regimeEmUsoId) ??
          (daTurma !== null && vigente === daTurma ? "Regime da turma" : "Regime")),
    tempos: vigente?.regimeTempos ?? null,
  };
  const regimesOferecidos = [
    { id: null, nome: "Regime do curso", tempos: doCurso?.regimeTempos ?? null },
    ...((dados.regimesDoCurso ?? []) as LinhaDoRegimeNomeado[]).map((r) => ({
      id: r.id as string | null,
      nome: r.nome,
      tempos: r.regime_tempos as number | null,
    })),
  ];
  const maisRecente = [...vigencias]
    .filter((v) => v.tipo === "padrao")
    .sort((a, b) => b.vigenteDe.localeCompare(a.vigenteDe))[0];

  /*
   * ⚠️ O catálogo de horários do período inteiro já veio lido (`lerPeriodoDoDsa`): aqui só se separa
   * o da configuração que a vigência da semana aponta, na mesma ordem de `tempo_numero`.
   */
  let catalogo: readonly LinhaDoCatalogo[] = [];
  if (vigente?.configuracaoHorarioId) {
    catalogo = dados.catalogo.filter(
      (l) => (l as { configuracao_id?: unknown }).configuracao_id === vigente.configuracaoHorarioId,
    ) as unknown as LinhaDoCatalogo[];
  }

  const relogio = relogioDaSemana({
    regime: vigente ? regimeParaRelogio(vigente) : null,
    catalogo: catalogo.map(tempoDoCatalogo),
  });

  const disciplinasDoCurso = (discRes.data ?? []) as {
    id: string;
    cod_disciplina: string;
    nome_disciplina: string;
    sem_unidades_ensino: boolean | null;
    status: string;
    tecnica_ensino_sugerida?: string | null;
  }[];
  const disciplinas = new Map(disciplinasDoCurso.map((d) => [d.id, d.cod_disciplina]));

  const linhasDeInstrutor = (instrRes.data ?? []) as {
    id: string;
    codigo?: string | number;
    posto_graduacao: string;
    esp_hab_obs: string | null;
    nome_completo: string;
    nome_guerra: string | null;
    status?: string;
  }[];
  const instrutoresPorId = new Map(
    linhasDeInstrutor.map((i) => [
      i.id,
      /*
       * ⚠️ No DSA é o NOME DE GUERRA (`nomeParaDsa`, exceção nominal ao `RF-INSTR-15` decidida em
       * 06/10/2026) — pela função ÚNICA, nunca montado à mão aqui.
       */
      nomeParaDsa({
        id: i.id,
        pg: i.posto_graduacao,
        especialidade: i.esp_hab_obs,
        nomeCompleto: i.nome_completo,
        nomeDeGuerra: i.nome_guerra,
      }),
    ]),
  );

  /*
   * ⚠️ **OS DEMAIS INSTRUTORES (FR-046) VÊM POR CÓDIGO em aula e avaliação** (é o que a sincronização grava — a D-8 os
   *    tirou de `observacoes` pelo código) e **como vieram** na atividade e no que se digita no formulário. O código
   *    vira o nome do DSA pela mesma `nomeParaDsa`; o que não é código aparece como veio.
   */
  const nomePorCodigo = new Map(
    linhasDeInstrutor
      .filter((i) => i.codigo !== undefined && i.codigo !== null)
      .map((i) => [String(i.codigo), instrutoresPorId.get(i.id) ?? ""] as const),
  );
  const nomesDosOutros = (valores: readonly string[] | null | undefined): string[] =>
    (valores ?? []).map((v) => nomePorCodigo.get(String(v).trim()) || v);

  /*
   * ⚠️ **O CATÁLOGO DE TÉCNICAS É LIDO ANTES DOS FATOS** porque a vista de prova precisa dele: a
   * técnica dela é a do catálogo cuja sigla é `EO`, e não a da aplicação, com quem divide a linha.
   */
  const listas = (listasRes.data ?? []) as {
    id: string;
    lista: string;
    valor: string;
    rotulo_exibicao?: string | null;
    ordem: number;
    metadados: Record<string, unknown> | null;
  }[];
  const daLista = (nome: string) => listas.filter((l) => l.lista === nome);
  const metodologias = daLista("metodologias");
  const tecnicasComSigla: readonly TecnicaDoCatalogo[] = metodologias.map((l) => ({
    nome: l.valor,
    sigla: (l.metadados?.["sigla"] as string | undefined) ?? null,
  }));
  const tecnicaDaVista = tecnicaDaVistaDeProva(tecnicasComSigla);

  /* O tópico e a técnica de cada fato, pelas três tabelas. */
  const conteudos = new Map<string, ConteudoDoFato>();
  for (const a of (aulasRes.data ?? []) as {
    id: string;
    codigo?: string | null;
    criado_em?: string | null;
    conteudo_resumo: string | null;
    metodologia: string | null;
    unidade_ensino_id: string | null;
    disciplina_id: string | null;
    outros_instrutores?: string[] | null;
    instrutores_adicionais?: string[] | null;
  }[]) {
    conteudos.set(a.id, {
      codigo: a.codigo ?? null,
      criadoEm: a.criado_em ?? null,
      conteudo: a.conteudo_resumo,
      tecnica: a.metodologia,
      unidadeEnsinoId: a.unidade_ensino_id,
      disciplinaColuna: a.disciplina_id,
      outros: nomesDosOutros(a.outros_instrutores),
      adicionais: a.instrutores_adicionais ?? [],
    });
  }
  for (const a of (avaliacoesRes.data ?? []) as {
    id: string;
    codigo?: string | null;
    criado_em?: string | null;
    data_avaliacao: string | null;
    tipo_avaliacao: string | null;
    conteudo_resumo: string | null;
    metodologia: string | null;
    nome_fiscal_externo: string | null;
    avaliacao_curriculo_id?: string | null;
    instrumento_id?: string | null;
    ues_abordadas?: string | null;
    outros_instrutores?: string[] | null;
  }[]) {
    conteudos.set(a.id, {
      codigo: a.codigo ?? null,
      criadoEm: a.criado_em ?? null,
      /* A2: o instrumento (prova sem item) e o item — para o cartão da avaliação reabrir com o gravado. */
      instrumentoId: a.instrumento_id ?? null,
      avaliacaoCurriculoId: a.avaliacao_curriculo_id ?? null,
      outros: nomesDosOutros(a.outros_instrutores),
      uesAbordadas: a.ues_abordadas ?? null,
      /* O fiscal de fora do cadastro: a view da ocupação só traz o `fiscal_id`. */
      fiscalExterno: a.nome_fiscal_externo,
      /* ⚠️ O título gravado quando há; senão o tipo — a regra é de `conteudoDaAvaliacao`. */
      conteudo: conteudoDaAvaliacao(a.conteudo_resumo, a.tipo_avaliacao),
      /* ⚠️ O cru, para o editor: reabrir com o tipo e gravar de novo era o achado do lote. */
      conteudoGravado: a.conteudo_resumo,
      tecnica: a.metodologia,
      /* A vista de prova divide esta linha: leva a data da aplicação como referência, e a EO. */
      aplicadaEm: a.data_avaliacao === null ? null : dataParaLeitura(a.data_avaliacao),
      tecnicaDaVista,
    });
  }
  /*
   * Spec 014, FR-040 e FR-043: cada SESSÃO de vista tem o seu conteúdo — o da avaliação, mais quem conduz de fora do
   * cadastro. A grade a identifica pelo id da sessão (`fatoDaOcupacao`).
   */
  for (const v of sessoesDaSemana) {
    const daAvaliacao = conteudos.get(v.avaliacao_id);
    conteudos.set(v.id, {
      ...(daAvaliacao ?? { conteudo: null, tecnica: null }),
      codigo: v.codigo ?? null,
      criadoEm: v.criado_em ?? null,
      conduzExterno: v.conduz_nome_externo,
      outros: [],
    });
  }
  /*
   * `RN-AV-12` (16/10/2026): a SESSÃO DE APLICAÇÃO leva o conteúdo da prova INTEIRO — o mesmo tópico, a mesma
   * técnica, o mesmo fiscal de fora e os mesmos demais instrutores: quem aplica a 2ª sessão é quem aplica a prova. A
   * marca *"· sessão N"* é posta pelo mapeador, com o número da view.
   */
  for (const p of sessoesDeAplicacaoDaSemana) {
    const daAvaliacao = conteudos.get(p.avaliacao_id);
    conteudos.set(p.id, {
      ...(daAvaliacao ?? { conteudo: null, tecnica: null }),
      codigo: p.codigo ?? null,
      criadoEm: p.criado_em ?? null,
    });
  }
  const atividades = (atividadesRes.data ?? []) as {
    id: string;
    codigo?: string | null;
    criado_em?: string | null;
    data: string;
    ta_inicial: number | null;
    categoria_normativa: string | null;
    subtipo: string | null;
    descricao: string | null;
    responsavel_externo: string | null;
    /* Nulo = a atividade de TODAS as turmas (`escopo = 'global'`): sem disciplina, «TA da disciplina» nem vínculo. */
    turma_id: string | null;
    disciplina_id: string | null;
    bloqueia_aula: boolean | null;
    outros_instrutores?: string[] | null;
    tipo_atividade_id?: string | null;
    conta_como?: string | null;
    responsavel_externo_om?: string | null;
    atividade_prevista_id?: string | null;
    apoinst_id?: string | null;
    apoinst_evento_id?: string | null;
  }[];
  /*
   * RA-1 (Bloco 18, FR-001.2): o tipo aparece pelo RÓTULO do catálogo — só a lista ativa é lida; o tipo desativado cai
   * no valor gravado (`subtipo`), como antes. E a classificação DO TIPO é o padrão do «Conta como» que o cartão reabre.
   */
  const tiposDaLista = new Map(
    daLista("tipos_atividade").map((l) => [
      l.id,
      {
        rotulo: rotuloDoTipo({ valor: l.valor, rotulo: l.rotulo_exibicao ?? null }),
        categoria: categoriaPeloTipo({
          id: l.id,
          valor: l.valor,
          ativo: true,
          metadados: (l.metadados ?? null) as TipoDeAtividade["metadados"],
        }),
      },
    ]),
  );
  for (const n of atividades) {
    const doTipo = n.tipo_atividade_id ? tiposDaLista.get(n.tipo_atividade_id) : undefined;
    /*
     * ⚠️ O SUBTIPO vai no campo da técnica porque é o rótulo que a GRADE mostra na célula. O papel
     * não o imprime na coluna T/E — ver `diaImpresso`, que trata a origem não letiva à parte.
     */
    conteudos.set(n.id, {
      codigo: n.codigo ?? null,
      criadoEm: n.criado_em ?? null,
      /* ⚠️ O Apoio e o TR bloqueante saem MARCADOS (spec 014, FR-019 e FR-027); o editor, com o gravado. */
      conteudo: conteudoDaAtividade({
        descricao: n.descricao,
        categoria: n.categoria_normativa,
        bloqueiaAula: n.bloqueia_aula,
      }),
      conteudoGravado: n.descricao,
      apoio: n.categoria_normativa === "Apoio_Individualizado",
      /* O nome do tipo na célula: o rótulo do catálogo (FR-001.2); o papel não o imprime (T/E vazia na atividade). */
      tecnica: doTipo?.rotulo ?? n.subtipo,
      externo: n.responsavel_externo,
      externoOm: n.responsavel_externo_om ?? null,
      contaComo: n.conta_como ?? null,
      categoriaDoTipo: doTipo?.categoria ?? null,
      atividadePrevistaId: n.atividade_prevista_id ?? null,
      apoinstId: n.apoinst_id ?? null,
      apoinstEventoId: n.apoinst_evento_id ?? null,
      global: n.turma_id === null,
      /*
       * A disciplina OPCIONAL da AEC (item 1b), só para exibir; no «TA da disciplina» (RA-4) ela conta na CH — mas quem
       * a leva à CH é a view (`vw_ocupacao_ta` dá a disciplina ao `conta_como = 'CHD'`), não esta leitura.
       */
      disciplinaId: n.disciplina_id,
      outros: nomesDosOutros(n.outros_instrutores),
    });
  }

  const idsDeEstudoIndividual = new Set(
    atividades.filter((n) => n.categoria_normativa === "Estudo_Individual").map((n) => n.id),
  );

  const nomes = { disciplinas, instrutores: instrutoresPorId, conteudos };
  const ocupacao = (ocupacaoRes.data ?? []) as unknown as LinhaDaOcupacao[];
  const posicionados: FatoDaSemana[] = ocupacao.map((l) => fatoDaOcupacao(l, nomes));

  /*
   * ⚠️ **A FAIXA "SEM POSIÇÃO" SAI DAS TRÊS TABELAS, não da view** — a view filtra
   * `ta_inicial is not null`, de propósito (ela é a grade de ocupação). As 1.566 linhas do ETL
   * estão todas sem TA (medido), e é por aqui que elas aparecem em vez de desaparecer.
   */
  const semPosicao: FatoDaSemana[] = [];
  for (const a of (aulasRes.data ?? []) as {
    id: string;
    data: string;
    ta_inicial: number | null;
  }[]) {
    if (a.ta_inicial === null) {
      semPosicao.push(fatoSemTa(a.id, "aula", a.data, conteudos));
    }
  }
  for (const n of atividades) {
    if (n.ta_inicial === null) {
      semPosicao.push(fatoSemTa(n.id, "atividade_nao_letiva", n.data, conteudos));
    }
  }
  /*
   * ⚠️ **A SESSÃO DE APLICAÇÃO SEM TA NÃO SOME** (`RN-AV-12`, `RN-DEG-01`): a view a filtra (`ta_inicial is not
   *    null`), e a sessão nascida de «juntar» uma avaliação sem posição chega assim. Ela vai para a faixa, com a marca
   *    da sessão, e se posiciona pelo mesmo `mover`.
   */
  for (const p of sessoesDeAplicacaoDaSemana) {
    if (p.ta_inicial === null) {
      semPosicao.push({
        ...fatoSemTa(p.id, "sessao_aplicacao", p.data, conteudos),
        conteudo: rotuloDaSessaoDeAplicacao({
          prova: conteudos.get(p.id)?.conteudo,
          numero: p.numero,
        }),
      });
    }
  }

  /* ⚠️ A RPC é lida em `lerPeriodoDoDsa`, junto com o resto; aqui chega recortada à semana. */
  const alheios: OcupacaoDeTa[] = (
    (conflitosRes.data ?? []) as {
      data: string;
      ta_inicial: number;
      ta_final: number;
      instrutor_id: string | null;
      fiscal_id: string | null;
      local: string | null;
    }[]
  ).map((o) => ({
    data: o.data,
    taInicial: o.ta_inicial,
    taFinal: o.ta_final,
    instrutorId: o.instrutor_id,
    fiscalId: o.fiscal_id,
    local: o.local,
  }));

  /*
   * ⚠️ **A OCUPAÇÃO PRÓPRIA SAI DA VIEW, com o `ta_final` que ELA calcula** — `ta_final` é
   * `GENERATED ALWAYS` no banco (medido: escrevê-lo dá `428C9`). Recalcular `ta_inicial + tempos - 1`
   * aqui seria a segunda fonte de verdade do fim do bloco, e as duas discordariam na primeira linha
   * histórica com `tempos` nulo.
   */
  /*
   * ⚠️ **A MARCA DE CONFLITO É DO LANÇAMENTO, NÃO DA AVALIAÇÃO** (`RN-AV-12`, 16/10/2026): o `fatoId` aqui é o mesmo
   *    da grade (`idDoLancamento`) — com o `fato_id` cru, o conflito da sessão 2 (de aplicação ou de vista) era
   *    pintado na 1ª aplicação, e a sessão em conflito saía sem marca.
   */
  const meus: OcupacaoPropria[] = ocupacao
    .filter((l) => l.ta_inicial !== null)
    .map((l) => ({
      fatoId: idDoLancamento({ origem: l.origem, fatoId: l.fato_id, sessaoId: l.sessao_id }),
      data: l.data,
      taInicial: l.ta_inicial as number,
      taFinal: (l as unknown as { ta_final: number | null }).ta_final ?? (l.ta_inicial as number),
      instrutorId: l.instrutor_id,
      fiscalId: l.fiscal_id,
      local: l.local,
    }));

  const marcasDeConflito = detectarConflitos(meus, alheios);

  const fatos = [...posicionados, ...semPosicao];
  const datasComLancamento = fatos.map((f) => f.data);
  const janela = diasDaTela({
    ano: entrada.ano,
    numero: entrada.numero,
    sabadoPedido: entrada.sabadoPedido,
    datasComLancamento,
  });

  const semana = montarSemana({
    dias: janela.dias,
    relogio,
    /*
     * ⚠️ **SEM VIGÊNCIA NA SEMANA, OS TA AINDA SÃO NUMERADOS — pelo regime mais recente do CURSO.**
     * O número de TA por dia é propriedade do CURSO, não da semana: usá-lo para **numerar** é
     * honesto, e o aviso da tela diz que o RELÓGIO não se aplica àquela semana. Inventar horário
     * seria o que não se pode.
     */
    temposDeclarados: vigente?.regimeTempos ?? maisRecente?.regimeTempos ?? null,
    fatos,
    feriados: ((feriadosRes.data ?? []) as unknown as LinhaDeFeriado[]).map(feriadoDoBanco),
    /* ⚠️ Ele chega PRONTO, de `detectarConflitos` — a grade não calcula nada (`RN-CONF-01`). */
    marcas: marcasDeConflito,
    hoje: entrada.hoje,
    sabadoAberto: janela.sabadoAberto,
    ...(dados.turmaId ? { turmaId: dados.turmaId } : {}),
    paradas: paradasDaSemana(
      (dados.diasParados ?? []).filter((l) => naSemana(campo(l, "data"))),
      (dados.trsBloqueantes ?? []).filter((l) => naSemana(campo(l, "data"))),
    ),
  });

  /*
   * Spec 014, FR-034 (PEND-E8-1): a prova e a vista previstas e lançadas em cada UE, até o fim da semana. O
   * previsto vem dos itens com UE (`ta_aplicacao`, `ta_vista`); o lançado, das avaliações vivas ligadas a eles e das
   * sessões de vista delas. O quadro e a situação são de `quadroDaUnidadeComPartes` (ponto único).
   */
  const itensDaUe = new Map<
    string,
    { id: string; ta_aplicacao: number | null; ta_vista: number | null }[]
  >();
  for (const i of (dados.itensDoCurriculo ?? []) as {
    id: string;
    unidade_ensino_id: string | null;
    ta_aplicacao: number | null;
    ta_vista: number | null;
  }[]) {
    if (i.unidade_ensino_id === null) continue;
    const lista = itensDaUe.get(i.unidade_ensino_id) ?? [];
    lista.push(i);
    itensDaUe.set(i.unidade_ensino_id, lista);
  }
  const vivasPorItem = new Map<string, { prova: number; vista: number }>();
  for (const a of (paraVistaRes.data ?? []) as {
    salvo?: boolean;
    avaliacao_curriculo_id: string | null;
    data_avaliacao: string | null;
    tempos_consumidos: number | null;
    vistas_de_avaliacao:
      { status: string; data: string; tempos_consumidos: number | null; salvo?: boolean }[] | null;
    sessoes_de_aplicacao?:
      { status: string; data: string; tempos_consumidos: number | null; salvo?: boolean }[] | null;
  }[]) {
    // Spec 024 (RP-8): a situação conta só o SALVO — a prova, as sessões e as vistas.
    if (a.salvo === false) continue;
    if (a.avaliacao_curriculo_id === null || !ateOFim(a.data_avaliacao)) continue;
    const atual = vivasPorItem.get(a.avaliacao_curriculo_id) ?? { prova: 0, vista: 0 };
    /* `RN-AV-12`: a aplicação é a 1ª sessão MAIS as sessões 2..N até a semana — como `vw_carga_horaria_turma`. */
    atual.prova +=
      (a.tempos_consumidos ?? 0) +
      (a.sessoes_de_aplicacao ?? [])
        .filter((p) => p.status === "ativo" && p.salvo !== false && ateOFim(p.data))
        .reduce((s, p) => s + (p.tempos_consumidos ?? 0), 0);
    atual.vista += (a.vistas_de_avaliacao ?? [])
      .filter((v) => v.status === "ativo" && v.salvo !== false && ateOFim(v.data))
      .reduce((s, v) => s + (v.tempos_consumidos ?? 0), 0);
    vivasPorItem.set(a.avaliacao_curriculo_id, atual);
  }
  const avaliacaoNaUe = (ueId: string) => {
    const itens = itensDaUe.get(ueId) ?? [];
    const lancado = itens.map((i) => vivasPorItem.get(i.id) ?? { prova: 0, vista: 0 });
    return {
      prova: {
        prevista: itens.reduce((s, i) => s + (i.ta_aplicacao ?? 0), 0),
        lancada: lancado.reduce((s, l) => s + l.prova, 0),
      },
      vista: {
        prevista: itens.reduce((s, i) => s + (i.ta_vista ?? 0), 0),
        lancada: lancado.reduce((s, l) => s + l.vista, 0),
      },
    };
  };

  /*
   * ⚠️ **AS ATRIBUIÇÕES SAEM EM ANTIGUIDADE** (`RN-ANT-01`, Risco: Alto): `preencherLancamento` pega a
   * primeira da lista e não reordena nada — a ordem é de quem lê. Ela sai de `ordenarPorAntiguidade`, a
   * função única, como na planilha de contingência; quem não está na lista vai para o fim.
   */
  const { ordenados: emOrdemDeAntiguidade } = ordenarPorAntiguidade(
    linhasDeInstrutor.map((i) => ({
      id: i.id,
      pg: i.posto_graduacao,
      especialidade: i.esp_hab_obs,
      nomeCompleto: i.nome_completo,
      nomeDeGuerra: i.nome_guerra,
    })),
    escalaDeLinhas(
      daLista("escala_antiguidade").map((l) => ({ valor: l.valor, ordem: l.ordem, ativo: true })),
    ),
  );
  const posicaoNaAntiguidade = new Map(emOrdemDeAntiguidade.map((i, n) => [i.id, n] as const));
  const emAntiguidade = <T extends { readonly instrutorId: string }>(xs: readonly T[]) =>
    xs
      .slice()
      .sort(
        (a, b) =>
          (posicaoNaAntiguidade.get(a.instrutorId) ?? 1e9) -
          (posicaoNaAntiguidade.get(b.instrutorId) ?? 1e9),
      );
  const atribuicoesPorUe = emAntiguidade(
    ((atribRes.data ?? []) as { unidade_ensino_id: string; instrutor_id: string | null }[])
      .filter((a) => a.instrutor_id !== null)
      .map((a) => ({
        unidadeEnsinoId: a.unidade_ensino_id,
        instrutorId: a.instrutor_id as string,
      })),
  );
  const atribuicoesPorDisciplina = emAntiguidade(
    (
      dados.atribuicoesPorDisciplina as {
        instrutor_id: string | null;
        turma_disciplina: { disciplina_id: string } | null;
      }[]
    )
      .filter((a) => a.instrutor_id !== null && a.turma_disciplina !== null)
      .map((a) => ({
        disciplinaId: (a.turma_disciplina as { disciplina_id: string }).disciplina_id,
        instrutorId: a.instrutor_id as string,
      })),
  );
  /* A técnica sugerida: a da UE; sem ela, a da disciplina (0 de 587 UEs a têm hoje — medido na spec 016). */
  const tecnicaDaDisciplina = new Map(
    disciplinasDoCurso.map((d) => [d.id, d.tecnica_ensino_sugerida ?? null] as const),
  );
  const tecnicaDaUe = new Map(
    (
      (curriculoRes.data ?? []) as {
        id: string;
        disciplina_id: string;
        tecnica_ensino_sugerida?: string | null;
      }[]
    ).map(
      (u) =>
        [
          u.id,
          u.tecnica_ensino_sugerida ?? tecnicaDaDisciplina.get(u.disciplina_id) ?? null,
        ] as const,
    ),
  );

  const unidades = unidadesDaTurma({
    curriculo: (
      (curriculoRes.data ?? []) as {
        id: string;
        disciplina_id: string;
        numero_ue: number;
        topico: string;
        ch_prevista_tempos: number;
      }[]
    ).map((u) => ({
      id: u.id,
      disciplinaId: u.disciplina_id,
      numero: u.numero_ue,
      topico: u.topico,
      prevista: u.ch_prevista_tempos,
    })),
    execucao: (
      (ueExecRes.data ?? []) as {
        unidade_ensino_id: string;
        ch_prevista_tempos: number;
        ta_executados: number | null;
        ta_saldo: number | null;
      }[]
    ).map((e) => ({
      unidadeId: e.unidade_ensino_id,
      lancada: e.ta_executados ?? 0,
      saldo: e.ta_saldo ?? e.ch_prevista_tempos,
    })),
    aulasAteASemana: (
      (aulasPorUeRes.data ?? []) as {
        unidade_ensino_id: string | null;
        tempos_consumidos: number | null;
      }[]
    ).map((a) => ({ unidadeId: a.unidade_ensino_id, tempos: a.tempos_consumidos })),
  }).map((u) => ({
    ...u,
    disciplinaCodigo: disciplinas.get(u.disciplinaId) ?? "—",
    tecnicaSugerida: tecnicaDaUe.get(u.id) ?? null,
    ...avaliacaoNaUe(u.id),
  }));

  /*
   * Spec 014, FR-032 e FR-040: a oferta do formulário por disciplina — quem decide é `ofertaDaDisciplina`, aqui só se
   * traduz o dado. As avaliações vivas da turma (com as sessões ativas) servem às duas coisas: marcam o item
   * aplicado e dão a próxima sessão da vista.
   */
  const itensPorDisciplina = new Map<string, ItemParaOferta[]>();
  for (const i of (dados.itensDoCurriculo ?? []) as {
    id: string;
    disciplina_id: string;
    numero: number;
    ta_aplicacao: number | null;
    ta_vista: number | null;
    unidade: { numero_ue: number } | null;
    instrumento: { valor?: string; metadados?: { natureza?: string } } | null;
  }[]) {
    const lista = itensPorDisciplina.get(i.disciplina_id) ?? [];
    lista.push({
      id: i.id,
      rotulo: `${i.instrumento?.valor ?? "?"} ${i.numero}`,
      natureza: (i.instrumento?.metadados?.natureza ?? "prova") as NaturezaDaAvaliacao,
      ueNumero: i.unidade?.numero_ue ?? null,
      taAplicacao: i.ta_aplicacao,
      taVista: i.ta_vista,
    });
    itensPorDisciplina.set(i.disciplina_id, lista);
  }
  const itemPorId = new Map([...itensPorDisciplina.values()].flat().map((i) => [i.id, i] as const));
  const paraVistaDaTurma = (
    (paraVistaRes.data ?? []) as {
      id: string;
      disciplina_id: string;
      tipo_avaliacao: string | null;
      data_avaliacao: string | null;
      conteudo_resumo: string | null;
      avaliacao_curriculo_id: string | null;
      vistas_de_avaliacao: { numero: number; status: string; rascunho_de?: string | null }[] | null;
      sessoes_de_aplicacao?:
        { numero: number; status: string; rascunho_de?: string | null }[] | null;
    }[]
  ).map((a) => {
    const item = a.avaliacao_curriculo_id ? itemPorId.get(a.avaliacao_curriculo_id) : undefined;
    /* Spec 024: a numeração conta a sessão salva e a nova em rascunho — nunca a sombra de edição, que repetiria o número. */
    return {
      ...a,
      sessoes: (a.vistas_de_avaliacao ?? [])
        .filter((v) => v.status === "ativo" && !v.rascunho_de)
        .map((v) => v.numero),
      sessoesDeAplicacao: (a.sessoes_de_aplicacao ?? [])
        .filter((p) => p.status === "ativo" && !p.rascunho_de)
        .map((p) => p.numero),
      rotulo: item ? rotuloDoItem(item) : (a.tipo_avaliacao ?? "Avaliação"),
    };
  });
  const ofertas = [...itensPorDisciplina.entries()].map(([disciplinaId, itens]) => ({
    disciplinaId,
    oferta: ofertaDaDisciplina({
      itens,
      avaliacoes: paraVistaDaTurma
        .filter((a) => a.disciplina_id === disciplinaId && a.data_avaliacao !== null)
        .map((a) => ({
          id: a.id,
          itemId: a.avaliacao_curriculo_id,
          tipo: a.tipo_avaliacao ?? "Avaliação",
          aplicacao: a.data_avaliacao as string,
          sessoes: a.sessoes,
        })),
    }),
  }));

  const turmaDoCurriculo = cursoRes.data as {
    curso?: { codigo?: string } | null;
    curriculo?: { curriculo_modelo?: string; duracao_semanas?: number | null } | null;
  } | null;
  const cursoPorCompetencias = turmaDoCurriculo?.curriculo?.curriculo_modelo === "competencias";

  return {
    feriadosNaFaixa: feriadosNaFaixa(
      feriadosRes.data ?? [],
      daLista("tipos_parada").map((l) => l.valor),
    ),
    semana,
    relogio,
    dias: janela.dias,
    sabadoAberto: janela.sabadoAberto,
    datasComLancamento,
    cursoCodigo: turmaDoCurriculo?.curso?.codigo ?? null,
    duracaoSemanasDoCurso: turmaDoCurriculo?.curriculo?.duracao_semanas ?? null,
    cursoPorCompetencias,
    unidades,
    atribuicoesPorUe,
    atribuicoesPorDisciplina,
    habilitacoes: (
      (dados.habilitacoes ?? []) as { instrutor_id: string; disciplina_id: string }[]
    ).map((h) => ({
      instrutorId: h.instrutor_id,
      disciplinaId: h.disciplina_id,
    })),
    regimeDaSemana: regimeDaSemanaLido,
    regimesOferecidos,
    temLancamentoSalvo: (
      (ocupacaoRes.data ?? []) as { turma_id?: string | null; rascunho?: boolean | null }[]
    ).some((o) => o.turma_id === dados.turmaId && o.rascunho !== true),
    errosDeLeitura: dados.erros,
    /*
     * ⚠️ **TODAS AS DISCIPLINAS ATIVAS, e não só as isentas de UE** — a `D-DSA-1` (08/10/2026) abriu a
     * aula sem UE para qualquer disciplina, e o formulário pede a disciplina antes da unidade.
     */
    /* ⚠️ Ordem alfabética NATURAL do código (2 antes de 10) — ajuste 5 do PR #40, o mesmo comparador da situação. */
    disciplinas: emOrdemNaturalDoCodigo(
      disciplinasDoCurso
        .filter((d) => d.status === "ativo")
        .map((d) => ({ id: d.id, codigo: d.cod_disciplina, nome: d.nome_disciplina })),
      (d) => d.codigo,
    ),
    avaliacoesParaVista: paraVistaDaTurma.map((a) => ({
      id: a.id,
      disciplinaId: a.disciplina_id,
      tipo: a.tipo_avaliacao ?? "Avaliação",
      aplicadaEm: a.data_avaliacao,
      titulo: a.conteudo_resumo,
      sessoes: a.sessoes,
      proximaSessao: a.sessoes.reduce((m, n) => Math.max(m, n), 0) + 1,
      sessoesDeAplicacao: a.sessoesDeAplicacao,
      itemId: a.avaliacao_curriculo_id,
      rotulo: a.rotulo,
    })),
    avaliacoesDoCurriculo: ofertas.flatMap(({ disciplinaId, oferta }) =>
      oferta.avaliacoes.map((o) => ({ ...o, disciplinaId })),
    ),
    /*
     * ⚠️ «X de Y aplicadas» é ACUMULADO ATÉ A SEMANA, como todo o painel — medido na captura de 14/10/2026: contando o
     *    ano inteiro, a semana 21 dizia «4 de 4» com só a PM 4 aplicada. O mesmo critério de «aplicada» da oferta (uma
     *    avaliação viva ligada ao item), cortado na data. ⚠️ A avaliação SEM item não some: vai contada ao lado
     *    (`avaliacoesAteASemana`), inclusive na disciplina cujo currículo carregado não tem avaliação.
     */
    avaliacoesPorDisciplina: [
      ...new Set([
        ...ofertas.map((o) => o.disciplinaId),
        ...paraVistaDaTurma.map((a) => a.disciplina_id),
      ]),
    ].flatMap((disciplinaId) => {
      const oferta = ofertas.find((o) => o.disciplinaId === disciplinaId)?.oferta ?? {
        avaliacoes: [],
        vistas: [],
      };
      const conta = avaliacoesAteASemana({
        oferta,
        avaliacoes: paraVistaDaTurma
          .filter((x) => x.disciplina_id === disciplinaId)
          .map((x) => ({
            itemId: x.avaliacao_curriculo_id,
            natureza: naturezaPeloTipo(x.tipo_avaliacao ?? ""),
            aplicacao: ateOFim(x.data_avaliacao) ? x.data_avaliacao : null,
          })),
        ate,
      });
      return conta.previstas > 0 || conta.semItem > 0 ? [{ disciplinaId, ...conta }] : [];
    }),
    /* ⚠️ Instrutor INATIVO não chega ao seletor (`RN-INST-02`). */
    instrutores: linhasDeInstrutor
      .filter((i) => i.status === undefined || i.status === "ativo")
      .map((i) => ({
        id: i.id,
        pg: i.posto_graduacao,
        especialidade: i.esp_hab_obs,
        nomeCompleto: i.nome_completo,
        nomeDeGuerra: i.nome_guerra,
      })),
    /* ⚠️ A escala de antiguidade é DADO (`RN-ANT-02`): o peso de cada P/G vive em `config_listas`. */
    escala: escalaDeLinhas(
      daLista("escala_antiguidade").map((l) => ({ valor: l.valor, ordem: l.ordem, ativo: true })),
    ),
    tecnicas: metodologias.map((l) => l.valor),
    tecnicasComSigla,
    tiposDeAvaliacao: daLista("tipos_avaliacao").map((l) => l.valor),
    instrumentos: instrumentosOferecidos(
      daLista("instrumentos_avaliacao").map((l) => ({
        id: l.id,
        valor: l.valor,
        rotulo: l.rotulo_exibicao ?? null,
        ativo: true,
      })),
    ),
    subtipos: tiposOferecidos(
      daLista("tipos_atividade").map((l) => ({
        id: l.id,
        valor: l.valor,
        ativo: true,
        metadados: (l.metadados ?? null) as TipoDeAtividade["metadados"],
      })),
    ).map((t) => ({
      id: t.id,
      valor: t.valor,
      rotulo: tiposDaLista.get(t.id)?.rotulo ?? t.valor,
      categoria: categoriaPeloTipo(t) as string,
    })),
    idsDeEstudoIndividual,
    marcasDeConflito,
    ocupacaoAcumulada: [
      ...(
        (acumuladaRes.data ?? []) as {
          fato_id: string;
          origem?: string;
          sessao_id?: string | null;
          data: string;
          disciplina_id: string | null;
          tempos_consumidos: number | null;
        }[]
      ).map((o) => ({
        /* O id do LANÇAMENTO, o mesmo das marcas de conflito (`emConflito` do painel de situação casa com ele). */
        fatoId: idDoLancamento({
          origem: o.origem ?? "",
          fatoId: o.fato_id,
          sessaoId: o.sessao_id,
        }),
        data: o.data,
        disciplinaId: o.disciplina_id,
        /* ⚠️ `tempos` é nulo em linha histórica — `?? 0` é o padrão da pasta para o que não foi medido. */
        ta: o.tempos_consumidos ?? 0,
      })),
      /*
       * `PEND-016-5`: o que não ocupa TA na grade soma no acumulado e não marca conflito — o id é próprio, e nenhuma
       * marca de conflito casa com ele.
       */
      ...(
        semPosicaoRes.data as {
          origem: string;
          data: string;
          disciplina_id: string | null;
          tempos: number;
        }[]
      ).map((o, n) => ({
        fatoId: `sem-posicao:${o.origem}:${o.data}:${n}`,
        data: o.data,
        disciplinaId: o.disciplina_id,
        ta: Number(o.tempos),
      })),
    ],
  };
}

/**
 * Lê a semana inteira e devolve a grade montada mais o catálogo de itens lançáveis — as duas metades
 * com a janela dos seis dias da semana.
 */
export async function lerSemanaDoDsa(
  supabase: ClienteDeServidor,
  entrada: {
    readonly turmaId: string;
    readonly cursoId: string;
    readonly ano: number;
    readonly numero: number;
    readonly sabadoPedido: boolean;
    readonly hoje: string;
    /** Spec 024 (RP-0): só a tela do DSA pede o rascunho; o papel e a planilha, nunca. */
    readonly comRascunho?: boolean;
  },
): Promise<SemanaDoDsa> {
  const todosOsSeis = diasDaTela({
    ano: entrada.ano,
    numero: entrada.numero,
    sabadoPedido: true,
    datasComLancamento: [],
  }).dias;
  const dados = await lerPeriodoDoDsa(supabase, {
    turmaId: entrada.turmaId,
    cursoId: entrada.cursoId,
    de: todosOsSeis[0] ?? entrada.hoje,
    ate: todosOsSeis[todosOsSeis.length - 1] ?? entrada.hoje,
    comConflitos: true,
    comRascunho: entrada.comRascunho === true,
  });
  return montarSemanaDoDsa(dados, entrada);
}

function fatoSemTa(
  id: string,
  origem: FatoDaSemana["origem"],
  data: string,
  conteudos: ReadonlyMap<string, ConteudoDoFato>,
): FatoDaSemana {
  return {
    fatoId: id,
    origem,
    data,
    taInicial: null,
    tempos: null,
    herdado: false,
    disciplina: null,
    conteudo: conteudos.get(id)?.conteudo ?? null,
    tecnica: conteudos.get(id)?.tecnica ?? null,
    instrutor: null,
    local: null,
  };
}

export type ExtrasDaImpressao = {
  /**
   * Bloco 21 (spec 037, TC-002): as leituras desta função que falharam — até aqui caíam no `?? []` em silêncio, e a
   * situação das disciplinas dizia «não tem disciplina com carga horária prevista» com a turma cheia delas.
   */
  readonly erros: readonly { readonly lista: string; readonly mensagem: string }[];
  /**
   * A CH prevista e a cumprida por disciplina — o rodapé corta pelas da semana (`SC-014`), e o
   * painel de situação usa as mesmas linhas (`RF-DSA-05`).
   */
  readonly execucao: readonly (ExecucaoDaDisciplina & {
    readonly disciplinaId: string;
    /** O *Nome no DSA* cadastrado (spec 017, FR-007) — o do cartão; o quadro de CH usa `nome`, inteiro. */
    readonly nomeNoDsa: string | null;
    /** `previsao_inicio_efetiva` — insumo da situação `atrasada` (item 8, 08/10/2026). */
    readonly previsaoInicio: string | null;
    /** `previsao_termino_efetiva` — idem. */
    readonly previsaoTermino: string | null;
  })[];
  /** As linhas de `responsaveis_curso`, já filtradas por `status = 'ativo'`. */
  readonly responsaveis: readonly ResponsavelDoCurso[];
  /**
   * Todas as datas com lançamento da turma — o piso e o teto das semanas da planilha de contingência
   * quando a turma não tem período cadastrado (`FR-030` da spec 015).
   *
   * ⚠️ **ATÉ 17/10/2026 ELAS ERAM O INSUMO DO «Nº DO DSA»** (convenção da aba CRONOS, `P-6`). O número
   * virou a semana corrida do curso (spec 016, FR-009; D-COR-1), que é conta de calendário e não as lê.
   */
  readonly datasComLancamentoDaTurma: readonly string[];
};

/**
 * As leituras que **só** o papel precisa (`T082`, `T083`) — cinco desde a sessão de aplicação (`RN-AV-12`).
 *
 * ⚠️ **ELA RODA EM PARALELO COM `lerSemanaDoDsa`, não depois** — as duas são independentes, e a
 * rota as põe no mesmo `Promise.all`. Em sequência seriam duas idas ao banco por impressão.
 */
export async function lerExtrasDaImpressao(
  supabase: ClienteDeServidor,
  entrada: { readonly turmaId: string; readonly cursoId: string },
): Promise<ExtrasDaImpressao> {
  /* ⚠️ As cinco em páginas até acabar (`DP-5`): a CH e as datas são as que o teto cortava. */
  const [execRes, respRes, aulasRes, avalRes, sessoesRes] = await Promise.all([
    lerTodasAsPaginas((f) =>
      supabase
        .from("vw_disciplinas_execucao")
        /*
         * ⚠️ `disciplina_id` entra para o quadro de situação casar a ocupação com a previsão.
         * ⚠️ As duas `previsao_*_efetiva` entraram em 08/10/2026 (item 8): são a previsão da turma, ou a
         *    padrão da grade, já resolvidas pela view — resolvê-las aqui seria a segunda tradução.
         */
        .select(
          "disciplina_id, cod_disciplina, nome_disciplina, nome_no_dsa, carga_horaria_tempos, ta_executados, turma_id, previsao_inicio_efetiva, previsao_termino_efetiva",
          contagemNaPrimeira(f),
        )
        .eq("turma_id", entrada.turmaId)
        .order("disciplina_id")
        .range(f.de, f.ate),
    ),
    /*
     * ⚠️ **A LINHA GERAL (`curso_id` nulo) ENTRA, e é ela que existe de verdade** — medido no
     * remoto em 05/10/2026: as **duas** linhas de `responsaveis_curso` são GERAL. Filtrar só pelo
     * curso deixaria o rodapé **sem assinatura nenhuma**, com cara de "não há responsável".
     */
    lerTodasAsPaginas((f) =>
      supabase
        .from("responsaveis_curso")
        .select(
          /*
           * ⚠️ `especialidade` entrou em 08/10/2026 (item 7): é o quadro que a assinatura imprime
           * entre parênteses, e até aqui ele não chegava ao rodapé.
           */
          "papel_assinatura, preenchimento, curso_id, vigente_de, vigente_ate, exibir_no_dsa, ordem, nome_completo, posto_graduacao, especialidade, funcao_descricao",
          contagemNaPrimeira(f),
        )
        .or(`curso_id.eq.${entrada.cursoId},curso_id.is.null`)
        .eq("status", "ativo")
        .order("codigo")
        .range(f.de, f.ate),
    ),
    lerTodasAsPaginas((f) =>
      supabase
        .from("registros_aula")
        .select("data", contagemNaPrimeira(f))
        .eq("turma_id", entrada.turmaId)
        .eq("status", "ativo")
        .eq("salvo", true)
        .not("ta_inicial", "is", null)
        .order("codigo")
        .range(f.de, f.ate),
    ),
    lerTodasAsPaginas((f) =>
      supabase
        .from("avaliacoes")
        .select("data_avaliacao", contagemNaPrimeira(f))
        .eq("turma_id", entrada.turmaId)
        .in("status", [...STATUS_DE_AVALIACAO_VIVA])
        .eq("salvo", true)
        .not("ta_inicial", "is", null)
        .order("codigo")
        .range(f.de, f.ate),
    ),
    /*
     * ⚠️ **A SESSÃO DE APLICAÇÃO É A MESMA PROVA, NUM OUTRO DIA** (`RN-AV-12`, 16/10/2026): a data dela é data com
     *    lançamento da turma, como a da 1ª sessão. (Até 17/10/2026 isto também segurava o «Nº do DSA»; o número
     *    virou a semana do curso, spec 016, e não depende mais de lançamento.)
     */
    lerTodasAsPaginas((f) =>
      supabase
        .from("sessoes_de_aplicacao")
        .select(
          "data, avaliacao:avaliacoes!sessoes_de_aplicacao_avaliacao_id_fkey!inner(turma_id, status)",
          contagemNaPrimeira(f),
        )
        .eq("avaliacao.turma_id", entrada.turmaId)
        .in("avaliacao.status", [...STATUS_DE_AVALIACAO_VIVA])
        .eq("status", "ativo")
        .eq("salvo", true)
        .not("ta_inicial", "is", null)
        .order("codigo")
        .range(f.de, f.ate),
    ),
  ]);

  const execucao = (
    (execRes.data ?? []) as {
      disciplina_id: string | null;
      cod_disciplina: string | null;
      nome_disciplina: string | null;
      nome_no_dsa: string | null;
      carga_horaria_tempos: number | null;
      ta_executados: number | null;
      previsao_inicio_efetiva: string | null;
      previsao_termino_efetiva: string | null;
    }[]
  ).map((d) => ({
    disciplinaId: d.disciplina_id ?? "",
    codigo: d.cod_disciplina ?? "",
    nome: d.nome_disciplina ?? "",
    nomeNoDsa: d.nome_no_dsa,
    prevista: d.carga_horaria_tempos ?? 0,
    /* ⚠️ **SEM corte por data** (`Q-2`) — é o `ta_executados` da view, como ele é. */
    cumprida: d.ta_executados ?? 0,
    previsaoInicio: d.previsao_inicio_efetiva,
    previsaoTermino: d.previsao_termino_efetiva,
  }));

  const responsaveis = (
    (respRes.data ?? []) as {
      papel_assinatura: string;
      preenchimento: string;
      curso_id: string | null;
      vigente_de: string;
      vigente_ate: string | null;
      exibir_no_dsa: boolean | null;
      ordem: number | null;
      nome_completo: string | null;
      posto_graduacao: string | null;
      especialidade: string | null;
      funcao_descricao: string | null;
    }[]
  ).map((r) => ({
    /*
     * ⚠️ **A COLUNA É `papel_assinatura`, E A PRIMEIRA ESCRITA DISTO PEDIU `papel`.** O tipo do
     * domínio chama o campo `papel` — o banco chama a coluna `papel_assinatura`, medido em
     * `lib/tipos/database.ts`. Um `select` com o nome errado devolve **erro do PostgREST**, e o
     * `?? []` seguinte o transformaria em *"nenhum responsável"*: o rodapé sairia **em branco** com
     * cara de "não há responsável cadastrado nesta data", que é afirmação diferente e plausível.
     */
    papel: r.papel_assinatura as ResponsavelDoCurso["papel"],
    preenchimento: (r.preenchimento === "dinamico_usuario_logado"
      ? "dinamico_usuario_logado"
      : "fixo") as ResponsavelDoCurso["preenchimento"],
    cursoId: r.curso_id,
    vigenteDe: r.vigente_de,
    vigenteAte: r.vigente_ate,
    exibirNoDsa: r.exibir_no_dsa !== false,
    ordem: r.ordem ?? 1,
    nomeCompleto: r.nome_completo,
    postoGraduacao: r.posto_graduacao,
    especialidade: r.especialidade,
    funcaoDescricao: r.funcao_descricao ?? "",
  }));

  const datas = [
    ...((aulasRes.data ?? []) as { data: string }[]).map((a) => a.data),
    ...((avalRes.data ?? []) as { data_avaliacao: string }[]).map((a) => a.data_avaliacao),
    ...((sessoesRes.data ?? []) as { data: string }[]).map((p) => p.data),
  ];

  const erros: { lista: string; mensagem: string }[] = [];
  for (const [res, lista] of [
    [execRes, "situação das disciplinas"],
    [respRes, "responsáveis"],
    [aulasRes, "datas das aulas"],
    [avalRes, "datas das avaliações"],
    [sessoesRes, "sessões de aplicação"],
  ] as const) {
    if (res.error) erros.push({ lista, mensagem: res.error.message });
  }
  return { execucao, responsaveis, datasComLancamentoDaTurma: datas, erros };
}

/** Spec 023 (FR-001): as linhas de dia inteiro da semana, com o tipo e a abrangência. Só tira coluna de linha. */
function feriadosNaFaixa(linhas: readonly unknown[], siglas: readonly string[]): FeriadoNaFaixa[] {
  type L = {
    codigo: string;
    data: string;
    descricao: string;
    impacto: string;
    tipo: { valor: string } | null;
    turmas: readonly string[];
  };
  return (linhas as L[])
    .filter((l) => l.impacto === "dia_inteiro")
    .map((l) => ({
      codigo: l.codigo,
      data: l.data,
      descricao: l.descricao,
      tipo: tipoDaLinha({ tipo: l.tipo?.valor ?? null, descricao: l.descricao }, siglas),
      tipoGravado: l.tipo !== null,
      restrito: l.turmas.length > 0,
      turmasEscolhidas: l.turmas.length,
    }));
}

/** As paradas da semana no formato do domínio (spec 014). Só tira coluna de linha. */
function paradasDaSemana(
  dias: readonly unknown[],
  trs: readonly unknown[],
): import("@/lib/dominio/dsa/dia-bloqueado").ParadaDoDia[] {
  type D = {
    codigo: string;
    data: string;
    turma_id: string | null;
    ta_inicial: number | null;
    tempos: number | null;
    motivo: string;
    status: string;
    tipo: { valor: string } | null;
  };
  type T = {
    codigo: string;
    data: string;
    turma_id: string | null;
    ta_inicial: number | null;
    tempos_consumidos: number | null;
    descricao: string;
    status: string;
  };
  return [
    ...(dias as D[]).map((d) => ({
      data: d.data,
      turmaId: d.turma_id,
      taInicial: d.ta_inicial,
      tempos: d.tempos,
      tipo: d.tipo?.valor ?? "NT",
      motivo: d.motivo,
      status: d.status,
      destino: "dia_parado" as const,
      codigo: d.codigo,
    })),
    ...(trs as T[]).map((t) => ({
      data: t.data,
      turmaId: t.turma_id,
      taInicial: t.ta_inicial,
      tempos: t.tempos_consumidos,
      tipo: "TR",
      motivo: t.descricao,
      status: t.status,
      destino: "atividade" as const,
      codigo: t.codigo,
    })),
  ];
}
