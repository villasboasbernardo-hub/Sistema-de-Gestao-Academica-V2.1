/**
 * Bloco 28 (spec 044), item 11 — Administração › Permissões, pelo menu.
 *
 * ⚠️ O QUE DISCRIMINA: o que o Admin liga na tela muda o que o BANCO deixa a outra conta fazer, e desligar volta ao que era. O perfil
 *    usado é o `visualizacao`, e a matriz dele é devolvida no fim mesmo se o teste falhar.
 */
import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";

import { apagarConta, chaveLocal, criarConta, emailDeTeste, entrar } from "./conta-de-teste";

const servico = createClient(chaveLocal("API_URL"), chaveLocal("SECRET_KEY"), {
  auth: { persistSession: false, autoRefreshToken: false },
});
const PERFIL = "visualizacao";
let admin = "";
let leitor = "";
let antes: { recurso: string; acao: string; permitido: boolean }[] = [];

const matriz = async () => {
  const { data, error } = await servico
    .from("perfil_permissao")
    .select("recurso, acao, permitido")
    .eq("perfil", PERFIL)
    .order("recurso")
    .order("acao");
  if (error) throw error;
  return data;
};
const ligadas = async () =>
  (await matriz()).filter((l) => l.permitido).map((l) => `${l.recurso}:${l.acao}`);

test.beforeAll(async ({}, info) => {
  admin = emailDeTeste("perm-admin", info.workerIndex);
  leitor = emailDeTeste("perm-leitor", info.workerIndex);
  await criarConta(admin, `USR-PRA-${info.workerIndex}`, "admin", "geral");
  await criarConta(leitor, `USR-PRL-${info.workerIndex}`, PERFIL, "geral");
  antes = await matriz();
});

test.afterAll(async () => {
  const { error } = await servico.from("perfil_permissao").upsert(
    (await matriz()).map(({ recurso, acao }) => ({
      perfil: PERFIL,
      recurso,
      acao,
      permitido: antes.some((l) => l.recurso === recurso && l.acao === acao && l.permitido),
    })),
    { onConflict: "perfil,recurso,acao" },
  );
  await apagarConta(admin);
  await apagarConta(leitor);
  if (error) throw error;
});

test("o Admin liga e desliga pela tela, com a dependência, e as células travadas não mudam", async ({
  page,
}) => {
  await entrar(page, admin, "/inicio");
  await page
    .getByRole("navigation", { name: "Navegação principal" })
    .getByRole("link", { name: "Administração" })
    .click();
  await page
    .getByRole("navigation", { name: "Administração" })
    .getByRole("link", { name: "Permissões" })
    .click();
  const perfil = page.getByRole("combobox", { name: "Perfil" });

  /* O Admin: tudo ligado, nada para mudar. */
  await perfil.selectOption("admin");
  await expect(
    page.getByText("O Admin tem todas as permissões, e elas não mudam.").first(),
  ).toBeVisible();
  await expect(page.getByRole("switch")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Gravar permissões" })).toHaveCount(0);

  await perfil.selectOption(PERFIL);
  await expect(page).toHaveURL(/perfil=visualizacao/);
  /* Travadas, com o motivo no nome. */
  await expect(
    page.getByRole("button", { name: "Calendário: Excluir: não. Só o Admin" }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: /^Usuários: Visualizar: não\./ })).toBeVisible();
  await expect(
    page.getByRole("button", { name: /^Turmas com lançamentos: Excluir: não\./ }),
  ).toBeVisible();

  /* Desligar o ver de Turmas e ligar o criar: o ver volta junto. */
  const ver = page.getByRole("switch", { name: "Turmas: Visualizar", exact: true });
  await ver.click();
  await expect(ver).not.toBeChecked();
  await expect(perfil).toBeDisabled();
  await page.getByRole("switch", { name: "Turmas: Criar", exact: true }).press("Space");
  await expect(ver).toBeChecked();
  await expect(page.getByRole("button", { name: /^Turmas: Excluir: sim\./ })).toBeVisible();
  await page.getByRole("button", { name: "Gravar permissões" }).click();
  await expect(page.getByRole("alertdialog")).toContainText("Passa a poder: Turmas: Criar.");
  await page.getByRole("alertdialog").getByRole("button", { name: "Gravar" }).click();
  await expect(page.getByText("Permissões gravadas.")).toBeVisible();
  expect(await ligadas()).toContain("turmas:criar");

  /* «Todas», e o que é só do Admin fica de fora. */
  await page.getByRole("button", { name: "Todas as permissões" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Todas as permissões" }).click();
  await page.getByRole("button", { name: "Gravar permissões" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Gravar" }).click();
  await expect(page.getByText("Permissões gravadas.")).toBeVisible();
  const todas = await ligadas();
  expect(todas).toContain("calendario:criar");
  expect(todas.filter((c) => c.startsWith("usuarios:") || c.startsWith("exclusao_de"))).toEqual([]);

  /* «Só visualização» desliga o que se escreve. */
  await page.getByRole("button", { name: "Só visualização" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Só visualização" }).click();
  await page.getByRole("button", { name: "Gravar permissões" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Gravar" }).click();
  await expect(page.getByText("Permissões gravadas.")).toBeVisible();
  expect((await ligadas()).filter((c) => !c.endsWith(":ler"))).toEqual([]);

  const { data } = await servico
    .from("permissoes_alteracoes")
    .select("de, para")
    .eq("perfil", PERFIL)
    .eq("recurso", "turmas")
    .eq("acao", "criar")
    .order("registrado_em", { ascending: false })
    .limit(2);
  expect(data).toEqual([
    { de: true, para: false },
    { de: false, para: true },
  ]);
});

test("TC-001 e duas telas abertas: a dependência aparece na confirmação, e a segunda gravação é recusada", async ({
  page,
}) => {
  await entrar(page, admin, `/admin/permissoes?perfil=${PERFIL}`);
  const outra = await page.context().newPage();
  await outra.goto(`/admin/permissoes?perfil=${PERFIL}`);
  const gravar = async (p: typeof page) => {
    await p.getByRole("button", { name: "Gravar permissões" }).click();
    await p.getByRole("alertdialog").getByRole("button", { name: "Gravar" }).click();
  };

  await outra.getByRole("switch", { name: "Turmas: Criar", exact: true }).click();

  await page
    .getByRole("switch", { name: "Habilitar instrutor pela turma: Criar", exact: true })
    .click();
  await page.getByRole("button", { name: "Gravar permissões" }).click();
  const dialogo = page.getByRole("alertdialog");
  await expect(dialogo).toContainText("Disciplinas e unidades de ensino: Editar");
  await expect(dialogo).toContainText("Habilitar instrutor pela turma: Criar");
  await dialogo.getByRole("button", { name: "Gravar" }).click();
  await expect(page.getByText("Permissões gravadas.")).toBeVisible();

  await gravar(outra);
  await expect(outra.getByRole("alert").filter({ hasText: "outra pessoa" })).toBeVisible();
  await expect(
    outra.getByRole("switch", { name: "Habilitar instrutor pela turma: Criar", exact: true }),
  ).toBeChecked();
  await expect(outra.getByRole("switch", { name: "Turmas: Criar", exact: true })).not.toBeChecked();
  const agora = await ligadas();
  expect(agora).toContain("habilitacao_pela_turma:criar");
  expect(agora).not.toContain("turmas:criar");
});

test("quem não é Admin vê a tabela e não tem o que mudar", async ({ page }) => {
  await entrar(page, leitor, "/admin/permissoes?perfil=operador");
  await expect(page.getByRole("heading", { name: "Permissões", level: 1 })).toBeVisible();
  await expect(page.getByRole("row", { name: /^Cursos / })).toBeVisible();
  await expect(page.getByRole("switch")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Gravar permissões" })).toHaveCount(0);
});
