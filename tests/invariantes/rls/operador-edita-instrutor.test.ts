/**
 * Bloco 28 (spec 044), item 10 — o Operador edita a ficha do instrutor, com SESSÃO REAL (DoD 4).
 *
 * O CASO QUE DISCRIMINA (DoD 8): a mesma sessão do Operador grava a ficha e é recusada no dado pessoal, que continua igual; e o
 * Operador restrito a EAD, com a mesma matriz, não grava nada. O Encarregado de EAD, que já editava, continua.
 *
 * Que o Operador lança no DSA está provado em `dsa.test.ts` («o Operador lança aula SEM UE…» e «a mesma sessão grava na turma que
 * ela alcança»).
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { chaveLocal } from "./chaves-locais";

const URL_SUPABASE = chaveLocal("API_URL", "SUPABASE_URL_TESTE");
const CHAVE_ANON = chaveLocal("PUBLISHABLE_KEY", "SUPABASE_ANON_KEY_TESTE");
const CHAVE_SERVICO = chaveLocal("SECRET_KEY", "SUPABASE_SERVICE_ROLE_KEY_TESTE");
const DOMINIO = "ciaara.testeopi";
const SENHA = "senha-de-teste-com-12+";
const CODIGO = "OPI-1";
const PESSOAL = { cpf: "000.000.001-91", telefone: "(21) 90000-0000", endereco_cidade: "Niterói" };

const servico = createClient(URL_SUPABASE, CHAVE_SERVICO, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const CONTAS = {
  operador: ["operador", "geral"],
  operadorSoEad: ["operador", "ead_semipresencial"],
  operadorDeEad: ["operador_ensino_a_distancia", "ead_semipresencial"],
  encarregadoDeEad: ["encarregado_ensino_a_distancia", "ead_semipresencial"],
} as const;
type Conta = keyof typeof CONTAS;

const sessoes = new Map<Conta, SupabaseClient>();
const sessao = (c: Conta) => sessoes.get(c)!;
let instrutor = "";

function conferir(o: string, error: { message: string } | null): void {
  if (error) throw new Error(`${o}: ${error.message}`);
}

async function limpar(): Promise<void> {
  await servico.from("instrutores").delete().like("codigo", "OPI-%");
  await servico.from("usuarios").delete().like("codigo", "USR-OPI-%");
  for (let pagina = 1; pagina <= 20; pagina += 1) {
    const { data, error } = await servico.auth.admin.listUsers({ page: pagina, perPage: 200 });
    if (error || data.users.length === 0) break;
    for (const u of data.users)
      if ((u.email ?? "").endsWith(`@${DOMINIO}`)) await servico.auth.admin.deleteUser(u.id);
    if (data.users.length < 200) break;
  }
}

beforeAll(async () => {
  await limpar();
  for (const [conta, [perfil, escopo]] of Object.entries(CONTAS)) {
    const email = `${conta.toLowerCase()}@${DOMINIO}`;
    const { data, error } = await servico.auth.admin.createUser({
      email,
      password: SENHA,
      email_confirm: true,
    });
    conferir(conta, error);
    const { error: e2 } = await servico.from("usuarios").insert({
      codigo: `USR-OPI-${conta}`,
      auth_user_id: data.user!.id,
      email,
      nome: `Prova OPI ${conta}`,
      perfil,
      escopo_curso: escopo,
    });
    conferir(conta, e2);
    const cliente = createClient(URL_SUPABASE, CHAVE_ANON, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    conferir("login", (await cliente.auth.signInWithPassword({ email, password: SENHA })).error);
    sessoes.set(conta as Conta, cliente);
  }
}, 60_000);

afterAll(limpar, 60_000);

beforeEach(async () => {
  await servico.from("instrutores").delete().eq("codigo", CODIGO);
  const { data, error } = await servico
    .from("instrutores")
    .insert({
      codigo: CODIGO,
      posto_graduacao: "CT",
      esp_hab_obs: "(T)",
      nome_completo: "Instrutor da prova OPI",
      categoria: "Militar da ativa",
      om: "CIAARA",
      ...PESSOAL,
    })
    .select("id")
    .single();
  conferir("instrutor", error);
  instrutor = data!.id as string;
});

const editar = (c: Conta) =>
  sessao(c).from("instrutores").update({ dep_divisao: "Ensino" }).eq("id", instrutor).select("id");
async function gravado() {
  const { data, error } = await servico
    .from("instrutores")
    .select("dep_divisao, cpf, telefone, endereco_cidade")
    .eq("id", instrutor)
    .single();
  conferir("ler", error);
  return data;
}

describe("spec 044, item 10 · a ficha do instrutor pelo Operador", () => {
  it("grava a ficha, e o dado pessoal fica como estava", async () => {
    const { data, error } = await editar("operador");
    expect(error, JSON.stringify(error)).toBeNull();
    expect(data).toHaveLength(1);
    expect(await gravado()).toEqual({ dep_divisao: "Ensino", ...PESSOAL });
  });

  it("não lê nem grava o dado pessoal, por caminho nenhum", async () => {
    const s = sessao("operador");
    expect((await s.from("instrutores").select("cpf")).error?.code).toBe("42501");
    const { data: visao } = await s
      .from("vw_instrutor_dados_pessoais")
      .select("id")
      .eq("id", instrutor);
    expect(visao ?? []).toEqual([]);
    expect(
      (await s.from("instrutores").update({ cpf: null }).eq("id", instrutor)).error?.code,
    ).toBe("42501");
    const { error } = await s.rpc("gravar_dados_pessoais_instrutor", {
      p_instrutor_id: instrutor,
      p_dados: { cpf: null },
    });
    expect(error?.code).toBe("42501");
    expect(await gravado()).toMatchObject(PESSOAL);
  });

  it("não ganhou o cadastro nem a exclusão de instrutor", async () => {
    const { error } = await sessao("operador").from("instrutores").insert({
      codigo: "OPI-2",
      posto_graduacao: "CT",
      esp_hab_obs: "(T)",
      nome_completo: "Outro da prova OPI",
      categoria: "Militar da ativa",
      om: "CIAARA",
    });
    expect(error?.code).toBe("42501");
    const { error: e2 } = await sessao("operador").rpc("excluir_instrutor", {
      p_instrutor_id: instrutor,
      p_codigo_confirmacao: CODIGO,
    });
    expect(e2?.code).toBe("42501");
  });

  it.each(["operadorSoEad", "operadorDeEad"] as const)(
    "%s não grava a ficha, e a tela sabe que não",
    async (c) => {
      const { data, error } = await editar(c);
      expect(error).toBeNull();
      expect(data).toEqual([]);
      expect((await gravado())?.dep_divisao).toBeNull();
    },
  );

  it("o Operador restrito a EAD ouve do banco que a ficha lhe foi retirada", async () => {
    const { data } = await sessao("operadorSoEad").rpc("permissoes_negadas_pelo_escopo");
    expect(data).toContainEqual({ recurso: "instrutores", acao: "editar" });
  });

  it("controle: o Encarregado de EAD, que já editava, continua", async () => {
    const { data, error } = await editar("encarregadoDeEad");
    expect(error).toBeNull();
    expect(data).toHaveLength(1);
  });
});
