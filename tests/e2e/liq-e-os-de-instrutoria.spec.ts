/**
 * Spec 048 — a LIQ e a OS de Instrutoria, de Instrutores ao papel, POR CLIQUE (regra "tela sem caminho clicável não é
 * entrega"). O `goto` só leva ao ponto de partida: a lista de Instrutores no ano da amostra.
 *
 * ⚠️ O ANO É 2023, DE PROPÓSITO: um ano passado e sem turma, para que a LIQ do trimestre só tenha a amostra (a base local é
 *    cópia do remoto, com as pendências reais de 2026) e a OS do trimestre seja inteira (o executado vai até hoje).
 * ⚠️ O QUE DISCRIMINA: a pendência «sem período» some quando o período entra — e só então o Imprimir fica disponível
 *    (`RF-PDF-05`); a coluna Obs sai vazia (LIQ-2); a OS soma os tempos lançados (SC-004).
 * ⚠️ IDEMPOTENTE: o curso fica (não é apagável); turma, linhas, designações, habilitação e instrutor são refeitos.
 */
import { expect, test, type Page } from "@playwright/test";

import { apagarConta, criarConta, emailDeTeste, entrar } from "./conta-de-teste";
import { bancoDoBloco2, limparBloco2, semearBloco2, type Bloco2Semeado } from "./bloco-2-de-teste";

const ANO = 2023;
const MARES = "Marés da amostra da LIQ";
const GEODESIA = "Geodésia da amostra da LIQ";

let SEMEADO: Bloco2Semeado;
let SIGLA = "";
let INSTRUTOR = "";
let CONTA = "";
/** O Operador: lê as duas telas, emite a LIQ e NÃO emite a OS (Q6) — o caso que discrimina os dois documentos. */
let OPERADOR = "";

async function limparExtras(instrutorCodigo: string): Promise<void> {
  const banco = bancoDoBloco2();
  const { data } = await banco.from("instrutores").select("id").eq("codigo", instrutorCodigo);
  for (const i of (data ?? []) as { id: string }[]) {
    const { error } = await banco.from("instrutor_disciplina").delete().eq("instrutor_id", i.id);
    if (error) throw new Error(`limpar habilitação: ${error.message}`);
  }
}

test.beforeAll(async ({}, info) => {
  const p = info.workerIndex;
  SIGLA = `CUR-LIQ${p}`;
  INSTRUTOR = String(9304800 + p);
  await limparExtras(INSTRUTOR);
  SEMEADO = await semearBloco2({
    sigla: SIGLA,
    nome: `Curso da amostra da LIQ ${p}`,
    disciplinas: [
      { cod: "I", nome: MARES, ch: 20 },
      { cod: "II", nome: GEODESIA, ch: 10 },
    ],
    turmas: [
      {
        chave: "T",
        semRotulo: true,
        ano: ANO,
        status: "concluida",
        inicio: `${ANO}-02-01`,
        termino: `${ANO}-11-30`,
      },
    ],
    aulas: [
      { sufixo: "1", turma: "T", cod: "I", data: `${ANO}-07-10`, tempos: 3, taInicial: null },
      { sufixo: "2", turma: "T", cod: "I", data: `${ANO}-08-14`, tempos: 2, taInicial: null },
    ],
    instrutorCodigo: INSTRUTOR,
  });
  const banco = bancoDoBloco2();
  const conferir = (o: string, e: { message: string } | null) => {
    if (e) throw new Error(`semente da LIQ — ${o}: ${e.message}`);
  };
  /* Marés com período e instrutor selecionado; Geodésia sem período (a pendência que o percurso vê). */
  conferir(
    "período de Marés",
    (
      await banco
        .from("turma_disciplina")
        .update({
          origem_periodo: "manual",
          previsao_inicio: `${ANO}-07-03`,
          previsao_termino: `${ANO}-08-31`,
        })
        .eq("id", SEMEADO.linhas["T|I"] as string)
    ).error,
  );
  conferir(
    "seleção em Marés",
    (
      await banco.from("turma_disciplina_instrutor").insert({
        codigo: `${SIGLA}-TDI-I`,
        turma_disciplina_id: SEMEADO.linhas["T|I"] as string,
        instrutor_id: SEMEADO.instrutorId,
      })
    ).error,
  );
  conferir(
    "habilitação",
    (
      await banco.from("instrutor_disciplina").insert({
        instrutor_id: SEMEADO.instrutorId,
        disciplina_id: SEMEADO.disciplinas.I as string,
      })
    ).error,
  );
  CONTA = emailDeTeste("liq-e-os", p);
  await criarConta(CONTA, `USR-LIQ-${p}`, "encarregado_administracao_academica", "geral");
  OPERADOR = emailDeTeste("liq-e-os-operador", p);
  await criarConta(OPERADOR, `USR-LIQO-${p}`, "operador", "geral");
});

test.afterAll(async () => {
  await limparExtras(INSTRUTOR);
  await limparBloco2(SIGLA, INSTRUTOR);
  await apagarConta(CONTA);
  await apagarConta(OPERADOR);
});

const trimestre = (page: Page, n: number) =>
  page
    .getByRole("navigation", { name: "Trimestre" })
    .getByRole("link", { name: `${n}º trimestre` });

test("a LIQ: a pendência, a correção e o papel no modelo real", async ({ page }) => {
  await entrar(page, CONTA, `/instrutores?ano=${ANO}`);
  await page.locator('[data-slot="abrir-liq"]').click();
  await expect(page).toHaveURL(/\/instrutores\/liq\?/);
  await trimestre(page, 3).click();
  await expect(trimestre(page, 3)).toHaveAttribute("aria-current", "page");

  /* A pendência: Geodésia sem período, com o caminho para a turma. Ela é ALERTA (Q3): o Imprimir segue disponível. */
  const pendencia = page
    .locator('[data-slot="pendencia-sem-periodo"]')
    .filter({ hasText: GEODESIA });
  await expect(pendencia).toBeVisible();
  await expect(pendencia.getByRole("link", { name: "corrigir na turma" })).toHaveAttribute(
    "href",
    /\/turmas\/.+#disciplinas/,
  );
  await expect(page.locator('[data-slot="imprimir-liq"]')).not.toHaveAttribute(
    "data-indisponivel",
    "sim",
  );
  await expect(page.locator('[data-slot="aviso-de-minuta"]')).toBeVisible();

  /* A MINUTA: o aviso no topo e «a definir» no período e no instrutor de Geodésia. */
  await page.locator('[data-slot="imprimir-liq"]').click();
  await expect(page).toHaveURL(/\/print\/liq\?/);
  const minuta = page.locator('[data-slot="liq-documento"]');
  await expect(minuta.locator('[data-slot="liq-minuta"]')).toHaveText("MINUTA — há pendências");
  const daMinuta = minuta.locator(`[data-slot="liq-grupo"][data-curso="${SIGLA}"]`);
  await expect(daMinuta).toContainText("03JUL a 31AGO");
  await expect(
    daMinuta.getByRole("row").filter({ hasText: GEODESIA.toLocaleUpperCase("pt-BR") }),
  ).toHaveText(/a definir.*a definir/);
  await page.goBack();
  await expect(trimestre(page, 3)).toHaveAttribute("aria-current", "page");

  /* Corrigida (período e instrutor selecionado), a pendência some. */
  const banco = bancoDoBloco2();
  await banco
    .from("turma_disciplina")
    .update({
      origem_periodo: "manual",
      previsao_inicio: `${ANO}-09-01`,
      previsao_termino: `${ANO}-09-29`,
    })
    .eq("id", SEMEADO.linhas["T|II"] as string);
  await banco.from("turma_disciplina_instrutor").insert({
    codigo: `${SIGLA}-TDI-II`,
    turma_disciplina_id: SEMEADO.linhas["T|II"] as string,
    instrutor_id: SEMEADO.instrutorId,
  });
  await trimestre(page, 2).click();
  await expect(trimestre(page, 2)).toHaveAttribute("aria-current", "page");
  await trimestre(page, 3).click();
  await expect(trimestre(page, 3)).toHaveAttribute("aria-current", "page");
  await expect(page.locator('[data-slot="pendencias-da-liq"]')).toHaveCount(0);
  await expect(page.locator('[data-slot="previa-da-liq"]')).toBeVisible();

  /* A carga prevista do trimestre é a da view, inteira (os dois períodos caem no 3º trimestre). */
  const { data: prevista } = await banco
    .from("vw_instrutor_carga_prevista")
    .select("tempos_previstos")
    .eq("instrutor_id", SEMEADO.instrutorId);
  const carga = ((prevista ?? []) as { tempos_previstos: number }[]).reduce(
    (s, l) => s + Number(l.tempos_previstos),
    0,
  );

  await page.getByLabel("Nº do ofício (só para o papel)").fill("77/2023");
  await page.locator('[data-slot="imprimir-liq"]').click();
  await expect(page).toHaveURL(/\/print\/liq\?/);

  const papel = page.locator('[data-slot="liq-documento"]');
  await expect(papel.getByText("LISTA DE INSTRUTORES QUALIFICADOS (LIQ)")).toBeVisible();
  await expect(papel.locator('[data-slot="liq-minuta"]')).toHaveCount(0);
  await expect(papel).not.toContainText("a definir");
  await expect(papel.locator('[data-slot="liq-anexo"]')).toHaveText(
    "Anexo do Of nº 77/2023, do CIAARA.",
  );
  await expect(
    papel.getByRole("columnheader", { name: "Carga Horária 3º Trimestre" }),
  ).toBeVisible();
  const linha = papel.locator(`[data-slot="liq-habilitado"][data-codigo="${INSTRUTOR}"]`);
  await expect(linha).toContainText(`INSTRUTOR DO BLOCO 2 ${INSTRUTOR}`);
  await expect(linha).toContainText(`${MARES} (${SIGLA})`);
  await expect(linha).toContainText(`${Math.round(carga)} HA`);
  /* LIQ-2: a Obs sai SEMPRE vazia, em todas as linhas. */
  for (const obs of await papel.locator('[data-slot="liq-obs"]').allTextContents())
    expect(obs).toBe("");

  const grupo = papel.locator(`[data-slot="liq-grupo"][data-curso="${SIGLA}"]`);
  await expect(grupo).toContainText(MARES.toLocaleUpperCase("pt-BR"));
  await expect(grupo).toContainText("03JUL a 31AGO");
  await expect(grupo).toContainText("01SET a 29SET");
  await expect(grupo).toContainText(`INSTRUTOR DO BLOCO 2 ${INSTRUTOR}`);
  await expect(papel.locator('[data-slot="liq-rodape"]')).toContainText(
    "A presente lista vigorará no período de 01/07/2023 a 30/09/2023.",
  );
  await expect(papel.locator('[data-slot="liq-assinatura"]')).toContainText("Comandante");
});

test("a OS de Instrutoria: por trimestre e por curso", async ({ page }) => {
  await entrar(page, CONTA, `/instrutores?ano=${ANO}`);
  await page.locator('[data-slot="abrir-os-instrutoria"]').click();
  await expect(page).toHaveURL(/\/instrutores\/os-instrutoria\?/);
  await trimestre(page, 3).click();
  await expect(trimestre(page, 3)).toHaveAttribute("aria-current", "page");

  const previa = page.locator('[data-slot="previa-da-os"]');
  const bloco = previa.locator('[data-slot="os-instrutor"]').filter({
    hasText: `Instrutor do Bloco 2 ${INSTRUTOR}`,
  });
  await expect(bloco).toContainText(MARES);
  await expect(bloco).toContainText("10/07/2023");
  await expect(bloco).toContainText("14/08/2023");
  await expect(bloco.locator('[data-slot="os-total-do-instrutor"]')).toHaveText("5");

  await page.locator('[data-slot="imprimir-os"]').click();
  await expect(page).toHaveURL(/\/print\/os-instrutoria\?/);
  const papel = page.locator('[data-slot="os-documento"]');
  await expect(papel.getByText("ORDEM DE SERVIÇO DE INSTRUTORIA")).toBeVisible();
  await expect(papel.locator('[data-slot="os-recorte"]')).toContainText("3º trimestre de 2023");
  await expect(papel.locator('[data-slot="os-parcial"]')).toHaveCount(0);
  await expect(
    papel
      .locator('[data-slot="os-instrutor"]')
      .filter({ hasText: `Instrutor do Bloco 2 ${INSTRUTOR}` })
      .locator('[data-slot="os-total-do-instrutor"]'),
  ).toHaveText("5");

  /* Por curso: a turma (concluída) leva à OS dela, sem recorte de data. */
  await page.goBack();
  await page.locator('[data-slot="os-por-curso"]').click();
  await page
    .locator('[data-slot="os-da-turma"]')
    .filter({ hasText: SEMEADO.turmas.T?.codigo ?? SIGLA })
    .click();
  await expect(page).toHaveURL(/\/print\/os-instrutoria\?turma=/);
  await expect(page.locator('[data-slot="os-recorte"]')).toHaveText(
    `Turma ${SEMEADO.turmas.T?.codigo ?? ""}`,
  );
  await expect(page.locator('[data-slot="os-total-geral"]')).toHaveText("5");
});

test("quem só lê a OS: o Operador emite a LIQ, vê a OS sem o Imprimir e não abre o papel dela", async ({
  page,
}) => {
  await entrar(page, OPERADOR, `/instrutores?ano=${ANO}`);
  await page.locator('[data-slot="abrir-liq"]').click();
  await expect(page).toHaveURL(/\/instrutores\/liq\?/);
  await expect(page.locator('[data-slot="imprimir-liq"]')).toBeVisible();
  await expect(page.locator('[data-slot="quem-emite-a-liq"]')).toHaveCount(0);

  await page.goBack();
  await page.locator('[data-slot="abrir-os-instrutoria"]').click();
  await expect(page).toHaveURL(/\/instrutores\/os-instrutoria\?/);
  await expect(page.locator('[data-slot="previa-da-os"]')).toBeVisible();
  await expect(page.locator('[data-slot="imprimir-os"]')).toHaveCount(0);
  // SG-03: quem só lê não vê o NIP na prévia.
  await expect(page.locator('[data-slot="previa-da-os"] th', { hasText: /^NIP$/ })).toHaveCount(0);
  await expect(page.locator('[data-slot="quem-emite-a-os"]')).toHaveText(
    "Quem emite a OS de Instrutoria: o Encarregado e o Ajudante da Administração Acadêmica e o Administrador.",
  );
  await page.locator('[data-slot="os-por-curso"]').click();
  await expect(
    page
      .locator('[data-slot="os-da-turma"]')
      .filter({ hasText: SEMEADO.turmas.T?.codigo ?? SIGLA }),
  ).not.toHaveAttribute("href", /.*/);

  /*
   * O porteiro é a ROTA, não só o botão: o endereço digitado também não abre. ⚠️ O status HTTP não serve de prova aqui —
   * com `loading.tsx` a resposta já saiu em fluxo quando o `notFound()` acontece, e o Next a mantém 200 —, então a prova é
   * o conteúdo: a página de não encontrado, e nenhuma folha de OS.
   */
  await page.goto(`/print/os-instrutoria?ano=${ANO}&trimestre=3`);
  await expect(page.getByRole("heading", { name: "Página não encontrada" })).toBeVisible();
  await expect(page.locator('[data-slot="os-documento"]')).toHaveCount(0);
});
