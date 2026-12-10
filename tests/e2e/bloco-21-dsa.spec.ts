/**
 * Bloco 21 (spec 037) — o formulário de lançamento do DSA, por clique: TC-012 (a ordem da lista mista de disciplinas),
 * TC-008 (a UE não troca «Quantos tempos») e TC-010 (o erro abaixo do campo obrigatório, até ele ser preenchido).
 *
 * ⚠️ As duas disciplinas em algarismo romano desta amostra nascem no curso da semente e saem por EXCLUSÃO LÓGICA no fim
 *    (`status = inativo`): ativas, elas entrariam na lista de disciplinas dos outros arquivos. Na rodada seguinte, são
 *    reativadas pelo código (a amostra é idempotente, regra 9.1).
 */
import { spawn } from "node:child_process";

import { expect, test, type Page } from "@playwright/test";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { apagarConta, chaveLocal, criarConta, emailDeTeste } from "./conta-de-teste";
import { ANO, limparDsa, SEGUNDA, SEMANA, semearDsa, type DsaSemeado } from "./dsa-de-teste";
import { limparCursos, semearCursos, type CursosSemeados } from "./cursos-de-teste";
import { irAFichaDaTurma, irAListaDeTurmas } from "./navegar-turmas";
import { escolherDisciplina, irParaASemanaDoDia } from "./percurso-do-dsa";

let EMAIL = "";
let SEMEADO: DsaSemeado;
let PROCESSO = 0;
let ROMANAS: { id: string; cod: string }[] = [];

const GRADE = '[data-slot="grade-alocacao"]';
const FORMULARIO = '[data-slot="formulario-de-lancamento"]';

let servico: SupabaseClient | undefined;
const banco = (): SupabaseClient =>
  (servico ??= createClient(chaveLocal("API_URL"), chaveLocal("SECRET_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
  }));

test.beforeAll(async ({}, info) => {
  PROCESSO = info.workerIndex;
  EMAIL = emailDeTeste("bloco21", PROCESSO);
  await criarConta(EMAIL, `USR-B21-${PROCESSO}`);
  SEMEADO = await semearDsa(PROCESSO, EMAIL);
  const { data: turma } = await banco()
    .from("turmas")
    .select("curso_id")
    .eq("codigo", SEMEADO.turmaComRelogio)
    .single();
  const cursoId = (turma as { curso_id: string }).curso_id;
  ROMANAS = [];
  for (const cod of ["XII", "II"]) {
    const codigo = `B21-${PROCESSO}-${cod}`;
    const { data: existe } = await banco()
      .from("disciplinas")
      .select("id")
      .eq("codigo", codigo)
      .maybeSingle();
    let id = (existe as { id: string } | null)?.id ?? "";
    if (id === "") {
      const { data, error } = await banco()
        .from("disciplinas")
        .insert({
          codigo,
          curso_id: cursoId,
          cod_disciplina: cod,
          nome_disciplina: `Romana ${cod} do Bloco 21`,
          carga_horaria_tempos: 10,
          sem_unidades_ensino: true,
        })
        .select("id")
        .single();
      if (error) throw new Error(`falha ao criar a disciplina ${cod}: ${error.message}`);
      id = (data as { id: string }).id;
    } else {
      await banco().from("disciplinas").update({ status: "ativo" }).eq("id", id);
    }
    ROMANAS.push({ id, cod });
  }
});

test.afterAll(async () => {
  for (const r of ROMANAS)
    await banco().from("disciplinas").update({ status: "inativo" }).eq("id", r.id);
  await limparDsa(SEMEADO);
  await apagarConta(EMAIL);
});

/** Turmas → ficha → *Abrir o DSA* → a semana → um tempo livre: o diálogo de lançamento. */
async function abrirOLancamento(page: Page): Promise<void> {
  await irAFichaDaTurma(page, EMAIL, SEMEADO.turmaComRelogio);
  await page.locator('[data-slot="abrir-o-dsa"]').click();
  await irParaASemanaDoDia(page, SEGUNDA, SEMANA, ANO);
  await expect(page.locator(GRADE)).toBeVisible();
  await page.locator(`${GRADE} td[data-celula="7:1"]`).click();
  await expect(page.locator(FORMULARIO)).toBeVisible();
}

const ROMANO = /^(?=[IVXLCDM]+$)M*(CM|CD|D?C{0,3})(XC|XL|L?X{0,3})(IX|IV|V?I{0,3})$/;

test("TC-012 · a lista mista de disciplinas: o não romano antes, os romanos pelo valor", async ({
  page,
}) => {
  await abrirOLancamento(page);
  const codigos = (await page.locator("#dsa-disciplina option").allTextContents())
    .map((t) => t.split(" — ")[0] ?? "")
    .filter((c) => c !== "" && !c.startsWith("Escolha"));
  expect(codigos).toEqual(expect.arrayContaining(["II", "XII"]));
  const primeiroRomano = codigos.findIndex((c) => ROMANO.test(c));
  const depois = codigos.slice(primeiroRomano);
  expect(
    depois.every((c) => ROMANO.test(c)),
    `não romano depois de romano: ${codigos.join(", ")}`,
  ).toBe(true);
  expect(depois.indexOf("II")).toBeLessThan(depois.indexOf("XII"));
});

test("TC-008 · escolher a unidade não troca «Quantos tempos»; o que resta vira dica", async ({
  page,
}) => {
  await abrirOLancamento(page);
  await expect(page.locator("#dsa-tempos")).toHaveValue("1");
  await escolherDisciplina(page, SEMEADO.codDisciplina);
  await page.locator("#dsa-unidade").selectOption({ index: 1 });
  await expect(page.locator("#dsa-tempos")).toHaveValue("1");
  await expect(page.locator('[data-slot="restam-da-unidade"]')).toContainText("Restam");
});

test("TC-010 · o obrigatório vazio diz o erro abaixo do campo, até ser preenchido", async ({
  page,
}) => {
  await abrirOLancamento(page);
  await page.locator('[data-slot="gravar-lancamento"]').click();
  const falta = page.locator('[data-slot="campo-faltando"]').first();
  await expect(falta).toContainText("Preencha «Disciplina» para lançar.");
  await expect(page.locator("#dsa-disciplina")).toHaveAttribute("aria-invalid", "true");
  /* Continua lá depois de o balão do navegador já ter sumido (o critério do TC-010). */
  await page.waitForTimeout(3000);
  await expect(falta).toBeVisible();
  await escolherDisciplina(page, SEMEADO.codDisciplina);
  await expect(
    page.locator('[data-slot="campo-faltando"]').filter({ hasText: "Disciplina" }),
  ).toHaveCount(0);
});

/*
 * TC-011 (volta 1 do portão): o diálogo cabe na largura em todo tipo de lançamento, com e sem disciplina escolhida, em
 * 1366 e em 390. O critério é o do reteste: `scrollWidth ≤ clientWidth` do diálogo.
 */
for (const largura of [1366, 390] as const) {
  test(`TC-011 · o diálogo de lançamento cabe na largura (${largura} px)`, async ({ page }) => {
    /* Entra em 1366 (em 390 o menu principal fica recolhido, e a entrada espera por ele) e só então estreita. */
    await abrirOLancamento(page);
    await page.setViewportSize({ width: largura, height: largura > 500 ? 768 : 844 });
    const dialogo = page.locator('[data-slot="dialog-content"]').first();
    const excesso = () => dialogo.evaluate((d) => d.scrollWidth - d.clientWidth);
    const tipos = page.locator('[role="group"][aria-label="O que lançar"] button');
    const quantos = await tipos.count();
    expect(quantos).toBeGreaterThan(3);
    for (let i = 0; i < quantos; i++) {
      const nome = (await tipos.nth(i).innerText()).trim();
      await tipos.nth(i).click();
      expect(await excesso(), `${nome}, sem disciplina`).toBeLessThanOrEqual(0);
      const disciplina = page.locator("#dsa-disciplina");
      if (await disciplina.isVisible()) {
        const valores = await disciplina
          .locator("option")
          .evaluateAll((os) => os.map((o) => (o as HTMLOptionElement).value).filter(Boolean));
        if (valores[0]) {
          await disciplina.selectOption(valores[0]);
          expect(await excesso(), `${nome}, com disciplina`).toBeLessThanOrEqual(0);
        }
      }
    }
    /*
     * Reteste 2: a disciplina escolhida ANTES, na Aula, preenche «Responsável / Palestrante» com o instrutor, e ao
     * trocar para AEC, TAD, TR ou Apoio o `fieldset` dele (`min-width: min-content`) passava 8 px da borda em 390.
     * ⚠️ Na semente os nomes são curtos; o caso que discrimina (a última disciplina da CAHO 2026) foi medido na cópia.
     */
    for (let i = 0; i < quantos; i++) {
      await tipos.nth(0).click();
      const disciplina = page.locator("#dsa-disciplina");
      const valores = await disciplina
        .locator("option")
        .evaluateAll((os) => os.map((o) => (o as HTMLOptionElement).value).filter(Boolean));
      const ultima = valores.at(-1);
      if (!ultima) continue;
      await disciplina.selectOption(ultima);
      const nome = (await tipos.nth(i).innerText()).trim();
      await tipos.nth(i).click();
      expect(await excesso(), `${nome}, com a disciplina escolhida antes`).toBeLessThanOrEqual(0);
    }
  });
}

/*
 * TC-022 e TC-027 (volta 1 do portão): na lista de turmas, o selo do DSA da semana só aparece na turma EM ANDAMENTO —
 * a concluída não ganha «Não publicada» —, e a tabela cabe em 1366 px com a coluna Saldo inteira.
 */
test.describe("a lista de turmas", () => {
  let CURSOS: CursosSemeados | undefined;
  test.beforeAll(async () => {
    CURSOS = await semearCursos(PROCESSO + 40, EMAIL);
  });
  test.afterAll(async () => {
    await limparCursos(CURSOS);
  });

  const linhaDa = (page: Page, codigo: string) =>
    page.locator('[data-slot="lista-de-turmas"] tbody tr').filter({ hasText: codigo });

  test("TC-022 · a turma concluída não tem selo do DSA; a ativa tem", async ({ page }) => {
    await irAListaDeTurmas(page, EMAIL);
    const concluida = linhaDa(page, CURSOS!.turmaJanelaCedo);
    const ativa = linhaDa(page, CURSOS!.turmaAtivaComTerminoPassado);
    await expect(concluida.locator('[data-slot="dsa-da-linha"]')).toHaveCount(1);
    await expect(concluida.locator('[data-slot="selo-dsa-da-linha"]')).toHaveCount(0);
    await expect(ativa.locator('[data-slot="selo-dsa-da-linha"]')).toHaveCount(1);
  });

  test("TC-027 · em 1366 a tabela não passa da tela e a coluna Saldo sai inteira", async ({
    page,
  }) => {
    /* O caso que discrimina: o nome de curso mais longo do cadastro real tem 97 caracteres (medido na cópia do remoto). */
    const { error } = await banco()
      .from("cursos")
      .update({
        nome_curso:
          "ESTÁGIO DE QUALIFICAÇÃO EM PROCESSAMENTO DE DADOS HIDROGRÁFICOS MULTIFEIXE MODALIDADE À DISTÂNCIA",
      })
      .eq("codigo", CURSOS!.porClassificacao.regular);
    expect(error).toBeNull();
    await page.setViewportSize({ width: 1366, height: 768 });
    await irAListaDeTurmas(page, EMAIL);
    const tabela = page.locator('[data-slot="lista-de-turmas"] table').first();
    const medida = await tabela.evaluate((t) => {
      const caixa = t.parentElement as HTMLElement;
      const saldo = [...t.querySelectorAll("th")].find((th) => /Saldo/.test(th.textContent ?? ""));
      return {
        excesso: caixa.scrollWidth - caixa.clientWidth,
        pagina: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        colunas:
          [...t.querySelectorAll("thead th")]
            .map(
              (th) =>
                `${(th.textContent ?? "").trim().slice(0, 10)}=${Math.round(th.getBoundingClientRect().width)}`,
            )
            .join(" ") +
          " | caixa=" +
          Math.round(caixa.getBoundingClientRect().width) +
          " passam: " +
          [...caixa.querySelectorAll("*")]
            .filter(
              (e) => e.getBoundingClientRect().right > caixa.getBoundingClientRect().right + 1,
            )
            .slice(0, 4)
            .map(
              (e) =>
                `${e.tagName}.${e.getAttribute("data-slot") ?? ""}:${Math.round(e.getBoundingClientRect().right)}`,
            )
            .join(","),
        saldoDentro: saldo
          ? saldo.getBoundingClientRect().right <= caixa.getBoundingClientRect().right + 1
          : false,
      };
    });
    expect({ ...medida, colunas: undefined }, medida.colunas).toEqual({
      excesso: 0,
      pagina: 0,
      saldoDentro: true,
      colunas: undefined,
    });
  });
});

/*
 * TC-004 (volta 1 do portão): `/print/dsa` aberto pelo endereço com a leitura falhando NÃO imprime PRÉVIA com 0 aulas — o
 * papel diz que não conseguiu ler. A falha é provocada como no reteste do crítico: uma transação no banco local trava
 * `turma_disciplina_unidade` (lida pelo papel nas «atribuições por UE») até a consulta passar do `statement_timeout`.
 */
test("TC-004 · o papel com a leitura falhando não sai: diz que não leu", async ({ page }) => {
  test.setTimeout(90_000);
  await irAFichaDaTurma(page, EMAIL, SEMEADO.turmaComRelogio);
  const trava = spawn(
    "docker",
    [
      "exec",
      "supabase_db_ciaara-11-v2-1",
      "psql",
      "-U",
      "postgres",
      "-c",
      "begin; lock table public.turma_disciplina_unidade in access exclusive mode; select pg_sleep(14); commit;",
    ],
    { stdio: "ignore" },
  );
  const fim = new Promise<void>((ok) => trava.on("exit", () => ok()));
  try {
    await page.waitForTimeout(1500);
    await page.goto(
      `/print/dsa?turma=${encodeURIComponent(SEMEADO.turmaComRelogio)}&semana=${SEMANA}&ano=${ANO}`,
      { timeout: 60_000 },
    );
    await expect(page.locator('[data-slot="papel-nao-lido"]')).toContainText(
      "Não foi possível montar o papel desta semana agora",
    );
    await expect(page.locator('[data-slot="dsa-impresso"]')).toHaveCount(0);
  } finally {
    await fim;
  }
  /* Sem a trava, o papel volta. */
  await page.reload();
  await expect(page.locator('[data-slot="papel-nao-lido"]')).toHaveCount(0);
});
