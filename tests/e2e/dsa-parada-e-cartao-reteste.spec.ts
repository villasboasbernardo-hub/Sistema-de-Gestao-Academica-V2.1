/**
 * Spec 040, 1ª volta do portão (TC-019 a TC-022 e TC-024): o pé do cartão do DSA, o *Desfazer* do Calendário e a OM sem nome.
 *
 * ⚠️ `goto` só no login. ⚠️ **VALE EM BASE USADA**: a turma, a conta e os textos são deste processo; a semana 25 pode vir
 *    publicada de uma rodada anterior (a trilha é imutável), e o percurso abre uma alteração, como a pessoa faria.
 */
import { expect, test, type Locator, type Page } from "@playwright/test";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { dataComDiaDaSemana } from "@/lib/formato/data";

import { apagarConta, chaveLocal, criarConta, emailDeTeste, entrar } from "./conta-de-teste";
import { limparDsa, semearDsa, type DsaSemeado } from "./dsa-de-teste";
import { irAFichaDaTurma } from "./navegar-turmas";
import { escolherAno } from "./paineis";
import {
  abrirRecolhido,
  destravarASemana,
  irParaASemanaDoDia,
  publicarASemana,
} from "./percurso-do-dsa";

const ANO = 2026;
/* ⚠️ UMA SEMANA POR CASO: o rascunho que um deixa impediria o outro de publicar, e a semana publicada esconde o *Desfazer*. */
const DO_CARTAO = { semana: 25, segunda: "2026-06-15" } as const;
const DA_TRAVA = { semana: 26, segunda: "2026-06-22", terca: "2026-06-23" } as const;
const SEGUNDA_NUNCA_PUBLICADA = "2026-06-29";
const TELAS = [
  { width: 1366, height: 768 },
  { width: 375, height: 812 },
] as const;

let ENCARREGADO = "";
let S: DsaSemeado;
let MARCA = "";
let turmaId = "";
let turmaArquivadaId = "";

let servico: SupabaseClient | undefined;
const banco = (): SupabaseClient =>
  (servico ??= createClient(chaveLocal("API_URL"), chaveLocal("SECRET_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
  }));

async function idDaTurma(codigo: string): Promise<string> {
  const { data, error } = await banco().from("turmas").select("id").eq("codigo", codigo).single();
  if (error) throw new Error(error.message);
  return (data as { id: string }).id;
}

/** A parada, semeada como `pararDia` a grava. */
async function semearParada(turma: string, data: string, sufixo: string): Promise<string> {
  const { data: lp } = await banco()
    .from("config_listas")
    .select("id")
    .eq("lista", "tipos_parada")
    .eq("valor", "LP")
    .single();
  const codigo = `DPA-B24-${MARCA}-${sufixo}`;
  const { error } = await banco()
    .from("dias_parados")
    .insert({
      codigo,
      turma_id: turma,
      data,
      tipo_parada_id: (lp as { id: string }).id,
      motivo: `Pagamento ${sufixo} ${MARCA}`,
      prevista: true,
    });
  if (error) throw new Error(`falha ao semear a parada: ${error.message}`);
  return codigo;
}

async function arquivamento(acao: "arquivar" | "desarquivar"): Promise<void> {
  const { error } = await banco()
    .from("turma_arquivamentos")
    .insert({ turma_id: turmaArquivadaId, acao, observacao: "amostra" });
  if (error) throw new Error(error.message);
}

test.beforeAll(async ({}, info) => {
  const p = info.workerIndex;
  MARCA = `rt-p${p}-${Date.now().toString(36)}`;
  ENCARREGADO = emailDeTeste("reteste-b24", p);
  await criarConta(ENCARREGADO, `USR-RB24-${p}`, "encarregado_administracao_academica", "geral");
  S = await semearDsa(p, ENCARREGADO);
  turmaId = await idDaTurma(S.turmaComRelogio);
  turmaArquivadaId = await idDaTurma(S.turmaSemRelogio);
});

test.afterAll(async () => {
  await limparDsa(S);
  await apagarConta(ENCARREGADO);
});

async function abrirASemana(
  page: Page,
  da: { readonly semana: number; readonly segunda: string },
): Promise<void> {
  await irAFichaDaTurma(page, ENCARREGADO, S.turmaComRelogio);
  await page.locator('[data-slot="abrir-o-dsa"]').click();
  await irParaASemanaDoDia(page, da.segunda, da.semana, ANO);
  await destravarASemana(page);
  await expect(page.locator('[data-slot="grade-alocacao"]')).toBeVisible();
}

const celula = (page: Page, ta: number, dia: string) =>
  page.locator(
    `[data-slot="grade-alocacao"] td[aria-label$="· ${ta} · ${dataComDiaDaSemana(dia)}"]`,
  );

async function abrirOCalendario(page: Page): Promise<void> {
  await entrar(page, ENCARREGADO, "/inicio");
  await page
    .getByRole("navigation", { name: "Navegação principal" })
    .getByRole("link", { name: "Atividades", exact: true })
    .click();
  await page.locator('[data-aba="calendario"]').click();
  await expect(page.locator('[data-slot="calendario"]')).toBeVisible();
  await escolherAno(page, ANO);
}

/**
 * TC-019, na borda de cima e na de baixo da rolagem: quanto sobra entre o pé e a borda do diálogo, e quanto o pé cobre do que vem
 * antes dele com tudo rolado.
 */
async function medirOPe(dialogo: Locator) {
  return dialogo.evaluate((d) => {
    const pe = d.querySelector<HTMLElement>('[data-slot="pe-do-cartao"]')!;
    const borda = parseFloat(getComputedStyle(d).borderBottomWidth);
    const sobra = () =>
      d.getBoundingClientRect().bottom - borda - pe.getBoundingClientRect().bottom;
    d.scrollTop = 0;
    const sobraEmCima = sobra();
    d.scrollTop = d.scrollHeight;
    const sobraEmbaixo = sobra();
    const fundos = [...pe.parentElement!.querySelectorAll("input, select, textarea, button, p")]
      .filter((e) => !pe.contains(e) && e.getClientRects().length > 0)
      .filter((e) => !e.closest('.sr-only, [aria-hidden="true"]'))
      .map((e) => e.getBoundingClientRect().bottom);
    return {
      sobra: Math.round(Math.max(Math.abs(sobraEmCima), Math.abs(sobraEmbaixo))),
      coberto: Math.max(0, Math.round(Math.max(...fundos) - pe.getBoundingClientRect().top)),
      campos: fundos.length,
    };
  });
}

async function conferirOPe(page: Page, dialogo: Locator, qual: string): Promise<void> {
  for (const tela of TELAS) {
    await page.setViewportSize(tela);
    const { sobra, coberto, campos } = await medirOPe(dialogo);
    expect(campos, `${qual}: nenhum campo medido`).toBeGreaterThan(0);
    expect({ sobra, coberto }, `${qual} em ${tela.width} px`).toEqual({ sobra: 0, coberto: 0 });
  }
}

/** Gravado sem aviso, o cartão fecha sozinho; com aviso, espera a pessoa fechar. */
async function fecharDepoisDeGravar(page: Page, avisos: string, fechar: string): Promise<void> {
  const dialogo = page.getByRole("dialog");
  const comAviso = async () => (await page.locator(`[data-slot="${avisos}"]`).count()) > 0;
  await expect.poll(async () => (await dialogo.count()) === 0 || (await comAviso())).toBe(true);
  if (await comAviso()) await page.locator(`[data-slot="${fechar}"]`).click();
  await expect(dialogo).toHaveCount(0);
}

test("TC-019 e TC-022 · o pé rente e sem cobrir campo, ao criar e ao editar; a OM sem o nome é recusada no campo", async ({
  page,
}) => {
  test.setTimeout(240_000);
  await abrirASemana(page, DO_CARTAO);
  await celula(page, 2, DO_CARTAO.segunda).click();
  const dialogo = page.getByRole("dialog");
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
  for (const tipo of tipos) {
    await dialogo.locator(`[data-tipo="${tipo}"]`).click();
    await conferirOPe(page, dialogo, `criar ${tipo}`);
    if ((await dialogo.locator('[data-slot="mais-opcoes"]').count()) > 0) {
      await abrirRecolhido(page);
      await conferirOPe(page, dialogo, `criar ${tipo}, com «Mais opções»`);
    }
  }
  await page.setViewportSize(TELAS[0]);

  /* TC-022: só a OM → recusada, com a frase no campo, e nada gravado. */
  await dialogo.locator('[data-tipo="AEC"]').click();
  const subtipo = page.locator("#dsa-subtipo");
  await subtipo.selectOption({ label: "Palestra" });
  const descricao = `Palestra do reteste ${MARCA}`;
  await page.locator("#dsa-descricao").fill(descricao);
  await page.locator("#dsa-tempos").fill("1");
  await abrirRecolhido(page, "nome-livre-recolhido");
  await page.locator("#dsa-responsavel-om").fill("DHN");
  await page.locator('[data-slot="gravar-lancamento"]').click();
  const FRASE = "A OM é do responsável de fora: escreva o nome junto.";
  await expect(dialogo.locator('[data-slot="recusa-no-campo"]')).toHaveText(FRASE);
  const gravada = async () =>
    (
      await banco()
        .from("atividades_nao_letivas")
        .select("responsavel_externo, responsavel_externo_om")
        .eq("turma_id", turmaId)
        .eq("descricao", descricao)
        .eq("status", "ativo")
    ).data;
  expect(await gravada()).toEqual([]);

  /* A célula ocupada troca de nome acessível: a 2ª linha da segunda-feira, pela posição. */
  const ocupada = page.locator('[data-slot="grade-alocacao"] td[data-celula="1:0"]');

  /* Sem a OM, grava; e o cartão de EDIÇÃO tem o mesmo pé e a mesma recusa. */
  await page.locator("#dsa-responsavel-om").fill("");
  await page.locator('[data-slot="gravar-lancamento"]').click();
  await expect.poll(gravada).toEqual([{ responsavel_externo: null, responsavel_externo_om: null }]);
  await fecharDepoisDeGravar(page, "avisos-do-lancamento", "fechar-formulario");
  /* A grade se atualiza DEPOIS de o cartão fechar: clicar antes abriria o cartão de lançar. */
  await expect(ocupada).not.toHaveAttribute("data-tom", "livre");
  await ocupada.click();
  await expect(dialogo.locator('[data-slot="acoes-do-cartao"]')).toBeVisible();
  await conferirOPe(page, dialogo, "editar AEC");
  await page.setViewportSize(TELAS[0]);
  await abrirRecolhido(page, "nome-livre-recolhido");
  await page.locator("#dsa-editar-responsavel-om").fill("DHN");
  await page.locator('[data-slot="gravar-edicao"]').click();
  await expect(dialogo.locator('[data-slot="recusa-da-acao"]')).toHaveText(FRASE);
  expect(await gravada()).toEqual([{ responsavel_externo: null, responsavel_externo_om: null }]);

  /* Com o nome, as duas gravam; apagado o nome, a OM sai com ele — a regra de antes. */
  await page.locator("#dsa-editar-responsavel-externo").fill("Palestrante de fora");
  await page.locator('[data-slot="gravar-edicao"]').click();
  await expect
    .poll(gravada)
    .toEqual([{ responsavel_externo: "Palestrante de fora", responsavel_externo_om: "DHN" }]);
  await fecharDepoisDeGravar(page, "avisos-da-acao", "fechar-cartao");
  await expect(ocupada).toContainText("Palestrante de fora");
  await ocupada.click();
  await page.locator("#dsa-editar-responsavel-externo").fill("");
  await page.locator('[data-slot="gravar-edicao"]').click();
  await expect.poll(gravada).toEqual([{ responsavel_externo: null, responsavel_externo_om: null }]);
});

test("TC-020 · a parada de semana publicada não se desfaz pelo Calendário; com alteração aberta, sim", async ({
  page,
  context,
}) => {
  test.setTimeout(240_000);
  const codigo = await semearParada(turmaId, DA_TRAVA.terca, "publicada");
  const situacao = async () =>
    (await banco().from("dias_parados").select("status").eq("codigo", codigo).single()).data;
  const botao = (p: Page) =>
    p.locator(`[data-linha="${codigo}"] [data-slot="desfazer-parada-da-turma"]`);
  const confirmar = (p: Page) =>
    p.locator('[data-slot="dialogo-confirmacao"]').getByRole("button", { name: "Desfazer" });

  await abrirASemana(page, DA_TRAVA);

  /* O Calendário aberto ANTES de publicar ainda mostra o botão: quem recusa é o servidor. */
  const calendario = await context.newPage();
  await abrirOCalendario(calendario);
  await expect(botao(calendario)).toBeVisible();
  await publicarASemana(page);
  await botao(calendario).click();
  await confirmar(calendario).click();
  const resposta = calendario.locator('[data-slot="resposta-do-calendario"]');
  await expect(resposta).toContainText("Esta semana do DSA está publicada.");
  await expect(resposta).toContainText("use «Fazer alteração» no DSA da turma");
  expect(await situacao()).toEqual({ status: "ativo" });

  /* Aberto depois: a linha está lá, sem o botão. */
  await abrirOCalendario(calendario);
  await expect(calendario.locator(`[data-linha="${codigo}"]`)).toBeVisible();
  await expect(botao(calendario)).toHaveCount(0);

  /* Com a alteração aberta, o botão volta e desfaz — a mesma trava do «Parar dia». */
  await destravarASemana(page);
  await abrirOCalendario(calendario);
  await botao(calendario).click();
  await confirmar(calendario).click();
  await expect(resposta).toHaveText("Licença desfeita: o dia está liberado.");
  expect(await situacao()).toEqual({ status: "inativo" });
});

test("TC-021 e TC-024 · sem Desfazer na arquivada, o nome traz a turma, e só a tabela rola em 375 px", async ({
  page,
}) => {
  test.setTimeout(180_000);
  const daAtiva = await semearParada(turmaId, SEGUNDA_NUNCA_PUBLICADA, "ativa");
  const daArquivada = await semearParada(turmaArquivadaId, SEGUNDA_NUNCA_PUBLICADA, "arquivada");
  await arquivamento("arquivar");
  try {
    await abrirOCalendario(page);
    await expect(page.locator(`[data-linha="${daArquivada}"]`)).toBeVisible();
    await expect(
      page.locator(`[data-linha="${daArquivada}"] [data-slot="desfazer-parada-da-turma"]`),
    ).toHaveCount(0);
    await expect(
      page.locator(`[data-linha="${daAtiva}"]`).getByRole("button", {
        name: `Desfazer a licença de 29/06/2026 da turma ${S.turmaComRelogio}`,
        exact: true,
      }),
    ).toBeVisible();

    await page.setViewportSize({ width: 375, height: 812 });
    const medida = await page.evaluate(() => {
      const raiz = document.documentElement;
      const tabela = document.querySelector('[data-slot="tabela-do-calendario"]')!;
      const caixa = tabela.parentElement!;
      return {
        pagina: raiz.scrollWidth - raiz.clientWidth,
        tabela: caixa.scrollWidth - caixa.clientWidth,
      };
    });
    expect(medida.tabela, "a tabela cabe inteira: o caso não mede nada").toBeGreaterThan(0);
    expect(medida.pagina, "a página rola para o lado").toBeLessThanOrEqual(0);
  } finally {
    await arquivamento("desarquivar");
  }
});
