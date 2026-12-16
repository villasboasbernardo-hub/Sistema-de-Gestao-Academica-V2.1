/**
 * Habilitar um instrutor do cadastro a partir da turma (spec 044, item 16), com o perfil **Operador**, que não edita a ficha do
 * instrutor.
 *
 * ⚠️ QUEM PODE, E ATÉ ONDE, é do banco e se prova em `tests/invariantes/rls/habilitar-pela-turma.test.ts`. Aqui é o percurso: a
 *    pergunta, o «Não» que não grava, o «Sim» que grava os dois e o aviso.
 */
import { expect, test, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

import { apagarConta, chaveLocal, criarConta, emailDeTeste, entrar } from "./conta-de-teste";
import {
  codigoDaTurmaUm,
  disciplinaSemUe,
  limparAmostraDaGrade,
  semearGradeDeDisciplinas,
  selo,
  type AmostraDaGrade,
} from "./disciplinas-de-teste";
import { abrirLinha } from "./linha-expansivel";

const banco = createClient(chaveLocal("API_URL"), chaveLocal("SECRET_KEY"), {
  auth: { persistSession: false, autoRefreshToken: false },
});
const DETALHE = '[data-slot="detalhe-da-disciplina-da-turma"]';
const DIALOGO = '[data-slot="dialogo-dos-instrutores"]';

let OPERADOR = "";
let ORIENTADOR = "";
let PROCESSO = 0;
let amostra: AmostraDaGrade;

test.beforeAll(async ({}, info) => {
  PROCESSO = info.workerIndex;
  OPERADOR = emailDeTeste("habturmaop", PROCESSO);
  ORIENTADOR = emailDeTeste("habturmaor", PROCESSO);
  await criarConta(OPERADOR, `USR-HTOP-${PROCESSO}`, "operador");
  await criarConta(ORIENTADOR, `USR-HTOR-${PROCESSO}`, "encarregado_orientacao_pedagogica");
  amostra = await semearGradeDeDisciplinas(PROCESSO);
});

test.afterAll(async () => {
  await limparAmostraDaGrade(PROCESSO);
  await apagarConta(OPERADOR);
  await apagarConta(ORIENTADOR);
});

/** Ninguém habilitado na disciplina sem unidades, e ninguém nela na turma. */
test.beforeEach(async () => {
  const { data } = await banco
    .from("turma_disciplina")
    .select("id")
    .eq("disciplina_id", amostra.disciplinaSemUeId);
  const linhas = (data ?? []).map((l) => l.id as string);
  await banco.from("turma_disciplina_instrutor").delete().in("turma_disciplina_id", linhas);
  await banco.from("instrutor_disciplina").delete().eq("disciplina_id", amostra.disciplinaSemUeId);
});

async function habilitados(): Promise<string[]> {
  const { data } = await banco
    .from("instrutor_disciplina")
    .select("instrutor_id")
    .eq("disciplina_id", amostra.disciplinaSemUeId)
    .eq("status", "ativo");
  return (data ?? []).map((l) => l.instrutor_id as string);
}

async function abrirDisciplina(page: Page, email: string): Promise<void> {
  await entrar(page, email, `/turmas/${encodeURIComponent(codigoDaTurmaUm(PROCESSO))}`);
  await abrirLinha(
    page.locator('[data-slot="disciplinas-da-turma"]'),
    disciplinaSemUe(PROCESSO).nome,
  );
  await expect(page.locator(DETALHE)).toBeVisible();
}

async function escolher(page: Page, nome: string): Promise<void> {
  await page
    .locator(`${DIALOGO} [data-slot="habilitar-na-turma"] [data-slot="seletor-instrutor"]`)
    .click();
  const lista = page.locator('[data-slot="popover-content"]');
  await lista.getByRole("textbox").or(lista.getByRole("searchbox")).first().fill(nome);
  await lista.getByRole("option").first().click();
}

test("o Operador responde à pergunta: «Não» não grava; «Sim» habilita, põe na turma e avisa", async ({
  page,
}) => {
  const nome = `${selo(PROCESSO)} Instrutor 2`;
  await abrirDisciplina(page, OPERADOR);
  await expect(page.locator(`${DETALHE} [data-slot="sem-habilitado"]`)).toBeVisible();
  await page.locator(`${DETALHE} [data-slot="editar-instrutores"]`).click();

  await escolher(page, nome);
  const pergunta = page.locator(`${DIALOGO} [data-slot="confirmar-habilitacao"]`);
  await expect(pergunta).toContainText("Deseja habilitar");
  await expect(pergunta).toContainText(
    `para ministrar ${disciplinaSemUe(PROCESSO).nome} neste curso?`,
  );
  await pergunta.getByRole("button", { name: "Não", exact: true }).click();
  await expect(pergunta).toHaveCount(0);
  expect(await habilitados()).toEqual([]);

  await escolher(page, nome);
  await pergunta.getByRole("button", { name: "Sim, habilitar" }).click();
  await expect(page.locator(DIALOGO)).toHaveCount(0, { timeout: 15_000 });
  await expect(page.locator(DETALHE).getByRole("status")).toContainText("Cadastro atualizado");
  await expect(page.locator(`${DETALHE} [data-slot="atribuidos-em-leitura"] li`)).toHaveCount(1);
  expect(await habilitados()).toEqual([amostra.instrutores[1]]);

  /* Com o cartão mexido, a opção espera pela gravação. */
  await page.locator(`${DETALHE} [data-slot="editar-instrutores"]`).click();
  await page.locator(DIALOGO).getByRole("button", { name: "Tirar" }).click();
  await expect(page.locator(`${DIALOGO} [data-slot="habilitar-na-turma"]`)).toContainText(
    "Grave ou cancele as mudanças",
  );
});

test("quem não tem a permissão não vê a opção", async ({ page }) => {
  await abrirDisciplina(page, ORIENTADOR);
  await expect(page.locator(`${DETALHE} [data-slot="sem-habilitado"]`)).toBeVisible();
  await expect(page.locator(`${DETALHE} [data-slot="editar-instrutores"]`)).toHaveCount(0);
});
