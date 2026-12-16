/**
 * Spec 040 (Bloco 24, itens 3, 4 e 5) — a licença pagamento lançada pelo cartão do DSA, por Operador e por Ajudante, e vista no
 * cronograma e no calendário; e o cartão simplificado.
 *
 * > *"o perfil de operador e ajudante não tem acesso ao calendário no módulo de atividades, e no lançamento dos DSA não é
 * > possível fazer o lançamento de licença pagamento o que é uma atividade de rotina pros cursos"* — Bernardo Villas Boas,
 * > 15/12/2026
 *
 * ⚠️ `goto` só no login. ⚠️ A SEMANA É A 16 (13 a 17/04/2026), vazia na semente; as paradas são DA TURMA deste processo, e
 *    não alcançam a de nenhum outro arquivo. ⚠️ Toda contagem é da turma semeada: a base pode ter turmas de outros.
 */
import { expect, test, type Locator, type Page } from "@playwright/test";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { apagarConta, chaveLocal, criarConta, emailDeTeste } from "./conta-de-teste";
import { limparDsa, semearDsa, type DsaSemeado } from "./dsa-de-teste";
import { irAFichaDaTurma } from "./navegar-turmas";
import { escolherAno } from "./paineis";
import { abrirRecolhido, escolherDisciplinaEUnidade, irParaASemanaDoDia } from "./percurso-do-dsa";
import { dataComDiaDaSemana, dataParaLeitura } from "@/lib/formato/data";

test.describe.configure({ mode: "serial" });

const ANO = 2026;
const SEMANA = 16;
const SEGUNDA = "2026-04-13";
const TERCA = "2026-04-14";
const QUARTA = "2026-04-15";
const QUINTA = "2026-04-16";

let OPERADOR = "";
let AJUDANTE = "";
let S: DsaSemeado;
let turmaId = "";
let MARCA = "";
const motivo = (qual: string) => `Pagamento ${qual} ${MARCA}`;

let servico: SupabaseClient | undefined;
const banco = (): SupabaseClient =>
  (servico ??= createClient(chaveLocal("API_URL"), chaveLocal("SECRET_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
  }));

test.beforeAll(async ({}, info) => {
  const p = info.workerIndex;
  MARCA = `b24-p${p}`;
  OPERADOR = emailDeTeste("licenca-op", p);
  AJUDANTE = emailDeTeste("licenca-aj", p);
  await criarConta(OPERADOR, `USR-LICO-${p}`, "operador", "geral");
  await criarConta(AJUDANTE, `USR-LICA-${p}`, "ajudante_administracao_academica");
  S = await semearDsa(p, OPERADOR);
  const { data } = await banco()
    .from("turmas")
    .select("id")
    .eq("codigo", S.turmaComRelogio)
    .single();
  turmaId = (data as { id: string }).id;
});

test.afterAll(async () => {
  if (turmaId) await banco().from("dias_parados").delete().eq("turma_id", turmaId);
  await limparDsa(S);
  await apagarConta(OPERADOR);
  await apagarConta(AJUDANTE);
});

async function abrirASemana(page: Page, email: string): Promise<void> {
  await irAFichaDaTurma(page, email, S.turmaComRelogio);
  await page.locator('[data-slot="abrir-o-dsa"]').click();
  await irParaASemanaDoDia(page, SEGUNDA, SEMANA, ANO);
  await expect(page.locator('[data-slot="grade-alocacao"]')).toBeVisible();
}

const celula = (page: Page, ta: number, dia: string) =>
  page.locator(
    `[data-slot="grade-alocacao"] td[aria-label$="· ${ta} · ${dataComDiaDaSemana(dia)}"]`,
  );
const cartao = (page: Page) => page.getByRole("dialog");

async function lpNoCronograma(page: Page): Promise<Locator> {
  await page
    .getByRole("navigation", { name: "Navegação principal" })
    .getByRole("link", { name: "Turmas", exact: true })
    .click();
  await page.getByText(S.turmaComRelogio, { exact: true }).first().click();
  await page.locator('[data-slot="abrir-o-cronograma"]').click();
  await expect.poll(() => new URL(page.url()).pathname).toBe("/cronograma");
  await page.locator('[data-slot="alternancia-de-modo"] [data-modo="executado"]').click();
  return page.locator(
    `[data-slot="grade-do-cronograma"] tr[data-tipo="lp"] td[data-semana="${SEGUNDA}"]`,
  );
}

async function abrirOCalendario(page: Page): Promise<void> {
  await page
    .getByRole("navigation", { name: "Navegação principal" })
    .getByRole("link", { name: "Atividades", exact: true })
    .click();
  await page.locator('[data-aba="calendario"]').click();
  await escolherAno(page, ANO);
  await expect(page.locator('[data-slot="calendario"]')).toBeVisible();
}
const linhaDoCalendario = (page: Page, texto: string) =>
  page.locator('[data-slot="tabela-do-calendario"] tbody tr', { hasText: texto });

const paradasDe = async (texto: string) =>
  (
    await banco()
      .from("dias_parados")
      .select("data, turma_id, ta_inicial, tempos, status, tipo:config_listas(valor)")
      .eq("motivo", texto)
  ).data;

test("Operador: da célula à LP de dia inteiro em quatro interações; o cronograma a conta e o calendário a mostra e desfaz", async ({
  page,
}) => {
  test.setTimeout(180_000);
  await abrirASemana(page, OPERADOR);

  /* 1 · a célula; 2 · Licença; 3 · o motivo; 4 · Registrar. O dia, a LP e o dia inteiro já vêm escolhidos. */
  await celula(page, 5, TERCA).click();
  await cartao(page).locator('[data-slot="licenca-ou-parada"]').click();
  await expect(cartao(page).locator("#parada-dia")).toHaveValue(TERCA);
  await expect(cartao(page).locator("#parada-tipo option:checked")).toContainText("LP");
  await expect(cartao(page).locator('[data-slot="parada-de-todas"]')).toHaveCount(0);
  await cartao(page).locator("#parada-motivo").fill(motivo("inteiro"));
  await cartao(page).locator('[data-slot="gravar-parada"]').click();
  await expect(page.locator('[data-slot="resposta-da-parada-do-cartao"]')).toHaveText(
    "Dia parado registrado.",
  );
  expect(await paradasDe(motivo("inteiro"))).toEqual([
    {
      data: TERCA,
      turma_id: turmaId,
      ta_inicial: null,
      tempos: null,
      status: "ativo",
      tipo: { valor: "LP" },
    },
  ]);

  /* O dia parado avisa ao abrir (TC-014), e a Aula continua oferecida: a RN-EVT-04 não muda. */
  await celula(page, 5, TERCA).click();
  await expect(cartao(page).locator('[data-slot="dia-parado-no-cartao"]')).toContainText(
    "(dia inteiro). Não aceita aula; os outros tipos, sim.",
  );
  await page.locator('[data-slot="fechar-formulario"]').click();

  await expect(await lpNoCronograma(page)).toHaveText("8", { timeout: 20_000 });

  await abrirOCalendario(page);
  const linha = linhaDoCalendario(page, motivo("inteiro"));
  await expect(linha).toContainText(dataParaLeitura(TERCA));
  await expect(linha.locator('[data-slot="abrangencia"]')).toHaveText(S.turmaComRelogio);
  /* Vê tudo, e não grava no que é de todas as turmas. */
  await expect(page.locator('[data-slot="cadastrar-linha"]')).toHaveCount(0);
  await expect(page.locator('[data-slot="desativar-linha"]')).toHaveCount(0);
  await expect(page.locator('[data-slot="desfazer-parada-global"]')).toHaveCount(0);
  await linha.locator('[data-slot="desfazer-parada-da-turma"]').click();
  await page
    .locator('[data-slot="dialogo-confirmacao"]')
    .getByRole("button", { name: "Desfazer" })
    .click();
  await expect(page.locator('[data-slot="resposta-do-calendario"]')).toHaveText(
    "Licença desfeita: o dia está liberado.",
  );
  await expect(linha).toHaveCount(0);
  expect((await paradasDe(motivo("inteiro")))?.map((x) => x.status)).toEqual(["inativo"]);
});

test("Ajudante: a LP de parte do dia conta os tempos dela; a segunda por cima pede confirmação; o formulário abre limpo", async ({
  page,
}) => {
  test.setTimeout(180_000);
  await abrirASemana(page, AJUDANTE);
  await celula(page, 5, QUARTA).click();
  await cartao(page).locator('[data-slot="licenca-ou-parada"]').click();
  await cartao(page).locator("#parada-motivo").fill(motivo("parcial"));
  await cartao(page).getByLabel("Dia inteiro").uncheck();
  /* O tempo é o da célula, e só há os do regime (oito): nem «9», nem mais tempos do que cabem. */
  await expect(cartao(page).getByLabel("Do tempo")).toHaveValue("5");
  await expect(cartao(page).getByLabel("Do tempo").locator("option")).toHaveCount(8);
  await expect(cartao(page).getByLabel("Quantos tempos").locator("option")).toHaveCount(4);
  await cartao(page).getByLabel("Quantos tempos").selectOption("4");
  await cartao(page).locator('[data-slot="gravar-parada"]').click();
  await expect(page.locator('[data-slot="resposta-da-parada-do-cartao"]')).toHaveText(
    "Dia parado registrado.",
  );
  await expect(celula(page, 4, QUARTA)).toHaveAttribute("data-tom", "livre");
  await expect(celula(page, 5, QUARTA)).toHaveAttribute("data-tom", "bloqueada");

  /* TC-013: abre limpo. TC-012: sobre a outra parada, pergunta, diz qual é, e sem a confirmação não grava. */
  await celula(page, 4, QUARTA).click();
  await expect(cartao(page).locator('[data-slot="dia-parado-no-cartao"]')).toContainText(
    "tempos 5 a 8",
  );
  await cartao(page).locator('[data-slot="licenca-ou-parada"]').click();
  await expect(cartao(page).locator("#parada-motivo")).toHaveValue("");
  await expect(cartao(page).getByLabel("Dia inteiro")).toBeChecked();
  await cartao(page).locator("#parada-motivo").fill(motivo("por cima"));
  await cartao(page).locator('[data-slot="gravar-parada"]').click();
  await expect(cartao(page).locator('[data-slot="confirmar-parada"]')).toContainText(
    `LP — ${motivo("parcial")} (tempos 5 a 8)`,
  );
  expect(await paradasDe(motivo("por cima"))).toEqual([]);
  await cartao(page).getByRole("button", { name: "Cancelar" }).click();

  await expect(await lpNoCronograma(page)).toHaveText("4", { timeout: 20_000 });
  await abrirOCalendario(page);
  const linha = linhaDoCalendario(page, motivo("parcial"));
  await expect(linha).toContainText("tempos 5 a 8");
  await expect(linha.locator('[data-slot="abrangencia"]')).toHaveText(S.turmaComRelogio);
});

test("a aula que está só na minuta também pede confirmação, e «Parar dia» do calendário para UMA turma", async ({
  page,
}) => {
  test.setTimeout(180_000);
  await abrirASemana(page, OPERADOR);
  await celula(page, 1, QUINTA).click();
  await escolherDisciplinaEUnidade(page, S.codDisciplina);
  await page
    .locator('[data-slot="responsavel-do-lancamento"] [data-slot="seletor-instrutor"]')
    .click();
  await page
    .locator('[data-slot="popover-content"]')
    .getByRole("option", { name: new RegExp(S.nomeHabilitado, "i") })
    .first()
    .click();
  await page.locator("#dsa-conteudo").fill(`Aula na minuta ${MARCA}`);
  await page.locator("#dsa-tempos").fill("1");
  await page.locator('[data-slot="gravar-lancamento"]').click();
  await expect(page.locator('[data-slot="nao-salvos"]')).toBeVisible();

  await celula(page, 5, QUINTA).click();
  await cartao(page).locator('[data-slot="licenca-ou-parada"]').click();
  await cartao(page).locator("#parada-motivo").fill(motivo("minuta"));
  await cartao(page).locator('[data-slot="gravar-parada"]').click();
  await expect(cartao(page).locator('[data-slot="confirmar-parada"]')).toContainText(
    "Há 1 lançamento(s) neste dia",
  );
  expect(await paradasDe(motivo("minuta")), "gravou sem a confirmação").toEqual([]);
  await cartao(page).getByRole("button", { name: "Parar mesmo assim" }).click();
  await expect(page.locator('[data-slot="resposta-da-parada-do-cartao"]')).toBeVisible();
  expect(await paradasDe(motivo("minuta"))).toHaveLength(1);

  await abrirOCalendario(page);
  await page.locator('[data-slot="parar-dia-calendario"]').click();
  const form = page.locator('[data-slot="parar-dia-do-calendario"]');
  await expect(form.locator('[data-slot="calendario-parada-todas"]')).toHaveCount(0);
  await form.locator("#calendario-parada-dia").fill(SEGUNDA);
  await form.locator("#calendario-parada-motivo").fill(motivo("calendário"));
  await form.locator('[data-slot="gravar-parada-calendario"]').click();
  await expect(form.getByRole("alert")).toHaveText("Escolha a turma da licença.");
  await form.locator('[data-slot="seletor-turma"]').click();
  await page.getByRole("option", { name: S.turmaComRelogio, exact: true }).click();
  await form.locator('[data-slot="gravar-parada-calendario"]').click();
  await expect(page.locator('[data-slot="resposta-do-calendario"]')).toHaveText(
    `Dia parado na turma ${S.turmaComRelogio}.`,
  );
  await expect(linhaDoCalendario(page, motivo("calendário"))).toBeVisible();
  expect((await paradasDe(motivo("calendário")))?.map((x) => x.turma_id)).toEqual([turmaId]);
});

test("item 5 · o cartão: ações à vista em todo tipo, o dia uma vez, os campos raros recolhidos", async ({
  page,
}) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1366, height: 768 });
  await abrirASemana(page, OPERADOR);
  await celula(page, 2, SEGUNDA).click();
  const dialogo = cartao(page);
  await expect(dialogo.locator('[data-slot="alvo-do-lancamento"]')).toContainText(
    dataComDiaDaSemana(SEGUNDA),
  );
  expect(
    (await dialogo.innerText()).split(dataParaLeitura(SEGUNDA)).length - 1,
    "a data sai mais de uma vez",
  ).toBe(1);

  /** O botão de lançar está dentro da janela E do diálogo, sem rolar nada. */
  const aVista = () =>
    dialogo.evaluate((d) => {
      const b = d.querySelector('[data-slot="gravar-lancamento"]')!.getBoundingClientRect();
      const c = d.getBoundingClientRect();
      return b.height > 0 && b.bottom <= Math.min(c.bottom, window.innerHeight) && b.top >= c.top;
    });
  const tipos = await dialogo
    .locator("[data-tipo]")
    .evaluateAll((bs) => bs.map((b) => b.getAttribute("data-tipo")!));
  /* D-11: «Sessão de aplicação» não é botão. */
  expect(tipos).toEqual([
    "aula",
    "avaliacao",
    "vista_prova",
    "AEC",
    "TAD",
    "TR",
    "Estudo_Individual",
    "Apoio_Individualizado",
  ]);
  for (const tela of [
    { width: 1366, height: 768 },
    { width: 390, height: 844 },
  ]) {
    await page.setViewportSize(tela);
    for (const tipo of tipos) {
      await dialogo.locator(`[data-tipo="${tipo}"]`).click();
      expect(await aVista(), `${tipo} em ${tela.width} px: «Lançar» fora da vista`).toBe(true);
      expect(
        await dialogo.evaluate((d) => d.scrollWidth - d.clientWidth),
        `${tipo} em ${tela.width} px: o conteúdo passa da largura`,
      ).toBeLessThanOrEqual(0);
    }
  }

  /* A licença, em 390 px e com a parte do dia aberta, também cabe na largura. */
  await dialogo.locator('[data-slot="licenca-ou-parada"]').click();
  await dialogo.getByLabel("Dia inteiro").uncheck();
  expect(await dialogo.evaluate((d) => d.scrollWidth - d.clientWidth)).toBeLessThanOrEqual(0);
  await dialogo.getByRole("button", { name: "Cancelar" }).click();
  await page.setViewportSize({ width: 1366, height: 768 });
  await celula(page, 2, SEGUNDA).click();

  /* A aula com a disciplina escolhida cabe no diálogo em 1366 × 768, sem rolar. */
  await page.setViewportSize({ width: 1366, height: 768 });
  await dialogo.locator('[data-tipo="aula"]').click();
  await escolherDisciplinaEUnidade(page, S.codDisciplina);
  expect(await dialogo.evaluate((d) => d.scrollHeight - d.clientHeight)).toBeLessThanOrEqual(1);

  /* A avaliação: os campos raros fora da vista, e nenhum sumiu. */
  await dialogo.locator('[data-tipo="avaliacao"]').click();
  await expect(dialogo.locator('[data-slot="mais-opcoes"]')).toHaveAttribute(
    "data-state",
    "closed",
  );
  await expect(page.locator("#dsa-ues-abordadas")).toHaveCount(0);
  await abrirRecolhido(page);
  await page.locator("#dsa-ues-abordadas").fill("U.E. 1");
  await expect(dialogo.locator('[data-slot="fiscal-da-avaliacao"]')).toBeVisible();
  await expect(dialogo.locator("#dsa-outros-instrutores")).toBeVisible();
  /* Recolhido de propósito com valor dentro, o rótulo diz. */
  await dialogo.locator('[data-slot="mais-opcoes"]').getByRole("button").first().click();
  await expect(dialogo.locator('[data-slot="mais-opcoes"]')).toContainText("— preenchido");
});
