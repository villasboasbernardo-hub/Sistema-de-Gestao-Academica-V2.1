/**
 * `FR-040.1` · o que cada perfil exige para a conta nascer funcionando.
 *
 * ⚠️ **O CASO QUE DISCRIMINA É O PAR `encarregado_curso` × `operador`**, e não um perfil contra
 * "nenhum". Os dois são restritos; o que os separa é **de onde** vem a restrição — vínculo num, escopo
 * no outro — e é exatamente aí que a regra erra se for escrita por intuição. Um teste que só olhasse
 * um perfil restrito e um irrestrito passaria com a regra trocada entre os dois.
 */
import * as exigencias from "@/lib/dominio/exigencias-do-perfil";
import { modalidadesOferecidas } from "@/lib/dominio/modalidades";
import { describe, expect, it } from "vitest";

import {
  conferirExigenciasDoPerfil,
  dicaDoPerfil,
  escopoDaConta,
  escopoRestringe,
  exigeVinculoDeCurso,
  notaDoEscopo,
  perfilSoEad,
} from "@/lib/dominio/exigencias-do-perfil";
import { perfisDeclarados, type Perfil } from "@/lib/dominio/perfis";

const IRRESTRITOS: readonly Perfil[] = [
  "admin",
  "chefe_departamento_ensino",
  "visualizacao",
  "encarregado_administracao_academica",
  "ajudante_administracao_academica",
  "encarregado_orientacao_pedagogica",
  "ajudante_orientacao_pedagogica",
];

const SO_EAD: readonly Perfil[] = ["encarregado_ensino_a_distancia", "operador_ensino_a_distancia"];

describe("de onde vem o alcance de cada perfil", () => {
  it("⚠️ O CASO QUE DISCRIMINA · `encarregado_curso` exige VÍNCULO e `operador` NÃO", () => {
    expect(exigeVinculoDeCurso("encarregado_curso")).toBe(true);
    expect(exigeVinculoDeCurso("operador")).toBe(false);
  });

  it("⚠️ O CASO QUE DISCRIMINA · o escopo restringe `operador` e NÃO `encarregado_curso`", () => {
    expect(escopoRestringe("operador")).toBe(true);
    expect(escopoRestringe("encarregado_curso")).toBe(false);
  });

  it("os outros SETE não exigem nem são restringidos — medido em `app.cursos_do_usuario()`", () => {
    for (const perfil of IRRESTRITOS) {
      expect(exigeVinculoDeCurso(perfil), `${perfil} exigiu vínculo`).toBe(false);
      expect(escopoRestringe(perfil), `${perfil} teria escopo efetivo`).toBe(false);
    }
  });

  it("⚠️ os ONZE do enum estão cobertos — nenhum perfil fica sem veredito", () => {
    // Sem esta asserção, um perfil novo no enum passaria por aqui sem ninguém decidir o que ele
    // exige, e a tela ofereceria a ele a dica genérica de "alcança todos os cursos" — que pode ser
    // exatamente o contrário da verdade.
    const cobertos = new Set([...IRRESTRITOS, ...SO_EAD, "encarregado_curso", "operador"]);
    const declarados = perfisDeclarados();
    expect(declarados).toHaveLength(11);
    for (const p of declarados) expect(cobertos.has(p), `perfil sem veredito: ${p}`).toBe(true);
  });
});

describe("Bloco 25 · o escopo «EAD / semipresencial»", () => {
  it("⚠️ O CASO QUE DISCRIMINA · ele restringe QUALQUER perfil; a classificação, só o `operador`", () => {
    for (const perfil of perfisDeclarados()) {
      expect(escopoRestringe(perfil, "ead_semipresencial"), perfil).toBe(true);
    }
    for (const perfil of IRRESTRITOS)
      expect(escopoRestringe(perfil, "regular"), perfil).toBe(false);
  });

  it("nos dois perfis da Divisão de EAD ele é fixo, e nos outros é o escolhido", () => {
    for (const perfil of perfisDeclarados()) {
      const soEad = SO_EAD.includes(perfil);
      expect(perfilSoEad(perfil), perfil).toBe(soEad);
      expect(escopoDaConta(perfil, "geral"), perfil).toBe(soEad ? "ead_semipresencial" : "geral");
    }
  });

  it("a tela diz o efeito embaixo da escolha, e não diz mais que o escopo é inerte", () => {
    expect(notaDoEscopo("admin", "ead_semipresencial")).toContain("somente as turmas EAD");
    expect(notaDoEscopo("admin", "geral")).toContain("só o escopo «EAD / semipresencial»");
    expect(notaDoEscopo("operador", "regular")).toBeNull();
    expect(notaDoEscopo("operador_ensino_a_distancia", "ead_semipresencial")).toBe(
      "Fixo neste perfil.",
    );
  });
});

describe("a conferência que impede a conta inútil", () => {
  it("⚠️ `encarregado_curso` com ZERO vínculos é recusado, e a frase diz por quê", () => {
    const veredito = conferirExigenciasDoPerfil("encarregado_curso", 0);
    expect(veredito.atendida).toBe(false);
    if (!veredito.atendida) {
      expect(veredito.motivo).toContain("pelo menos um curso");
      // A frase explica o SINTOMA, que é o que torna o erro reconhecível: entra e não vê nada.
      expect(veredito.motivo).toContain("não vê curso algum");
    }
  });

  it("`encarregado_curso` com UM vínculo passa — a regra é haver algum, não quais", () => {
    expect(conferirExigenciasDoPerfil("encarregado_curso", 1).atendida).toBe(true);
  });

  it("⚠️ `operador` com ZERO vínculos passa, e é o contrário do que parece", () => {
    // Ele não fica vazio: `geral` devolve TODOS os cursos. Tratar os dois perfis igual recusaria
    // uma conta perfeitamente válida.
    expect(conferirExigenciasDoPerfil("operador", 0).atendida).toBe(true);
  });

  it("os irrestritos passam com zero vínculos", () => {
    for (const perfil of IRRESTRITOS) {
      expect(conferirExigenciasDoPerfil(perfil, 0).atendida, perfil).toBe(true);
    }
  });
});

describe("a dica que a tela mostra antes de alguém errar", () => {
  it("são QUATRO frases distintas, uma por grupo", () => {
    const frases = new Set([
      dicaDoPerfil("encarregado_curso"),
      dicaDoPerfil("operador"),
      dicaDoPerfil("admin"),
      dicaDoPerfil("operador_ensino_a_distancia"),
    ]);
    expect(frases.size).toBe(4);
  });

  it("a do `encarregado_curso` manda escolher curso; a do `operador` fala de restrição", () => {
    expect(dicaDoPerfil("encarregado_curso")).toContain("escolha ao menos um");
    expect(dicaDoPerfil("operador")).toContain("restringe");
    expect(dicaDoPerfil("admin")).toContain("todos os cursos");
  });
});

describe("Bloco 25 · o escopo ao trocar de perfil, e as modalidades oferecidas", () => {
  it("sair de um perfil da Divisão de EAD pede a escolha do escopo: nem fica EAD, nem vira Geral sozinho", () => {
    const { escopoAoTrocarDePerfil: trocar } = exigencias;
    const ead = "encarregado_ensino_a_distancia";
    expect(trocar(ead, "ajudante_administracao_academica", "ead_semipresencial")).toBe("");
    expect(trocar(ead, "operador_ensino_a_distancia", "ead_semipresencial")).toBe(
      "ead_semipresencial",
    );
    // A troca desfeita antes de gravar devolve o escopo que a conta tinha.
    expect(trocar(ead, "ajudante_administracao_academica", "geral")).toBe("geral");
    expect(trocar("operador", "admin", "ead_semipresencial")).toBe("ead_semipresencial");
  });

  it("quem é restrito a EAD não recebe «Presencial»; os demais recebem as três", () => {
    expect(modalidadesOferecidas(true).map((m) => m.valor)).toEqual(["ead", "semipresencial"]);
    expect(modalidadesOferecidas(false)).toHaveLength(3);
  });
});
