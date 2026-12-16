/**
 * Spec 035 (Épico 7) — quem pode o quê no cronograma, provado com SESSÃO AUTENTICADA (DoD 4; FR-003, C-10).
 *
 * · `visualizacao` (escopo geral) LÊ o previsto, a trilha e as alocações de toda turma — e NÃO grava (`42501`, linha completa);
 * · `operador` de cursos EXPEDITOS não vê o previsto da turma regular (lista vazia — gotcha 4: medir tamanho, não erro) e
 *   recebe `42501` na RPC;
 * · `admin` grava pela RPC (controle positivo) e o segundo lote igual não cria nada novo (SC-003);
 * · o de-para de instrutor (nome de pessoa) só o Admin lê: lista VAZIA para a visualização.
 *
 * ⚠️ UMA CONTA É `admin`, como em `gestao-de-usuarios.test.ts` — além do Encarregado e do Ajudante da Adm. Acadêmica (spec 044, item 5), só o
 *    Admin tem `cronograma:editar`; ela sai no `afterAll`.
 * ⚠️ Curso reaproveitado (regra 9.1); o resto nasce e sai a cada execução. A trilha é imutável: as linhas dela ficam (sem FK).
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { chaveLocal } from "./chaves-locais";

const URL_SUPABASE = chaveLocal("API_URL", "SUPABASE_URL_TESTE");
const CHAVE_ANON = chaveLocal("PUBLISHABLE_KEY", "SUPABASE_ANON_KEY_TESTE");
const CHAVE_SERVICO = chaveLocal("SECRET_KEY", "SUPABASE_SERVICE_ROLE_KEY_TESTE");

const DOMINIO = "ciaara.testecron";
const SENHA = "senha-de-teste-com-12+";
const ANO = 2045;
const SEGUNDA = "2045-03-06";

const servico = createClient(URL_SUPABASE, CHAVE_SERVICO, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const CONTAS = {
  admin: { perfil: "admin", escopo: "geral" },
  visualizacao: { perfil: "visualizacao", escopo: "geral" },
  operador: { perfil: "operador", escopo: "expedito" },
  operadorGeral: { perfil: "operador", escopo: "geral" },
  encarregado: { perfil: "encarregado_administracao_academica", escopo: "geral" },
  ajudante: { perfil: "ajudante_administracao_academica", escopo: "geral" },
  encarregadoEad: { perfil: "encarregado_ensino_a_distancia", escopo: "ead_semipresencial" },
  operadorEad: { perfil: "operador_ensino_a_distancia", escopo: "ead_semipresencial" },
} as const;
type Conta = keyof typeof CONTAS;

const sessoes = new Map<Conta, SupabaseClient>();
const sessao = (c: Conta) => sessoes.get(c)!;
const email = (c: Conta) => `cron-${c.toLowerCase()}@${DOMINIO}`;
let turmaId = "";
let disciplinaId = "";
let salaId = "";
let instrutorId = "";

function conferir(o: string, error: { message: string } | null): void {
  if (error) throw new Error(`${o}: ${error.message}`);
}

async function criarConta(c: Conta): Promise<void> {
  const { data, error } = await servico.auth.admin.createUser({
    email: email(c),
    password: SENHA,
    email_confirm: true,
  });
  conferir(`conta ${c}`, error);
  const { error: e2 } = await servico.from("usuarios").insert({
    codigo: `USR-CRON-${c.toUpperCase()}`,
    auth_user_id: data.user!.id,
    email: email(c),
    nome: `Prova CRON ${c}`,
    perfil: CONTAS[c].perfil,
    escopo_curso: CONTAS[c].escopo,
  });
  conferir(`cadastro ${c}`, e2);
  const cliente = createClient(URL_SUPABASE, CHAVE_ANON, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error: e3 } = await cliente.auth.signInWithPassword({ email: email(c), password: SENHA });
  conferir(`login ${c}`, e3);
  sessoes.set(c, cliente);
}

async function cursoRegular(): Promise<string> {
  const { data: existe } = await servico
    .from("cursos")
    .select("id")
    .eq("codigo", "CRON-REG")
    .maybeSingle();
  if (existe) return (existe as { id: string }).id;
  const { data, error } = await servico.rpc(
    "criar_curso_com_regime" as never,
    {
      p_curso: {
        codigo: "CRON-REG",
        nome_curso: "Curso CRON regular",
        classificacao: "regular",
        modalidade: "presencial",
        duracao_dias: 200,
      },
      p_regime: {
        regime_tempos: 8,
        ta_duracao_min: 45,
        intervalo_manha_min: 10,
        intervalo_tarde_min: 10,
        hora_inicio_manha: "07:30",
        hora_inicio_tarde: "13:30",
        vigente_de: "2020-01-01",
      },
    } as never,
  );
  conferir("curso", error);
  return (data as unknown as { id: string }).id;
}

async function limpar(): Promise<void> {
  for (let pagina = 1; pagina <= 20; pagina += 1) {
    const { data, error } = await servico.auth.admin.listUsers({ page: pagina, perPage: 200 });
    if (error || !data.users.length) break;
    for (const u of data.users)
      if ((u.email ?? "").endsWith(`@${DOMINIO}`))
        await servico.auth.admin.deleteUser(u.id).catch(() => undefined);
    if (data.users.length < 200) break;
  }
  conferir(
    "usuarios",
    (await servico.from("usuarios").delete().like("codigo", "USR-CRON-%")).error,
  );
  const { data: c } = await servico
    .from("cursos")
    .select("id")
    .eq("codigo", "CRON-REG")
    .maybeSingle();
  if (c) {
    const { data: turmas } = await servico
      .from("turmas")
      .select("id")
      .eq("curso_id", (c as { id: string }).id);
    for (const t of (turmas ?? []) as { id: string }[]) {
      conferir(
        "células",
        (await servico.from("cronograma_celulas").delete().eq("turma_id", t.id)).error,
      );
      conferir(
        "linhas",
        (await servico.from("cronograma_linhas").delete().eq("turma_id", t.id)).error,
      );
      conferir(
        "alocações",
        (await servico.from("alocacoes_de_sala").delete().eq("turma_id", t.id)).error,
      );
      const { data: tds } = await servico
        .from("turma_disciplina")
        .select("id")
        .eq("turma_id", t.id);
      const idsTd = ((tds ?? []) as { id: string }[]).map((x) => x.id);
      if (idsTd.length > 0)
        conferir(
          "designações",
          (
            await servico
              .from("turma_disciplina_instrutor")
              .delete()
              .in("turma_disciplina_id", idsTd)
          ).error,
        );
      conferir(
        "linhas da turma",
        (await servico.from("turma_disciplina").delete().eq("turma_id", t.id)).error,
      );
      conferir("turma", (await servico.from("turmas").delete().eq("id", t.id)).error);
    }
  }
  conferir(
    "disciplinas",
    (await servico.from("disciplinas").delete().like("codigo", "CRON-%")).error,
  );
  conferir(
    "instrutores",
    (await servico.from("instrutores").delete().like("codigo", "CRON-INS-%")).error,
  );
}

beforeAll(async () => {
  await limpar();
  const cursoId = await cursoRegular();
  const { data: d, error: eD } = await servico
    .from("disciplinas")
    .insert({
      codigo: "CRON-DIS-1",
      curso_id: cursoId,
      cod_disciplina: "I",
      nome_disciplina: "Navegação CRON",
      carga_horaria_tempos: 40,
    })
    .select("id")
    .single();
  conferir("disciplina", eD);
  disciplinaId = (d as { id: string }).id;
  const { error: eT } = await servico.from("turmas").insert({
    curso_id: cursoId,
    ano_letivo: ANO,
    status: "planejada",
    modalidade: "presencial",
    data_inicio: `${ANO}-03-06`,
    data_termino: `${ANO}-06-30`,
  });
  conferir("turma", eT);
  const { data: t } = await servico
    .from("turmas")
    .select("id")
    .eq("curso_id", cursoId)
    .eq("ano_letivo", ANO)
    .single();
  turmaId = (t as { id: string }).id;
  const { data: s } = await servico
    .from("config_listas")
    .select("id")
    .eq("lista", "salas")
    .eq("valor", "Sala 01")
    .single();
  salaId = (s as { id: string }).id;
  /* O instrutor do de-para é SINTÉTICO: a base limpa (a do CI) não tem instrutor nenhum, e o teste não pode depender da cópia do remoto. */
  const { data: i, error: eI } = await servico
    .from("instrutores")
    .insert({
      codigo: "CRON-INS-1",
      posto_graduacao: "CT",
      esp_hab_obs: "-EF",
      nome_completo: "Instrutor sintético CRON",
      categoria: "Militar",
      om: "CIAARA",
    })
    .select("id")
    .single();
  conferir("instrutor", eI);
  instrutorId = (i as { id: string }).id;
  for (const c of Object.keys(CONTAS) as Conta[]) await criarConta(c);
}, 120_000);

afterAll(async () => {
  await limpar();
});

const LOTE = () => [
  {
    chave: "a",
    chave_da_mae: null,
    id_existente: null,
    tipo: "disciplina",
    disciplina_id: disciplinaId,
    rotulo: "NAVEGAÇÃO CRON",
    sigla: "I",
    parte: null,
    ch_prevista: 40,
    conta_na_numeracao: true,
    ordem: 1,
    celulas: { [SEGUNDA]: 8 },
  },
  {
    chave: "b",
    chave_da_mae: null,
    id_existente: null,
    tipo: "lp",
    disciplina_id: null,
    rotulo: "LICENÇA DE PAGAMENTO",
    sigla: "LP",
    parte: null,
    ch_prevista: 8,
    conta_na_numeracao: true,
    ordem: 2,
    celulas: {},
  },
];

describe("FR-003 / C-10 · o previsto do cronograma", () => {
  it("o Admin grava pela RPC (controle positivo) e a trilha recebe as linhas", async () => {
    const { data, error } = await sessao("admin").rpc(
      "gravar_previsto_da_turma" as never,
      { p_turma: turmaId, p_linhas: LOTE(), p_importacao: null } as never,
    );
    expect(error).toBeNull();
    expect(data).toMatchObject({ inseridas: 2, alteradas: 0, inativadas: 0, celulas_gravadas: 1 });
    const { data: trilha } = await sessao("admin")
      .from("cronograma_alteracoes")
      .select("campo")
      .eq("turma_id", turmaId);
    expect((trilha ?? []).length).toBeGreaterThanOrEqual(3);
  });

  it("a visualização LÊ o previsto, a trilha e as células da turma (C-10)", async () => {
    const { data: linhas, error } = await sessao("visualizacao")
      .from("cronograma_linhas")
      .select("id, rotulo")
      .eq("turma_id", turmaId);
    expect(error).toBeNull();
    expect((linhas ?? []).map((l) => l.rotulo).sort()).toEqual([
      "LICENÇA DE PAGAMENTO",
      "NAVEGAÇÃO CRON",
    ]);
    const { data: celulas } = await sessao("visualizacao")
      .from("cronograma_celulas")
      .select("ta")
      .eq("turma_id", turmaId);
    expect(celulas).toEqual([{ ta: 8 }]);
    const { data: trilha } = await sessao("visualizacao")
      .from("cronograma_alteracoes")
      .select("id")
      .eq("turma_id", turmaId);
    expect((trilha ?? []).length).toBeGreaterThanOrEqual(3);
  });

  it("⚠️ a visualização NÃO grava: INSERT de linha completa → 42501; a RPC → 42501", async () => {
    const { error } = await sessao("visualizacao")
      .from("cronograma_linhas")
      .insert({
        turma_id: turmaId,
        tipo: "tr",
        rotulo: "TEMPO RESERVA",
        sigla: "TR",
        ch_prevista: 4,
        ordem: 9,
      } as never);
    expect(error?.code).toBe("42501");
    const { error: eRpc } = await sessao("visualizacao").rpc(
      "gravar_previsto_da_turma" as never,
      { p_turma: turmaId, p_linhas: LOTE(), p_importacao: null } as never,
    );
    expect(eRpc?.code).toBe("42501");
  });

  it("⚠️ o operador de cursos EXPEDITOS não vê o previsto da turma regular (lista vazia, sem erro) e a RPC recusa", async () => {
    const { data, error } = await sessao("operador")
      .from("cronograma_linhas")
      .select("id")
      .eq("turma_id", turmaId);
    expect(error).toBeNull();
    expect(data).toEqual([]);
    const { error: eRpc } = await sessao("operador").rpc(
      "gravar_previsto_da_turma" as never,
      { p_turma: turmaId, p_linhas: LOTE(), p_importacao: null } as never,
    );
    expect(eRpc?.code).toBe("42501");
  });

  it("SC-003 · o mesmo lote com `id_existente` não insere nada e não gera trilha nova", async () => {
    const { data: linhas } = await sessao("admin")
      .from("cronograma_linhas")
      .select("id, rotulo")
      .eq("turma_id", turmaId);
    const idDe = (rotulo: string) => (linhas ?? []).find((l) => l.rotulo === rotulo)?.id ?? null;
    const lote = LOTE().map((l) => ({ ...l, id_existente: idDe(l.rotulo) }));
    const { count: antes } = await sessao("admin")
      .from("cronograma_alteracoes")
      .select("id", { count: "exact", head: true })
      .eq("turma_id", turmaId);
    const { data, error } = await sessao("admin").rpc(
      "gravar_previsto_da_turma" as never,
      { p_turma: turmaId, p_linhas: lote, p_importacao: null } as never,
    );
    expect(error).toBeNull();
    expect(data).toMatchObject({ inseridas: 0, alteradas: 2, inativadas: 0 });
    const { count: depois } = await sessao("admin")
      .from("cronograma_alteracoes")
      .select("id", { count: "exact", head: true })
      .eq("turma_id", turmaId);
    expect(depois).toBe(antes);
  });
});

describe("spec 044, item 5 · quem lança tempos no cronograma", () => {
  const linhaId = async () => {
    const { data } = await servico
      .from("cronograma_linhas")
      .select("id")
      .eq("turma_id", turmaId)
      .eq("tipo", "disciplina")
      .eq("status", "ativo")
      .single();
    return (data as { id: string }).id;
  };

  it.each([
    ["encarregado", "2045-03-13"],
    ["ajudante", "2045-03-20"],
  ] as const)("%s cria e muda a célula (era 42501 até a spec 044)", async (conta, semana) => {
    const id = crypto.randomUUID();
    const nova = await sessao(conta)
      .from("cronograma_celulas")
      .insert({ id, linha_id: await linhaId(), turma_id: turmaId, semana, ta: 3 } as never);
    expect(nova.error).toBeNull();
    const { data } = await sessao(conta)
      .from("cronograma_celulas")
      .update({ ta: 5 } as never)
      .eq("id", id)
      .select("ta");
    expect(data).toEqual([{ ta: 5 }]);
  });

  it.each(["encarregado", "ajudante"] as const)(
    "%s retira a linha e a carga dela, e devolve; o Operador não muda nenhuma",
    async (conta) => {
      const id = await linhaId();
      const mudar = async (c: Conta, tabela: string, coluna: string, status: string) => {
        const r = await sessao(c)
          .from(tabela)
          .update({ status } as never)
          .eq(coluna, id)
          .select("id");
        expect(r.error).toBeNull();
        return (r.data ?? []).length;
      };
      expect(await mudar("operadorGeral", "cronograma_linhas", "id", "inativo")).toBe(0);
      for (const status of ["inativo", "ativo"]) {
        expect(await mudar(conta, "cronograma_linhas", "id", status)).toBe(1);
        expect(await mudar(conta, "cronograma_celulas", "linha_id", status)).toBeGreaterThan(0);
      }
    },
  );

  it.each(["operadorGeral", "encarregadoEad", "operadorEad"] as const)(
    "%s NÃO: 42501 na célula, linha completa",
    async (conta) => {
      const { error } = await sessao(conta)
        .from("cronograma_celulas")
        .insert({
          linha_id: await linhaId(),
          turma_id: turmaId,
          semana: "2045-04-03",
          ta: 3,
        } as never);
      expect(error?.code).toBe("42501");
    },
  );
});

describe("D-E11 · o subitem por instrutor aponta a DESIGNAÇÃO da ficha — o cronograma não guarda instrutor", () => {
  it("o Admin liga o subitem à designação; a visualização lê o instrutor pela ficha; designação de outra disciplina é recusada", async () => {
    let { data: td } = await servico
      .from("turma_disciplina")
      .select("id, codigo")
      .eq("turma_id", turmaId)
      .eq("disciplina_id", disciplinaId)
      .maybeSingle();
    if (!td) {
      const r = await servico
        .from("turma_disciplina")
        .insert({ turma_id: turmaId, disciplina_id: disciplinaId } as never)
        .select("id, codigo")
        .single();
      conferir("linha da turma", r.error);
      td = r.data;
    }
    const tdId = (td as { id: string }).id;
    const { data: tdi, error: eTdi } = await servico
      .from("turma_disciplina_instrutor")
      .insert({
        codigo: `${(td as { codigo: string }).codigo}#CRON-INS-1`,
        turma_disciplina_id: tdId,
        instrutor_id: instrutorId,
      } as never)
      .select("id")
      .single();
    conferir("designação", eTdi);
    const designacao = (tdi as { id: string }).id;
    const { data: mae } = await servico
      .from("cronograma_linhas")
      .select("id")
      .eq("turma_id", turmaId)
      .eq("tipo", "disciplina")
      .eq("status", "ativo")
      .single();
    const maeId = (mae as { id: string }).id;
    const subitem = {
      id: "e1100000-0000-4000-8000-000000000001",
      turma_id: turmaId,
      tipo: "subitem",
      linha_mae_id: maeId,
      disciplina_id: disciplinaId,
      rotulo: "↳ parte do instrutor",
      ordem: 90,
      turma_disciplina_instrutor_id: designacao,
    };
    const { error } = await sessao("admin")
      .from("cronograma_linhas")
      .insert(subitem as never);
    expect(error).toBeNull();
    const { data: lida, error: eL } = await sessao("visualizacao")
      .from("cronograma_linhas")
      .select("turma_disciplina_instrutor_id")
      .eq("id", subitem.id)
      .single();
    expect(eL).toBeNull();
    expect((lida as { turma_disciplina_instrutor_id: string }).turma_disciplina_instrutor_id).toBe(
      designacao,
    );
    const { data: naFicha } = await sessao("visualizacao")
      .from("vw_instrutor_carga_prevista")
      .select("atribuicao_id, instrutor_id")
      .eq("turma_id", turmaId);
    expect(naFicha).toEqual([{ atribuicao_id: designacao, instrutor_id: instrutorId }]);
    const { error: eO } = await sessao("operador")
      .from("cronograma_linhas")
      .update({ turma_disciplina_instrutor_id: null } as never)
      .eq("id", subitem.id)
      .select("id");
    // O operador não alcança a turma regular: o UPDATE não chega à linha (lista vazia, sem erro — gotcha 4) e nada muda.
    expect(eO).toBeNull();
    const { data: ainda } = await servico
      .from("cronograma_linhas")
      .select("turma_disciplina_instrutor_id")
      .eq("id", subitem.id)
      .single();
    expect((ainda as { turma_disciplina_instrutor_id: string }).turma_disciplina_instrutor_id).toBe(
      designacao,
    );
    const { error: eOutra } = await sessao("admin")
      .from("cronograma_linhas")
      .insert({
        ...subitem,
        id: "e1100000-0000-4000-8000-000000000002",
        ordem: 91,
        disciplina_id: null,
        linha_mae_id: (
          await servico
            .from("cronograma_linhas")
            .select("id")
            .eq("turma_id", turmaId)
            .eq("tipo", "lp")
            .single()
        ).data?.id,
      } as never);
    expect(eOutra?.code).toBe("23514");
  });
});

describe("FR-014 · a alocação de sala", () => {
  it("o Admin grava duas na mesma sala e semana (alerta, não bloqueio); a visualização lê; a visualização não grava", async () => {
    const nova = {
      turma_id: turmaId,
      sala_id: salaId,
      inicio: `${ANO}-03-06`,
      fim: `${ANO}-03-10`,
    };
    const r1 = await sessao("admin")
      .from("alocacoes_de_sala")
      .insert(nova as never);
    expect(r1.error).toBeNull();
    const r2 = await sessao("admin")
      .from("alocacoes_de_sala")
      .insert(nova as never);
    expect(r2.error).toBeNull();
    const { data, error } = await sessao("visualizacao")
      .from("alocacoes_de_sala")
      .select("id")
      .eq("turma_id", turmaId);
    expect(error).toBeNull();
    expect(data).toHaveLength(2);
    const { error: eV } = await sessao("visualizacao")
      .from("alocacoes_de_sala")
      .insert(nova as never);
    expect(eV?.code).toBe("42501");
    const { data: doOperador } = await sessao("operador")
      .from("alocacoes_de_sala")
      .select("id")
      .eq("turma_id", turmaId);
    expect(doOperador).toEqual([]);
  });
});
