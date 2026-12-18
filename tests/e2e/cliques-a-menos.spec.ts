/**
 * Bloco 32 — «Cliques a menos» da lista do dia de 17/12/2026 (rodada de fluxo da noite, achados FX-*), por clique.
 *
 * Cada caso refaz o caminho real e prova o clique que saiu: «Nova turma» na lista de Turmas; o cadastro curto de
 * instrutor, com o botão à vista sem rolar; o nome na coluna Instrutores abrindo a troca; a «Palestra» à vista no
 * lançamento do DSA; o Imprimir na linha da lista de instrutores; e o primeiro clique depois de trocar o ano na lista
 * de Turmas. O preenchimento do cronograma de uma vez está em `cronograma.spec.ts`, junto da semente dele.
 *
 * ⚠️ Nada aqui depende do dado real: turmas, disciplinas e instrutores são das amostras por processo; os cursos da
 *    «Nova turma» são lidos da própria tela.
 */
import { expect, test, type Page } from "@playwright/test";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { apagarConta, chaveLocal, criarConta, emailDeTeste, entrar } from "./conta-de-teste";
import {
  codigoDaTurmaUm,
  disciplinaComUe,
  limparAmostraDaGrade,
  semearGradeDeDisciplinas,
} from "./disciplinas-de-teste";
import { ANO, limparDsa, SEGUNDA, SEMANA, semearDsa, type DsaSemeado } from "./dsa-de-teste";
import { clicarNaTurmaDaLista, irAFichaDaTurma } from "./navegar-turmas";
import { irParaASemanaDoDia } from "./percurso-do-dsa";

test.describe.configure({ mode: "serial" });

let EMAIL = "";
let OPERADOR = "";
let PROCESSO = 0;
let S: DsaSemeado;
const OM_DA_AMOSTRA = () => `OM-CLIQUES-${PROCESSO}`;

let servico: SupabaseClient | undefined;
const banco = (): SupabaseClient =>
  (servico ??= createClient(chaveLocal("API_URL"), chaveLocal("SECRET_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
  }));

test.beforeAll(async ({}, info) => {
  PROCESSO = info.workerIndex;
  EMAIL = emailDeTeste("cliquesamenos", PROCESSO);
  OPERADOR = emailDeTeste("cliquesamenos-op", PROCESSO);
  await criarConta(EMAIL, `USR-CLQ-${PROCESSO}`);
  await criarConta(OPERADOR, `USR-CLQO-${PROCESSO}`, "operador");
  S = await semearDsa(PROCESSO, EMAIL);
  await semearGradeDeDisciplinas(PROCESSO);
});

test.afterAll(async () => {
  await banco().from("instrutores").delete().eq("om", OM_DA_AMOSTRA());
  await limparAmostraDaGrade(PROCESSO);
  await limparDsa(S);
  await apagarConta(EMAIL);
  await apagarConta(OPERADOR);
});

async function irPeloMenu(page: Page, email: string, item: string, caminho: string) {
  await entrar(page, email, "/inicio");
  await page
    .getByRole("navigation", { name: "Navegação principal" })
    .getByRole("link", { name: item, exact: true })
    .click();
  await expect.poll(() => new URL(page.url()).pathname).toBe(caminho);
}

test("FX-003 · «Nova turma» na lista de Turmas: o curso se escolhe ali, e o formulário é o do curso, sem valor-padrão", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await irPeloMenu(page, EMAIL, "Turmas", "/turmas");

  const gatilho = page.locator('[data-slot="nova-turma-da-lista"]');
  await gatilho.click();
  const cursos = page.locator('[data-slot="cursos-da-nova-turma"]');
  await expect(cursos).toBeVisible();
  const primeiro = cursos.getByRole("menuitem").first();
  const destino = (await primeiro.getAttribute("href")) ?? "";
  expect(destino).toMatch(/^\/cursos\/[^/]+\/turmas\/nova$/);
  await primeiro.click();
  await expect.poll(() => new URL(page.url()).pathname).toBe(decodeURIComponent(destino));
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Nova turma em");
  /* FR-015.1 da spec 009: a situação continua abrindo sem padrão — o atalho não escolhe por ninguém. */
  await expect(page.locator("#turma-situacao")).toHaveValue("");

  /* Com o filtro de curso já escolhido na lista, o botão vai direto ao formulário daquele curso. */
  const curso = decodeURIComponent(destino.split("/")[2] ?? "");
  await page.goto(`/turmas?curso=${encodeURIComponent(curso)}`);
  const direto = page.locator('[data-slot="nova-turma-da-lista"]');
  await expect(direto).toHaveAttribute("href", destino);
  await direto.click();
  await expect.poll(() => new URL(page.url()).pathname).toBe(decodeURIComponent(destino));
});

test("FX-004 · cadastro curto de instrutor: só os obrigatórios, o botão à vista sem rolar; o resto na ficha", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1366, height: 768 });
  await irPeloMenu(page, EMAIL, "Instrutores", "/instrutores");
  await page.getByRole("link", { name: "Novo instrutor" }).click();
  await expect.poll(() => new URL(page.url()).pathname).toBe("/instrutores/novo");

  const formulario = page.locator('[data-slot="formulario-de-instrutor"]');
  await expect(formulario).toBeVisible();
  await expect(formulario.locator('[data-slot="painel-de-disciplinas"]')).toHaveCount(0);
  await expect(formulario.locator('input[name="nome_guerra"]')).toHaveCount(0);
  await expect(formulario.locator('[data-slot="resto-na-ficha"]')).toBeVisible();
  const cadastrar = page.getByRole("button", { name: "Cadastrar instrutor", exact: true });
  await expect(cadastrar, "o botão de cadastrar ainda pede rolagem").toBeInViewport();

  await page.locator('select[name="posto_graduacao"]').selectOption("CT");
  const esp = page.locator('select[name="esp_hab_obs"]');
  if ((await esp.locator('option[value="EF"]').count()) > 0) await esp.selectOption("EF");
  else {
    await esp.selectOption({ label: "Outra" });
    await page.locator('[name="esp_hab_obs_outra"]').selectOption("EF");
  }
  await page.locator('input[name="nome_completo"]').fill(`Cadastro Curto ${PROCESSO}`);
  await page.locator('select[name="categoria"]').selectOption("Militar da ativa");
  await page.locator('select[name="om"]').selectOption({ label: "Outra" });
  await page.locator('[name="om_outra"]').fill(OM_DA_AMOSTRA());
  await expect(cadastrar).toBeInViewport();
  await cadastrar.click();
  const dialogo = page.getByRole("alertdialog");
  await dialogo.getByRole("button", { name: "Cadastrar", exact: true }).click();
  await expect
    .poll(() => new URL(page.url()).pathname, { timeout: 15_000 })
    .toMatch(/^\/instrutores\/\d+$/);

  /* Nada se perdeu: a edição tem o formulário inteiro, com o nome de guerra e as disciplinas. */
  await page.locator('[data-slot="abrir-edicao-do-instrutor"]').click();
  await expect(page).toHaveURL(/\/instrutores\/\d+\/editar/);
  await expect(page.locator('input[name="nome_guerra"]')).toBeVisible({ timeout: 15_000 });
  await expect(page.locator('[data-slot="painel-de-disciplinas"]')).toBeVisible();
});

test("FX-007 · o nome na coluna Instrutores abre a troca daquela disciplina, num clique", async ({
  page,
}) => {
  test.setTimeout(90_000);
  const turma = codigoDaTurmaUm(PROCESSO);
  const disciplina = disciplinaComUe(PROCESSO).nome;
  await irPeloMenu(page, EMAIL, "Turmas", "/turmas");
  await clicarNaTurmaDaLista(page, turma);
  await expect(page.locator('[data-slot="codigo-da-turma"]')).toHaveText(turma);
  const secao = page.locator('[data-slot="disciplinas-da-turma"]');
  await expect(secao).toBeVisible();

  const linha = secao.getByRole("row", { name: new RegExp(disciplina) });
  await linha.locator('[data-slot="trocar-instrutores-da-linha"]').click();
  const dialogo = page.locator('[data-slot="dialogo-dos-instrutores"]');
  await expect(dialogo, "o nome não abriu a troca de instrutores").toBeVisible();
  await expect(dialogo.locator('[data-slot="seletor-instrutor"]').first()).toBeVisible();
  /* A linha da disciplina abriu junto — o diálogo é o do detalhe dela. */
  await expect.poll(() => new URL(page.url()).searchParams.get("aberta")).not.toBeNull();
  await page.keyboard.press("Escape");
  await expect(dialogo).toHaveCount(0);
  await expect(page.locator('[data-slot="detalhe-da-disciplina-da-turma"]')).toBeVisible();
});

test("FX-005 · «Palestra» à vista no lançamento: um clique escolhe AEC e o tipo Palestra", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await irAFichaDaTurma(page, EMAIL, S.turmaComRelogio);
  await page.locator('[data-slot="abrir-o-dsa"]').click();
  await irParaASemanaDoDia(page, SEGUNDA, SEMANA, ANO);
  await page.locator('[data-slot="grade-alocacao"] td[data-celula="0:4"]').click();
  const formulario = page.locator('[data-slot="formulario-de-lancamento"]');
  await expect(formulario).toBeVisible();

  const atalho = formulario.locator('[data-slot="atalho-da-palestra"]');
  await expect(atalho).toHaveAttribute("aria-pressed", "false");
  await atalho.click();
  await expect(atalho).toHaveAttribute("aria-pressed", "true");
  /* DS-006: com a Palestra escolhida, só ela fica pressionada; o tipo continua AEC por baixo. */
  await expect(formulario.locator('[data-tipo="AEC"]')).toHaveAttribute("aria-pressed", "false");
  await expect(formulario.locator("#dsa-subtipo option:checked")).toHaveText("Palestra");
  /* O «Conta como» é o padrão da AEC, o mesmo que os dois cliques de antes davam. */
  await expect(formulario.locator("#dsa-conta-como")).toHaveValue("AEC");
  /* Nada foi gravado: o caso só escolhe. */
  await page.locator('[data-slot="fechar-formulario"]').click();
});

test("Imprimir a ficha do instrutor direto da linha da lista: lista, papel e o imprimir do navegador", async ({
  page,
}) => {
  test.setTimeout(60_000);
  await irPeloMenu(page, OPERADOR, "Instrutores", "/instrutores");
  const icone = page.locator('[data-slot="imprimir-a-ficha-da-linha"]').first();
  const destino = (await icone.getAttribute("href")) ?? "";
  expect(destino).toMatch(/^\/print\/instrutor\?codigo=/);
  await icone.click();
  await expect.poll(() => new URL(page.url()).pathname).toBe("/print/instrutor");
  expect(new URL(page.url()).searchParams.get("codigo")).toBe(
    new URLSearchParams(destino.split("?")[1]).get("codigo"),
  );
});

/*
 * FX-001 · o clique depois de trocar o ano. ⚠️ A causa não era o seletor de ano: era a frase da turma EAD na lista
 * (`TabelaDeTurmas.tsx`), que abria com QUALQUER ancestral focado — e depois de navegar o foco fica no `<main>`. A frase
 * da última linha dava rolagem à caixa da tabela, e o clique, que tira o foco do `<main>`, a fechava entre o `mousedown` e
 * o `mouseup`: o `click` ia para o `tbody`. Medido em 17/12/2026 no caso FX-007 acima, que reprovava 4 de 4 assim; a lista de 2027 da rodada de fluxo tem turma EAD.
 */
for (let vez = 1; vez <= 3; vez++) {
  test(`FX-001 · depois de trocar o ano em Turmas, o primeiro clique navega (${vez})`, async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await irPeloMenu(page, OPERADOR, "Turmas", "/turmas");
    const ano = page.locator('[data-slot="ano-do-painel-escolha"]');
    await ano.selectOption(String(ANO + 1));
    await page.locator('[data-slot="ano-do-painel"][data-esperando="nao"]').waitFor();
    await ano.selectOption(String(ANO));
    await page.locator('[data-slot="ano-do-painel"][data-esperando="nao"]').waitFor();
    /* A causa medida: com o foco no `<main>`, a frase da turma EAD abria sozinha e dava rolagem à lista. */
    await expect(page.locator('[data-slot="dsa-turma-ead-completo"]:visible')).toHaveCount(0);
    const dsa = page.getByRole("link", { name: `Abrir o DSA da turma ${S.turmaComRelogio}` });
    await dsa.evaluate((e) => e.scrollIntoView({ block: "center" }));
    await dsa.click();
    await expect
      .poll(() => new URL(page.url()).pathname, { timeout: 10_000 })
      .toBe(`/turmas/${encodeURIComponent(S.turmaComRelogio)}/dsa`);
  });
}
