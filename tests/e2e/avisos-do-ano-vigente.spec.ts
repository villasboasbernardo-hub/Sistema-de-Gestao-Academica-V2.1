/**
 * Bloco 30 (spec 046, item 10) — por clique: o que começa em breve vem no topo, aberto; os módulos nascem fechados, com a
 * contagem à vista; e a turma de ano anterior não avisa.
 *
 * ⚠️ A DATA É A DE HOJE: a turma nova começa daqui a 10 dias, e o ano dela é o dessa data — em dezembro, é o ano que vem.
 */
import { expect, test } from "@playwright/test";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { hojeNaCiaara } from "@/lib/formato/ano-corrente";

import { apagarConta, chaveLocal, criarConta, emailDeTeste, entrar } from "./conta-de-teste";

let cliente: SupabaseClient | undefined;
const admin = (): SupabaseClient =>
  (cliente ??= createClient(chaveLocal("API_URL"), chaveLocal("SECRET_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
  }));

const HOJE = hojeNaCiaara();
const emDias = (n: number) =>
  new Date(Date.parse(`${HOJE}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

let EMAIL = "";
let CURSO_ID = "";
let NOVA = "";
let ANTIGA = "";

async function apagarTurmas(): Promise<void> {
  if (!CURSO_ID) return;
  const { data } = await admin().from("turmas").select("id").eq("curso_id", CURSO_ID);
  for (const { id } of (data ?? []) as { id: string }[]) {
    await admin().from("turma_disciplina").delete().eq("turma_id", id);
    await admin().from("turmas").delete().eq("id", id);
  }
}

async function criarTurma(inicio: string, termino: string, status: string): Promise<string> {
  const { data, error } = await admin()
    .from("turmas")
    .insert({
      curso_id: CURSO_ID,
      ano_letivo: Number(inicio.slice(0, 4)),
      status,
      modalidade: "presencial",
      data_inicio: inicio,
      data_termino: termino,
    })
    .select("codigo")
    .single();
  if (error) throw new Error(`falha ao semear a turma: ${error.message}`);
  return (data as { codigo: string }).codigo;
}

test.beforeAll(async ({}, info) => {
  const p = info.workerIndex;
  EMAIL = emailDeTeste("avisos-ano", p);
  await criarConta(EMAIL, `USR-AVA-${p}`);
  const codigo = `AVA-E2E${p}`;
  const { data: existe } = await admin()
    .from("cursos")
    .select("id")
    .eq("codigo", codigo)
    .maybeSingle();
  CURSO_ID = (existe?.id as string | undefined) ?? "";
  if (!CURSO_ID) {
    const { data, error } = await admin()
      .rpc("criar_curso_com_regime", {
        p_curso: {
          codigo,
          nome_curso: `Curso ${codigo} de avisos`,
          classificacao: "regular",
          modalidade: "presencial",
          duracao_dias: 200,
        },
        p_regime: {
          regime_tempos: 8,
          ta_duracao_min: 45,
          limite_diario_ead_horas: null,
          intervalo_manha_min: 10,
          intervalo_tarde_min: 10,
          hora_inicio_manha: "07:30",
          hora_inicio_tarde: "13:30",
          vigente_de: "2020-01-01",
        },
      })
      .single();
    if (error) throw new Error(`falha ao semear o curso: ${error.message}`);
    CURSO_ID = (data as { id: string }).id;
    const { error: erroDisciplina } = await admin()
      .from("disciplinas")
      .insert({
        codigo: `DIS-${codigo}`,
        curso_id: CURSO_ID,
        cod_disciplina: "AVA-01",
        nome_disciplina: "Disciplina dos avisos",
        carga_horaria_tempos: 10,
      });
    if (erroDisciplina) throw new Error(`falha ao semear a disciplina: ${erroDisciplina.message}`);
  }
  await apagarTurmas();
  const anoPassado = Number(HOJE.slice(0, 4)) - 1;
  NOVA = await criarTurma(emDias(10), emDias(110), "planejada");
  ANTIGA = await criarTurma(`${anoPassado}-03-02`, `${anoPassado}-11-30`, "ativa");
});

test.afterAll(async () => {
  await apagarTurmas();
  await apagarConta(EMAIL);
});

test("o que começa em breve está no topo, aberto; os módulos abrem com um clique; a turma antiga não avisa", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await entrar(page, EMAIL, "/inicio");
  await page.locator('[data-slot="sininho-de-avisos"]').click();
  const pagina = page.locator('[data-slot="pagina-de-avisos"]');
  await expect(pagina).toBeVisible();

  const quadros = pagina.locator("details[data-modulo]");
  await expect(quadros.first()).toHaveAttribute("data-modulo", "prioritarios");
  const daNova = pagina.locator(`[data-aviso="turmas:comeca_em_breve:${NOVA}"]`);
  await expect(daNova).toBeVisible();
  await expect(daNova).toContainText("começa em 10 dias");
  await expect(daNova).toContainText("1 disciplina ainda sem instrutor");

  const modulo = quadros.nth(1);
  await expect(modulo.locator('[data-slot="contagem-do-modulo"]')).toBeVisible();
  await expect(modulo.locator("[data-aviso]").first()).toBeHidden();
  await modulo.locator("summary").click();
  await expect(modulo.locator("[data-aviso]").first()).toBeVisible();

  await expect(pagina.locator("[data-aviso]").filter({ hasText: ANTIGA })).toHaveCount(0);

  await daNova.getByRole("link").click();
  await expect.poll(() => decodeURIComponent(new URL(page.url()).pathname)).toContain(NOVA);
});
