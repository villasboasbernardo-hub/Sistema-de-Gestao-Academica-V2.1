/**
 * **Bloco 10 — padrões de tela**, por clique e conferido no banco (spec 025; `docs/correcoes/padroes-de-tela.md`).
 *
 * > *"RT-1 ações no canto superior direito, enfileiradas, ícones com dica; a dica é só o verbo. RT-2 tudo que se cadastra
 * > tem Editar, Desativar/Reativar e Excluir (permanente, com alerta). (…) RT-5 todo gráfico é interativo. RT-6 seletor
 * > de ano (…) todos os módulos mostram só o ano selecionado."* — Bernardo Villas Boas, 24/10/2026
 *
 * ⚠️ **OS CASOS QUE DISCRIMINAM** (DoD 8): a turma com uma aula tem o *Excluir* desabilitado com a dica; a turma sem
 *    registro sai — pela ficha e pela linha da aba Turmas do curso —, e o banco confirma (`count` zero e o rastro). A
 *    linha do calendário sem semana salva sai; o ano escolhido numa tela vale na outra.
 * ⚠️ **A PROVA É A TELA E O BANCO** (PEND-016-2): toda gravação é conferida por leitura do banco, não pelo campo.
 * ⚠️ **IDEMPOTENTE** (regra 9.1): a semente apaga e refaz turmas e disciplinas a cada execução; o curso fica, e o rastro
 *    das exclusões (só de acréscimo) aponta para `id`s que a execução seguinte não reusa.
 */
import { expect, test, type Locator, type Page } from "@playwright/test";

import { semanaIsoDe } from "@/lib/dominio/carga-semanal";
import { hojeNaCiaara } from "@/lib/formato/ano-corrente";
import { dataParaLeitura } from "@/lib/formato/data";

import {
  bancoDoBloco2,
  limparBloco2,
  maisDias,
  semearBloco2,
  type Bloco2Semeado,
} from "./bloco-2-de-teste";
import { prenderAlertaDeFaixa } from "./alerta-de-faixa-de-teste";
import { apagarConta, criarConta, emailDeTeste, entrar } from "./conta-de-teste";
import { abrirAbaDoCurso, irAoCursoPorClique } from "./navegar-curso";
import { irAFichaDaTurma } from "./navegar-turmas";
import { abrirPainel, escolherAno } from "./paineis";
import { abrirPainelDeFiltros } from "./filtros";

const MENU = (page: Page) => page.getByRole("navigation", { name: "Navegação principal" });

let SEMEADO: Bloco2Semeado;
let SIGLA = "";
let INSTRUTOR = "";
let EMAIL = "";
const ANO = Number(hojeNaCiaara().slice(0, 4));
const feriado = { id: "", codigo: "", descricao: "" };

test.beforeAll(async ({}, info) => {
  const p = info.workerIndex;
  SIGLA = `CUR-B10E${p}`;
  INSTRUTOR = `B10E-INS-${p}`;
  SEMEADO = await semearBloco2({
    sigla: SIGLA,
    nome: `Curso do Bloco 10 ${p}`,
    disciplinas: [
      { cod: "X", nome: "Disciplina dez", ch: 30 },
      { cod: "II", nome: "Disciplina dois", ch: 20 },
      { cod: "I", nome: "Disciplina um", ch: 10 },
    ],
    turmas: [
      {
        chave: "T1",
        ano: ANO,
        status: "planejada",
        inicio: `${ANO}-03-02`,
        termino: `${ANO}-11-30`,
      },
      { chave: "T2", ano: ANO, status: "ativa", inicio: `${ANO}-03-02`, termino: `${ANO}-11-30` },
      {
        chave: "T3",
        ano: ANO,
        status: "planejada",
        inicio: `${ANO}-03-02`,
        termino: `${ANO}-11-30`,
      },
    ],
    aulas: [{ sufixo: "A1", turma: "T2", cod: "I", data: `${ANO}-03-03`, tempos: 2, taInicial: 1 }],
    instrutorCodigo: INSTRUTOR,
  });
  EMAIL = emailDeTeste("bloco-10", p);
  await criarConta(EMAIL, `USR-B10E-${p}`);

  feriado.descricao = `B10E feriado ${p}`;
  const banco = bancoDoBloco2();
  await banco.from("feriados").delete().eq("descricao", feriado.descricao);
  const { data, error } = await banco
    .from("feriados")
    .insert({
      ano: ANO,
      data: `${ANO}-12-28`,
      descricao: feriado.descricao,
      impacto: "informativo",
      status: "ativo",
    })
    .select("id, codigo")
    .single();
  if (error) throw new Error(`feriado da amostra: ${error.message}`);
  Object.assign(feriado, data);
});

test.afterAll(async () => {
  await bancoDoBloco2().from("feriados").delete().eq("descricao", feriado.descricao);
  await apagarConta(EMAIL);
  await limparBloco2(SIGLA, INSTRUTOR);
});

const turma = (chave: string) => SEMEADO.turmas[chave] as { id: string; codigo: string };

async function turmaNoBanco(id: string): Promise<number> {
  const { count } = await bancoDoBloco2()
    .from("turmas")
    .select("id", { count: "exact", head: true })
    .eq("id", id);
  return count ?? 0;
}

/** O intervalo como a coluna «Janela prevista» o escreve: `DD/MM/AAAA a DD/MM/AAAA`. */
function intervalo(janela: { readonly inicio: string; readonly termino: string }): string {
  return `${dataParaLeitura(janela.inicio)} a ${dataParaLeitura(janela.termino)}`;
}

/**
 * As semanas ISO do `ano` que o intervalo toca, como o alerta as escreve (`N/AAAA`), em ordem — só as do ano escolhido
 * (D-41 da spec 025). Conta dia a dia pela `semanaIsoDe`, sem passar pela janela da carga que o caso prova.
 */
function semanasNoAno(
  janela: { readonly inicio: string; readonly termino: string },
  ano: number,
): string[] {
  const vistas = new Set<string>();
  for (let dia = janela.inicio; dia <= janela.termino; dia = maisDias(dia, 1)) {
    const semana = semanaIsoDe(dia);
    if (semana?.ano === ano) vistas.add(`${semana.numero}/${semana.ano}`);
  }
  return [...vistas];
}

/** As semanas que o alerta lilás nomeia, `N/AAAA`, na ordem em que aparecem. */
async function semanasDoAlerta(alerta: Locator): Promise<string[]> {
  const linhas = await alerta.locator("li").allInnerTexts();
  return linhas.map((l) => /^Semana (\d+\/\d{4}) /.exec(l)?.[1] ?? l);
}

async function rastroDe(id: string): Promise<number> {
  const { count } = await bancoDoBloco2()
    .from("exclusoes_registradas")
    .select("id", { count: "exact", head: true })
    .eq("registro_id", id);
  return count ?? 0;
}

test.describe("item 1 · a ficha da turma", () => {
  test("identificação limpa, a barra no topo direito na ordem do pedido, e os oito cartões juntos", async ({
    page,
  }) => {
    await irAFichaDaTurma(page, EMAIL, turma("T2").codigo);
    const cabecalho = page.locator('[data-slot="cabecalho-da-turma"]');
    await expect(cabecalho.locator('[data-slot="curso-da-turma"]')).toContainText(
      `${SIGLA} — Curso do Bloco 10`,
    );
    await expect(cabecalho.locator('[data-slot="curriculo-da-turma"]')).toContainText("Currículo");
    await expect(page.locator('[data-slot="voltar-as-turmas"]')).toHaveCount(0);

    const ordem = await cabecalho
      .locator('[data-slot="barra-de-acoes"] [data-acao]')
      .evaluateAll((els) => els.map((e) => e.getAttribute("data-slot")));
    expect(ordem).toEqual([
      "abrir-o-dsa",
      // Spec 035 (Épico 7, 08/12/2026): o cronograma da turma, logo depois do DSA — a permissão é a da página de destino.
      "abrir-o-cronograma",
      "baixar-planilha-de-contingencia",
      "editar-turma",
      "arquivar-turma",
      // Spec 035 (terceira emenda, D-E21): a T2 tem aula, e para o Admin o Excluir é o das contagens e do código digitado.
      "excluir-turma-com-registros",
    ]);

    // RT-1: a dica é só o verbo; o nome acessível diz o resto.
    await cabecalho.locator('[data-slot="editar-turma"]').hover();
    await expect(page.getByRole("tooltip")).toHaveText("Editar");

    // RT-7: os cartões de andamento, tetos e avaliações numa grade só — 14 desde o Bloco 30 (palestras e APOINST); 12 desde o 17 (a situação, a CH
    // restante, os dias úteis e a CH disponível entraram).
    await expect(
      page.locator('[data-slot="grade-de-indicadores"] [data-slot="card-kpi"]'),
    ).toHaveCount(14);
    // O fim da página não tem mais *Editar turma*.
    await expect(page.locator('[data-slot="abrir-edicao-da-turma"]')).toHaveCount(0);
  });

  test("D-COR-6 emendada pela D-E21 · a turma com aula: o Admin vê UM Excluir, o das contagens, e cancelar não apaga", async ({
    page,
  }) => {
    /*
     * ⚠️ Spec 035 (terceira emenda, 08/12/2026, D-E21): o Excluir desabilitado («tem registros: use Arquivar») continua
     *    para quem não tem `exclusao_de_turma_com_registros` (provado em `tests/invariantes/rls/apoinst-e-exclusao.test.ts`);
     *    para o Admin, no lugar dele, entra o Excluir com as contagens e o código digitado — e NUNCA os dois lado a lado.
     */
    await irAFichaDaTurma(page, EMAIL, turma("T2").codigo);
    const cabecalho = page.locator('[data-slot="cabecalho-da-turma"]');
    await expect(cabecalho.locator('[data-slot="excluir-turma"]')).toHaveCount(0);
    const excluir = cabecalho.locator('[data-slot="excluir-turma-com-registros"]');
    await expect(excluir).toBeVisible();
    await expect(excluir).not.toHaveAttribute("data-bloqueado", "true");
    await excluir.click();
    const dialogo = page.locator('[data-slot="dialogo-de-exclusao-com-registros"]');
    await expect(dialogo).toBeVisible();
    await expect(dialogo.locator('[data-slot="contagens-da-exclusao"] li').first()).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialogo).toHaveCount(0);
    expect(await turmaNoBanco(turma("T2").id)).toBe(1);
  });

  test("RT-2 · a turma sem registro sai pela ficha, com alerta e código digitado — e o banco confirma", async ({
    page,
  }) => {
    const { id, codigo } = turma("T1");
    await irAFichaDaTurma(page, EMAIL, codigo);
    await page.locator('[data-slot="cabecalho-da-turma"] [data-slot="excluir-turma"]').click();
    const dialogo = page.locator('[data-slot="dialogo-de-exclusao"]');
    await expect(dialogo).toContainText("permanente");
    const confirmar = dialogo.locator('[data-slot="confirmar-exclusao"]');
    await dialogo.locator('[data-slot="codigo-de-confirmacao"]').fill("outro código");
    await expect(confirmar).toBeDisabled();
    await dialogo.locator('[data-slot="codigo-de-confirmacao"]').fill(codigo);
    await confirmar.click();

    await expect.poll(() => new URL(page.url()).pathname).toBe("/turmas");
    await expect(page.locator('[data-slot="turma-excluida"]')).toContainText(codigo);
    await expect.poll(() => turmaNoBanco(id)).toBe(0);
    expect(await rastroDe(id), "a exclusão não deixou rastro").toBe(1);
  });
});

test.describe("item 2 · a aba Turmas do curso", () => {
  test("cada linha tem Editar · Arquivar · Excluir; a turma limpa sai pela linha", async ({
    page,
  }) => {
    const { id, codigo } = turma("T3");
    await irAoCursoPorClique(page, EMAIL, SIGLA);
    await abrirAbaDoCurso(page, "turmas");
    const linha = page.locator(`[data-slot="turmas-do-curso"] tr`).filter({ hasText: codigo });
    await expect(linha.locator('[data-slot="editar-da-linha"]')).toBeVisible();
    await expect(linha.locator('[data-slot="arquivar-da-linha"]')).toBeVisible();
    // A com aula, desabilitada; a limpa, liberada.
    await expect(
      page
        .locator(`[data-slot="turmas-do-curso"] tr`)
        .filter({ hasText: turma("T2").codigo })
        .locator('[data-slot="excluir-da-linha"]'),
    ).toHaveAttribute("data-indisponivel", "sim");

    await linha.locator('[data-slot="excluir-da-linha"]').click();
    const dialogo = page.locator('[data-slot="dialogo-de-exclusao"]');
    await dialogo.locator('[data-slot="codigo-de-confirmacao"]').fill(codigo);
    await dialogo.locator('[data-slot="confirmar-exclusao"]').click();
    await expect.poll(() => turmaNoBanco(id)).toBe(0);
    await expect(
      page.locator(`[data-slot="turmas-do-curso"] tr`).filter({ hasText: codigo }),
    ).toHaveCount(0);
  });
});

test.describe("item 11 · o calendário", () => {
  test("a dica é o verbo, «Desativar» no lugar de «Inativar», e a linha sai pela exclusão lógica (D-COR-7)", async ({
    page,
  }) => {
    await entrar(page, EMAIL, "/inicio");
    await MENU(page).getByRole("link", { name: "Atividades", exact: true }).click();
    await page.locator('[data-aba="calendario"]').click();
    const linha = page.locator(`[data-linha="${feriado.codigo}"]`);
    await expect(linha).toBeVisible({ timeout: 15_000 });
    await expect(linha.locator('[data-slot="desativar-linha"]')).toHaveAttribute(
      "aria-label",
      /^Desativar /,
    );
    await linha.locator('[data-slot="desativar-linha"]').hover();
    await expect(page.getByRole("tooltip")).toHaveText("Desativar");
    await expect(page.locator("main")).not.toContainText("Inativar");
    // O Excluir se alcança por teclado: a tabela do calendário não é grade, e o `Tab` passa por ele (revisão do PR #90).
    await linha.locator('[data-slot="desativar-linha"]').focus();
    await page.keyboard.press("Tab");
    await expect(linha.locator('[data-slot="excluir-linha"]')).toBeFocused();

    /*
     * Spec 027 (D-COR-7): o *Excluir* do calendário deixou de ser a exclusão permanente da D-COR-6 — é LÓGICA, sem código
     * digitado, depois do alerta com o impacto. A linha some da lista e fica no banco, inativa e marcada.
     */
    await linha.locator('[data-slot="excluir-linha"]').click();
    const dialogo = page.locator('[data-slot="dialogo-de-exclusao"]');
    await expect(dialogo).toHaveAttribute("data-leitura", "pronto", { timeout: 15_000 });
    await dialogo.locator('[data-slot="confirmar-exclusao"]').click();
    await expect(page.locator('[data-slot="resposta-do-calendario"]')).toHaveText(
      "Linha excluída do calendário. Ela fica na auditoria.",
    );
    await expect(page.locator(`[data-linha="${feriado.codigo}"]`)).toHaveCount(0);
    const { data } = await bancoDoBloco2()
      .from("feriados")
      .select("status, excluido_em")
      .eq("id", feriado.id)
      .single();
    expect((data as { status: string }).status).toBe("inativo");
    expect((data as { excluido_em: string | null }).excluido_em).not.toBeNull();
  });
});

test.describe("item 10 · RT-6 · o ano escolhido vale nos outros módulos", () => {
  test("escolher o ano em Turmas, e o Início abre nele; voltar ao de hoje limpa a escolha", async ({
    page,
  }) => {
    await entrar(page, EMAIL, "/inicio");
    await MENU(page).getByRole("link", { name: "Turmas", exact: true }).click();
    await expect.poll(() => new URL(page.url()).pathname).toBe("/turmas");
    await escolherAno(page, ANO + 1);
    await expect(page.locator('[data-slot="contagem-de-turmas"]')).toContainText(`em ${ANO + 1}`);

    await MENU(page).getByRole("link", { name: "Início", exact: true }).click();
    await expect.poll(() => new URL(page.url()).pathname).toBe("/inicio");
    await expect(page.locator('[data-slot="ano-do-painel-escolha"]')).toHaveValue(String(ANO + 1));
    await expect(page.locator('[data-slot="turmas-do-ano"]')).toHaveAttribute(
      "data-ano",
      String(ANO + 1),
    );

    await escolherAno(page, ANO);
    await MENU(page).getByRole("link", { name: "Turmas", exact: true }).click();
    await expect(page.locator('[data-slot="ano-do-painel-escolha"]')).toHaveValue(String(ANO));
    await expect(page.locator('[data-slot="contagem-de-turmas"]')).toContainText(`em ${ANO}`);
  });

  test("aberto por um link com «?ano=», o seletor troca o ano e o endereço acompanha", async ({
    page,
  }) => {
    /*
     * Revisão do PR #90: com `window.history.state` (que traz a marca `__NA`) o Next não passava a URL nova ao
     * roteador, o `refresh()` pedia a antiga, e a URL vence o cookie — a tela ficava presa no ano do link.
     */
    await entrar(page, EMAIL, "/inicio");
    await MENU(page).getByRole("link", { name: "Turmas", exact: true }).click();
    await expect.poll(() => new URL(page.url()).pathname).toBe("/turmas");
    // O ponto de partida é o link que alguém mandaria, com o ano nele.
    await page.goto(`/turmas?ano=${ANO + 1}`);
    const escolha = page.locator('[data-slot="ano-do-painel-escolha"]');
    await expect(escolha).toHaveValue(String(ANO + 1), { timeout: 15_000 });

    await escolha.selectOption(String(ANO + 2));
    await expect(page.locator('[data-slot="contagem-de-turmas"]')).toContainText(`em ${ANO + 2}`, {
      timeout: 15_000,
    });
    await expect.poll(() => new URL(page.url()).searchParams.get("ano")).toBe(String(ANO + 2));
    await expect(escolha).toHaveValue(String(ANO + 2));

    await escolha.selectOption(String(ANO));
    await expect(page.locator('[data-slot="contagem-de-turmas"]')).toContainText(`em ${ANO}`, {
      timeout: 15_000,
    });
    await expect.poll(() => new URL(page.url()).searchParams.get("ano")).toBeNull();
  });

  test("o seletor oferece qualquer ano de 2020 até o de hoje + 10", async ({ page }) => {
    await entrar(page, EMAIL, "/turmas");
    await expect(page.locator('[data-slot="ano-do-painel-escolha"]')).toBeVisible({
      timeout: 15_000,
    });
    const opcoes = await page
      .locator('[data-slot="ano-do-painel-escolha"] option')
      .evaluateAll((els) => els.map((e) => Number(e.getAttribute("value"))));
    expect(opcoes[0]).toBe(ANO + 10);
    expect(opcoes.at(-1)).toBe(2020);
    expect(opcoes).toHaveLength(ANO + 10 - 2020 + 1);
  });
});

test.describe("item 8 · RT-5 · o gráfico é interativo", () => {
  /*
   * ⚠️ A PIZZA PRECISA DE DUAS CLASSIFICAÇÕES, e a amostra do arquivo só tem curso regular: sem um expedito garantido,
   *    o caso dependia do que outro arquivo tivesse semeado naquele momento (instável sob carga, PR #90). O curso não se
   *    apaga (regra 9.1), então a garantia é idempotente: cria se não existir.
   */
  test.beforeAll(async ({}, info) => {
    const banco = bancoDoBloco2();
    const sigla = `C-Exp-B10G${info.workerIndex}`;
    const { data } = await banco.from("cursos").select("id").eq("codigo", sigla).maybeSingle();
    if (!data) {
      const { error } = await banco.rpc("criar_curso_com_regime", {
        p_curso: {
          codigo: sigla,
          nome_curso: `Curso expedito do gráfico ${info.workerIndex}`,
          classificacao: "expedito",
          modalidade: "presencial",
          duracao_dias: 30,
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
      if (error) throw new Error(`curso expedito do gráfico: ${error.message}`);
    }
    await banco.from("cursos").update({ status: "ativo" }).eq("codigo", sigla);
  });

  test("clicar na legenda tira o grupo, o gráfico se redistribui e «Mostrar todos» devolve", async ({
    page,
  }) => {
    await entrar(page, EMAIL, "/inicio");
    await MENU(page).getByRole("link", { name: "Cursos", exact: true }).click();
    await abrirPainel(page, "estatisticas");
    const pizza = page.locator('[data-chave="por-classificacao"] [data-slot="grafico-pizza"]');
    await expect(pizza).toBeVisible();
    const visiveis = Number(await pizza.getAttribute("data-visiveis"));
    expect(visiveis, "a amostra precisa de duas classificações").toBeGreaterThan(1);

    const primeiro = pizza.locator('[data-slot="alternar-grupo"]').first();
    await expect(primeiro).toHaveAttribute("aria-pressed", "true");
    await primeiro.click();
    await expect(primeiro).toHaveAttribute("aria-pressed", "false");
    await expect(pizza).toHaveAttribute("data-visiveis", String(visiveis - 1));
    await expect(primeiro).toContainText("oculto");

    await pizza.locator('[data-slot="mostrar-todos"]').click();
    await expect(pizza).toHaveAttribute("data-visiveis", String(visiveis));
    await expect(pizza.locator('[data-slot="mostrar-todos"]')).toHaveCount(0);
  });
});

test.describe("item 7 · Editar curso", () => {
  test("Cadastro e Currículo em abas; o link antigo com «parte» abre o Currículo", async ({
    page,
  }) => {
    await irAoCursoPorClique(page, EMAIL, SIGLA);
    await page.locator('[data-slot="ir-para-editar-curso"]').click();
    const abas = page.locator('[data-slot="abas-da-edicao-do-curso"]');
    await expect(abas.locator('[role="tab"][data-aba="cadastro"]')).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(page.locator('[data-slot="formulario-de-curso"]')).toBeVisible();
    await expect(page.locator('[data-slot="curriculo-na-edicao"]')).toHaveCount(0);

    await abas.locator('[role="tab"][data-aba="curriculo"]').click();
    await expect(page.locator('[data-slot="parte-dados"]')).toBeVisible();
    const partes = await page
      .locator('[data-slot="partes-do-curriculo"] [role="tab"]')
      .allInnerTexts();
    expect(partes).toEqual(["Disciplinas", "Horários", "Atividades e limites"]);

    // Da sub-aba Horários de volta ao Cadastro: a sub-aba sai junto, e a página não devolve ao Currículo (revisão do
    // PR #90 — sobrava `?parte=` sem `?aba=`, a forma do link antigo).
    await page
      .locator('[data-slot="partes-do-curriculo"] [role="tab"]', { hasText: "Horários" })
      .click();
    await expect.poll(() => new URL(page.url()).searchParams.get("parte")).toBe("horarios");
    await abas.locator('[role="tab"][data-aba="cadastro"]').click();
    await expect.poll(() => new URL(page.url()).searchParams.get("parte")).toBeNull();
    await page.waitForLoadState("networkidle");
    await expect(abas.locator('[role="tab"][data-aba="cadastro"]')).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(page.locator('[data-slot="formulario-de-curso"]')).toBeVisible();
    expect(new URL(page.url()).searchParams.get("aba")).toBeNull();

    // O endereço guardado antes do Bloco 10 (`?parte=`) continua chegando onde a parte mora.
    await page.goto(`/cursos/${encodeURIComponent(SIGLA)}/editar?parte=horarios`);
    await expect.poll(() => new URL(page.url()).searchParams.get("aba")).toBe("curriculo");
    await expect(page.locator('[role="tabpanel"]#painel-parte-horarios')).toBeVisible();
  });
});

/*
 * Conferência de 24/10/2026 (Bernardo Villas Boas): «REGRA PARA O SISTEMA TODO (RT-6): o ano de qualquer informação
 * ligada a turma é o ANO DA TURMA, nunca a data do registro ou a janela da atribuição». O defeito: o mesmo instrutor
 * na mesma disciplina numa turma de cada ano, e a ficha de um ano somava as duas — a janela da turma do ano seguinte
 * cai no ano corrente (a previsão é da DISCIPLINA, como no CAHO 2027 do remoto). A amostra reproduz isso, com uma aula
 * da turma do ano seguinte DATADA no ano corrente, e um segundo currículo, vigente no ano seguinte, com outra duração.
 */
test.describe("RT-6 · o ano da turma (conferência de 24/10/2026)", () => {
  let ANUAL: Bloco2Semeado;
  let SIGLA_A = "";
  let INS_A = "";
  /** Um segundo instrutor, só HABILITADO no curso (sem designação): o habilitado não tem ano (D-40 invertida). */
  let INS_H = "";
  /** A previsão da disciplina: duas semanas no começo do período da T1, fora do período da T2 (spec 029, item 4). */
  const PREVISAO = { inicio: `${ANO}-03-02`, termino: `${ANO}-03-13` };
  /** O período da T2, a turma do ano seguinte — começa em dezembro do ano corrente. */
  const PERIODO_T2 = { inicio: `${ANO}-12-01`, termino: `${ANO + 1}-06-30` };

  async function limparHabilitado() {
    const banco = bancoDoBloco2();
    const { data } = await banco.from("instrutores").select("id").eq("codigo", INS_H).maybeSingle();
    if (!data) return;
    const id = (data as { id: string }).id;
    await semErro(
      "habilitação antiga",
      banco.from("instrutor_disciplina").delete().eq("instrutor_id", id),
    );
    await semErro("habilitado antigo", banco.from("instrutores").delete().eq("id", id));
  }

  async function semErro(o: string, p: PromiseLike<{ error: { message: string } | null }>) {
    const { error } = await p;
    if (error) throw new Error(`semente do ano da turma — ${o}: ${error.message}`);
  }

  test.beforeAll(async ({}, info) => {
    const p = info.workerIndex;
    SIGLA_A = `CUR-B10A${p}`;
    INS_A = `B10A-INS-${p}`;
    INS_H = `B10A-HAB-${p}`;
    const banco = bancoDoBloco2();
    await limparHabilitado();
    // O segundo currículo de uma rodada anterior sai ANTES da semente (o curso fica — regra 9.1).
    const { data: existe } = await banco
      .from("cursos")
      .select("id")
      .eq("codigo", SIGLA_A)
      .maybeSingle();
    if (existe) {
      await semErro(
        "currículo 2 antigo",
        banco
          .from("curriculos")
          .delete()
          .eq("curso_id", (existe as { id: string }).id)
          .gt("versao", 1),
      );
    }
    ANUAL = await semearBloco2({
      sigla: SIGLA_A,
      nome: `Curso do ano da turma ${p}`,
      disciplinas: [{ cod: "I", nome: "Disciplina do ano", ch: 30 }],
      turmas: [
        {
          chave: "T1",
          ano: ANO,
          status: "planejada",
          inicio: `${ANO}-03-02`,
          termino: `${ANO}-11-30`,
        },
        {
          chave: "T2",
          ano: ANO + 1,
          status: "planejada",
          inicio: PERIODO_T2.inicio,
          termino: PERIODO_T2.termino,
        },
      ],
      // A aula da turma do ano SEGUINTE, datada no ano corrente.
      aulas: [
        { sufixo: "A2", turma: "T2", cod: "I", data: `${ANO}-12-10`, tempos: 4, taInicial: 1 },
      ],
      instrutorCodigo: INS_A,
    });
    const disciplina = ANUAL.disciplinas.I as string;
    /*
     * A janela das DUAS turmas cai no ano corrente: a previsão é da disciplina.
     * ⚠️ Spec 029 (item 4, FR-004): a previsão tem DUAS semanas (`disciplinas.semanas` é gerada dela), e a média
     *    cadastrada da atribuição sai 30 ÷ 2 = 15 h — acima da faixa de 8 a 12 h do regime 20h, que o instrutor ganha
     *    abaixo. Sem carga acima da faixa não há alerta lilás para ver, em ano nenhum. A CH (30 TA) não muda.
     */
    await semErro(
      "previsão da disciplina",
      banco
        .from("disciplinas")
        .update({ previsao_inicio: PREVISAO.inicio, previsao_termino: PREVISAO.termino })
        .eq("id", disciplina),
    );
    await semErro(
      "regime do instrutor",
      banco.from("instrutores").update({ regime_trabalho: "20h" }).eq("id", ANUAL.instrutorId),
    );
    await semErro(
      "designações",
      banco.from("turma_disciplina_instrutor").insert(
        (["T1", "T2"] as const).map((t) => ({
          codigo: `${SIGLA_A}-TDI-${t}`,
          turma_disciplina_id: ANUAL.linhas[`${t}|I`] as string,
          instrutor_id: ANUAL.instrutorId,
        })),
      ),
    );
    // O só habilitado: a disciplina marcada na ficha, sem designação em turma nenhuma.
    const { data: hab, error: erroHab } = await banco
      .from("instrutores")
      .insert({
        codigo: INS_H,
        posto_graduacao: "CT",
        esp_hab_obs: "-EF",
        nome_completo: `Instrutor habilitado ${INS_H}`,
        categoria: "Militar",
        om: "CIAARA",
      })
      .select("id")
      .single();
    if (erroHab) throw new Error(`semente do ano da turma — habilitado: ${erroHab.message}`);
    await semErro(
      "habilitação",
      banco.from("instrutor_disciplina").insert({
        codigo: `${SIGLA_A}-VIN-H`,
        instrutor_id: (hab as { id: string }).id,
        disciplina_id: disciplina,
      }),
    );
    // A duração: o currículo 1 desde sempre, com 29 semanas; o 2, vigente no ano seguinte, com 41.
    await semErro(
      "currículo 1",
      banco
        .from("curriculos")
        .update({ vigente_de: "2020-01-01", duracao_semanas: 29 })
        .eq("curso_id", ANUAL.cursoId)
        .eq("versao", 1),
    );
    await semErro(
      "currículo 2",
      banco.from("curriculos").insert({
        codigo: `${SIGLA_A}-CUR-2`,
        curso_id: ANUAL.cursoId,
        versao: 2,
        vigente_de: `${ANO + 1}-01-01`,
        duracao_dias: 200,
        duracao_semanas: 41,
      }),
    );
  });

  test.afterAll(async () => {
    if (!ANUAL) return;
    await bancoDoBloco2().from("curriculos").delete().eq("curso_id", ANUAL.cursoId).gt("versao", 1);
    await limparHabilitado();
    await limparBloco2(SIGLA_A, INS_A);
  });

  test("a ficha do instrutor: em cada ano, só a turma DO ano — atribuições, prevista e ministrada", async ({
    page,
  }) => {
    await entrar(page, EMAIL, "/inicio");
    await MENU(page).getByRole("link", { name: "Instrutores", exact: true }).click();
    await expect.poll(() => new URL(page.url()).pathname).toBe("/instrutores");
    await abrirPainelDeFiltros(page);
    await page.getByLabel("Buscar por nome").fill(INS_A.toLowerCase());
    await page.locator(`a[href="/instrutores/${INS_A}"]`).click();

    const carga = page.locator('[data-slot="carga-do-instrutor"]');
    const prevista = page.locator('[data-slot="carga-prevista"]');
    const ministrada = page.locator('[data-slot="carga-ministrada"]');
    const tabela = page.locator('[data-slot="atribuicoes-previstas"]');
    await expect(carga).toContainText(`Carga horária de ${ANO}`, { timeout: 15_000 });
    await expect(prevista, "a turma do ano seguinte entrou na prevista deste ano").toHaveText(
      "30 TA",
    );
    await expect(ministrada, "a aula da turma do ano seguinte entrou neste ano").toHaveText("0 TA");
    await expect(tabela).toContainText(ANUAL.turmas.T1!.codigo);
    await expect(tabela).not.toContainText(ANUAL.turmas.T2!.codigo);

    await escolherAno(page, ANO + 1);
    await expect(carga).toContainText(`Carga horária de ${ANO + 1}`);
    await expect(prevista, "a turma do ano seguinte não ficou no ano dela").toHaveText("30 TA");
    await expect(ministrada).toHaveText("4 TA");
    await expect(tabela).toContainText(ANUAL.turmas.T2!.codigo);
    await expect(tabela).not.toContainText(ANUAL.turmas.T1!.codigo);
  });

  /*
   * Spec 029 (Bloco 14), item 4 — PEND-025-5, FR-004 (D-9 a D-11): *"a janela da carga de uma atribuição nunca sai do
   * período da própria turma: é a previsão recortada pelo período da turma; se a previsão não toca o período, a janela
   * é o período da turma"*. O defeito é o da `CAHO 2027` no remoto: a T2 é do ano seguinte e a previsão da disciplina é
   * do ano corrente, DISJUNTA do período dela. Na ficha do ano da T2, a coluna «Janela prevista» mostrava a previsão, e
   * o alerta lilás cortava todas as semanas dela (`semanasDoAno`) — a turma não aparecia no alerta de ano nenhum.
   * ⚠️ O CASO QUE DISCRIMINA é o ano seguinte: hoje a janela da T2 é a previsão e não há alerta; depois, a janela é o
   *    período da T2 e o alerta nomeia as semanas dele. As semanas de dezembro do ano corrente (o começo da T2) ficam de
   *    fora pela D-41 da spec 025: o alerta mostra só as semanas do ano escolhido.
   * ⚠️ CONTROLE, no ano corrente: a previsão da T1 cabe no período dela, e a janela continua a previsão — duas semanas,
   *    não o período inteiro (o recorte da D-9, não a letra).
   * ⚠️ EMENDA (spec 040, item 2): o alerta deixou de sair em outro ano e nas semanas que passaram; a coluna «Janela
   *    prevista» continua a provar o recorte, e o alerta com semanas por vir é provado em `instrutores.spec.ts`.
   */
  test("FR-004 · no ano da turma de outro ano, a janela é o período da turma; o alerta lilás é só do ano vigente e do que falta", async ({
    page,
  }) => {
    /* Spec 044 (item 1): o alerta nasce desligado. */
    const soltar = await prenderAlertaDeFaixa(true);
    try {
      await entrar(page, EMAIL, "/inicio");
      await MENU(page).getByRole("link", { name: "Instrutores", exact: true }).click();
      await expect.poll(() => new URL(page.url()).pathname).toBe("/instrutores");
      await abrirPainelDeFiltros(page);
      await page.getByLabel("Buscar por nome").fill(INS_A.toLowerCase());
      await page.locator(`a[href="/instrutores/${INS_A}"]`).click();

      const carga = page.locator('[data-slot="carga-do-instrutor"]');
      const tabela = page.locator('[data-slot="atribuicoes-previstas"]');
      const alerta = page.locator('[data-slot="alerta-conformidade"][data-tom="conformidade"]');
      const linhaDa = (chave: "T1" | "T2") =>
        tabela.locator("tbody tr").filter({ hasText: ANUAL.turmas[chave]!.codigo });
      const titulo = (ano: number) => `Carga semanal prevista acima da faixa do regime em ${ano}`;

      // O ano corrente (controle): a T1, com a previsão dentro do período dela.
      await expect(carga).toContainText(`Carga horária de ${ANO}`, { timeout: 15_000 });
      await expect(linhaDa("T1")).toContainText(intervalo(PREVISAO));
      /*
       * ⚠️ Spec 040 (item 2; Bernardo Villas Boas, 15/12/2026): o alerta é do ano vigente e do que ainda será executado. A
       *    previsão da T1 é de março: até lá o alerta a nomeia; depois, nenhum — o dia em que o teste roda decide.
       */
      const porVir = semanasNoAno(
        { inicio: semanaIsoDe(hojeNaCiaara())!.segunda, termino: PREVISAO.termino },
        ANO,
      ).filter((s) => semanasNoAno(PREVISAO, ANO).includes(s));
      await expect(alerta).toHaveCount(porVir.length > 0 ? 1 : 0);
      if (porVir.length > 0) await expect(alerta).toContainText(titulo(ANO));
      expect(await semanasDoAlerta(alerta), "o alerta nomeou semana que já passou").toEqual(porVir);

      // O ano da T2.
      await escolherAno(page, ANO + 1);
      await expect(carga).toContainText(`Carga horária de ${ANO + 1}`);
      await expect(tabela).toContainText(ANUAL.turmas.T2!.codigo);
      await expect
        .soft(linhaDa("T2"), "a «Janela prevista» saiu do período da turma")
        .toContainText(intervalo(PERIODO_T2));
      /* Spec 040 (item 2): em outro ano, nenhum alerta — adotado pela letra do pedido; antes, as semanas da T2. */
      await expect(alerta, "o alerta de faixa saiu em ano que não é o vigente").toHaveCount(0);
    } finally {
      await soltar();
    }
  });

  test("o filtro Curso de Instrutores: o habilitado (sem ano) OU o designado no ano; com «Selecionado: Sim», só o designado", async ({
    page,
  }) => {
    /*
     * D-40 invertida (conferência final de 25/10/2026): «o filtro Curso de Instrutores mostra habilitados (sem ano) OU
     * designados em turma do curso no ano escolhido; "Selecionado: Sim" continua pelo ano e, combinado, dá só os
     * designados».
     */
    await entrar(page, EMAIL, "/inicio");
    await MENU(page).getByRole("link", { name: "Instrutores", exact: true }).click();
    await expect.poll(() => new URL(page.url()).pathname).toBe("/instrutores");
    await abrirPainelDeFiltros(page);
    await page.getByRole("combobox", { name: "Curso", exact: true }).click();
    await page
      .getByRole("option", { name: new RegExp(`^${SIGLA_A}`) })
      .first()
      .click();
    await expect.poll(() => new URL(page.url()).searchParams.get("curso")).toBe(SIGLA_A);
    const contagem = page.locator('[data-slot="contagem-de-instrutores"]');
    const grade = page.getByRole("grid", { name: "Instrutores" });
    // No ano corrente: o designado (turma do ano) e o habilitado.
    await expect(contagem, "o habilitado ou o designado saiu do filtro Curso").toContainText(
      "2 instrutor(es)",
      { timeout: 15_000 },
    );

    // Dois anos à frente não há turma do curso: o designado sai, o habilitado (sem ano) fica.
    await escolherAno(page, ANO + 2);
    await expect(contagem, "a designação de outro ano entrou no filtro Curso").toContainText(
      "1 instrutor(es)",
    );
    await expect(grade.locator(`a[href="/instrutores/${INS_H}"]`)).toHaveCount(1);

    // «Selecionado: Sim» continua pelo ano: dois anos à frente, ninguém; no ano corrente, só o designado.
    await page.getByRole("combobox", { name: "Selecionado", exact: true }).click();
    await page.getByRole("option", { name: "Sim", exact: true }).click();
    await expect.poll(() => new URL(page.url()).searchParams.get("selecionado")).toBe("sim");
    await expect(contagem).toContainText("0 instrutor(es)");
    await escolherAno(page, ANO);
    await expect(contagem, "combinado, não ficou só o designado").toContainText("1 instrutor(es)");
    await expect(grade.locator(`a[href="/instrutores/${INS_A}"]`)).toHaveCount(1);
  });

  test("Cursos: a duração é a do currículo vigente no ano escolhido", async ({ page }) => {
    await entrar(page, EMAIL, "/inicio");
    await MENU(page).getByRole("link", { name: "Cursos", exact: true }).click();
    await expect.poll(() => new URL(page.url()).pathname).toBe("/cursos");
    const cartao = page.locator(`[data-slot="cartao-de-curso"][data-curso="${SIGLA_A}"]`);
    await expect(cartao).toContainText("29 semanas", { timeout: 15_000 });

    await escolherAno(page, ANO + 1);
    await expect(cartao, "a duração não seguiu o currículo do ano").toContainText("41 semanas");
  });
});
