/**
 * Spec 035 (Épico 7) — os cronogramas, por clique (US1 a US8).
 *
 *   1. Menu → Cronograma → a turma sem previsto mostra só o executado, com o aviso.
 *   2. Importar um CRONOS SINTÉTICO (escrito no teste pelo escritor do sistema) → prévia → confirmar → o previsto grava.
 *   3. A grade Previsto: a célula editada pelo Admin recalcula e vai ao BANCO (não só à tela — PEND-016-2).
 *   4. A visualização chega pela ficha da turma, lê e NÃO edita.
 *   5. Por instrutor: a linha-mãe soma, o «↳ disciplina – curso» expande.
 *   6. Calendário PROENS: a turma no grupo da classificação, com a barra.
 *   7. Salas: a segunda alocação na mesma sala e semana é ALERTA e grava.
 *   8. A impressão A4 abre com o cabeçalho e a grade.
 *
 * ⚠️ `goto` só no login. ⚠️ A semente é a do DSA (turma de 2026, semana 15 = 06/04/2026); nenhum nome real.
 */
import { expect, test, type Page } from "@playwright/test";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { escreverXlsx } from "@/lib/planilha/ooxml";
import { definir, novaAba, type Pasta } from "@/lib/planilha/pasta";

import { apagarConta, chaveLocal, criarConta, emailDeTeste, entrar } from "./conta-de-teste";
import { limparDsa, semearDsa, type DsaSemeado } from "./dsa-de-teste";
import { irAFichaDaTurma } from "./navegar-turmas";

test.describe.configure({ mode: "serial" });

const SEMANAS = ["2026-04-06", "2026-04-13", "2026-04-20"] as const;

let ADMIN = "";
let VISU = "";
let S: DsaSemeado;
let P = 0;
let turmaId = "";
let turmaSemRelogioId = "";
const NOME_DO_ARQUIVO = () => `CRONOS_E2E_v${P}_cronograma.xlsx`;
const ROTULO_DA_DISCIPLINA = "DISCIPLINA DO PERCURSO DO DSA";

let servico: SupabaseClient | undefined;
const banco = (): SupabaseClient =>
  (servico ??= createClient(chaveLocal("API_URL"), chaveLocal("SECRET_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
  }));

async function limparCronograma(): Promise<void> {
  if (!turmaId) return;
  await banco().from("cronograma_celulas").delete().eq("turma_id", turmaId);
  await banco().from("cronograma_linhas").delete().eq("turma_id", turmaId);
  await banco()
    .from("alocacoes_de_sala")
    .delete()
    .in(
      "turma_id",
      [turmaId, turmaSemRelogioId].filter((t) => t !== ""),
    );
  const { data: imps } = await banco()
    .from("cronograma_importacoes")
    .select("id")
    .eq("nome_arquivo", NOME_DO_ARQUIVO());
  const ids = (imps ?? []).map((i) => i.id as string);
  if (ids.length > 0) {
    await banco().from("cronograma_pendencias").delete().in("importacao_id", ids);
    await banco().from("cronograma_importacoes").delete().in("id", ids);
  }
  await banco()
    .from("cronograma_apelidos_de_instrutor")
    .delete()
    .like("texto", `%percurso do dsa e2d${P}`);
}

/** Uma aba CRONOS com a geometria da planilha: 3 semanas, a disciplina da semente (8/8/8 = 24 de 40), LP e TR. */
function cronosSintetico(): Buffer {
  const a = novaAba(`CRONOS E2E ${P}`);
  const d = (l: number, c: number, valor: string | number) => definir(a, l, c, { valor });
  d(1, 1, `${S.turmaComRelogio} — CRONOS (05/01 a 18/12/2026) — 40 TA por semana`);
  d(4, 1, "CÓD.");
  d(4, 2, "DISCIPLINAS");
  d(4, 3, "06–10");
  d(4, 4, "13–17");
  d(4, 5, "20–24");
  d(4, 6, "CARGA HORÁRIA PREVISTA");
  d(4, 7, "CARGA HORÁRIA DISTRIBUÍDA");
  d(4, 8, "SITUAÇÃO");
  d(4, 9, "CARGA HORÁRIA RESTANTE");
  d(4, 10, "INSTRUTOR (p/ planilhão)");
  d(5, 2, "segunda");
  definir(a, 5, 3, { data: SEMANAS[0] });
  definir(a, 5, 4, { data: SEMANAS[1] });
  definir(a, 5, 5, { data: SEMANAS[2] });
  d(6, 2, "semana");
  d(6, 3, 1);
  d(6, 4, 2);
  d(6, 5, 3);
  d(7, 1, S.codDisciplina);
  d(7, 2, ROTULO_DA_DISCIPLINA);
  d(7, 3, 8);
  d(7, 4, 8);
  d(7, 5, 8);
  d(7, 6, 40);
  d(7, 7, 24);
  d(7, 8, "ATENÇÃO");
  d(7, 9, 16);
  d(7, 10, `1ºTEN ${S.nomeHabilitado}`);
  d(8, 1, "RE");
  d(8, 2, "TOTAL DAS DISCIPLINAS");
  d(8, 3, 8);
  d(8, 4, 8);
  d(8, 5, 8);
  d(8, 6, 40);
  d(9, 1, "LP");
  d(9, 2, "LICENÇA DE PAGAMENTO");
  d(9, 4, 8);
  d(9, 6, 8);
  d(10, 1, "FE");
  d(10, 2, "FERIADOS");
  d(10, 6, 0);
  d(11, 1, "TR");
  d(11, 2, "TEMPO RESERVA");
  d(11, 5, 4);
  d(11, 6, 4);
  d(12, 2, "TOTAL RESERVA (LP + FE + TR)");
  d(12, 4, 8);
  d(12, 5, 4);
  d(12, 6, 12);
  d(13, 1, "GE");
  d(13, 2, "TOTAL GERAL");
  d(13, 3, 8);
  d(13, 4, 16);
  d(13, 5, 12);
  d(13, 6, 52);
  d(14, 1, "META");
  d(14, 2, "TA DISPONÍVEIS NA SEMANA (dias do período × TA/dia)");
  d(14, 3, 40);
  d(14, 4, 40);
  d(14, 5, 40);
  d(16, 2, "LEGENDA");
  const carga = novaAba("CARGA POR INSTRUTOR");
  definir(carga, 1, 1, { valor: "Carga horária semanal por instrutor" });
  const pasta: Pasta = {
    abas: [a, carga],
    nomes: [],
    abaAtiva: 0,
    propriedades: { titulo: "CRONOS E2E", autor: "suíte", criadaEm: "2026-12-08T00:00:00Z" },
  };
  return Buffer.from(escreverXlsx(pasta));
}

test.beforeAll(async ({}, info) => {
  P = info.workerIndex;
  ADMIN = emailDeTeste("cronograma", P);
  VISU = emailDeTeste("cronograma-visu", P);
  await criarConta(ADMIN, `USR-CRG-${P}`);
  await criarConta(VISU, `USR-CRGV-${P}`, "visualizacao", "geral");
  S = await semearDsa(P, ADMIN);
  const { data } = await banco()
    .from("turmas")
    .select("id")
    .eq("codigo", S.turmaComRelogio)
    .single();
  turmaId = (data as { id: string }).id;
  const { data: semRelogio } = await banco()
    .from("turmas")
    .select("id")
    .eq("codigo", S.turmaSemRelogio)
    .single();
  turmaSemRelogioId = (semRelogio as { id: string }).id;
  await limparCronograma();
});

test.afterAll(async () => {
  await limparCronograma();
  await limparDsa(S);
  await apagarConta(ADMIN);
  await apagarConta(VISU);
});

async function irAoCronograma(page: Page, email: string): Promise<void> {
  await entrar(page, email, "/inicio");
  await page
    .getByRole("navigation", { name: "Navegação principal" })
    .getByRole("link", { name: "Cronograma", exact: true })
    .click();
  await expect.poll(() => new URL(page.url()).pathname).toBe("/cronograma");
  await expect(page.locator('[data-slot="abas-do-cronograma"]')).toBeVisible();
}

async function escolherTurma(page: Page): Promise<void> {
  await page.locator('[data-slot="seletor-turma"]').click();
  await page.getByRole("option", { name: S.turmaComRelogio, exact: false }).click();
  await expect.poll(() => new URL(page.url()).searchParams.get("turma")).toBe(S.turmaComRelogio);
  await expect(page.locator('[data-slot="grade-do-cronograma"]')).toBeVisible({ timeout: 20_000 });
}

const linhaDaDisciplina = (page: Page) =>
  page.locator('[data-slot="grade-do-cronograma"] tr[data-tipo="disciplina"]', {
    hasText: ROTULO_DA_DISCIPLINA,
  });

test("US1 · pelo menu; a turma SEM previsto mostra só o executado, com o aviso, e as linhas padrão", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await irAoCronograma(page, ADMIN);
  await escolherTurma(page);
  await expect(page.locator('[data-slot="aviso-sem-previsto"]')).toBeVisible();
  await expect(page.locator('[data-slot="grade-do-cronograma"]')).toHaveAttribute(
    "data-modo",
    "executado",
  );
  /*
   * As linhas padrão: uma por disciplina da GRADE da turma (`turma_disciplina`) e as cinco não letivas. ⚠️ A semente do DSA
   * lança aula numa disciplina que NÃO tem linha em `turma_disciplina` — então a grade sem previsto não tem linha de
   * disciplina, e o lançado aparece no aviso «TA lançados em disciplina que não tem linha nesta grade» (medido: 14 TA).
   * É o caso que discrimina o aviso; a linha de disciplina com previsto é o caso do US7/US1 abaixo.
   */
  await expect(page.locator('[data-slot="aviso-sem-linha"]')).toContainText(
    "TA lançados em disciplina que não tem linha",
  );
  await expect(
    page.locator('[data-slot="grade-do-cronograma"] tr[data-tipo="disciplina"]'),
  ).toHaveCount(0);
  await expect(page.locator('[data-slot="grade-do-cronograma"] tr[data-tipo="lp"]')).toHaveCount(1);
  await expect(page.locator('[data-slot="estudo-individual"]')).toBeVisible();
  /* Previsto e Comparação indisponíveis sem previsto. */
  await expect(
    page.locator('[data-slot="alternancia-de-modo"] [data-modo="previsto"]'),
  ).toBeDisabled();
});

test("US7 · importar o CRONOS sintético: prévia (turma casada, instrutor casado) → confirmar → o previsto está no banco", async ({
  page,
}) => {
  test.setTimeout(180_000);
  await irAoCronograma(page, ADMIN);
  await page.getByRole("tab", { name: "Importar" }).click();
  await expect(page.locator('[data-slot="importar-cronograma"]')).toBeVisible();
  await page.locator('[data-slot="arquivo-da-importacao"]').setInputFiles({
    name: NOME_DO_ARQUIVO(),
    mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    buffer: cronosSintetico(),
  });
  await page.locator('[data-slot="pre-visualizar"]').click();
  const previa = page.locator('[data-slot="previa-da-importacao"]');
  await expect(previa).toBeVisible({ timeout: 30_000 });
  await expect(previa).toHaveAttribute("data-tipo", "cronos");
  const aba = previa.locator(`tr[data-aba="CRONOS E2E ${P}"]`);
  await expect(aba).toHaveAttribute("data-casada", "sim");
  await expect(aba).toContainText(S.turmaComRelogio);
  /* A disciplina, LP, FERIADOS (entra mesmo com CH 0 e sem célula) e TR. */
  await expect(aba).toContainText("4 linha(s) entra(m)");
  /* Nenhuma importação gravada pela PRÉVIA. */
  const { count: antes } = await banco()
    .from("cronograma_importacoes")
    .select("id", { count: "exact", head: true })
    .eq("nome_arquivo", NOME_DO_ARQUIVO());
  expect(antes).toBe(0);

  await previa.locator('[data-slot="confirmar-importacao"]').click();
  await expect(page.locator('[data-slot="mensagem-da-importacao"]')).toContainText(
    "CRONOS importado",
    { timeout: 30_000 },
  );

  const { data: linhas } = await banco()
    .from("cronograma_linhas")
    .select("tipo, rotulo, instrutor_id, ch_prevista")
    .eq("turma_id", turmaId)
    .eq("status", "ativo")
    .order("ordem");
  expect((linhas ?? []).map((l) => l.tipo)).toEqual(["disciplina", "lp", "feriados", "tr"]);
  expect(linhas?.[0]).toMatchObject({ rotulo: ROTULO_DA_DISCIPLINA, ch_prevista: 40 });
  expect(
    linhas?.[0]?.instrutor_id,
    "o instrutor da semente casou pelo posto + nome",
  ).not.toBeNull();
  const { data: celulas } = await banco()
    .from("cronograma_celulas")
    .select("semana, ta")
    .eq("turma_id", turmaId)
    .eq("status", "ativo")
    .order("semana")
    .order("ta", { ascending: false });
  expect((celulas ?? []).map((c) => [c.semana, c.ta])).toEqual([
    ["2026-04-06", 8],
    ["2026-04-13", 8],
    ["2026-04-13", 8],
    ["2026-04-20", 8],
    ["2026-04-20", 4],
  ]);
  /* A importação ficou registrada, e o de-para do instrutor também. */
  const { count: depois } = await banco()
    .from("cronograma_importacoes")
    .select("id", { count: "exact", head: true })
    .eq("nome_arquivo", NOME_DO_ARQUIVO());
  expect(depois).toBe(1);
  const { count: apelidos } = await banco()
    .from("cronograma_apelidos_de_instrutor")
    .select("id", { count: "exact", head: true })
    .like("texto", `%percurso do dsa e2d${P}`);
  expect(apelidos).toBe(1);
});

test("US1 · a grade Previsto reproduz a aba; o Admin edita a célula, o TOTAL recalcula e o valor vai ao banco", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await irAoCronograma(page, ADMIN);
  await escolherTurma(page);
  await expect(page.locator('[data-slot="grade-do-cronograma"]')).toHaveAttribute(
    "data-modo",
    "previsto",
  );
  const linha = linhaDaDisciplina(page);
  await expect(linha.locator(`td[data-semana="${SEMANAS[0]}"]`)).toHaveText("8");
  await expect(linha.locator("[data-situacao]")).toHaveText("ATENÇÃO"); // 24 distribuídos de 40
  const totalGeral = page.locator('[data-slot="grade-do-cronograma"] tr[data-linha="total:geral"]');
  await expect(totalGeral.locator(`td[data-semana="${SEMANAS[1]}"]`)).toHaveText("16");
  /* A semana 2 não fecha com a META (16 ≠ 40): o papel marca. */
  await expect(totalGeral.locator(`td[data-semana="${SEMANAS[1]}"]`)).toHaveAttribute(
    "data-tom",
    "total_nao_fecha",
  );

  await linha.locator(`td[data-semana="${SEMANAS[1]}"]`).click();
  const campo = linha.locator('[data-slot="edicao-da-celula"]');
  await expect(campo).toBeVisible();
  await campo.fill("10");
  await campo.press("Enter");
  await expect(page.locator('[data-slot="aviso-da-grade"]')).toContainText("Gravado: 10 TA", {
    timeout: 15_000,
  });
  await expect(linha.locator(`td[data-semana="${SEMANAS[1]}"]`)).toHaveText("10");
  await expect(totalGeral.locator(`td[data-semana="${SEMANAS[1]}"]`)).toHaveText("18");

  /* No BANCO, não só na tela (PEND-016-2). */
  const { data: linhaDb } = await banco()
    .from("cronograma_linhas")
    .select("id")
    .eq("turma_id", turmaId)
    .eq("tipo", "disciplina")
    .eq("status", "ativo")
    .single();
  const { data: celula } = await banco()
    .from("cronograma_celulas")
    .select("ta")
    .eq("linha_id", (linhaDb as { id: string }).id)
    .eq("semana", SEMANAS[1])
    .eq("status", "ativo")
    .single();
  expect(celula).toEqual({ ta: 10 });
  const { count: trilha } = await banco()
    .from("cronograma_alteracoes")
    .select("id", { count: "exact", head: true })
    .eq("turma_id", turmaId)
    .eq("campo", "ta")
    .eq("depois", 10);
  expect(trilha).toBeGreaterThanOrEqual(1);

  /* Comparação: a semana 1 mostra «previsto/executado». */
  await page.locator('[data-slot="alternancia-de-modo"] [data-modo="comparacao"]').click();
  await expect.poll(() => new URL(page.url()).searchParams.get("modo")).toBe("comparacao");
  await expect(page.locator('[data-slot="grade-do-cronograma"]')).toHaveAttribute(
    "data-modo",
    "comparacao",
  );
  await expect(linhaDaDisciplina(page).locator(`td[data-semana="${SEMANAS[0]}"]`)).toContainText(
    "/",
  );
});

test("US4 (C-10) · a visualização chega pela ficha da turma, lê o previsto e NÃO edita", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await irAFichaDaTurma(page, VISU, S.turmaComRelogio);
  await page.locator('[data-slot="abrir-o-cronograma"]').click();
  await expect.poll(() => new URL(page.url()).pathname).toBe("/cronograma");
  await expect(page.locator('[data-slot="grade-do-cronograma"]')).toBeVisible({ timeout: 20_000 });
  const linha = linhaDaDisciplina(page);
  await expect(linha.locator(`td[data-semana="${SEMANAS[0]}"]`)).toHaveText("8");
  await linha.locator(`td[data-semana="${SEMANAS[0]}"]`).click();
  await expect(linha.locator('[data-slot="edicao-da-celula"]')).toHaveCount(0);
  await expect(page.getByRole("tab", { name: "Importar" })).toHaveCount(0);
});

test("US3 · por instrutor: a linha-mãe soma as turmas e o «↳ disciplina – curso» expande", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await irAoCronograma(page, ADMIN);
  await page.getByRole("tab", { name: "Por instrutor" }).click();
  await expect.poll(() => new URL(page.url()).searchParams.get("visao")).toBe("instrutor");
  const tabela = page.locator('[data-slot="tabela-do-ano"]');
  await expect(tabela).toBeVisible({ timeout: 20_000 });
  const mae = tabela.locator('tr[data-nivel="0"]', { hasText: S.nomeHabilitado });
  await expect(mae).toBeVisible();
  await expect(mae.locator(`td[aria-label*="${"06–10"}"]`).first()).toHaveText("8");
  await expect(mae.locator("td").last()).toHaveText("26"); // TOTAL: 8 + 10 + 8
  await mae.locator('[data-slot="alternar-subitens"]').click();
  await expect(
    tabela.locator('tr[data-nivel="1"]', {
      hasText: `↳ ${ROTULO_DA_DISCIPLINA} – ${S.cursoComRelogio}`,
    }),
  ).toBeVisible();
  await expect(page.locator('[data-slot="legenda-das-faixas"]')).toContainText(
    "acima do limite geral de 15",
  );
});

test("US5 · o Calendário PROENS mostra a turma no grupo da classificação, com a barra", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await irAoCronograma(page, ADMIN);
  await page.getByRole("tab", { name: "Calendário PROENS" }).click();
  await expect.poll(() => new URL(page.url()).searchParams.get("visao")).toBe("calendario");
  const grade = page.locator('[data-slot="calendario-proens"]');
  await expect(grade).toBeVisible({ timeout: 20_000 });
  const linha = grade.locator(`tr[data-turma="${S.turmaComRelogio}"]`).first();
  await expect(linha).toBeVisible();
  await expect(linha.locator('td[data-barra="sim"]').first()).toBeVisible();
  await expect(linha).toContainText("05/01 – 18/12");
  await expect(grade.locator('[data-slot="datas-dos-cursos"]')).toContainText(S.cursoComRelogio);
});

test("US6 · Salas: a segunda alocação na mesma sala e semana é ALERTA, não bloqueio — e grava", async ({
  page,
}) => {
  test.setTimeout(150_000);
  await irAoCronograma(page, ADMIN);
  await page.getByRole("tab", { name: "Salas" }).click();
  await expect.poll(() => new URL(page.url()).searchParams.get("visao")).toBe("salas");
  await expect(page.locator('[data-slot="alocacao-por-sala"]')).toBeVisible({ timeout: 20_000 });

  /* Duas TURMAS DIFERENTES na mesma sala e semana: a mesma turma duas vezes não é sobreposição (RN-CONF-01). */
  const alocar = async (turma: string) => {
    await page.locator('[data-slot="nova-alocacao"]').click();
    const form = page.locator('[data-slot="formulario-de-alocacao"]');
    await form.locator('[data-slot="seletor-turma"]').click();
    await page.getByRole("option", { name: turma, exact: false }).click();
    await form.locator("#alocacao-sala").selectOption({ label: "Sala 03" });
    await form.locator("#alocacao-inicio").fill(SEMANAS[0]);
    await form.locator("#alocacao-fim").fill("2026-04-10");
    return form;
  };
  const primeira = await alocar(S.turmaComRelogio);
  await expect(primeira.locator('[data-slot="alerta-no-dialogo"]')).toHaveCount(0);
  await primeira.locator('[data-slot="gravar-alocacao"]').click();
  await expect(page.locator('[data-slot="alocacoes-do-admin"]')).toContainText(S.turmaComRelogio, {
    timeout: 15_000,
  });

  const segunda = await alocar(S.turmaSemRelogio);
  await expect(segunda.locator('[data-slot="alerta-no-dialogo"]')).toContainText(
    "gravada mesmo assim",
  );
  await segunda.locator('[data-slot="gravar-alocacao"]').click();
  await expect(page.locator('[data-slot="alerta-de-sobreposicao"]')).toContainText("Sala 03", {
    timeout: 15_000,
  });
  const { count } = await banco()
    .from("alocacoes_de_sala")
    .select("id", { count: "exact", head: true })
    .in("turma_id", [turmaId, turmaSemRelogioId])
    .eq("status", "ativo");
  expect(count, "as duas alocações foram gravadas (alerta, não bloqueio)").toBe(2);
  await expect(
    page
      .locator(`[data-slot="alocacao-por-sala"] tr[data-sala="Sala 03"] td[data-sobreposta="sim"]`)
      .first(),
  ).toBeVisible();
});

test("US8 · a impressão A4 abre com o cabeçalho e a grade da turma", async ({ page }) => {
  test.setTimeout(120_000);
  await irAoCronograma(page, ADMIN);
  await escolherTurma(page);
  const href = await page.locator('[data-slot="imprimir-a4"]').getAttribute("href");
  expect(href).toContain("/print/cronograma");
  expect(href).toContain("papel=A4");
  const [aberta] = await Promise.all([
    page
      .context()
      .waitForEvent("page", { timeout: 10_000 })
      .catch(() => null),
    page.locator('[data-slot="imprimir-a4"]').click(),
  ]);
  const papel = aberta ?? page;
  await expect(papel.locator('[data-slot="cronograma-impressao"]')).toBeVisible({
    timeout: 20_000,
  });
  await expect(papel.locator('[data-slot="cronograma-impressao"]')).toHaveAttribute(
    "data-papel",
    "A4",
  );
  await expect(papel.locator("h1")).toContainText(S.turmaComRelogio);
  await expect(papel.locator('[data-slot="grade-do-cronograma"]')).toBeVisible();
  await expect(papel.locator('[data-slot="faixa-de-ambiente"]')).toBeHidden();
});
