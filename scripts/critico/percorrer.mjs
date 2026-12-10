/**
 * PERCORRER — executa um roteiro JSON no sistema LOCAL e escreve o relatório da medição.
 *
 *     node scripts/critico/percorrer.mjs --roteiro <arquivo.json> --saida <pasta> [--perfil <perfil>]
 *                                        [--largura 1366|1920|390 | --larguras] [--tema claro|escuro]
 *                                        [--visivel] [--sem-anonimizar]
 *     node scripts/critico/percorrer.mjs --url /turmas --perfil operador --saida <pasta>   (roteiro implícito)
 *
 * O roteiro é DADO, não código — o agente `testador-critico` só escreve em `docs/critica/`, então os
 * roteiros dele vivem em `docs/critica/<rodada>/roteiros/*.json`, e este script os executa:
 *
 *   {
 *     "nome": "lancar-uma-aula",
 *     "perfil": "operador",
 *     "passos": [
 *       { "acao": "tarefa",    "nome": "Chegar ao DSA da turma" },
 *       { "acao": "ir",        "url": "/turmas" },
 *       { "acao": "medir",     "nome": "lista-de-turmas" },
 *       { "acao": "clicar",    "papel": "link",   "nome": "CAHO 2026" },
 *       { "acao": "clicar",    "texto": "Abrir o DSA" },
 *       { "acao": "clicar",    "seletor": "[data-slot='lancar-aula']" },
 *       { "acao": "preencher", "rotulo": "Tópico", "valor": "Aula de teste" },
 *       { "acao": "selecionar","rotulo": "Disciplina", "valor": "I" },
 *       { "acao": "tecla",     "tecla": "Escape" },
 *       { "acao": "esperar",   "texto": "Salvo" },
 *       { "acao": "capturar",  "nome": "dsa-depois-do-lancamento" }
 *     ]
 *   }
 *
 * Ações: `tarefa` (abre uma tarefa — os cliques e o tempo contam por tarefa) · `ir` · `medir` (tempo até
 * usável + as três listas + transbordo + axe + foto) · `clicar` (por `papel`+`nome`, `texto`, `rotulo`
 * ou `seletor`) · `preencher` · `selecionar` · `tecla` · `esperar` (`texto`, `seletor` ou `url`) ·
 * `capturar` · `anotar` (texto livre que vai ao relatório) · `imprimir` (prévia em PDF A4 da página atual, com páginas
 * e transbordo; `paisagem: true` opcional) · `teclado` (Tab até `maximo` paradas: foco visível e ordem visual).
 *
 * Saída: `<saida>/medicoes/<nome>--<perfil>--<largura>--<tema>.json` e `.md`, fotos em `<saida>/capturas/`.
 * `--larguras` repete o roteiro nas três larguras (1920, 1366, 390). Cada passo que falha é registrado
 * e o roteiro CONTINUA — falha de passo é achado, não é fim da medição.
 *
 * ⚠️ **Anonimizado por padrão** (PEND-036-1): nome de instrutor e de conta lidos do banco LOCAL viram
 *    `«instrutor <codigo>»`/`«conta <codigo>»` em tudo o que sai em `medicoes/`; `--sem-anonimizar` desliga,
 *    só para leitura na máquina — o que entra em `docs/critica/` sai sempre anonimizado.
 *
 * ⚠️ **Só local**: a base é a porta da rodada (`PORTA_CRITICO`), e `abrirNavegador` bloqueia e registra
 *    toda requisição que não seja para localhost/127.0.0.1 (`bloqueadas` no relatório).
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

import { PERFIS, Recusa, tratarRecusa } from "./ambiente.mjs";
import { anonimizarValor, dicionarioDoBancoLocal } from "./anonimizar.mjs";
import {
  LARGURAS,
  abrirNavegador,
  acessibilidade,
  botoesComTexto,
  capturar,
  contadorDeCliques,
  entrar,
  imprimirEmPdf,
  medirTelaUsavel,
  percorrerComTeclado,
  paragrafosExplicativos,
  temaEfetivo,
  textosMenoresQue,
  transbordoHorizontal,
} from "./navegador.mjs";

function argumento(nome, padrao = null) {
  const i = process.argv.indexOf(`--${nome}`);
  return i >= 0 ? process.argv[i + 1] : padrao;
}
const bandeira = (nome) => process.argv.includes(`--${nome}`);

function alvo(page, passo) {
  if (passo.seletor) return page.locator(passo.seletor).first();
  if (passo.papel)
    return page.getByRole(passo.papel, { name: passo.nome, exact: passo.exato ?? false }).first();
  if (passo.rotulo) return page.getByLabel(passo.rotulo, { exact: passo.exato ?? false }).first();
  if (passo.texto) return page.getByText(passo.texto, { exact: passo.exato ?? false }).first();
  throw new Error("passo sem alvo: use seletor, papel+nome, rotulo ou texto");
}

async function medir(page, sessao, pasta, nome, relatorio) {
  const medicao = {
    nome,
    url: page.url().replace(sessao.base, ""),
    tempo: await medirTelaUsavel(page, page.url()),
    textosMenoresQue14: await textosMenoresQue(page, 14),
    paragrafosExplicativos: await paragrafosExplicativos(page, 20),
    botoesComTexto: await botoesComTexto(page),
    transbordoHorizontalPx: await transbordoHorizontal(page),
    tema: await temaEfetivo(page),
    acessibilidade: await acessibilidade(page).catch((e) => [
      { regra: "axe-falhou", ajuda: String(e.message) },
    ]),
    captura: await capturar(page, pasta, `${nome}--${sessao.largura}--${sessao.tema}`),
  };
  relatorio.medicoes.push(medicao);
  return medicao;
}

async function executar(roteiro, { perfil, largura, tema, pasta, visivel }) {
  const { navegador, page, sessao } = await abrirNavegador({ largura, tema, headless: !visivel });
  const cliques = contadorDeCliques(sessao);
  const relatorio = {
    roteiro: roteiro.nome,
    perfil,
    largura: sessao.largura,
    tema,
    base: sessao.base,
    iniciadoEm: new Date().toISOString(),
    passos: [],
    medicoes: [],
    tarefas: [],
    anotacoes: [],
  };
  try {
    cliques.iniciar("entrar no sistema");
    try {
      await entrar(page, perfil);
    } catch (erro) {
      // Login que falha é o primeiro achado — vai ao relatório com foto, e os passos ficam sem rodar.
      relatorio.loginFalhou = String(erro?.message ?? erro)
        .split("\n")[0]
        .slice(0, 300);
      relatorio.capturaDoLogin = await capturar(
        page,
        pasta,
        `falha-login--${sessao.largura}--${sessao.tema}`,
      ).catch(() => null);
    }
    relatorio.tarefas.push(cliques.fechar());

    for (const [i, passo] of roteiro.passos.entries()) {
      if (relatorio.loginFalhou) break;
      const registro = { n: i + 1, ...passo, ok: true };
      const inicio = Date.now();
      try {
        switch (passo.acao) {
          case "tarefa":
            cliques.iniciar(passo.nome);
            break;
          case "ir":
            registro.tempo = await medirTelaUsavel(page, passo.url);
            break;
          case "medir":
            await medir(page, sessao, pasta, passo.nome ?? `tela-${i + 1}`, relatorio);
            break;
          case "clicar": {
            // Centraliza antes: a linha rente ao rodapé recebia o clique na borda da janela sem navegar (Bloco 2).
            const elemento = alvo(page, passo);
            await elemento
              .scrollIntoViewIfNeeded({ timeout: passo.prazoMs ?? 10_000 })
              .catch(() => {});
            await elemento.click({ timeout: passo.prazoMs ?? 10_000 });
            break;
          }
          case "preencher":
            await alvo(page, passo).fill(String(passo.valor ?? ""), {
              timeout: passo.prazoMs ?? 10_000,
            });
            break;
          case "selecionar":
            await alvo(page, passo).selectOption(
              { label: String(passo.valor) },
              { timeout: passo.prazoMs ?? 10_000 },
            );
            break;
          case "tecla":
            await page.keyboard.press(passo.tecla);
            break;
          case "esperar":
            if (passo.url)
              await page.waitForURL((u) => u.pathname.includes(passo.url), {
                timeout: passo.prazoMs ?? 15_000,
              });
            else
              await alvo(page, passo).waitFor({
                state: "visible",
                timeout: passo.prazoMs ?? 15_000,
              });
            break;
          case "capturar":
            registro.captura = await capturar(
              page,
              pasta,
              `${passo.nome ?? `passo-${i + 1}`}--${sessao.largura}--${sessao.tema}`,
            );
            break;
          case "anotar":
            relatorio.anotacoes.push({ passo: i + 1, texto: passo.texto });
            break;
          case "imprimir":
            if (visivel) throw new Error("PDF só no navegador sem janela: rode sem --visivel");
            registro.impressao = await imprimirEmPdf(
              page,
              pasta,
              `${passo.nome ?? `impressao-${i + 1}`}--${sessao.largura}--${sessao.tema}`,
              { paisagem: passo.paisagem ?? false },
            );
            break;
          case "teclado":
            registro.teclado = await percorrerComTeclado(page, passo.maximo ?? 40);
            break;
          default:
            throw new Error(`acao desconhecida: ${passo.acao}`);
        }
      } catch (erro) {
        registro.ok = false;
        registro.erro = String(erro?.message ?? erro)
          .split("\n")[0]
          .slice(0, 300);
        registro.captura = await capturar(
          page,
          pasta,
          `falha-passo-${i + 1}--${sessao.largura}--${sessao.tema}`,
        ).catch(() => null);
      }
      registro.ms = Date.now() - inicio;
      registro.url = page.url().replace(sessao.base, "");
      relatorio.passos.push(registro);
    }
    const ultima = cliques.fechar();
    if (ultima) relatorio.tarefas.push(ultima);
  } finally {
    relatorio.sessao = {
      cliquesTotais: sessao.cliques,
      bloqueadas: sessao.bloqueadas,
      console: sessao.console,
      excecoes: sessao.excecoes,
      respostasRuins: sessao.respostasRuins,
      pedidosFalhos: sessao.pedidosFalhos,
      abortadosPeloNavegador: sessao.abortados,
    };
    relatorio.terminadoEm = new Date().toISOString();
    await navegador.close();
  }
  return relatorio;
}

function resumoEmMarkdown(r) {
  const l = [];
  l.push(`# Medição · ${r.roteiro} · ${r.perfil} · ${r.largura}px · tema ${r.tema}`, "");
  l.push(
    `Base: ${r.base} · início ${r.iniciadoEm} · fim ${r.terminadoEm} · nomes de pessoa: ${r.anonimizado ? "anonimizados (código)" : "⚠️ NÃO anonimizados — não entra no git"}`,
    "",
  );
  if (r.loginFalhou)
    l.push(
      `⚠️ **O LOGIN FALHOU — nada abaixo rodou.** ${r.loginFalhou} (foto: ${r.capturaDoLogin})`,
      "",
    );
  l.push(
    "## Tarefas (cliques reais e segundos)",
    "",
    "| Tarefa | Cliques | Segundos |",
    "|---|---:|---:|",
  );
  for (const t of r.tarefas) l.push(`| ${t.nome} | ${t.cliques} | ${t.segundos} |`);
  l.push(
    "",
    "## Passos",
    "",
    "| # | Ação | Alvo | OK | ms | URL depois |",
    "|---:|---|---|:-:|---:|---|",
  );
  for (const p of r.passos) {
    const alvoTxt = p.url ?? p.nome ?? p.texto ?? p.rotulo ?? p.seletor ?? p.tecla ?? "";
    l.push(
      `| ${p.n} | ${p.acao} | ${String(alvoTxt).replace(/\|/g, "\\|")} | ${p.ok ? "✓" : `✗ ${p.erro}`} | ${p.ms} | ${p.url ?? ""} |`,
    );
  }
  for (const m of r.medicoes) {
    l.push("", `## Tela · ${m.nome} (${m.url})`, "");
    l.push(
      `- Tempo até usável: **${m.tempo.usavel} ms** (TTFB ${m.tempo.ttfb ?? "?"} · DCL ${m.tempo.domContentLoaded ?? "?"} · load ${m.tempo.load ?? "?"} · LCP ${m.tempo.lcp ?? "?"})`,
    );
    l.push(
      `- Transbordo horizontal: ${m.transbordoHorizontalPx} px · tema efetivo: ${m.tema.classe} · foto: ${m.captura}`,
    );
    l.push(
      `- Textos < 14 px: **${m.textosMenoresQue14.length}**` +
        (m.textosMenoresQue14.length
          ? ` — ex.: ${m.textosMenoresQue14
              .slice(0, 5)
              .map((t) => `“${t.texto}” (${t.tamanho}px)`)
              .join("; ")}`
          : ""),
    );
    l.push(
      `- Parágrafos explicativos (≥ 20 palavras): **${m.paragrafosExplicativos.length}**` +
        (m.paragrafosExplicativos.length
          ? ` — ex.: “${m.paragrafosExplicativos[0].texto.slice(0, 120)}…”`
          : ""),
    );
    l.push(
      `- Botões com texto: **${m.botoesComTexto.length}**` +
        (m.botoesComTexto.length
          ? ` — ${m.botoesComTexto
              .slice(0, 8)
              .map((b) => `“${b.texto}”`)
              .join(", ")}`
          : ""),
    );
    l.push(
      `- Acessibilidade (axe): **${m.acessibilidade.length}** regra(s) violada(s)` +
        (m.acessibilidade.length
          ? ` — ${m.acessibilidade.map((a) => `${a.regra}×${a.ocorrencias ?? "?"}`).join(", ")}`
          : ""),
    );
  }
  const s = r.sessao;
  l.push("", "## Sessão", "");
  l.push(`- Cliques reais no total: ${s.cliquesTotais}`);
  l.push(
    `- Requisições fora do local BLOQUEADAS: **${s.bloqueadas.length}**` +
      (s.bloqueadas.length
        ? ` — ${[...new Set(s.bloqueadas.map((b) => new URL(b.url).host))].join(", ")}`
        : ""),
  );
  l.push(
    `- Erros/avisos de console: ${s.console.length} · exceções da página: ${s.excecoes.length} · respostas 4xx/5xx: ${s.respostasRuins.length} · pedidos falhos: ${s.pedidosFalhos.length} (pré-buscas canceladas pelo navegador, à parte: ${s.abortadosPeloNavegador})`,
  );
  for (const c of s.console.slice(0, 10))
    l.push(`  - [${c.tipo}] ${c.texto.slice(0, 160)} (${c.url.replace(r.base, "")})`);
  for (const e of s.excecoes.slice(0, 10))
    l.push(`  - [exceção] ${e.texto.slice(0, 160)} (${e.url.replace(r.base, "")})`);
  for (const x of s.respostasRuins.slice(0, 10))
    l.push(`  - [${x.status}] ${x.url.replace(r.base, "")}`);
  if (r.anotacoes.length) {
    l.push("", "## Anotações", "");
    for (const a of r.anotacoes) l.push(`- (passo ${a.passo}) ${a.texto}`);
  }
  return l.join("\n") + "\n";
}

async function main() {
  const caminhoDoRoteiro = argumento("roteiro");
  const urlUnica = argumento("url");
  const pasta = argumento("saida");
  if (!pasta) throw new Recusa("informe --saida <pasta> (a pasta da rodada em docs/critica/).", 2);
  if (!caminhoDoRoteiro && !urlUnica)
    throw new Recusa("informe --roteiro <arquivo.json> ou --url <caminho>.", 2);

  const roteiro = caminhoDoRoteiro
    ? JSON.parse(readFileSync(caminhoDoRoteiro, "utf-8"))
    : {
        nome: urlUnica.replace(/\W+/g, "-").replace(/^-|-$/g, "") || "raiz",
        passos: [
          { acao: "ir", url: urlUnica },
          { acao: "medir", nome: "tela" },
        ],
      };
  const perfil = argumento("perfil", roteiro.perfil ?? "operador");
  if (!PERFIS.includes(perfil))
    throw new Recusa(`perfil desconhecido: ${perfil}. Os nove: ${PERFIS.join(", ")}`, 2);
  const tema = argumento("tema", roteiro.tema ?? "claro");
  const larguras = bandeira("larguras")
    ? Object.keys(LARGURAS).map(Number)
    : [Number(argumento("largura", roteiro.largura ?? 1366))];

  const anonimizar = !bandeira("sem-anonimizar");
  const dicionario = anonimizar ? await dicionarioDoBancoLocal() : [];

  mkdirSync(resolve(pasta, "medicoes"), { recursive: true });
  for (const largura of larguras) {
    const medido = await executar(roteiro, {
      perfil,
      largura,
      tema,
      pasta,
      visivel: bandeira("visivel"),
    });
    const relatorio = anonimizar
      ? { ...anonimizarValor(medido, dicionario), anonimizado: true }
      : { ...medido, anonimizado: false };
    const nome = `${roteiro.nome}--${perfil}--${largura}--${tema}`;
    writeFileSync(resolve(pasta, "medicoes", `${nome}.json`), JSON.stringify(relatorio, null, 2));
    writeFileSync(resolve(pasta, "medicoes", `${nome}.md`), resumoEmMarkdown(relatorio));
    const falhos = relatorio.passos.filter((p) => !p.ok).length;
    console.log(
      `[critico] ${nome}: ${relatorio.passos.length} passos (${falhos} falharam) · ${relatorio.medicoes.length} telas medidas · ` +
        `${relatorio.sessao.cliquesTotais} cliques · ${relatorio.sessao.bloqueadas.length} requisicoes externas bloqueadas · ` +
        `-> medicoes/${nome}.md`,
    );
  }
  return 0;
}

main().then(
  (codigo) => process.exit(codigo),
  (erro) => process.exit(tratarRecusa(erro)),
);
