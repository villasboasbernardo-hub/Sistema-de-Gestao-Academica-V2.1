/**
 * Bloco 28 (spec 044), itens 16 e 17 — habilitar um instrutor pela turma, e a disciplina nova que herda a habilitação, com
 * SESSÃO REAL (DoD 4).
 *
 * O CASO QUE DISCRIMINA (DoD 8): o **Operador de EAD** habilita na turma EAD, não alcança a presencial, e é recusado na turma
 * EAD do curso MISTO, porque a habilitação valeria também para a turma presencial. E a operação tem dois passos: com o segundo
 * recusado pelo banco, o primeiro não pode ficar gravado.
 *
 * ⚠️ Regra 9.1: o curso não se apaga; é reaproveitado. Turmas, disciplinas, instrutores e contas saem no começo e no fim.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { chaveLocal } from "./chaves-locais";

const URL_SUPABASE = chaveLocal("API_URL", "SUPABASE_URL_TESTE");
const CHAVE_ANON = chaveLocal("PUBLISHABLE_KEY", "SUPABASE_ANON_KEY_TESTE");
const CHAVE_SERVICO = chaveLocal("SECRET_KEY", "SUPABASE_SERVICE_ROLE_KEY_TESTE");
const DOMINIO = "ciaara.testehpt";
const SENHA = "senha-de-teste-com-12+";
const ANO = 2058;
const CARGA = 40;

const servico = createClient(URL_SUPABASE, CHAVE_SERVICO, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const PODEM = [
  "admin",
  "encarregado_administracao_academica",
  "ajudante_administracao_academica",
  "operador",
  "encarregado_ensino_a_distancia",
  "operador_ensino_a_distancia",
] as const;
const NAO_PODEM = [
  "chefe_departamento_ensino",
  "encarregado_orientacao_pedagogica",
  "ajudante_orientacao_pedagogica",
  "encarregado_curso",
  "visualizacao",
] as const;
type Perfil = (typeof PODEM)[number] | (typeof NAO_PODEM)[number];
const DE_EAD = ["encarregado_ensino_a_distancia", "operador_ensino_a_distancia"] as const;

const TURMAS = {
  ead: ["EAD", "ead"],
  eadDoMisto: ["MIS", "ead"],
  presencialDoMisto: ["MIS", "presencial"],
} as const;
type Turma = keyof typeof TURMAS;

const sessoes = new Map<Perfil, SupabaseClient>();
const sessao = (p: Perfil) => sessoes.get(p)!;
const curso: Record<string, string> = {};
/** `turma_disciplina` de cada turma, e as duas versões da disciplina no curso. */
const linha = {} as Record<Turma, string>;
const versoes: Record<string, string[]> = {};
const instrutor: string[] = [];
let curriculo2DoMisto = "";

function conferir(o: string, error: { message: string } | null): void {
  if (error) throw new Error(`${o}: ${error.message}`);
}
async function inserir(tabela: string, valores: Record<string, unknown>): Promise<string> {
  const { data, error } = await servico.from(tabela).insert(valores).select("id").single();
  conferir(tabela, error);
  return (data as { id: string }).id;
}
async function idsDe(tabela: string, coluna: string, valores: readonly string[]) {
  const { data, error } = await servico
    .from(tabela)
    .select("id")
    .in(coluna, [...valores]);
  conferir(tabela, error);
  return (data ?? []).map((l) => l.id as string);
}

async function limpar(): Promise<void> {
  const { data: cursos } = await servico.from("cursos").select("id").like("codigo", "HPT-%");
  const c = (cursos ?? []).map((l) => l.id as string);
  if (c.length > 0) {
    const t = await idsDe("turmas", "curso_id", c);
    const d = await idsDe("disciplinas", "curso_id", c);
    const td = t.length > 0 ? await idsDe("turma_disciplina", "turma_id", t) : [];
    if (td.length > 0) {
      for (const tabela of ["turma_disciplina_unidade", "turma_disciplina_instrutor"])
        conferir(tabela, (await servico.from(tabela).delete().in("turma_disciplina_id", td)).error);
      conferir("grade", (await servico.from("turma_disciplina").delete().in("id", td)).error);
    }
    if (d.length > 0) {
      for (const tabela of ["unidades_ensino", "instrutor_disciplina"])
        conferir(tabela, (await servico.from(tabela).delete().in("disciplina_id", d)).error);
      conferir("disciplinas", (await servico.from("disciplinas").delete().in("id", d)).error);
    }
    conferir("turmas", (await servico.from("turmas").delete().in("curso_id", c)).error);
    conferir(
      "curriculos",
      (await servico.from("curriculos").delete().in("curso_id", c).gt("versao", 1)).error,
    );
  }
  conferir(
    "instrutores",
    (await servico.from("instrutores").delete().like("codigo", "HPT-%")).error,
  );
  await servico.from("usuarios").delete().like("codigo", "USR-HPT-%");
  for (let pagina = 1; pagina <= 20; pagina += 1) {
    const { data, error } = await servico.auth.admin.listUsers({ page: pagina, perPage: 200 });
    if (error || data.users.length === 0) break;
    for (const u of data.users)
      if ((u.email ?? "").endsWith(`@${DOMINIO}`)) await servico.auth.admin.deleteUser(u.id);
    if (data.users.length < 200) break;
  }
}

async function criarConta(perfil: Perfil): Promise<void> {
  const email = `hpt-${perfil.replaceAll("_", "-")}@${DOMINIO}`;
  const { data, error } = await servico.auth.admin.createUser({
    email,
    password: SENHA,
    email_confirm: true,
  });
  conferir(`conta ${perfil}`, error);
  await inserir("usuarios", {
    codigo: `USR-HPT-${perfil}`,
    auth_user_id: data.user!.id,
    email,
    nome: `Prova HPT ${perfil}`,
    perfil,
    escopo_curso: perfil.endsWith("ensino_a_distancia") ? "ead_semipresencial" : "geral",
  });
  const cliente = createClient(URL_SUPABASE, CHAVE_ANON, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  conferir("login", (await cliente.auth.signInWithPassword({ email, password: SENHA })).error);
  sessoes.set(perfil, cliente);
}

async function criarCurso(sufixo: "EAD" | "MIS"): Promise<void> {
  const codigo = `HPT-${sufixo}`;
  const { data: existe } = await servico
    .from("cursos")
    .select("id")
    .eq("codigo", codigo)
    .maybeSingle();
  if (existe) curso[sufixo] = existe.id as string;
  else {
    const { data, error } = await servico.rpc("criar_curso_com_regime", {
      p_curso: {
        codigo,
        nome_curso: `Curso ${sufixo} da prova HPT`,
        classificacao: "especial",
        modalidade: sufixo === "EAD" ? "ead" : "presencial",
        duracao_dias: 100,
      },
      p_regime: {
        regime_tempos: 8,
        ta_duracao_min: 45,
        intervalo_manha_min: 10,
        intervalo_tarde_min: 10,
        hora_inicio_manha: "07:30",
        hora_inicio_tarde: "13:30",
        limite_diario_ead_horas: 4,
        vigente_de: "2020-01-01",
      },
    });
    conferir(codigo, error);
    curso[sufixo] = (data as { id: string }).id;
  }
  const { data: c1 } = await servico
    .from("curriculos")
    .select("id")
    .eq("curso_id", curso[sufixo])
    .eq("versao", 1)
    .single();
  const c2 = await inserir("curriculos", {
    codigo: `CRV-HPT-${sufixo}-2`,
    curso_id: curso[sufixo],
    versao: 2,
    vigente_de: "2099-01-01",
    duracao_dias: 100,
  });
  if (sufixo === "MIS") curriculo2DoMisto = c2;
  /* A mesma disciplina, com outra grafia e outra carga no currículo 2. */
  versoes[sufixo] = [
    await inserir("disciplinas", {
      codigo: `DIS-HPT-${sufixo}-1`,
      curso_id: curso[sufixo],
      curriculo_id: (c1 as { id: string }).id,
      cod_disciplina: "HPT-1",
      nome_disciplina: "TFM.",
      carga_horaria_tempos: CARGA,
    }),
    await inserir("disciplinas", {
      codigo: `DIS-HPT-${sufixo}-2`,
      curso_id: curso[sufixo],
      curriculo_id: c2,
      cod_disciplina: "HPT-2",
      nome_disciplina: "TREINAMENTO FÍSICO MILITAR",
      carga_horaria_tempos: 20,
    }),
  ];
}

async function criarTurma(t: Turma): Promise<void> {
  const [sufixo, modalidade] = TURMAS[t];
  const turmaId = await inserir("turmas", {
    curso_id: curso[sufixo],
    turma: t === "presencialDoMisto" ? "T2" : "T1",
    ano_letivo: ANO,
    status: "ativa",
    modalidade,
    data_inicio: `${ANO}-02-01`,
    data_termino: `${ANO}-11-30`,
  });
  const { data } = await servico
    .from("turma_disciplina")
    .select("id")
    .eq("turma_id", turmaId)
    .eq("disciplina_id", versoes[sufixo]![0]!)
    .single();
  linha[t] = (data as { id: string }).id;
}

beforeAll(async () => {
  await limpar();
  await criarCurso("EAD");
  await criarCurso("MIS");
  for (const t of Object.keys(TURMAS) as Turma[]) await criarTurma(t);
  for (let n = 1; n <= 3; n += 1)
    instrutor.push(
      await inserir("instrutores", {
        codigo: `HPT-${n}`,
        posto_graduacao: "CT",
        esp_hab_obs: "QC",
        nome_completo: `Instrutor ${n} da prova HPT`,
        categoria: "Militar da ativa",
        om: "CIAARA",
      }),
    );
  for (const p of [...PODEM, ...NAO_PODEM]) await criarConta(p);
}, 180_000);

afterAll(limpar, 60_000);

/* Cada caso parte do mesmo estado: ninguém habilitado, ninguém na turma, nenhuma unidade. */
beforeEach(async () => {
  const td = Object.values(linha);
  const d = Object.values(versoes).flat();
  for (const tabela of ["turma_disciplina_unidade", "turma_disciplina_instrutor"])
    conferir(tabela, (await servico.from(tabela).delete().in("turma_disciplina_id", td)).error);
  for (const tabela of ["unidades_ensino", "instrutor_disciplina"])
    conferir(tabela, (await servico.from(tabela).delete().in("disciplina_id", d)).error);
});

const habilitar = (p: Perfil, t: Turma, instrutorId: string) =>
  sessao(p).rpc("habilitar_na_turma", {
    p_turma_disciplina_id: linha[t],
    p_instrutor_id: instrutorId,
  });

async function habilitadoEm(instrutorId: string): Promise<string[]> {
  const { data, error } = await servico
    .from("instrutor_disciplina")
    .select("disciplina_id")
    .eq("instrutor_id", instrutorId)
    .eq("status", "ativo");
  conferir("ler habilitações", error);
  return (data ?? []).map((l) => l.disciplina_id as string).sort();
}
async function naTurma(t: Turma): Promise<Record<string, number | null>> {
  const { data, error } = await servico
    .from("turma_disciplina_instrutor")
    .select("instrutor_id, ch_prevista_tempos")
    .eq("turma_disciplina_id", linha[t])
    .eq("status", "ativo");
  conferir("ler atribuições", error);
  return Object.fromEntries(
    (data ?? []).map((l) => [
      l.instrutor_id as string,
      l.ch_prevista_tempos === null ? null : Number(l.ch_prevista_tempos),
    ]),
  );
}

describe("item 16 · quem habilita pela turma", () => {
  it.each(PODEM)("%s habilita em todos os currículos e põe na turma EAD", async (p) => {
    const { data, error } = await habilitar(p, "ead", instrutor[0]!);
    expect(error, JSON.stringify(error)).toBeNull();
    expect(data).toBe(2);
    expect(await habilitadoEm(instrutor[0]!)).toEqual([...versoes.EAD!].sort());
    expect(await naTurma("ead")).toEqual({ [instrutor[0]!]: null });
  });

  it.each(NAO_PODEM)("%s é recusado, e nada fica gravado", async (p) => {
    const { error } = await habilitar(p, "ead", instrutor[0]!);
    expect(error?.code).toBe("42501");
    expect(await habilitadoEm(instrutor[0]!)).toEqual([]);
    expect(await naTurma("ead")).toEqual({});
  });

  it.each(DE_EAD)("%s não alcança a turma presencial", async (p) => {
    const { error } = await habilitar(p, "presencialDoMisto", instrutor[0]!);
    expect(error?.code).toBe("42501");
    expect((error as { hint?: string | null } | null)?.hint ?? null).toBeNull();
    expect(await habilitadoEm(instrutor[0]!)).toEqual([]);
  });

  it.each(DE_EAD)("%s é recusado na turma EAD do curso que tem turma presencial", async (p) => {
    const { error } = await habilitar(p, "eadDoMisto", instrutor[0]!);
    expect(error?.code).toBe("42501");
    expect((error as { hint?: string } | null)?.hint).toBe("habilitacao_fora_do_escopo");
    expect(await habilitadoEm(instrutor[0]!)).toEqual([]);
    expect(await naTurma("eadDoMisto")).toEqual({});
  });

  it("controle: o Operador de escopo geral habilita nas duas turmas do curso misto", async () => {
    for (const t of ["eadDoMisto", "presencialDoMisto"] as const) {
      const { error } = await habilitar("operador", t, instrutor[0]!);
      expect(error, JSON.stringify(error)).toBeNull();
      expect(await naTurma(t)).toEqual({ [instrutor[0]!]: null });
    }
  });

  it.each(["operador", "operador_ensino_a_distancia"] as const)(
    "%s continua sem gravar habilitação por fora da turma",
    async (p) => {
      const { error } = await sessao(p).from("instrutor_disciplina").insert({
        instrutor_id: instrutor[0],
        disciplina_id: versoes.EAD![0],
      });
      expect(error?.code).toBe("42501");
    },
  );
});

describe("item 16 · o que já estava na turma", () => {
  it("com os tempos informados, quem está fica igual e o novo entra com zero", async () => {
    for (const i of [0, 1])
      conferir("habilitar", (await habilitar("admin", "ead", instrutor[i]!)).error);
    const { error: e1 } = await sessao("admin").rpc("definir_instrutores_da_turma", {
      p_turma_disciplina_id: linha.ead,
      p_instrutores: [
        { instrutor_id: instrutor[0], ch_prevista_tempos: 30 },
        { instrutor_id: instrutor[1], ch_prevista_tempos: 10 },
      ],
      p_unidades: null,
    });
    expect(e1).toBeNull();
    const { error } = await habilitar("operador", "ead", instrutor[2]!);
    expect(error, JSON.stringify(error)).toBeNull();
    expect(await naTurma("ead")).toEqual({
      [instrutor[0]!]: 30,
      [instrutor[1]!]: 10,
      [instrutor[2]!]: 0,
    });
  });

  it("se a turma recusa o instrutor, a habilitação também não fica", async () => {
    conferir("habilitar", (await habilitar("admin", "ead", instrutor[0]!)).error);
    const unidade = (numero: string) =>
      inserir("unidades_ensino", {
        codigo: `UE-HPT-${numero}`,
        disciplina_id: versoes.EAD![0],
        curso_id: curso.EAD,
        numero_ue: numero,
        topico: `Unidade ${numero}`,
        ch_prevista_tempos: 20,
      });
    const primeira = await unidade("1");
    const { error: e1 } = await sessao("admin").rpc("definir_instrutores_da_turma", {
      p_turma_disciplina_id: linha.ead,
      p_instrutores: [{ instrutor_id: instrutor[0], ch_prevista_tempos: null }],
      p_unidades: [{ unidade_ensino_id: primeira, instrutor_id: instrutor[0] }],
    });
    expect(e1).toBeNull();

    /* Com a divisão por unidade em ordem, entra sem unidade nenhuma. */
    conferir("segundo", (await habilitar("operador", "ead", instrutor[1]!)).error);
    expect(Object.keys(await naTurma("ead"))).toHaveLength(2);

    /* A unidade 2 nasce sem dono: o banco recusa qualquer gravação da turma até alguém a dar a um instrutor. */
    await unidade("2");
    const { error } = await habilitar("operador", "ead", instrutor[2]!);
    expect(error?.code).toBe("23514");
    expect((error as { hint?: string } | null)?.hint).toBe("ue_sem_instrutor");
    expect(await habilitadoEm(instrutor[2]!), "a habilitação ficou sem a turma").toEqual([]);
    expect(Object.keys(await naTurma("ead"))).toHaveLength(2);
  });

  it("reativa a habilitação antiga em vez de criar outra, e recusa o instrutor inativo", async () => {
    await inserir("instrutor_disciplina", {
      codigo: "VIN-HPT-1",
      instrutor_id: instrutor[0],
      disciplina_id: versoes.EAD![0],
      status: "inativo",
    });
    expect((await habilitar("operador", "ead", instrutor[0]!)).error).toBeNull();
    const { data } = await servico
      .from("instrutor_disciplina")
      .select("codigo, status")
      .eq("instrutor_id", instrutor[0]!)
      .eq("disciplina_id", versoes.EAD![0]!);
    expect(data).toEqual([{ codigo: "VIN-HPT-1", status: "ativo" }]);

    await servico.from("instrutores").update({ status: "inativo" }).eq("id", instrutor[1]!);
    const { error } = await habilitar("operador", "ead", instrutor[1]!);
    await servico.from("instrutores").update({ status: "ativo" }).eq("id", instrutor[1]!);
    expect((error as { hint?: string } | null)?.hint).toBe("instrutor_inativo_ou_inexistente");
    expect(await habilitadoEm(instrutor[1]!)).toEqual([]);
  });
});

describe("item 17 · a disciplina nova herda a habilitação", () => {
  const criada: string[] = [];
  const criar = async (nome: string, curriculoId: string, cursoId: string) => {
    const { data, error } = await sessao("ajudante_administracao_academica")
      .rpc("criar_disciplina", {
        p_disciplina: {
          curso_id: cursoId,
          curriculo_id: curriculoId,
          cod_disciplina: `HPT-N${criada.length + 1}`,
          nome_disciplina: nome,
          carga_horaria_tempos: 15,
        },
      })
      .single();
    conferir(nome, error);
    const id = (data as { id: string }).id;
    criada.push(id);
    return id;
  };
  const quem = async (disciplinaId: string) => {
    const { data } = await servico
      .from("instrutor_disciplina")
      .select("instrutor_id")
      .eq("disciplina_id", disciplinaId)
      .eq("status", "ativo");
    return (data ?? []).map((l) => l.instrutor_id as string);
  };

  it("criada à mão: a mesma herda, com outra grafia e outra carga; nome diferente e curso novo, não", async () => {
    await inserir("instrutor_disciplina", {
      codigo: "VIN-HPT-2",
      instrutor_id: instrutor[0],
      disciplina_id: versoes.MIS![0],
    });
    const { data: c1doEad } = await servico
      .from("curriculos")
      .select("id")
      .eq("curso_id", curso.EAD!)
      .eq("versao", 1)
      .single();
    expect(
      await quem(await criar("TREINAMENTO FISICO MILITAR.", curriculo2DoMisto, curso.MIS!)),
    ).toEqual([instrutor[0]]);
    expect(await quem(await criar("TFM II", curriculo2DoMisto, curso.MIS!))).toEqual([]);
    expect(await quem(await criar("NATAÇÃO", curriculo2DoMisto, curso.MIS!))).toEqual([]);
    expect(await quem(await criar("TFM", (c1doEad as { id: string }).id, curso.EAD!))).toEqual([]);
  });

  it("na cópia do currículo: herda também de quem só era habilitado no currículo que não é a origem", async () => {
    await inserir("instrutor_disciplina", {
      codigo: "VIN-HPT-3",
      instrutor_id: instrutor[0],
      disciplina_id: versoes.EAD![0],
    });
    await inserir("instrutor_disciplina", {
      codigo: "VIN-HPT-4",
      instrutor_id: instrutor[1],
      disciplina_id: versoes.EAD![1],
    });
    const { data: novo, error } = await sessao("ajudante_administracao_academica").rpc(
      "criar_curriculo",
      {
        p_curso_id: curso.EAD,
        p_vigente_de: "2101-01-01",
        p_descricao: "Cópia da prova HPT",
        p_hoje: "2100-01-01",
      },
    );
    expect(error, JSON.stringify(error)).toBeNull();
    const { data: nova } = await servico
      .from("disciplinas")
      .select("id")
      .eq("curriculo_id", novo as string)
      .eq("nome_disciplina", "TREINAMENTO FÍSICO MILITAR")
      .single();
    expect((await quem((nova as { id: string }).id)).sort()).toEqual(
      [instrutor[0]!, instrutor[1]!].sort(),
    );
  });
});
