/**
 * Bloco 28 (spec 044), itens 10, 12, 13, 14 e 15 — o Operador edita a ficha do instrutor, pelo menu.
 *
 * ⚠️ O QUE DISCRIMINA: o dado pessoal gravado antes continua no banco depois de o Operador gravar a ficha; e a grade se muda só com o
 *    teclado.
 */
import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";

import { apagarConta, chaveLocal, criarConta, emailDeTeste, entrar } from "./conta-de-teste";

const servico = createClient(chaveLocal("API_URL"), chaveLocal("SECRET_KEY"), {
  auth: { persistSession: false, autoRefreshToken: false },
});
const CODIGO = "9280028";
const NOME = "Instrutor Da Ficha Do Operador";
const OM = "OM-B28";
let operador = "";
let OUTRA = "";

const limpar = async () => {
  await servico.from("instrutores").delete().eq("codigo", CODIGO);
};

test.beforeAll(async ({}, info) => {
  await limpar();
  operador = emailDeTeste("ficha-operador", info.workerIndex);
  await criarConta(operador, `USR-FOP-${info.workerIndex}`, "operador", "geral");
  const { error } = await servico.from("instrutores").insert({
    codigo: CODIGO,
    posto_graduacao: "SO",
    esp_hab_obs: "(RM1-FR)",
    nome_completo: NOME,
    categoria: "Militar da Ativa",
    om: OM,
    preferencia: "Sem preferência",
    telefone: "(21) 90000-0000",
  });
  if (error) throw error;
});

test.afterAll(async () => {
  await limpar();
  await apagarConta(operador);
});

test("do menu à ficha: edita as listas e a grade, e o dado pessoal fica como estava", async ({
  page,
}) => {
  await entrar(page, operador, "/inicio");
  await page
    .getByRole("navigation", { name: "Navegação principal" })
    .getByRole("link", { name: "Instrutores", exact: true })
    .click();
  await page.getByRole("grid", { name: "Instrutores" }).getByText(NOME).click();
  await expect(page.locator("h1")).toContainText(`SO (RM1-FR) ${NOME}`);
  await expect(page.getByText("Indiferente em todos os dias")).toBeVisible();
  await expect(page.getByRole("button", { name: "Excluir instrutor" })).toHaveCount(0);

  await page.locator('[data-slot="abrir-edicao-do-instrutor"]').click();
  await expect(page.getByText("Identificação civil e residência")).toHaveCount(0);
  /* A grafia antiga abre na opção de hoje. */
  await expect(page.locator('select[name="categoria"]')).toHaveValue("Militar da ativa");
  await expect(page.locator('select[name="esp_hab_obs"]')).toHaveValue("FR");
  await expect(page.locator('select[name="reserva"]')).toHaveValue("RM1");
  await expect(page.locator('select[name="om"]')).toHaveValue(OM);
  await expect(page.locator('textarea[name="preferencia"]')).toHaveValue("Sem preferência");

  await page.locator('select[name="categoria"]').selectOption("TTC");
  /* «Outra» abre o catálogo, e o escolhido vai para a sigla junto com a reserva. */
  await page.locator('select[name="esp_hab_obs"]').selectOption("__outra__");
  const doCatalogo = page.locator('select[name="esp_hab_obs_outra"]');
  OUTRA = (await doCatalogo.locator("option").nth(1).getAttribute("value")) ?? "";
  expect(OUTRA).toMatch(/^[A-Z]+$/);
  await doCatalogo.selectOption(OUTRA);
  /* Só teclado: uma vez é preferência, duas é nunca. */
  await page.getByRole("button", { name: "Segunda-feira, manhã: Indiferente" }).focus();
  await page.keyboard.press("Space");
  await expect(
    page.getByRole("button", { name: "Segunda-feira, manhã: Preferência" }),
  ).toBeFocused();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Segunda-feira, tarde: Nunca" })).toBeFocused();

  await page.getByRole("button", { name: "Gravar alterações", exact: true }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Gravar", exact: true }).click();
  await expect(page.getByText("Alterações gravadas.")).toBeVisible({ timeout: 15_000 });

  const { data } = await servico
    .from("instrutores")
    .select("categoria, esp_hab_obs, om, preferencia, telefone, disponibilidade_semanal")
    .eq("codigo", CODIGO)
    .single();
  expect(data).toEqual({
    categoria: "TTC",
    esp_hab_obs: `(RM1-${OUTRA})`,
    om: OM,
    preferencia: "Sem preferência",
    telefone: "(21) 90000-0000",
    disponibilidade_semanal: { segunda_manha: "preferencia", segunda_tarde: "nunca" },
  });

  await page.locator('[data-slot="voltar-a-ficha"]').click();
  await expect(page.locator('[data-slot="grade-da-semana"]')).toContainText("Preferência");
  await expect(page.getByText("Tarefa por Tempo Certo (TTC)")).toBeVisible();
});
