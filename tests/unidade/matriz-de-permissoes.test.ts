/** Spec 044, item 11 — a tabela de permissões: dependência entre as colunas, os dois botões e as travas. */
import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import {
  aplicarConjunto,
  CHAVES_DA_TELA,
  COLUNAS,
  DEPENDE_DE,
  diferencas,
  estadoDaCelula,
  MODULOS,
  mudarPermissao,
  nomeDaChave,
  PARES_SEM_CELULA,
  requisitosDe,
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

describe("spec 044, item 11 · a permissão que só vale com outra (TC-001)", () => {
  const faltando = (c: ReadonlySet<string>) =>
    [...c].flatMap((x) => requisitosDe(x).filter((r) => !c.has(r)));

  it("ligar «Habilitar instrutor pela turma» liga «Disciplinas: Editar», e a confirmação mostra as duas", () => {
    const depois = mudarPermissao(conjunto(), SEM_TRAVA, "habilitacao_pela_turma:criar", true);
    const nomes = diferencas(conjunto(), depois).map((m) => nomeDaChave(m.chave));
    expect(nomes).toContain("Habilitar instrutor pela turma: Criar");
    expect(nomes).toContain("Disciplinas e unidades de ensino: Editar");
    expect(
      mudarPermissao(depois, SEM_TRAVA, "disciplinas:editar", false).has(
        "habilitacao_pela_turma:criar",
      ),
    ).toBe(false);
  });

  it("toda dependência declarada é entre chaves da tela", () => {
    for (const [c, de] of Object.entries(DEPENDE_DE))
      for (const x of [c, ...de]) expect(CHAVES_DA_TELA).toContain(x);
  });

  it.each(CHAVES_DA_TELA)("ligar ou desligar %s não deixa nenhuma permissão sem efeito", (c) => {
    const ligada = mudarPermissao(conjunto(), SEM_TRAVA, c, true);
    expect(ligada.has(c)).toBe(true);
    expect(faltando(ligada)).toEqual([]);
    const desligada = mudarPermissao(new Set(CHAVES_DA_TELA), SEM_TRAVA, c, false);
    expect(desligada.has(c)).toBe(false);
    expect(faltando(desligada)).toEqual([]);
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
    expect(
      [...sql.matchAll(/\('([a-z_]+:[a-z]+)', '([a-z_]+:[a-z]+)'\)/g)]
        .map((m) => `${m[1]}>${m[2]}`)
        .sort(),
    ).toEqual(
      Object.entries(DEPENDE_DE)
        .flatMap(([c, de]) => de.map((d) => `${c}>${d}`))
        .sort(),
    );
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
      esquemaDaMudancaDePermissoes.safeParse({
        perfil,
        vistas: [],
        mudancas: [{ chave, permitido: true }],
      }).success;
    expect(entrada("operador", "turmas:criar")).toBe(true);
    expect(entrada("admin", "turmas:criar")).toBe(false);
    expect(entrada("operador", "usuarios:editar")).toBe(false);
    expect(entrada("ninguem", "turmas:criar")).toBe(false);
  });
});
