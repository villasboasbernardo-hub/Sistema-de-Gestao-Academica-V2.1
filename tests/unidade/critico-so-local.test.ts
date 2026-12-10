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
import {
  anonimizarTexto,
  anonimizarValor,
  montarDicionario,
} from "../../scripts/critico/anonimizar.mjs";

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

/**
 * PEND-036-1 — o que sai em `docs/critica/` não carrega nome de pessoa. Nomes SINTÉTICOS: a prova é da
 * mecânica (palavra inteira, sem acento, sem caixa, o nome inteiro antes do sobrenome, e-mail por padrão).
 */
describe("anonimizar — nome de pessoa vira código (PEND-036-1)", () => {
  const dicionario = montarDicionario({
    instrutores: [
      { codigo: "15", nomes: ["FULANA DE TAL SOBRENOMENTO", "TAL"] },
      { codigo: "27", nomes: ["BELTRANO DA CÓRREGO", "CÓRREGO"] },
    ],
    contas: [{ codigo: "USR-TESTE-01", nomes: ["Sicrana Exemplar", "Sicrana"] }],
  });

  it("troca o nome inteiro, o de guerra e cada sobrenome com 4+ letras, sem distinguir caixa", () => {
    expect(anonimizarTexto("Aula com Fulana de Tal Sobrenomento (CC)", dicionario)).toBe(
      "Aula com «instrutor 15» (CC)",
    );
    expect(anonimizarTexto("1T SOBRENOMENTO · 2 TA", dicionario)).toBe("1T «instrutor 15» · 2 TA");
    expect(anonimizarTexto("Instrutor: TAL", dicionario)).toBe("Instrutor: «instrutor 15»");
  });

  it("casa sem acento (a tela pode trazer com ou sem) e só palavra inteira", () => {
    expect(anonimizarTexto("CC CORREGO — Hidrografia", dicionario)).toBe(
      "CC «instrutor 27» — Hidrografia",
    );
    expect(anonimizarTexto("CC CÓRREGO", dicionario)).toBe("CC «instrutor 27»");
    expect(anonimizarTexto("Beltrano da Córrego", dicionario)).toBe("«instrutor 27»");
    // "TAL" dentro de "TOTAL" não é nome de ninguém.
    expect(anonimizarTexto("TOTAL: 12 TA", dicionario)).toBe("TOTAL: 12 TA");
  });

  it("palavra de ligação não vira código: 'de' e 'da' ficam", () => {
    expect(anonimizarTexto("Turma de Hidrografia da Marinha", dicionario)).toBe(
      "Turma de Hidrografia da Marinha",
    );
  });

  it("conta e e-mail também saem", () => {
    expect(
      anonimizarTexto("Cadastrado por Sicrana Exemplar <alguem@exemplo.org>", dicionario),
    ).toBe("Cadastrado por «conta USR-TESTE-01» <«e-mail»>");
  });

  it("percorre objeto e lista inteiros, sem tocar em número nem booleano", () => {
    const antes = {
      ok: true,
      n: 3,
      exemplos: [{ texto: "CC TAL", px: 11 }],
      aninhado: { x: "Sicrana" },
    };
    expect(anonimizarValor(antes, dicionario)).toEqual({
      ok: true,
      n: 3,
      exemplos: [{ texto: "CC «instrutor 15»", px: 11 }],
      aninhado: { x: "«conta USR-TESTE-01»" },
    });
  });

  it("sobrenome de instrutor isolado só vira código em CAIXA ALTA, como a tela o escreve (TC-019)", () => {
    const dic = montarDicionario({
      instrutores: [{ codigo: "9", nomes: ["JOANA CAMPOS", "CAMPOS"] }],
    });
    expect(anonimizarTexto("Campos obrigatórios · CC CAMPOS · Fontes < 14 px", dic)).toBe(
      "Campos obrigatórios · CC «instrutor 9» · Fontes < 14 px",
    );
    expect(anonimizarTexto("12 campos de texto · Joana Campos", dic)).toBe(
      "12 campos de texto · «instrutor 9»",
    );
  });

  it("conta de teste e de sistema não entram no dicionário; palavra de dentro do nome de conta não vira código (TC-019)", () => {
    const dic = montarDicionario({
      contas: [
        { codigo: "USR-DEV-LOCAL", nomes: ["Conta local de desenvolvimento"] },
        { codigo: "USR-CRITICO-01", nomes: ["Testador crítico — Operador"] },
        { codigo: "USR-REAL", nomes: ["Fulana Exemplar Souza", "Fulana"] },
      ],
    });
    expect(anonimizarTexto("Operador · conta local · Sistema · Souza", dic)).toBe(
      "Operador · conta local · Sistema · Souza",
    );
    expect(anonimizarTexto("Fulana Exemplar Souza · Fulana · fulana", dic)).toBe(
      "«conta USR-REAL» · «conta USR-REAL» · fulana",
    );
  });

  it("a troca não é relida: o código posto no lugar do nome não casa de novo (TC-019, a cascata)", () => {
    const dic = montarDicionario({
      instrutores: [{ codigo: "LOCAL", nomes: ["PESSOA LOCAL", "LOCAL"] }],
      contas: [{ codigo: "USR-1", nomes: ["Instrutor Chefe"] }],
    });
    expect(anonimizarTexto("PESSOA LOCAL e Instrutor Chefe", dic)).toBe(
      "«instrutor LOCAL» e «conta USR-1»",
    );
  });

  it("a troca preserva o acento do resto do texto, e conta com nome que não parece de pessoa fica fora", () => {
    const dic = montarDicionario({
      instrutores: [{ codigo: "9", nomes: ["JOANA CAMPOS", "CAMPOS"] }],
      contas: [{ codigo: "USR-SIGLA", nomes: ["CIAARA-11", "CIAARA-11"] }],
    });
    expect(anonimizarTexto("Avaliação da CIAARA-11 · CC CAMPOS · Visualização", dic)).toBe(
      "Avaliação da CIAARA-11 · CC «instrutor 9» · Visualização",
    );
  });

  it("nome de guerra de uma palavra também só casa em CAIXA ALTA (o 'Fontes' do cabeçalho da tabela, TC-019)", () => {
    const dic = montarDicionario({
      instrutores: [{ codigo: "145", nomes: ["PESSOA FONTES", "FONTES"] }],
    });
    expect(anonimizarTexto("Fontes < 14 px · CC FONTES · Pessoa Fontes", dic)).toBe(
      "Fontes < 14 px · CC «instrutor 145» · «instrutor 145»",
    );
  });

  it("texto sem nome volta intacto, com acento", () => {
    expect(anonimizarTexto("Avaliação · Disciplina IV · Hidrografia", dicionario)).toBe(
      "Avaliação · Disciplina IV · Hidrografia",
    );
  });
});

/** Calibração 1 (10/12/2026): as rodadas ficam só no disco, e a medição de consulta não grava nem sai da máquina. */
describe("calibração 1 — rodada fora do git e consulta medida só no local", () => {
  it("`docs/critica/` inteira está no .gitignore e nenhum arquivo dela está versionado", () => {
    const ignorar = readFileSync(resolve(RAIZ, ".gitignore"), "utf-8").split(/\r?\n/);
    expect(ignorar).toContain("/docs/critica/");
    const r = spawnSync("git", ["ls-files", "docs/critica"], { cwd: RAIZ, encoding: "utf-8" });
    expect(r.status).toBe(0);
    expect(r.stdout.trim()).toBe("");
  });

  it("medir_consulta recusa o remoto antes de chegar ao banco (saída 3)", () => {
    const r = spawnSync(
      process.execPath,
      [resolve(PASTA, "medir_consulta.mjs"), "--sql", "select 1"],
      {
        cwd: RAIZ,
        encoding: "utf-8",
        env: {
          ...process.env,
          CRITICO_SUPABASE_STATUS:
            'API_URL="https://cqhpfuaweoyglhtrckcp.supabase.co"\nSECRET_KEY="x"\nPUBLISHABLE_KEY="y"\nDB_URL="z"\n',
        },
      },
    );
    expect(r.status).toBe(3);
    expect(r.stderr).toMatch(/\[RECUSADO\].*nao e o stack local/);
  });

  it("medir_consulta sempre desfaz: `begin` antes do EXPLAIN ANALYZE e `rollback` depois, sem `commit`", () => {
    const codigo = readFileSync(resolve(PASTA, "medir_consulta.mjs"), "utf-8")
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/^\s*\/\/.*$/gm, "");
    const montagem = codigo.slice(codigo.indexOf("const sql ="), codigo.indexOf("const inicio"));
    expect(montagem).toMatch(/`begin;/);
    expect(montagem).toMatch(/explain \(analyze/);
    expect(montagem).toMatch(/rollback;/);
    expect(codigo).not.toMatch(/\bcommit\b/i);
  });
});
