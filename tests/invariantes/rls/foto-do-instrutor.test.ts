/**
 * Spec 046, item 4 — quem escreve e quem lê a foto do instrutor, com sessão de verdade.
 *
 * ⚠️ A recusa do Storage vem por HTTP: `403` é a policy. Cada negativa confere o código, e não só que houve erro.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { chaveLocal } from "./chaves-locais";

const URL_SUPABASE = chaveLocal("API_URL", "SUPABASE_URL_TESTE");
const CHAVE_ANON = chaveLocal("PUBLISHABLE_KEY", "SUPABASE_ANON_KEY_TESTE");
const semSessao = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = createClient(
  URL_SUPABASE,
  chaveLocal("SECRET_KEY", "SUPABASE_SERVICE_ROLE_KEY_TESTE"),
  semSessao,
);

const DOMINIO = "foto-do-instrutor.teste";
const SENHA = "senha-de-teste-com-12+";
const BALDE = "fotos-de-instrutor";
const CODIGO = "T046-FOTO";
const PNG = Buffer.from("89504e470d0a1a0a0000000d49484452", "hex");
const imagem = { contentType: "image/png", upsert: true };

/** Quem edita instrutor, e quem só lê. */
const PERFIS = { edita: "operador", le: "visualizacao" } as const;
type Papel = keyof typeof PERFIS;
const sessoes = new Map<Papel, SupabaseClient>();
const sessao = (p: Papel) => sessoes.get(p)!;
const codigoDe = (erro: unknown) => (erro as { statusCode?: string } | null)?.statusCode;
let id = "";

async function limpar() {
  const { data } = await admin.auth.admin.listUsers({ perPage: 1000 });
  for (const u of data?.users ?? []) {
    if (!u.email?.endsWith(`@${DOMINIO}`)) continue;
    await admin.from("usuarios").delete().eq("auth_user_id", u.id);
    await admin.auth.admin.deleteUser(u.id);
  }
  const { data: deles } = await admin.from("instrutores").select("id").eq("codigo", CODIGO);
  for (const i of deles ?? []) await admin.storage.from(BALDE).remove([`${i.id}/foto`]);
  await admin.from("instrutores").delete().eq("codigo", CODIGO);
}

beforeAll(async () => {
  await limpar();
  const { data, error } = await admin
    .from("instrutores")
    .insert({
      codigo: CODIGO,
      posto_graduacao: "SO",
      esp_hab_obs: "-HN",
      nome_completo: "Prova Da Foto",
      categoria: "Militar da ativa",
      om: "CIAARA",
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  id = data.id;
  for (const papel of Object.keys(PERFIS) as Papel[]) {
    const email = `${papel}@${DOMINIO}`;
    const conta = await admin.auth.admin.createUser({
      email,
      password: SENHA,
      email_confirm: true,
    });
    if (conta.error) throw new Error(conta.error.message);
    const cadastro = await admin.from("usuarios").insert({
      codigo: `USR-FOTO-${papel}`,
      auth_user_id: conta.data.user.id,
      email,
      nome: `Prova ${papel}`,
      perfil: PERFIS[papel],
      escopo_curso: "geral",
    });
    if (cadastro.error) throw new Error(cadastro.error.message);
    const cliente = createClient(URL_SUPABASE, CHAVE_ANON, semSessao);
    const entrou = await cliente.auth.signInWithPassword({ email, password: SENHA });
    if (entrou.error) throw new Error(entrou.error.message);
    sessoes.set(papel, cliente);
  }
}, 60_000);

afterAll(limpar);

describe("spec 046, item 4 · a foto do instrutor", () => {
  it("quem só lê o cadastro não envia", async () => {
    const { error } = await sessao("le").storage.from(BALDE).upload(`${id}/foto`, PNG, imagem);
    expect(codigoDe(error)).toBe("403");
  });

  it("quem edita envia e troca, no caminho do instrutor", async () => {
    const balde = sessao("edita").storage.from(BALDE);
    expect((await balde.upload(`${id}/foto`, PNG, imagem)).error).toBeNull();
    expect((await balde.upload(`${id}/foto`, PNG, imagem)).error).toBeNull();
  });

  it("nem quem edita grava fora do caminho: outro nome, ou pasta que não é de instrutor", async () => {
    const balde = sessao("edita").storage.from(BALDE);
    expect(codigoDe((await balde.upload(`${id}/outra`, PNG, imagem)).error)).toBe("403");
    const semDono = "00000000-0000-4000-8000-000000000000/foto";
    expect(codigoDe((await balde.upload(semDono, PNG, imagem)).error)).toBe("403");
  });

  it("quem lê o cadastro vê a foto, e quem não entrou não", async () => {
    expect(
      (await sessao("le").storage.from(BALDE).createSignedUrl(`${id}/foto`, 60)).error,
    ).toBeNull();
    const anonimo = createClient(URL_SUPABASE, CHAVE_ANON, semSessao);
    expect(
      (await anonimo.storage.from(BALDE).createSignedUrl(`${id}/foto`, 60)).error,
    ).not.toBeNull();
  });

  it("⚠️ o motor recusa GIF, sem passar por tela nenhuma", async () => {
    const { error } = await sessao("edita")
      .storage.from(BALDE)
      .upload(`${id}/foto`, PNG, { contentType: "image/gif", upsert: true });
    expect(codigoDe(error)).toBe("415");
  });
});
