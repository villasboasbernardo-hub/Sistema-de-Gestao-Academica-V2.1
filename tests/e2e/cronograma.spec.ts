/**
 * Spec 035 (Épico 7) — os cronogramas, por clique (US1 a US10; a importação pela tela SAIU na emenda de 08/12/2026, D-E1).
 *
 *   1. Menu → Cronograma → a turma sem previsto mostra só o executado, com o aviso e o botão «Criar cronograma».
 *   2. Criar o cronograma A PARTIR DO CURRÍCULO pelo botão → as linhas vão ao banco, sem carga (US9).
 *   3. A grade Previsto: a célula editada pelo Admin recalcula e vai ao BANCO (não só à tela — PEND-016-2).
 *   4. Dividir a disciplina em subitens e juntar de volta, conferido no banco (US10).
 *   5. A visualização chega pela ficha da turma, lê e NÃO edita.
 *   6. Por instrutor: a linha-mãe soma, o «↳ disciplina – curso» expande.
 *   7. Calendário PROENS: a turma no grupo da classificação, com a barra.
 *   8. Salas: a segunda alocação na mesma sala e semana é ALERTA e grava.
 *   9. A impressão A4 abre com o cabeçalho e a grade.
 *  10. Excluir o cronograma: exclusão LÓGICA, as linhas ficam inativas (US9).
 *
 * ⚠️ `goto` só no login. ⚠️ A semente é a do DSA (turma de 2026, semana 15 = 06/04/2026); nenhum nome real.
 */
import { expect, test, type Page } from "@playwright/test";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { apagarConta, chaveLocal, criarConta, emailDeTeste, entrar } from "./conta-de-teste";
import { limparDsa, semearDsa, type DsaSemeado } from "./dsa-de-teste";
import { abrirPainelDeFiltros } from "./filtros";
import { irAFichaDaTurma } from "./navegar-turmas";
import { escolherAno } from "./paineis";

test.describe.configure({ mode: "serial" });

const SEMANAS = ["2026-04-06", "2026-04-13", "2026-04-20"] as const;

let ADMIN = "";
let VISU = "";
let AJUDANTE = "";
let ENCARREGADO = "";
let S: DsaSemeado;
let P = 0;
let turmaId = "";
let turmaSemRelogioId = "";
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
}

/** A linha da turma na ficha (`turma_disciplina`) e a designação ativa do instrutor nela — criada ou reativada. */
async function designarNaFicha(disciplinaId: string, instrutorId: string): Promise<string> {
  let { data: td } = await banco()
    .from("turma_disciplina")
    .select("id, codigo")
    .eq("turma_id", turmaId)
    .eq("disciplina_id", disciplinaId)
    .eq("status", "ativo")
    .maybeSingle();
  if (!td) {
    /* A semente do DSA não põe a disciplina na grade da turma; a ficha precisa da linha para designar. */
    const r = await banco()
      .from("turma_disciplina")
      .insert({ turma_id: turmaId, disciplina_id: disciplinaId })
      .select("id, codigo")
      .single();
    if (r.error) throw new Error(`falha ao pôr a disciplina na grade da turma: ${r.error.message}`);
    td = r.data;
  }
  const linha = td as { id: string; codigo: string };
  const { data: existente } = await banco()
    .from("turma_disciplina_instrutor")
    .select("id")
    .eq("turma_disciplina_id", linha.id)
    .eq("instrutor_id", instrutorId)
    .maybeSingle();
  if (existente) {
    await banco()
      .from("turma_disciplina_instrutor")
      .update({ status: "ativo", ch_prevista_tempos: null })
      .eq("id", (existente as { id: string }).id);
    return (existente as { id: string }).id;
  }
  const { data, error } = await banco()
    .from("turma_disciplina_instrutor")
    .insert({
      codigo: `${linha.codigo}#E2E-${P}`,
      turma_disciplina_id: linha.id,
      instrutor_id: instrutorId,
    })
    .select("id")
    .single();
  if (error) throw new Error(`falha ao designar na ficha: ${error.message}`);
  return (data as { id: string }).id;
}

/** A designação ativa da disciplina da semente na ficha — o que a ficha da turma mostra. */
async function designacoesNaFicha(): Promise<
  { id: string; instrutor_id: string; status: string }[]
> {
  const { data } = await banco()
    .from("turma_disciplina")
    .select("turma_disciplina_instrutor(id, instrutor_id, status)")
    .eq("turma_id", turmaId)
    .eq("status", "ativo");
  return (
    (data ?? []) as {
      turma_disciplina_instrutor: { id: string; instrutor_id: string; status: string }[];
    }[]
  )
    .flatMap((t) => t.turma_disciplina_instrutor)
    .filter((x) => x.status === "ativo");
}

/**
 * O previsto que os casos de leitura esperam (a disciplina 8/8/8 de 40 com o instrutor habilitado, LP 8 na semana 2,
 * TR 4 na semana 3), gravado sobre as linhas que o «Criar cronograma» acabou de criar. A criação em si é provada pela
 * tela; a CARGA, que o Admin digitaria célula a célula, entra pelo banco.
 */
async function distribuirCargaDaSemente(): Promise<void> {
  const { data: linhas } = await banco()
    .from("cronograma_linhas")
    .select("id, tipo, rotulo, disciplina_id")
    .eq("turma_id", turmaId)
    .eq("status", "ativo");
  const lidas = (linhas ?? []) as {
    id: string;
    tipo: string;
    rotulo: string;
    disciplina_id: string | null;
  }[];
  const disc = lidas.find((l) => l.rotulo === ROTULO_DA_DISCIPLINA);
  const lp = lidas.find((l) => l.tipo === "lp");
  const tr = lidas.find((l) => l.tipo === "tr");
  if (!disc || !lp || !tr) throw new Error("o «Criar cronograma» não criou as linhas esperadas");
  const { data: hab } = await banco()
    .from("instrutor_disciplina")
    .select("instrutor_id")
    .eq("disciplina_id", disc.disciplina_id as string)
    .limit(1)
    .single();
  /* D-E11: o cronograma não guarda instrutor — quem ministra é a DESIGNAÇÃO na ficha da turma. */
  await designarNaFicha(
    disc.disciplina_id as string,
    (hab as { instrutor_id: string }).instrutor_id,
  );
  const { error } = await banco()
    .from("cronograma_celulas")
    .insert([
      ...SEMANAS.map((semana) => ({ linha_id: disc.id, turma_id: turmaId, semana, ta: 8 })),
      { linha_id: lp.id, turma_id: turmaId, semana: SEMANAS[1], ta: 8 },
      { linha_id: tr.id, turma_id: turmaId, semana: SEMANAS[2], ta: 4 },
    ]);
  if (error) throw new Error(`falha ao distribuir a carga: ${error.message}`);
}
test.beforeAll(async ({}, info) => {
  P = info.workerIndex;
  ADMIN = emailDeTeste("cronograma", P);
  VISU = emailDeTeste("cronograma-visu", P);
  await criarConta(ADMIN, `USR-CRG-${P}`);
  await criarConta(VISU, `USR-CRGV-${P}`, "visualizacao", "geral");
  AJUDANTE = emailDeTeste("cronograma-aju", P);
  ENCARREGADO = emailDeTeste("cronograma-enc", P);
  await criarConta(AJUDANTE, `USR-CRGA-${P}`, "ajudante_administracao_academica", "geral");
  await criarConta(ENCARREGADO, `USR-CRGE-${P}`, "encarregado_administracao_academica", "geral");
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
  await apagarConta(AJUDANTE);
  await apagarConta(ENCARREGADO);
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
  await expect(page.locator('[data-slot="criar-cronograma"]')).toBeVisible();
  await expect(page.locator('[data-slot="grade-do-cronograma"]')).toHaveAttribute(
    "data-modo",
    "executado",
  );
  /*
   * As linhas padrão: uma por disciplina da GRADE da turma (`turma_disciplina`) e as cinco não letivas. ⚠️ A semente do DSA
   * lança aula numa disciplina que NÃO tem linha em `turma_disciplina` — então a grade sem previsto não tem linha de
   * disciplina, e o lançado aparece no aviso «TA lançados em disciplina que não tem linha nesta grade» (medido: 14 TA).
   * É o caso que discrimina o aviso; a linha de disciplina com previsto é o caso do US9/US1 abaixo.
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

test("US9 · «Criar cronograma» a partir do currículo: as linhas vão ao banco, sem carga", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await irAoCronograma(page, ADMIN);
  await escolherTurma(page);
  await page.locator('[data-slot="criar-cronograma"]').click();
  const dialogo = page.locator('[data-slot="formulario-criar-cronograma"]');
  await expect(dialogo).toBeVisible();
  await expect(dialogo.locator('[data-slot="origem-curriculo"]')).toBeChecked();
  await dialogo.locator('[data-slot="confirmar-criacao"]').click();
  await expect(page.locator('[data-slot="grade-do-cronograma"]')).toHaveAttribute(
    "data-modo",
    "previsto",
    { timeout: 20_000 },
  );

  const { data: linhas } = await banco()
    .from("cronograma_linhas")
    .select("tipo, rotulo, ch_prevista")
    .eq("turma_id", turmaId)
    .eq("status", "ativo");
  const lidas = (linhas ?? []) as { tipo: string; rotulo: string; ch_prevista: number | null }[];
  expect(lidas.find((l) => l.rotulo === ROTULO_DA_DISCIPLINA)).toMatchObject({
    tipo: "disciplina",
    ch_prevista: 40,
  });
  for (const tipo of ["lp", "feriados", "tr", "administracao", "extraclasse"])
    expect(
      lidas.filter((l) => l.tipo === tipo),
      tipo,
    ).toHaveLength(1);
  /* RN-DIST-01: nada distribuído — a carga é do Admin. */
  const { count: celulas } = await banco()
    .from("cronograma_celulas")
    .select("id", { count: "exact", head: true })
    .eq("turma_id", turmaId)
    .eq("status", "ativo");
  expect(celulas).toBe(0);
  /* Criar de novo é recusado: a turma já tem cronograma (o botão some). */
  await expect(page.locator('[data-slot="criar-cronograma"]')).toHaveCount(0);

  await distribuirCargaDaSemente();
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
    .eq("rotulo", ROTULO_DA_DISCIPLINA)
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

test("Bloco 32 · as células se preenchem de uma vez: um clique na primeira, Tab grava e abre a seguinte", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await irAoCronograma(page, ADMIN);
  await escolherTurma(page);
  const linha = linhaDaDisciplina(page);
  const celula = (i: number) => linha.locator(`td[data-semana="${SEMANAS[i]}"]`);
  const campo = linha.locator('[data-slot="edicao-da-celula"]');
  await expect(celula(1)).toHaveText("10"); // o caso anterior gravou 10 na semana 2

  /* UM clique, na primeira célula; o resto da linha é só teclado. */
  await celula(0).click();
  await expect(celula(0).locator('[data-slot="edicao-da-celula"]')).toBeVisible();
  await campo.fill("6");
  await campo.press("Tab");
  await expect(celula(1).locator('[data-slot="edicao-da-celula"]')).toBeFocused();
  await campo.fill("7");
  await campo.press("Tab");
  await expect(celula(2).locator('[data-slot="edicao-da-celula"]')).toBeFocused();
  /* Passar sem mudar não grava nada. */
  await campo.press("Shift+Tab");
  await expect(celula(1).locator('[data-slot="edicao-da-celula"]')).toBeFocused();
  await campo.press("Escape");
  await expect(campo).toHaveCount(0);
  await expect(celula(0)).toHaveText("6");
  await expect(celula(1)).toHaveText("7");
  await expect(celula(2)).toHaveText("8");

  const { data: linhaDb } = await banco()
    .from("cronograma_linhas")
    .select("id")
    .eq("turma_id", turmaId)
    .eq("tipo", "disciplina")
    .eq("rotulo", ROTULO_DA_DISCIPLINA)
    .eq("status", "ativo")
    .single();
  const lerTa = async () => {
    const { data } = await banco()
      .from("cronograma_celulas")
      .select("semana, ta")
      .eq("linha_id", (linhaDb as { id: string }).id)
      .in("semana", [...SEMANAS])
      .eq("status", "ativo")
      .order("semana");
    return (data ?? []).map((c) => (c as { ta: number }).ta);
  };
  await expect.poll(lerTa, { timeout: 15_000 }).toEqual([6, 7, 8]);

  /* E volta ao que os casos seguintes esperam, pelo mesmo caminho (8 e 10), terminando com Enter. */
  await celula(0).click();
  await campo.fill("8");
  await campo.press("Tab");
  await campo.fill("10");
  await campo.press("Enter");
  await expect(celula(1).locator('[data-slot="edicao-da-celula"]')).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect.poll(lerTa, { timeout: 15_000 }).toEqual([8, 10, 8]);
});

test("US10 + D-E11 · dividir por instrutor e por parte, trocar o instrutor do subitem — tudo é a DESIGNAÇÃO da ficha; juntar de volta", async ({
  page,
}) => {
  test.setTimeout(180_000);
  await irAoCronograma(page, ADMIN);
  await escolherTurma(page);
  const mae = (
    (
      await banco()
        .from("cronograma_linhas")
        .select("id")
        .eq("turma_id", turmaId)
        .eq("rotulo", ROTULO_DA_DISCIPLINA)
        .eq("status", "ativo")
        .single()
    ).data as { id: string }
  ).id;
  const soma = async (ids: string[]) => {
    const { data } = await banco()
      .from("cronograma_celulas")
      .select("semana, ta")
      .in("linha_id", ids)
      .eq("status", "ativo");
    const s = new Map<string, number>();
    for (const c of (data ?? []) as { semana: string; ta: number }[])
      s.set(c.semana, (s.get(c.semana) ?? 0) + c.ta);
    return Object.fromEntries([...s].sort());
  };
  const antes = await soma([mae]);
  const [designacao] = await designacoesNaFicha();
  expect(designacao, "a semente designa o habilitado na ficha").toBeDefined();
  /* A grade mostra quem a FICHA designa — o cronograma não guarda nome nenhum. */
  await expect(linhaDaDisciplina(page).locator('[data-slot="instrutor-da-linha"]')).toContainText(
    S.nomeHabilitado,
  );

  await linhaDaDisciplina(page).locator('[data-slot="escolher-linha"]').click();
  await expect(page.locator('[data-slot="barra-da-linha"]')).toBeVisible();
  await page.locator('[data-slot="dividir-linha"]').click();
  const form = page.locator('[data-slot="formulario-da-divisao"]');
  await expect(form).toBeVisible();
  await form.locator('[data-slot="nome-da-parte"]').nth(0).fill("Teoria");
  await form.locator('[data-slot="nome-da-parte"]').nth(1).fill("Prática");
  await form.locator('[data-slot="eh-parte"]').nth(1).check();
  await form.locator('[data-slot="gravar-divisao"]').click();
  await expect(page.locator('[data-slot="aviso-do-editor"]')).toContainText("dividida em 2", {
    timeout: 15_000,
  });
  const lerSubitens = async () =>
    ((
      await banco()
        .from("cronograma_linhas")
        .select("id, rotulo, parte, turma_disciplina_instrutor_id")
        .eq("linha_mae_id", mae)
        .eq("status", "ativo")
        .order("ordem")
    ).data ?? []) as {
      id: string;
      rotulo: string;
      parte: string | null;
      turma_disciplina_instrutor_id: string | null;
    }[];
  const subitens = await lerSubitens();
  /* «Teoria» é subitem POR INSTRUTOR: aponta a designação da ficha. «Prática» é PARTE: fica só no cronograma. */
  expect(subitens.map((x) => [x.rotulo, x.parte, x.turma_disciplina_instrutor_id])).toEqual([
    ["↳ Teoria", null, designacao!.id],
    ["↳ Prática", "Prática", null],
  ]);
  const ids = subitens.map((x) => x.id);
  expect(await soma([mae, ...ids])).toEqual(antes);
  expect(await soma([ids[0] as string])).toEqual(antes);

  /* Deixar o subitem «a definir» TIRA a designação da ficha (ninguém mais a usa) — uma fonte só. */
  const teoria = page.locator(`tr[data-linha="${ids[0]}"]`);
  await teoria.locator('[data-slot="escolher-linha"]').click();
  await page.locator('[data-slot="editar-linha"]').click();
  const formLinha = page.locator('[data-slot="formulario-da-linha"]');
  await formLinha.locator('[data-slot="a-definir"]').click();
  await formLinha.locator('[data-slot="gravar-linha"]').click();
  await expect(page.locator('[data-slot="aviso-do-editor"]')).toContainText("saiu da designação", {
    timeout: 15_000,
  });
  expect(await designacoesNaFicha()).toEqual([]);
  expect((await lerSubitens())[0]?.turma_disciplina_instrutor_id).toBeNull();
  await expect(teoria.locator('[data-slot="instrutor-da-linha"]')).toHaveText("a definir");

  /* E escolher de novo designa na ficha (a mesma designação, reativada) e liga o subitem. */
  await page.locator('[data-slot="editar-linha"]').click();
  await formLinha.locator('[data-slot="seletor-instrutor"]').click();
  await page
    .locator('[data-slot="popover-content"]')
    .getByRole("option", { name: new RegExp(S.nomeHabilitado, "i") })
    .first()
    .click();
  await formLinha.locator('[data-slot="gravar-linha"]').click();
  await expect(page.locator('[data-slot="aviso-do-editor"]')).toContainText("Designado na ficha", {
    timeout: 15_000,
  });
  const depois = await designacoesNaFicha();
  expect(depois.map((x) => x.id)).toEqual([designacao!.id]);
  expect((await lerSubitens())[0]?.turma_disciplina_instrutor_id).toBe(designacao!.id);
  await expect(teoria.locator('[data-slot="instrutor-da-linha"]')).toContainText(S.nomeHabilitado);

  await linhaDaDisciplina(page).locator('[data-slot="escolher-linha"]').click();
  await page.locator('[data-slot="juntar-subitens"]').click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Juntar" }).click();
  await expect(page.locator('[data-slot="aviso-do-editor"]')).toContainText("Subitens juntados", {
    timeout: 15_000,
  });
  expect(await soma([mae])).toEqual(antes);
  expect(await lerSubitens()).toEqual([]);
  /* Juntar não mexe na ficha: a designação continua. */
  expect((await designacoesNaFicha()).map((x) => x.id)).toEqual([designacao!.id]);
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
  await expect(page.locator('[data-slot="editor-do-previsto"]')).toHaveCount(0);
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

/**
 * Spec 039 (Bloco 23) — o EXECUTADO vem só do DSA. ⚠️ O CASO QUE DISCRIMINA: quem deu a aula da semana 2 (3 TA) NÃO está
 * designado, e o designado (10 TA previstos naquela semana) não deu aula nenhuma nela. Antes, o executado só olhava os
 * designados: quem deu não aparecia, e a célula de quem não deu repetia o previsto.
 */
test("Bloco 23 · da ficha do instrutor ao cronograma, por clique: o que aparece como dado é só o que está no DSA", async ({
  page,
}) => {
  test.setTimeout(180_000);
  const { data: modelo } = await banco()
    .from("registros_aula")
    .select("curso_id, unidade_ensino_id")
    .eq("turma_id", turmaId)
    .not("unidade_ensino_id", "is", null)
    .limit(1)
    .single();
  const { data: sem } = await banco()
    .from("instrutores")
    .select("id, codigo")
    .eq("nome_completo", S.nomeSemHabilitacao)
    .single();
  const substituto = sem as { id: string; codigo: string };
  const codigoDaAula = `DSA-E2D${P}-BLOCO23`;
  const { error } = await banco()
    .from("registros_aula")
    .insert({
      ...(modelo as { curso_id: string; unidade_ensino_id: string }),
      codigo: codigoDaAula,
      data: "2026-04-14",
      turma_id: turmaId,
      instrutor_id: substituto.id,
      ta_inicial: 1,
      tempos_consumidos: 3,
      conteudo_resumo: "Aula dada por quem não está designado",
      local: S.sala,
    });
  if (error) throw new Error(`falha ao lançar a aula do substituto: ${error.message}`);

  const abrirAFicha = async (nome: string) => {
    await page
      .getByRole("navigation", { name: "Navegação principal" })
      .getByRole("link", { name: "Instrutores", exact: true })
      .click();
    await expect.poll(() => new URL(page.url()).pathname).toBe("/instrutores");
    await abrirPainelDeFiltros(page);
    await page.getByLabel("Buscar por nome").fill(nome);
    await page
      .getByRole("grid", { name: "Instrutores" })
      .getByText(nome)
      .click({ timeout: 15_000 });
    await expect(page.locator('[data-slot="carga-do-instrutor"]')).toBeVisible({ timeout: 20_000 });
  };
  const carga = page.locator('[data-slot="carga-do-instrutor"]');
  const linhaDaCarga = carga.locator('[data-slot="linha-da-carga"]', {
    hasText: S.turmaComRelogio,
  });
  try {
    await entrar(page, ADMIN, "/inicio");

    /* TC-010: o designado tem Previsto e Ministrado lado a lado, e a coluna fecha com «Ministrada no ano». */
    await abrirAFicha(S.nomeHabilitado);
    await expect(
      linhaDaCarga.filter({ has: page.locator('[data-slot="sem-designacao"]') }).first(),
      "a aula migrada sem disciplina aparece, sem designação",
    ).toBeVisible();
    const ministradaNoAno = (
      await carga.locator('[data-slot="carga-ministrada"]').innerText()
    ).replace(" TA", "");
    expect(Number(ministradaNoAno)).toBeGreaterThan(0);
    await expect(carga.locator('[data-slot="total-ministrado"]')).toHaveText(ministradaNoAno);
    await expect(carga.locator('[data-slot="ministrado-nao-detalhado"]')).toHaveCount(0);

    /* Quem deu sem estar designado: a disciplina aparece, com 3 TA em UMA semana. */
    await abrirAFicha(S.nomeSemHabilitacao);
    await expect(linhaDaCarga).toHaveCount(1);
    await expect(linhaDaCarga.locator('[data-slot="sem-designacao"]')).toBeVisible();
    await expect(linhaDaCarga.locator('[data-slot="previsto-da-disciplina"]')).toHaveText("—");
    await expect(linhaDaCarga.locator('[data-slot="ministrado-da-disciplina"]')).toHaveText("3");
    await expect(linhaDaCarga.locator('[data-slot="semanas-dadas"]')).toContainText("13/04");

    /* TC-023: no celular, Previsto e Ministrado se leem sem rolar a tabela. */
    await page.setViewportSize({ width: 390, height: 844 });
    expect(
      await linhaDaCarga.locator('[data-slot="ministrado-da-disciplina"]').evaluate((celula) => {
        const caixa = celula.closest("table")!.parentElement!.getBoundingClientRect();
        return Math.round(caixa.right - celula.getBoundingClientRect().right);
      }),
      "«Ministrado no DSA» ficou fora da caixa da tabela em 390 px",
    ).toBeGreaterThanOrEqual(0);
    await page.setViewportSize({ width: 1366, height: 900 });

    /* TC-013 e TC-005: o link leva o instrutor, o ano e a Comparação. */
    await page.locator('[data-slot="abrir-o-cronograma-do-instrutor"]').click();
    await expect.poll(() => new URL(page.url()).pathname).toBe("/cronograma");
    const url = new URL(page.url()).searchParams;
    expect([url.get("instrutor"), url.get("ano"), url.get("modo")]).toEqual([
      substituto.codigo,
      "2026",
      "comparacao",
    ]);
    const tabela = page.locator('[data-slot="tabela-do-ano"]');
    const doSubstituto = tabela.locator('tr[data-nivel="0"]', { hasText: S.nomeSemHabilitacao });
    await expect(doSubstituto.locator('td[aria-label*="13–17"]').first()).toHaveText("0/3");
    await expect(doSubstituto.locator("td").last()).toHaveText("0/3");

    /* TC-020 e TC-022: a coluna de nomes quebra a linha; no celular sobram ao menos três semanas ao lado dela. */
    const medir = () =>
      tabela.locator("table").evaluate((t) => {
        const caixa = t.parentElement!.getBoundingClientRect();
        const semanas = [...t.querySelectorAll("tbody tr:first-child td")].filter(
          (d) => d.getBoundingClientRect().right <= caixa.right,
        );
        return {
          nomes: Math.round(t.querySelector("thead th")!.getBoundingClientRect().width),
          semanasAVista: semanas.length,
        };
      });
    const naComparacao = await medir();
    expect(naComparacao.nomes).toBeLessThanOrEqual(310);
    await page.setViewportSize({ width: 390, height: 844 });
    const noCelular = await medir();
    expect(noCelular.nomes).toBeLessThanOrEqual(150);
    expect(noCelular.semanasAVista).toBeGreaterThanOrEqual(3);
    await page.setViewportSize({ width: 1366, height: 900 });

    /* TC-007: sem tempo previsto, a tela diz de quem, e o seletor e os modos ficam. TC-021: e diz que ele deu aula. */
    await page.locator('[data-slot="alternancia-de-modo"] [data-modo="previsto"]').click();
    await expect(page.getByText("nenhum tempo previsto neste ano")).toBeVisible({
      timeout: 20_000,
    });
    await expect(page.locator('[data-slot="nota-do-previsto"]')).toContainText(
      "não o que foi dado",
    );
    await expect(page.locator('[data-slot="estado-vazio"]')).toContainText(
      "ele deu aula: 3 TA lançados neste ano, no DSA ou fora dele",
    );
    await page.locator('[data-slot="alternancia-de-modo"] [data-modo="comparacao"]').click();
    await expect(doSubstituto).toBeVisible({ timeout: 20_000 });

    /* TC-006: o designado que não deu aula na semana 2 mostra «previsto/0», e não a célula do previsto. */
    await page.locator('[data-slot="visao-geral"]').click();
    await expect(page.locator('[data-slot="visao-geral"]')).toHaveCount(0, { timeout: 20_000 });
    expect((await medir()).nomes, "a coluna muda de largura entre as visões").toBe(
      naComparacao.nomes,
    );
    const doDesignado = tabela.locator('tr[data-nivel="0"]', { hasText: S.nomeHabilitado });
    await expect(doDesignado.locator('td[aria-label*="13–17"]').first()).toHaveText("10/0", {
      timeout: 20_000,
    });
    await expect(doDesignado.locator("td").last()).toHaveText(/^26\/\d+$/);

    /* TC-008: a coluna Instrutor da turma — no Executado, quem deu; no Previsto, os designados. */
    await page.getByRole("tab", { name: "Por turma" }).click();
    await escolherTurma(page);
    await page.locator('[data-slot="alternancia-de-modo"] [data-modo="executado"]').click();
    await expect(linhaDaDisciplina(page)).toContainText("SEM VINCULO", {
      ignoreCase: true,
      timeout: 20_000,
    });
    await expect(linhaDaDisciplina(page).locator(`td[data-semana="${SEMANAS[1]}"]`)).toHaveText(
      "3",
    );
    await page.locator('[data-slot="alternancia-de-modo"] [data-modo="previsto"]').click();
    await expect(linhaDaDisciplina(page)).not.toContainText("SEM VINCULO", {
      ignoreCase: true,
      timeout: 20_000,
    });
    await expect(page.locator('[data-slot="nota-do-previsto"]')).toBeVisible();
  } finally {
    await banco().from("registros_aula").delete().eq("codigo", codigoDaAula);
  }
});

/**
 * Spec 040 (item 1) — *"os tempos de aula de fora do DSA contando no cronograma e na ficha dos instrutores, desde que com um
 * aviso dizendo de onde são"*. ⚠️ O CASO QUE DISCRIMINA: quem só tem TA fora do DSA — sem eles, a ficha dizia 0.
 */
test("Bloco 24 · o TA fora do DSA conta na lista, na ficha, no cronograma e no papel, sempre com a origem", async ({
  page,
}) => {
  test.setTimeout(120_000);
  const [{ data: quem }, { data: linha }] = await Promise.all([
    banco().from("instrutores").select("id").eq("nome_completo", S.nomeSemHabilitacao).single(),
    banco()
      .from("turma_disciplina")
      .select("id, disciplina_id")
      .eq("turma_id", turmaId)
      .limit(1)
      .single(),
  ]);
  const { id, disciplina_id } = linha as { id: string; disciplina_id: string };
  const { data: gravado, error } = await banco()
    .from("ta_fora_do_dsa")
    .insert({
      turma_disciplina_id: id,
      turma_id: turmaId,
      disciplina_id,
      data: "2026-04-14",
      tempos: 25,
      instrutor_id: (quem as { id: string }).id,
      observacao: "Conteúdo Ministrado EAD",
    })
    .select("id")
    .single();
  if (error) throw new Error(`falha ao registrar o TA fora do DSA: ${error.message}`);
  const AVISO = "25 TA fora do DSA: Conteúdo Ministrado EAD (14/04/2026).";
  try {
    await entrar(page, ADMIN, "/inicio");
    await page
      .getByRole("navigation", { name: "Navegação principal" })
      .getByRole("link", { name: "Instrutores", exact: true })
      .click();
    await expect.poll(() => new URL(page.url()).pathname).toBe("/instrutores");
    await abrirPainelDeFiltros(page);
    await page.getByLabel("Buscar por nome").fill(S.nomeSemHabilitacao);
    const naLista = page.getByRole("grid", { name: "Instrutores" });
    await expect(naLista.locator('[data-slot="carga-fora-do-dsa"]')).toHaveText("25 fora do DSA", {
      timeout: 15_000,
    });
    await naLista.getByText(S.nomeSemHabilitacao).click();

    const carga = page.locator('[data-slot="carga-do-instrutor"]');
    await expect(carga.locator('[data-slot="aviso-fora-do-dsa"]')).toHaveText(AVISO, {
      timeout: 20_000,
    });
    await expect(carga.locator('[data-slot="carga-ministrada"]')).toHaveText("25 TA");
    await expect(carga.locator('[data-slot="total-ministrado"]')).toHaveText("25");

    await page.locator('[data-slot="abrir-o-cronograma-do-instrutor"]').click();
    await expect.poll(() => new URL(page.url()).pathname).toBe("/cronograma");
    await expect(page.locator('[data-slot="aviso-fora-do-dsa"]')).toContainText(AVISO, {
      timeout: 20_000,
    });
    await expect(
      page
        .locator('[data-slot="tabela-do-ano"] tr[data-nivel="0"]', {
          hasText: S.nomeSemHabilitacao,
        })
        .locator("td")
        .last(),
    ).toHaveText("0/25");
    await page.goto(`/print/cronograma${new URL(page.url()).search}`);
    await expect(page.getByText(AVISO)).toBeVisible({ timeout: 20_000 });
  } finally {
    await banco()
      .from("ta_fora_do_dsa")
      .delete()
      .eq("id", (gravado as { id: string }).id);
  }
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

test("D-E19 + D-E20 · o mês é uma célula mesclada; a aba APOINST mostra o evento do PROENS semeado e Atividades lista o catálogo", async ({
  page,
}) => {
  test.setTimeout(150_000);
  /* a amostra: um evento do PROENS no ano da turma semeada, vinculado a ela */
  const ano = Number(S.turmaComRelogio.slice(-4));
  const { data: evento, error } = await banco()
    .from("apoinst_eventos")
    .insert({
      ano,
      numero: 990 + P,
      tipo: "evento",
      comissao: `APOINST DA PROVA ${P}`,
      atividade: "Prática de navegação (amostra)",
      epoca_texto: "ABR",
      epoca_inicio: `${ano}-04-01`,
      epoca_fim: `${ano}-04-30`,
      meios: "1 AvB",
    })
    .select("id")
    .single();
  if (error) throw new Error(`evento: ${error.message}`);
  const eventoId = (evento as { id: string }).id;
  await banco().from("apoinst_eventos_turmas").insert({ evento_id: eventoId, turma_id: turmaId });
  try {
    await irAoCronograma(page, ADMIN);
    await escolherTurma(page);
    /* D-E19: o cabeçalho do mês vem mesclado — uma célula por mês, com colSpan */
    const mes = page
      .locator('[data-slot="grade-do-cronograma"] th[data-slot="mes-mesclado"]')
      .first();
    await expect(mes).toBeVisible();
    expect(Number(await mes.getAttribute("colspan"))).toBeGreaterThan(1);
    /* D-E20: a aba APOINST */
    await page.getByRole("tab", { name: "APOINST" }).click();
    await expect.poll(() => new URL(page.url()).searchParams.get("visao")).toBe("apoinst");
    const grade = page.locator('[data-slot="cronograma-de-apoinst"]');
    await expect(grade).toBeVisible({ timeout: 20_000 });
    const linha = grade.locator(`tr[data-situacao]`, { hasText: `APOINST DA PROVA ${P}` });
    await expect(linha).toBeVisible();
    await expect(linha.locator('td[data-faixa="p"]').first()).toBeVisible();
    await expect(linha).toContainText(S.turmaComRelogio);
    /* o catálogo em Atividades → APOINST, por clique no menu */
    await page
      .getByRole("navigation", { name: "Navegação principal" })
      .getByRole("link", { name: "Atividades", exact: true })
      .click();
    await expect.poll(() => new URL(page.url()).pathname).toBe("/atividades");
    await page.getByRole("tab", { name: "APOINST" }).click();
    const catalogo = page.locator('[data-slot="catalogo-de-apoinst"]');
    await expect(catalogo).toBeVisible({ timeout: 20_000 });
    await expect(catalogo).toContainText(`APOINST DA PROVA ${P}`);
    await expect(catalogo.locator('[data-slot="abrir-incluir-evento"]')).toBeVisible();
  } finally {
    await banco().from("apoinst_eventos_turmas").delete().eq("evento_id", eventoId);
    await banco().from("apoinst_eventos").delete().eq("id", eventoId);
  }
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
  await expect(papel.locator('[data-slot="nota-do-previsto"]')).toBeVisible();
  await expect(papel.locator('[data-slot="faixa-de-ambiente"]')).toBeHidden();
});

/**
 * ⚠️ O CASO QUE DISCRIMINA É O NOME LONGO: com a coluna numa linha só, ele empurrava dezembro e o TOTAL para fora. E a folha não
 * é o limite exato: ao imprimir, o Chromium encolhe o conteúdo até 1,5 vez (medido em 15/12/2026 por `page.pdf`, A3 paisagem:
 * 2.260 px cabem, 2.280 já passam da margem e 2.400 somem). Acima disso, corta sem avisar.
 *
 * ⚠️ A CONTA É A DE UM ANO INTEIRO (53 semanas ISO, o máximo), com as larguras MEDIDAS, e não a da tabela como está: a visão do
 * ano vai do menor início ao maior término das turmas do ano, e outros arquivos da suíte deixam turma que termina em hoje + 60 ou
 * + 120 dias, no ano seguinte. No CI isso somava 8 e 17 colunas ao caso. A tabela com mais de 53 semanas é a `PEND-039-12`.
 */
const SEMANAS_DO_ANO = 53;
test("Bloco 23 · o Executado por instrutor em A3 traz o TOTAL dentro da folha, com nome longo de disciplina (TC-020)", async ({
  page,
}) => {
  test.setTimeout(120_000);
  const rotular = async (de: string, para: string) => {
    const { data, error } = await banco()
      .from("cronograma_linhas")
      .update({ rotulo: para })
      .eq("turma_id", turmaId)
      .eq("status", "ativo")
      .eq("rotulo", de)
      .select("id");
    if (error || data.length !== 1) throw new Error(`rótulo: ${error?.message ?? data?.length}`);
  };
  const longo = `${ROTULO_DA_DISCIPLINA} ${"COM UM NOME MUITO COMPRIDO ".repeat(4)}NO CADASTRO`;
  await rotular(ROTULO_DA_DISCIPLINA, longo);
  try {
    await irAoCronograma(page, ADMIN);
    await page.getByRole("tab", { name: "Por instrutor" }).click();
    await page.locator('[data-slot="alternancia-de-modo"] [data-modo="executado"]').click();
    await expect.poll(() => new URL(page.url()).searchParams.get("modo")).toBe("executado");
    await expect(page.locator('[data-slot="tabela-do-ano"]')).toBeVisible({ timeout: 20_000 });
    const [aberta] = await Promise.all([
      page
        .context()
        .waitForEvent("page", { timeout: 10_000 })
        .catch(() => null),
      page.locator('[data-slot="imprimir-a3"]').click(),
    ]);
    const papel = aberta ?? page;
    const tabela = papel.locator('[data-slot="tabela-do-ano"] table');
    await expect(tabela).toContainText("NO CADASTRO", { timeout: 20_000 });
    await expect(tabela.locator("thead")).toContainText("TOTAL");
    /* A área útil: A3 paisagem, 420 mm menos 10 mm de cada lado, a 96 px por polegada. */
    const folha = (400 / 25.4) * 96;
    await papel.setViewportSize({ width: Math.floor(folha), height: 1050 });
    await papel.emulateMedia({ media: "print" });
    const m = await tabela.evaluate((t) => {
      const largura = (e: Element | undefined) => e?.getBoundingClientRect().width ?? Number.NaN;
      const [nomes] = t.querySelectorAll("thead tr:first-child th");
      const total = [...t.querySelectorAll("thead tr:first-child th")].at(-1);
      const semanas = [...t.querySelectorAll("thead tr:nth-child(2) th")].map(largura);
      return {
        esquerda: t.getBoundingClientRect().left,
        tabela: largura(t),
        nomes: largura(nomes),
        semanas: semanas.length,
        semana: Math.max(...semanas),
        total: largura(total),
      };
    });
    const largura = (semanas: number) => m.nomes + semanas * m.semana + m.total;
    /* As três partes explicam a tabela inteira: sem isto, uma coluna nova passaria fora da conta do ano. */
    expect(Math.abs(m.tabela - largura(m.semanas)), JSON.stringify(m)).toBeLessThanOrEqual(2);
    expect(
      m.esquerda + largura(SEMANAS_DO_ANO),
      `a tabela de um ano inteiro passa da folha A3 mesmo encolhida: ${JSON.stringify(m)}`,
    ).toBeLessThanOrEqual(folha * 1.5);
  } finally {
    await rotular(longo, ROTULO_DA_DISCIPLINA);
  }
});

test("TC-024 · por disciplina, num ano sem nada, a frase acompanha o modo", async ({ page }) => {
  test.setTimeout(120_000);
  await irAoCronograma(page, ADMIN);
  await escolherAno(page, 2020);
  await page.getByRole("tab", { name: "Por disciplina" }).click();
  await expect.poll(() => new URL(page.url()).searchParams.get("visao")).toBe("disciplina");
  const vazio = page.locator('[data-slot="estado-vazio"]');
  await expect(vazio).toContainText("Nenhum cronograma previsto neste ano", { timeout: 20_000 });
  /* ⚠️ Sem opção nenhuma, esta visão não mostra a alternância: o modo vem da visão ao lado, como a pessoa faria. */
  await page.getByRole("tab", { name: "Por instrutor" }).click();
  await page.locator('[data-slot="alternancia-de-modo"] [data-modo="executado"]').click();
  await expect.poll(() => new URL(page.url()).searchParams.get("modo")).toBe("executado");
  await page.getByRole("tab", { name: "Por disciplina" }).click();
  await expect.poll(() => new URL(page.url()).searchParams.get("visao")).toBe("disciplina");
  await expect(vazio).toContainText("Nenhum tempo lançado no DSA neste ano", { timeout: 20_000 });
});

test("spec 044, item 5 · o Ajudante retira uma linha pela tela: ela e a carga ficam inativas", async ({
  page,
}) => {
  const { data: antes } = await banco()
    .from("cronograma_linhas")
    .select("id")
    .eq("turma_id", turmaId)
    .eq("rotulo", ROTULO_DA_DISCIPLINA)
    .eq("status", "ativo");
  expect(antes).toHaveLength(1);
  const linha = (antes as { id: string }[])[0]!.id;
  await irAoCronograma(page, AJUDANTE);
  await escolherTurma(page);
  await linhaDaDisciplina(page).locator('[data-slot="escolher-linha"]').click();
  await page.locator('[data-slot="retirar-linha"]').click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Retirar" }).click();
  await expect(linhaDaDisciplina(page)).toHaveCount(0, { timeout: 20_000 });
  const { data: depois } = await banco()
    .from("cronograma_linhas")
    .select("status, cronograma_celulas(status)")
    .eq("id", linha)
    .single();
  const lida = depois as unknown as { status: string; cronograma_celulas: { status: string }[] };
  expect(lida.status).toBe("inativo");
  expect(lida.cronograma_celulas.length).toBeGreaterThan(0);
  expect(lida.cronograma_celulas.every((c) => c.status === "inativo")).toBe(true);
});

test("US9 · excluir o cronograma, como Encarregado: exclusão LÓGICA — as linhas ficam inativas, e o botão de criar volta", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await irAoCronograma(page, ENCARREGADO);
  await escolherTurma(page);
  await page.locator('[data-slot="excluir-cronograma"]').click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Excluir o cronograma" }).click();
  await expect(page.locator('[data-slot="criar-cronograma"]')).toBeVisible({ timeout: 20_000 });
  const contar = async (status: string) =>
    (
      await banco()
        .from("cronograma_linhas")
        .select("id", { count: "exact", head: true })
        .eq("turma_id", turmaId)
        .eq("status", status)
    ).count;
  expect(await contar("ativo")).toBe(0);
  expect(await contar("inativo")).toBeGreaterThan(0);
});
