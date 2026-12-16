/**
 * Bloco 22 (spec 038) — por clique: TC-037 (o lançamento depois do término da turma é aceito COM alerta, e a semana diz
 * quais dias estão fora do período), TC-033 (o cartão diz quem lançou), TC-034 (o DSA no sininho), TC-036 (os demais
 * instrutores pelo seletor do cadastro) e TC-028 (o rótulo visível do responsável da avaliação).
 *
 * ⚠️ O término da turma da semente é trocado SÓ no caso do TC-037 e devolvido no fim dele (`finally`): os outros arquivos
 *    leem a mesma turma.
 */
import { expect, test, type Page } from "@playwright/test";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { abrirAvisosPeloSininho } from "./avisos";
import { apagarConta, chaveLocal, criarConta, emailDeTeste } from "./conta-de-teste";
import { ANO, limparDsa, SEGUNDA, SEMANA, semearDsa, type DsaSemeado } from "./dsa-de-teste";
import { irAFichaDaTurma } from "./navegar-turmas";
import {
  abrirRecolhido,
  escolherDisciplina,
  escolherDisciplinaEUnidade,
  irParaASemanaDoDia,
} from "./percurso-do-dsa";

let EMAIL = "";
let EMAIL_LEITOR = "";
let SEMEADO: DsaSemeado;
let PROCESSO = 0;

const GRADE = '[data-slot="grade-alocacao"]';
const FORMULARIO = '[data-slot="formulario-de-lancamento"]';
/*
 * Sexta-feira (10/04) da semana 15: a semente não lança nada nela. ⚠️ Não a quarta: a semente grava ali um feriado de
 * dia inteiro, e o lançamento é recusado antes de chegar ao alerta do término.
 */
const CELULA_DO_TERMINO = "7:4";
const CELULA_DA_AVALIACAO = "6:4";
const TOPICO_DO_TERMINO = "Aula depois do término (Bloco 22)";

let servico: SupabaseClient | undefined;
const banco = (): SupabaseClient =>
  (servico ??= createClient(chaveLocal("API_URL"), chaveLocal("SECRET_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
  }));

test.beforeAll(async ({}, info) => {
  PROCESSO = info.workerIndex;
  EMAIL = emailDeTeste("bloco22", PROCESSO);
  EMAIL_LEITOR = emailDeTeste("bloco22-leitor", PROCESSO);
  await criarConta(EMAIL, `USR-B22-${PROCESSO}`);
  await criarConta(EMAIL_LEITOR, `USR-B22L-${PROCESSO}`, "visualizacao", "geral");
  SEMEADO = await semearDsa(PROCESSO, EMAIL);
});

test.afterAll(async () => {
  await limparDsa(SEMEADO);
  await apagarConta(EMAIL);
  await apagarConta(EMAIL_LEITOR);
});

async function abrirASemana(page: Page, email: string = EMAIL): Promise<void> {
  await irAFichaDaTurma(page, email, SEMEADO.turmaComRelogio);
  await page.locator('[data-slot="abrir-o-dsa"]').click();
  await irParaASemanaDoDia(page, SEGUNDA, SEMANA, ANO);
  await expect(page.locator(GRADE)).toBeVisible();
}

async function escolherNoSeletor(escopo: string, page: Page, nome: string): Promise<void> {
  await page.locator(`${escopo} [data-slot="seletor-instrutor"]`).first().click();
  await page
    .locator('[data-slot="popover-content"]')
    .getByRole("option", { name: new RegExp(nome, "i") })
    .first()
    .click();
}

test("TC-037 e TC-033 · depois do término: a semana avisa, o lançamento grava com alerta, e o cartão diz quem lançou", async ({
  page,
}) => {
  const { data: antes } = await banco()
    .from("turmas")
    .select("data_termino")
    .eq("codigo", SEMEADO.turmaComRelogio)
    .single();
  const terminoOriginal = (antes as { data_termino: string }).data_termino;
  await banco()
    .from("turmas")
    .update({ data_termino: "2026-04-07" })
    .eq("codigo", SEMEADO.turmaComRelogio);
  try {
    await abrirASemana(page);
    await expect(page.locator('[data-slot="dsa-depois-do-termino"]')).toContainText("07/04/2026");

    await page.locator(`${GRADE} td[data-celula="${CELULA_DO_TERMINO}"]`).click();
    await expect(page.locator(FORMULARIO)).toBeVisible();
    await escolherDisciplinaEUnidade(page, SEMEADO.codDisciplina);
    await escolherNoSeletor(FORMULARIO, page, SEMEADO.nomeHabilitado);
    await page.locator("#dsa-conteudo").fill(TOPICO_DO_TERMINO);
    await page.locator("#dsa-tempos").fill("1");
    await page.locator('[data-slot="gravar-lancamento"]').click();

    /* RN-DEG-02: gravou, e o formulário fica para o alerta ser lido. */
    const avisos = page.locator('[data-slot="avisos-do-lancamento"]');
    await expect(avisos).toContainText("Depois do término da turma (07/04/2026)");
    await page.keyboard.press("Escape");
    await expect(page.locator(FORMULARIO)).toHaveCount(0);

    /* TC-033: o cartão do lançamento diz quem lançou, em ≤ 2 cliques (a semana aberta + o cartão). */
    await page.locator(`${GRADE} td`).filter({ hasText: TOPICO_DO_TERMINO }).first().click();
    await expect(page.locator('[data-slot="autoria-do-lancamento"]')).toContainText(
      "Lançado por Conta de percurso automatizado",
    );
    await page.keyboard.press("Escape");

    /* Reteste N5: o Estudo Individual da semana, nos dias depois do término, devolve o mesmo alerta. */
    await page.locator('[data-slot="lancar-estudo-individual"]').click();
    await expect(page.locator('[data-slot="resposta-do-estudo-individual"]')).toContainText(
      "Depois do término da turma (07/04/2026)",
    );
  } finally {
    await banco()
      .from("turmas")
      .update({ data_termino: terminoOriginal })
      .eq("codigo", SEMEADO.turmaComRelogio);
  }
});

test("TC-034 · o sininho tem o DSA da semana encerrada sem publicar, e leva ao DSA dela", async ({
  page,
}) => {
  await irAFichaDaTurma(page, EMAIL, SEMEADO.turmaComRelogio);
  await abrirAvisosPeloSininho(page);
  const aviso = page
    .locator(
      `[data-slot="pagina-de-avisos"] [data-modulo="dsa"] [data-aviso^="dsa:semana_sem_publicar:${SEMEADO.turmaComRelogio}:"]`,
    )
    .first();
  await expect(aviso).toContainText("não publicado");
  await aviso.getByRole("link").click();
  await expect(page).toHaveURL(/\/dsa\?/);
  await expect(page.locator(GRADE)).toBeVisible();
});

test("TC-036 e TC-028 · na avaliação: rótulo visível do responsável e os demais pelo seletor do cadastro", async ({
  page,
}) => {
  await abrirASemana(page);
  await page.locator(`${GRADE} td[data-celula="${CELULA_DA_AVALIACAO}"]`).click();
  await expect(page.locator(FORMULARIO)).toBeVisible();
  await page
    .getByRole("group", { name: "O que lançar" })
    .getByRole("button", { name: "Avaliação" })
    .click();
  await escolherDisciplina(page, SEMEADO.codDisciplina);
  await expect(page.locator('[data-slot="rotulo-do-responsavel"]')).toHaveText(
    "Responsável pela avaliação",
  );
  const demais = '[data-slot="demais-instrutores"]';
  await abrirRecolhido(page);
  await expect(page.locator(demais)).toBeVisible();
  await escolherNoSeletor(demais, page, SEMEADO.nomeHabilitado);
  await expect(page.locator(`${demais} [data-slot="demais-instrutor"]`)).toHaveCount(1);
  await page.locator("#dsa-outros-instrutores").fill("1ºTen De Fora");
  await page.locator(`${demais} [data-slot="acrescentar-nome-livre"]`).click();
  await expect(page.locator(`${demais} [data-slot="demais-instrutor"]`)).toHaveCount(2);
});

test("N1 (reteste do Bloco 22) · quem só lê abre UM diálogo, o de leitura, sem Gravar nem Excluir", async ({
  page,
}) => {
  /*
   * ⚠️ O reteste de 13/12/2026 achou os DOIS diálogos abertos juntos para quem só lê: o cartão de leitura e o de edição,
   *    cujo Gravar/Excluir terminava em recusa do servidor — e a árvore de acessibilidade ficava vazia.
   */
  await abrirASemana(page, EMAIL_LEITOR);
  await page.locator(`${GRADE} td`).filter({ hasText: "Aula no laboratório" }).first().click();
  await expect(page.locator('[data-slot="cartao-de-leitura"]')).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(1);
  await expect(page.locator('[data-slot="gravar-edicao"]')).toHaveCount(0);
  await expect(page.getByRole("button", { name: /excluir/i })).toHaveCount(0);
});
