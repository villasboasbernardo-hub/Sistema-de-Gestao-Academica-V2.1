/**
 * Bloco 28 (spec 044), item 11 — a matriz de permissões com SESSÃO REAL, pela interface de dados (DoD 4).
 *
 * O CASO QUE DISCRIMINA (DoD 8): a mesma escrita que o Admin faz é recusada ao Encarregado; e o próprio Admin é recusado na linha
 * dele, em `usuarios` e no que o alcance de EAD nega.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { chaveLocal } from "./chaves-locais";

const URL_SUPABASE = chaveLocal("API_URL", "SUPABASE_URL_TESTE");
const CHAVE_ANON = chaveLocal("PUBLISHABLE_KEY", "SUPABASE_ANON_KEY_TESTE");
const CHAVE_SERVICO = chaveLocal("SECRET_KEY", "SUPABASE_SERVICE_ROLE_KEY_TESTE");
const DOMINIO = "ciaara.testemtz";
const SENHA = "senha-de-teste-com-12+";
const SEM_SESSAO = { auth: { persistSession: false, autoRefreshToken: false } };
const servico = createClient(URL_SUPABASE, CHAVE_SERVICO, SEM_SESSAO);

const CONTAS = {
  admin: "admin",
  encarregado: "encarregado_administracao_academica",
  leitor: "visualizacao",
} as const;
type Conta = keyof typeof CONTAS;
const sessoes = new Map<Conta, SupabaseClient>();
const sessao = (c: Conta) => sessoes.get(c)!;

const dar = (c: Conta, perfil: string, recurso: string, acao: string, permitido: boolean) =>
  sessao(c)
    .from("perfil_permissao")
    .upsert({ perfil, recurso, acao, permitido }, { onConflict: "perfil,recurso,acao" })
    .select("id");

/** O par que o teste liga e desliga: não existe na matriz de nenhum outro teste. */
const PAR = ["visualizacao", "ta_fora_do_dsa", "editar"] as const;

async function limpar() {
  await servico
    .from("perfil_permissao")
    .update({ permitido: false })
    .eq("perfil", PAR[0])
    .eq("recurso", PAR[1])
    .eq("acao", PAR[2]);
  await servico.from("usuarios").delete().like("codigo", "USR-MTZ-%");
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
  for (const [conta, perfil] of Object.entries(CONTAS)) {
    const email = `${conta}@${DOMINIO}`;
    const { data, error } = await servico.auth.admin.createUser({
      email,
      password: SENHA,
      email_confirm: true,
    });
    if (error) throw error;
    const linha = await servico.from("usuarios").insert({
      codigo: `USR-MTZ-${conta}`,
      email,
      nome: `Prova ${conta}`,
      perfil,
      escopo_curso: "geral",
      auth_user_id: data.user.id,
    });
    if (linha.error) throw linha.error;
    const cliente = createClient(URL_SUPABASE, CHAVE_ANON, SEM_SESSAO);
    const entrou = await cliente.auth.signInWithPassword({ email, password: SENHA });
    if (entrou.error) throw entrou.error;
    sessoes.set(conta as Conta, cliente);
  }
}, 60_000);
afterAll(limpar, 60_000);

describe("spec 044, item 11 · quem grava a matriz", () => {
  it("o Encarregado é recusado, e o Admin grava a mesma linha", async () => {
    expect((await dar("encarregado", ...PAR, true)).error?.code).toBe("42501");
    const gravou = await dar("admin", ...PAR, true);
    expect(gravou.error).toBeNull();
    expect(gravou.data).toHaveLength(1);
  });

  it("o Admin é recusado na própria linha, em usuários e no que o alcance de EAD nega", async () => {
    for (const r of [
      await dar("admin", "admin", "cursos", "criar", false),
      await dar("admin", "operador", "usuarios", "ler", true),
      await dar("admin", "encarregado_ensino_a_distancia", "parametros", "editar", true),
    ]) {
      expect(r.error?.code).toBe("42501");
      expect(r.error?.hint).toBe("permissao_travada");
    }
  });

  it("um lote com uma linha travada não grava nenhuma", async () => {
    const lote = await sessao("admin")
      .from("perfil_permissao")
      .upsert(
        [
          { perfil: PAR[0], recurso: PAR[1], acao: PAR[2], permitido: false },
          { perfil: PAR[0], recurso: "usuarios", acao: "editar", permitido: true },
        ],
        { onConflict: "perfil,recurso,acao" },
      );
    expect(lote.error?.code).toBe("42501");
    const { data } = await servico
      .from("perfil_permissao")
      .select("permitido")
      .match({ perfil: PAR[0], recurso: PAR[1], acao: PAR[2] })
      .single();
    expect(data?.permitido).toBe(true);
  });

  it("duas gravações ao mesmo tempo, sobre a mesma leitura: uma entra, e a outra é recusada com aviso", async () => {
    const { data: lidas } = await servico
      .from("perfil_permissao")
      .select("recurso, acao")
      .eq("perfil", PAR[0])
      .eq("permitido", true);
    const vistas = (lidas ?? []).map((l) => `${l.recurso}:${l.acao}`);
    const chave = `${PAR[1]}:${PAR[2]}`;
    const gravar = (c: Conta, mudancas: object[]) =>
      sessao(c).rpc("gravar_permissoes", {
        p_perfil: PAR[0],
        p_vistas: vistas,
        p_mudancas: mudancas,
      });
    const respostas = await Promise.all([
      gravar("admin", [{ chave, permitido: false }]),
      gravar("admin", [{ chave, permitido: false }]),
    ]);
    expect(respostas.filter((r) => r.error === null)).toHaveLength(1);
    expect(respostas.find((r) => r.error !== null)?.error?.hint).toBe("permissoes_mudaram");

    const { data: agora } = await servico
      .from("perfil_permissao")
      .select("recurso, acao")
      .eq("perfil", PAR[0])
      .eq("permitido", true);
    const doEncarregado = await sessao("encarregado").rpc("gravar_permissoes", {
      p_perfil: PAR[0],
      p_vistas: (agora ?? []).map((l) => `${l.recurso}:${l.acao}`),
      p_mudancas: [{ chave, permitido: true }],
    });
    expect(doEncarregado.error?.code).toBe("42501");
  });

  it("a trilha se lê com auditoria, e quem não a tem recebe vazio; ninguém a escreve", async () => {
    const ler = (c: Conta) =>
      sessao(c)
        .from("permissoes_alteracoes")
        .select("id")
        .eq("perfil", PAR[0])
        .eq("recurso", PAR[1]);
    expect((await ler("encarregado")).data?.length).toBeGreaterThan(0);
    expect((await ler("leitor")).data).toEqual([]);
    const escreveu = await sessao("admin")
      .from("permissoes_alteracoes")
      .insert({ perfil: "operador", recurso: "x", acao: "ler", de: false, para: true });
    expect(escreveu.error?.code).toBe("42501");
    const apagou = await servico.from("permissoes_alteracoes").delete().eq("perfil", PAR[0]);
    expect(apagou.error?.code).toBe("42501");
  });
});
