/**
 * Bloco 19 (spec 034) — a migration de dado dos currículos de 2027 (`20261207200144_curriculos_2027.sql`).
 *
 * D-1 (Bernardo Villas Boas, 07/12/2026): *"C-Ap-HN e C-Ap-FR nascem SEM UE e marcados como currículo por
 * competências (…), para o DSA das turmas de 2027 lançar sem UE; teste provando isso. CAHO nasce com as 131 UEs."*
 *
 * A migration se ABSTÉM na base do CI (sem os cursos), e por isso o pgTAP `157` só mede o dado numa base carregada.
 * Este teste lê o ARQUIVO versionado — o que vai para o remoto — e vale em qualquer base: os modelos, os números do
 * documento, nenhuma UE nos C-Ap, nenhum C-Espc, e só `insert` (a carga SÓ ACRESCENTA, regra 9.4).
 *
 * ⚠️ OS NÚMEROS ESPERADOS ESTÃO ESCRITOS À MÃO, tirados do quadro-resumo e da tabela "Disciplinas e Cargas Horárias" de
 *    cada documento (`specs/034-bloco-19-curriculos-2027/passo-2-pareamento.md` §1) — calculá-los do próprio arquivo
 *    provaria que o arquivo é igual a si mesmo.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

const ARQUIVO = resolve(__dirname, "../../supabase/migrations/20261207200144_curriculos_2027.sql");
const sql = readFileSync(ARQUIVO, "utf8");
/** Regra 9.1.1: varredura de texto lê código SEM comentário — "uso mencionado não é uso". */
const semComentario = sql.replace(/--[^\n]*/g, "");

/** As linhas de um `insert into _x values …;` da migration, já sem os parênteses externos. */
function linhasDe(tabela: string): string[] {
  const inicio = semComentario.indexOf(`insert into ${tabela} values`);
  expect(inicio, `bloco ${tabela} presente`).toBeGreaterThan(-1);
  const corpo = semComentario.slice(inicio).split(";\n")[0]!;
  return corpo
    .split("\n")
    .slice(1)
    .map((l) => l.trim().replace(/,$/, ""))
    .filter((l) => l.startsWith("("));
}

/** Os campos de uma linha de VALUES (texto entre aspas simples com '' escapado, ou literal). */
function campos(linha: string): string[] {
  return [...linha.slice(1, -1).matchAll(/'((?:[^']|'')*)'|([^,\s][^,]*)/g)].map((m) =>
    m[1] !== undefined ? m[1].replace(/''/g, "'") : m[2]!.trim(),
  );
}

describe("currículos de 2027 — a migration de dado", () => {
  it("é GERADA (nunca editada à mão) e diz de onde", () => {
    expect(sql).toContain("GERADA, NÃO ESCRITA À MÃO");
    expect(sql).toContain("python -X utf8 -m scripts.etl.gerar_carga_de_curriculos_novos");
  });

  it("D-1: C-Ap-HN e C-Ap-FR por COMPETÊNCIAS; o CAHO por unidade de ensino — vigência 01/01/2027", () => {
    const modelos = Object.fromEntries(linhasDe("_cur").map((l) => [campos(l)[0], campos(l)[5]]));
    expect(modelos).toEqual({
      "C-Ap-HN": "competencias",
      "C-Ap-FR": "competencias",
      CAHO: "unidades_de_ensino",
    });
    expect(semComentario).toContain("v_vigencia constant date := '2027-01-01'");
  });

  it("as disciplinas e a CH são as do documento (18/1.145, 9/535, 21/1.668)", () => {
    const porCurso = new Map<string, { n: number; ch: number }>();
    for (const l of linhasDe("_disc")) {
      const [curso, , , , ch] = campos(l);
      const atual = porCurso.get(curso!) ?? { n: 0, ch: 0 };
      porCurso.set(curso!, { n: atual.n + 1, ch: atual.ch + Number(ch) });
    }
    expect(Object.fromEntries(porCurso)).toEqual({
      "C-Ap-HN": { n: 18, ch: 1145 },
      "C-Ap-FR": { n: 9, ch: 535 },
      CAHO: { n: 21, ch: 1668 },
    });
  });

  it("D-1: as 131 UEs são TODAS de disciplina do CAHO — nenhuma do C-Ap-HN nem do C-Ap-FR", () => {
    const disciplinasDoCaho = new Set(
      linhasDe("_disc")
        .map(campos)
        .filter((c) => c[0] === "CAHO")
        .map((c) => c[2]),
    );
    const ues = linhasDe("_ue").map(campos);
    expect(ues).toHaveLength(131);
    expect(ues.filter((c) => !disciplinasDoCaho.has(c[0]))).toEqual([]);
    expect(ues.filter((c) => /^(HN|FR)-\d/.test(c[0]!))).toEqual([]);
  });

  it("item 4 sem objeto: os C-Espc não aparecem nos dados da carga", () => {
    const dados = semComentario.slice(semComentario.indexOf("insert into _cur values"));
    expect(dados).not.toMatch(/C-Espc/);
  });

  it("SÓ ACRESCENTA (regra 9.4): nenhum update nem delete em tabela do sistema", () => {
    expect(semComentario).not.toMatch(/\bupdate\s+public\./i);
    expect(semComentario).not.toMatch(/\bdelete\s+from\s+public\./i);
    // controle positivo: a varredura enxerga o que procura — a migration insere em public.
    expect(semComentario).toMatch(/insert\s+into\s+public\.curriculos/i);
  });

  it("D-7: as 32 avaliações com dúvida ficam FORA (25 + 14 + 39 entram)", () => {
    const porCurso: Record<string, number> = {};
    for (const c of linhasDe("_av").map(campos)) porCurso[c[0]!] = (porCurso[c[0]!] ?? 0) + 1;
    expect(porCurso).toEqual({ "C-Ap-HN": 25, "C-Ap-FR": 14, CAHO: 39 });
    expect(sql).toContain("32 avaliações com dúvida ficam FORA");
  });
});
