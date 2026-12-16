/**
 * Spec 046 (Bloco 30), itens 3, 4 e 5 — do menu à ficha: a foto, e o papel com os campos em branco.
 *
 * ⚠️ O QUE DISCRIMINA: o CPF está gravado no banco e não aparece em tela nenhuma nem no papel.
 */
import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";

import { apagarConta, chaveLocal, criarConta, emailDeTeste, entrar } from "./conta-de-teste";

const servico = createClient(chaveLocal("API_URL"), chaveLocal("SECRET_KEY"), {
  auth: { persistSession: false, autoRefreshToken: false },
});
const CODIGO = "9300046";
const NOME = "Instrutor Da Foto E Do Papel";
const CPF = "000.111.222-33";
const PNG_DE_1X1 = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64",
);
let conta = "";
let id = "";

const limpar = async () => {
  const { data } = await servico.from("instrutores").select("id").eq("codigo", CODIGO);
  for (const i of data ?? [])
    await servico.storage.from("fotos-de-instrutor").remove([`${i.id}/foto`]);
  await servico.from("instrutores").delete().eq("codigo", CODIGO);
};

test.beforeAll(async ({}, info) => {
  await limpar();
  conta = emailDeTeste("foto-instrutor", info.workerIndex);
  await criarConta(
    conta,
    `USR-FTI-${info.workerIndex}`,
    "encarregado_administracao_academica",
    "geral",
  );
  const { data, error } = await servico
    .from("instrutores")
    .insert({
      codigo: CODIGO,
      posto_graduacao: "SO",
      esp_hab_obs: "-HN",
      nome_completo: NOME,
      categoria: "Militar da ativa",
      om: "OM-B30",
      cpf: CPF,
    })
    .select("id")
    .single();
  if (error) throw error;
  id = data.id;
});

test.afterAll(async () => {
  await limpar();
  await apagarConta(conta);
});

test("a ficha sem dado civil, com foto, e o papel com os campos em branco", async ({ page }) => {
  await entrar(page, conta, "/inicio");
  await page
    .getByRole("navigation", { name: "Navegação principal" })
    .getByRole("link", { name: "Instrutores", exact: true })
    .click();
  await page.getByRole("grid", { name: "Instrutores" }).getByText(NOME).click();
  await page.locator('[data-slot="abrir-edicao-do-instrutor"]').click();

  await expect(page.locator('select[name="categoria"]')).toBeVisible();
  await expect(page.getByText("Identificação civil")).toHaveCount(0);
  expect(await page.content()).not.toContain(CPF);

  /* O nome e o tipo dizem JPG, o conteúdo não: quem recusa é o servidor. */
  await page.locator('input[name="foto"]').setInputFiles({
    name: "falsa.jpg",
    mimeType: "image/jpeg",
    buffer: Buffer.from("isto não é uma imagem"),
  });
  await expect(page.getByText("não é uma imagem JPG ou PNG de verdade")).toBeVisible();

  /* O botão abre a janela de arquivos, e escolher já envia. */
  const janela = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Enviar foto" }).click();
  await (await janela).setFiles({ name: "retrato.png", mimeType: "image/png", buffer: PNG_DE_1X1 });
  await expect(page.getByText("Foto atualizada.")).toBeVisible();
  const { data } = await servico.from("instrutores").select("foto_caminho, cpf").eq("id", id);
  expect(data).toEqual([{ foto_caminho: `${id}/foto`, cpf: CPF }]);

  await page.locator('[data-slot="voltar-a-ficha"]').click();
  await expect(page.locator('[data-slot="foto-do-instrutor"] img')).toBeVisible();

  await page.locator('[data-slot="imprimir-a-ficha"]').click();
  const papel = page.locator('[data-slot="ficha-impressa"]');
  await expect(papel).toContainText(NOME);
  await expect(papel.getByAltText("Foto do instrutor")).toBeVisible();
  await expect(papel.locator('[data-slot="campos-em-branco"] dt')).toHaveCount(12);
  await expect(papel.locator('[data-slot="campos-em-branco"] dd').first()).toHaveText("");
  await expect(papel.getByText("Assinatura do instrutor")).toBeVisible();
  expect(await page.content()).not.toContain(CPF);

  await page.goBack();
  await page.locator('[data-slot="abrir-edicao-do-instrutor"]').click();
  await page.getByRole("button", { name: "Remover foto" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Remover" }).click();
  await expect(page.getByText("voltou às iniciais")).toBeVisible();
});
