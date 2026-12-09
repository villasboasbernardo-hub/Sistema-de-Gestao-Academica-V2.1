/**
 * PREPARAR RODADA do testador crítico — um comando só, SÓ NO STACK LOCAL.
 *
 *     node scripts/critico/preparar_rodada.mjs [--sem-build] [--copia <arquivo.sql>]
 *
 * O que ele faz, nesta ordem (pedido de Bernardo Villas Boas, 09/12/2026, spec 036, item 3):
 *   (a) confere que TUDO é local — o `supabase status` aponta para 127.0.0.1/localhost e há um só
 *       contêiner `supabase_db_*` no ar; qualquer outra coisa → recusa, antes de tocar em algo;
 *   (b) restaura no banco LOCAL a cópia mais recente do remoto, pelo script que já existe
 *       (`python -m scripts.manutencao.dado_do_remoto --copia-mais-recente`) — SEM ler o remoto,
 *       sem `--linked`: a cópia já está na pasta `copias-do-remoto`, fora do git;
 *   (c) roda a semente das nove contas de teste (`semear_usuarios_locais.mjs`);
 *   (d) constrói o sistema contra o Supabase LOCAL e o sobe na porta `PORTA_CRITICO` (3200), em
 *       segundo plano, e espera `/login` responder.
 *
 * O estado da rodada (pid do servidor, cópia usada, porta) fica em `.critico/rodada.json`, fora do
 * git, para `encerrar_rodada.mjs` desfazer tudo.
 *
 * ⚠️ **BUILD DE PRODUÇÃO, não `next dev`**: o agente mede o tempo até a tela ficar usável, e o modo de
 *    desenvolvimento compila sob demanda — mediria o compilador, não a tela. É o mesmo motivo da
 *    ponta a ponta rodar contra o build (`playwright.config.ts`). `--sem-build` reaproveita a `.next`
 *    que já existe (útil para repetir uma rodada sem mudar código).
 *
 * ⚠️ **A `.next` É APAGADA ANTES DO BUILD** — no OneDrive, pastas antigas viram ReparsePoint e o build
 *    cai em `EPERM` (memória do projeto). Apagar antes é o conserto conhecido.
 *
 * ⚠️ **A PORTA 3200 É PRÓPRIA**: a 3000 é de quem confere com as mãos (`pnpm dev:local`) e a 3100 é da
 *    ponta a ponta. Um servidor reaproveitado em porta alheia é o gotcha 7 — veredito que muda.
 */
import { execFileSync, execSync, spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, openSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";

import {
  PASTA_DE_ESTADO,
  PORTA_CRITICO,
  RAIZ,
  Recusa,
  URL_DO_SISTEMA,
  lerStackLocal,
  tratarRecusa,
} from "./ambiente.mjs";

const argumentos = process.argv.slice(2);
const semBuild = argumentos.includes("--sem-build");
const indiceCopia = argumentos.indexOf("--copia");
const copiaEscolhida = indiceCopia >= 0 ? argumentos[indiceCopia + 1] : null;

function conteinerDoBanco() {
  const saida = execFileSync(
    "docker",
    ["ps", "--filter", "name=supabase_db_", "--format", "{{.Names}}"],
    {
      encoding: "utf-8",
    },
  );
  const nomes = saida.split("\n").filter((n) => n.trim());
  if (nomes.length !== 1) {
    throw new Recusa(
      `esperava exatamente um conteiner supabase_db_* no ar, achei ${nomes.length}.`,
      3,
    );
  }
  return nomes[0];
}

function linhaDeComando(comando, args) {
  return [comando, ...args]
    .map((a) => (/[\s"]/.test(a) ? `"${a.replace(/"/g, '\\"')}"` : a))
    .join(" ");
}

function rodar(descricao, comando, args, env = process.env) {
  console.log(`\n== ${descricao}\n   $ ${comando} ${args.join(" ")}`);
  // Uma linha de comando só (e não `args` com `shell: true`, que o Node 24 avisa ser inseguro): no Windows
  // `pnpm` e `python` são `.cmd`/launcher e precisam do shell; os argumentos com espaço vão entre aspas.
  const r = spawnSync(linhaDeComando(comando, args), {
    cwd: RAIZ,
    stdio: "inherit",
    env,
    shell: true,
  });
  if (r.status !== 0) throw new Recusa(`${descricao} falhou (saida ${r.status}).`, 6);
}

async function esperarResponder(url, prazoMs = 180_000) {
  const inicio = Date.now();
  let ultimo = "";
  while (Date.now() - inicio < prazoMs) {
    try {
      const r = await fetch(url, { redirect: "manual" });
      if (r.status === 200) return Date.now() - inicio;
      ultimo = `status ${r.status}`;
    } catch (erro) {
      ultimo = erro?.cause?.code ?? erro?.message ?? String(erro);
    }
    await new Promise((f) => setTimeout(f, 1500));
  }
  throw new Recusa(
    `o sistema nao respondeu em ${url} dentro de ${prazoMs / 1000}s (ultimo: ${ultimo}).`,
    7,
  );
}

async function main() {
  // ------------------------------------------------------------------ (a) tudo local
  const stack = lerStackLocal();
  const conteiner = conteinerDoBanco();
  console.log(
    `[critico] (a) local conferido: ${stack.url} · ${conteiner} · sistema em ${URL_DO_SISTEMA}`,
  );

  const ambienteDoApp = {
    ...process.env,
    NEXT_PUBLIC_SUPABASE_URL: stack.url,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: stack.publica,
    SUPABASE_SERVICE_ROLE_KEY: stack.servico,
    DATABASE_URL: stack.bancoUrl,
    NEXT_PUBLIC_URL_APLICACAO: URL_DO_SISTEMA,
    NEXT_PUBLIC_AMBIENTE: "local",
  };

  // Um servidor de rodada anterior na mesma porta é derrubado antes — senão (d) acharia "pronto" um
  // sistema velho (gotcha 7, e a PEND-019-2).
  mkdirSync(PASTA_DE_ESTADO, { recursive: true });
  const arquivoDeEstado = resolve(PASTA_DE_ESTADO, "rodada.json");
  if (existsSync(arquivoDeEstado)) {
    rodar("encerrando a rodada anterior (servidor)", "node", [
      "scripts/critico/encerrar_rodada.mjs",
      "--so-servidor",
    ]);
  }

  // ------------------------------------------------------------------ (b) a cópia do remoto
  const modoDaCopia = copiaEscolhida ? ["--da-copia", copiaEscolhida] : ["--copia-mais-recente"];
  rodar("(b) restaurando a copia do remoto no banco LOCAL (sem ler o remoto)", "python", [
    "-X",
    "utf8",
    "-m",
    "scripts.manutencao.dado_do_remoto",
    ...modoDaCopia,
  ]);
  const copiaUsada = execSync(
    linhaDeComando("python", [
      "-X",
      "utf8",
      "-m",
      "scripts.manutencao.dado_do_remoto",
      "--qual-copia",
      ...(copiaEscolhida ? [copiaEscolhida] : []),
    ]),
    { cwd: RAIZ, encoding: "utf-8" },
  ).trim();

  // ------------------------------------------------------------------ (c) as nove contas
  rodar("(c) semeando as nove contas de teste", "node", [
    "scripts/critico/semear_usuarios_locais.mjs",
  ]);

  // ------------------------------------------------------------------ (d) o sistema
  if (!semBuild) {
    rmSync(resolve(RAIZ, ".next"), { recursive: true, force: true });
    rodar("(d) construindo o sistema contra o Supabase LOCAL", "pnpm", ["build"], ambienteDoApp);
  } else if (!existsSync(resolve(RAIZ, ".next", "BUILD_ID"))) {
    throw new Recusa("--sem-build, mas nao ha .next/BUILD_ID. Rode sem --sem-build.", 6);
  }

  const log = resolve(PASTA_DE_ESTADO, "servidor.log");
  const fd = openSync(log, "a");
  const binarioDoNext = createRequire(import.meta.url).resolve("next/dist/bin/next");
  const servidor = spawn(process.execPath, [binarioDoNext, "start", "-p", PORTA_CRITICO], {
    cwd: RAIZ,
    env: ambienteDoApp,
    detached: true,
    stdio: ["ignore", fd, fd],
  });
  servidor.unref();
  writeFileSync(
    arquivoDeEstado,
    JSON.stringify(
      {
        pid: servidor.pid,
        porta: PORTA_CRITICO,
        url: URL_DO_SISTEMA,
        copia: copiaUsada,
        iniciadaEm: new Date().toISOString(),
        log,
      },
      null,
      2,
    ),
  );
  const ms = await esperarResponder(`${URL_DO_SISTEMA}/login`);
  console.log(
    `\nPRONTO. Sistema em ${URL_DO_SISTEMA}/login (respondeu em ${ms} ms) · pid ${servidor.pid} · log ${log}` +
      `\n        copia restaurada: ${copiaUsada}` +
      `\n        para encerrar: node scripts/critico/encerrar_rodada.mjs`,
  );
  return 0;
}

main().then(
  (codigo) => process.exit(codigo),
  (erro) => process.exit(tratarRecusa(erro)),
);
