/**
 * O esquema do **bloco** do DSA — um só, para o formulário e para a Server Action
 * (`RF-DSA-04`, `RF-AVAL-04` a `06`, `RF-EXTRA-01`, `Q-1`, `Q-8` · spec 013, PR 2).
 *
 * ⚠️ **O MESMO ESQUEMA NOS DOIS LADOS, E É ISSO QUE O TORNA ÚTIL.** Server Action é endpoint HTTP
 * de fato: validar só no formulário deixa a regra alcançável por chamada direta, que é o defeito
 * que o BRIEF §2 proíbe nominalmente — e que esta base já pagou com o mínimo de senha existindo só
 * no `minLength` do campo.
 *
 * ⚠️ **É UMA UNIÃO DISCRIMINADA POR `tipo`, e não um objeto com tudo opcional.** Com campos
 * opcionais, uma avaliação sem disciplina e uma aula com fiscal seriam **válidas** — o esquema
 * aceitaria combinações que o banco recusa, e a recusa chegaria como `23514` em vez de frase. A
 * união faz o compilador e o `safeParse` concordarem com os `CHECK` do PR B.
 *
 * ⚠️ **O CONTRATO DO ÉPICO 12 É ESTE TIPO.** O motor de prévia vai produzir `Bloco[]` por função
 * pura e chamar a **mesma** `lancar()`; nada aqui pode depender de formulário.
 */
import { z } from "zod";

import { CONTA_COMO } from "@/lib/dominio/categoria-pelo-tipo";
import { TA_MAXIMO } from "@/lib/dominio/dsa/horario-do-bloco";

/** `aaaa-mm-dd`. ⚠️ **O formato do banco e da URL não muda** (restrição de Bernardo). */
const data = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "A data precisa estar no formato AAAA-MM-DD.");

const uuid = z.string().uuid("Identificador inválido.");

/**
 * O Tempo de Aula inicial.
 *
 * ⚠️ **O TETO É `TA_MAXIMO`, LIDO DO DOMÍNIO — e ele vale 12 porque o `CHECK` do banco vale 12**
 * (`reg_aula_ta_valido`, medido). Escrever `12` aqui faria dois números para a mesma regra, e o dia
 * em que o `CHECK` mudasse a tela recusaria o que o banco aceita.
 */
const ta = z
  .number()
  .int("O Tempo de Aula é um número inteiro.")
  .min(1, "O Tempo de Aula começa em 1.")
  .max(TA_MAXIMO, `O Tempo de Aula vai até ${TA_MAXIMO}.`);

const tempos = z
  .number()
  .int("A quantidade de tempos é um número inteiro.")
  .min(1, "O bloco tem ao menos um tempo.")
  .max(TA_MAXIMO, `O bloco vai até ${TA_MAXIMO} tempos.`);

/** Texto que, vazio, é **ausência** e não string vazia — a convenção do banco. */
const textoOuNulo = z
  .string()
  .trim()
  .transform((v) => (v === "" ? null : v))
  .nullable();

/**
 * RA-4 (Bloco 18, spec 033): a OM do responsável de fora — texto aparado, vazio vira nulo, até 120 letras (o irmão no
 * banco é `ativ_om_so_do_externo`, que também a exige com o nome).
 */
const omDoExterno = z
  .string()
  .trim()
  .max(120, "A OM vai até 120 letras.")
  .transform((v) => (v === "" ? null : v))
  .nullable();

/**
 * RA-4: COMO a atividade conta — `CHD` («TA da disciplina»), `AEC`, `TAD` ou `TR`. Nulo é o padrão do tipo. A regra que
 * depende da classificação do tipo (EI e Apoio não trocam; o `CHD` exige disciplina) é da ação, por
 * `recusaPelaCategoria`; o banco tem os irmãos (`ativ_conta_como_*`, `conta_como_fora_da_cht`).
 */
const contaComo = z.enum(CONTA_COMO, {
  message: "Escolha como a atividade conta: TA da disciplina, AEC, TAD ou TR.",
});

/**
 * Os **demais instrutores** do lançamento (spec 014, FR-046): o 2º nome de *"CC A. / 1ºTen B."*, como veio —
 * texto, porque nem todo segundo nome é do cadastro. Nada vai para `observacoes`.
 */
const outrosInstrutores = z
  .array(z.string().trim().min(1, "O nome do outro instrutor não pode ficar vazio.").max(120))
  .max(5, "Até cinco outros instrutores.")
  .default([]);

/**
 * Os **instrutores adicionais** da aula (Bloco 16, RD-9): ids do cadastro, cada um com os TA inteiros na própria carga.
 * A habilitação, o repetido e quem ministra são conferidos na ação (`recusaDosAdicionais`, `conferirHabilitacao`).
 */
const instrutoresAdicionais = z
  .array(z.string().uuid("Escolha o instrutor adicional pela lista."))
  .max(10, "Até dez instrutores adicionais.");

const comum = {
  turmaId: uuid,
  cursoId: uuid,
  data,
  taInicial: ta,
  tempos,
  local: textoOuNulo,
};

/**
 * A aula (`RF-DSA-04`, `Q-1`, `D-DSA-1`).
 *
 * ⚠️ **UE **OU** DISCIPLINA-COM-TÓPICO, nunca as duas — e o esquema diz o MESMO que os três
 * `CHECK` do banco.** Sem isto, a tela mandaria as duas e o banco recusaria com `23514`: a pessoa
 * veria *"violação de restrição"* em vez de *"informe a unidade de ensino ou a disciplina"*.
 *
 * ⚠️ **SEM UE, EM QUALQUER DISCIPLINA, DESDE A `D-DSA-1`** *(decisão de Bernardo Villas Boas,
 * 08/10/2026)*. Até ali o caminho sem UE valia só para a disciplina isenta da `Q-1`
 * (`app.disciplina_sem_ue`), e o esquema carregava um `disciplinaSemUe` vindo da tela para saber
 * quando aceitar. A isenção virou regra geral, o campo saiu, e o que sobra é o que o banco confere:
 * sem UE, a aula aponta a disciplina **e** traz o tópico. A UE continua sendo o caminho que alimenta
 * o controle por UE — a tela avisa quando ela falta (`RN-DEG-02`: alerta, não bloqueio).
 */
const aula = z
  .object({
    tipo: z.literal("aula"),
    ...comum,
    unidadeEnsinoId: uuid.nullable(),
    disciplinaId: uuid.nullable(),
    conteudo: textoOuNulo,
    tecnica: textoOuNulo,
    /* ⚠️ Campo vazio chega como texto vazio: a frase diz o que escolher, e não "identificador". */
    instrutorId: z.string().uuid("Escolha quem ministra a aula."),
    instrutoresAdicionais: instrutoresAdicionais.default([]),
    outrosInstrutores,
  })
  .superRefine((v, ctx) => {
    const temUe = v.unidadeEnsinoId !== null;
    const temDisciplina = v.disciplinaId !== null;
    if (temUe && temDisciplina) {
      ctx.addIssue({
        code: "custom",
        path: ["unidadeEnsinoId"],
        message: "Informe a unidade de ensino ou a disciplina, não as duas.",
      });
      return;
    }
    if (!temUe && !temDisciplina) {
      ctx.addIssue({
        code: "custom",
        path: ["disciplinaId"],
        message: "Escolha a disciplina da aula.",
      });
      return;
    }
    /* Sem UE, o tópico é o único lugar que diz o que foi dado (`Q-1`, `D-DSA-1`). */
    if (temDisciplina && (v.conteudo === null || v.conteudo.trim() === "")) {
      ctx.addIssue({
        code: "custom",
        path: ["conteudo"],
        message: "Aula sem unidade de ensino precisa do tópico escrito.",
      });
    }
  });

/**
 * A avaliação, com o fiscal **interno ou externo** (`RF-AVAL-04`, `RF-AVAL-06`).
 *
 * ⚠️ **OS CAMPOS DO FISCAL SÃO INLINE, E NÃO UMA INTERSEÇÃO — e a primeira versão usava `.and()`.**
 * `z.discriminatedUnion` exige que cada membro seja um objeto **discriminável**, e uma interseção
 * não expõe o discriminador: o `tsc` reprovou com *"Type 'undefined' is not assignable to type
 * 'PropValues'"*, que não diz nada sobre fiscal. Compor por `.and()` é mais elegante e **não
 * funciona aqui**.
 *
 * ⚠️ O desenho fiscal interno × externo é o que `avaliacoes` já tem no banco (`fiscal_id` ×
 * `nome_fiscal_externo`): é o que permite registrar quem fiscalizou sem inventar cadastro.
 */
const avaliacao = z
  .object({
    tipo: z.literal("avaliacao"),
    ...comum,
    disciplinaId: z.string().uuid("Escolha a disciplina da avaliação."),
    tipoAvaliacao: z.string().trim().min(1, "Escolha o tipo da avaliação."),
    instrutorId: z.string().uuid("Escolha o responsável pela avaliação."),
    conteudo: textoOuNulo,
    tecnica: textoOuNulo,
    fiscalId: uuid.nullable(),
    nomeFiscalExterno: textoOuNulo,
    /*
     * Spec 014, FR-039: a avaliação do currículo que esta cumpre. OBRIGATÓRIA quando a disciplina tem item — e isso
     * a ação confere no banco (o esquema não sabe se a disciplina tem item). As UEs abordadas, a faixa
     * *"U.E. 3 a 6"*, são texto e não consomem TA de UE (FR-033).
     */
    avaliacaoCurriculoId: uuid.nullable().default(null),
    /*
     * A2 do desenho de 15/10/2026 (aprovado em 16/10/2026): o INSTRUMENTO da prova SEM item do currículo, opcional.
     * Com item, a ação grava NULO (o instrumento é o do item); sem item, só um dos oferecidos — e quem confere isso
     * é a ação, pela lista do banco (`instrumentoNaGravacao`), porque o esquema não sabe quais estão ativos.
     */
    instrumentoId: uuid.nullable().default(null),
    uesAbordadas: textoOuNulo.default(null),
    outrosInstrutores,
  })
  .superRefine((v, ctx) => {
    if (v.fiscalId !== null && v.nomeFiscalExterno !== null) {
      ctx.addIssue({
        code: "custom",
        path: ["nomeFiscalExterno"],
        message: "Escolha um fiscal do cadastro ou escreva o nome de fora, não os dois.",
      });
    }
  });

/**
 * A vista de prova (`RF-AVAL-05`, `RN-AVAL-02`).
 *
 * ⚠️ **ELA NÃO É UM FATO NOVO: é a segunda data do MESMO fato.** `avaliacoes` guarda aplicação e
 * vista na mesma linha (`RN-AVAL-02`), então a vista chega com o `avaliacaoId` e só posiciona as
 * colunas `*_vista`. Criar outra linha faria a CHD contar duas vezes.
 */
const vistaProva = z
  .object({
    tipo: z.literal("vista_prova"),
    avaliacaoId: z.string().uuid("Escolha a avaliação desta vista."),
    turmaId: uuid,
    data,
    taInicial: ta,
    tempos,
    local: textoOuNulo,
    /*
     * Spec 014, FR-040 e FR-043: quem CONDUZ esta sessão — do cadastro ou de fora, não os dois. O NÚMERO da sessão
     * não vem da tela: a ação o calcula (o seguinte ao maior ativo), para duas abas não abrirem a mesma sessão.
     */
    conduzInstrutorId: uuid.nullable().default(null),
    conduzNomeExterno: textoOuNulo.default(null),
  })
  .superRefine((v, ctx) => {
    if (v.conduzInstrutorId !== null && v.conduzNomeExterno !== null) {
      ctx.addIssue({
        code: "custom",
        path: ["conduzNomeExterno"],
        message: "Escolha quem conduz do cadastro ou escreva o nome de fora, não os dois.",
      });
    }
  });

/**
 * A SESSÃO DE APLICAÇÃO — a 2ª, 3ª… sessão da MESMA prova (`RN-AV-12`, emenda de 15/10/2026; desenho aprovado em
 * 16/10/2026, opção A).
 *
 * > *"…é UMA prova com N sessões de aplicação, não N provas."* — `RN-AV-12`
 *
 * ⚠️ **ELA CHEGA COM O `avaliacaoId`, COMO A VISTA, e SEM aplicador nem fiscal**: os dois são os da avaliação. O
 *    NÚMERO da sessão também não vem da tela — a ação o calcula (o seguinte ao maior ativo, mínimo 2). A ação confere
 *    no banco que a prova é desta turma, está viva e foi aplicada no dia ou antes (`recusaDaSessaoDeAplicacao`).
 */
const sessaoAplicacao = z.object({
  tipo: z.literal("sessao_aplicacao"),
  avaliacaoId: z.string().uuid("Escolha a prova deste dia de aplicação."),
  turmaId: uuid,
  data,
  taInicial: ta,
  tempos,
  local: textoOuNulo,
});

const atividade = z
  .object({
    tipo: z.literal("atividade"),
    turmaId: uuid.nullable(),
    data,
    taInicial: ta,
    tempos,
    local: textoOuNulo,
    /*
     * ⚠️ **O TIPO, E NÃO A CATEGORIA** (spec 014, FR-011, `RF-EXTRA-01` emendada): o tipo vem da lista
     * administrável e a categoria sai dele, no banco (`app.categoria_pelo_tipo`) e na ação
     * (`categoriaPeloTipo`). As regras que dependem da categoria moram em `recusaPelaCategoria`.
     */
    tipoAtividadeId: z.string().uuid("Escolha o tipo da atividade."),
    /*
     * ⚠️ **O «O QUE É» SÓ É OBRIGATÓRIO FORA DO ESTUDO INDIVIDUAL** (spec 029, FR-002; decisão de Bernardo Villas Boas,
     *    27/10/2026). O esquema não conhece a categoria — ela sai do tipo, que aqui é um `uuid` —, então ele só APARA
     *    (vazio vira nulo, D-5) e quem recusa a ausência fora do EI é `recusaPelaCategoria`, com a mesma frase de antes;
     *    o banco tem o `CHECK` irmão, `ativ_descricao_fora_do_estudo_individual`. Até a spec 029 era `min(1)` aqui,
     *    para toda categoria.
     */
    descricao: textoOuNulo,
    instrutorId: uuid.nullable(),
    responsavelExterno: textoOuNulo,
    /*
     * ⚠️ **A DISCIPLINA DA AEC É OPCIONAL, E SÓ DA AEC** (item 1b do comando de 08/10/2026,
     * autorizado por Bernardo Villas Boas). O banco impõe as três condições pelo `CHECK`
     * `ativ_disciplina_so_aec_da_turma`; o esquema as repete para a recusa chegar como frase.
     */
    disciplinaId: uuid.nullable().default(null),
    /* Spec 014, FR-020: a quantidade de alunos do Apoio, opcional (não há cadastro de alunos). */
    quantidadeAlunos: z
      .number()
      .int("A quantidade de alunos é um número inteiro.")
      .min(1, "A quantidade de alunos é ao menos 1.")
      .max(999, "A quantidade de alunos vai até 999.")
      .nullable()
      .default(null),
    outrosInstrutores,
    /* RA-4 (Bloco 18): o «Conta como»; nulo = o padrão do tipo. */
    contaComo: contaComo.nullable().default(null),
    /*
     * RA-4/FR-003.3: o vínculo «Cumpre» — uma AEC prevista do currículo da turma OU uma APOINST planejada da turma, no
     * máximo uma, e nunca na atividade de todas as turmas. O banco confere que o alvo é da turma
     * (`app.conferir_vinculo_da_atividade`).
     */
    atividadePrevistaId: uuid.nullable().default(null),
    apoinstId: uuid.nullable().default(null),
    /*
     * Bloco 22 (spec 038, TC-031): ou um evento do catálogo das APOINST do PROENS vinculado à turma — o Operador registra
     * a APOINST realizada pelo DSA. Conta como o terceiro vínculo possível: ainda no máximo um.
     */
    apoinstEventoId: uuid.nullable().default(null),
    /* RA-4/FR-003.4: a OM do palestrante de fora (o nome segue em `responsavelExterno`). */
    responsavelExternoOm: omDoExterno.default(null),
  })
  .superRefine((v, ctx) => {
    if (
      [v.atividadePrevistaId, v.apoinstId, v.apoinstEventoId].filter((x) => x !== null).length > 1
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["apoinstId"],
        message: "A atividade cumpre uma AEC prevista OU uma APOINST, não as duas.",
      });
    }
    if (
      (v.atividadePrevistaId !== null || v.apoinstId !== null || v.apoinstEventoId !== null) &&
      v.turmaId === null
    ) {
      ctx.addIssue({
        code: "custom",
        path: [v.atividadePrevistaId !== null ? "atividadePrevistaId" : "apoinstId"],
        message: "A atividade de todas as turmas não cumpre AEC prevista nem APOINST de uma turma.",
      });
    }
    if (v.responsavelExternoOm !== null && v.responsavelExterno === null) {
      ctx.addIssue({
        code: "custom",
        path: ["responsavelExternoOm"],
        message: "A OM é do responsável de fora: escreva o nome junto.",
      });
    }
    if (v.disciplinaId !== null && v.turmaId === null) {
      ctx.addIssue({
        code: "custom",
        path: ["disciplinaId"],
        message: "Atividade de todas as turmas não leva disciplina.",
      });
    }
    if (v.instrutorId !== null && v.responsavelExterno !== null) {
      ctx.addIssue({
        code: "custom",
        path: ["responsavelExterno"],
        message: "Escolha um instrutor do cadastro ou escreva o responsável de fora, não os dois.",
      });
    }
  });

export const esquemaDoBloco = z.discriminatedUnion("tipo", [
  aula,
  avaliacao,
  sessaoAplicacao,
  vistaProva,
  atividade,
]);

export type Bloco = z.infer<typeof esquemaDoBloco>;

/** O Estudo Individual da semana inteira, em um clique (`Q-7`). */
export const esquemaDoEstudoIndividualDaSemana = z.object({
  turmaId: uuid,
  ano: z.number().int().min(2020).max(2099),
  semana: z.number().int().min(1).max(53),
});

/**
 * A ORIGEM de um fato da grade — a tabela em que ele vive.
 *
 * ⚠️ **ELA É PARÂMETRO DE TODAS AS TRÊS AÇÕES DO PR 4 (mover, editar, excluir), e não dedução.**
 * O `fatoId` é um `uuid` e **não diz** de que tabela veio: `registros_aula`, `avaliacoes` e
 * `atividades_nao_letivas` são três tabelas, e a vista de prova é a **mesma linha** da avaliação
 * com outras quatro colunas (`RN-AVAL-02`). Procurar o id nas três por tentativa custaria três
 * consultas e, pior, daria o veredito errado no dia em que dois ids coincidissem. A grade **já
 * sabe** a origem — ela vem de `vw_ocupacao_ta` — e a passa adiante.
 */
export const ORIGENS_DO_FATO = [
  "aula",
  "avaliacao",
  /* A 2ª, 3ª… sessão de aplicação (`sessoes_de_aplicacao`, `RN-AV-12`): o `fatoId` é o da SESSÃO. */
  "sessao_aplicacao",
  "vista_prova",
  "atividade_nao_letiva",
] as const;

const origem = z.enum(ORIGENS_DO_FATO, {
  message: "Origem do lançamento desconhecida.",
});

export type OrigemDoFatoValidada = (typeof ORIGENS_DO_FATO)[number];

/**
 * **Mover** um fato: o mesmo registro, em outro dia e/ou outro Tempo de Aula (`RF-DSA-07`,
 * `FR-030`, critério **7**).
 *
 * > *"Mover é `UPDATE` do mesmo registro, numa transação, preservando a auditoria."*
 * > — `spec.md` §3, história **H5**
 *
 * ⚠️ **`tempos` É OPCIONAL, E A AUSÊNCIA SIGNIFICA «não mexa nisso».** Mover é trocar de lugar, não
 * de tamanho: mandar o tamanho sempre obrigaria a tela a reenviá-lo, e um valor errado ali
 * **encolheria o bloco em silêncio** no meio de um arrastar-e-soltar. Quem muda o tamanho é
 * `editar`.
 *
 * ⚠️ **`unidadeEnsinoId` EXISTE AQUI POR CAUSA DA SEGUNDA METADE DA `Q-1`** (`FR-028`): a catraca
 * `reg_aula_ue_so_nula_no_historico` aceita UE nula **só em linha migrada e NUNCA EDITADA**. Mover
 * é editar — o gatilho carimba `editado_em` —, então a linha histórica sem UE **deixa de passar** no
 * `CHECK` no instante em que se move. A tela pede a UE **no mesmo ato**; sem ela, a ação recusa com
 * a frase da catraca em vez de deixar o banco responder `23514`.
 */
export const esquemaDoMovimento = z.object({
  fatoId: uuid,
  origem,
  data,
  taInicial: ta,
  tempos: tempos.optional(),
  unidadeEnsinoId: uuid.nullable().default(null),
});

export type Movimento = z.infer<typeof esquemaDoMovimento>;

/**
 * **Editar** um fato — e só o que a grade mostra (`FR-029`, `SC-012`).
 *
 * ⚠️ **O QUE ELE NÃO TOCA É O QUE IMPORTA: O CATÁLOGO** (`SC-012`). O `D-4` da planilha é
 * exatamente isso — *"instrutor, local e técnica são atributo DO ITEM do catálogo, não do
 * lançamento: trocar o instrutor de uma UE reescreve todo DSA passado"*. Aqui cada campo é **da
 * linha**, e editar um lançamento de março não muda nenhum outro.
 *
 * ⚠️ **TODO CAMPO É OPCIONAL, e `undefined` é «não mandou».** `null` é valor — *"apague o local"* —,
 * e um esquema que confundisse os dois **apagaria o que a tela não enviou**. É a mesma distinção que
 * derrubou o vínculo de instrutor na spec 011: um campo fora da tela mandando `null` apagava o
 * vínculo existente a cada gravação, e nenhuma tela mostrava isso na hora.
 */
const camposDaEdicao = z.object({
  fatoId: uuid,
  origem,
  tempos: tempos.optional(),
  local: textoOuNulo.optional(),
  conteudo: textoOuNulo.optional(),
  tecnica: textoOuNulo.optional(),
  instrutorId: uuid.nullable().optional(),
  unidadeEnsinoId: uuid.nullable().optional(),
  /* Spec 014, FR-046: os demais instrutores; `undefined` não mexe. */
  outrosInstrutores: z.array(z.string().trim().min(1).max(120)).max(5).optional(),
  /* Bloco 16 (RD-9): os instrutores adicionais da AULA; `undefined` não mexe. */
  instrutoresAdicionais: instrutoresAdicionais.optional(),
  /*
   * `RN-RESP-1` (emenda de 15/10/2026): o «outro responsável (nome livre)» da ATIVIDADE
   * (`atividades_nao_letivas.responsavel_externo`). Exclusivo com o instrutor do cadastro — o banco impõe pelo
   * `CHECK ativ_responsavel_exclusivo`, e a ação zera o outro lado ao gravar um.
   */
  responsavelExterno: textoOuNulo.optional(),
  /*
   * A2 do desenho de 15/10/2026: o instrumento da AVALIAÇÃO sem item do currículo. Só na origem `avaliacao`; com
   * item ligado, a ação grava nulo. `undefined` não mexe.
   */
  instrumentoId: uuid.nullable().optional(),
  /*
   * RA-4 (Bloco 18, spec 033): na ATIVIDADE, o «Conta como», o vínculo «Cumpre» e a OM do responsável de fora.
   * `undefined` não mexe; `null` apaga (o «Conta como» nulo volta ao padrão do tipo). A regra que depende da
   * classificação e do gravado é da ação (`classificacaoNaEdicao`, `responsavelNaEdicao`).
   */
  contaComo: contaComo.nullable().optional(),
  atividadePrevistaId: uuid.nullable().optional(),
  apoinstId: uuid.nullable().optional(),
  /* Bloco 22 (TC-031): o evento do catálogo das APOINST; escolhê-lo apaga os outros dois vínculos. */
  apoinstEventoId: uuid.nullable().optional(),
  responsavelExternoOm: omDoExterno.optional(),
});

/**
 * ⚠️ **INSTRUTOR DO CADASTRO OU NOME LIVRE, NÃO OS DOIS NA MESMA GRAVAÇÃO** (`RN-RESP-1`). Mandar um e omitir o outro
 * é o caminho normal — a ação apaga o outro lado. Mandar os dois preenchidos é contradição, e vira frase aqui em vez de
 * `23514` do banco.
 */
const exclusivo = (e: {
  instrutorId?: string | null | undefined;
  responsavelExterno?: string | null | undefined;
}) => !(e.instrutorId != null && e.responsavelExterno != null);
const FRASE_DO_EXCLUSIVO = {
  message: "Escolha um instrutor do cadastro ou escreva o outro responsável, não os dois.",
  path: ["responsavelExterno"],
};

/** RA-4: um vínculo no máximo — mandar os dois preenchidos é contradição (`ativ_um_vinculo`). */
const umVinculo = (e: {
  atividadePrevistaId?: string | null | undefined;
  apoinstId?: string | null | undefined;
  apoinstEventoId?: string | null | undefined;
}) => [e.atividadePrevistaId, e.apoinstId, e.apoinstEventoId].filter((x) => x != null).length <= 1;
const FRASE_DO_UM_VINCULO = {
  message: "A atividade cumpre uma AEC prevista OU uma APOINST, não as duas.",
  path: ["apoinstId"],
};

export const esquemaDaEdicao = camposDaEdicao
  .refine(exclusivo, FRASE_DO_EXCLUSIVO)
  .refine(umVinculo, FRASE_DO_UM_VINCULO);

export type Edicao = z.infer<typeof esquemaDaEdicao>;

/**
 * **Atualizar** um fato de uma vez — o cartão único (ajuste 1 do PR #40, Bernardo Villas Boas,
 * 08/10/2026): dia, tempo inicial, quantos tempos, disciplina/UE, tópico, quem ministra, técnica e
 * local, com **um** botão Gravar. É a edição mais o movimento, no mesmo esquema e na mesma transação.
 *
 * ⚠️ **AS MESMAS REGRAS DE `undefined`**: o que não foi mandado não é tocado; `null` apaga.
 * ⚠️ **UE E DISCIPLINA, UMA FONTE SÓ** (`reg_aula_ue_xor_disciplina`): com UE a disciplina é a dela;
 * sem UE, a da coluna, com o tópico obrigatório (`D-DSA-1`) — o banco confere o tópico.
 */
export const esquemaDaAtualizacao = camposDaEdicao
  .extend({
    data: data.optional(),
    taInicial: ta.optional(),
    disciplinaId: uuid.nullable().optional(),
  })
  .refine((e) => !(e.unidadeEnsinoId != null && e.disciplinaId != null), {
    message: "Escolha a unidade de ensino OU só a disciplina, não as duas.",
    path: ["disciplinaId"],
  })
  .refine(exclusivo, FRASE_DO_EXCLUSIVO)
  .refine(umVinculo, FRASE_DO_UM_VINCULO);

export type Atualizacao = z.infer<typeof esquemaDaAtualizacao>;

/**
 * **Excluir** um fato — e a exclusão é **lógica** (regra 4, `FR-031`).
 *
 * > *"Nada é apagado. Exclusão é LÓGICA (`status = 'inativo'`). Nenhuma tabela tem policy
 * > `FOR DELETE`, e isso é regra de negócio, não lacuna."*
 * > — `CLAUDE.md`, regra inviolável 4
 *
 * ⚠️ **NÃO HÁ `codigoDeConfirmacao` AQUI, e a diferença com a exclusão de instrutor é de NATUREZA.**
 * Lá a exclusão é **permanente** e exige o código digitado, porque é irreversível; aqui ela é
 * `status = 'inativo'`, e o lançamento volta reativando. A confirmação é a da **tela**, descrevendo
 * o efeito (`RNF-USA-03`) — pedir um código para uma exclusão reversível treinaria a pessoa a
 * digitar código sem ler.
 */
export const esquemaDaExclusao = z.object({
  fatoId: uuid,
  origem,
});

export type Exclusao = z.infer<typeof esquemaDaExclusao>;
