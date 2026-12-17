/**
 * A seção **Andamento** da ficha da turma, **por clique** (`FR-023` a `FR-029`, `SC-005` da spec 012).
 *
 * ⚠️ **O QUE ESTA SUÍTE MEDE É QUE A TELA DIZ O QUE NÃO SABE.** Os cinco estados de
 * `contracts/andamento.md` §2 existem porque *"0 %"*, *"saldo 0"* e *"sem atraso"* são **respostas**,
 * e nenhuma delas vale como resposta quando o insumo falta: sem data de término não há intervalo, sem
 * regime vigente não há TA/dia, sem CH em disciplina não há denominador, sem lançamento não há
 * execução. ⚠️ **O painel antigo do `/inicio` respondia `0 %` e *"em dia"* para todos esses casos** —
 * é o gotcha 4 na forma de número: a ausência chega como zero e se lê como medição.
 *
 * ⚠️ **AS CINCO TURMAS VÊM DE DUAS SEMENTES, e as duas são necessárias.** A de cursos
 * (`cursos-de-teste.ts`) tem as turmas sem término, sem regime para a modalidade e sem lançamento; a
 * do panorama (`panorama-de-teste.ts`) tem as duas que **calculam** — a em excesso e a que não cabe
 * no prazo, com término relativo a hoje. Plantar as cinco numa semente só mudaria as contagens das
 * suítes que já usam cada uma delas.
 *
 * ⚠️ **`goto` NÃO APARECE AQUI.** Toda ficha é aberta pelo menu, pela busca da lista e por clique na
 * linha — `navegar-turmas.ts`.
 */
import { expect, test, type Page } from "@playwright/test";

import { apagarConta, criarConta, emailDeTeste } from "./conta-de-teste";
import { limparCursos, semearCursos, type CursosSemeados } from "./cursos-de-teste";
import { abrirEdicaoDaTurma, irAFichaDaTurma } from "./navegar-turmas";
import { limparPanorama, semearPanorama, type PanoramaSemeado } from "./panorama-de-teste";

let EMAIL = "";
let CURSOS: CursosSemeados;
let PANORAMA: PanoramaSemeado;
let PROCESSO = 0;

test.beforeAll(async ({}, info) => {
  PROCESSO = info.workerIndex;
  EMAIL = emailDeTeste("andamento", PROCESSO);
  await criarConta(EMAIL, `USR-ANDA-${PROCESSO}`);
  CURSOS = await semearCursos(PROCESSO, EMAIL);
  PANORAMA = await semearPanorama(PROCESSO);
});

test.afterAll(async () => {
  await limparPanorama(PANORAMA);
  await limparCursos(CURSOS);
  await apagarConta(EMAIL);
});

const SECAO = '[data-slot="andamento-da-turma"]';

/** O valor de um campo do andamento, já esperado em tela. */
function campo(page: Page, nome: string) {
  return page.locator(`${SECAO} [data-andamento="${nome}"]`);
}

test.describe("`FR-023`, `FR-024` · a turma que calcula — e o excesso NÃO é atraso", () => {
  test("prevista, executada, progresso e saldo, com o número na marcação", async ({ page }) => {
    await irAFichaDaTurma(page, EMAIL, PANORAMA.turmaEmExcesso);

    await expect(page.locator(SECAO)).toBeVisible();
    await expect(campo(page, "prevista")).toContainText("10 TA");
    await expect(campo(page, "executada")).toContainText("12 TA");
    await expect(campo(page, "percentual")).toContainText("120 %");

    /*
     * ⚠️ **O NÚMERO VAI NO ATRIBUTO, E NÃO SÓ NA LARGURA DA FAIXA** (`FR-025`): barra colorida sem
     *    `aria-valuenow` não existe para quem usa leitor de tela. ⚠️ **E ELE PASSA DE 100 DE
     *    PROPÓSITO** — a faixa para em 100 para não transbordar a caixa, o número não para, porque
     *    recortá-lo esconderia o excesso.
     */
    const barra = page.locator(`${SECAO} [role="progressbar"]`);
    await expect(barra).toHaveAttribute("aria-valuenow", "120");
    await expect(barra).toHaveAttribute("aria-valuemax", "100");

    // A capacidade diária aparece porque foi usada: 8 TA/dia do regime presencial do curso.
    await expect(campo(page, "capacidade")).toContainText("8 TA/dia");
    await expect(campo(page, "capacidade")).toContainText("dias úteis");
  });

  test("⚠️ executou MAIS do que o previsto e NÃO está em atraso (o veredito que o Início invertia)", async ({
    page,
  }) => {
    /*
     * ⚠️ **É O MESMO CASO QUE DISCRIMINA DO `inicio.spec.ts`, VISTO DA FICHA.** `restante` é
     *    `max(prevista − executada, 0)` — **zero**, não `−2` —, então o saldo é a capacidade inteira
     *    e não há atraso nenhum a declarar. Com a fórmula antiga esta turma era a definição de
     *    turma atrasada.
     */
    await irAFichaDaTurma(page, EMAIL, PANORAMA.turmaEmExcesso);

    await expect(
      page.locator('[data-slot="indicadores-da-turma"] [data-slot="em-atraso"]'),
    ).toHaveCount(0);
    await expect(campo(page, "saldo")).toContainText("+");
  });

  test("⚠️ a turma que NÃO cabe no prazo acusa atraso, com o saldo negativo à vista", async ({
    page,
  }) => {
    /*
     * ⚠️ **A ASSERÇÃO É SOBRE O SINAL, E NÃO SOBRE O NÚMERO EXATO, de propósito.** A capacidade é
     *    `dias úteis × 8`, e dias úteis descontam **feriado de dia inteiro** (`RN-EVT-02`): o número
     *    exato depende do calendário carregado nesta máquina, e amarrá-lo aqui faria o caso reprovar
     *    no dia em que o PROENS publicasse um feriado. **A aritmética está nos 16 casos de unidade**,
     *    onde o calendário é parâmetro; aqui prova-se o veredito. A folga é grande: 100 previstos
     *    contra 2 dias úteis de prazo.
     */
    await irAFichaDaTurma(page, EMAIL, PANORAMA.turmaSemCapacidade);

    await expect(campo(page, "prevista")).toContainText("100 TA");
    await expect(
      page.locator('[data-slot="indicadores-da-turma"] [data-slot="em-atraso"]'),
    ).toBeVisible();
    await expect(
      page.locator('[data-slot="indicadores-da-turma"] [data-slot="em-atraso"]'),
    ).toContainText(/atrasada/i);
    await expect(campo(page, "saldo")).toContainText("-");
    await expect(campo(page, "saldo-em-dias")).toContainText("-");
  });

  test("⚠️ saldo negativo em turma CONCLUÍDA não acusa atraso — o `RF-INI-01` diz «em andamento»", async ({
    page,
  }) => {
    /*
     * ⚠️ **É O CASO QUE SEPARA A REGRA DA ARITMÉTICA.** `turmaJanelaCedo` está **concluída**, com 6
     *    de 20 TA executados e término em 30/06/2026 — saldo negativo, capacidade zero. Alertar aqui
     *    encheria a ficha de aviso sobre o que ninguém pode mais consertar, e é a mesma razão pela
     *    qual o painel do Início também não alerta.
     */
    await irAFichaDaTurma(page, EMAIL, CURSOS.turmaJanelaCedo);

    await expect(campo(page, "percentual")).toContainText("30 %");
    await expect(campo(page, "saldo")).toContainText("-");
    await expect(
      page.locator('[data-slot="indicadores-da-turma"] [data-slot="em-atraso"]'),
    ).toHaveCount(0);
  });
});

test.describe("`FR-026.1`, `FR-027` · a tela nomeia o que falta, e nunca responde zero", () => {
  test("sem data de término: a frase manda informá-la, e não há veredito", async ({ page }) => {
    await irAFichaDaTurma(page, EMAIL, CURSOS.turmaSemJanela);

    await expect(campo(page, "sem-termino")).toContainText(/sem data de término/i);

    /*
     * ⚠️ **O CARTÃO DO SALDO EXISTE E NÃO INVENTA NÚMERO — mudou em 05/10/2026, com a faixa de
     *    indicadores.** Antes a asserção era `toHaveCount(0)`: não havia cartão, e o saldo só
     *    aparecia na linha de detalhe. Agora a faixa tem quatro cartões fixos, e o que o `FR-026.1`
     *    proíbe não é o cartão: é o **zero**. Ele mostra traço com a razão curta, e a frase inteira
     *    fica na linha de baixo — por isso as três asserções abaixo, e não a contagem.
     */
    await expect(campo(page, "saldo")).toContainText("—");
    await expect(campo(page, "saldo")).toContainText(/sem término/i);
    await expect(
      campo(page, "saldo"),
      "o cartão do saldo respondeu com número onde não há conta: é o gotcha 4 na forma de zero",
    ).not.toContainText("0 TA");
    await expect(
      page.locator('[data-slot="indicadores-da-turma"] [data-slot="em-atraso"]'),
    ).toHaveCount(0);
    // ⚠️ E a capacidade diária NÃO aparece: mostrar o insumo de uma conta que não foi feita engana.
    await expect(campo(page, "capacidade")).toHaveCount(0);
  });

  test("⚠️ e, no mesmo quadro, a CH prevista zero diz que o curso não tem carga em disciplina", async ({
    page,
  }) => {
    /*
     * ⚠️ **SÃO DUAS AUSÊNCIAS DIFERENTES NA MESMA TELA, E CADA UMA TEM A SUA FRASE.** Falta a data
     *    (que se conserta nesta ficha) e falta a carga curricular (que se conserta nas disciplinas do
     *    curso). Uma frase só mandaria metade das pessoas ao lugar errado. **São dois cursos reais
     *    por competências na base**, então este não é um caso de laboratório.
     */
    await irAFichaDaTurma(page, EMAIL, CURSOS.turmaSemJanela);

    await expect(campo(page, "prevista")).toContainText("0 TA");
    await expect(campo(page, "sem-prevista")).toContainText(/carga curricular/i);
    await expect(page.locator(`${SECAO} [role="progressbar"]`)).toHaveCount(0);
  });

  test("a turma EAD: o andamento é da Divisão de Ensino a Distância, sem número (spec 024, D-16)", async ({
    page,
  }) => {
    /*
     * ⚠️ **ATÉ O BLOCO 9, ESTE CASO PROVAVA A `RN-MAT-04` PELA FALTA DE REGIME EAD** (capacidade «sem dado» numa turma EAD
     *    cujo curso não declara o limite diário). Desde a spec 024 (D-16, pedido de Bernardo Villas Boas de 23/10/2026) a
     *    EAD não conta TA em lugar nenhum: a seção Andamento é só o aviso, sem saldo, sem «em atraso» e sem zero. A
     *    modalidade continua sendo a DA TURMA (`RN-MAT-04`); a falta de regime da turma presencial fica na unidade.
     */
    await irAFichaDaTurma(page, EMAIL, CURSOS.turmasCanceladas[0] as string);

    await expect(page.locator('[data-slot="andamento-ead"]')).toContainText(
      "Divisão de Ensino a Distância",
    );
    await expect(campo(page, "saldo")).toHaveCount(0);
    await expect(
      page.locator('[data-slot="indicadores-da-turma"] [data-slot="em-atraso"]'),
    ).toHaveCount(0);
  });

  test("`FR-029` · sem lançamento: «nenhuma aula dada ainda», e NÃO «0 %»", async ({ page }) => {
    /*
     * ⚠️ **`0 %` SERIA UMA AFIRMAÇÃO SOBRE A EXECUÇÃO DA TURMA**, e o que existe é ausência de
     *    lançamento. A `RN-CRONOS-01` manda contar execução **só** de lançamento; a tela diz isso em
     *    palavras em vez de desenhar uma barra vazia.
     * ⚠️ **O SALDO CONTINUA À VISTA, e isto emenda a tabela do contrato** (04/10/2026): o saldo é
     *    `capacidade − restante`, e o restante é a prevista **inteira** quando nada foi lançado —
     *    é justamente a turma que ainda não começou que pode já não caber no prazo.
     */
    await irAFichaDaTurma(page, EMAIL, CURSOS.turmaJanelaTarde);

    await expect(campo(page, "prevista")).toContainText("20 TA");
    await expect(campo(page, "executada")).toContainText("0 TA");
    await expect(campo(page, "sem-lancamentos")).toContainText(/nenhuma aula dada ainda/i);
    await expect(page.locator(`${SECAO} [role="progressbar"]`)).toHaveCount(0);
    await expect(campo(page, "saldo")).toBeVisible();
  });
});

test.describe("`FR-033` · nenhum estado do andamento bloqueia a edição da ficha", () => {
  test("⚠️ a turma sem término continua editável — é por ela que a data entra", async ({
    page,
  }) => {
    /*
     * ⚠️ **O ESTADO DEGRADADO MAIS PERIGOSO É O QUE ESCONDE O CONSERTO.** A frase manda informar a
     *    data de término; se a seção degradada levasse o formulário com ela, a pessoa leria a
     *    instrução e não teria onde cumpri-la (`RN-DEG-02`: alerta, nunca bloqueio).
     */
    await irAFichaDaTurma(page, EMAIL, CURSOS.turmaSemJanela);

    await expect(campo(page, "sem-termino")).toBeVisible();

    /*
     * ⚠️ **O CONSERTO FICOU A UM CLIQUE, E O CASO MEDE ESSE CLIQUE** — desde 05/10/2026 o formulário
     *    vive recolhido atrás de «Editar turma» (decisão de Bernardo). O que o `FR-033` proíbe é o
     *    estado degradado **esconder** o conserto; um botão com o verbo escrito, na mesma tela, não
     *    esconde nada. ⚠️ **Afrouxar este caso para ficar verde seria o modo de falha que o
     *    `CLAUDE.md` nomeia duas vezes** — por isso ele continua exigindo o campo e o botão de
     *    gravar, só depois de abrir.
     */
    // Spec 025 (D-1): *Editar turma* é o ícone da barra da ficha, e abre a página própria.
    await expect(
      page.locator('[data-slot="cabecalho-da-turma"] [data-slot="editar-turma"]'),
    ).toBeVisible();
    await abrirEdicaoDaTurma(page);
    /*
     * ⚠️ **RÓTULO EXATO** (08/10/2026): a turma da amostra é semipresencial, e desde a `D-DSA-2` a
     *    ficha dela tem também «Término da etapa presencial» — o `getByLabel` por substring casava os
     *    dois e reprovava por modo estrito. O campo que o `FR-033` exige continua sendo o do período.
     */
    await expect(page.getByLabel("Término", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: /salvar/i })).toBeVisible();
  });
});

/*
 * Bloco 17 (spec 032, itens 1 a 4): os cartões compactos, a situação da turma num cartão tingido, os três cartões novos
 * e as abas APOINST e Palestras. Chega por clique às abas; a ficha, pelo caminho de sempre (`irAFichaDaTurma`).
 */
test.describe("Bloco 17 · a ficha da turma: situação, CH restante, dias úteis, CH disponível e saldo", () => {
  test("os cartões novos, com a conta que fecha: saldo = disponível − restante, e a situação do saldo", async ({
    page,
  }) => {
    await irAFichaDaTurma(page, EMAIL, PANORAMA.turmaSemCapacidade);

    /* Item 1: a situação da turma é um cartão na cor dela, com o texto dentro — e saiu da lista de dados. */
    const situacao = page.locator('[data-slot="cartao-da-situacao"]');
    await expect(situacao).toHaveAttribute("data-situacao", "ativa");
    await expect(situacao).toContainText("Ativa");
    await expect(situacao.locator('[data-slot="card-kpi"]')).toHaveAttribute(
      "data-tom",
      "executado",
    );

    /* Item 2: os três cartões novos. */
    const numero = async (nome: string) =>
      Number(
        (
          (await campo(page, nome)
            .locator('[data-slot="card-kpi"] .tabular-nums')
            .first()
            .textContent()) ?? ""
        ).replace(/[^\d+-]/g, ""),
      );
    await expect(campo(page, "restante")).toContainText("TA");
    await expect(campo(page, "dias-uteis")).toContainText("de amanhã");
    await expect(campo(page, "disponivel")).toContainText("TA/dia");
    const restante = await numero("restante");
    const disponivel = await numero("disponivel");
    const saldo = await numero("saldo");
    expect(restante, "CH restante = prevista − executada").toBe(100 - (await numero("executada")));
    expect(saldo, "saldo = CH disponível − CH restante (RN-SALDO-01)").toBe(disponivel - restante);

    /* Item 3: a situação do saldo, no cartão e na tarja. */
    await expect(campo(page, "situacao-do-saldo")).toHaveText("Atrasada");
    await expect(campo(page, "semana-de-aula")).toContainText("uma semana de aula = 40 TA");
  });

  /*
   * Bloco 18 (spec 033, FR-007.1 e FR-007.2): as abas passam a Ficha · Avaliações · Atividades · APOINST · Palestras, e
   * APOINST e Palestras saem do «Em breve». ⚠️ A turma da semente é do ANO DE HOJE (PEND-019-3): antes do ano inicial da
   * APOINST (`apoinst.ano_inicial`, parâmetro) a aba diz por que não tem; dele em diante, mostra o quadro — as duas
   * formas valem, e nenhuma é o «Em breve».
   */
  test("item 4: as abas APOINST e Palestras da turma, por clique, com o conteúdo e a aba na URL", async ({
    page,
  }) => {
    await irAFichaDaTurma(page, EMAIL, PANORAMA.turmaSemCapacidade);
    const abas = page.getByRole("tablist", { name: "Seções da turma" });
    await expect(abas.getByRole("tab")).toHaveText([
      "Disciplinas",
      "Avaliações",
      "Atividades",
      "APOINST",
      "Palestras",
    ]);

    await abas.getByRole("tab", { name: "APOINST" }).click();
    await expect.poll(() => new URL(page.url()).searchParams.get("aba")).toBe("apoinst");
    await expect(
      page.locator('[data-slot="apoinst-da-turma"], [data-slot="apoinst-nao-se-aplica"]'),
    ).toBeVisible();
    await expect(page.locator('[data-slot="aba-apoinst-em-breve"]')).toHaveCount(0);

    await abas.getByRole("tab", { name: "Palestras" }).click();
    await expect.poll(() => new URL(page.url()).searchParams.get("aba")).toBe("palestras");
    await expect(page.locator('[data-slot="palestras-da-turma"]')).toBeVisible();
    await expect(page.locator('[data-slot="resumo-das-palestras"]')).toBeVisible();
    await expect(page.locator('[data-slot="aba-palestras-em-breve"]')).toHaveCount(0);
  });
});
