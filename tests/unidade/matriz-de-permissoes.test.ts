/** Spec 044, item 11 — a tabela de permissões: dependência entre as colunas, os dois botões e as travas. */
import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import {
  aplicarConjunto,
  CHAVES_DA_TELA,
  COLUNAS,
  diferencas,
  estadoDaCelula,
  MODULOS,
  mudarPermissao,
  nomeDaChave,
  PARES_SEM_CELULA,
} from "@/lib/dominio/matriz-de-permissoes";
import { esquemaDaMudancaDePermissoes } from "@/lib/validacao/permissoes";

const SEM_TRAVA = new Map<string, string>();
const conjunto = (...c: string[]) => new Set(c);

describe("spec 044, item 11 · a dependência entre as colunas", () => {
  it("ligar a escrita liga o ver do mesmo módulo, também quando o ver é de outro", () => {
    expect([...mudarPermissao(conjunto(), SEM_TRAVA, "turmas:editar", true)].sort()).toEqual([
      "turmas:editar",
      "turmas:ler",
    ]);
    expect(mudarPermissao(conjunto(), SEM_TRAVA, "horarios:criar", true).has("cursos:ler")).toBe(
      true,
    );
  });

  it("desligar o ver desliga as escritas que dependem dele, e só elas", () => {
    const antes = conjunto("cursos:ler", "cursos:editar", "horarios:criar", "turmas:ler");
    expect([...mudarPermissao(antes, SEM_TRAVA, "cursos:ler", false)]).toEqual(["turmas:ler"]);
  });

  it("desligar uma escrita não mexe no resto", () => {
    const antes = conjunto("turmas:ler", "turmas:criar", "turmas:editar");
    expect([...mudarPermissao(antes, SEM_TRAVA, "turmas:criar", false)]).toEqual([
      "turmas:ler",
      "turmas:editar",
    ]);
  });
});

describe("spec 044, item 11 · os dois botões respeitam a trava", () => {
  const travas = new Map([
    ["usuarios:ler", "so_admin"],
    ["exclusao_de_turma_com_registros:editar", "so_admin"],
    ["calendario:criar", "escopo_ead"],
  ]);

  it("«todas» liga tudo o que não está travado", () => {
    const depois = aplicarConjunto(conjunto(), travas, "todas");
    expect(CHAVES_DA_TELA.filter((c) => !depois.has(c)).sort()).toEqual([...travas.keys()].sort());
  });

  it("«só visualização» deixa só o ver, e o travado como estava", () => {
    const depois = aplicarConjunto(
      conjunto("turmas:criar", "usuarios:ler", "parametros:criar"),
      travas,
      "so_ver",
    );
    expect(depois.has("usuarios:ler")).toBe(true);
    expect(depois.has("turmas:ler")).toBe(true);
    expect([...depois].filter((c) => !c.endsWith(":ler"))).toEqual([]);
  });

  it("a célula travada diz o motivo e não traz chave para gravar", () => {
    const e = estadoDaCelula(
      { tipo: "chave", chave: "calendario:criar" },
      conjunto(),
      travas,
      false,
    );
    expect(e.chave).toBeUndefined();
    expect(e.motivo).toContain("EAD");
  });
});

describe("spec 044, item 11 · as chaves", () => {
  it("cada chave aparece como interruptor uma vez só", () => {
    const todas = MODULOS.flatMap((m) =>
      COLUNAS.flatMap((c) => {
        const celula = m[c.chave];
        return celula.tipo === "chave" ? [celula.chave] : [];
      }),
    );
    expect(todas).toHaveLength(new Set(todas).size);
    for (const m of MODULOS)
      for (const c of COLUNAS) {
        const celula = m[c.chave];
        if (celula.tipo === "junto") expect(CHAVES_DA_TELA).toContain(celula.chave);
      }
  });

  it("a lista conferida no banco pelo pgTAP 165 é a da tela, mais a dos pares sem célula", () => {
    const sql = readFileSync("supabase/tests/165_matriz_editavel.sql", "utf8");
    const lista = (nome: string) =>
      [
        ...(sql.match(new RegExp(`-- ${nome}\\n([\\s\\S]*?)-- fim`))?.[1] ?? "").matchAll(
          /'([a-z_]+:[a-z]+)'/g,
        ),
      ]
        .map((m) => m[1])
        .sort();
    expect(lista("chaves da tela")).toEqual([...CHAVES_DA_TELA].sort());
    expect(lista("pares sem celula")).toEqual(Object.keys(PARES_SEM_CELULA).sort());
  });

  it("a diferença traz só o que mudou, com nome que se lê", () => {
    expect(diferencas(conjunto("turmas:ler"), conjunto("turmas:ler", "turmas:criar"))).toEqual([
      { chave: "turmas:criar", permitido: true },
    ]);
    expect(nomeDaChave("arquivamento_de_turma:editar")).toBe("Turmas: Arquivar");
  });

  it("o servidor recusa o Admin, a chave que a tela não tem e o perfil que não existe", () => {
    const entrada = (perfil: string, chave: string) =>
      esquemaDaMudancaDePermissoes.safeParse({ perfil, mudancas: [{ chave, permitido: true }] })
        .success;
    expect(entrada("operador", "turmas:criar")).toBe(true);
    expect(entrada("admin", "turmas:criar")).toBe(false);
    expect(entrada("operador", "usuarios:editar")).toBe(false);
    expect(entrada("ninguem", "turmas:criar")).toBe(false);
  });
});
