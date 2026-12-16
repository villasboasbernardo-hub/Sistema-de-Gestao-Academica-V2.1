/**
 * Bloco 25 (spec 041) — quem tem acesso só a EAD/semipresencial vê e escreve só nessas turmas, com SESSÃO REAL (DoD 4).
 *
 * O CASO QUE DISCRIMINA (DoD 8) é o **Ajudante com escopo EAD**: antes da migration `20261215183224` o escopo dele era
 * ignorado e ele via as presenciais; e o **Operador com escopo EAD** não via nada, e passa a ver as EAD.
 *
 * O cenário tem três cursos — só EAD, só presencial e MISTO — porque a modalidade é da TURMA (RN-MAT-04): o misto é o
 * que pega a regra escrita pelo curso. Cada módulo tem uma linha em cada turma, gravada pela chave de serviço.
 *
 * ⚠️ Regra 9.1: curso não se apaga, e turma com evento de DSA também não (`dsa_eventos_da_semana` é só de acréscimo). Os
 *    três cursos, as cinco turmas e os eventos são reaproveitados; o resto sai no começo e no fim.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { chaveLocal } from "./chaves-locais";

const URL_SUPABASE = chaveLocal("API_URL", "SUPABASE_URL_TESTE");
const CHAVE_ANON = chaveLocal("PUBLISHABLE_KEY", "SUPABASE_ANON_KEY_TESTE");
const CHAVE_SERVICO = chaveLocal("SECRET_KEY", "SUPABASE_SERVICE_ROLE_KEY_TESTE");

const DOMINIO = "ciaara.testeb25";
const SENHA = "senha-de-teste-com-12+";
/** Ano só desta amostra: as turmas dela ficam no banco, e outra suíte conta as turmas do ano dela. */
const ANO = 2057;
const DIA = `${ANO}-03-12`;

const servico = createClient(URL_SUPABASE, CHAVE_SERVICO, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const CONTAS = {
  encarregadoEad: ["encarregado_ensino_a_distancia", "ead_semipresencial"],
  operadorEad: ["operador_ensino_a_distancia", "ead_semipresencial"],
  ajudanteSoEad: ["ajudante_administracao_academica", "ead_semipresencial"],
  operadorSoEad: ["operador", "ead_semipresencial"],
  adminSoEad: ["admin", "ead_semipresencial"],
  ajudante: ["ajudante_administracao_academica", "geral"],
  operador: ["operador", "geral"],
} as const;
type Conta = keyof typeof CONTAS;
const RESTRITAS = [
  "encarregadoEad",
  "operadorEad",
  "ajudanteSoEad",
  "operadorSoEad",
  "adminSoEad",
] as const satisfies readonly Conta[];
const IRRESTRITAS = ["ajudante", "operador"] as const satisfies readonly Conta[];

const CURSOS = {
  ead: ["B25-EAD", "ead"],
  presencial: ["B25-PRE", "presencial"],
  misto: ["B25-MIS", "presencial"],
} as const;
type Curso = keyof typeof CURSOS;

const TURMAS = {
  ead: ["ead", "ead"],
  semipresencial: ["ead", "semipresencial"],
  eadDoMisto: ["misto", "ead"],
  presencialDoMisto: ["misto", "presencial"],
  presencial: ["presencial", "presencial"],
} as const;
type Turma = keyof typeof TURMAS;
const DENTRO = ["ead", "semipresencial", "eadDoMisto"] as const satisfies readonly Turma[];
const FORA = ["presencialDoMisto", "presencial"] as const satisfies readonly Turma[];

const sessoes = new Map<Conta, SupabaseClient>();
const sessao = (c: Conta) => sessoes.get(c)!;
const curso = {} as Record<Curso, string>;
const disciplina = {} as Record<Curso, string>;
const turma = {} as Record<Turma, string>;
const feriado = {} as Record<Turma | "geral", string>;
const evento = {} as Record<Turma, string>;
let instrutor = "";

const REGIME = {
  regime_tempos: 8,
  ta_duracao_min: 45,
  intervalo_manha_min: 10,
  intervalo_tarde_min: 10,
  hora_inicio_manha: "07:30",
  hora_inicio_tarde: "13:30",
  limite_diario_ead_horas: 4,
  vigente_de: "2020-01-01",
};

function conferir(o: string, error: { message: string } | null): void {
  if (error) throw new Error(`${o}: ${error.message}`);
}

async function inserir(tabela: string, linha: Record<string, unknown>): Promise<string> {
  const { data, error } = await servico.from(tabela).insert(linha).select("id").single();
  conferir(tabela, error);
  return (data as { id: string }).id;
}

/** O que a amostra grava e apaga por turma. */
const POR_TURMA = [
  "registros_aula",
  "avaliacoes",
  "atividades_nao_letivas",
  "cronograma_linhas",
  "alocacoes_de_sala",
  "dias_parados",
  "apoinst_eventos_turmas",
  "feriado_turma",
] as const;

async function limpar(): Promise<void> {
  const { data: cursos } = await servico.from("cursos").select("id").like("codigo", "B25-%");
  const ids = (cursos ?? []).map((c) => c.id as string);
  if (ids.length > 0) {
    const { data: turmas } = await servico.from("turmas").select("id").in("curso_id", ids);
    const t = (turmas ?? []).map((x) => x.id as string);
    if (t.length > 0) {
      for (const tabela of POR_TURMA) await servico.from(tabela).delete().in("turma_id", t);
      const { data: comEvento } = await servico
        .from("dsa_eventos_da_semana")
        .select("turma_id")
        .in("turma_id", t);
      const ficam = new Set((comEvento ?? []).map((e) => e.turma_id as string));
      const saem = t.filter((id) => !ficam.has(id));
      // A grade nasce com a turma (gatilho): sai só com a que sai.
      await servico.from("turma_disciplina").delete().in("turma_id", saem);
      conferir("apagar turmas", (await servico.from("turmas").delete().in("id", saem)).error);
    }
  }
  await servico.from("feriados").delete().like("descricao", "Prova B25%");
  await servico.from("apoinst_eventos").delete().like("atividade", "Prova B25%");
  await servico.from("instrutor_disciplina").delete().like("codigo", "VIN-B25-%");
  await servico.from("instrutores").delete().eq("codigo", "B25-INS");
  await servico.from("usuarios").delete().like("codigo", "USR-B25-%");
  for (let pagina = 1; pagina <= 20; pagina += 1) {
    const { data, error } = await servico.auth.admin.listUsers({ page: pagina, perPage: 200 });
    if (error || data.users.length === 0) break;
    for (const u of data.users) {
      if ((u.email ?? "").endsWith(`@${DOMINIO}`)) await servico.auth.admin.deleteUser(u.id);
    }
    if (data.users.length < 200) break;
  }
}

async function criarConta(c: Conta): Promise<void> {
  const email = `b25-${c.toLowerCase()}@${DOMINIO}`;
  const { data, error } = await servico.auth.admin.createUser({
    email,
    password: SENHA,
    email_confirm: true,
  });
  conferir(`conta ${c}`, error);
  const [perfil, escopo] = CONTAS[c];
  await inserir("usuarios", {
    codigo: `USR-B25-${c.toUpperCase()}`,
    auth_user_id: data.user!.id,
    email,
    nome: `Prova B25 ${c}`,
    perfil,
    escopo_curso: escopo,
  });
  const cliente = createClient(URL_SUPABASE, CHAVE_ANON, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  conferir(`login ${c}`, (await cliente.auth.signInWithPassword({ email, password: SENHA })).error);
  sessoes.set(c, cliente);
}

async function criarCurso(c: Curso): Promise<void> {
  const [codigo, modalidade] = CURSOS[c];
  const { data: existe } = await servico
    .from("cursos")
    .select("id")
    .eq("codigo", codigo)
    .maybeSingle();
  if (existe) curso[c] = existe.id as string;
  else {
    const { data, error } = await servico.rpc("criar_curso_com_regime", {
      p_curso: {
        codigo,
        nome_curso: `Curso ${c} do Bloco 25`,
        classificacao: "especial",
        modalidade,
        duracao_dias: 100,
      },
      p_regime: REGIME,
    });
    conferir(`curso ${c}`, error);
    curso[c] = (data as { id: string }).id;
  }
  const { data: d } = await servico
    .from("disciplinas")
    .select("id")
    .eq("curso_id", curso[c])
    .maybeSingle();
  disciplina[c] = d
    ? (d.id as string)
    : await inserir("disciplinas", {
        codigo: `DIS-B25-${c}`,
        curso_id: curso[c],
        cod_disciplina: "B25-1",
        nome_disciplina: `Disciplina do curso ${c}`,
        carga_horaria_tempos: 40,
      });
}

async function povoar(t: Turma, ordem: number, sala: string, tipoDeParada: string): Promise<void> {
  const [c, modalidade] = TURMAS[t];
  const { data: existe } = await servico
    .from("turmas")
    .select("id")
    .eq("curso_id", curso[c])
    .eq("turma", `T${ordem}`)
    .eq("ano_letivo", ANO)
    .maybeSingle();
  if (existe) turma[t] = existe.id as string;
  else {
    turma[t] = await inserir("turmas", {
      curso_id: curso[c],
      turma: `T${ordem}`,
      ano_letivo: ANO,
      status: "ativa",
      modalidade,
      data_inicio: `${ANO}-02-01`,
      data_termino: `${ANO}-11-30`,
    });
    await inserir("dsa_eventos_da_semana", {
      turma_id: turma[t],
      ano: ANO,
      semana: 11,
      tipo: "salvo",
    });
  }
  const turma_id = turma[t];
  await inserir("registros_aula", {
    codigo: `B25-AULA-${ordem}`,
    turma_id,
    curso_id: curso[c],
    disciplina_id: disciplina[c],
    instrutor_id: instrutor,
    data: DIA,
    ta_inicial: ordem,
    tempos_consumidos: 1,
    conteudo_resumo: "Aula da prova",
  });
  await inserir("avaliacoes", {
    codigo: `B25-AVAL-${ordem}`,
    turma_id,
    curso_id: curso[c],
    disciplina_id: disciplina[c],
    data_avaliacao: `${ANO}-03-13`,
    ta_inicial: ordem,
    tempos_consumidos: 1,
  });
  const { data: tipo } = await servico
    .from("config_listas")
    .select("id")
    .eq("lista", "tipos_atividade")
    .limit(1)
    .single();
  await inserir("atividades_nao_letivas", {
    codigo: `B25-ATIV-${ordem}`,
    turma_id,
    escopo: "turma",
    data: `${ANO}-03-14`,
    ta_inicial: ordem,
    tempos_consumidos: 1,
    tipo_atividade_id: (tipo as { id: string }).id,
    categoria_normativa: "AEC",
    descricao: "Atividade da prova",
  });
  await inserir("cronograma_linhas", {
    codigo: `CRL-B25-${ordem}`,
    turma_id,
    tipo: "tr",
    rotulo: "TEMPO RESERVA",
    sigla: "TR",
    ch_prevista: 4,
    ordem: 1,
  });
  await inserir("alocacoes_de_sala", {
    codigo: `ASL-B25-${ordem}`,
    turma_id,
    sala_id: sala,
    inicio: DIA,
    fim: DIA,
  });
  await inserir("dias_parados", {
    codigo: `DPA-B25-${ordem}`,
    turma_id,
    data: `${ANO}-03-15`,
    tipo_parada_id: tipoDeParada,
    motivo: "Parada da prova",
  });
  feriado[t] = await inserir("feriados", {
    codigo: `FER-B25-${ordem}`,
    ano: ANO,
    data: `${ANO}-04-${10 + ordem}`,
    descricao: `Prova B25 ${t}`,
  });
  await inserir("feriado_turma", { feriado_id: feriado[t], turma_id });
  evento[t] = await inserir("apoinst_eventos", {
    codigo: `APO-B25-${ordem}`,
    ano: ANO,
    numero: ordem,
    tipo: "evento",
    comissao: "Prova",
    atividade: `Prova B25 ${t}`,
    epoca_texto: "MAR",
    epoca_inicio: `${ANO}-03-01`,
    epoca_fim: `${ANO}-03-31`,
  });
  await inserir("apoinst_eventos_turmas", { evento_id: evento[t], turma_id });
}

beforeAll(async () => {
  await limpar();
  instrutor = await inserir("instrutores", {
    codigo: "B25-INS",
    posto_graduacao: "CT",
    esp_hab_obs: "-EF",
    nome_completo: "Instrutor do Bloco 25",
    categoria: "Militar",
    om: "CIAARA",
  });
  for (const c of Object.keys(CURSOS) as Curso[]) {
    await criarCurso(c);
    await inserir("instrutor_disciplina", {
      codigo: `VIN-B25-${c}`,
      instrutor_id: instrutor,
      disciplina_id: disciplina[c],
    });
  }
  const { data: listas } = await servico
    .from("config_listas")
    .select("id, lista")
    .in("lista", ["salas", "tipos_parada"]);
  const daLista = (nome: string) =>
    (listas as { id: string; lista: string }[]).find((l) => l.lista === nome)!.id;
  let ordem = 1;
  for (const t of Object.keys(TURMAS) as Turma[]) {
    await povoar(t, ordem, daLista("salas"), daLista("tipos_parada"));
    ordem += 1;
  }
  feriado.geral = await inserir("feriados", {
    codigo: "FER-B25-0",
    ano: ANO,
    data: `${ANO}-04-21`,
    descricao: "Prova B25 geral",
  });
  for (const c of Object.keys(CONTAS) as Conta[]) await criarConta(c);
}, 180_000);

afterAll(limpar, 60_000);

const nomes = (ids: readonly string[], mapa: Record<string, string>) =>
  Object.entries(mapa)
    .filter(([, id]) => ids.includes(id))
    .map(([nome]) => nome)
    .sort();

async function turmasEm(c: Conta, tabela: string): Promise<string[]> {
  const coluna = tabela === "turmas" || tabela === "vw_turmas_rotulo" ? "id" : "turma_id";
  const { data, error } = await sessao(c)
    .from(tabela)
    .select(coluna)
    .in(coluna, Object.values(turma));
  expect(error, `${tabela}: ${error?.message}`).toBeNull();
  const ids = (data as unknown as Record<string, string>[]).map((l) => l[coluna] as string);
  return nomes([...new Set(ids)], turma);
}

/** Módulo → a tabela ou view de onde ele lê. */
const MODULOS: Readonly<Record<string, string>> = {
  Turmas: "turmas",
  "Grade da turma": "turma_disciplina",
  "DSA, aulas": "registros_aula",
  "DSA, publicação": "dsa_eventos_da_semana",
  Avaliações: "avaliacoes",
  Atividades: "atividades_nao_letivas",
  "Cronograma por turma": "cronograma_linhas",
  "Cronograma por sala": "alocacoes_de_sala",
  "Cronograma por instrutor": "vw_cronograma_fatos_por_instrutor",
  "Ocupação e conflitos": "vw_ocupacao_ta",
  "Dias parados": "dias_parados",
  "Feriado de turma": "feriado_turma",
  "ApoInst por turma": "apoinst_eventos_turmas",
  "Painel e contagens": "vw_carga_horaria_turma",
  "Tetos da turma": "vw_conformidade_tetos",
  "CHD por fato": "vw_chd_por_fato",
};

describe("Bloco 25 · LEITURA por módulo", () => {
  for (const [modulo, tabela] of Object.entries(MODULOS)) {
    it(`${modulo} (${tabela}) · só EAD e semipresencial para quem é restrito; tudo para quem não é`, async () => {
      for (const c of RESTRITAS) expect(await turmasEm(c, tabela), c).toEqual([...DENTRO].sort());
      for (const c of IRRESTRITAS)
        expect(await turmasEm(c, tabela), c).toEqual([...DENTRO, ...FORA].sort());
    });
  }

  it("Cursos e disciplinas · o curso EAD e o misto; o só presencial, não", async () => {
    for (const [c, esperado] of [
      ...RESTRITAS.map((r) => [r, ["ead", "misto"]] as const),
      ...IRRESTRITAS.map((r) => [r, ["ead", "misto", "presencial"]] as const),
    ]) {
      const cursos = await sessao(c).from("cursos").select("id").in("id", Object.values(curso));
      expect(
        nomes(
          (cursos.data ?? []).map((l) => l.id as string),
          curso,
        ),
        c,
      ).toEqual(esperado);
      for (const [tabela, coluna] of [
        ["disciplinas", "id"],
        ["instrutor_disciplina", "disciplina_id"],
      ] as const) {
        const { data } = await sessao(c)
          .from(tabela)
          .select(coluna)
          .in(coluna, Object.values(disciplina));
        const ids = (data as unknown as Record<string, string>[]).map((l) => l[coluna] as string);
        expect(nomes(ids, disciplina), `${c} · ${tabela}`).toEqual(esperado);
      }
    }
  });

  it("Feriados · o geral e os das turmas dela; o de turma presencial SOME, em vez de virar geral", async () => {
    for (const c of RESTRITAS) {
      const { data } = await sessao(c)
        .from("feriados")
        .select("id")
        .in("id", Object.values(feriado));
      expect(
        nomes(
          (data ?? []).map((l) => l.id as string),
          feriado,
        ),
        c,
      ).toEqual([...DENTRO, "geral"].sort());
    }
    const { data } = await sessao("operador")
      .from("feriados")
      .select("id")
      .in("id", Object.values(feriado));
    expect(data?.length).toBe(6);
  });

  it("ApoInst · o catálogo mostra só os eventos ligados às turmas dela", async () => {
    for (const c of RESTRITAS) {
      const { data } = await sessao(c)
        .from("apoinst_eventos")
        .select("id")
        .in("id", Object.values(evento));
      expect(
        nomes(
          (data ?? []).map((l) => l.id as string),
          evento,
        ),
        c,
      ).toEqual([...DENTRO].sort());
    }
    const { data } = await sessao("ajudante")
      .from("apoinst_eventos")
      .select("id")
      .in("id", Object.values(evento));
    expect(data?.length).toBe(5);
  });

  it("Auditoria · quem tem o recurso na matriz e é restrito lê VAZIO", async () => {
    // Uma exclusão de verdade, pela função: é ela que grava o rastro.
    const { data: vazia, error } = await servico
      .from("turmas")
      .insert({
        curso_id: curso.presencial,
        turma: "T7",
        ano_letivo: ANO,
        status: "planejada",
        modalidade: "presencial",
      })
      .select("id, codigo")
      .single();
    conferir("turma vazia", error);
    const { error: eExcluir } = await sessao("ajudante").rpc("excluir_turma", {
      p_turma_id: vazia!.id,
      p_codigo_confirmacao: vazia!.codigo,
    });
    expect(eExcluir, eExcluir?.message).toBeNull();
    for (const c of ["encarregadoEad", "ajudanteSoEad", "adminSoEad"] as const) {
      const { data } = await sessao(c).from("exclusoes_registradas").select("id");
      expect(data, c).toEqual([]);
    }
    const { data } = await sessao("ajudante").from("exclusoes_registradas").select("id");
    expect(data?.length).toBeGreaterThan(0);
  });
});

describe("Bloco 25 · ESCRITA — turma fora do escopo é recusada pelo banco", () => {
  const ESCREVEM = [
    "encarregadoEad",
    "operadorEad",
    "ajudanteSoEad",
    "operadorSoEad",
    "adminSoEad",
  ] as const;
  const aula = (t: Turma, tempo: number) => ({
    codigo: `B25-ESCRITA-${t}`,
    turma_id: turma[t],
    curso_id: curso[TURMAS[t][0]],
    disciplina_id: disciplina[TURMAS[t][0]],
    instrutor_id: instrutor,
    data: `${ANO}-03-19`,
    ta_inicial: tempo,
    tempos_consumidos: 1,
    conteudo_resumo: "Escrita da prova",
  });

  for (const c of ESCREVEM) {
    it(`${c} · lança aula na EAD, e é recusado (42501) nas presenciais`, async () => {
      for (const t of FORA) {
        const { error } = await sessao(c).from("registros_aula").insert(aula(t, 7));
        expect(error?.code, t).toBe("42501");
      }
      const { error } = await sessao(c).from("registros_aula").insert(aula("ead", 7));
      expect(error, error?.message).toBeNull();
      await servico.from("registros_aula").delete().eq("codigo", "B25-ESCRITA-ead");
    });
  }

  it("turma · cria EAD; não cria presencial, não converte EAD em presencial e não edita a presencial", async () => {
    const s = sessao("encarregadoEad");
    const nova = (modalidade: string) => ({
      curso_id: curso.misto,
      turma: modalidade === "ead" ? "T8" : "T9",
      ano_letivo: ANO,
      status: "planejada",
      modalidade,
    });
    expect((await s.from("turmas").insert(nova("presencial"))).error?.code).toBe("42501");
    const criada = await s.from("turmas").insert(nova("ead")).select("id").single();
    expect(criada.error, criada.error?.message).toBeNull();

    const converter = await s
      .from("turmas")
      .update({ modalidade: "presencial" })
      .eq("id", criada.data!.id);
    expect(converter.error?.code).toBe("42501");

    const alheia = await s
      .from("turmas")
      .update({ turma: "T99" })
      .eq("id", turma.presencialDoMisto)
      .select("id");
    expect(alheia.data).toEqual([]);
  });

  it("curso misto · o que vale para todas as turmas dele não se altera; no curso só EAD, altera-se", async () => {
    const s = sessao("encarregadoEad");
    const mudar = (c: Curso) =>
      s
        .from("disciplinas")
        .update({ nome_disciplina: `Disciplina do curso ${c}` })
        .eq("id", disciplina[c])
        .select("id");
    expect((await mudar("misto")).data).toEqual([]);
    expect((await mudar("presencial")).data).toEqual([]);
    expect((await mudar("ead")).data?.length).toBe(1);
    // Controle: quem não é restrito altera o misto.
    const livre = await sessao("ajudante")
      .from("disciplinas")
      .update({ nome_disciplina: "Disciplina do curso misto" })
      .eq("id", disciplina.misto)
      .select("id");
    expect(livre.data?.length).toBe(1);
  });

  it("o que alcança todas as turmas é recusado: feriado, parâmetro e atividade geral", async () => {
    for (const c of ["encarregadoEad", "adminSoEad"] as const) {
      const s = sessao(c);
      const feriadoNovo = { ano: ANO, data: `${ANO}-05-01`, descricao: "Prova B25 novo" };
      expect((await s.from("feriados").insert(feriadoNovo)).error?.code, c).toBe("42501");
      // Spec 044: a licença de todas as turmas também não (o `adminSoEad` a tem na matriz; o escopo a nega).
      const { data: lp } = await servico
        .from("config_listas")
        .select("id")
        .eq("lista", "tipos_parada")
        .eq("valor", "LP")
        .single();
      const licenca = { ...feriadoNovo, tipo_parada_id: (lp as { id: string }).id };
      expect((await s.from("feriados").insert(licenca)).error?.code, c).toBe("42501");
      const sala = {
        lista: "salas",
        valor: "Sala B25",
        rotulo_exibicao: "Sala B25",
        metadados: { ambiente_virtual: false },
      };
      expect((await s.from("config_listas").insert(sala)).error?.code, c).toBe("42501");
    }
  });

  it("a tela sabe o que o escopo retira do perfil, e nada é retirado de quem não é restrito", async () => {
    const negadas = async (c: Conta) => {
      const { data, error } = await sessao(c).rpc("permissoes_negadas_pelo_escopo");
      conferir(`negadas ${c}`, error);
      return new Set((data as { recurso: string }[]).map((l) => l.recurso));
    };
    for (const r of [
      "calendario",
      "licenca_de_todas_as_turmas",
      "parametros",
      "atividades_globais",
      "auditoria",
      "cronograma",
    ])
      expect((await negadas("adminSoEad")).has(r), r).toBe(true);
    expect((await negadas("ajudante")).size).toBe(0);
    // Os dois perfis da Divisão já nascem sem isso na matriz.
    expect((await negadas("encarregadoEad")).size).toBe(0);
  });

  it("sala ocupada por turma presencial aparece ocupada, só com a sala e o período", async () => {
    const ler = async (c: Conta) => {
      const r = await sessao(c).rpc("ocupacao_de_salas_fora_do_alcance", { p_ano: ANO });
      conferir(`ocupação ${c}`, r.error);
      return r.data as Record<string, unknown>[];
    };
    for (const c of RESTRITAS) {
      const linhas = await ler(c);
      expect(linhas, c).toHaveLength(FORA.length);
      expect(Object.keys(linhas[0]!).sort(), c).toEqual(["fim", "inicio", "sala_id"]);
    }
    for (const c of IRRESTRITAS) expect(await ler(c), c).toHaveLength(0);
  });

  it("funções de dono · contagens, impedimentos e exclusão da turma presencial do curso misto são recusados", async () => {
    const s = sessao("encarregadoEad");
    const alvo = { p_turma_id: turma.presencialDoMisto };
    expect((await s.rpc("contagens_da_turma", alvo)).error?.code).toBe("P0002");
    expect((await s.rpc("impedimentos_de_exclusao_da_turma", alvo)).error?.code).toBe("42501");
    expect(
      (await s.rpc("excluir_turma", { ...alvo, p_codigo_confirmacao: "qualquer" })).error?.code,
    ).toBe("42501");
    const { data } = await s.rpc("impedimentos_de_exclusao_das_turmas", {
      p_turmas: Object.values(turma),
    });
    const ids = (data as { registro_id: string }[]).map((l) => l.registro_id);
    expect(nomes(ids, turma)).toEqual([...DENTRO].sort());
    // E o Admin restrito não apaga a presencial com registros, nem lê o impacto do feriado (que lista todas).
    const a = sessao("adminSoEad");
    const { data: codigo } = await servico
      .from("turmas")
      .select("codigo")
      .eq("id", turma.presencial)
      .single();
    const apagar = await a.rpc("excluir_turma_com_registros", {
      p_turma_id: turma.presencial,
      p_codigo_confirmacao: codigo!.codigo,
    });
    expect(apagar.error?.code).toBe("P0002");
    const impacto = await a.rpc("impacto_da_exclusao_do_feriado", { p_feriado_id: feriado.geral });
    expect(impacto.error?.code).toBe("42501");
  });
});

describe("Bloco 25 · a conta dos perfis de EAD", () => {
  it("o banco recusa perfil de EAD com escopo que não seja o dele (23514)", async () => {
    const { error } = await servico
      .from("usuarios")
      .update({ escopo_curso: "geral" })
      .eq("codigo", "USR-B25-OPERADOREAD");
    expect(error?.code).toBe("23514");
  });

  it("a pessoa não se tira do escopo (o gatilho de autoescalonamento)", async () => {
    const { error } = await sessao("ajudanteSoEad")
      .from("usuarios")
      .update({ escopo_curso: "geral" })
      .eq("codigo", "USR-B25-AJUDANTESOEAD");
    expect(error?.code).toBe("42501");
  });
});
