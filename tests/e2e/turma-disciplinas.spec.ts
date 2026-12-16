/**
 * A seção de disciplinas **na ficha da turma**, por clique (`FR-018`, `FR-030` da spec 012).
 *
 * ⚠️ **ESTE ARQUIVO NÃO É NOVO EM COBERTURA: ELE RECEBEU CASOS QUE VIVIAM EM `disciplinas.spec.ts`.**
 * O recorte por turma saiu de `/disciplinas?turma=` e foi para a ficha (`FR-018`), e os casos foram
 * **com ele** — o critério 4 do período e os cinco do rateio. ⚠️ **Movê-los importava mais que
 * reescrevê-los:** apagá-los e escrever outros perderia o histórico do que cada um existe para pegar,
 * e dois deles são "casos que discriminam" de regras que já mudaram de veredito uma vez.
 *
 * ⚠️ **`goto` SÓ NO PONTO DE PARTIDA.** O percurso é `entrar('/inicio')` e daí **menu → Turmas →
 * linha da turma → ficha → linha da disciplina**. É o percurso que o `FR-022` promete, e provar que a
 * tela funciona por `goto` não prova que alguém **chega** nela.
 *
 * ⚠️ **O CASO CRÍTICO CONTINUA SENDO O DO PERÍODO**, e ele mede a linha que **não** foi editada:
 * gravar por `disciplina_id` em vez de pelo `id` da linha da turma deixaria a turma editada certa e
 * mudaria todas as outras — sintoma mudo, que aparece semanas depois, na turma do lado.
 */
import { expect, test, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

import { apagarConta, chaveLocal, criarConta, emailDeTeste, entrar } from "./conta-de-teste";
import { abrirLinha, conferirQueALinhaAlterna, linhaExpansivel } from "./linha-expansivel";
import { abrirEdicaoDoInstrutor } from "./navegar-instrutores";
import { clicarNaTurmaDaLista } from "./navegar-turmas";
import {
  codigoDaTurmaDois,
  codigoDaTurmaUm,
  definirHabilitacao,
  disciplinaComUe,
  disciplinaSemUe,
  lerGradeDaTurma,
  limparAmostraDaGrade,
  semearGradeDeDisciplinas,
  siglaDoCurso,
  type AmostraDaGrade,
} from "./disciplinas-de-teste";

let EMAIL = "";
let amostra: AmostraDaGrade;

/*
 * ⚠️ **TUDO POR PROCESSO DE TRABALHO.** Com um selo único os processos semeariam o mesmo curso, e a
 * limpeza de um apagaria no meio da execução o que os outros usam — ver `disciplinas-de-teste.ts`.
 */
let PROCESSO = 0;
let CODIGO_DA_TURMA_UM = "";
let CODIGO_DA_TURMA_DOIS = "";
let DISCIPLINA_COM_UE = { cod: "", nome: "", ch: 0 };
let DISCIPLINA_SEM_UE = { cod: "", nome: "", ch: 0 };

test.beforeAll(async ({}, info) => {
  PROCESSO = info.workerIndex;
  CODIGO_DA_TURMA_UM = codigoDaTurmaUm(PROCESSO);
  CODIGO_DA_TURMA_DOIS = codigoDaTurmaDois(PROCESSO);
  DISCIPLINA_COM_UE = disciplinaComUe(PROCESSO);
  DISCIPLINA_SEM_UE = disciplinaSemUe(PROCESSO);

  EMAIL = emailDeTeste("turmadisc", PROCESSO);
  await criarConta(EMAIL, `USR-TDISC-${PROCESSO}`);
  amostra = await semearGradeDeDisciplinas(PROCESSO);
});

test.afterAll(async () => {
  await limparAmostraDaGrade(PROCESSO);
  await apagarConta(EMAIL);
});

const SECAO = '[data-slot="disciplinas-da-turma"]';
const DETALHE = '[data-slot="detalhe-da-disciplina-da-turma"]';
const DIALOGO_DOS_INSTRUTORES = '[data-slot="dialogo-dos-instrutores"]';

/**
 * **O percurso por clique**: entra, vai pelo menu até Turmas, acha a turma na lista e abre a ficha.
 *
 * ⚠️ **A LISTA MOSTRA TODAS AS LINHAS** (a tabela densa não janela), então o link da turma existe sem
 * filtrar. O nome acessível do link é o rótulo completo — `código · Situação` —, e por isso procurar
 * pelo código casa por substring, que é o padrão do `getByRole`.
 */
async function irASecaoDaTurma(page: Page, turma: string): Promise<void> {
  await entrar(page, EMAIL, "/inicio");

  await page
    .getByRole("navigation", { name: "Navegação principal" })
    .getByRole("link", { name: "Turmas", exact: true })
    .click();
  await expect.poll(() => new URL(page.url()).pathname).toBe("/turmas");

  /*
   * ⚠️ PELO AUXILIAR QUE CENTRALIZA (CLAUDE.md, Bloco 2): com a lista mais longa — outras amostras de turma, como as do
   *    currículo versionado (spec 021) —, o link da T2 caía na borda da janela e o clique não navegava, sem erro.
   */
  await clicarNaTurmaDaLista(page, turma);
  await expect(page.locator('[data-slot="codigo-da-turma"]')).toHaveText(turma);

  /*
   * ⚠️ **ESPERAR A SEÇÃO, E NÃO A FICHA.** A ficha chega antes da seção de disciplinas, que depende de
   * uma segunda leitura (a grade é indexada pela sigla do curso, que só existe depois de ler o curso).
   * Clicar antes acertaria o formulário da turma.
   */
  await expect(page.locator(SECAO)).toBeVisible();
}

/**
 * Abre o detalhe de uma disciplina clicando na célula do nome, dentro da seção — **só se estiver
 * fechado**: desde 17/10/2026 (conferência do PR #67) clicar na linha aberta a FECHA.
 */
async function abrirDetalhe(page: Page, nome: string): Promise<void> {
  await abrirLinha(page.locator(SECAO), nome);
  await expect(page.locator(DETALHE)).toBeVisible();
}

/**
 * Acrescenta o **primeiro** instrutor ainda não atribuído, pelo seletor único.
 *
 * ⚠️ **ESCOPADO AO DETALHE, e o escopo é o conserto.** `<select>` nativo também tem papel
 * `combobox`; procurar na página casava com o primeiro que aparecesse — que não abre painel nenhum. É
 * o gotcha 3 da fatia (b) do Épico 4: seletor por papel é ambíguo, e ambiguidade não se resolve com
 * mais tempo, e sim com escopo.
 */
async function acrescentarInstrutor(page: Page): Promise<void> {
  /* Spec 022 (Bloco 7, FR-002): o editor dos instrutores mora num diálogo, aberto pelo ícone do detalhe. */
  const dialogo = page.locator(DIALOGO_DOS_INSTRUTORES);
  if (!(await dialogo.isVisible())) {
    await page.locator(`${DETALHE} [data-slot="editar-instrutores"]`).click();
    await expect(dialogo).toBeVisible();
  }
  await dialogo.locator('[data-slot="seletor-instrutor"]').first().click();
  const painel = page.locator('[data-slot="popover-content"]');
  await painel.getByRole("option").first().click();
}

test.describe("conferência do PR #67 · a linha aberta da seção FECHA e reabre", () => {
  /*
   * ⚠️ **NA FICHA O DEFEITO ERA O DO RECUO**: o desenho caía na cópia do servidor sempre que a URL
   *    ficava sem `aberta` — então, chegando com `?aberta=` (ou depois de gravar dentro do detalhe,
   *    que revalida a ficha), fechar zerava a URL e o recuo reabria a mesma linha.
   */
  test("por clique, por Enter e por Espaço", async ({ page }) => {
    await irASecaoDaTurma(page, CODIGO_DA_TURMA_UM);
    await abrirDetalhe(page, DISCIPLINA_COM_UE.nome);
    await conferirQueALinhaAlterna(
      page,
      page.locator(SECAO),
      DISCIPLINA_COM_UE.nome,
      page.locator(DETALHE),
    );
  });

  test("⚠️ e partindo do endereço com a linha aberta", async ({ page }) => {
    await irASecaoDaTurma(page, CODIGO_DA_TURMA_UM);
    await abrirDetalhe(page, DISCIPLINA_COM_UE.nome);
    // O `goto` é o ponto de partida: a ficha carregada com `?aberta=`.
    await page.goto(page.url());
    await expect(page.locator(SECAO)).toBeVisible();
    await expect(linhaExpansivel(page.locator(SECAO), DISCIPLINA_COM_UE.nome)).toHaveAttribute(
      "data-expandida",
      "true",
    );
    await conferirQueALinhaAlterna(
      page,
      page.locator(SECAO),
      DISCIPLINA_COM_UE.nome,
      page.locator(DETALHE),
    );
  });
});

/*
 * ⚠️ **A `PEND-016-3` (decisão de Bernardo Villas Boas, 18/10/2026)**: dentro do detalhe aberto, as
 *    teclas de navegação apertadas num campo eram capturadas pela grade de fora — `preventDefault` e o
 *    foco para uma célula: o cursor não andava no texto, a seta não mudava a data, e no seletor de
 *    instrutor do detalhe a seta tirava o foco do painel. A grade passou a tratar só as teclas que vêm
 *    de uma célula DELA.
 */
/*
 * ⚠️ SPEC 022 (Bloco 7, FR-002): o período e os instrutores saíram do detalhe da linha para DIÁLOGOS abertos pelo
 *    lápis do detalhe — os casos continuam medindo que as teclas são do CAMPO, e que o detalhe de fundo segue aberto.
 */
test.describe("`PEND-016-3` · as teclas num campo do formulário da ficha são do campo", () => {
  test("no campo de data a seta muda o valor, e a linha continua aberta", async ({ page }) => {
    await irASecaoDaTurma(page, CODIGO_DA_TURMA_UM);
    await abrirDetalhe(page, DISCIPLINA_COM_UE.nome);
    const linha = linhaExpansivel(page.locator(SECAO), DISCIPLINA_COM_UE.nome);
    await page.locator(DETALHE).locator('[data-slot="editar-periodo"]').click();
    const dialogo = page.locator('[data-slot="dialogo-do-periodo"]');

    const campo = dialogo.locator('input[name="previsao_inicio"]');
    await campo.fill("2026-03-10");
    await campo.focus();
    await page.keyboard.press("ArrowUp");
    await expect(campo, "a seta tirou o foco do campo de data").toBeFocused();
    await expect(campo, "a seta não mudou a data").not.toHaveValue("2026-03-10");
    for (const tecla of ["ArrowRight", "ArrowLeft", "Home", "End"]) {
      await page.keyboard.press(tecla);
      await expect(campo, `${tecla} tirou o foco do campo de data`).toBeFocused();
    }
    await expect(dialogo, "uma tecla de navegação fechou o diálogo").toBeVisible();
    // Nada foi gravado: o período só muda no banco por «Gravar período». Fechar o diálogo descarta.
    await page.keyboard.press("Escape");
    await expect(dialogo).toHaveCount(0);
    await expect(linha).toHaveAttribute("data-expandida", "true");
  });

  test("no seletor de instrutor aberto no detalhe, a seta anda na lista e o painel fica aberto", async ({
    page,
  }) => {
    await irASecaoDaTurma(page, CODIGO_DA_TURMA_UM);
    await abrirDetalhe(page, DISCIPLINA_COM_UE.nome);
    await page.locator(DETALHE).locator('[data-slot="editar-instrutores"]').click();
    const dialogo = page.locator(DIALOGO_DOS_INSTRUTORES);
    await dialogo.locator('[data-slot="seletor-instrutor"]').first().click();
    const painel = page.locator('[data-slot="popover-content"]');
    const opcoes = painel.getByRole("option");
    await expect(opcoes.first()).toBeVisible();
    expect(await opcoes.count(), "a amostra precisa de duas opções").toBeGreaterThan(1);

    await opcoes.first().focus();
    await page.keyboard.press("ArrowDown");
    await expect(painel, "a seta fechou o seletor").toBeVisible();
    await expect(opcoes.nth(1), "a seta não andou na lista do seletor").toBeFocused();
    await expect(dialogo, "a seta fechou o diálogo dos instrutores").toBeVisible();
    await page.keyboard.press("Escape");
  });
});

test.describe("`FR-022` · menu → Turmas → ficha → a seção de disciplinas", () => {
  test("a seção mostra as disciplinas DAQUELA turma, e só elas", async ({ page }) => {
    await irASecaoDaTurma(page, CODIGO_DA_TURMA_UM);

    const secao = page.locator(SECAO);
    await expect(secao.getByRole("gridcell", { name: DISCIPLINA_COM_UE.nome })).toBeVisible();
    await expect(secao.getByRole("gridcell", { name: DISCIPLINA_SEM_UE.nome })).toBeVisible();

    // ⚠️ A disciplina LIMPA não está em turma nenhuma: ela aparece no catálogo do curso, não aqui.
    await expect(secao.getByRole("gridcell", { name: "Limpa" })).toHaveCount(0);
  });

  test("⚠️ o endereço antigo de disciplinas chega NESTA seção", async ({ page }) => {
    await entrar(page, EMAIL, "/inicio");

    /*
     * ⚠️ **AQUI O `goto` NÃO É PERCURSO: É A PROVA DO REDIRECIONAMENTO** (`FR-019`). O endereço é o
     *    que alguém salvou em setembro, e ele tem de continuar levando a algum lugar correto.
     */
    const sigla = siglaDoCurso(PROCESSO);
    await page.goto(
      `/disciplinas?curso=${encodeURIComponent(sigla)}&turma=${encodeURIComponent(CODIGO_DA_TURMA_UM)}`,
    );

    await expect
      .poll(() => new URL(page.url()).pathname)
      .toBe(`/turmas/${encodeURIComponent(CODIGO_DA_TURMA_UM)}`);
    await expect(page.locator(SECAO)).toBeVisible();
  });

  test("o caminho de volta é a LISTA, e o curso fica a um clique", async ({ page }) => {
    await irASecaoDaTurma(page, CODIGO_DA_TURMA_UM);

    // ⚠️ `D-NAV-3`: a volta deixou de ser o curso, que continua alcançável pelo cabeçalho.
    await expect(page.locator('[data-slot="curso-da-turma"]')).toBeVisible();
    // Spec 025 (A-3): o *"← Turmas"* solto saiu — a volta é a lateral.
    await expect(page.locator('[data-slot="voltar-a-lista"]')).toHaveCount(0);
    await page
      .getByRole("navigation", { name: "Navegação principal" })
      .getByRole("link", { name: "Turmas", exact: true })
      .click();
    await expect.poll(() => new URL(page.url()).pathname).toBe("/turmas");
  });
});

test.describe("⚠️ CRITÉRIO 4 · o período é DAQUELA turma, e de mais nenhuma", () => {
  test("gravar na T2 não toca na T1", async ({ page }) => {
    const antes = await lerGradeDaTurma(amostra.turmaUmId, amostra.disciplinaComUeId);

    await irASecaoDaTurma(page, CODIGO_DA_TURMA_DOIS);
    await abrirDetalhe(page, DISCIPLINA_COM_UE.nome);

    // Spec 022 (Bloco 7, FR-002): o período se edita num diálogo, pelo ícone.
    await page.locator('[data-slot="editar-periodo"]').click();
    await page.locator('input[name="previsao_inicio"]').fill("2026-03-10");
    await page.locator('input[name="previsao_termino"]').fill("2026-04-10");
    await page.locator('[data-slot="gravar-periodo"]').click();
    await expect(page.getByRole("status").filter({ hasText: "Período gravado" })).toBeVisible();

    const t2 = await lerGradeDaTurma(amostra.turmaDoisId, amostra.disciplinaComUeId);
    expect(t2.previsaoInicio).toBe("2026-03-10");
    expect(t2.origemPeriodo).toBe("manual");

    const t1 = await lerGradeDaTurma(amostra.turmaUmId, amostra.disciplinaComUeId);
    expect(
      t1.previsaoInicio,
      "a T1 recebeu a previsão da T2 — a gravação filtra por disciplina, não pela linha da turma",
    ).toBeNull();
    expect(t1.editadoEm, "o carimbo de edição da T1 mudou").toBe(antes.editadoEm);
  });

  test("⚠️ e período FORA da janela da turma é recusado pelo BANCO, com a janela na frase", async ({
    page,
  }) => {
    await irASecaoDaTurma(page, CODIGO_DA_TURMA_UM);
    await abrirDetalhe(page, DISCIPLINA_SEM_UE.nome);

    // A janela da turma é 02/03 a 30/06. Janeiro está fora.
    // Spec 022 (Bloco 7, FR-002): o período se edita num diálogo, pelo ícone.
    await page.locator('[data-slot="editar-periodo"]').click();
    await page.locator('input[name="previsao_inicio"]').fill("2026-01-05");
    await page.locator('input[name="previsao_termino"]').fill("2026-01-20");
    await page.locator('[data-slot="gravar-periodo"]').click();

    const recusa = page.getByRole("alert").filter({ hasText: "janela" });
    await expect(recusa).toBeVisible();
    // ⚠️ A frase traz AS DATAS da janela: sem elas, quem corrige tenta de novo às cegas.
    // ⚠️ A frase vem do BANCO e passa pela tradução, que desde 05/10/2026 escreve DD/MM/AAAA.
    await expect(recusa).toContainText("02/03/2026");
    await expect(recusa).toContainText("30/06/2026");
  });

  test("⚠️ e gravar na seção REVALIDA a ficha — sem recarregar à mão", async ({ page }) => {
    /*
     * ⚠️ **ESTE CASO É NOVO, E NASCEU DE UM RISCO MEDIDO** (decisão **D12**). As ações de período e de
     *    instrutores revalidavam só `/disciplinas`; com os painéis aqui, gravar deixaria a ficha
     *    mostrando o valor **velho, sem erro nenhum** — o gotcha 4 na forma de cache. A linha de
     *    `revalidatePath(ROTA_DA_FICHA_DA_TURMA)` é o conserto, e este caso é o que a cobra.
     */
    await irASecaoDaTurma(page, CODIGO_DA_TURMA_DOIS);
    await abrirDetalhe(page, DISCIPLINA_SEM_UE.nome);

    // Spec 022 (Bloco 7, FR-002): o período se edita num diálogo, pelo ícone.
    await page.locator('[data-slot="editar-periodo"]').click();
    await page.locator('input[name="previsao_inicio"]').fill("2026-04-01");
    await page.locator('input[name="previsao_termino"]').fill("2026-05-01");
    await page.locator('[data-slot="gravar-periodo"]').click();
    await expect(page.getByRole("status").filter({ hasText: "Período gravado" })).toBeVisible();

    // A coluna da própria seção passa a mostrar o período, sem `reload`.
    // ⚠️ A célula do período é EXIBIÇÃO: DD/MM/AAAA. O `fill` acima continua em ISO, que é o valor.
    await expect(page.locator(SECAO)).toContainText("01/04/2026");
  });
});

/*
 * Spec 042 (Bloco 26): o período da ficha e as semanas do cronograma andam juntos. Medido no BANCO, não só na tela.
 * A turma T1 vai de 02/03 a 30/06/2026; 06/04, 13/04, 20/04 e 27/04 são segundas-feiras.
 */
test.describe("spec 042 · o período da ficha ↔ as semanas do cronograma", () => {
  const servico = () =>
    createClient(chaveLocal("API_URL"), chaveLocal("SECRET_KEY"), {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  let linhaId = "";

  async function celulas(): Promise<Record<string, number>> {
    const { data, error } = await servico()
      .from("cronograma_celulas")
      .select("semana, ta")
      .eq("linha_id", linhaId)
      .eq("status", "ativo")
      .order("semana");
    if (error) throw new Error(error.message);
    return Object.fromEntries(
      (data as { semana: string; ta: number }[]).map((c) => [c.semana, c.ta]),
    );
  }

  async function limpar(): Promise<void> {
    await servico().from("cronograma_celulas").delete().eq("turma_id", amostra.turmaUmId);
    await servico().from("cronograma_linhas").delete().eq("turma_id", amostra.turmaUmId);
  }

  async function digitarPeriodo(page: Page, inicio: string, termino: string): Promise<void> {
    await page.locator('[data-slot="editar-periodo"]').click();
    await page.locator('input[name="previsao_inicio"]').fill(inicio);
    await page.locator('input[name="previsao_termino"]').fill(termino);
    await page.locator('[data-slot="gravar-periodo"]').click();
  }

  test.beforeEach(async () => {
    await limpar();
    await servico()
      .from("turma_disciplina")
      .update({ previsao_inicio: null, previsao_termino: null, origem_periodo: "nao_informado" })
      .eq("turma_id", amostra.turmaUmId)
      .eq("disciplina_id", amostra.disciplinaComUeId);
    const { data, error } = await servico()
      .from("cronograma_linhas")
      .insert({
        turma_id: amostra.turmaUmId,
        tipo: "disciplina",
        disciplina_id: amostra.disciplinaComUeId,
        rotulo: DISCIPLINA_COM_UE.nome,
        ordem: 1,
      })
      .select("id")
      .single();
    if (error) throw new Error(`falha ao semear a linha do cronograma: ${error.message}`);
    linhaId = (data as { id: string }).id;
  });
  test.afterAll(limpar);

  test("gravar o período realça as semanas com 0; encurtá-lo sobre tempos digitados pede confirmação", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await irASecaoDaTurma(page, CODIGO_DA_TURMA_UM);
    await abrirDetalhe(page, DISCIPLINA_COM_UE.nome);
    await digitarPeriodo(page, "2026-04-06", "2026-04-24");
    await expect(
      page.getByRole("status").filter({ hasText: "3 semana(s) realçada(s)" }),
    ).toBeVisible();
    expect(await celulas()).toEqual({ "2026-04-06": 0, "2026-04-13": 0, "2026-04-20": 0 });

    await servico()
      .from("cronograma_celulas")
      .update({ ta: 5 })
      .eq("linha_id", linhaId)
      .eq("semana", "2026-04-20");

    // Encurtar deixa 5 TA de fora: a tela pergunta, e NADA foi gravado ainda.
    await digitarPeriodo(page, "2026-04-06", "2026-04-17");
    const aviso = page.locator('[data-slot="confirmar-semanas"]');
    await expect(aviso).toContainText("5 TA");
    await expect(aviso).toContainText("20/04/2026");
    await expect(page.locator('input[name="previsao_termino"]')).toHaveValue("2026-04-17");
    expect(
      (await lerGradeDaTurma(amostra.turmaUmId, amostra.disciplinaComUeId)).previsaoTermino,
    ).toBe("2026-04-24");
    expect(await celulas()).toEqual({ "2026-04-06": 0, "2026-04-13": 0, "2026-04-20": 5 });

    await page.locator('[data-slot="gravar-periodo"]').click();
    await expect(page.getByRole("status").filter({ hasText: "1 retirada(s)" })).toBeVisible();
    expect(await celulas()).toEqual({ "2026-04-06": 0, "2026-04-13": 0 });
    expect(
      (await lerGradeDaTurma(amostra.turmaUmId, amostra.disciplinaComUeId)).previsaoTermino,
    ).toBe("2026-04-17");

    /* TC-007: limpar as duas datas volta a «não informado», e o cronograma fica como está. */
    await digitarPeriodo(page, "", "");
    await expect(page.getByRole("status").filter({ hasText: "Sem as duas datas" })).toBeVisible();
    const limpo = await lerGradeDaTurma(amostra.turmaUmId, amostra.disciplinaComUeId);
    expect([limpo.previsaoInicio, limpo.origemPeriodo]).toEqual([null, "nao_informado"]);
    expect(await celulas()).toEqual({ "2026-04-06": 0, "2026-04-13": 0 });
  });

  test("no cronograma: gravar leva o período sozinho; semana nova o estende; digitar sobre o 0 substitui", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const { error } = await servico()
      .from("cronograma_celulas")
      .insert(
        ["2026-04-06", "2026-04-13"].map((semana) => ({
          linha_id: linhaId,
          turma_id: amostra.turmaUmId,
          semana,
          ta: 0,
        })),
      );
    expect(error).toBeNull();

    await irASecaoDaTurma(page, CODIGO_DA_TURMA_UM);
    await page.locator('[data-slot="abrir-o-cronograma"]').first().click();
    const linha = page.locator('[data-slot="grade-do-cronograma"] tr[data-tipo="disciplina"]', {
      hasText: DISCIPLINA_COM_UE.nome,
    });
    const celula = (semana: string) => linha.locator(`td[data-semana="${semana}"]`);
    await expect(celula("2026-04-06")).toHaveText("0", { timeout: 20_000 });
    await expect(celula("2026-04-06")).toHaveAttribute("data-tom", "disciplina");

    /* Spec 044 (item 3): a diferença que já existia só é avisada, sem botão de levar. */
    const divergentes = page.locator('[data-slot="periodos-divergentes"]');
    await expect(divergentes).toBeVisible();
    await expect(divergentes.getByRole("button")).toHaveCount(0);
    const periodo = async () => {
      const g = await lerGradeDaTurma(amostra.turmaUmId, amostra.disciplinaComUeId);
      return [g.previsaoInicio, g.previsaoTermino];
    };

    // Digitar 4 sobre o 0 grava 4, e não 40 — e só trocar o número já leva o período à turma.
    await celula("2026-04-06").click();
    await page.keyboard.type("4");
    await page.keyboard.press("Enter");
    await expect(page.locator('[data-slot="aviso-da-grade"]')).toContainText("Gravado: 4 TA");
    expect(await periodo()).toEqual(["2026-04-06", "2026-04-17"]);
    await expect(divergentes).toHaveCount(0, { timeout: 20_000 });

    // Uma semana nova no fim estende o término até a sexta-feira dela.
    await celula("2026-04-27").click();
    await page.keyboard.type("2");
    await page.keyboard.press("Enter");
    await expect(page.locator('[data-slot="aviso-da-grade"]')).toContainText(
      "06/04/2026 a 01/05/2026",
    );
    expect(await periodo()).toEqual(["2026-04-06", "2026-05-01"]);

    /* Spec 044 (D-6; substitui a TC-001): a ficha muda por fora; qualquer escrita na disciplina devolve o período do cronograma. */
    await servico()
      .from("turma_disciplina")
      .update({ previsao_termino: "2026-04-15" })
      .eq("turma_id", amostra.turmaUmId)
      .eq("disciplina_id", amostra.disciplinaComUeId);
    await celula("2026-04-13").click();
    await page.keyboard.press("Delete");
    await page.keyboard.press("Enter");
    await expect(page.locator('[data-slot="aviso-da-grade"]')).toContainText("Semana sem aula");
    expect(await celulas()).toEqual({ "2026-04-06": 4, "2026-04-27": 2 });
    expect(await periodo()).toEqual(["2026-04-06", "2026-05-01"]);

    /* Item 6: a segunda-feira vira feriado; a próxima escrita começa o período no primeiro dia útil, e nada diverge. */
    const feriado = {
      ano: 2026,
      data: "2026-04-06",
      descricao: `Feriado da spec 044 ${PROCESSO}`,
      impacto: "dia_inteiro",
    };
    const { data: linhaDoFeriado, error: erroDoFeriado } = await servico()
      .from("feriados")
      .insert(feriado)
      .select("id")
      .single();
    expect(erroDoFeriado).toBeNull();
    try {
      await servico()
        .from("feriado_turma")
        .insert({ feriado_id: linhaDoFeriado!.id, turma_id: amostra.turmaUmId });
      await celula("2026-04-06").click();
      await page.keyboard.type("5");
      await page.keyboard.press("Enter");
      await expect(page.locator('[data-slot="aviso-da-grade"]')).toContainText("Gravado: 5 TA");
      expect(await periodo()).toEqual(["2026-04-07", "2026-05-01"]);
      await expect(divergentes).toHaveCount(0);
    } finally {
      await servico().from("feriado_turma").delete().eq("feriado_id", linhaDoFeriado!.id);
      await servico().from("feriados").delete().eq("id", linhaDoFeriado!.id);
    }
  });

  test("criar do currículo realça o período e a lista fica; a 1ª célula não encolhe a ficha", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const banco = servico();
    const naFicha = async () => {
      const g = await lerGradeDaTurma(amostra.turmaUmId, amostra.disciplinaComUeId);
      return [g.previsaoInicio, g.previsaoTermino];
    };
    await banco
      .from("turma_disciplina")
      .update({
        previsao_inicio: "2026-04-06",
        previsao_termino: "2026-04-24",
        origem_periodo: "manual",
      })
      .eq("turma_id", amostra.turmaUmId)
      .eq("disciplina_id", amostra.disciplinaComUeId);
    await banco
      .from("cronograma_linhas")
      .update({ status: "inativo" })
      .eq("turma_id", amostra.turmaUmId);

    await irASecaoDaTurma(page, CODIGO_DA_TURMA_UM);
    await page.locator('[data-slot="abrir-o-cronograma"]').first().click();
    await page.locator('[data-slot="criar-cronograma"]').click();
    await page.locator('[data-slot="confirmar-criacao"]').click();

    /* TC-015: a grade aparece e a lista CONTINUA na tela até a pessoa fechar. */
    const confira = page.locator('[data-slot="avisos-da-criacao"]');
    await expect(page.locator('[data-slot="grade-do-cronograma"]')).toHaveAttribute(
      "data-modo",
      "previsto",
      { timeout: 20_000 },
    );
    await page.waitForTimeout(4_000);
    // O cronograma grava o nome da disciplina em maiúsculas.
    await expect(confira).toContainText(DISCIPLINA_COM_UE.nome, { ignoreCase: true });
    await page.locator('[data-slot="fechar-avisos-da-criacao"]').click();
    await expect(confira).toHaveCount(0);

    /* TC-014: disciplina sem nenhuma semana; a primeira célula não encolhe o período que a ficha já tinha. */
    const { error } = await banco
      .from("cronograma_celulas")
      .update({ status: "inativo" })
      .eq("turma_id", amostra.turmaUmId);
    expect(error).toBeNull();
    await page.reload();
    const celula = page
      .locator('[data-slot="grade-do-cronograma"] tr[data-tipo="disciplina"]', {
        hasText: DISCIPLINA_COM_UE.nome,
      })
      .locator('td[data-semana="2026-04-06"]');
    await celula.click();
    await page.keyboard.type("4");
    await page.keyboard.press("Enter");
    await expect(page.locator('[data-slot="aviso-da-grade"]')).toContainText("Gravado: 4 TA");
    expect(await naFicha()).toEqual(["2026-04-06", "2026-04-24"]);
    /* Spec 044 (D-7): as outras semanas do período nascem com 0, e nada fica divergindo. A linha é a que a criação fez. */
    const { data: nova } = await banco
      .from("cronograma_linhas")
      .select("id")
      .eq("turma_id", amostra.turmaUmId)
      .eq("disciplina_id", amostra.disciplinaComUeId)
      .eq("status", "ativo")
      .single();
    linhaId = (nova as { id: string }).id;
    expect(await celulas()).toEqual({ "2026-04-06": 4, "2026-04-13": 0, "2026-04-20": 0 });
    await expect(page.locator('[data-slot="periodos-divergentes"]')).toHaveCount(0);
  });

  test("quem não edita o cronograma grava o período, e as semanas ficam como estavam", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const admin = EMAIL;
    const operador = emailDeTeste("turmadisc-op", PROCESSO);
    await criarConta(operador, `USR-TDISCO-${PROCESSO}`, "operador");
    try {
      EMAIL = operador;
      await irASecaoDaTurma(page, CODIGO_DA_TURMA_UM);
      await abrirDetalhe(page, DISCIPLINA_COM_UE.nome);
      await digitarPeriodo(page, "2026-04-06", "2026-04-24");
      await expect(
        page.getByRole("status").filter({ hasText: "não edita o cronograma" }),
      ).toBeVisible();
      expect(await celulas()).toEqual({});
      expect(
        (await lerGradeDaTurma(amostra.turmaUmId, amostra.disciplinaComUeId)).previsaoInicio,
      ).toBe("2026-04-06");
    } finally {
      EMAIL = admin;
      await apagarConta(operador);
    }
  });
});

test.describe("`FR-041` · os cinco casos do rateio, na seção da turma", () => {
  test("⚠️ divisão igual: 10 TA entre 3 dá 4/3/3 — o resto vai ao MAIS ANTIGO", async ({
    page,
  }) => {
    await irASecaoDaTurma(page, CODIGO_DA_TURMA_UM);
    await abrirDetalhe(page, DISCIPLINA_COM_UE.nome);

    // Acrescenta os três pelo seletor único, em ordem de antiguidade.
    for (let i = 0; i < 3; i++) await acrescentarInstrutor(page);

    const parcelas = page.locator('[data-slot="parcela"]');
    await expect(parcelas).toHaveCount(3);
    // ⚠️ **O CASO QUE DISCRIMINA A MUDANÇA DE REGRA**: a v2.0 daria 3/3/4.
    await expect(parcelas.nth(0)).toHaveText("4 tempos");
    await expect(parcelas.nth(1)).toHaveText("3 tempos");
    await expect(parcelas.nth(2)).toHaveText("3 tempos");

    await expect(page.locator('[data-slot="soma-do-rateio"]')).toContainText("10");
  });

  test("um instrutor só recebe a CH integral", async ({ page }) => {
    await irASecaoDaTurma(page, CODIGO_DA_TURMA_UM);
    await abrirDetalhe(page, DISCIPLINA_SEM_UE.nome);

    await acrescentarInstrutor(page);

    await expect(page.locator('[data-slot="parcela"]')).toHaveText("12 tempos");
    await expect(page.locator('[data-slot="soma-do-rateio"]')).toContainText("integral");
    /* Spec 043: com um só não há o que dividir — a pergunta só existe a partir de dois. */
    await expect(page.locator('[data-slot="modo-do-rateio"]')).toHaveCount(0);
  });

  test("spec 043 · a pergunta aparece no segundo instrutor e some ao voltar para um, que fica com a carga inteira no banco", async ({
    page,
  }) => {
    await irASecaoDaTurma(page, CODIGO_DA_TURMA_DOIS);
    await abrirDetalhe(page, DISCIPLINA_SEM_UE.nome);
    for (let i = 0; i < 2; i++) await acrescentarInstrutor(page);

    const dialogo = page.locator(DIALOGO_DOS_INSTRUTORES);
    const pergunta = dialogo.locator('[data-slot="modo-do-rateio"]');
    await expect(pergunta).toBeVisible();
    /* O caso que discrimina: o tempo digitado com dois não pode sobreviver escondido quando sobra um. */
    await dialogo.getByRole("radio", { name: /Informar os tempos/ }).check();
    await dialogo.locator('input[type="number"]').first().fill("5");
    await dialogo.getByRole("button", { name: "Tirar" }).nth(1).click();

    await expect(pergunta).toHaveCount(0);
    await expect(dialogo.locator('input[type="number"]')).toHaveCount(0);
    await expect(dialogo.locator('[data-slot="parcela"]')).toHaveText("12 tempos");

    await dialogo.getByRole("button", { name: "Gravar", exact: true }).click();
    await expect(dialogo).toHaveCount(0);
    await expect(page.locator(`${DETALHE} [data-slot="parcela-gravada"]`)).toHaveText("12 tempos");
  });

  test("⚠️ por TA digitados: a SOMA ERRADA é recusada, com os dois números", async ({ page }) => {
    await irASecaoDaTurma(page, CODIGO_DA_TURMA_UM);
    await abrirDetalhe(page, DISCIPLINA_COM_UE.nome);

    for (let i = 0; i < 2; i++) await acrescentarInstrutor(page);

    await page.getByRole("radio", { name: /Informar os tempos/ }).check();
    const campos = page.locator(`${DIALOGO_DOS_INSTRUTORES} input[type="number"]`);
    await campos.nth(0).fill("7");
    await campos.nth(1).fill("2");

    // ⚠️ A recusa aparece ANTES de gravar: a função pura antecipa o que o gatilho vai dizer.
    const recusa = page.locator('[data-slot="rateio-nao-fecha"]');
    await expect(recusa).toBeVisible();
    await expect(recusa).toContainText("9");
    await expect(recusa).toContainText("10");

    // E a soma exata some com a recusa.
    await campos.nth(1).fill("3");
    await expect(recusa).toHaveCount(0);
  });

  test("⚠️ por unidade de ensino: a CH de cada um é a soma das unidades dele", async ({ page }) => {
    await irASecaoDaTurma(page, CODIGO_DA_TURMA_UM);
    await abrirDetalhe(page, DISCIPLINA_COM_UE.nome);

    for (let i = 0; i < 2; i++) await acrescentarInstrutor(page);

    await page.getByRole("radio", { name: /unidades de ensino/ }).check();
    await expect(page.locator('[data-slot="unidades-por-instrutor"] li')).toHaveCount(2);

    // ⚠️ Enquanto nenhuma unidade tem dono, a recusa nomeia o que falta.
    await expect(page.locator('[data-slot="rateio-nao-fecha"]')).toContainText(
      "sem nenhuma unidade",
    );
  });

  test("⚠️ o modo POR UNIDADE não é oferecido em disciplina sem unidade (`FR-041.5`)", async ({
    page,
  }) => {
    await irASecaoDaTurma(page, CODIGO_DA_TURMA_UM);
    await abrirDetalhe(page, DISCIPLINA_SEM_UE.nome);

    for (let i = 0; i < 2; i++) await acrescentarInstrutor(page);

    await expect(page.getByRole("radio", { name: /Informar os tempos/ })).toBeVisible();
    await expect(page.getByRole("radio", { name: /unidades de ensino/ })).toHaveCount(0);
  });
});

test.describe("`FR-028`, `SC-005` · a execução POR DISCIPLINA, e o rodapé que se confere", () => {
  /*
   * ⚠️ **AS DUAS COLUNAS SÃO DO PR 3, E ELAS RESPONDEM A PERGUNTA QUE A GRADE NÃO RESPONDIA:**
   *    *"quanto desta disciplina já foi dado NESTA turma?"*. A CH prevista já estava ali desde a
   *    fatia (b); o que faltava era a executada ao lado dela, que é o que transforma a tabela em
   *    acompanhamento.
   * ⚠️ **ESTA AMOSTRA NÃO TEM LANÇAMENTO NENHUM, e é o que torna o caso útil:** as colunas existem
   *    com zero, e o rodapé soma zero — o estado em que uma turma começa, e o estado em que uma
   *    implementação que não lê execução **também** fica. O caso que distingue os dois é o da
   *    `andamento.spec.ts` sobre `turmaJanelaCedo` (6 de 20 TA, 30 %), onde o número não é zero.
   */
  test("cada linha mostra CH executada e %, ao lado da prevista", async ({ page }) => {
    await irASecaoDaTurma(page, CODIGO_DA_TURMA_UM);

    const secao = page.locator(SECAO);
    await expect(secao.getByRole("columnheader", { name: /CH prevista/ })).toBeVisible();
    await expect(secao.getByRole("columnheader", { name: /CH executada/ })).toBeVisible();
    /*
     * ⚠️ **O NOME ACESSÍVEL DO CABEÇALHO NÃO É SÓ O TÍTULO, e `exact` reprovou por isso** (medido em
     *    04/10/2026): coluna ordenável carrega um texto `sr-only` — *"ordenável: pressione Enter…"* —
     *    que entra no nome, porque é ele que torna a ordenação audível. O casamento é pelo começo.
     */
    await expect(secao.getByRole("columnheader", { name: /^%/ })).toBeVisible();

    /*
     * ⚠️ **A LINHA É LIDA PELO NOME DA DISCIPLINA, e a célula pelo papel** — procurar o texto "0 %"
     *    na seção casaria com qualquer linha e com o rodapé.
     */
    const linha = secao.getByRole("row", { name: new RegExp(DISCIPLINA_COM_UE.nome) });
    await expect(linha).toContainText(String(DISCIPLINA_COM_UE.ch));
    await expect(linha).toContainText("0 %");
  });

  test("⚠️ o rodapé soma A GRADE desta turma — e o rótulo diz isso", async ({ page }) => {
    /*
     * ⚠️ **A SOMA DO RODAPÉ NÃO É A CH PREVISTA DO ANDAMENTO, E A DIFERENÇA É DE DESENHO.** A grade
     *    desta turma tem duas disciplinas (10 + 12 = 22 TA); o currículo do curso tem **três** — a
     *    `DISCIPLINA_LIMPA`, de 4 TA, fica fora de turma nenhuma de propósito (é a única excluível).
     *    E `chr_curricular` soma **o currículo do curso**, medido na definição da view: 26 TA.
     *    Chamar isso de reconciliação, como o contrato chamava, era afirmar o que não se mede.
     */
    await irASecaoDaTurma(page, CODIGO_DA_TURMA_UM);

    const rodape = page.locator('[data-slot="rodape-das-disciplinas"]');
    await expect(rodape).toContainText("nesta grade");
    await expect(rodape.locator('[data-rodape="prevista"]')).toHaveText(
      String(DISCIPLINA_COM_UE.ch + DISCIPLINA_SEM_UE.ch),
    );
    await expect(rodape.locator('[data-rodape="executada"]')).toHaveText("0");

    /*
     * ⚠️ **O AVISO DOS LANÇAMENTOS SEM UNIDADE DE ENSINO NÃO APARECE AQUI, E NÃO PODERIA APARECER:**
     *    a catraca `reg_aula_ue_so_nula_no_historico` **recusa** lançamento novo sem UE, então
     *    nenhuma semente consegue produzir a diferença — só as 1.566 linhas migradas do ETL a têm
     *    nula. O caso positivo dele está no roteiro de conferência do PR 3, sobre o banco local
     *    carregado. **Afirmar aqui que ele aparece seria afirmar sobre o que não foi medido.**
     */
    await expect(page.locator('[data-slot="lancamentos-sem-unidade"]')).toHaveCount(0);
  });
});

test.describe("spec 043, FR-009 · o cartão nasce com a divisão gravada", () => {
  /** Abre o cartão da disciplina com UE, na turma dois. */
  async function abrirCartao(page: Page) {
    const dialogo = page.locator(DIALOGO_DOS_INSTRUTORES);
    await page.locator(`${DETALHE} [data-slot="editar-instrutores"]`).click();
    await expect(dialogo).toBeVisible();
    return dialogo;
  }
  async function gravarCartao(page: Page): Promise<void> {
    const dialogo = page.locator(DIALOGO_DOS_INSTRUTORES);
    await dialogo.getByRole("button", { name: "Gravar", exact: true }).click();
    await expect(dialogo).toHaveCount(0);
  }
  /** Cada uma das duas unidades (5 tempos) com um instrutor. */
  async function dividirPorUnidade(page: Page): Promise<void> {
    const dialogo = page.locator(DIALOGO_DOS_INSTRUTORES);
    await dialogo.getByRole("radio", { name: /unidades de ensino/ }).check();
    for (const i of [0, 1]) {
      await dialogo
        .locator('[data-slot="unidades-por-instrutor"] li')
        .nth(i)
        .locator('[data-slot="seletor-instrutor"]')
        .click();
      await page.locator('[data-slot="popover-content"]').getByRole("option").nth(i).click();
    }
  }

  test("tempos informados e unidades voltam no cartão, gravar sem mexer não muda nada, e voltar a um é aceito", async ({
    page,
  }) => {
    test.slow();
    const gravadas = page.locator(`${DETALHE} [data-slot="parcela-gravada"]`);
    await irASecaoDaTurma(page, CODIGO_DA_TURMA_DOIS);
    await abrirDetalhe(page, DISCIPLINA_COM_UE.nome);

    let dialogo = await abrirCartao(page);
    for (let i = 0; i < 2; i++) await acrescentarInstrutor(page);
    await dialogo.getByRole("radio", { name: /Informar os tempos/ }).check();
    await dialogo.locator('input[type="number"]').nth(0).fill("7");
    await dialogo.locator('input[type="number"]').nth(1).fill("3");
    await gravarCartao(page);
    /* ⚠️ `isChecked`, sem espera: reaberto na hora, o cartão já tem de trazer a divisão nova (crítico, TC-014). */
    dialogo = await abrirCartao(page);
    expect(await dialogo.getByRole("radio", { name: /Informar os tempos/ }).isChecked()).toBe(true);
    await expect(gravadas).toHaveText(["7 tempos", "3 tempos"]);
    await gravarCartao(page);
    await page.reload();
    await expect(gravadas, "gravar sem mexer apagou a divisão").toHaveText([
      "7 tempos",
      "3 tempos",
    ]);

    dialogo = await abrirCartao(page);
    await dividirPorUnidade(page);
    await gravarCartao(page);
    await expect(gravadas).toHaveText(["5 tempos", "5 tempos"]);

    /* O beco da volta 1 do crítico: por unidade, tirar o segundo era recusado, sem saída na tela. */
    dialogo = await abrirCartao(page);
    await expect(dialogo.getByRole("radio", { name: /unidades de ensino/ })).toBeChecked();
    await dialogo.getByRole("button", { name: "Tirar" }).nth(1).click();
    await gravarCartao(page);
    await expect(gravadas).toHaveText(["10 tempos"]);

    /* E trocar «pelas unidades» por «igualmente» muda de verdade. */
    dialogo = await abrirCartao(page);
    await acrescentarInstrutor(page);
    await dividirPorUnidade(page);
    await gravarCartao(page);
    dialogo = await abrirCartao(page);
    await dialogo.getByRole("radio", { name: /Dividir igualmente/ }).check();
    await gravarCartao(page);
    await page.reload();
    dialogo = await abrirCartao(page);
    await expect(dialogo.getByRole("radio", { name: /Dividir igualmente/ })).toBeChecked();
  });

  test("quem perdeu a habilitação continua na turma até alguém tirar", async ({ page }) => {
    const habilitacao = (status: "ativo" | "inativo") =>
      definirHabilitacao(amostra.disciplinaComUeId, amostra.instrutores[0]!, status);
    const gravadas = page.locator(`${DETALHE} [data-slot="parcela-gravada"]`);
    await irASecaoDaTurma(page, CODIGO_DA_TURMA_DOIS);
    await abrirDetalhe(page, DISCIPLINA_COM_UE.nome);
    /* O caso de cima pode ter rodado noutro processo: a turma chega a dois por aqui. */
    const faltam = 2 - (await gravadas.count());
    if (faltam > 0) {
      for (let n = 0; n < faltam; n++) await acrescentarInstrutor(page);
      await gravarCartao(page);
    }
    await expect(gravadas).toHaveCount(2);

    await habilitacao("inativo");
    try {
      await page.reload();
      await expect(gravadas).toHaveCount(2);
      await expect(page.locator(`${DETALHE} [data-slot="sem-habilitacao"]`)).toHaveCount(1);
      await abrirCartao(page);
      await gravarCartao(page);
      await page.reload();
      await expect(gravadas, "gravar sem mexer tirou quem perdeu a habilitação").toHaveCount(2);
    } finally {
      await habilitacao("ativo");
    }
  });
});

test.describe("spec 043 · a habilitação gravada aparece no cartão sem F5", () => {
  /** Marca ou desmarca a disciplina sem UE na ficha do 3º instrutor, e grava. */
  async function trocarHabilitacao(page: Page, marcada: boolean): Promise<void> {
    const codigo = `${DISCIPLINA_SEM_UE.nome.replace(" Disciplina sem unidades", "")}-3`;
    await page.goto(`/instrutores/${encodeURIComponent(codigo)}`);
    await abrirEdicaoDoInstrutor(page);
    await page.getByLabel("Buscar disciplina ou sigla do curso").fill(DISCIPLINA_SEM_UE.nome);
    await page
      .locator('[data-slot="painel-de-disciplinas"]')
      .getByRole("checkbox")
      .setChecked(marcada);
    await page.getByRole("button", { name: "Gravar alterações", exact: true }).click();
    await page
      .getByRole("alertdialog")
      .getByRole("button", { name: "Gravar", exact: true })
      .click();
    await expect(page.getByText("Alterações gravadas.")).toBeVisible({ timeout: 15_000 });
  }

  /** Quantos o seletor do cartão aberto oferece. Abre e fecha só a lista, nunca a página. */
  async function oferecidos(page: Page): Promise<number> {
    const seletor = page.locator(`${DIALOGO_DOS_INSTRUTORES} [data-slot="seletor-instrutor"]`);
    await seletor.first().click();
    const opcoes = page.locator('[data-slot="popover-content"]').getByRole("option");
    await expect(opcoes.first()).toBeVisible();
    const quantos = await opcoes.count();
    await seletor.first().click();
    await expect(page.locator('[data-slot="popover-content"]')).toHaveCount(0);
    return quantos;
  }

  test("em OUTRA aba, com o cartão da turma aberto, nos dois sentidos", async ({
    page,
    context,
  }) => {
    test.slow();
    await irASecaoDaTurma(page, CODIGO_DA_TURMA_UM);
    await abrirDetalhe(page, DISCIPLINA_SEM_UE.nome);
    await page.locator(`${DETALHE} [data-slot="editar-instrutores"]`).click();
    expect(await oferecidos(page), "a amostra tem três habilitados").toBe(3);

    const outra = await context.newPage();
    await trocarHabilitacao(outra, false);
    await expect
      .poll(() => oferecidos(page), { message: "a lista só mudaria com F5", timeout: 20_000 })
      .toBe(2);

    await trocarHabilitacao(outra, true);
    await expect
      .poll(() => oferecidos(page), { message: "a lista só mudaria com F5", timeout: 20_000 })
      .toBe(3);
    await outra.close();
  });

  test("na MESMA aba, voltando à turma pelo menu", async ({ page }) => {
    test.slow();
    await irASecaoDaTurma(page, CODIGO_DA_TURMA_UM);
    await trocarHabilitacao(page, false);

    await page
      .getByRole("navigation", { name: "Navegação principal" })
      .getByRole("link", { name: "Turmas", exact: true })
      .click();
    await clicarNaTurmaDaLista(page, CODIGO_DA_TURMA_UM);
    await abrirDetalhe(page, DISCIPLINA_SEM_UE.nome);
    await page.locator(`${DETALHE} [data-slot="editar-instrutores"]`).click();
    expect(await oferecidos(page)).toBe(2);

    await trocarHabilitacao(page, true);
  });
});
