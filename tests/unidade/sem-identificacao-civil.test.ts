/**
 * Spec 046, item 3: o sistema não pede, não lê e não grava identificação civil nem residência de instrutor. A ficha impressa
 * traz esses campos em branco, para preencher à mão.
 *
 * ⚠️ O dado que já está no banco não é tocado: a visão com porteiro e a função continuam lá, sem quem as chame.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { CAMPOS_EM_BRANCO } from "@/lib/dominio/ficha-impressa";

const PROIBIDOS =
  /vw_instrutor_dados_pessoais|gravar_dados_pessoais_instrutor|\b(cpf|orgao_emissor|retelma|endereco_(logradouro|numero|complemento|bairro|cidade|estado|cep))\b/;

const semComentario = (fonte: string) =>
  fonte.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/(^|[^:])\/\/[^\n]*/g, "$1 ");

function fontes(pasta: string): string[] {
  return readdirSync(join(process.cwd(), pasta), { recursive: true })
    .map(String)
    .filter((nome) => /\.tsx?$/.test(nome))
    .map((nome) => join(pasta, nome).replaceAll("\\", "/"))
    .filter((nome) => nome !== "lib/tipos/database.ts");
}

describe("spec 046, item 3 · identificação civil fora do sistema", () => {
  it("nenhuma tela, ação ou validação toca nas colunas", () => {
    const todas = ["app", "components", "lib"].flatMap(fontes);
    expect(todas.length).toBeGreaterThan(300);
    expect(
      todas.filter((f) =>
        PROIBIDOS.test(semComentario(readFileSync(join(process.cwd(), f), "utf8"))),
      ),
    ).toEqual([]);
  });

  it("a ficha impressa traz os 12 campos para preencher à mão", () => {
    expect(CAMPOS_EM_BRANCO.map((c) => c.rotulo)).toEqual([
      "CPF",
      "RG",
      "Órgão emissor",
      "Telefone",
      "RETELMA",
      "Logradouro",
      "Número",
      "Complemento",
      "Bairro",
      "Cidade",
      "Estado",
      "CEP",
    ]);
  });
});
