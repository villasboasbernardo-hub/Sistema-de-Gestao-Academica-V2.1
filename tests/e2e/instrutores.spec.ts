/**
 * O cadastro de instrutores, pelo percurso de quem usa (spec 006, quickstart passos 5, 6 e 7).
 *
 * ⚠️ **AS ASSERÇÕES SÃO SOBRE O QUE O BANCO GUARDOU, E NÃO SÓ SOBRE A TELA.** Uma recusa que só
 * mostra a mensagem e grava a linha mesmo assim passaria num teste que olhasse a tela. Por isso os
 * casos conferem, pela `service_role`, o que ficou gravado — e só para conferir, nunca para agir.
 *
 * ⚠️ **CÓDIGOS E NOMES ÚNICOS POR PROCESSO.** Dois processos semeando o mesmo valor colidem na
 * unicidade, e a falha parece defeito do schema quando é corrida do teste.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { expect, test, type Page } from "@playwright/test";

import { abrirAvisosPeloSininho, avisoDaChave, avisosDoSujeito } from "./avisos";
import { prenderAlertaDeFaixa } from "./alerta-de-faixa-de-teste";
import { apagarConta, chaveLocal, criarConta, emailDeTeste, entrar } from "./conta-de-teste";
import { abrirPainel, escolherAno } from "./paineis";
import { mudarSituacaoDoCurso, semearCursoInativavel } from "./curso-de-teste";
import { anoCorrente } from "@/lib/formato/ano-corrente";

import { abrirPainelDeFiltros } from "./filtros";
import { abrirEdicaoDoInstrutor, voltarAFichaDoInstrutor } from "./navegar-instrutores";
import {
  limparInstrutores,
  semearInstrutores,
  type AmostraDeInstrutores,
  semanasAVencerDaAmostra,
} from "./instrutores-de-teste";

let cliente: SupabaseClient | undefined;
const servico = (): SupabaseClient =>
  (cliente ??= createClient(chaveLocal("API_URL"), chaveLocal("SECRET_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
  }));

let EMAIL_ADMIN = "";
let PROCESSO = 0;
const omDoProcesso = () => `OM-PERCURSO-${PROCESSO}`;

test.beforeAll(async ({}, info) => {
  PROCESSO = info.workerIndex;
  EMAIL_ADMIN = emailDeTeste("instrutores-admin", PROCESSO);
  await servico().from("instrutores").delete().eq("om", omDoProcesso());
  await criarConta(EMAIL_ADMIN, `USR-INS-ADM-${PROCESSO}`);
});

test.afterAll(async () => {
  await servico().from("instrutores").delete().eq("om", omDoProcesso());
  await apagarConta(EMAIL_ADMIN);
});

/** Escolhe na lista dos cadastros; o que ela não tem vai por «Outra» (spec 044, itens 12 e 13). */
async function escolherOuOutra(page: Page, campo: "om" | "esp_hab_obs", valor: string) {
  const lista = page.locator(`select[name="${campo}"]`);
  if ((await lista.locator(`option[value="${valor}"]`).count()) > 0) {
    await lista.selectOption(valor);
    return;
  }
  await lista.selectOption({ label: "Outra" });
  const outra = page.locator(`[name="${campo}_outra"]`);
  if (campo === "om") await outra.fill(valor);
  else await outra.selectOption(valor);
}

/** Preenche os cinco obrigatórios. */
async function preencherObrigatorios(
  page: Page,
  valores: { nome: string; om: string; especialidade?: string },
) {
  await page.locator('select[name="posto_graduacao"]').selectOption("CT");
  await escolherOuOutra(page, "esp_hab_obs", valores.especialidade ?? "EF");
  await page.locator('input[name="nome_completo"]').fill(valores.nome);
  await page.locator('select[name="categoria"]').selectOption("Militar da ativa");
  await escolherOuOutra(page, "om", valores.om);
}

/** Salva pelo caminho que a tela exige: o botão abre a confirmação, e confirmar envia. */
async function cadastrar(page: Page) {
  await page.getByRole("button", { name: "Cadastrar instrutor", exact: true }).click();
  const dialogo = page.getByRole("alertdialog");
  await expect(dialogo, "salvar não pediu confirmação (FR-011)").toBeVisible();
  await dialogo.getByRole("button", { name: "Cadastrar", exact: true }).click();
}

test.describe("`RN-ANT-01` · a listagem está no menu", () => {
  test("Instrutores é alcançado pelo menu, sem digitar URL, e deixou de dizer 'em breve'", async ({
    page,
  }) => {
    await entrar(page, EMAIL_ADMIN, "/inicio");
    await page
      .getByRole("navigation", { name: "Navegação principal" })
      .getByRole("link", { name: /Instrutores/ })
      .click();
    await expect.poll(() => new URL(page.url()).pathname).toBe("/instrutores");
    await expect(page.getByRole("heading", { name: "Instrutores", level: 1 })).toBeVisible();
  });
});

test.describe("`RN-INST-03` · o cadastro não aceita ficar pela metade", () => {
  test("nome só com espaços é recusado, a mensagem diz qual campo, e nada é gravado", async ({
    page,
  }) => {
    await entrar(page, EMAIL_ADMIN, "/instrutores/novo");
    await preencherObrigatorios(page, { nome: "   ", om: omDoProcesso() });
    await cadastrar(page);

    await expect(
      page.locator('[data-slot="formulario-de-instrutor"]').getByRole("alert"),
    ).toHaveText("Informe o nome completo.");

    const { count } = await servico()
      .from("instrutores")
      .select("id", { count: "exact", head: true })
      .eq("om", omDoProcesso());
    expect(count, "a recusa mostrou a mensagem e gravou a linha mesmo assim").toBe(0);
  });

  test("cadastro completo abre a ficha, com código inteiro gerado pelo sistema", async ({
    page,
  }) => {
    const nome = `Instrutor De Percurso ${PROCESSO}`;
    await entrar(page, EMAIL_ADMIN, "/instrutores/novo");
    await preencherObrigatorios(page, { nome, om: omDoProcesso() });
    await cadastrar(page);

    await expect
      .poll(() => new URL(page.url()).pathname, { timeout: 15_000 })
      .toMatch(/^\/instrutores\/\d+$/);
    await expect(page.locator('[data-slot="codigo-do-instrutor"]')).toContainText(/Código \d+/);
    // `FR-014` · instrutor sem lançamento no ano: a view não tem linha, e a ficha mostra zero — não "—".
    await expect(page.locator('[data-slot="carga-ministrada"]')).toHaveText("0 TA");

    const { data } = await servico()
      .from("instrutores")
      .select("codigo, nome_completo, criado_por")
      .eq("om", omDoProcesso())
      .single();
    expect(data?.codigo).toMatch(/^\d+$/);
    expect(data?.nome_completo).toBe(nome);
    expect(data?.criado_por, "a autoria não veio da sessão (FR-029)").not.toBeNull();
  });
});

test.describe("`RN-INST-03` delimitado · especialidade de militar em cadastro novo", () => {
  const om = () => `${omDoProcesso()}-ESP`;

  test.afterAll(async () => {
    await servico().from("instrutores").delete().eq("om", om());
  });

  test("militar novo sem especialidade é recusado, com a mensagem própria, e nada é gravado", async ({
    page,
  }) => {
    await entrar(page, EMAIL_ADMIN, "/instrutores/novo");
    await preencherObrigatorios(page, {
      nome: `Militar Sem Especialidade ${PROCESSO}`,
      om: om(),
      especialidade: "",
    });
    await cadastrar(page);

    await expect(
      page.locator('[data-slot="formulario-de-instrutor"]').getByRole("alert"),
    ).toHaveText("Informe a especialidade/habilitação: ela é obrigatória no cadastro de militar.");
    /* A recusa não apaga o que foi preenchido (spec 043). */
    await expect(page.locator('select[name="categoria"]')).toHaveValue("Militar da ativa");
    await expect(page.locator('input[name="nome_completo"]')).toHaveValue(
      `Militar Sem Especialidade ${PROCESSO}`,
    );
    const { count } = await servico()
      .from("instrutores")
      .select("id", { count: "exact", head: true })
      .eq("om", om());
    expect(count, "o militar sem especialidade foi gravado").toBe(0);
  });
});

/** Confirma uma ação de situação pelo caminho que a tela exige: botão, diálogo, confirmar. */
async function confirmarSituacao(page: Page, botao: string, confirmar: string) {
  await page.getByRole("button", { name: botao, exact: true }).click();
  const dialogo = page.getByRole("alertdialog");
  await expect(dialogo).toBeVisible();
  await dialogo.getByRole("button", { name: confirmar, exact: true }).click();
}

test.describe("`RN-INST-02` · desativar preserva o passado (quickstart, passo 6)", () => {
  let amostra: AmostraDeInstrutores;

  test.beforeAll(async () => {
    amostra = await semearInstrutores(PROCESSO, "D");
  });

  test.afterAll(async () => {
    await limparInstrutores(PROCESSO, "D");
  });

  const grade = (page: Page) => page.getByRole("grid", { name: "Instrutores" });
  const selo = (page: Page) => page.locator('header [data-slot="badge-status"]');

  test("desativado some da listagem padrão, aparece em inativos, mantém aula e vínculo, e reativar devolve", async ({
    page,
  }) => {
    const nome = amostra.nomes.comAula;
    const codigo = amostra.codigos.comAula;

    await entrar(page, EMAIL_ADMIN, `/instrutores?om=${amostra.om}`);
    await expect(grade(page), "controle: o ativo aparece na listagem padrão").toContainText(nome);

    await page.goto(`/instrutores/${codigo}`);
    await confirmarSituacao(page, "Desativar instrutor", "Desativar");
    await expect(selo(page)).toHaveText("inativo");

    await page.goto(`/instrutores?om=${amostra.om}`);
    await expect(grade(page)).toBeVisible();
    await expect(grade(page), "o desativado continua na listagem padrão").not.toContainText(nome);

    await page.goto(`/instrutores?om=${amostra.om}&situacao=inativo`);
    await expect(grade(page), "o desativado sumiu também dos inativos").toContainText(nome);

    // O histórico: a aula continua apontando para ele, com o nome, e a habilitação continua ativa.
    const { data: instrutor } = await servico()
      .from("instrutores")
      .select("id, nome_completo, status")
      .eq("codigo", codigo)
      .single();
    expect(instrutor?.status).toBe("inativo");
    expect(instrutor?.nome_completo).toBe(nome);
    const { data: aulas } = await servico()
      .from("registros_aula")
      .select("codigo")
      .eq("instrutor_id", instrutor?.id as string);
    expect(aulas ?? [], "a desativação mexeu na aula já lançada").toHaveLength(1);
    const { data: vinculos } = await servico()
      .from("instrutor_disciplina")
      .select("status")
      .eq("instrutor_id", instrutor?.id as string);
    expect(vinculos, "a desativação desfez a habilitação").toEqual([{ status: "ativo" }]);

    await page.goto(`/instrutores/${codigo}`);
    await confirmarSituacao(page, "Reativar instrutor", "Reativar");
    await expect(selo(page)).toHaveText("ativo");

    await page.goto(`/instrutores?om=${amostra.om}`);
    await expect(grade(page), "reativar não devolveu à listagem padrão").toContainText(nome);
  });

  /**
   * ⚠️ **ESTE CASO FOI REESCRITO EM 03/10/2026, e a causa é a tela de usuários ter mudado.** Ele
   * conferia o vínculo e a situação **na LISTA** `/admin/usuarios`, por posição de célula
   * (`td` de índice 4) e por `data-slot="instrutor-vinculado"`. Na reprovação da conferência do PR 2,
   * Bernardo tirou da lista as colunas de vínculo, situação e escopo: elas passaram para a **página da
   * conta**.
   *
   * ⚠️ **O QUE O CASO PROVA NÃO MUDOU UMA LINHA — só o lugar de olhar.** A pergunta continua sendo a
   * do `FR-010.1`: *desativar o docente desativa a conta?* **Não**, e são dois cadastros com ciclos de
   * vida diferentes. ⚠️ **A asserção que mais importa é a do BANCO**, no fim: ela não depende de tela
   * nenhuma, e é ela que pegaria a cascata se um dia alguém a escrevesse.
   *
   * ⚠️ **E A ASSERÇÃO POR POSIÇÃO DE CÉLULA SAIU DE PROPÓSITO.** `td` de índice 4 era frágil ao
   * desenho: bastava inserir uma coluna antes para ela medir outra coisa **sem reprovar**. A etiqueta
   * *Desativada* é texto, e texto não muda de lugar quando a tabela muda.
   */
  test("desativar o instrutor não desativa a conta — e a conta segue sem a etiqueta `Desativada`", async ({
    page,
  }) => {
    await entrar(page, EMAIL_ADMIN, `/instrutores/${amostra.codigos.vinculado}`);
    await confirmarSituacao(page, "Desativar instrutor", "Desativar");
    await expect(selo(page)).toHaveText("inativo");

    await page.goto("/admin/usuarios");
    const linha = page.locator("tr", { hasText: amostra.emailDaContaVinculada });
    await expect(linha, "a conta foi desativada em cascata").not.toContainText("Desativada");

    /*
     * ⚠️ **AQUI HAVIA UMA ASSERÇÃO SOBRE O VÍNCULO NA PÁGINA DA CONTA, E ELA FOI REMOVIDA EM
     *    03/10/2026.** Na rodada anterior ela tinha mudado de lugar — da lista para a página —, e
     *    agora Bernardo tirou o campo da **tela inteira**: *"O vínculo de instrutor sai da tela
     *    (nenhuma policy o lê)."*
     * ⚠️ **NADA DO QUE ESTE CASO PROVA DEPENDIA DELA.** A pergunta do `FR-010.1` é se desativar o
     *    docente desativa a conta, e quem responde é a asserção do BANCO, abaixo — a que não depende
     *    de tela nenhuma. A asserção de tela que resta é a da etiqueta, que é a observável.
     * ⚠️ **E A COLUNA DO BANCO CONTINUA LÁ**: `usuarios.instrutor_id` não foi tocado, e
     *    `app.impedimentos_de_exclusao_do_instrutor` segue usando-o para impedir que se apague um
     *    docente com conta ligada.
     */

    const { data: conta } = await servico()
      .from("usuarios")
      .select("status")
      .eq("email", amostra.emailDaContaVinculada)
      .single();
    expect(conta?.status, "desativar o instrutor desativou a conta (FR-010.1)").toBe("ativo");
  });
});

test.describe("`FR-025` a `FR-028` · a tela pelo percurso de quem usa (quickstart, passo 5)", () => {
  let amostra: AmostraDeInstrutores;
  /** Um civil ativo FORA da OM da amostra, com o mesmo marcador no nome: o que prova o E lógico. */
  const codigoDeFora = () => `${amostra.marcador}-fora`;

  test.beforeAll(async () => {
    amostra = await semearInstrutores(PROCESSO, "P");
    await servico().from("instrutores").delete().eq("codigo", codigoDeFora());
    const { error } = await servico()
      .from("instrutores")
      .insert({
        codigo: codigoDeFora(),
        posto_graduacao: "CT",
        esp_hab_obs: "-",
        nome_completo: `Fora Da Om ${amostra.marcador}`,
        categoria: "Civil",
        om: `${amostra.om}-OUTRA`,
        status: "ativo",
      });
    if (error) throw new Error(`falha ao semear o instrutor de fora: ${error.message}`);
  });

  test.afterAll(async () => {
    // ⚠️ Semeadura que falhou no meio deixa `amostra` indefinida; limpar ainda precisa acontecer.
    if (amostra) await servico().from("instrutores").delete().eq("codigo", codigoDeFora());
    await limparInstrutores(PROCESSO, "P");
  });

  const grade = (page: Page) => page.getByRole("grid", { name: "Instrutores" });
  const contagem = (page: Page) => page.locator('[data-slot="contagem-de-instrutores"]');
  const parametro = (page: Page, nome: string) => new URL(page.url()).searchParams.get(nome);

  async function escolher(page: Page, campo: string, opcao: string) {
    // O filtro nasce recolhido (spec 016, item 1.4): abre só se estiver fechado.
    await abrirPainelDeFiltros(page);
    await page.getByRole("combobox", { name: campo, exact: true }).click();
    await page.getByRole("option", { name: opcao, exact: true }).click();
  }

  test("OM na URL muda a contagem, categoria opera sobre o resultado, e o link reproduz a tela", async ({
    page,
    context,
  }) => {
    await entrar(page, EMAIL_ADMIN, `/instrutores?busca=${amostra.marcador.toLowerCase()}`);
    // 10 ativos da amostra (o inativo fica de fora) + o civil de outra OM.
    await expect(contagem(page)).toContainText("11 instrutor(es)");

    await escolher(page, "OM", amostra.om);
    await expect.poll(() => parametro(page, "om")).toBe(amostra.om);
    await expect(contagem(page), "o filtro foi para a URL e o número ficou velho").toContainText(
      "10 instrutor(es)",
    );

    await escolher(page, "Categoria", "Civil");
    await expect.poll(() => parametro(page, "categoria")).toBe("Civil");
    await expect(
      contagem(page),
      "a categoria não operou sobre o resultado da OM: o civil de outra OM entrou",
    ).toContainText("2 instrutor(es)");
    await expect(grade(page)).toContainText(amostra.nomes.sc);
    await expect(grade(page)).toContainText(amostra.nomes.scns);
    await expect(grade(page)).not.toContainText(`Fora Da Om ${amostra.marcador}`);

    const outraAba = await context.newPage();
    await outraAba.goto(page.url());
    await expect(contagem(outraAba), "o link em aba nova não reproduziu o recorte").toContainText(
      "2 instrutor(es)",
    );
    await expect(grade(outraAba)).toContainText(amostra.nomes.scns);
    await outraAba.close();
  });

  test("os filtros de 15/09/2026: círculo, habilitado, selecionado, curso e capacitação nenhuma", async ({
    page,
  }) => {
    /*
     * A amostra deste processo, com o marcador na busca: 10 ativos e o civil de outra OM.
     *   · Oficiais: CMG, os dois CT, o CC, a 1ºTen, o CF e o de fora (CT) = 7;
     *   · habilitados: o CT mais antigo e o da aula = 2;
     *   · selecionado E não habilitado: só a 1ºTen = 1 — o caso real da v2.0;
     *   · curso da amostra: habilitados ∪ selecionados = CT mais antigo, o da aula e a 1ºTen = 3;
     *   · capacitação vazia: SC, SCNS, o de posto desconhecido, o CC, a 1ºTen, o SO e o de fora = 7.
     */
    const base = `/instrutores?busca=${amostra.marcador.toLowerCase()}`;
    await entrar(page, EMAIL_ADMIN, base);
    await expect(contagem(page)).toContainText("11 instrutor(es)");

    await escolher(page, "Círculo hierárquico", "Oficiais");
    await expect.poll(() => parametro(page, "circulo")).toBe("oficiais");
    await expect(contagem(page)).toContainText("7 instrutor(es)");

    await page.goto(base);
    await escolher(page, "Habilitado", "Sim");
    await expect.poll(() => parametro(page, "habilitado")).toBe("sim");
    await expect(contagem(page)).toContainText("2 instrutor(es)");

    await page.goto(`${base}&selecionado=sim&habilitado=nao`);
    await expect(contagem(page), "selecionado sem habilitação sumiu").toContainText(
      "1 instrutor(es)",
    );
    await expect(grade(page)).toContainText(amostra.nomes.selecionadoSemHabilitacao);

    /*
     * ⚠️ D-40 INVERTIDA (conferência final de 25/10/2026): o filtro Curso é o HABILITADO (sem ano) OU o DESIGNADO em
     *    turma do curso no ano escolhido — o CT mais antigo (os dois), o da aula (habilitado) e a 1ºTen (designada na
     *    turma do ano corrente) = 3; com «Selecionado: Sim», que segue o ano, só os dois designados.
     */
    await page.goto(`${base}&curso=CUR-${amostra.marcador}`);
    await expect(contagem(page), "curso não casou habilitado OU designado no ano").toContainText(
      "3 instrutor(es)",
    );
    await page.goto(`${base}&curso=CUR-${amostra.marcador}&selecionado=sim`);
    await expect(contagem(page), "combinado, não ficou só o designado").toContainText(
      "2 instrutor(es)",
    );

    await page.goto(`${base}&capacitacao=nenhuma`);
    await expect(contagem(page)).toContainText("7 instrutor(es)");
  });

  test("oito letras na busca geram no máximo uma entrada de histórico", async ({ page }) => {
    await entrar(page, EMAIL_ADMIN, `/instrutores?om=${amostra.om}`);
    await expect(grade(page)).toBeVisible();
    const antes = await page.evaluate(() => window.history.length);

    await abrirPainelDeFiltros(page);
    const campo = page.getByLabel("Buscar por nome");
    await campo.click();
    for (const letra of "zacarias") await campo.press(letra);
    await expect.poll(() => parametro(page, "busca"), { timeout: 5_000 }).toBe("zacarias");

    const passos = (await page.evaluate(() => window.history.length)) - antes;
    expect(passos, `oito letras produziram ${passos} passos de histórico`).toBeLessThanOrEqual(1);
    await expect(grade(page)).toContainText(amostra.nomes.cmg);
  });

  test("a ficha abre por código, e código inexistente diz 'não há', não 'você não vê'", async ({
    page,
  }) => {
    await entrar(page, EMAIL_ADMIN, `/instrutores?om=${amostra.om}`);
    await grade(page).getByText(amostra.nomes.scns).click();
    await expect
      .poll(() => new URL(page.url()).pathname)
      .toBe(`/instrutores/${amostra.codigos.scns}`);
    expect(page.url(), "a URL da ficha expôs um uuid").not.toMatch(
      /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i,
    );

    await page.goto("/instrutores/CODIGO-QUE-NAO-EXISTE");
    const vazio = page.locator('[data-slot="estado-vazio"]');
    await expect(vazio).toHaveAttribute("data-motivo", "sem-dado");
    await expect(vazio).toContainText("não é falta de acesso");
  });

  test("o SELECIONADO tem ano: de 2026 para 2027, a seleção zera nos cartões, no gráfico, no filtro e na ficha", async ({
    page,
  }) => {
    /*
     * Conferência do PR #90 (Bernardo Villas Boas, 24/10/2026): «habilitado não tem ano (disciplina marcada na
     * ficha); SELECIONADO tem ano = instrutor designado para disciplina em turma cujo ano é o escolhido». A amostra
     * designa o CT mais antigo e a 1ºTen numa turma do ano corrente, e ninguém no seguinte. O ponto de partida é o
     * recorte da OM da amostra; a troca de ano é pelo seletor, por clique.
     */
    const ANO = anoCorrente();
    await entrar(page, EMAIL_ADMIN, `/instrutores?om=${amostra.om}`);
    await expect(grade(page)).toBeVisible();
    await abrirPainel(page, "estatisticas");
    const taxa = page.locator('[data-slot="taxa-de-selecao"] [data-slot="card-kpi"]');
    const status = page.locator(
      '[data-chave="status-de-selecao"] [data-slot="rotulo-da-barra"] text',
    );
    await expect(taxa).toContainText(`Habilitados × selecionados em ${ANO}`);
    await expect(taxa).toContainText("2 × 2");
    await expect(status).toHaveText(["2", "2"]);

    await escolherAno(page, ANO + 1);
    await abrirPainel(page, "estatisticas");
    await expect(taxa).toContainText(`Habilitados × selecionados em ${ANO + 1}`);
    await expect(taxa, "o selecionado de 2026 continuou contando em 2027").toContainText("2 × 0");
    // O habilitado não tem ano: continua 2.
    await expect(status.first()).toHaveText("2");
    await expect(status).not.toHaveText(["2", "2"]);

    // O filtro «Selecionado» segue o mesmo ano: ninguém em 2027, os dois em 2026.
    await escolher(page, "Selecionado", "Sim");
    await expect.poll(() => parametro(page, "selecionado")).toBe("sim");
    await expect(contagem(page)).toContainText("0 instrutor(es)");
    await escolherAno(page, ANO);
    await expect(contagem(page)).toContainText("2 instrutor(es)");

    /*
     * A ficha, pela linha da lista, segue o ano escolhido. ⚠️ As atribuições dela são as do ano pela JANELA da
     * atribuição (D-38): no dado real, 112 de 112 têm o mesmo ano da turma (medido no remoto, 24/10/2026); a turma
     * desta amostra não tem datas, e por isso a ficha não lista a atribuição em ano nenhum.
     */
    await grade(page).locator(`a[href="/instrutores/${amostra.codigos.ctMaisAntigo}"]`).click();
    const carga = page.locator('[data-slot="carga-do-instrutor"]');
    await expect(carga).toContainText(`Carga horária de ${ANO}`, { timeout: 15_000 });
    await escolherAno(page, ANO + 1);
    await expect(carga).toContainText(`Carga horária de ${ANO + 1}`);
  });

  test("3 indicadores, 9 gráficos com posto em antiguidade, lista em antiguidade e sem edição em linha", async ({
    page,
  }) => {
    await entrar(page, EMAIL_ADMIN, `/instrutores?om=${amostra.om}`);
    await expect(grade(page)).toBeVisible();

    // FR-026.5 · as estatísticas nascem recolhidas, como na v2.0, e abrir não mexe na URL.
    await expect(page.locator('[data-slot="card-kpi"]')).toHaveCount(0);
    const urlAntes = page.url();
    // Spec 025 (RT-4): o ícone *Estatísticas* da barra, na linha de *Novo instrutor*.
    await abrirPainel(page, "estatisticas");
    expect(page.url(), "abrir as estatísticas foi para a URL — é estado efêmero").toBe(urlAntes);

    await expect(
      page.locator('[data-slot="indicadores-de-instrutores"] [data-slot="card-kpi"]'),
    ).toHaveCount(3);
    await expect(page.locator('[data-slot="grafico-de-instrutores"]')).toHaveCount(9);
    // Spec 022 (item 7): sem teto de fatias, a escolaridade vai para a pizza; spec 046 (item 2): a capacitação sai dela — quatro de barras, cinco de pizza.
    await expect(
      page.locator('[data-slot="grafico-de-instrutores"][data-forma="barras"]'),
    ).toHaveCount(4);
    await expect(
      page.locator('[data-slot="grafico-de-instrutores"][data-forma="pizza"]'),
    ).toHaveCount(5);

    // Toda barra traz o valor escrito; o status de seleção pinta as duas barras com cores diferentes.
    const status = page.locator('[data-chave="status-de-selecao"]');
    await expect(status.locator('[data-slot="rotulo-da-barra"] text')).toHaveText(["2", "2"]);
    const cores = await status
      .locator(".recharts-bar-rectangle path")
      .evaluateAll((els) => els.map((e) => e.getAttribute("fill")));
    expect(new Set(cores).size, "habilitados e selecionados saíram na mesma cor").toBe(2);
    expect(
      cores.every((c) => /^var\(--serie-\d\)$/.test(c ?? "")),
      "cor fora do token",
    ).toBe(true);

    // A pizza escreve o percentual, e o índice de capacitação soma o recorte.
    await expect(
      page.locator('[data-chave="indice-capacitacao"] [data-slot="grafico-pizza"]'),
    ).toContainText("%");
    await page.locator('[data-slot="abrir-estatisticas"]').click();
    await expect(page.locator('[data-slot="card-kpi"]')).toHaveCount(0);
    await abrirPainel(page, "estatisticas");

    const barrasDePosto = await page
      .locator('[data-slot="grafico-de-instrutores"][data-chave="posto-graduacao"]')
      .getAttribute("data-barras");
    expect(
      JSON.parse(barrasDePosto ?? "[]"),
      "as barras de posto não seguem a antiguidade",
    ).toEqual(["CMG", "CF", "CC", "CT", "1ºTen", "SO", "SC", "SCNS", "Outros"]);

    // FR-027.1 emendado · uma coluna "Instrutor", sem a de posto ao lado.
    const cabecalhos = await grade(page).locator("thead th").allInnerTexts();
    expect(cabecalhos.map((c) => c.split("\n")[0]?.trim())).toEqual([
      "Instrutor",
      "Categoria",
      "OM",
      "Regime",
      expect.stringMatching(/^CH \d{4} \(TA\)$/),
      /* Bloco 32: o Imprimir da ficha na linha (lista, papel, imprimir). */
      "Ações",
    ]);

    // A lista sem `ordem`: a amostra em antiguidade, com nomes que invertem a ordem alfabética.
    const texto = (await grade(page).innerText()).replace(/\s+/g, " ");
    const ordemEsperada = [
      amostra.nomes.cmg,
      amostra.nomes.comAula,
      amostra.nomes.semCapacitacao,
      amostra.nomes.ctMaisAntigo,
      amostra.nomes.ctMaisModerno,
      amostra.nomes.selecionadoSemHabilitacao,
      amostra.nomes.vinculado,
      amostra.nomes.scns,
      amostra.nomes.sc,
      amostra.nomes.foraDaEscala,
    ];
    const posicoes = ordemEsperada.map((nome) => texto.indexOf(nome));
    expect(
      posicoes.every((p) => p >= 0),
      "algum instrutor da amostra não apareceu",
    ).toBe(true);
    expect(posicoes, "a listagem não saiu em antiguidade").toEqual(
      [...posicoes].sort((a, b) => a - b),
    );

    // Spec 022 (Bloco 7): o quadro de avisos de cadastro saiu da listagem — está na página Avisos.
    await expect(page.locator('[data-slot="quadro-de-avisos"]')).toHaveCount(0);

    await expect(
      grade(page).locator('input, select, textarea, [contenteditable="true"]'),
      "a listagem ganhou edição em linha — a spec 038 da v2.0 a removeu",
    ).toHaveCount(0);
  });
});

/*
 * Spec 022 (Bloco 7, FR-004.4; A-2, que emenda o `RF-INSTR-09`): o quadro de avisos de qualidade de cadastro SAIU da
 * listagem — os avisos moram na página Avisos, pelo sininho, um por instrutor, cada um levando à ficha.
 */
test.describe("`FR-027` → spec 022 · os avisos de cadastro estão em Avisos, e levam à ficha", () => {
  let amostra: AmostraDeInstrutores;

  test.beforeAll(async () => {
    amostra = await semearInstrutores(PROCESSO, "Q");
  });

  test.afterAll(async () => {
    await limparInstrutores(PROCESSO, "Q");
  });

  test("a listagem não tem mais o quadro; em Avisos, cada instrutor sem NIP da amostra, com o link da ficha", async ({
    page,
  }) => {
    await entrar(page, EMAIL_ADMIN, `/instrutores?om=${amostra.om}`);
    // ⚠️ Prazo medido: com a base real e quatro processos, a listagem passa de 5 s (ver `abrirFicha`).
    // Spec 025 (RT-4): os filtros moram no painel do ícone *Filtros*, na barra.
    await expect(page.locator('[data-slot="abrir-filtros"]')).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.locator('[data-slot="quadro-de-avisos"]')).toHaveCount(0);

    await abrirAvisosPeloSininho(page);
    /*
     * ⚠️ O RECORTE É O DE ANTES: o quadro olhava a listagem, que abre em *Ativos* — e a ficha do inativo não mostra
     *    alerta (CHK019). O instrutor INATIVO da amostra é o caso que discrimina: ele não tem NIP e NÃO entra.
     */
    const { inativo, ...ativos } = amostra.codigos;
    const codigos = Object.values(ativos);
    for (const codigo of codigos) {
      await expect(avisoDaChave(page, `instrutores:sem-nip:${codigo}`)).toHaveCount(1);
      // A amostra tem todos os obrigatórios preenchidos: esse aviso não aparece.
      await expect(avisoDaChave(page, `instrutores:obrigatorio-pendente:${codigo}`)).toHaveCount(0);
    }
    await expect(avisoDaChave(page, `instrutores:sem-nip:${inativo}`)).toHaveCount(0);
    const primeiro = codigos[0] as string;
    await avisoDaChave(page, `instrutores:sem-nip:${primeiro}`).getByRole("link").click();
    await expect.poll(() => new URL(page.url()).pathname).toBe(`/instrutores/${primeiro}`);
  });
});

test.describe("Regra 4, exceção · exclusão permanente de instrutor sem histórico", () => {
  let amostra: AmostraDeInstrutores;
  const om = () => `${omDoProcesso()}-EXC`;

  test.beforeAll(async () => {
    amostra = await semearInstrutores(PROCESSO, "E");
  });

  test.afterAll(async () => {
    await servico().from("instrutores").delete().eq("om", om());
    await limparInstrutores(PROCESSO, "E");
  });

  test("cadastrar, excluir confirmando pelo código, e o instrutor some do banco", async ({
    page,
  }) => {
    await entrar(page, EMAIL_ADMIN, "/instrutores/novo");
    await preencherObrigatorios(page, { nome: `Cadastro Por Engano ${PROCESSO}`, om: om() });
    await cadastrar(page);
    await expect
      .poll(() => new URL(page.url()).pathname, { timeout: 15_000 })
      .toMatch(/^\/instrutores\/\d+$/);
    const codigo = new URL(page.url()).pathname.split("/").pop() as string;

    // ⚠️ Excluir e Desativar moram na barra do topo desde 17/10/2026 (spec 016, FR-010.2).
    const barra = page.locator('[data-slot="barra-de-acoes"]');
    await expect(barra).toBeVisible({ timeout: 15_000 });
    const excluir = barra.getByRole("button", { name: "Excluir instrutor", exact: true });
    await expect(excluir, "o botão de excluir não está ao lado de desativar").toBeEnabled();
    await expect(barra.getByRole("button", { name: "Desativar instrutor" })).toBeVisible();
    await excluir.click();

    const dialogo = page.getByRole("alertdialog");
    await expect(dialogo).toContainText("permanente e irreversível");
    const confirmar = dialogo.getByRole("button", { name: "Excluir permanentemente" });
    await expect(confirmar, "a confirmação liberou sem digitar o código").toBeDisabled();
    await dialogo.getByLabel(/Digite o código do instrutor/).fill(`${codigo}9`);
    await expect(confirmar, "a confirmação liberou com o código errado").toBeDisabled();
    await dialogo.getByLabel(/Digite o código do instrutor/).fill(codigo);
    await expect(confirmar).toBeEnabled();
    await confirmar.click();

    await expect.poll(() => new URL(page.url()).pathname, { timeout: 15_000 }).toBe("/instrutores");
    const { count } = await servico()
      .from("instrutores")
      .select("id", { count: "exact", head: true })
      .eq("codigo", codigo);
    expect(count, "o instrutor excluído continua no banco").toBe(0);
  });

  test("instrutor com histórico mostra o botão desabilitado, com o motivo escrito ao lado", async ({
    page,
  }) => {
    await entrar(page, EMAIL_ADMIN, `/instrutores/${amostra.codigos.comAula}`);
    const bloco = page.locator('[data-slot="excluir-instrutor"]');
    await expect(bloco).toBeVisible({ timeout: 15_000 });
    await expect(bloco.getByRole("button", { name: "Excluir instrutor" })).toBeDisabled();
    await expect(bloco.locator('[data-slot="motivo-de-nao-excluir"]')).toContainText(
      "aula lançada",
    );
    await expect(bloco.locator('[data-slot="motivo-de-nao-excluir"]')).toContainText(
      "só pode ser desativado",
    );
  });
});

test.describe("`FR-022` e `FR-011` · painel de disciplinas, confirmação e a posição de desativar", () => {
  let amostra: AmostraDeInstrutores;

  test.beforeAll(async () => {
    amostra = await semearInstrutores(PROCESSO, "H");
  });

  test.afterAll(async () => {
    await limparInstrutores(PROCESSO, "H");
    /* O segundo currículo do caso da spec 043; as disciplinas dele saíram na linha acima. */
    await servico().from("curriculos").delete().eq("codigo", `CRV-${amostra.marcador}-2`);
  });

  const vinculosDe = async (codigo: string) => {
    const { data: ins } = await servico()
      .from("instrutores")
      .select("id")
      .eq("codigo", codigo)
      .single();
    const { data } = await servico()
      .from("instrutor_disciplina")
      .select("codigo, status")
      .eq("instrutor_id", ins?.id as string);
    return data ?? [];
  };

  async function gravar(page: Page) {
    await page
      .locator('[data-slot="rodape-do-formulario"]')
      .getByRole("button", { name: "Gravar alterações", exact: true })
      .click();
    const dialogo = page.getByRole("alertdialog");
    await expect(dialogo, "gravar não pediu confirmação (FR-011)").toBeVisible();
    await dialogo.getByRole("button", { name: "Gravar", exact: true }).click();
    await expect(page.getByText("Alterações gravadas.")).toBeVisible({ timeout: 15_000 });
  }

  test("marcar grava o vínculo com código VIN, e desmarcar o inativa sem apagar", async ({
    page,
  }) => {
    const codigo = amostra.codigos.ctMaisModerno;
    const sigla = `CUR-${amostra.marcador}`;
    await entrar(page, EMAIL_ADMIN, `/instrutores/${codigo}`);
    await abrirEdicaoDoInstrutor(page);

    const painel = page.locator('[data-slot="painel-de-disciplinas"]');
    await painel.getByLabel("Buscar disciplina ou sigla do curso").fill(sigla);
    const caixa = painel.getByRole("region", { name: sigla, exact: true }).getByRole("checkbox");
    await expect(caixa).toHaveCount(1);
    await caixa.check();
    await gravar(page);

    const depoisDeMarcar = await vinculosDe(codigo);
    expect(depoisDeMarcar).toHaveLength(1);
    expect(depoisDeMarcar[0]?.status).toBe("ativo");
    expect(depoisDeMarcar[0]?.codigo, "o vínculo novo não recebeu VIN-NNNNNN").toMatch(
      /^VIN-\d{6}$/,
    );

    // A leitura das habilitações é da FICHA (spec 025, D-35: a edição mora em página própria).
    await voltarAFichaDoInstrutor(page);
    await page.reload();
    await expect(page.locator('[data-slot="disciplinas-habilitadas"]')).toContainText(sigla);
    await abrirEdicaoDoInstrutor(page);
    await painel.getByLabel("Buscar disciplina ou sigla do curso").fill(sigla);
    await expect(
      painel.getByRole("region", { name: sigla, exact: true }).getByRole("checkbox"),
    ).toBeChecked();

    await painel.getByRole("region", { name: sigla, exact: true }).getByRole("checkbox").uncheck();
    await gravar(page);

    const depoisDeDesmarcar = await vinculosDe(codigo);
    expect(depoisDeDesmarcar, "desmarcar apagou o vínculo (RN-INST-05)").toHaveLength(1);
    expect(depoisDeDesmarcar[0]?.status).toBe("inativo");
  });

  test("spec 043 · a disciplina de dois currículos é UMA linha, e marcá-la habilita nos dois", async ({
    page,
  }) => {
    const codigo = amostra.codigos.cmg;
    const sigla = `CUR-${amostra.marcador}`;
    const banco = servico();
    const { data: original } = await banco
      .from("disciplinas")
      .select("id, curso_id, nome_disciplina")
      .eq("codigo", `DIS-${amostra.marcador}`)
      .single();
    const primeira = original as unknown as {
      id: string;
      curso_id: string;
      nome_disciplina: string;
    };
    /* O currículo 2, com o mesmo nome e o ponto final que o de 2027 traz. */
    const { data: curriculo, error: erroDoCurriculo } = await banco
      .from("curriculos")
      .insert({
        codigo: `CRV-${amostra.marcador}-2`,
        curso_id: primeira.curso_id,
        versao: 2,
        vigente_de: "2099-01-01",
        duracao_dias: 200,
      })
      .select("id")
      .single();
    expect(erroDoCurriculo, "o segundo currículo não foi semeado").toBeNull();
    const { error } = await banco.from("disciplinas").insert({
      codigo: `DIS-${amostra.marcador}-2`,
      curso_id: primeira.curso_id,
      curriculo_id: curriculo?.id as string,
      cod_disciplina: `${amostra.marcador}-2`,
      nome_disciplina: `${primeira.nome_disciplina}.`,
      carga_horaria_tempos: 30,
    });
    expect(error, "a disciplina do segundo currículo não foi semeada").toBeNull();

    await entrar(page, EMAIL_ADMIN, `/instrutores/${codigo}`);
    await abrirEdicaoDoInstrutor(page);
    const painel = page.locator('[data-slot="painel-de-disciplinas"]');
    await painel.getByLabel("Buscar disciplina ou sigla do curso").fill(sigla);
    const caixa = painel.getByRole("region", { name: sigla, exact: true }).getByRole("checkbox");
    await expect(caixa, "a disciplina se repetiu por currículo").toHaveCount(1);
    /* Spec 044, item 7: nem currículo nem vigência ao lado. */
    await expect(painel).not.toContainText(/currículo|vigência/i);
    await caixa.check();
    await gravar(page);
    expect((await vinculosDe(codigo)).map((v) => v.status)).toEqual(["ativo", "ativo"]);

    await voltarAFichaDoInstrutor(page);
    await page.reload();
    await expect(page.locator('[data-slot="disciplinas-habilitadas"] li')).toHaveCount(1);

    /* Habilitado só num dos currículos: a linha fica em parte, e gravar sem mexer nela não completa. */
    const { data: ins } = await banco
      .from("instrutores")
      .select("id")
      .eq("codigo", codigo)
      .single();
    await banco
      .from("instrutor_disciplina")
      .update({ status: "inativo" })
      .eq("instrutor_id", ins?.id as string)
      .eq("disciplina_id", primeira.id);
    const situacoes = async () => (await vinculosDe(codigo)).map((v) => v.status).sort();
    const reabrir = async () => {
      await page.reload();
      await painel.getByLabel("Buscar disciplina ou sigla do curso").fill(sigla);
    };
    await abrirEdicaoDoInstrutor(page);
    await reabrir();
    await expect(caixa).toHaveJSProperty("indeterminate", true);
    await gravar(page);
    expect(await situacoes(), "gravar sem mexer completou a habilitação").toEqual([
      "ativo",
      "inativo",
    ]);

    await reabrir();
    await caixa.click();
    await gravar(page);
    expect(await situacoes()).toEqual(["ativo", "ativo"]);

    await reabrir();
    await caixa.uncheck();
    await gravar(page);
    expect(await situacoes()).toEqual(["inativo", "inativo"]);
  });

  test("Enter num campo, ou na busca do painel, não grava sem confirmação", async ({ page }) => {
    const codigo = amostra.codigos.scns;
    await entrar(page, EMAIL_ADMIN, `/instrutores/${codigo}`);
    await abrirEdicaoDoInstrutor(page);

    const nomeDeGuerra = page.locator('input[name="nome_guerra"]');
    await nomeDeGuerra.fill("Zuleica");
    await nomeDeGuerra.press("Enter");
    await page
      .locator('[data-slot="painel-de-disciplinas"]')
      .getByLabel("Buscar disciplina ou sigla do curso")
      .press("Enter");

    await expect(page.getByRole("alertdialog")).toHaveCount(0);
    const { data } = await servico()
      .from("instrutores")
      .select("nome_guerra")
      .eq("codigo", codigo)
      .single();
    expect(data?.nome_guerra, "Enter gravou sem passar pelo diálogo do FR-011").toBeNull();
  });

  /*
   * ⚠️ **O CASO QUE DISCRIMINA DA SPEC 016 (FR-010.1)**: até 17/10/2026 a ficha abria com o formulário
   *    montado — 207 campos editáveis na do instrutor de código 15. Agora abre em leitura, com zero.
   */
  test("`FR-010` da spec 016 · da lista à ficha por clique: zero campos, e *Editar* abre e grava", async ({
    page,
  }) => {
    const codigo = amostra.codigos.cmg;
    await entrar(page, EMAIL_ADMIN, "/inicio");
    await page
      .getByRole("navigation", { name: "Navegação principal" })
      .getByRole("link", { name: "Instrutores", exact: true })
      .click();
    await expect.poll(() => new URL(page.url()).pathname).toBe("/instrutores");
    await abrirPainelDeFiltros(page);
    await page.getByLabel("Buscar por nome").fill(amostra.nomes.cmg);
    await page
      .getByRole("grid", { name: "Instrutores" })
      .getByText(amostra.nomes.cmg)
      .click({ timeout: 15_000 });
    await expect.poll(() => new URL(page.url()).pathname).toBe(`/instrutores/${codigo}`);

    const barra = page.locator('[data-slot="barra-de-acoes"]');
    await expect(barra.locator('[data-slot="abrir-edicao-do-instrutor"]')).toBeVisible({
      timeout: 15_000,
    });
    // O seletor de ano (RT-6) é escolha de VISTA, não campo do cadastro: fica fora da conta.
    await expect(
      page
        .locator("main")
        .locator(
          'input:visible, select:visible:not([data-slot="ano-do-painel-escolha"]), textarea:visible',
        ),
      "a ficha abriu com campo editável à vista",
    ).toHaveCount(0);

    await barra.locator('[data-slot="abrir-edicao-do-instrutor"]').click();
    await expect(page).toHaveURL(new RegExp(`/instrutores/${codigo}/editar`));
    await page.locator('input[name="nome_guerra"]').fill("Percurso");
    await gravar(page);
    const { data } = await servico()
      .from("instrutores")
      .select("nome_guerra")
      .eq("codigo", codigo)
      .single();
    expect(data?.nome_guerra).toBe("Percurso");
  });

  /*
   * ⚠️ **O DESENHO MUDOU EM 17/10/2026** (spec 016, FR-010.2; Q-13, Bernardo Villas Boas): este caso
   *    media *"desativar fica no fim da página, ao lado de gravar"* — a anotação de 15/09/2026 ao
   *    `FR-011`. Agora Desativar e Excluir moram na barra do topo, ao lado de Editar, e o rodapé do
   *    formulário só grava.
   */
  test("desativar fica na barra do topo, e o rodapé do formulário só grava", async ({ page }) => {
    await entrar(page, EMAIL_ADMIN, `/instrutores/${amostra.codigos.cmg}`);
    const barra = page.locator('[data-slot="barra-de-acoes"]');
    await expect(barra.getByRole("button", { name: "Desativar instrutor" })).toBeVisible({
      timeout: 15_000,
    });
    await expect(barra.locator('[data-slot="abrir-edicao-do-instrutor"]')).toBeVisible();

    await abrirEdicaoDoInstrutor(page);
    const rodape = page.locator('[data-slot="rodape-do-formulario"]');
    await expect(rodape.getByRole("button", { name: "Gravar alterações" })).toBeVisible();
    await expect(rodape.getByRole("button", { name: "Desativar instrutor" })).toHaveCount(0);
    await expect(rodape.getByRole("button", { name: "Excluir instrutor" })).toHaveCount(0);
  });
});

test.describe("`SC-006` · o alerta de faixa avisa, nomeia a semana e não bloqueia", () => {
  let amostra: AmostraDeInstrutores;

  test.beforeAll(async () => {
    amostra = await semearInstrutores(PROCESSO, "C", { comCargaPrevista: true });
  });

  /* Spec 044 (item 1): o alerta nasce desligado; estes casos o ligam, e um de cada vez. */
  let soltar: (() => Promise<void>) | undefined;
  test.beforeEach(async () => {
    soltar = await prenderAlertaDeFaixa(true);
  });
  test.afterEach(async () => {
    await soltar?.();
    soltar = undefined;
  });

  test.afterAll(async () => {
    await limparInstrutores(PROCESSO, "C");
  });

  /**
   * Entra direto na ficha e só devolve quando ela está desenhada.
   *
   * ⚠️ O PRAZO É MEDIDO, NÃO CHUTADO (15/09/2026, base real carregada): a ficha leva 1,5 a 2,4 s com um
   * processo e 4,2 a 5,1 s com quatro — o prazo padrão do `expect` é 5 s. Quem domina é
   * `vw_instrutor_carga_anual`, ~700 ms sob RLS por agregar todos os registros antes de filtrar o
   * instrutor. Esta suíte abre quatro fichas ao mesmo tempo, e sem a espera reprovava três de quatro
   * casos com a página ainda em "Carregando a ficha do instrutor…". A lentidão da view fica registrada
   * como achado, e não é corrigida aqui.
   */
  async function abrirFicha(page: Page, codigo: string) {
    await entrar(page, EMAIL_ADMIN, `/instrutores/${codigo}`);
    // ⚠️ Desde a spec 025 (D-35) o formulário mora em página própria; quem grava chama `abrirEdicaoDoInstrutor`.
    await expect(page.locator('[data-slot="codigo-do-instrutor"]')).toBeVisible({
      timeout: 15_000,
    });
  }

  /*
   * Spec 022 (Bloco 7, FR-004.4): os alertas da ficha SAÍRAM dela — moram na página Avisos, pelo sininho, calculados
   * pelas mesmas funções. O texto de cada semana é o mesmo de antes, no detalhe do aviso.
   * ⚠️ Spec 025 (Bloco 10, item 9, D-29; emenda a A-2 da spec 022): o da FAIXA voltou à ficha, em lilás, do ano
   *    escolhido — e continua em Avisos. O da capacitação continua só em Avisos.
   */
  const quantasSemanas = (n: number) => new RegExp(`(^|[^0-9])${n} semanas?, de `);
  const SEMANA_14H =
    /Semana \d+\/\d{4} \(\d{2}\/\d{2}\/\d{4} a \d{2}\/\d{2}\/\d{4}\): 14 h, acima da faixa de 8 a 12 h\./g;

  test("20h com 14 horas por semana alerta em Avisos nomeando as semanas, e gravar continua disponível", async ({
    page,
  }) => {
    await abrirFicha(page, amostra.codigos.ctMaisAntigo);
    const naFicha = page.locator('[data-slot="alerta-conformidade"]');
    await expect(naFicha).toHaveCount(1);
    await expect(naFicha).toHaveAttribute("data-tom", "conformidade");
    await expect(naFicha).toContainText(
      `Carga semanal prevista acima da faixa do regime em ${new Date().getFullYear()}`,
    );
    expect(((await naFicha.textContent()) ?? "").match(SEMANA_14H) ?? []).toHaveLength(
      semanasAVencerDaAmostra(4),
    );

    // FR-018 · o alerta não condiciona nada: desativar continua habilitado, e gravar também.
    await expect(
      page
        .locator('[data-slot="barra-de-acoes"]')
        .getByRole("button", { name: "Desativar instrutor" }),
    ).toBeEnabled();
    await abrirEdicaoDoInstrutor(page);
    const rodape = page.locator('[data-slot="rodape-do-formulario"]');
    await expect(rodape.getByRole("button", { name: "Gravar alterações" })).toBeEnabled();

    await abrirAvisosPeloSininho(page);
    const aviso = avisoDaChave(page, `instrutores:acima-da-faixa:${amostra.codigos.ctMaisAntigo}`);
    await expect(aviso).toContainText("Carga semanal prevista acima da faixa do regime");
    /* Bloco 30 (item 10): em Avisos, um resumo por instrutor, e a semana do ano que vem também conta (a ficha é por ano). */
    await expect(aviso).toContainText(quantasSemanas(4));
    await expect(aviso).toContainText(
      /Pico de 14 h na semana de \d{2}\/\d{2}\/\d{4}, para o máximo de 12 h\./,
    );
    await aviso.getByRole("link").click();
    await expect
      .poll(() => new URL(page.url()).pathname)
      .toBe(`/instrutores/${amostra.codigos.ctMaisAntigo}`);
  });

  test("spec 044 · o alerta nasce desligado; o Admin liga e desliga em Administração › Alertas, e o Operador só vê", async ({
    page,
  }) => {
    const codigo = amostra.codigos.ctMaisAntigo;
    await servico()
      .from("config_parametros")
      .delete()
      .eq("chave", "instrutores.alerta_de_faixa_semanal");

    const naFicha = page.locator('[data-slot="alerta-conformidade"]');
    const chave = `instrutores:acima-da-faixa:${codigo}`;
    const noResumo = () =>
      page.evaluate(async () => {
        const r = await fetch("/avisos/resumo");
        return ((await r.json()) as { chaves: string[] }).chaves;
      });
    await abrirFicha(page, codigo);
    /* Os 56 TA da janela de 14 h por semana e 15 da disciplina dividida: a carga existe, e mesmo assim não há alerta. */
    await expect(page.locator('[data-slot="carga-prevista"]')).toHaveText("71 TA");
    await expect(naFicha).toHaveCount(0);
    expect(await noResumo()).not.toContain(chave);

    const chaveDoAlerta = page.locator('[data-slot="interruptor-do-alerta"]');
    const abrirAlertas = async () => {
      await page
        .getByRole("navigation", { name: "Navegação principal" })
        .getByRole("link", { name: "Administração", exact: true })
        .click();
      await page
        .getByRole("navigation", { name: "Administração" })
        .getByRole("link", { name: "Alertas", exact: true })
        .click();
      await expect(page.locator('[data-slot="alerta-configuravel"]')).toBeVisible();
    };
    await abrirAlertas();
    await expect(chaveDoAlerta).toHaveAttribute("aria-checked", "false");
    await chaveDoAlerta.click();
    await expect(chaveDoAlerta).toHaveAttribute("aria-checked", "true");
    expect(await noResumo()).toContain(chave);

    await chaveDoAlerta.click();
    await expect(chaveDoAlerta).toHaveAttribute("aria-checked", "false");
    expect(await noResumo()).not.toContain(chave);
    const { data } = await servico()
      .from("config_parametros")
      .select("valor")
      .eq("chave", "instrutores.alerta_de_faixa_semanal");
    expect(data, "uma linha só, com o valor novo").toEqual([{ valor: "false" }]);

    const operador = emailDeTeste("instrutores-alerta-op", PROCESSO);
    await criarConta(operador, `USR-INS-ALO-${PROCESSO}`, "operador", "geral");
    try {
      await page.context().clearCookies();
      await entrar(page, operador, "/inicio");
      await abrirAlertas();
      await expect(page.locator('[data-slot="alerta-configuravel"]')).toContainText("Desligado");
      await expect(chaveDoAlerta).toHaveCount(0);
    } finally {
      await apagarConta(operador);
    }
  });

  test("`RN-INST-03` emendado · militar sem especialidade salva a própria ficha, e o campo segue nulo", async ({
    page,
  }) => {
    // O defeito dos 15 instrutores da base real: sem sufixo de especialidade, a ficha não salvava.
    const codigo = amostra.codigos.cmg;
    await servico().from("instrutores").update({ esp_hab_obs: null }).eq("codigo", codigo);

    await abrirFicha(page, codigo);
    await abrirEdicaoDoInstrutor(page);
    await expect(page.locator('select[name="esp_hab_obs"]')).toHaveValue("");
    await page
      .locator('[data-slot="rodape-do-formulario"]')
      .getByRole("button", { name: "Gravar alterações", exact: true })
      .click();
    await page
      .getByRole("alertdialog")
      .getByRole("button", { name: "Gravar", exact: true })
      .click();
    await expect(
      page.getByText("Alterações gravadas."),
      "a ficha sem especialidade continua sem salvar",
    ).toBeVisible({ timeout: 15_000 });

    const { data } = await servico()
      .from("instrutores")
      .select("esp_hab_obs, editado_em")
      .eq("codigo", codigo)
      .single();
    expect(data?.esp_hab_obs).toBeNull();
    expect(data?.editado_em, "a gravação não chegou ao banco").not.toBeNull();
  });

  test("spec 043 · escolaridade e especialidade se escolhem na lista; o valor antigo fica até alguém trocar", async ({
    page,
  }) => {
    const codigo = amostra.codigos.cmg;
    const gravado = async () => {
      const { data } = await servico()
        .from("instrutores")
        .select("esp_hab_obs, nivel_escolaridade")
        .eq("codigo", codigo)
        .single();
      return data;
    };
    const gravar = async () => {
      await page
        .locator('[data-slot="rodape-do-formulario"]')
        .getByRole("button", { name: "Gravar alterações", exact: true })
        .click();
      const dialogo = page.getByRole("alertdialog");
      await dialogo.getByRole("button", { name: "Gravar", exact: true }).click();
      await expect(dialogo).toHaveCount(0);
      await expect(page.getByText("Alterações gravadas.")).toBeVisible({ timeout: 15_000 });
    };
    await servico()
      .from("instrutores")
      .update({ esp_hab_obs: "(XX-YY)", nivel_escolaridade: null })
      .eq("codigo", codigo);

    await abrirFicha(page, codigo);
    await abrirEdicaoDoInstrutor(page);
    const especialidade = page.locator('select[name="esp_hab_obs"]');
    const escolaridade = page.locator('select[name="nivel_escolaridade"]');
    await expect(especialidade).toHaveValue("XX-YY");
    await expect(page.locator("#esp_hab_obs-aviso")).toContainText("não está no catálogo");

    /* `CA` muda de nome com o círculo, e trocar o posto não perde a especialidade escolhida. */
    const posto = page.locator('select[name="posto_graduacao"]');
    await especialidade.selectOption({ label: "Outra" });
    const ca = page.locator('select[name="esp_hab_obs_outra"] option[value="CA"]');
    await expect(ca).toHaveText("CA - Corpo da Armada");
    await posto.selectOption("SO");
    await expect(ca).toHaveText("CA - Caldeira");
    await especialidade.selectOption("XX-YY");
    await posto.selectOption("CMG");

    await escolaridade.selectOption("Mestrado");
    await gravar();
    expect(await gravado()).toEqual({ esp_hab_obs: "(XX-YY)", nivel_escolaridade: "Mestrado" });

    /* ⚠️ Depois de gravar, o campo tem de mostrar o gravado: se voltasse ao valor de antes, a gravação seguinte o desfaria. */
    await expect(escolaridade).toHaveValue("Mestrado");
    /* Spec 044, item 15: a reserva num campo próprio, e na sigla entre parênteses. O que veio de «Outra» fica na lista. */
    await especialidade.selectOption({ label: "Outra" });
    await page.locator('select[name="esp_hab_obs_outra"]').selectOption("IM");
    await page.locator('select[name="reserva"]').selectOption("RM1");
    await gravar();
    expect(await gravado()).toEqual({ esp_hab_obs: "(RM1-IM)", nivel_escolaridade: "Mestrado" });
    await expect(especialidade).toHaveValue("IM");
    await expect(page.locator("h1")).toContainText("CMG (RM1-IM)");
    await especialidade.selectOption("");
    await page.locator('select[name="reserva"]').selectOption("T");
    await gravar();
    expect(await gravado()).toEqual({ esp_hab_obs: "(T)", nivel_escolaridade: "Mestrado" });
    await expect(page.locator('select[name="reserva"]')).toHaveValue("T");
  });

  test("`FR-017` · docência há mais de um ano sem capacitação alerta, e quem tem capacitação não", async ({
    page,
  }) => {
    const titulo = "Docência há mais de um ano sem capacitação didática";
    await abrirFicha(page, amostra.codigos.semCapacitacao);
    // D-29 (spec 025): o da capacitação NÃO volta à ficha.
    await expect(page.getByText(titulo)).toHaveCount(0);
    await abrirEdicaoDoInstrutor(page);
    await expect(
      page
        .locator('[data-slot="rodape-do-formulario"]')
        .getByRole("button", { name: "Gravar alterações" }),
    ).toBeEnabled();

    await abrirAvisosPeloSininho(page);
    const alerta = avisoDaChave(
      page,
      `instrutores:sem-capacitacao:${amostra.codigos.semCapacitacao}`,
    );
    await expect(alerta).toContainText(titulo);
    await expect(alerta).toContainText(
      "Em docência no CIAARA desde 01/03/2021, sem capacitação didática registrada.",
    );
    await expect(
      avisoDaChave(page, `instrutores:sem-capacitacao:${amostra.codigos.comAula}`),
    ).toHaveCount(0);
  });

  test("CHK005 (RT-6) · a turma do ano conta no ano dela, e o alerta conta só as semanas que ainda não passaram", async ({
    page,
  }) => {
    /* Quatro semanas que já passaram e cinco a partir desta, 25 h em todas: acima da faixa de 8 a 12 h do 20h. */
    await abrirFicha(page, amostra.codigos.semCapacitacao);
    /*
     * ⚠️ RT-6 (conferência de 24/10/2026) substitui a T011 c: a turma da amostra é do ano CORRENTE, então a carga dela
     *    conta neste ano, embora a janela tenha começado no ano anterior — «o ano de qualquer informação ligada a turma
     *    é o ANO DA TURMA, nunca a data do registro ou a janela da atribuição». Antes, 0 TA.
     */
    await expect(page.locator('[data-slot="carga-prevista"]')).toHaveText("225 TA");

    await abrirAvisosPeloSininho(page);
    const alerta = avisoDaChave(
      page,
      `instrutores:acima-da-faixa:${amostra.codigos.semCapacitacao}`,
    );
    await expect(alerta).toContainText("Carga semanal prevista acima da faixa do regime");
    /* Spec 040 (item 2): «não mais ao que já passou» — conta da corrente em diante, e as quatro anteriores não. */
    await expect(alerta).toContainText(quantasSemanas(5));
    await expect(alerta).toContainText(/Pico de 25 h na semana de .*, para o máximo de 12 h\./);
  });

  test("CHK019 · a ficha de instrutor inativo não exibe alerta normativo", async ({ page }) => {
    // O sem capacitação alerta ativo (FR-017) e está acima da faixa (CHK005). Inativo, nenhum dos dois.
    const codigo = amostra.codigos.semCapacitacao;
    await servico().from("instrutores").update({ status: "inativo" }).eq("codigo", codigo);
    try {
      await abrirFicha(page, codigo);
      await expect(page.locator('header [data-slot="badge-status"]')).toContainText("inativo");
      await expect(page.locator('[data-slot="alerta-conformidade"]')).toHaveCount(0);
      // Spec 022: e a página Avisos não traz nada dele — só instrutor ativo entra (CHK019).
      await abrirAvisosPeloSininho(page);
      await expect(avisosDoSujeito(page, "instrutores", codigo)).toHaveCount(0);
    } finally {
      await servico().from("instrutores").update({ status: "ativo" }).eq("codigo", codigo);
    }
  });

  test("40h com 20 horas por semana está dentro da faixa, e não alerta", async ({ page }) => {
    await abrirFicha(page, amostra.codigos.ctMaisModerno);
    await expect(page.locator('[data-slot="carga-prevista"]')).toHaveText("80 TA");
    // D-29 (spec 025): na ficha, o alerta é só o de ACIMA da faixa.
    await expect(page.locator('[data-slot="alerta-conformidade"]')).toHaveCount(0);
    await abrirAvisosPeloSininho(page);
    await expect(
      avisoDaChave(page, `instrutores:acima-da-faixa:${amostra.codigos.ctMaisModerno}`),
    ).toHaveCount(0);
  });

  /*
   * ⚠️ SPEC 022 (Bloco 7), ITEM 11 — O CASO QUE DISCRIMINA. *"Aviso de carga horária SÓ quando a carga semanal está
   *    ACIMA da faixa (abaixo da faixa deixa de avisar)"* (Bernardo Villas Boas, 22/10/2026, mudança de regra
   *    autorizada nominalmente). O CMG (40h, faixa de 16 a 24 h) tem 4 h por semana: até ali ele AVISAVA ("abaixo da
   *    faixa"); agora não aparece em Avisos nem no resumo que o sininho conta — e o 20h com 14 h (acima) continua.
   */
  test("item 11 · 40h com 4 horas por semana está ABAIXO da faixa e não avisa — nem no sininho", async ({
    page,
  }) => {
    await abrirFicha(page, amostra.codigos.cmg);
    await expect(page.locator('[data-slot="carga-prevista"]')).toHaveText("16 TA");
    // D-29 (spec 025): na ficha, o alerta é só o de ACIMA da faixa.
    await expect(page.locator('[data-slot="alerta-conformidade"]')).toHaveCount(0);
    await abrirAvisosPeloSininho(page);
    // ⚠️ Só as chaves de FAIXA: o CMG da amostra também não tem NIP, e esse aviso (outro) continua.
    await expect(
      avisosDoSujeito(page, "instrutores", amostra.codigos.cmg).filter({ hasText: "faixa" }),
    ).toHaveCount(0);
    await expect(
      avisoDaChave(page, `instrutores:acima-da-faixa:${amostra.codigos.cmg}`),
    ).toHaveCount(0);
    // Controle positivo na mesma página: o de cima da faixa avisa.
    await expect(
      avisoDaChave(page, `instrutores:acima-da-faixa:${amostra.codigos.ctMaisAntigo}`),
    ).toHaveCount(1);
    // O sininho conta o resumo: nenhuma chave do CMG entra nele.
    const chaves = await page.evaluate(async () => {
      const r = await fetch("/avisos/resumo");
      return ((await r.json()) as { chaves: string[] }).chaves;
    });
    expect(
      chaves.filter((c) => c.includes("faixa") && c.endsWith(`:${amostra.codigos.cmg}`)),
    ).toEqual([]);
    expect(chaves).toContain(`instrutores:acima-da-faixa:${amostra.codigos.ctMaisAntigo}`);
  });
});

// =================================================================================================
// `FR-017.6`, `FR-017.9` e `FR-017.10` · curso inativo na tela de instrutores
// =================================================================================================
test.describe("`FR-017.6` · curso inativo não vaza para lista de escolha, e o histórico fica", () => {
  /*
   * ⚠️ O QUE ESTA PROVA MEDE, E POR QUE ELA NÃO EXISTIA ANTES. Até a migration 7 da spec 009,
   * `app.cursos_do_usuario()` filtrava `status = 'ativo'`, e disciplina de curso desativado
   * simplesmente NÃO CHEGAVA a esta tela — o alcance a escondia. A migration tirou esse filtro de
   * propósito (`FR-017.1`: desativar tira de OFERTA, não de VISTA), e cada consumidor passou a ser
   * responsável pelo próprio recorte. Sem as T061 a T064, o painel oferece uma disciplina que o
   * banco vai RECUSAR na gravação.
   *
   * ⚠️ E A DESATIVAÇÃO É POR SESSÃO AUTENTICADA DE ADMIN — nunca pela `service_role`, que não tem
   * perfil e cai em `situacao_sem_permissao` (achado A-4), nem pela Server Action `desativarCurso`,
   * que só nasce no PR 2 (A-4, achado 4 do analyze).
   */
  let amostra: AmostraDeInstrutores;
  let CURSO: Awaited<ReturnType<typeof semearCursoInativavel>>;

  test.beforeAll(async () => {
    amostra = await semearInstrutores(PROCESSO, "I");
    CURSO = await semearCursoInativavel(PROCESSO);
  });

  test.afterAll(async () => {
    /*
     * ⚠️ OS VÍNCULOS CRIADOS AQUI APONTAM PARA A DISCIPLINA DE **OUTRO** CURSO — o desta prova —, e
     * `limparInstrutores` só apaga os vínculos do curso da própria amostra. Sem esta linha o
     * instrutor fica preso pela FK, o `delete` dele não acontece, e a semeadura da execução seguinte
     * colide em `instrutores_codigo_key`. **Medido em 18/09/2026**: a reprovação apareceu no caso
     * seguinte, não neste, e a mensagem falava de chave duplicada — nada que aponte para
     * contaminação entre amostras.
     */
    await servico().from("instrutor_disciplina").delete().eq("disciplina_id", CURSO.disciplinaId);
    await limparInstrutores(PROCESSO, "I");
  });

  test.afterEach(async () => {
    await mudarSituacaoDoCurso(EMAIL_ADMIN, CURSO.codigo, "ativo");
  });

  /** O mesmo caminho de gravação do painel: rodapé, confirmação, e a resposta que vier. */
  async function gravarEsperando(page: Page, textoEsperado: string) {
    await page
      .locator('[data-slot="rodape-do-formulario"]')
      .getByRole("button", { name: "Gravar alterações", exact: true })
      .click();
    const dialogo = page.getByRole("alertdialog");
    await expect(dialogo, "gravar não pediu confirmação (FR-011)").toBeVisible();
    await dialogo.getByRole("button", { name: "Gravar", exact: true }).click();
    await expect(page.getByText(textoEsperado, { exact: false })).toBeVisible({ timeout: 15_000 });
  }

  /*
   * ⚠️ BLOCO 32 (FX-004): O CADASTRO NOVO FICOU CURTO e não tem mais o painel de disciplinas — ele mora na ficha, em
   *    *Editar instrutor*. A prova do `FR-017.6` para quem ainda não tem habilitação passou para lá, com as mesmas duas
   *    metades; e a página de cadastro passa a provar que o painel não está nela.
   */
  test("o painel de quem ainda não tem habilitação deixa de oferecer a disciplina do curso desativado", async ({
    page,
  }) => {
    await entrar(page, EMAIL_ADMIN, "/instrutores/novo");
    await expect(page.locator('[data-slot="formulario-de-instrutor"]')).toBeVisible();
    await expect(
      page.locator('[data-slot="painel-de-disciplinas"]'),
      "o cadastro novo voltou a ter o painel de disciplinas (Bloco 32: cadastro curto)",
    ).toHaveCount(0);

    // Metade 1: com o curso ATIVO, a disciplina É oferecida — sem isto, a metade 2 não prova nada.
    await entrar(page, EMAIL_ADMIN, `/instrutores/${amostra.codigos.ctMaisModerno}`);
    await abrirEdicaoDoInstrutor(page);
    const painelAtivo = page.locator('[data-slot="painel-de-disciplinas"]');
    await painelAtivo.getByLabel("Buscar disciplina ou sigla do curso").fill(CURSO.codigo);
    await expect(
      painelAtivo.getByRole("region", { name: CURSO.codigo, exact: true }).getByRole("checkbox"),
      "a amostra não serve: a disciplina não era oferecida nem com o curso ativo",
    ).toHaveCount(1);

    // Metade 2: desativado, some — e o veredito vira sobre a MESMA tela e a MESMA busca.
    await mudarSituacaoDoCurso(EMAIL_ADMIN, CURSO.codigo, "inativo");
    await page.reload();
    const painel = page.locator('[data-slot="painel-de-disciplinas"]');
    await painel.getByLabel("Buscar disciplina ou sigla do curso").fill(CURSO.codigo);
    await expect(
      painel.getByRole("region", { name: CURSO.codigo, exact: true }).getByRole("checkbox"),
      "o painel ofereceu disciplina de curso INATIVO (FR-017.6)",
    ).toHaveCount(0);
  });

  test("na FICHA, a opção some mas a habilitação existente continua exibida", async ({ page }) => {
    const codigoDoInstrutor = amostra.codigos.scns;

    // Habilita pelo caminho real, com o curso ainda ATIVO.
    await entrar(page, EMAIL_ADMIN, `/instrutores/${codigoDoInstrutor}`);
    await abrirEdicaoDoInstrutor(page);
    const painel = page.locator('[data-slot="painel-de-disciplinas"]');
    await painel.getByLabel("Buscar disciplina ou sigla do curso").fill(CURSO.codigo);
    await painel
      .getByRole("region", { name: CURSO.codigo, exact: true })
      .getByRole("checkbox")
      .check();
    await gravarEsperando(page, "Alterações gravadas.");

    await mudarSituacaoDoCurso(EMAIL_ADMIN, CURSO.codigo, "inativo");
    // A leitura das habilitações é da FICHA; a lista de escolha é da página de edição (spec 025, D-35).
    await voltarAFichaDoInstrutor(page);
    await page.reload();

    await expect(
      page.locator('[data-slot="disciplinas-habilitadas"]'),
      "a habilitação existente em curso inativo sumiu da ficha — isso apaga histórico (FR-017.6)",
    ).toContainText(CURSO.codigo);
    await abrirEdicaoDoInstrutor(page);

    const painelDepois = page.locator('[data-slot="painel-de-disciplinas"]');
    await painelDepois.getByLabel("Buscar disciplina ou sigla do curso").fill(CURSO.codigo);
    await expect(
      painelDepois.getByRole("region", { name: CURSO.codigo, exact: true }).getByRole("checkbox"),
      "a ficha ofereceu como opção uma disciplina de curso INATIVO (FR-017.6)",
    ).toHaveCount(0);
  });

  test("`FR-017.10` · o filtro por curso MOSTRA o inativo, depois dos ativos e marcado", async ({
    page,
  }) => {
    /*
     * ⚠️ AQUI O REQUISITO VAI NA DIREÇÃO CONTRÁRIA DAS DUAS PROVAS ACIMA, e por isso tem caso
     * próprio: filtrar instrutor por curso arquivado é consulta sobre HISTÓRICO, e escondê-lo
     * tornaria o passado inalcançável. O que se pede é que ele não se CONFUNDA com curso em oferta
     * — daí a posição no fim e a marca no rótulo.
     */
    await mudarSituacaoDoCurso(EMAIL_ADMIN, CURSO.codigo, "inativo");
    await entrar(page, EMAIL_ADMIN, "/instrutores");

    /*
     * ⚠️ O FILTRO É UM `Select` DO RADIX, NÃO UM `<select>` NATIVO — a primeira formulação deste
     * caso procurou `select[name="curso"] option`, casou ZERO elementos e reprovou dizendo que o
     * curso tinha sumido do filtro. Reprovação certa pelo motivo errado: a lista só existe no DOM
     * depois de ser aberta, e ela vem num portal, fora da árvore do gatilho.
     *
     * ⚠️ E O SELETOR É PELO `id`, não pelo papel com nome: `getByRole("combobox", { name: "Curso" })`
     * casa DOIS elementos — este e o de *"Classificação do curso"*, cujo nome CONTÉM "Curso". É o
     * achado 3 da fatia (b) do Épico 4 repetido, e ele falha em modo estrito, sem reexecutar.
     */
    await abrirPainelDeFiltros(page);
    await page.locator("#filtro-curso").click();
    const rotulos = await page.getByRole("option").allTextContents();

    const meu = rotulos.findIndex((r) => r.includes(CURSO.codigo));
    expect(meu, "o curso inativo sumiu do filtro — o histórico ficou inalcançável").toBeGreaterThan(
      -1,
    );
    expect(rotulos[meu], "o curso inativo não está marcado no filtro").toContain("inativo");

    const ultimoAtivo = rotulos.reduce(
      (maior, rotulo, i) => (rotulo !== "" && !rotulo.includes("inativo") ? i : maior),
      0,
    );
    expect(meu, "o curso inativo apareceu ANTES de algum ativo").toBeGreaterThan(ultimoAtivo);
  });

  test("`FR-017.9` · marcar disciplina de curso inativo recebe a mensagem de NEGÓCIO", async ({
    page,
  }) => {
    /*
     * ⚠️ O PERCURSO É A CORRIDA REAL, e não um atalho: a ficha é aberta com o curso ATIVO — portanto
     * a opção é oferecida —, o curso é desativado POR OUTRA SESSÃO com a página aberta, e só então a
     * pessoa marca e grava. É o único jeito honesto de chegar à gravação depois das T061 e T062,
     * que tiram a opção da tela.
     *
     * ⚠️ E A MENSAGEM PRECISA SER DE NEGÓCIO, NÃO DE PERMISSÃO. A policy sozinha devolveria `42501`,
     * que a ação traduz como *"o seu perfil não pode fazer esta alteração"* — e a pessoa tem
     * exatamente o perfil certo. Mandá-la procurar o Admin seria mandá-la ao lugar errado.
     */
    const codigoDoInstrutor = amostra.codigos.ctMaisModerno;
    await entrar(page, EMAIL_ADMIN, `/instrutores/${codigoDoInstrutor}`);
    await abrirEdicaoDoInstrutor(page);

    const painel = page.locator('[data-slot="painel-de-disciplinas"]');
    await painel.getByLabel("Buscar disciplina ou sigla do curso").fill(CURSO.codigo);
    await painel
      .getByRole("region", { name: CURSO.codigo, exact: true })
      .getByRole("checkbox")
      .check();

    await mudarSituacaoDoCurso(EMAIL_ADMIN, CURSO.codigo, "inativo");

    await gravarEsperando(page, CURSO.nomeDaDisciplina);
    await expect(
      page.getByText("curso inativo", { exact: false }),
      "a recusa não disse que o motivo é o curso estar inativo (FR-017.9)",
    ).toBeVisible();
    await expect(
      page.getByText("perfil não pode", { exact: false }),
      "a recusa chegou como falta de PERMISSÃO — a tradução do 23514 não pegou",
    ).toHaveCount(0);
  });
});

// =================================================================================================
// FR-013 da spec 016 · a CH prevista conta a atribuição pela janela efetiva, e a habilitação não gera CH
// =================================================================================================
test.describe("FR-013 da spec 016 · CH prevista pela janela efetiva, e «só habilitado» por disciplina", () => {
  /*
   * > *"T = …; a janela da atribuição sai do período da linha da turma, senão do da disciplina, senão da janela da
   * > turma."* — Q-7, Bernardo Villas Boas, 17/10/2026 · *"marca «só habilitado — não gera CH prevista» em cada
   * > habilitação sem atribuição no ano"* — NQ-4
   *
   * ⚠️ **O CASO QUE DISCRIMINA É A ATRIBUIÇÃO SEM PERÍODO NENHUM** — nem na linha da turma, nem na disciplina; só a
   *    turma tem janela. Antes da M2 a view tirava o ano de `disciplinas.previsao_*`, ele saía nulo, e a CH prevista
   *    do ano era **0 TA** (o instrutor de código 15 da base real: 114 em vez de 271). Com a M2, **40 TA**.
   * ⚠️ **SEMENTE PRÓPRIA, E A TURMA NASCE ANTES DAS DISCIPLINAS** (como em `instrutores-de-teste.ts`): criar a turma
   *    faz nascer uma linha por disciplina ativa do curso, e a grade aqui é a que esta amostra monta.
   */
  const P = () => `CHP-${PROCESSO}`;
  const NOME = () => `Instrutor Da Janela ${PROCESSO}`;

  async function limpar(): Promise<void> {
    const conferir = (o: string, error: { message: string } | null) => {
      if (error) throw new Error(`falha ao limpar ${o}: ${error.message}`);
    };
    const { data: instrutor } = await servico()
      .from("instrutores")
      .select("id")
      .eq("codigo", `INS-${P()}`)
      .maybeSingle();
    if (instrutor) {
      const id = (instrutor as { id: string }).id;
      conferir(
        "a atribuição",
        (await servico().from("turma_disciplina_instrutor").delete().eq("instrutor_id", id)).error,
      );
      conferir(
        "a habilitação",
        (await servico().from("instrutor_disciplina").delete().eq("instrutor_id", id)).error,
      );
    }
    const { data: curso } = await servico()
      .from("cursos")
      .select("id")
      .eq("codigo", `CUR-${P()}`)
      .maybeSingle();
    if (curso) {
      const cursoId = (curso as { id: string }).id;
      const { data: turmas } = await servico().from("turmas").select("id").eq("curso_id", cursoId);
      for (const t of (turmas ?? []) as { id: string }[]) {
        conferir(
          "a linha da turma",
          (await servico().from("turma_disciplina").delete().eq("turma_id", t.id)).error,
        );
        conferir("a turma", (await servico().from("turmas").delete().eq("id", t.id)).error);
      }
      conferir(
        "as disciplinas",
        (await servico().from("disciplinas").delete().eq("curso_id", cursoId)).error,
      );
    }
    conferir(
      "o instrutor",
      (await servico().from("instrutores").delete().eq("codigo", `INS-${P()}`)).error,
    );
  }

  test.beforeAll(async () => {
    await limpar();
    const ano = anoCorrente();
    const conferir = (o: string, error: { message: string } | null) => {
      if (error) throw new Error(`falha ao semear ${o}: ${error.message}`);
    };
    let cursoId = "";
    const { data: existe } = await servico()
      .from("cursos")
      .select("id")
      .eq("codigo", `CUR-${P()}`)
      .maybeSingle();
    if (existe) cursoId = (existe as { id: string }).id;
    else {
      const { data, error } = await servico().rpc("criar_curso_com_regime", {
        p_curso: {
          codigo: `CUR-${P()}`,
          nome_curso: `Curso da janela ${PROCESSO}`,
          classificacao: "regular",
          modalidade: "presencial",
          duracao_dias: 200,
        },
        p_regime: {
          regime_tempos: 8,
          ta_duracao_min: 45,
          intervalo_manha_min: 10,
          intervalo_tarde_min: 10,
          hora_inicio_manha: "07:30",
          hora_inicio_tarde: "13:30",
          vigente_de: "2020-01-01",
        },
      });
      conferir("o curso", error);
      cursoId = (data as { id: string }).id;
    }
    const { data: turma, error: eT } = await servico()
      .from("turmas")
      .insert({
        curso_id: cursoId,
        ano_letivo: ano,
        status: "ativa",
        modalidade: "presencial",
        data_inicio: `${ano}-03-02`,
        data_termino: `${ano}-11-27`,
      })
      .select("id")
      .single();
    conferir("a turma", eT);
    const { data: disciplinas, error: eD } = await servico()
      .from("disciplinas")
      .insert([
        {
          codigo: `DIS-${P()}-1`,
          curso_id: cursoId,
          cod_disciplina: "I",
          nome_disciplina: `Atribuída sem período ${PROCESSO}`,
          carga_horaria_tempos: 40,
        },
        {
          codigo: `DIS-${P()}-2`,
          curso_id: cursoId,
          cod_disciplina: "II",
          nome_disciplina: `Só habilitada ${PROCESSO}`,
          carga_horaria_tempos: 30,
        },
      ])
      .select("id, codigo");
    conferir("as disciplinas", eD);
    const idDe = (sufixo: string) =>
      (disciplinas as { id: string; codigo: string }[]).find(
        (d) => d.codigo === `DIS-${P()}-${sufixo}`,
      )?.id as string;
    const { data: linha, error: eL } = await servico()
      .from("turma_disciplina")
      .insert({
        codigo: `TD-${P()}-1`,
        turma_id: (turma as { id: string }).id,
        disciplina_id: idDe("1"),
      })
      .select("id")
      .single();
    conferir("a linha da turma", eL);
    const { data: instrutor, error: eI } = await servico()
      .from("instrutores")
      .insert({
        codigo: `INS-${P()}`,
        posto_graduacao: "CT",
        esp_hab_obs: "-EF",
        nome_completo: NOME(),
        categoria: "Militar",
        om: omDoProcesso(),
      })
      .select("id")
      .single();
    conferir("o instrutor", eI);
    const instrutorId = (instrutor as { id: string }).id;
    conferir(
      "as habilitações",
      (
        await servico()
          .from("instrutor_disciplina")
          .insert([
            { codigo: `VIN-${P()}-1`, instrutor_id: instrutorId, disciplina_id: idDe("1") },
            { codigo: `VIN-${P()}-2`, instrutor_id: instrutorId, disciplina_id: idDe("2") },
          ])
      ).error,
    );
    conferir(
      "a atribuição",
      (
        await servico()
          .from("turma_disciplina_instrutor")
          .insert({
            codigo: `TDI-${P()}-1`,
            turma_disciplina_id: (linha as { id: string }).id,
            instrutor_id: instrutorId,
          })
      ).error,
    );
  });

  test.afterAll(async () => {
    await limpar();
  });

  test("menu Instrutores → linha → a CH prevista conta a atribuição, e a outra habilitação é «só habilitado»", async ({
    page,
  }) => {
    await entrar(page, EMAIL_ADMIN, "/inicio");
    await page
      .getByRole("navigation", { name: "Navegação principal" })
      .getByRole("link", { name: "Instrutores", exact: true })
      .click();
    await expect.poll(() => new URL(page.url()).pathname).toBe("/instrutores");
    await abrirPainelDeFiltros(page);
    await page.getByLabel("Buscar por nome").fill(NOME());
    const grade = page.getByRole("grid", { name: "Instrutores" });
    await grade
      .getByRole("link", { name: new RegExp(NOME()) })
      .first()
      .click();
    await expect.poll(() => new URL(page.url()).pathname).toBe(`/instrutores/INS-${P()}`);

    /* FR-013.1 · a janela vem da TURMA (sem período na linha nem na disciplina): 40 TA no ano. Antes, 0 TA. */
    await expect(page.locator('[data-slot="carga-prevista"]')).toHaveText("40 TA", {
      timeout: 15_000,
    });
    /* FR-013.3 · sem semanas cadastradas, a média sai da janela — e a tela diz de onde. */
    await expect(page.locator('[data-slot="atribuicoes-previstas"]')).toContainText(
      "(pela janela)",
    );

    /* FR-013.4 · a habilitação SEM atribuição é marcada; a atribuída, não. E a frase junto da CH prevista. */
    const habilitadas = page.locator('[data-slot="disciplinas-habilitadas"] li');
    await expect(habilitadas.filter({ hasText: `Só habilitada ${PROCESSO}` })).toContainText(
      "só habilitado — não gera CH prevista",
    );
    await expect(
      habilitadas
        .filter({ hasText: `Atribuída sem período ${PROCESSO}` })
        .locator('[data-slot="so-habilitado"]'),
    ).toHaveCount(0);
    await expect(page.locator('[data-slot="explica-ch-prevista"]')).toHaveText(
      "Habilitação não gera CH prevista; a CH prevista vem da atribuição na turma (Disciplinas da turma).",
    );
  });
});
