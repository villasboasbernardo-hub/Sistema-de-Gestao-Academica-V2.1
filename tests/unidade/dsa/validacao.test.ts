/**
 * `lib/validacao/dsa.ts` — o esquema do bloco, os quatro tipos e as regras cruzadas
 * (`RF-DSA-04`, `RF-AVAL-04` a `06`, `RF-EXTRA-01`, `Q-1`, `Q-8` · spec 013, PR 2).
 *
 * ⚠️ **O QUE ESTE ARQUIVO PROVA É QUE O ESQUEMA DIZ O MESMO QUE OS `CHECK` DO BANCO.** Cada caso
 * negativo aqui tem um irmão em `supabase/tests/116_dsa.sql`: se os dois discordarem, a pessoa vê
 * `23514` — *"violação de restrição"* — em vez da frase em português, e o requisito de mensagem
 * (`RNF-USA-03`) deixa de valer sem que nada acuse.
 *
 * ⚠️ **E A MENSAGEM É ASSERIDA, não só o veredito.** Um esquema que recusasse tudo com *"dados
 * inválidos"* passaria em qualquer teste que só perguntasse `success === false`.
 */
import { describe, expect, it } from "vitest";

import {
  esquemaDaAtualizacao,
  esquemaDaEdicao,
  esquemaDaExclusao,
  esquemaDoBloco,
  esquemaDoEstudoIndividualDaSemana,
  esquemaDoMovimento,
} from "@/lib/validacao/dsa";

const ID = "11111111-1111-4111-8111-111111111111";
const OUTRO = "22222222-2222-4222-8222-222222222222";

const aulaBase = {
  tipo: "aula" as const,
  turmaId: ID,
  cursoId: ID,
  data: "2026-04-06",
  taInicial: 1,
  tempos: 2,
  local: "Sala 03",
  unidadeEnsinoId: ID,
  disciplinaId: null,
  conteudo: "Navegação costeira",
  tecnica: "EO",
  instrutorId: ID,
};

/** A primeira mensagem, que é a que a tela mostra. */
function recusa(entrada: unknown): string | null {
  const r = esquemaDoBloco.safeParse(entrada);
  return r.success ? null : (r.error.issues[0]?.message ?? "");
}

/** A primeira mensagem do esquema do movimento. */
function recusaDoMovimento(entrada: unknown): string | null {
  const r = esquemaDoMovimento.safeParse(entrada);
  return r.success ? null : (r.error.issues[0]?.message ?? "");
}

describe("`RF-DSA-04` · a aula", () => {
  it("com UE é aceita", () => {
    expect(esquemaDoBloco.safeParse(aulaBase).success).toBe(true);
  });

  it("UE **e** disciplina juntas é recusado — uma fonte só", () => {
    expect(recusa({ ...aulaBase, disciplinaId: OUTRO })).toContain("não as duas");
  });

  it("sem UE e sem disciplina é recusado — e a frase pede a disciplina, a primeira escolha", () => {
    expect(recusa({ ...aulaBase, unidadeEnsinoId: null })).toBe("Escolha a disciplina da aula.");
  });

  /*
   * ⚠️ **O CASO QUE DISCRIMINA A `D-DSA-1` — E O VEREDITO VIROU EM 08/10/2026**, junto com o irmão no
   * `116` (DoD 8). Até ali ele era RECUSADO: sem UE só valia em disciplina isenta da `Q-1`, e a tela
   * mandava um `disciplinaSemUe` para dizer quando. A isenção virou regra geral e o campo saiu.
   */
  it("`D-DSA-1` · sem UE em QUALQUER disciplina, com tópico, é aceita", () => {
    expect(
      esquemaDoBloco.safeParse({
        ...aulaBase,
        unidadeEnsinoId: null,
        disciplinaId: OUTRO,
        conteudo: "Tem tópico",
      }).success,
    ).toBe(true);
  });

  it("`Q-1` · sem UE e SEM tópico é recusado — o tópico substitui a UE", () => {
    expect(
      recusa({
        ...aulaBase,
        unidadeEnsinoId: null,
        disciplinaId: OUTRO,
        conteudo: "",
      }),
    ).toContain("tópico");
  });

  it("sem quem ministra, a frase diz o que escolher — e não «identificador inválido»", () => {
    expect(recusa({ ...aulaBase, instrutorId: "" })).toBe("Escolha quem ministra a aula.");
  });

  it("o TA vai de 1 a 12, e a faixa é a do `CHECK` do banco", () => {
    expect(recusa({ ...aulaBase, taInicial: 0 })).toContain("começa em 1");
    expect(recusa({ ...aulaBase, taInicial: 13 })).toContain("até 12");
    expect(recusa({ ...aulaBase, tempos: 0 })).toContain("ao menos um tempo");
  });

  it("a data só entra em `AAAA-MM-DD` — o formato do banco e da URL não muda", () => {
    expect(recusa({ ...aulaBase, data: "06/04/2026" })).toContain("AAAA-MM-DD");
  });

  it("texto vazio vira AUSÊNCIA, não string vazia — a convenção do banco", () => {
    const r = esquemaDoBloco.safeParse({ ...aulaBase, local: "   " });
    expect(r.success && r.data.tipo === "aula" && r.data.local).toBeNull();
  });
});

describe("`RF-AVAL-04` e `RF-AVAL-06` · a avaliação e o fiscal", () => {
  const avaliacaoBase = {
    tipo: "avaliacao" as const,
    turmaId: ID,
    cursoId: ID,
    data: "2026-04-07",
    taInicial: 1,
    tempos: 2,
    local: null,
    disciplinaId: ID,
    tipoAvaliacao: "Prova Escrita",
    instrutorId: ID,
    conteudo: null,
    tecnica: null,
    fiscalId: null,
    nomeFiscalExterno: null,
  };

  it("com fiscal interno é aceita", () => {
    expect(esquemaDoBloco.safeParse({ ...avaliacaoBase, fiscalId: OUTRO }).success).toBe(true);
  });

  it("com fiscal EXTERNO é aceita — ele pode ser de fora do cadastro", () => {
    expect(
      esquemaDoBloco.safeParse({ ...avaliacaoBase, nomeFiscalExterno: "CC SOUZA (HNMD)" }).success,
    ).toBe(true);
  });

  it("os dois fiscais juntos é recusado", () => {
    expect(recusa({ ...avaliacaoBase, fiscalId: OUTRO, nomeFiscalExterno: "CC SOUZA" })).toContain(
      "não os dois",
    );
  });

  it("sem tipo de avaliação é recusado", () => {
    expect(recusa({ ...avaliacaoBase, tipoAvaliacao: "  " })).toContain("tipo da avaliação");
  });
});

describe("`RN-AVAL-02` · a vista é a segunda data do MESMO fato", () => {
  it("ela chega com o `avaliacaoId`, e não com disciplina nem instrutor", () => {
    const r = esquemaDoBloco.safeParse({
      tipo: "vista_prova",
      avaliacaoId: ID,
      turmaId: ID,
      data: "2026-04-09",
      taInicial: 3,
      tempos: 1,
      local: null,
    });
    expect(r.success).toBe(true);
  });

  it("sem o `avaliacaoId` é recusada — não há fato novo a criar", () => {
    expect(
      recusa({
        tipo: "vista_prova",
        turmaId: ID,
        data: "2026-04-09",
        taInicial: 3,
        tempos: 1,
        local: null,
      }),
    ).not.toBeNull();
  });
});

describe("`RF-EXTRA-01` e `Q-8` · a atividade não letiva", () => {
  const atividadeBase = {
    tipo: "atividade" as const,
    turmaId: ID,
    data: "2026-04-06",
    taInicial: 1,
    tempos: 2,
    local: null,
    tipoAtividadeId: "33333333-3333-4333-8333-333333333333",
    descricao: "Palestra de segurança",
    instrutorId: null,
    responsavelExterno: null,
  };

  it("com responsável EXTERNO é aceita — a planilha traz entidade e palestrante de fora", () => {
    expect(esquemaDoBloco.safeParse({ ...atividadeBase, responsavelExterno: "DOEP" }).success).toBe(
      true,
    );
  });

  it("instrutor do cadastro E responsável externo juntos é recusado", () => {
    expect(recusa({ ...atividadeBase, instrutorId: OUTRO, responsavelExterno: "DOEP" })).toContain(
      "não os dois",
    );
  });

  it("de escopo GLOBAL é aceita — `turmaId` nulo é escopo, não falta de dado", () => {
    expect(esquemaDoBloco.safeParse({ ...atividadeBase, turmaId: null }).success).toBe(true);
  });

  it("spec 014, FR-011 · sem o TIPO (uuid da lista) é recusada — nenhuma sigla entra", () => {
    expect(recusa({ ...atividadeBase, tipoAtividadeId: "AD" })).toContain("tipo");
    expect(recusa({ ...atividadeBase, tipoAtividadeId: "" })).toContain("tipo");
  });

  it("spec 014, FR-020 · a quantidade de alunos é inteira, de 1 a 999, e opcional", () => {
    expect(esquemaDoBloco.safeParse({ ...atividadeBase, quantidadeAlunos: 4 }).success).toBe(true);
    expect(recusa({ ...atividadeBase, quantidadeAlunos: 0 })).toContain("ao menos 1");
    expect(recusa({ ...atividadeBase, quantidadeAlunos: 2.5 })).toContain("inteiro");
  });

  /*
   * ⚠️ **A DISCIPLINA DA AEC (item 1b, 08/10/2026)** — as três condições do `CHECK`
   * `ativ_disciplina_so_aec_da_turma`, repetidas para a recusa chegar como frase. A terceira (do
   * curso da turma) só o banco sabe: o irmão está no `121`.
   */
  it("AEC de turma COM disciplina é aceita — e sem ela também, porque é opcional", () => {
    expect(esquemaDoBloco.safeParse({ ...atividadeBase, disciplinaId: OUTRO }).success).toBe(true);
    expect(esquemaDoBloco.safeParse(atividadeBase).success).toBe(true);
  });

  it("AEC GLOBAL com disciplina é recusada — ela vale para todas as turmas", () => {
    expect(recusa({ ...atividadeBase, turmaId: null, disciplinaId: OUTRO })).toBe(
      "Atividade de todas as turmas não leva disciplina.",
    );
  });

  /*
   * ⚠️ **FR-002 da spec 029 (Bloco 14, item 2) · O «O QUE É» VAZIO PASSA NO ESQUEMA E CHEGA NULO** *(decisão de
   *    Bernardo Villas Boas, 27/10/2026; D-5)*. O esquema não conhece a categoria — o tipo é um `uuid` —, então ele não
   *    pode saber se a atividade é Estudo Individual: a obrigatoriedade fora do EI passou para `recusaPelaCategoria`
   *    (`tests/unidade/categoria-pelo-tipo.test.ts`) e para o `CHECK` `ativ_descricao_fora_do_estudo_individual`.
   *    Aqui vale a convenção do banco: vazio é AUSÊNCIA, e não string vazia.
   * ⚠️ **É O CASO QUE VIRA**: até a spec 029 o esquema recusava com *"Escreva o que é a atividade."* para toda
   *    categoria — e com isso o Estudo Individual sem descrição nunca chegava à ação.
   */
  it("spec 029, FR-002 · a descrição VAZIA é aceita e chega NULA", () => {
    const r = esquemaDoBloco.safeParse({ ...atividadeBase, descricao: "" });
    expect(r.success ? null : r.error.issues[0]?.message).toBeNull();
    expect(r.success && r.data.tipo === "atividade" ? r.data.descricao : "não chegou").toBeNull();
  });

  it("spec 029, FR-002 · só de espaços também chega nula, e a nula passa", () => {
    const branca = esquemaDoBloco.safeParse({ ...atividadeBase, descricao: "   " });
    expect(
      branca.success && branca.data.tipo === "atividade" ? branca.data.descricao : "não chegou",
    ).toBeNull();
    expect(recusa({ ...atividadeBase, descricao: null })).toBeNull();
  });

  it("controle: a descrição escrita chega APARADA, e não nula", () => {
    const r = esquemaDoBloco.safeParse({ ...atividadeBase, descricao: "  Leitura dirigida  " });
    expect(r.success && r.data.tipo === "atividade" ? r.data.descricao : "não chegou").toBe(
      "Leitura dirigida",
    );
  });

  /*
   * RA-4 (Bloco 18, spec 033): o «Conta como», o vínculo «Cumpre» e a OM do responsável de fora. Os irmãos no banco são
   * `ativ_conta_como_*`, `ativ_um_vinculo`, `ativ_vinculo_so_de_turma` e `ativ_om_so_do_externo` (pgTAP 156).
   */
  describe("RA-4 · Conta como, Cumpre e a OM", () => {
    const PREVISTA = "44444444-4444-4444-8444-444444444444";
    const APOINST = "55555555-5555-4555-8555-555555555555";

    it("sem os campos novos, chegam NULOS — o padrão do tipo e nenhum vínculo (efeito zero)", () => {
      const r = esquemaDoBloco.safeParse(atividadeBase);
      expect(r.success && r.data.tipo === "atividade" ? r.data : null).toMatchObject({
        contaComo: null,
        atividadePrevistaId: null,
        apoinstId: null,
        responsavelExternoOm: null,
      });
    });

    it("as quatro classificações passam; qualquer outra é recusada com a frase", () => {
      for (const c of ["CHD", "AEC", "TAD", "TR"]) {
        expect(recusa({ ...atividadeBase, contaComo: c })).toBeNull();
      }
      expect(recusa({ ...atividadeBase, contaComo: "Estudo_Individual" })).toBe(
        "Escolha como a atividade conta: TA da disciplina, AEC, TAD ou TR.",
      );
    });

    it("um vínculo de cada vez — a AEC prevista OU a APOINST", () => {
      expect(recusa({ ...atividadeBase, atividadePrevistaId: PREVISTA })).toBeNull();
      expect(recusa({ ...atividadeBase, apoinstId: APOINST })).toBeNull();
      expect(recusa({ ...atividadeBase, atividadePrevistaId: PREVISTA, apoinstId: APOINST })).toBe(
        "A atividade cumpre uma AEC prevista OU uma APOINST, não as duas.",
      );
    });

    it("a atividade de TODAS as turmas não cumpre vínculo de uma turma", () => {
      expect(recusa({ ...atividadeBase, turmaId: null, apoinstId: APOINST })).toBe(
        "A atividade de todas as turmas não cumpre AEC prevista nem APOINST de uma turma.",
      );
    });

    it("a OM só com o nome de fora; aparada, e vazia vira nula", () => {
      expect(recusa({ ...atividadeBase, responsavelExternoOm: "CIAARA-30" })).toBe(
        "A OM é do responsável de fora: escreva o nome junto.",
      );
      const r = esquemaDoBloco.safeParse({
        ...atividadeBase,
        responsavelExterno: "Palestrante convidado",
        responsavelExternoOm: "  DHN  ",
      });
      expect(
        r.success && r.data.tipo === "atividade" ? r.data.responsavelExternoOm : "não chegou",
      ).toBe("DHN");
      const vazia = esquemaDoBloco.safeParse({
        ...atividadeBase,
        responsavelExterno: "Palestrante convidado",
        responsavelExternoOm: "   ",
      });
      expect(
        vazia.success && vazia.data.tipo === "atividade" ? vazia.data.responsavelExternoOm : "x",
      ).toBeNull();
      expect(
        recusa({
          ...atividadeBase,
          responsavelExterno: "Palestrante",
          responsavelExternoOm: "O".repeat(121),
        }),
      ).toBe("A OM vai até 120 letras.");
    });

    it("na edição: ausente não mexe, nulo apaga, e os dois vínculos juntos são recusados", () => {
      const ausente = esquemaDaAtualizacao.safeParse({
        origem: "atividade_nao_letiva",
        fatoId: ID,
      });
      expect(ausente.success ? ausente.data.contaComo : "x").toBeUndefined();
      const nulo = esquemaDaAtualizacao.safeParse({
        origem: "atividade_nao_letiva",
        fatoId: ID,
        contaComo: null,
        atividadePrevistaId: null,
      });
      expect(nulo.success ? [nulo.data.contaComo, nulo.data.atividadePrevistaId] : "x").toEqual([
        null,
        null,
      ]);
      const dois = esquemaDaAtualizacao.safeParse({
        origem: "atividade_nao_letiva",
        fatoId: ID,
        atividadePrevistaId: PREVISTA,
        apoinstId: APOINST,
      });
      expect(dois.success ? null : dois.error.issues[0]?.message).toBe(
        "A atividade cumpre uma AEC prevista OU uma APOINST, não as duas.",
      );
    });
  });
});

describe("`Q-7` · o Estudo Individual da semana", () => {
  it("pede turma, ano e semana, nas faixas normativas", () => {
    expect(
      esquemaDoEstudoIndividualDaSemana.safeParse({ turmaId: ID, ano: 2026, semana: 15 }).success,
    ).toBe(true);
    expect(
      esquemaDoEstudoIndividualDaSemana.safeParse({ turmaId: ID, ano: 2026, semana: 54 }).success,
    ).toBe(false);
    expect(
      esquemaDoEstudoIndividualDaSemana.safeParse({ turmaId: ID, ano: 2019, semana: 1 }).success,
    ).toBe(false);
  });
});

describe("⚠️ a união é DISCRIMINADA, e é isso que impede combinação impossível", () => {
  it("tipo desconhecido é recusado", () => {
    expect(recusa({ tipo: "reposicao", turmaId: ID })).not.toBeNull();
  });

  /*
   * ⚠️ **ESTE É O CASO QUE JUSTIFICA A UNIÃO.** Com um objeto de campos opcionais, uma aula com
   * fiscal e uma avaliação sem disciplina seriam **válidas** — e o banco recusaria depois, com
   * `23514`. Aqui o campo que não pertence ao tipo é simplesmente ignorado pelo esquema, e o que
   * **falta** é cobrado.
   */
  it("avaliação sem disciplina é recusada, mesmo mandando os campos de aula", () => {
    expect(
      recusa({
        tipo: "avaliacao",
        turmaId: ID,
        cursoId: ID,
        data: "2026-04-07",
        taInicial: 1,
        tempos: 1,
        local: null,
        unidadeEnsinoId: ID,
        tipoAvaliacao: "Prova Escrita",
        instrutorId: ID,
        conteudo: null,
        tecnica: null,
        fiscalId: null,
        nomeFiscalExterno: null,
      }),
    ).not.toBeNull();
  });
});

describe("`RF-DSA-07` · mover, editar e excluir — os esquemas do PR 4", () => {
  const MOVIMENTO = {
    fatoId: ID,
    origem: "aula" as const,
    data: "2026-04-09",
    taInicial: 5,
  };

  it("o movimento pede o fato, a ORIGEM, o dia e o tempo", () => {
    const r = esquemaDoMovimento.safeParse(MOVIMENTO);
    expect(r.success).toBe(true);
    /* ⚠️ `tempos` AUSENTE significa «não mexa no tamanho» — mover é trocar de lugar. */
    expect(r.success && r.data.tempos).toBeUndefined();
    expect(r.success && r.data.unidadeEnsinoId).toBeNull();
  });

  /*
   * ⚠️ **A ORIGEM É OBRIGATÓRIA PORQUE O IDENTIFICADOR NÃO DIZ DE QUE TABELA VEIO.** São três
   * tabelas, e a vista de prova é a MESMA linha da avaliação em outras quatro colunas
   * (`RN-AVAL-02`) — sem a origem, a ação teria de procurar nas três por tentativa.
   */
  it("origem desconhecida é recusada, com a frase e não com um `42703` depois", () => {
    expect(recusaDoMovimento({ ...MOVIMENTO, origem: "reposicao" })).toContain("Origem");
  });

  it("as quatro origens reais são aceitas", () => {
    for (const origem of ["aula", "avaliacao", "vista_prova", "atividade_nao_letiva"]) {
      expect(esquemaDoMovimento.safeParse({ ...MOVIMENTO, origem }).success, origem).toBe(true);
    }
  });

  it("o destino respeita a faixa de TA do banco, e a data o formato ISO", () => {
    expect(recusaDoMovimento({ ...MOVIMENTO, taInicial: 13 })).toContain("até 12");
    expect(recusaDoMovimento({ ...MOVIMENTO, data: "09/04/2026" })).toContain("AAAA-MM-DD");
  });

  it("`Q-1` · a unidade de ensino pode vir no mesmo ato — é a catraca da linha histórica", () => {
    const r = esquemaDoMovimento.safeParse({ ...MOVIMENTO, unidadeEnsinoId: OUTRO });
    expect(r.success && r.data.unidadeEnsinoId).toBe(OUTRO);
  });

  /*
   * ⚠️ **ESTE É O CASO QUE A SPEC 011 PAGOU CARO:** `undefined` é *"não mandou"* e `null` é
   * *"apague"*. Um esquema que os confundisse apagaria o que a tela não enviou — lá, um campo fora
   * da tela mandando `null` apagava o vínculo de instrutor **a cada gravação de perfil**, e nenhuma
   * tela mostrava isso na hora.
   */
  it("na edição, campo AUSENTE é diferente de campo NULO", () => {
    const soLocal = esquemaDaEdicao.safeParse({
      fatoId: ID,
      origem: "aula",
      local: "Sala 03",
    });
    expect(soLocal.success).toBe(true);
    expect(soLocal.success && "instrutorId" in soLocal.data).toBe(false);

    const apagaLocal = esquemaDaEdicao.safeParse({ fatoId: ID, origem: "aula", local: "   " });
    /* Texto em branco vira AUSÊNCIA de valor — a convenção do banco, e aqui ela é `null`. */
    expect(apagaLocal.success && apagaLocal.data.local).toBeNull();
  });

  it("a edição aceita só o fato e a origem — e a ação é quem recusa «nada mudou»", () => {
    expect(esquemaDaEdicao.safeParse({ fatoId: ID, origem: "aula" }).success).toBe(true);
  });

  it("a exclusão pede o fato e a origem, e NADA mais", () => {
    expect(esquemaDaExclusao.safeParse({ fatoId: ID, origem: "avaliacao" }).success).toBe(true);
    expect(esquemaDaExclusao.safeParse({ origem: "avaliacao" }).success).toBe(false);
  });
});

describe("`RN-RESP-1` · o nome livre da atividade no cartão de edição (emenda de 15/10/2026)", () => {
  it("o nome livre viaja sozinho, e ausente continua sendo «não mexi»", () => {
    const r = esquemaDaAtualizacao.safeParse({
      fatoId: ID,
      origem: "atividade_nao_letiva",
      responsavelExterno: "DOEP",
    });
    expect(r.success && r.data.responsavelExterno).toBe("DOEP");
    const sem = esquemaDaAtualizacao.safeParse({ fatoId: ID, origem: "atividade_nao_letiva" });
    expect(sem.success && "responsavelExterno" in sem.data).toBe(false);
  });

  it("trocar um pelo outro (o novo preenchido, o antigo nulo) é aceito nos dois esquemas", () => {
    for (const esquema of [esquemaDaAtualizacao, esquemaDaEdicao]) {
      expect(
        esquema.safeParse({
          fatoId: ID,
          origem: "atividade_nao_letiva",
          instrutorId: OUTRO,
          responsavelExterno: null,
        }).success,
      ).toBe(true);
      expect(
        esquema.safeParse({
          fatoId: ID,
          origem: "atividade_nao_letiva",
          instrutorId: null,
          responsavelExterno: "Palestrante de fora",
        }).success,
      ).toBe(true);
    }
  });

  it("os dois preenchidos são recusados com frase, nos dois esquemas — o `CHECK` recusaria com 23514", () => {
    for (const esquema of [esquemaDaAtualizacao, esquemaDaEdicao]) {
      const r = esquema.safeParse({
        fatoId: ID,
        origem: "atividade_nao_letiva",
        instrutorId: OUTRO,
        responsavelExterno: "DOEP",
      });
      expect(r.success).toBe(false);
      expect(r.success ? "" : r.error.issues[0]?.message).toContain("não os dois");
    }
  });
});

/*
 * `RN-AV-12` (spec 014, emenda de 15/10/2026; desenho aprovado em 16/10/2026): *"…é UMA prova com N sessões de
 * aplicação, não N provas."* E A2 do mesmo desenho: o instrumento da prova sem item.
 */
describe("`RN-AV-12` · a sessão de aplicação e o instrumento da prova sem item", () => {
  const sessaoBase = {
    tipo: "sessao_aplicacao" as const,
    avaliacaoId: ID,
    turmaId: ID,
    data: "2026-04-09",
    taInicial: 6,
    tempos: 1,
    local: "Sala 03",
  };

  it("a sessão chega com a prova (`avaliacaoId`) e o horário — sem aplicador, sem fiscal, sem número", () => {
    const r = esquemaDoBloco.safeParse(sessaoBase);
    expect(r.success).toBe(true);
    expect(r.success && r.data).toEqual(sessaoBase);
  });

  it("sem a prova é recusada — e a prova não escolhida na tela (texto vazio) leva a frase do que escolher", () => {
    const semProva: Record<string, unknown> = { ...sessaoBase };
    delete semProva["avaliacaoId"];
    expect(recusa(semProva)).not.toBeNull();
    expect(recusa({ ...sessaoBase, avaliacaoId: "" })).toBe(
      "Escolha a prova deste dia de aplicação.",
    );
  });

  it("a faixa de TA é a do banco", () => {
    expect(recusa({ ...sessaoBase, taInicial: 13 })).toContain("até 12");
  });

  it("a origem `sessao_aplicacao` é aceita em mover, editar, atualizar e excluir", () => {
    const fato = { fatoId: ID, origem: "sessao_aplicacao" };
    expect(
      esquemaDoMovimento.safeParse({ ...fato, data: "2026-04-09", taInicial: 3 }).success,
    ).toBe(true);
    expect(esquemaDaEdicao.safeParse({ ...fato, local: null }).success).toBe(true);
    expect(esquemaDaAtualizacao.safeParse({ ...fato, tempos: 2 }).success).toBe(true);
    expect(esquemaDaExclusao.safeParse(fato).success).toBe(true);
  });

  it("A2 · a avaliação aceita o instrumento, e sem ele ele chega NULO (não ausente)", () => {
    const avaliacao = {
      tipo: "avaliacao" as const,
      turmaId: ID,
      cursoId: ID,
      data: "2026-04-07",
      taInicial: 1,
      tempos: 2,
      local: null,
      disciplinaId: ID,
      tipoAvaliacao: "Prova Escrita",
      instrutorId: ID,
      conteudo: null,
      tecnica: null,
      fiscalId: null,
      nomeFiscalExterno: null,
    };
    const sem = esquemaDoBloco.safeParse(avaliacao);
    expect(sem.success && sem.data.tipo === "avaliacao" && sem.data.instrumentoId).toBeNull();
    const com = esquemaDoBloco.safeParse({ ...avaliacao, instrumentoId: OUTRO });
    expect(com.success && com.data.tipo === "avaliacao" && com.data.instrumentoId).toBe(OUTRO);
    expect(recusa({ ...avaliacao, instrumentoId: "PP" })).toBe("Identificador inválido.");
  });

  it("A2 · na edição, instrumento ausente é «não mexa» e nulo é «apague»", () => {
    const ausente = esquemaDaAtualizacao.safeParse({ fatoId: ID, origem: "avaliacao" });
    expect(ausente.success && "instrumentoId" in ausente.data).toBe(false);
    const nulo = esquemaDaAtualizacao.safeParse({
      fatoId: ID,
      origem: "avaliacao",
      instrumentoId: null,
    });
    expect(nulo.success && nulo.data.instrumentoId).toBeNull();
  });
});
