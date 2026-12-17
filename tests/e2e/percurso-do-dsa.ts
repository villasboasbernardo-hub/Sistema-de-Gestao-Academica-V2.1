/**
 * Os passos do percurso do DSA que mais de um arquivo repete — a semana pela data e o formulário de
 * lançamento na ORDEM do item 1 das correções de 08/10/2026 *(decisão de Bernardo Villas Boas)*:
 * tipo → disciplina → unidade de ensino (opcional) → em qual tempo começa → quantos tempos.
 *
 * ⚠️ **UM AUXILIAR SÓ, porque são vários arquivos que lançam pela grade**: cada um escrevendo a ordem
 * à mão seria mais um lugar a esquecer que a unidade só aparece DEPOIS da disciplina — e o sintoma
 * seria `locator.selectOption: Test timeout`, que se lê como lentidão e não como passo faltando.
 */
import { expect, type Page } from "@playwright/test";

import { datasDaSemanaIso } from "@/lib/dominio/carga-semanal";
import { dataParaLeitura } from "@/lib/formato/data";

/**
 * Abre a semana que contém `dia` pelo CAMPO DE DATA da navegação (item 4 de 08/10/2026), e espera a
 * semana chegar.
 *
 * ⚠️ **É O QUE TIRA O `page.goto` DO MEIO DO PERCURSO.** Até o item 4, a semana de referência (abril
 * de 2026) só se alcançava digitando o endereço — a partir de hoje seriam dezenas de cliques em
 * *Semana anterior*. Agora se chega a ela como a pessoa chega: escolhendo o dia no calendário.
 *
 * ⚠️ **A SEMANA CHEGOU QUANDO A SEGUNDA-FEIRA DELA APARECE** (spec 016, FR-009.2): a navegação deixou de
 * escrever a semana ISO (*"semana 15 de 2026"*) e passou a escrever a semana do curso e as datas. A
 * semana ISO continua só na URL. Este auxiliar espera pela segunda-feira em DD/MM/AAAA, que não depende
 * da turma; a semana do curso depende, e quem a confere é `dsa-semana-do-curso.spec.ts`.
 */
export async function irParaASemanaDoDia(
  page: Page,
  dia: string,
  semana: number,
  ano: number,
): Promise<void> {
  await abrirOCampoDaSemana(page);
  await page.getByLabel("Ir para a semana do dia").fill(dia);
  await esperarASemana(page, semana, ano);
}

/**
 * Bloco 15 (spec 030, `FR-010`): o campo de data mora atrás do ícone *Escolher semana* da barra do DSA. Abrir é
 * idempotente — com o campo à vista, não clica (um segundo clique o fecharia).
 */
export async function abrirOCampoDaSemana(page: Page): Promise<void> {
  const campo = page.getByLabel("Ir para a semana do dia");
  if (await campo.isVisible()) return;
  await page.locator('[data-slot="abrir-calendario-do-dsa"]').click();
  await expect(campo).toBeVisible();
}

/**
 * A semana chegou quando a SEGUNDA-FEIRA dela abre o intervalo da linha única do cabeçalho (Bloco 15, `FR-009`):
 * *"26/10 a 31/10/2026"* — o primeiro dia sem o ano, quando os dois são do mesmo ano; inteiro na virada.
 */
export async function esperarASemana(page: Page, semana: number, ano: number): Promise<void> {
  const segunda = dataParaLeitura(datasDaSemanaIso(ano, semana)[0] ?? "");
  const [dia, mes] = segunda.split("/");
  await expect(page.locator('[data-slot="semana-atual"]')).toContainText(
    new RegExp(`${dia}/${mes}(/\\d{4})? a `),
  );
}

/**
 * Escolhe a disciplina pelo CÓDIGO (`cod_disciplina`), que é o começo do rótulo da opção
 * (`"D0 — Disciplina do percurso do DSA"`). ⚠️ Por código e não por posição: a ordem das opções é a
 * do curso, e a semente põe três disciplinas nele.
 */
export async function escolherDisciplina(page: Page, cod: string): Promise<void> {
  const campo = page.locator("#dsa-disciplina");
  await expect(campo).toBeVisible();
  const opcao = campo.locator("option").filter({ hasText: new RegExp(`^${cod} — `) });
  await expect(opcao, `a disciplina ${cod} não está entre as opções`).toHaveCount(1);
  const valor = await opcao.getAttribute("value");
  await campo.selectOption(valor ?? "");
}

/** A disciplina e a PRIMEIRA unidade dela — o caminho de sempre do lançamento de aula. */
export async function escolherDisciplinaEUnidade(page: Page, cod: string): Promise<void> {
  await escolherDisciplina(page, cod);
  await page.locator("#dsa-unidade").selectOption({ index: 1 });
}

/**
 * **Salvar a semana** (spec 024, RP-0): o que se lança pela grade nasce RASCUNHO e não conta em nada — nem no papel, nem
 * na situação, nem na CH — até o «Salvar». Todo percurso que lança pela tela e depois imprime ou confere número passa por
 * aqui, e espera a resposta e o fim do «não salvo».
 *
 * ⚠️ **UM AUXILIAR SÓ** (pedido de Bernardo Villas Boas, 23/10/2026): esquecer o Salvar dá um papel sem o lançamento e um
 *    número que não mudou — o sintoma se lê como defeito da impressão, não como passo faltando.
 */
export async function salvarASemana(page: Page): Promise<void> {
  await page.locator('[data-slot="salvar-semana"]').click();
  await expect(page.locator('[data-slot="resposta-da-publicacao"]')).toContainText("Semana salva");
  await expect(page.locator('[data-slot="nao-salvos"]')).toHaveCount(0);
}

/**
 * Abre um recolhido do cartão do DSA (spec 040, item 5) — *Mais opções* ou o *nome livre* do responsável. Idempotente: com
 * valor, ou com a recusa dele, o recolhido já abre sozinho, e um segundo clique o fecharia.
 */
export async function abrirRecolhido(
  page: Page,
  slot: "mais-opcoes" | "nome-livre-recolhido" = "mais-opcoes",
): Promise<void> {
  const recolhido = page.locator(`[data-slot="${slot}"]`);
  await expect(recolhido).toBeVisible();
  if ((await recolhido.getAttribute("data-state")) === "closed") {
    await recolhido.getByRole("button").first().click();
  }
  await expect(recolhido).toHaveAttribute("data-state", "open");
}

const situacaoDoDsa = (page: Page) => page.locator('[data-slot="publicacao-do-dsa"]');

/**
 * Deixa a semana aberta no DSA em condição de receber parada e lançamento. A publicada por uma rodada anterior na mesma
 * base (a trilha não se apaga, e a turma fica) abre por *Fazer alteração*, como a pessoa faria; nas outras, nada muda.
 */
export async function destravarASemana(page: Page): Promise<void> {
  await expect(situacaoDoDsa(page)).toHaveAttribute("data-situacao", /.+/);
  if ((await situacaoDoDsa(page).getAttribute("data-situacao")) !== "publicado") return;
  await page.locator('[data-slot="fazer-alteracao"]').click();
  await expect(situacaoDoDsa(page)).toHaveAttribute("data-situacao", "alteracao_em_andamento");
}

/** Publica a semana aberta no DSA: a original, ou a alteração em andamento, com a justificativa. */
export async function publicarASemana(page: Page): Promise<void> {
  if ((await situacaoDoDsa(page).getAttribute("data-situacao")) === "alteracao_em_andamento") {
    await page.locator('[data-slot="publicar-alteracao"]').click();
    const form = page.locator('[data-slot="formulario-da-alteracao"]');
    await form.locator("#justificativa-da-alteracao").fill("Nova rodada do percurso na mesma base");
    await form.locator('[data-slot="gravar-alteracao"]').click();
  } else {
    await expect(situacaoDoDsa(page)).toHaveAttribute("data-situacao", "registrado");
    await page.locator('[data-slot="publicar-semana"]').click();
    await page
      .locator('[data-slot="formulario-da-publicacao"]')
      .getByRole("button", { name: "Publicar" })
      .click();
  }
  await expect(situacaoDoDsa(page)).toHaveAttribute("data-situacao", "publicado");
}
