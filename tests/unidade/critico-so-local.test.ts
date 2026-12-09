/**
 * O testador crítico SÓ ANDA NO LOCAL — a guarda da infraestrutura da spec 036 (Bloco 20).
 *
 * Três coisas, cada uma com o caso que discrimina:
 *   1. `ehEnderecoLocal` diz sim para 127.0.0.1/localhost e NÃO para qualquer outro endereço — inclusive
 *      o do projeto remoto, e inclusive `localhost` escondido num subdomínio (`localhost.evil.com`);
 *   2. a semente das contas RECUSA rodar quando o `supabase status` aponta para fora do local, ANTES de
 *      qualquer escrita (saída 3, a mesma dos scripts de manutenção);
 *   3. nenhum arquivo de `scripts/critico/` fala com o remoto: sem `--linked`, sem `db push`, sem a URL
 *      do projeto — lido SEM comentário (regra 9.1.1 do CLAUDE.md), com controle positivo.
 */
import { spawnSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { ehEnderecoLocal } from "../../scripts/critico/ambiente.mjs";

const RAIZ = resolve(__dirname, "..", "..");
const PASTA = resolve(RAIZ, "scripts", "critico");

describe("ehEnderecoLocal — a pergunta que todo script da pasta faz primeiro", () => {
  it.each([
    "http://127.0.0.1:54321",
    "http://localhost:3200/login",
    "http://localhost",
    "http://[::1]:3200",
  ])("aceita %s", (url) => expect(ehEnderecoLocal(url)).toBe(true));
  it.each([
    "https://cqhpfuaweoyglhtrckcp.supabase.co",
    "https://sistema-de-gestao-academica-v2-1.vercel.app",
    "http://localhost.evil.com",
    "http://127.0.0.1.nip.io",
    "ftp://127.0.0.1",
    "nao-e-url",
    "",
  ])("recusa %s", (url) => expect(ehEnderecoLocal(url)).toBe(false));
});

describe("a semente das contas recusa o remoto antes de escrever", () => {
  it("com o `supabase status` apontando para fora do local, sai com 3 e [RECUSADO]", () => {
    const r = spawnSync(process.execPath, [resolve(PASTA, "semear_usuarios_locais.mjs")], {
      cwd: RAIZ,
      encoding: "utf-8",
      env: {
        ...process.env,
        CRITICO_SUPABASE_STATUS:
          'API_URL="https://cqhpfuaweoyglhtrckcp.supabase.co"\nSECRET_KEY="x"\nPUBLISHABLE_KEY="y"\nDB_URL="z"\n',
        CRITICO_SENHA_LOCAL: "senha-de-teste-que-nao-grava",
      },
    });
    expect(r.status).toBe(3);
    expect(r.stderr).toMatch(/\[RECUSADO\].*nao e o stack local/);
  });

  it("controle positivo: com o status local e sem stack, passa do porteiro e falha SÓ na rede", () => {
    const r = spawnSync(process.execPath, [resolve(PASTA, "semear_usuarios_locais.mjs")], {
      cwd: RAIZ,
      encoding: "utf-8",
      env: {
        ...process.env,
        // Porta que nada escuta: o porteiro aceita o endereço, e o script cai na conexão — não na recusa.
        CRITICO_SUPABASE_STATUS:
          'API_URL="http://127.0.0.1:1"\nSECRET_KEY="x"\nPUBLISHABLE_KEY="y"\nDB_URL="z"\n',
        CRITICO_SENHA_LOCAL: "senha-de-teste-que-nao-grava",
      },
    });
    expect(r.status).not.toBe(3);
    expect(r.stderr).not.toMatch(/\[RECUSADO\]/);
    expect(r.stderr).toMatch(/\[ABORTADO\]/);
  });
});

describe("scripts/critico/ não fala com o remoto", () => {
  const arquivos = readdirSync(PASTA).filter((a) => a.endsWith(".mjs"));
  const semComentario = (texto: string) =>
    texto.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/[^\n]*/g, "$1");

  it("há arquivos a varrer (controle positivo da varredura)", () => {
    expect(arquivos.length).toBeGreaterThanOrEqual(5);
  });

  it.each(arquivos)(
    "%s: sem --linked, sem db push, sem o ref do projeto remoto, sem supabase.co",
    (arquivo) => {
      const codigo = semComentario(readFileSync(resolve(PASTA, arquivo), "utf-8"));
      expect(codigo).not.toMatch(/--linked/);
      expect(codigo).not.toMatch(/db\s+push/);
      expect(codigo).not.toMatch(/cqhpfuaweoyglhtrckcp/);
      expect(codigo).not.toMatch(/supabase\.co/);
      expect(codigo).not.toMatch(/vercel\.app/);
    },
  );

  it("todo script executável chama o porteiro (lerStackLocal ou abrirNavegador, que o chama)", () => {
    for (const arquivo of arquivos.filter((a) => !["ambiente.mjs", "navegador.mjs"].includes(a))) {
      const codigo = semComentario(readFileSync(resolve(PASTA, arquivo), "utf-8"));
      expect(codigo, arquivo).toMatch(/lerStackLocal\(|abrirNavegador\(/);
    }
  });
});
