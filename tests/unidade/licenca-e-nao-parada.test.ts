/**
 * «Parada» não aparece para o usuário: na instituição a palavra tem outro significado, e a tela diz «licença» (Bernardo
 * Villas Boas, 15/12/2026; spec 040, D-10).
 *
 * Lê o CÓDIGO pela árvore do TypeScript: só textos (literal, modelo e JSX) com mais de uma palavra, ou o texto solto do JSX.
 * Os nomes internos (`dias_parados`, `data-slot="gravar-parada"`, `origem: "parada"`) e os comentários ficam de fora.
 */
import fs from "node:fs";
import path from "node:path";

import ts from "typescript";
import { describe, expect, it } from "vitest";

const RAIZ = path.resolve(__dirname, "../..");
const PALAVRA = /(?<![\p{L}\p{N}_-])paradas?(?![\p{L}\p{N}_-])/iu;

function textosComParada(codigo: string, nome: string): string[] {
  const fonte = ts.createSourceFile(nome, codigo, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const achados: string[] = [];
  const visitar = (no: ts.Node): void => {
    const solto = ts.isJsxText(no);
    if (
      solto ||
      ts.isStringLiteralLike(no) ||
      ts.isTemplateHead(no) ||
      ts.isTemplateMiddle(no) ||
      ts.isTemplateTail(no)
    ) {
      const texto = no.text;
      if (PALAVRA.test(texto) && (solto || /\s/u.test(texto)))
        achados.push(`${nome}: ${texto.trim().replace(/\s+/gu, " ")}`);
    }
    ts.forEachChild(no, visitar);
  };
  visitar(fonte);
  return achados;
}

function arquivos(pasta: string): string[] {
  return fs.readdirSync(pasta, { withFileTypes: true }).flatMap((e) => {
    const caminho = path.join(pasta, e.name);
    if (e.isDirectory()) return arquivos(caminho);
    return /\.tsx?$/u.test(e.name) ? [caminho] : [];
  });
}

describe("a tela diz «licença», e não «parada»", () => {
  it("nenhum texto de app/, components/ e lib/ traz a palavra", () => {
    const achados = ["app", "components", "lib"]
      .flatMap((p) => arquivos(path.join(RAIZ, p)))
      .flatMap((a) =>
        textosComParada(fs.readFileSync(a, "utf8"), path.relative(RAIZ, a).replaceAll("\\", "/")),
      );
    expect(achados).toEqual([]);
  }, 120_000);

  it("DISCRIMINA: acha o texto, o modelo e o JSX, e deixa o nome interno e o comentário", () => {
    expect(textosComParada('const a = "Tipo de parada";', "a.tsx")).toHaveLength(1);
    expect(textosComParada("const a = `Desfazer a parada de ${b}?`;", "a.tsx")).toHaveLength(1);
    expect(textosComParada("const a = <b>Licença ou parada</b>;", "a.tsx")).toHaveLength(1);
    expect(
      textosComParada(
        '/* a parada */ const a = { origem: "parada", s: "gravar-parada" };',
        "a.tsx",
      ),
    ).toEqual([]);
  });
});
