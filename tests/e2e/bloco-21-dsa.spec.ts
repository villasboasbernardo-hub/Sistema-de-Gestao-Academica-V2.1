/**
 * Bloco 21 (spec 037) — o formulário de lançamento do DSA, por clique: TC-012 (a ordem da lista mista de disciplinas),
 * TC-008 (a UE não troca «Quantos tempos») e TC-010 (o erro abaixo do campo obrigatório, até ele ser preenchido).
 *
 * ⚠️ As duas disciplinas em algarismo romano desta amostra nascem no curso da semente e saem por EXCLUSÃO LÓGICA no fim
 *    (`status = inativo`): ativas, elas entrariam na lista de disciplinas dos outros arquivos. Na rodada seguinte, são
 *    reativadas pelo código (a amostra é idempotente, regra 9.1).
 */
import { expect, test, type Page } from "@playwright/test";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { apagarConta, chaveLocal, criarConta, emailDeTeste } from "./conta-de-teste";
import { ANO, limparDsa, SEGUNDA, SEMANA, semearDsa, type DsaSemeado } from "./dsa-de-teste";
import { irAFichaDaTurma } from "./navegar-turmas";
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
