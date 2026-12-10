/**
 * Os auxiliares de navegador do testador crítico — Playwright por script, SÓ CONTRA O LOCAL.
 *
 * O que este módulo dá a quem percorre o sistema (pedido de Bernardo Villas Boas, 09/12/2026, spec 036,
 * itens 4 e 5):
 *   - `abrirNavegador({ largura, tema })` — Chromium com a largura pedida (1920 · 1366 · 390) e o tema
 *     claro ou noturno, e com a REDE BLOQUEADA para tudo que não seja localhost/127.0.0.1: a tentativa
 *     é abortada E registrada (`sessao.bloqueadas`);
 *   - `entrar(page, perfil)` — o login da conta de teste do perfil (`critico.<perfil>@teste.local`);
 *   - `medirTelaUsavel(page, url)` — o tempo até a tela ficar USÁVEL: documento completo, `main`
 *     visível, nenhum `aria-busy="true"` e rede parada — mais o que o navegador mede sozinho
 *     (TTFB, DOMContentLoaded, load, LCP);
 *   - `contadorDeCliques(page)` — conta os cliques REAIS da pessoa no documento (`isTrusted`), através
 *     das navegações, por tarefa;
 *   - console e rede: erros de console, exceções da página, respostas 4xx/5xx, pedidos que falharam;
 *   - `textosMenoresQue(page, 14)` · `paragrafosExplicativos(page, 20)` · `botoesComTexto(page)` —
 *     as três listas que o crítico lê sobre a tela;
 *   - `transbordoHorizontal(page)` — a largura que estoura a janela (o sintoma do 390);
 *   - `acessibilidade(page)` — as violações do axe-core;
 *   - `capturar(page, pasta, nome)` — a foto da tela inteira.
 *
 * ⚠️ **NENHUMA CHAVE, NENHUM ENDEREÇO REMOTO.** A base é `URL_DO_SISTEMA` (a porta da rodada) e a senha
 *    vem de `CRITICO_SENHA_LOCAL` no `.env.local`, nunca impressa. O que o navegador tentar fora do
 *    local é bloqueado e aparece no relatório — é a prova de que a crítica não vazou para lugar nenhum.
 */
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";

import { AxeBuilder } from "@axe-core/playwright";
import { chromium } from "@playwright/test";

import {
  URL_DO_SISTEMA,
  ehEnderecoLocal,
  emailDoPerfil,
  senhaDasContasDeTeste,
} from "./ambiente.mjs";

/** As três larguras do pedido, com alturas de aparelhos reais. */
export const LARGURAS = {
  1920: { width: 1920, height: 1080 },
  1366: { width: 1366, height: 768 },
  390: { width: 390, height: 844 },
};

/**
 * Abre o Chromium com a sessão instrumentada. Devolve `{ navegador, contexto, page, sessao }`, em que
 * `sessao` acumula o que foi observado — bloqueios de rede, console, respostas ruins, cliques.
 */
export async function abrirNavegador({
  largura = 1366,
  tema = "claro",
  base = URL_DO_SISTEMA,
  headless = true,
} = {}) {
  if (!ehEnderecoLocal(base))
    throw new Error(`a base ${base} nao e local — o testador critico so navega no stack local.`);
  const viewport = LARGURAS[largura] ?? { width: Number(largura), height: 900 };
  const navegador = await chromium.launch({ headless });
  const contexto = await navegador.newContext({
    baseURL: base,
    viewport,
    colorScheme: tema === "escuro" ? "dark" : "light",
    locale: "pt-BR",
    timezoneId: "America/Sao_Paulo",
    isMobile: largura === 390,
    hasTouch: largura === 390,
  });

  const sessao = {
    base,
    largura: viewport.width,
    tema,
    bloqueadas: [],
    console: [],
    excecoes: [],
    respostasRuins: [],
    pedidosFalhos: [],
    // Pedidos que o PRÓPRIO navegador cancelou (`net::ERR_ABORTED`) — a pré-busca do Next que a navegação
    // seguinte interrompe. Não é falha da tela; conta à parte para não virar achado falso.
    abortados: 0,
    cliques: 0,
  };

  // ------------------------------------------------------------ a rede: só o local passa
  await contexto.route("**/*", (rota) => {
    const url = rota.request().url();
    if (/^(data|blob|about|chrome-error):/.test(url) || ehEnderecoLocal(url))
      return rota.continue();
    sessao.bloqueadas.push({
      url,
      metodo: rota.request().method(),
      tipo: rota.request().resourceType(),
      em: new Date().toISOString(),
    });
    return rota.abort("blockedbyclient");
  });

  // ------------------------------------------------------------ o tema, antes do primeiro quadro
  // `next-themes` lê `localStorage["ciaara-tema"]` (components/ciaara/provedor-de-tema.tsx).
  await contexto.addInitScript(
    (valor) => {
      try {
        localStorage.setItem("ciaara-tema", valor);
      } catch {
        /* sem armazenamento, fica o do sistema (colorScheme) */
      }
    },
    tema === "escuro" ? "dark" : "light",
  );

  // ------------------------------------------------------------ cliques reais e LCP, em todo documento
  await contexto.exposeBinding("__cliqueDoCritico", () => {
    sessao.cliques += 1;
  });
  await contexto.addInitScript(() => {
    addEventListener(
      "click",
      (e) => {
        if (e.isTrusted) window.__cliqueDoCritico?.();
      },
      true,
    );
    window.__lcp = 0;
    try {
      new PerformanceObserver((lista) => {
        for (const entrada of lista.getEntries()) window.__lcp = entrada.startTime;
      }).observe({ type: "largest-contentful-paint", buffered: true });
    } catch {
      /* navegador sem LCP */
    }
  });

  const page = await contexto.newPage();
  page.on("console", (m) => {
    if (m.type() === "error" || m.type() === "warning")
      sessao.console.push({ tipo: m.type(), texto: m.text().slice(0, 500), url: page.url() });
  });
  page.on("pageerror", (erro) =>
    sessao.excecoes.push({ texto: String(erro?.message ?? erro).slice(0, 500), url: page.url() }),
  );
  page.on("response", (r) => {
    if (r.status() >= 400)
      sessao.respostasRuins.push({ url: r.url(), status: r.status(), em: page.url() });
  });
  page.on("requestfailed", (r) => {
    if (sessao.bloqueadas.some((b) => b.url === r.url())) return;
    if (r.failure()?.errorText === "net::ERR_ABORTED") {
      sessao.abortados += 1;
      return;
    }
    sessao.pedidosFalhos.push({
      url: r.url(),
      erro: r.failure()?.errorText ?? "",
      em: page.url(),
    });
  });

  return { navegador, contexto, page, sessao };
}

/** O login da conta de teste do perfil — pela tela, como uma pessoa. */
export async function entrar(page, perfil, destino = "/inicio") {
  const senha = senhaDasContasDeTeste();
  // ⚠️ Com destino: sem ele o login cai na RAIZ, que é só a moeda e o botão Início — sem a casca para
  //    esperar. E a casca pronta se prova pelo `main`, não pela navegação lateral, que em 390 px fica recolhida.
  await page.goto(`/login?destino=${encodeURIComponent(destino)}`);
  await page.locator('input[name="email"]').fill(emailDoPerfil(perfil));
  await page.locator('input[name="senha"]').fill(senha);
  await page.getByRole("button", { name: /entrar/i }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 20_000 });
  await page.locator("main").first().waitFor({ state: "visible", timeout: 20_000 });
}

/**
 * Navega e mede até a tela ficar usável. Devolve milissegundos a partir do pedido: `usavel`, mais
 * `ttfb`, `domContentLoaded`, `load` e `lcp` do próprio navegador.
 */
export async function medirTelaUsavel(page, url) {
  const inicio = Date.now();
  await page.goto(url, { waitUntil: "commit" });
  await page
    .waitForFunction(
      () =>
        document.readyState === "complete" &&
        !document.querySelector('[aria-busy="true"]') &&
        document.querySelector("main")?.getClientRects().length > 0,
      null,
      { timeout: 30_000 },
    )
    .catch(() => {});
  await page.waitForLoadState("networkidle").catch(() => {});
  const usavel = Date.now() - inicio;
  const navegador = await page.evaluate(() => {
    const [n] = performance.getEntriesByType("navigation");
    return n
      ? {
          ttfb: Math.round(n.responseStart),
          domContentLoaded: Math.round(n.domContentLoadedEventEnd),
          load: Math.round(n.loadEventEnd),
          lcp: Math.round(window.__lcp ?? 0),
        }
      : {};
  });
  return { url, usavel, ...navegador };
}

/** Os textos visíveis com fonte menor que `minimo` px (o mínimo do sistema de gestão é 14; o piso, 11). */
export async function textosMenoresQue(page, minimo = 14) {
  return page.evaluate((min) => {
    const vistos = new Map();
    const andador = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let no;
    while ((no = andador.nextNode())) {
      const texto = no.textContent.replace(/\s+/g, " ").trim();
      if (!texto || !no.parentElement) continue;
      const el = no.parentElement;
      if (el.closest("script, style, noscript, template, [aria-hidden='true']")) continue;
      const estilo = getComputedStyle(el);
      if (estilo.visibility === "hidden" || estilo.display === "none") continue;
      const caixa = el.getBoundingClientRect();
      if (caixa.width <= 1 || caixa.height <= 1) continue; // sr-only e afins
      const tamanho = parseFloat(estilo.fontSize);
      if (tamanho >= min) continue;
      const chave = `${tamanho}|${texto.slice(0, 80)}`;
      if (vistos.has(chave)) continue;
      const slot = el.closest("[data-slot]")?.getAttribute("data-slot") ?? null;
      vistos.set(chave, {
        texto: texto.slice(0, 80),
        tamanho,
        tag: el.tagName.toLowerCase(),
        slot,
      });
      if (vistos.size >= 200) break;
    }
    return [...vistos.values()].sort((a, b) => a.tamanho - b.tamanho);
  }, minimo);
}

/** Parágrafos (e textos de ajuda) com `minimo` palavras ou mais dentro de `main` — o que explica em vez de mostrar. */
export async function paragrafosExplicativos(page, minimo = 20) {
  return page.evaluate((min) => {
    const raiz = document.querySelector("main") ?? document.body;
    return [
      ...raiz.querySelectorAll("p, [role='note'], [data-slot*='ajuda'], [data-slot*='aviso']"),
    ]
      .map((el) => el.innerText?.replace(/\s+/g, " ").trim() ?? "")
      .filter((t) => t.split(" ").length >= min)
      .map((t) => ({ palavras: t.split(" ").length, texto: t.slice(0, 240) }))
      .sort((a, b) => b.palavras - a.palavras)
      .slice(0, 50);
  }, minimo);
}

/** Botões (e links com papel de botão) que mostram TEXTO, e não só ícone — com o nome acessível. */
export async function botoesComTexto(page) {
  return page.evaluate(() => {
    const raiz = document.querySelector("main") ?? document.body;
    const vistos = new Map();
    for (const el of raiz.querySelectorAll("button, [role='button'], input[type='submit']")) {
      const caixa = el.getBoundingClientRect();
      if (caixa.width <= 1 || caixa.height <= 1) continue;
      const texto = (el.innerText ?? el.value ?? "").replace(/\s+/g, " ").trim();
      if (!texto) continue;
      const nome = el.getAttribute("aria-label") ?? texto;
      const chave = `${texto}|${nome}`;
      if (!vistos.has(chave))
        vistos.set(chave, {
          texto: texto.slice(0, 60),
          nome: nome.slice(0, 80),
          slot: el.closest("[data-slot]")?.getAttribute("data-slot") ?? null,
        });
    }
    return [...vistos.values()];
  });
}

/** Quanto a página estoura a largura da janela (0 = cabe). */
export async function transbordoHorizontal(page) {
  return page.evaluate(() => Math.max(0, document.documentElement.scrollWidth - window.innerWidth));
}

/** O tema efetivo e o que o `next-themes` guardou — para provar que o noturno estava ligado. */
export async function temaEfetivo(page) {
  return page.evaluate(() => ({
    classe: document.documentElement.classList.contains("dark") ? "escuro" : "claro",
    guardado: localStorage.getItem("ciaara-tema"),
    colorScheme: getComputedStyle(document.documentElement).colorScheme,
  }));
}

/** As violações de acessibilidade do axe-core, resumidas por regra. */
export async function acessibilidade(page) {
  const resultado = await new AxeBuilder({ page }).analyze();
  return resultado.violations.map((v) => ({
    regra: v.id,
    impacto: v.impact,
    ajuda: v.help,
    ocorrencias: v.nodes.length,
    alvos: v.nodes.slice(0, 5).map((n) => n.target.join(" ")),
  }));
}

/** A foto da tela inteira, em `pasta/capturas/<nome>.png`. Devolve o caminho relativo à pasta. */
export async function capturar(page, pasta, nome) {
  const dir = resolve(pasta, "capturas");
  mkdirSync(dir, { recursive: true });
  const arquivo = resolve(dir, `${nome.replace(/[^\w.-]+/g, "-")}.png`);
  await page.screenshot({ path: arquivo, fullPage: true });
  return `capturas/${nome.replace(/[^\w.-]+/g, "-")}.png`;
}

/**
 * O contador de cliques POR TAREFA: `iniciar(nome)` abre uma tarefa, `fechar()` devolve quantos
 * cliques reais aconteceram desde então (a sessão conta desde o começo).
 */
export function contadorDeCliques(sessao) {
  let marco = sessao.cliques;
  let atual = null;
  const tarefas = [];
  return {
    iniciar(nome) {
      if (atual) this.fechar();
      atual = { nome, inicio: Date.now() };
      marco = sessao.cliques;
    },
    fechar() {
      if (!atual) return null;
      const fechada = {
        ...atual,
        cliques: sessao.cliques - marco,
        segundos: Math.round((Date.now() - atual.inicio) / 100) / 10,
      };
      delete fechada.inicio;
      tarefas.push(fechada);
      atual = null;
      return fechada;
    },
    tarefas,
  };
}

/**
 * IMPRESSÃO (calibração 1, 10/12/2026): gera a prévia em PDF da página atual, como o navegador a imprimiria
 * (mídia `print`, A4, fundo incluído), e devolve o caminho, o número de páginas e o transbordo horizontal sob a
 * mídia de impressão. O PDF vai para `capturas/` — pode ter nome de pessoa, então fica fora do git.
 * ⚠️ Só no Chromium sem janela (`--visivel` desliga o PDF; o passo registra o motivo).
 */
export async function imprimirEmPdf(page, pasta, nome, { paisagem = false } = {}) {
  const dir = resolve(pasta, "capturas");
  mkdirSync(dir, { recursive: true });
  const limpo = nome.replace(/[^\w.-]+/g, "-");
  await page.emulateMedia({ media: "print" });
  try {
    const transbordo = await transbordoHorizontal(page);
    const conteudo = await page.pdf({
      path: resolve(dir, `${limpo}.pdf`),
      format: "A4",
      landscape: paisagem,
      printBackground: true,
      preferCSSPageSize: true,
    });
    const paginas = (conteudo.toString("latin1").match(/\/Type\s*\/Page(?!s)/g) ?? []).length;
    return { pdf: `capturas/${limpo}.pdf`, paginas, transbordoNaImpressaoPx: transbordo };
  } finally {
    await page.emulateMedia({ media: null });
  }
}

/**
 * TECLADO (calibração 1, 10/12/2026): aperta `Tab` até `maximo` vezes a partir do topo e registra, para cada
 * parada, o elemento focado (papel, nome acessível curto, posição), se o foco é VISÍVEL (contorno ou sombra
 * diferente do estado sem foco) e quantas vezes a ordem volta para cima na tela (inversões da ordem visual).
 * Para quando o foco sai da página ou repete a primeira parada.
 */
export async function percorrerComTeclado(page, maximo = 40) {
  await page.evaluate(() => {
    document.activeElement?.blur?.();
    window.scrollTo(0, 0);
  });
  const paradas = [];
  for (let i = 0; i < maximo; i += 1) {
    await page.keyboard.press("Tab");
    const p = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el || el === document.body) return null;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      const visivel =
        (cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) > 0) ||
        (cs.boxShadow && cs.boxShadow !== "none");
      const nome = (
        el.getAttribute("aria-label") ||
        el.innerText ||
        el.getAttribute("title") ||
        el.getAttribute("name") ||
        ""
      )
        .trim()
        .replace(/\s+/g, " ")
        .slice(0, 40);
      return {
        tag: el.tagName.toLowerCase(),
        papel: el.getAttribute("role") ?? "",
        nome,
        y: Math.round(r.top + window.scrollY),
        x: Math.round(r.left + window.scrollX),
        focoVisivel: Boolean(visivel),
      };
    });
    if (!p) break;
    if (
      paradas.length &&
      p.tag === paradas[0].tag &&
      p.nome === paradas[0].nome &&
      p.y === paradas[0].y
    )
      break;
    paradas.push(p);
  }
  let inversoes = 0;
  for (let i = 1; i < paradas.length; i += 1)
    if (paradas[i].y + 8 < paradas[i - 1].y) inversoes += 1;
  return {
    paradas: paradas.length,
    semFocoVisivel: paradas.filter((p) => !p.focoVisivel).length,
    inversoesDeOrdem: inversoes,
    sequencia: paradas,
  };
}
