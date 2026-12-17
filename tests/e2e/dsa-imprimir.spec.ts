/**
 * O DSA impresso, **por clique** (`RF-PDF-01`, `RF-DSA-06`, `FR-036`, `FR-036.1`, `FR-039`,
 * `SC-001`, `SC-011`, `SC-013`, `SC-014`, `SC-015` · spec 013, PR 3).
 *
 * ⚠️ **O CASO QUE DISCRIMINA É O DA ASSINATURA POR DATA, e ele exigiu SEMEAR DADO** (`T086`). Medido
 * no remoto em 05/10/2026: `responsaveis_curso` tem **uma só** vigência por papel, então **qualquer**
 * semana resolve para a mesma pessoa — o caso de abril e o de julho dariam o **mesmo veredito antes
 * e depois** de a resolução por data existir, que é o que o DoD 8 proíbe chamar de teste. A semente
 * cria **duas** vigências de `elaborador` no curso, e aqui se lê qual venceu pelo nome de guerra.
 *
 * ⚠️ **A CONTAGEM DE PÁGINAS TEM CONTROLE POSITIVO, e sem ele a asserção não vale nada.** Um
 * contador quebrado que devolvesse sempre `1` passaria no `SC-001` com um documento de cinco
 * páginas. O controle imprime o **mesmo** documento em retrato e ampliado, e exige **mais de uma**
 * página — provando que o contador sabe contar acima de um.
 *
 * ⚠️ **`goto` SÓ ONDE O PERCURSO JÁ FOI PROVADO.** O caminho *grade → Imprimir* é exercitado por
 * clique no primeiro caso e na jornada (`dsa-jornada.spec.ts`); os demais vão direto à semana para
 * medir **o papel**, que é o que eles existem para medir.
 */
import { expect, test, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

import { apagarConta, chaveLocal, criarConta, emailDeTeste, entrar } from "./conta-de-teste";
import {
  ANO,
  ANO_A_FRENTE,
  ASSINANTE_DE_ABRIL,
  ASSINANTE_DE_JULHO,
  ASSINANTE_ENCARREGADO,
  CONTEUDO_A_FRENTE,
  DATA_A_FRENTE,
  limparDsa,
  SEGUNDA,
  SEMANA,
  SEMANA_A_FRENTE,
  SEMANA_DE_JULHO,
  semearDsa,
  TA_A_FRENTE,
  type DsaSemeado,
} from "./dsa-de-teste";
import { dataParaLeitura } from "@/lib/formato/data";

import { irAFichaDaTurma } from "./navegar-turmas";
import { irParaASemanaDoDia } from "./percurso-do-dsa";

let EMAIL = "";
/** Spec 046 (item 7): quem publica assina à direita. Para ver o responsável CADASTRADO, a conta não pode publicar. */
let EMAIL_DO_OPERADOR = "";
let SEMEADO: DsaSemeado;
let PROCESSO = 0;

const DOCUMENTO = '[data-slot="dsa-impresso"]';

test.beforeAll(async ({}, info) => {
  PROCESSO = info.workerIndex;
  EMAIL = emailDeTeste("dsaimprimir", PROCESSO);
  await criarConta(EMAIL, `USR-DSAI-${PROCESSO}`);
  EMAIL_DO_OPERADOR = emailDeTeste("dsaimprimirop", PROCESSO);
  await criarConta(EMAIL_DO_OPERADOR, `USR-DSAIO-${PROCESSO}`, "operador");
  SEMEADO = await semearDsa(PROCESSO, EMAIL);
});

test.afterAll(async () => {
  await limparDsa(SEMEADO);
  await apagarConta(EMAIL);
  await apagarConta(EMAIL_DO_OPERADOR);
});

/**
 * Quantas páginas tem um PDF do Chromium.
 *
 * ⚠️ **`/Type /Page` CASA COM `/Type /Pages`, E O `[^s]` É O QUE SEPARA OS DOIS.** O nó da árvore é
 * `/Pages` e existe **uma vez** por documento: sem o recorte, toda contagem sairia com uma página a
 * mais — e um documento de uma página passaria por dois.
 */
function paginasDoPdf(pdf: Buffer): number {
  const bytes = pdf.toString("latin1");
  return (bytes.match(/\/Type\s*\/Page[^s]/g) ?? []).length;
}

/** Abre a impressão de uma semana, direto. */
async function abrirAImpressao(
  page: Page,
  semana: number,
  ano = ANO,
  email = EMAIL,
): Promise<void> {
  await entrar(page, email);
  await page.goto(
    `/print/dsa?turma=${encodeURIComponent(SEMEADO.turmaComRelogio)}&semana=${semana}&ano=${ano}`,
  );
  await expect(page.locator(DOCUMENTO)).toBeVisible();
}

test.describe("`RF-PDF-01` · do botão ao papel, por clique", () => {
  /*
   * ⚠️ **SPEC 016, FR-005.1 (Q-9): O CABEÇALHO DOS DIAS COM O ANO, E A FOLHA AINDA EM UMA PÁGINA A4.** Até
   * 18/10/2026 o papel escrevia `SEG 06/04`, por um formatador próprio. A data mais larga não pode empurrar
   * o DSA para uma segunda página (`RF-PDF-01`).
   */
  test("menu Turmas → turma → DSA → Imprimir: os dias com o ano, numa página A4", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await irAFichaDaTurma(page, EMAIL, SEMEADO.turmaComRelogio);
    await page.locator('[data-slot="abrir-o-dsa"]').click();
    await irParaASemanaDoDia(page, SEGUNDA, SEMANA, ANO);
    await page.locator('[data-slot="imprimir-dsa"]').click();
    await expect.poll(() => new URL(page.url()).pathname).toBe("/print/dsa");
    await expect(page.locator(DOCUMENTO)).toBeVisible();

    const dias = page.locator(`${DOCUMENTO} .dsa4-cabeca-dia`);
    await expect(dias.first()).toContainText("SEG");
    await expect(dias.first()).toContainText("06/04/2026");
    for (const texto of await dias.allInnerTexts()) {
      expect(texto, "um dia do cabeçalho saiu sem o ano").toMatch(/\d{2}\/\d{2}\/\d{4}/);
    }

    const paisagem = await page.pdf({ format: "A4", landscape: true });
    expect(paginasDoPdf(paisagem), "com o ano, o DSA passou de uma página A4 paisagem").toBe(1);
  });

  test("a grade leva à impressão com os MESMOS parâmetros, e sem casca", async ({ page }) => {
    await irAFichaDaTurma(page, EMAIL, SEMEADO.turmaComRelogio);
    await page.locator('[data-slot="abrir-o-dsa"]').click();
    await page.goto(
      `/turmas/${encodeURIComponent(SEMEADO.turmaComRelogio)}/dsa?semana=${SEMANA}&ano=${ANO}`,
    );

    await page.locator('[data-slot="imprimir-dsa"]').click();

    /*
     * ⚠️ **`expect.poll` E NÃO `page.url()` DIRETO — a primeira redação reprovou por isto.** O
     * clique dispara a navegação e **não a espera**: a linha seguinte lia ainda
     * `/turmas/…/dsa`, e a mensagem (*"esperado /print/dsa, recebido /turmas/…"*) se lê como
     * *"o botão não leva ao lugar certo"*, quando o botão estava certo e a medição era cedo demais.
     */
    await expect.poll(() => new URL(page.url()).pathname).toBe("/print/dsa");

    const url = new URL(page.url());
    expect(url.searchParams.get("turma")).toBe(SEMEADO.turmaComRelogio);
    expect(url.searchParams.get("semana")).toBe(String(SEMANA));
    expect(url.searchParams.get("ano")).toBe(String(ANO));

    await expect(page.locator(DOCUMENTO)).toBeVisible();
    /*
     * ⚠️ **SEM CASCA, SEM MENU E SEM FAIXA DE AMBIENTE** — é o contrato da rota: *"a rota é só o
     * documento"*. A faixa existe no HTML (ela vem do layout RAIZ, que um layout aninhado envolve
     * em vez de substituir) e é **escondida pelo CSS desta rota**: o que se mede é a visibilidade,
     * não a ausência do nó.
     */
    await expect(page.locator('[data-slot="casca-do-app"]')).toHaveCount(0);
    await expect(page.locator('[data-slot="navegacao-lateral"]')).toHaveCount(0);
    await expect(page.locator('[data-slot="faixa-de-ambiente"]')).not.toBeVisible();
    /* E nenhum botão: `window.print()` é de quem imprime. */
    await expect(page.locator(`${DOCUMENTO} button`)).toHaveCount(0);
  });

  test("o cabeçalho traz a organização, a semana do curso e a semana em DD/MM/AAAA", async ({
    page,
  }) => {
    await abrirAImpressao(page, SEMANA);
    const documento = page.locator(DOCUMENTO);
    await expect(documento).toContainText("CIAARA");
    await expect(documento).toContainText(
      "CENTRO DE INSTRUÇÃO E ADESTRAMENTO ALMIRANTE RADLER DE AQUINO",
    );
    await expect(documento).toContainText("Detalhe Semanal de Aulas");
    /*
     * ⚠️ **"SEMANA N DE T" NO LUGAR DO «Nº»** (spec 016, FR-009.2): a semente abre a turma em 05/01/2026
     *    e a fecha em 18/12/2026 — 50 semanas —, e a semana de 06/04 é a 14ª.
     */
    await expect(page.locator('[data-slot="dsa-semana"]')).toHaveText("Semana do curso: 14 de 50");
    await expect(page.locator('[data-slot="dsa-numero"]')).toHaveCount(0);
    /*
     * ⚠️ **O INTERVALO VAI ATÉ SÁBADO, E ISSO É A `Q-4` FUNCIONANDO — não um erro de conta.** A
     * semente lança um bloco em **11/04**, e a coluna de sábado abre **por haver lançamento nele**,
     * independentemente de `?sabado=`: esconder um fato gravado porque um parâmetro de tela está em
     * `nao` seria esconder o lançamento. A planilha vigente do `C-Ap-HN` tem **oito** sábados
     * lançados (medido), e é esse o caso real.
     */
    await expect(page.locator('[data-slot="dsa-intervalo"]')).toContainText(
      "06/04/2026 a 11/04/2026",
    );
  });
});

test.describe("`SC-001` · cabe em UMA página A4 paisagem", () => {
  test("⚠️ a semana cheia dá 1 página — e o contador sabe contar mais de uma", async ({ page }) => {
    await abrirAImpressao(page, SEMANA);

    const paisagem = await page.pdf({ format: "A4", landscape: true });
    const paginas = paginasDoPdf(paisagem);
    expect(paginas, "não consegui contar as páginas do PDF").toBeGreaterThan(0);
    expect(paginas, "o DSA da semana passou de uma página A4 paisagem").toBe(1);

    /*
     * ⚠️ **O CONTROLE POSITIVO.** O mesmo documento em RETRATO e ampliado **tem** de passar de uma
     * página; sem este caso, um contador que devolvesse sempre `1` aprovaria um DSA de cinco
     * páginas, que é o defeito que o `SC-001` existe para impedir.
     */
    const retrato = await page.pdf({ format: "A4", landscape: false, scale: 2 });
    expect(
      paginasDoPdf(retrato),
      "o contador devolveu 1 até para um documento que não cabe — ele não está medindo",
    ).toBeGreaterThan(1);
  });
});

test.describe("`SC-011` · o bloco que atravessa o almoço sai em DOIS cartões", () => {
  /*
   * ⚠️ **É A CORREÇÃO DO `D-3`, medido 64 vezes no CAHO e 50 no C-Espc-FR**: a planilha imprimia
   * *"09:30 as 13:50"* para 4 TA que atravessam o almoço — um horário contínuo que inclui o
   * intervalo. A semente lança 4 TA a partir do 3º na G45, cujo almoço fica entre o 5º e o 6º: na
   * grade do modelo v4 isso são **dois cartões**, 3 TA de manhã e 1 à tarde, com o almoço entre eles.
   */
  test("o bloco de 4 TA vira dois cartões, um de cada lado do almoço", async ({ page }) => {
    await abrirAImpressao(page, SEMANA);
    const manha = page.locator(
      `${DOCUMENTO} [data-slot="dsa-cartao"][data-partes="2"][data-parte="1"]`,
    );
    const tarde = page.locator(
      `${DOCUMENTO} [data-slot="dsa-cartao"][data-partes="2"][data-parte="2"]`,
    );
    await expect(manha.first()).toBeVisible();
    await expect(manha.first()).toContainText("3 TA");
    await expect(tarde.first()).toContainText("1 TA");

    const almoco = await page.locator(`${DOCUMENTO} .dsa4-almoco`).boundingBox();
    const caixaDaManha = await manha.first().boundingBox();
    const caixaDaTarde = await tarde.first().boundingBox();
    expect(almoco && caixaDaManha && caixaDaTarde, "não consegui medir a grade").toBeTruthy();
    /* O primeiro acaba antes do almoço e o segundo começa depois dele — nunca um cartão só. */
    expect((caixaDaManha?.y ?? 0) + (caixaDaManha?.height ?? 0)).toBeLessThanOrEqual(
      almoco?.y ?? 0,
    );
    expect(caixaDaTarde?.y ?? 0).toBeGreaterThanOrEqual((almoco?.y ?? 0) + (almoco?.height ?? 0));
  });
});

test.describe("o Estudo Individual só lançado (Bloco 15) e o dia de feriado", () => {
  /*
   * ⚠️ **BLOCO 15 (spec 030, `FR-004`): A LINHA FIXA SAIU.** Até 29/10/2026 cada dia útil sem EI lançado ganhava o cartão
   *    *ESTUDO INDIVIDUAL · EI* (5 nesta semana: seis dias menos o feriado) — e era ele que "voltava" depois de excluir o
   *    EI. A semente não lança EI: o papel não tem cartão de Estudo Individual nenhum.
   */
  test("⚠️ sem EI lançado, o papel não tem cartão de Estudo Individual", async ({ page }) => {
    await abrirAImpressao(page, SEMANA);
    await expect(page.locator(DOCUMENTO)).toBeVisible();
    await expect(
      page.locator(`${DOCUMENTO} [data-slot="dsa-cartao"][data-tipo="estudo"]`),
    ).toHaveCount(0);
  });

  test("`Q-16` · o dia de feriado de dia inteiro sai como UMA faixa com a descrição", async ({
    page,
  }) => {
    await abrirAImpressao(page, SEMANA);
    const bloqueado = page.locator('[data-slot="dsa-dia-bloqueado"]');
    await expect(bloqueado).toHaveCount(1);
    await expect(bloqueado).toContainText("Feriado de dia inteiro");
  });

  /*
   * ⚠️ **O CASO QUE DISCRIMINA** (decisão de Bernardo Villas Boas, 06/10/2026). A semente lança uma
   * aula na quarta, que é feriado de dia inteiro. Até esta correção o dia saía como a faixa do
   * bloqueio **e mais nada**: a aula existia no banco, contava na CH e não estava no papel — foi o
   * que aconteceu com o Estudo Individual de 02/10 na carga piloto do `C-Exp-Obs-ME 2026`.
   */
  test("⚠️ o dia bloqueado imprime TAMBÉM o que foi lançado nele, sobre a faixa", async ({
    page,
  }) => {
    await abrirAImpressao(page, SEMANA);
    const noFeriado = page.locator(
      `${DOCUMENTO} [data-slot="dsa-cartao"][data-dia-bloqueado="sim"]`,
    );
    await expect(noFeriado).toHaveCount(1);
    await expect(noFeriado).toContainText("Aula no dia do feriado");
    /* ⚠️ E a linha FIXA de Estudo Individual continua fora do dia sem expediente. */
    await expect(noFeriado.locator(".dsa-te")).not.toHaveText("EI");
  });
});

test.describe("⚠️ `RN-CRONOS-03` · a CH cumprida do rodapé é a ACUMULADA ATÉ A SEMANA", () => {
  /** A «CH. cumprida» que o rodapé de uma semana imprime para a disciplina comum da semente. */
  async function cumpridaNoRodape(page: Page, semana: number, ano: number): Promise<number> {
    await abrirAImpressao(page, semana, ano);
    const linha = page.locator('[data-slot="dsa-quadro-de-ch"] tbody tr').filter({
      has: page.locator("td:first-child", {
        hasText: new RegExp(`^${SEMEADO.codDisciplina}$`),
      }),
    });
    await expect(linha).toHaveCount(1);
    return Number(await linha.locator("td").nth(3).innerText());
  }

  /*
   * ⚠️ **O CASO QUE DISCRIMINA** — medido na carga piloto do `C-Exp-Obs-ME 2026` em 06/10/2026: o
   * rodapé imprimia o TOTAL da turma em toda semana (50 e 65 nas quatro), e o painel da grade, na
   * mesma semana, dizia 18 e 15. A semente tem uma aula numa semana QUE AINDA NÃO CHEGOU: o DSA de
   * abril não pode contá-la, e o da semana dela tem de contar.
   */
  test("o DSA de abril não conta a aula lançada para uma semana posterior", async ({ page }) => {
    const emAbril = await cumpridaNoRodape(page, SEMANA, ANO);
    const naSemanaAFrente = await cumpridaNoRodape(page, SEMANA_A_FRENTE, ANO_A_FRENTE);
    expect(emAbril).toBeGreaterThan(0);
    expect(naSemanaAFrente - emAbril).toBeGreaterThanOrEqual(TA_A_FRENTE);
  });
});

test.describe("⚠️ `FR-036` · as assinaturas são as da DATA DA SEMANA — o critério 3", () => {
  test("o rodapé sai PREENCHIDO — o defeito histórico não reaparece (critério 2)", async ({
    page,
  }) => {
    await abrirAImpressao(page, SEMANA, ANO, EMAIL_DO_OPERADOR);
    const assinaturas = page.locator('[data-slot="dsa-assinaturas"]');
    await expect(assinaturas).toContainText(ASSINANTE_ENCARREGADO);
    await expect(assinaturas).toContainText("Encarregado da Div. de Adm. Academica");
    /* ⚠️ E o posto sai POR EXTENSO (item 7 de 08/10/2026): a semente grava `CC`. */
    await expect(
      page.locator('[data-slot="dsa-assinatura-direita"] [data-slot="dsa-assinatura-posto"]'),
    ).toHaveText("Capitão de Corveta");
  });

  test("⚠️ O CASO QUE DISCRIMINA · abril traz quem assinava em abril; julho, quem assina em julho", async ({
    page,
  }) => {
    const esquerda = '[data-slot="dsa-assinatura-esquerda"]';

    await abrirAImpressao(page, SEMANA);
    await expect(page.locator(esquerda)).toContainText(ASSINANTE_DE_ABRIL);
    await expect(page.locator(esquerda)).not.toContainText(ASSINANTE_DE_JULHO);

    await abrirAImpressao(page, SEMANA_DE_JULHO);
    await expect(page.locator(esquerda)).toContainText(ASSINANTE_DE_JULHO);
    await expect(page.locator(esquerda)).not.toContainText(ASSINANTE_DE_ABRIL);
  });

  test("sem responsável vigente, a linha sai EM BRANCO — nunca um erro", async ({ page }) => {
    /*
     * ⚠️ 2025 é **antes** das duas vigências semeadas e antes das duas reais: nenhuma resolve. O
     * `comment on column responsaveis_curso.vigente_de` diz por que isto é honesto — *"naquela data
     * não havia responsável cadastrado"*.
     */
    await abrirAImpressao(page, 10, 2025);
    const esquerda = page.locator('[data-slot="dsa-assinatura-esquerda"]');
    await expect(esquerda).toBeVisible();
    await expect(esquerda).not.toContainText(ASSINANTE_DE_ABRIL);
    await expect(esquerda).not.toContainText(ASSINANTE_DE_JULHO);
    /* A linha onde se assina continua existindo — é ela que se assina à mão. */
    await expect(esquerda.locator(".dsa-rubrica")).toBeVisible();
  });
});

/**
 * ⚠️ **ITEM 7 DAS CORREÇÕES DE 08/10/2026** *(decisão de Bernardo Villas Boas)*: *"no campo de
 * assinatura do DSA (tela e /print/dsa), o posto/graduação sai POR EXTENSO, não abreviado […]; o
 * quadro entre parênteses continua. Só a assinatura muda; a coluna de instrutor da grade continua
 * como está."*
 *
 * ⚠️ **O PAR QUE DISCRIMINA É A MESMA SIGLA NOS DOIS LUGARES DA MESMA PÁGINA.** O instrutor da
 * semente é `1ºTEN`, e o Auxiliar de julho é `1ºTen` com o quadro `(RM2-T)`: o rodapé tem de dizer
 * `Primeiro-Tenente (RM2-T)` e o cartão, `1ºTEN`. A troca aplicada no lugar errado — no nome do
 * instrutor, ou em lugar nenhum — reprova uma das duas metades.
 *
 * ⚠️ **TUDO POR CLIQUE, e a semana é a da aula lançada à frente por isso**: é a única com aula do
 * instrutor que se alcança a partir de hoje sem dezenas de cliques — duas vezes *Próxima semana*.
 */
test.describe("⚠️ item 7 · a ASSINATURA traz o posto POR EXTENSO; a coluna de instrutor, a sigla", () => {
  const POSTO_DA_ESQUERDA =
    '[data-slot="dsa-assinatura-esquerda"] [data-slot="dsa-assinatura-posto"]';
  const POSTO_DA_DIREITA =
    '[data-slot="dsa-assinatura-direita"] [data-slot="dsa-assinatura-posto"]';

  test("ficha → Abrir o DSA → duas semanas à frente → tela → Imprimir → papel", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await irAFichaDaTurma(page, EMAIL_DO_OPERADOR, SEMEADO.turmaComRelogio);
    await page.locator('[data-slot="abrir-o-dsa"]').click();
    await expect(page.getByRole("heading", { name: "Detalhe Semanal de Aula" })).toBeVisible();

    /*
     * ⚠️ **ESPERAR A SEMANA MUDAR ANTES DO SEGUNDO CLIQUE**: o botão navega e não espera — clicado de
     * novo cedo demais, ele leva à MESMA semana seguinte, e o caso abriria a semana errada.
     */
    const semanaNaTela = page.locator('[data-slot="semana-atual"]');
    const deHoje = await semanaNaTela.innerText();
    await page.locator('[data-acao="semana-proxima"]').click();
    await expect(semanaNaTela).not.toHaveText(deHoje);
    await page.locator('[data-acao="semana-proxima"]').click();
    /*
     * Bloco 15 (`FR-009`): a segunda-feira abre o intervalo curto da linha única — *"dd/mm a dd/mm/aaaa"*.
     * ⚠️ Bloco 22: a semana À FRENTE é relativa a hoje, e quando ela atravessa o ano a linha traz as datas inteiras
     *    (*"28/12/2026 a 01/01/2027"*, D-25 da spec 030) — o CI do PR #119 reprovou assim em 14/12/2026. O que o caso
     *    prova é a segunda-feira abrindo o intervalo; o ano depois dela é opcional.
     */
    await expect(semanaNaTela).toContainText(
      new RegExp(`${dataParaLeitura(DATA_A_FRENTE).slice(0, 5)}(/\\d{4})? a `),
    );

    /* ── 1. Na tela: a grade com a sigla, o rodapé por extenso ───────────────────────────── */
    const cartaoNaTela = page
      .locator('[data-slot="grade-da-semana"] [data-slot="dsa-cartao"]')
      .filter({ hasText: CONTEUDO_A_FRENTE });
    await expect(cartaoNaTela).toHaveCount(1);
    await expect(cartaoNaTela).toContainText("1ºTEN");
    await expect(cartaoNaTela).not.toContainText("Primeiro-Tenente");

    const assinaturasNaTela = page.locator('[data-slot="tela-assinaturas"]');
    await expect(assinaturasNaTela).toContainText("Primeiro-Tenente (RM2-T) JOAQUIM DE JULHO");
    await expect(assinaturasNaTela).toContainText("Capitão de Corveta ERNESTO ENCARREGADO");
    await expect(assinaturasNaTela).not.toContainText(/1º\s*ten/i);
    await expect(assinaturasNaTela).not.toContainText(/\bCC\b/);

    /*
     * ⚠️ **ITEM 3 DA CONFERÊNCIA DO PR #40 (08/10/2026): o «lançado à frente» SAIU DA TELA** — nem
     * marca no cartão, nem frase no rodapé. É esta a semana que tem aula à frente, então é aqui que a
     * ausência discrimina. E o papel também não a traz (dúvida 2, abaixo).
     */
    await expect(cartaoNaTela).not.toContainText("lançado à frente");
    await expect(page.locator('[data-slot="rodape-da-semana"]')).not.toContainText(
      "ainda não chegaram",
    );

    /* ── 2. No papel, pelo botão Imprimir ─────────────────────────────────────────────────── */
    await page.locator('[data-slot="imprimir-dsa"]').click();
    /* ⚠️ A tela também tem cartões: sem esperar a URL, as asserções seguintes leriam a tela. */
    await page.waitForURL(/\/print\/dsa/);
    expect(new URL(page.url()).searchParams.get("semana")).toBe(String(SEMANA_A_FRENTE));
    const documento = page.locator(DOCUMENTO);
    await expect(documento).toBeVisible();

    await expect(page.locator(POSTO_DA_ESQUERDA)).toHaveText("Primeiro-Tenente (RM2-T)");
    await expect(page.locator(POSTO_DA_DIREITA)).toHaveText("Capitão de Corveta");

    const cartaoNoPapel = documento
      .locator('[data-slot="dsa-cartao"]')
      .filter({ hasText: CONTEUDO_A_FRENTE });
    await expect(cartaoNoPapel).toHaveCount(1);
    await expect(cartaoNoPapel).toContainText("1ºTEN");
    await expect(cartaoNoPapel).not.toContainText("Primeiro-Tenente");
    /* ⚠️ Tela e papel iguais (dúvida 2 do PR #40): a frase do «lançado à frente» saiu do papel também. */
    await expect(page.locator('[data-slot="dsa-a-frente"]')).toHaveCount(0);
  });

  test("sem quadro cadastrado, nada entre parênteses — abril sai só `Primeiro-Tenente`", async ({
    page,
  }) => {
    await abrirAImpressao(page, SEMANA);
    await expect(page.locator(POSTO_DA_ESQUERDA)).toHaveText("Primeiro-Tenente");
  });
});

/**
 * ⚠️ **ITEM 4 DA CONFERÊNCIA DO PR #40** *(decisão de Bernardo Villas Boas, 08/10/2026)*: *"os campos
 * das duas assinaturas vêm preenchidos com o resolvido hoje e podem ser EDITADOS antes de imprimir
 * (alguém assina no lugar de outro, ou a pessoa não está cadastrada). O que foi editado vai para a
 * IMPRESSÃO. NÃO grava no cadastro nem no banco («imprimiu, imprimiu»)."*
 *
 * ⚠️ **AS DUAS METADES SÃO MEDIDAS, e só as duas juntas provam o pedido**: o papel traz o editado
 * **e** `responsaveis_curso` sai do percurso idêntico ao que entrou — lido pelo cliente de serviço,
 * que enxerga a linha sem depender de RLS. Uma edição que gravasse no cadastro passaria na primeira
 * metade e reprovaria na segunda.
 */
test.describe("⚠️ item 4 · assinatura editada na tela vai para o papel, e o banco não muda", () => {
  const servico = () =>
    createClient(chaveLocal("API_URL"), chaveLocal("SECRET_KEY"), {
      auth: { persistSession: false, autoRefreshToken: false },
    });

  /** A linha do Encarregado semeada por `semearDsa` para este processo. */
  async function linhaDoEncarregado() {
    const { data, error } = await servico()
      .from("responsaveis_curso")
      .select("codigo, nome_completo, posto_graduacao, especialidade, funcao_descricao, editado_em")
      .eq("codigo", `DSA-E2D${PROCESSO}-ENC-1`)
      .single();
    if (error) throw new Error(`não li o responsável semeado: ${error.message}`);
    return data as {
      readonly codigo: string;
      readonly nome_completo: string | null;
      readonly posto_graduacao: string | null;
      readonly especialidade: string | null;
      readonly funcao_descricao: string;
      readonly editado_em: string | null;
    };
  }

  test("ficha → Abrir o DSA → semana pela data → Editar → Imprimir → papel com o editado", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const antes = await linhaDoEncarregado();

    await irAFichaDaTurma(page, EMAIL_DO_OPERADOR, SEMEADO.turmaComRelogio);
    await page.locator('[data-slot="abrir-o-dsa"]').click();
    await expect(page.getByRole("heading", { name: "Detalhe Semanal de Aula" })).toBeVisible();
    await irParaASemanaDoDia(page, SEGUNDA, SEMANA, ANO);

    /* ── 1. Na tela: vem preenchido com o resolvido, e se edita ──────────────────────────── */
    const direita = page.locator('[data-slot="tela-assinatura-direita"]');
    await expect(direita).toContainText(`Capitão de Corveta ${antes.nome_completo ?? ""}`);
    await direita.locator('[data-acao="editar-assinatura-direita"]').click();

    const nome = page.getByLabel("Nome — assinatura à direita");
    const posto = page.getByLabel("Posto/graduação, por extenso — assinatura à direita");
    await expect(nome).toHaveValue(antes.nome_completo ?? "");
    await expect(posto).toHaveValue("Capitão de Corveta");

    await nome.fill("SUBSTITUTO DO ENCARREGADO");
    await posto.fill("Capitão-Tenente");
    // Spec 022 (Bloco 7, FR-002): os campos moram num diálogo; *Pronto* fecha, e a edição fica.
    await page.getByRole("dialog").getByRole("button", { name: "Pronto" }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    /* A prévia acompanha, e diz que a edição é só desta impressão. */
    await expect(direita).toContainText("Capitão-Tenente SUBSTITUTO DO ENCARREGADO");
    await expect(direita.locator('[data-slot="tela-assinatura-aviso"]')).toBeVisible();
    await expect(page.locator('[data-slot="imprimir-dsa"]')).toHaveAttribute(
      "data-assinatura-editada",
      "sim",
    );

    /* ── 2. No papel, pelo botão Imprimir ─────────────────────────────────────────────────── */
    await page.locator('[data-slot="imprimir-dsa"]').click();
    await page.waitForURL(/\/print\/dsa/);
    const url = new URL(page.url());
    expect(url.searchParams.get("semana")).toBe(String(SEMANA));
    expect(url.searchParams.get("dir_nome")).toBe("SUBSTITUTO DO ENCARREGADO");
    /* Só o editado viaja: a função e o lado esquerdo não entraram no endereço. */
    expect(url.searchParams.has("dir_funcao")).toBe(false);
    expect(url.searchParams.has("esq_nome")).toBe(false);

    await expect(page.locator(DOCUMENTO)).toBeVisible();
    const papel = page.locator('[data-slot="dsa-assinatura-direita"]');
    await expect(papel).toContainText("SUBSTITUTO DO ENCARREGADO");
    await expect(papel.locator('[data-slot="dsa-assinatura-posto"]')).toHaveText("Capitão-Tenente");
    await expect(papel).toContainText("Encarregado da Div. de Adm. Academica");
    await expect(papel).not.toContainText(antes.nome_completo ?? "?");
    /* O lado que ninguém editou continua o resolvido pela data. */
    await expect(page.locator('[data-slot="dsa-assinatura-esquerda"]')).toContainText(
      ASSINANTE_DE_ABRIL,
    );

    /* ── 3. E o banco não mudou: «imprimiu, imprimiu» ─────────────────────────────────────── */
    expect(await linhaDoEncarregado()).toEqual(antes);
  });
});

test.describe("`SC-014` · o rodapé traz só o que aparece na semana", () => {
  test("a tabela de CH lista a disciplina da semana, e a legenda só as siglas usadas", async ({
    page,
  }) => {
    await abrirAImpressao(page, SEMANA);
    const quadro = page.locator('[data-slot="dsa-quadro-de-ch"]');
    await expect(quadro).toBeVisible();
    await expect(quadro).toContainText(SEMEADO.codDisciplina);
    await expect(quadro).toContainText("CH. prevista");

    /* ⚠️ A disciplina de TFM existe no curso e **não** é lançada nesta semana: não entra. */
    await expect(quadro).not.toContainText(SEMEADO.codDisciplinaTfm);

    /*
     * ⚠️ **SÓ AS SIGLAS USADAS — E O «EI» SÓ COM ESTUDO INDIVIDUAL LANÇADO** (Bloco 15, `FR-004`): até 29/10/2026 a linha
     *    fixa punha o «EI —» na legenda de toda semana. A semente (`dsa-de-teste.ts`) não lança EI nem grava técnica
     *    nas aulas: nenhuma sigla é usada, e a legenda não aparece.
     */
    await expect(page.locator(DOCUMENTO)).toBeVisible();
    await expect(page.locator('[data-slot="dsa-legenda"]')).toHaveCount(0);
  });

  test("a nota do Estudo Individual e a linha de OBSERVAÇÕES, em branco", async ({ page }) => {
    await abrirAImpressao(page, SEMANA);
    await expect(page.locator('[data-slot="dsa-nota-do-ei"]')).toContainText(
      "É FACULTADO AO ALUNO PERMANECER A BORDO PARA ESTUDO INDIVIDUAL.",
    );
    /*
     * ⚠️ **NENHUM DOS PDFs MEDIDOS TEM ESTE CAMPO, e o `RF-DSA-06` o exige LITERALMENTE** — decisão
     * de Bernardo (`H8`, opção **a**): a linha sai **vazia**, para escrever à mão.
     */
    const observacoes = page.locator('[data-slot="dsa-observacoes"]');
    await expect(observacoes).toContainText("OBSERVAÇÕES:");
    await expect(observacoes.locator(".dsa-observacoes")).toHaveText("");
  });

  test("o `Gerado em` sai com data e hora", async ({ page }) => {
    await abrirAImpressao(page, SEMANA);
    await expect(page.locator('[data-slot="dsa-gerado-em"]')).toContainText(
      /Gerado em: \d{2}\/\d{2}\/\d{4}/,
    );
  });
});

test.describe("⚠️ `SC-013` · nenhuma cadeia técnica chega ao papel", () => {
  test("o documento não tem `undefined`, `null`, `NaN`, `#REF!` nem identificador", async ({
    page,
  }) => {
    await abrirAImpressao(page, SEMANA);
    /*
     * ⚠️ **A VARREDURA É DO TEXTO VISÍVEL, não do HTML.** `page.content()` traz `data-slot`,
     * `className` e os identificadores de chave de render — e eles **não** são impressos. Medir o
     * HTML acusaria o que está certo, que é o modo de falha da regra 9.1.1 pelo avesso.
     */
    const texto = (await page.locator(DOCUMENTO).innerText()).toLowerCase();
    for (const proibido of ["undefined", "null", "nan", "#ref!", "#n/a", "invalid date"]) {
      expect(texto, `o papel saiu com "${proibido}"`).not.toContain(proibido);
    }
    /* Nenhum `uuid` — o formato de 8-4-4-4-12. */
    expect(texto).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/);
  });
});

test.describe("`SC-015` · a semana sem lançamento imprime, com o aviso NA TELA antes", () => {
  test("o aviso aparece ao lado do botão, e o papel sai mesmo assim", async ({ page }) => {
    /* A semana 40 de 2026 não tem lançamento nenhum na semente. */
    await entrar(page, EMAIL);
    await page.goto(
      `/turmas/${encodeURIComponent(SEMEADO.turmaComRelogio)}/dsa?semana=40&ano=${ANO}`,
    );
    const avisos = page.locator('[data-slot="avisos-da-impressao"]');
    await expect(avisos).toBeVisible();
    await expect(avisos).toContainText("Nenhum Tempo de Aula está lançado nesta semana");
    /* ⚠️ **O AVISO NÃO BLOQUEIA** (`RN-DEG-02`): o botão continua clicável. */
    await page.locator('[data-slot="imprimir-dsa"]').click();
    /* ⚠️ A tela também mostra o documento: só a URL prova que se chegou ao papel. */
    await page.waitForURL(/\/print\/dsa/);
    await expect(page.locator(DOCUMENTO)).toBeVisible();
    /* E o papel sai só com os dias — sem a linha fixa de Estudo Individual (Bloco 15). */
    await expect(page.locator(`${DOCUMENTO} [data-slot="dsa-cartao"]`)).toHaveCount(0);
  });

  test("⚠️ e o aviso NÃO vai para o papel — ele é da tela", async ({ page }) => {
    await abrirAImpressao(page, 40);
    await expect(page.locator('[data-slot="avisos-da-impressao"]')).toHaveCount(0);
    const texto = await page.locator(DOCUMENTO).innerText();
    expect(texto).not.toContain("Nenhum Tempo de Aula");
  });
});

test.describe("o porteiro da rota de impressão", () => {
  test("sem `?turma=`, `not-found` — e não uma folha em branco", async ({ page }) => {
    await entrar(page, EMAIL);
    await page.goto("/print/dsa");

    /*
     * ⚠️ **MEDIDO: O `notFound()` DESTA ROTA CHEGA COM HTTP 200, e isso NÃO é defeito.** A primeira
     * redação deste caso exigia `404` e reprovou com `200`. A causa é o `loading.tsx` do segmento:
     * com ele, o Next **começa a transmitir** a resposta antes de o componente terminar, o cabeçalho
     * já foi enviado quando o `notFound()` dispara, e a tela de *não encontrado* vem no corpo
     * transmitido. ⚠️ **O que o requisito pede é que NÃO SAIA DOCUMENTO** — e é isso que se mede:
     * conferir o código de situação mediria a transmissão, não o porteiro.
     */
    await expect(page.locator(DOCUMENTO)).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Página não encontrada" })).toBeVisible();
  });
});
