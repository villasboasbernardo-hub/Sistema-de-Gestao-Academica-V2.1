/**
 * Spec 043 · a habilitação gravada chega às telas que oferecem a lista de habilitados, sem F5
 * (pedido de Bernardo Villas Boas, 15/12/2026). O percurso real está em `tests/e2e/turma-disciplinas.spec.ts`; aqui se
 * cobra que nenhuma das telas fique de fora.
 */
import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

const semComentario = (arquivo: string): string =>
  readFileSync(arquivo, "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/\/\/[^\n]*/g, " ");

describe("spec 043 · gravar habilitação atualiza quem lista os habilitados", () => {
  it.each([
    "app/(app)/turmas/[turma]/page.tsx",
    "app/(app)/turmas/[turma]/dsa/page.tsx",
    "app/(app)/cronograma/page.tsx",
  ])("%s escuta a gravação feita em outra aba", (pagina) => {
    expect(semComentario(pagina)).toContain("<AtualizarAoHabilitar />");
  });

  it("a Server Action revalida a ficha da turma, o DSA e o cronograma", () => {
    const acao = semComentario("lib/acoes/instrutor.ts");
    const corpo = acao.slice(
      acao.indexOf("export async function sincronizarHabilitacoes"),
      acao.indexOf("export async function excluirInstrutor"),
    );
    expect(corpo).toContain('revalidatePath("/turmas", "layout")');
    expect(corpo).toContain('revalidatePath("/cronograma")');
  });

  it("o formulário só avisa as outras abas DEPOIS de a habilitação estar gravada", () => {
    const formulario = semComentario("app/(app)/instrutores/FormularioDeInstrutor.tsx");
    const recusa = formulario.indexOf("if (!sincronizado.ok)");
    expect(recusa).toBeGreaterThan(0);
    expect(formulario.indexOf("anunciarHabilitacao();")).toBeGreaterThan(recusa);
  });
});
