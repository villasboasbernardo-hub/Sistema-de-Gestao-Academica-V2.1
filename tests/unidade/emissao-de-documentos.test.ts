/**
 * Q6 da spec 048 — quem EMITE a LIQ e a OS de Instrutoria (ler as telas segue a matriz; emitir é por perfil).
 */
import { describe, expect, it } from "vitest";

import { podeEmitir, quemEmite } from "@/lib/dominio/emissao-de-documentos";

describe("Q6 · quem emite a LIQ e a OS de Instrutoria", () => {
  it("a LIQ: Encarregado, Ajudante, Operador e Admin", () => {
    for (const perfil of [
      "admin",
      "encarregado_administracao_academica",
      "ajudante_administracao_academica",
      "operador",
    ])
      expect(podeEmitir("liq", perfil), perfil).toBe(true);
  });

  it("a OS: Encarregado, Ajudante e Admin — o Operador NÃO (o caso que discrimina os dois documentos)", () => {
    for (const perfil of [
      "admin",
      "encarregado_administracao_academica",
      "ajudante_administracao_academica",
    ])
      expect(podeEmitir("os", perfil), perfil).toBe(true);
    expect(podeEmitir("os", "operador")).toBe(false);
  });

  it("quem só lê não emite nenhum dos dois; sem sessão, também não", () => {
    for (const perfil of [
      "visualizacao",
      "encarregado_curso",
      "chefe_departamento_ensino",
      "operador_ensino_a_distancia",
      "",
      null,
      undefined,
    ]) {
      expect(podeEmitir("liq", perfil), String(perfil)).toBe(false);
      expect(podeEmitir("os", perfil), String(perfil)).toBe(false);
    }
  });

  it("a frase de quem emite, para quem só lê", () => {
    expect(quemEmite("liq")).toBe(
      "Quem emite a LIQ: o Encarregado e o Ajudante da Administração Acadêmica, o Operador e o Administrador.",
    );
    expect(quemEmite("os")).toBe(
      "Quem emite a OS de Instrutoria: o Encarregado e o Ajudante da Administração Acadêmica e o Administrador.",
    );
  });
});
