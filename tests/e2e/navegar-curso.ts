/**
 * Chegar à página do curso e às abas dela **por clique** — spec 018 (Bloco 3).
 *
 * ⚠️ **O CAMINHO É O DO USUÁRIO**: menu *Cursos* → cartão do curso → aba. Desde o Bloco 3 a grade de disciplinas é a
 *    aba *Disciplinas* do curso, e o menu não tem mais a entrada (*"todo caminho por clique passa pelo curso"*). O
 *    `goto` fica só no ponto de partida (`entrar`).
 */
import { expect, type Page, type Locator } from "@playwright/test";

import { entrar } from "./conta-de-teste";

export type AbaDoCurso =
  "sobre" | "turmas" | "disciplinas" | "avaliacoes" | "atividades" | "horarios" | "curriculo";

/** As partes do currículo em *Editar curso* (spec 021, ajuste 3 da conferência do PR #82). */
export type ParteDaEdicao = "dados" | "disciplinas" | "horarios" | "atividades";

/** Entra, vai pelo menu até *Cursos* e abre o curso pelo cartão. */
export async function irAoCursoPorClique(page: Page, email: string, sigla: string): Promise<void> {
  await entrar(page, email, "/inicio");
  await page
    .getByRole("navigation", { name: "Navegação principal" })
    .getByRole("link", { name: "Cursos" })
    .click();
  const cartao = page.locator(
    `[data-slot="cartao-de-curso"][href="/cursos/${encodeURIComponent(sigla)}"]`,
  );
  await cartao.scrollIntoViewIfNeeded();
  await cartao.click();
  await expect(page.locator('[data-slot="abas-do-curso"]')).toBeVisible();
}

/** Clica na aba e espera o painel dela. */
export async function abrirAbaDoCurso(page: Page, aba: AbaDoCurso): Promise<void> {
  await page.locator(`[data-slot="abas-do-curso"] [role="tab"][data-aba="${aba}"]`).click();
  await expect(page).toHaveURL(new RegExp(`[?&]aba=${aba}(&|$)`));
  await expect(page.locator(`[role="tabpanel"]#painel-${aba}`)).toBeVisible();
}

/** A grade de disciplinas do curso, por clique: Cursos → curso → *Disciplinas*. */
export async function irAsDisciplinasDoCurso(
  page: Page,
  email: string,
  sigla: string,
): Promise<void> {
  await irAoCursoPorClique(page, email, sigla);
  await abrirAbaDoCurso(page, "disciplinas");
  // ⚠️ Espera pelo que só a tabela pronta tem — nunca por tempo (achado 9 do Épico 3).
  await expect(page.getByRole("columnheader", { name: "CH" })).toBeVisible();
}

/**
 * *Editar curso* por clique — Cursos → o curso → *Editar curso* (spec 021, ajuste 3 da conferência do PR #82: o
 * currículo inteiro se edita ali).
 */
export async function irAEdicaoDoCurso(page: Page, email: string, sigla: string): Promise<void> {
  await irAoCursoPorClique(page, email, sigla);
  await page.locator('[data-slot="ir-para-editar-curso"]').click();
  await expect
    .poll(() => new URL(page.url()).pathname)
    .toBe(`/cursos/${encodeURIComponent(sigla)}/editar`);
  await expect(page.locator('[data-slot="abas-da-edicao-do-curso"]')).toBeVisible();
}

/** Abre a aba *Currículo* de *Editar curso* (spec 025, D-28) — só se ela não estiver aberta. */
export async function abrirAbaDoCurriculoNaEdicao(page: Page): Promise<void> {
  const aba = page.locator(
    '[data-slot="abas-da-edicao-do-curso"] [role="tab"][data-aba="curriculo"]',
  );
  if ((await aba.getAttribute("aria-selected")) !== "true") await aba.click();
  await expect(page.locator('[data-slot="curriculo-na-edicao"]')).toBeVisible({ timeout: 15_000 });
}

/**
 * Clica na parte do currículo em edição e espera o painel dela.
 *
 * ⚠️ **DESDE O BLOCO 10 (spec 025, D-28) AS PARTES MORAM NA ABA *CURRÍCULO***, e os *dados* e o PDF saíram das partes
 *    para o alto da aba: `"dados"` só abre a aba e espera os dados.
 */
export async function abrirParteDaEdicao(page: Page, parte: ParteDaEdicao): Promise<void> {
  await abrirAbaDoCurriculoNaEdicao(page);
  if (parte === "dados") {
    await expect(page.locator('[data-slot="parte-dados"]')).toBeVisible();
    return;
  }
  await page
    .locator(`[data-slot="partes-do-curriculo"] [role="tab"][data-parte="${parte}"]`)
    .click();
  // *Disciplinas* é o padrão da parte (D-28): na URL ele não aparece.
  if (parte !== "disciplinas") {
    await expect(page).toHaveURL(new RegExp(`[?&]parte=${parte}(&|$)`));
  }
  await expect(page.locator(`[role="tabpanel"]#painel-parte-${parte}`)).toBeVisible();
}

/** A grade de disciplinas EM EDIÇÃO, por clique: Cursos → o curso → *Editar curso* → *Disciplinas e avaliações*. */
export async function irAsDisciplinasDaEdicao(
  page: Page,
  email: string,
  sigla: string,
): Promise<void> {
  await irAEdicaoDoCurso(page, email, sigla);
  await abrirParteDaEdicao(page, "disciplinas");
  await expect(page.getByRole("columnheader", { name: "CH" })).toBeVisible();
}

/**
 * A correção do currículo em uso (RC-6, spec 021) — ⚠️ EMENDADA em 08/12/2026 (spec 035 §0.3, D-E22): a justificativa
 * deixou de ser obrigatória, então o banco não pede e a tela não pergunta; a trilha guarda quem, quando, o quê e o valor
 * anterior, com a justificativa nula. O que este auxiliar prova agora é o caso que discrimina: o pedido NÃO aparece.
 * O `motivo` fica na assinatura para os chamadores não mudarem — ele documenta o porquê de cada correção na prova.
 */
export async function justificarCorrecao(page: Page, motivo: string): Promise<void> {
  void motivo;
  const pedido = page.locator('[data-slot="pedido-de-justificativa"]');
  await expect(pedido).toHaveCount(0);
}

/**
 * Como `justificarCorrecao`, mas para a amostra cujo currículo PODE estar em uso conforme a ordem dos arquivos: "em uso"
 * conta também a atividade GLOBAL na janela da turma (I-1 do Bloco 3), e outras amostras criam uma (10/05/2026). Espera o
 * `resultado` OU o pedido, e responde ao pedido quando ele vem. A regra em si está provada sem depender de ordem no pgTAP
 * `146` e em `tests/invariantes/rls/regimes-nomeados.test.ts`.
 */
export async function justificarSePedir(
  page: Page,
  motivo: string,
  resultado: Locator,
): Promise<void> {
  const pedido = page.locator('[data-slot="pedido-de-justificativa"]');
  await expect(resultado.or(pedido).first()).toBeVisible();
  if (await pedido.isVisible()) await justificarCorrecao(page, motivo);
}
