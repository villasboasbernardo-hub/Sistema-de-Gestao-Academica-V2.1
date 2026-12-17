/**
 * Bloco 30 (spec 046), item 7 — salvar é do operador, publicar é do encarregado ou do ajudante; a alteração só conta
 * publicada. Aqui, a parte pura: o que ainda não foi salvo, o que espera publicação e quem assina.
 */
import { describe, expect, it } from "vitest";

import { semanasAPublicar } from "@/lib/dominio/dsa/a-publicar";
import { assinaturaDaPessoa, assinaturaPublicada } from "@/lib/dominio/dsa/assinantes";
import type { ResponsavelDoCurso } from "@/lib/dominio/dsa/assinaturas";
import {
  conteudoComparavel,
  documentosIguais,
  situacaoDaSemana,
  type EventoDaSemana,
  type TipoDeEvento,
} from "@/lib/dominio/dsa/publicacao";

const ev = (tipo: TipoDeEvento, hora: number, numero: number | null = null): EventoDaSemana => ({
  tipo,
  numero,
  justificativa: null,
  ocorridoEm: `2026-12-10T${String(hora).padStart(2, "0")}:00:00Z`,
  autor: null,
  hoje: null,
});
const publicada = [ev("salvo", 8), ev("publicado", 9, 0), ev("alteracao_iniciada", 10)];

describe("desistir da alteração", () => {
  it("⚠️ a semana volta a Publicado, travada, e não fica em alteração para sempre", () => {
    const s = situacaoDaSemana(
      [...publicada, ev("salvo", 11), ev("alteracao_descartada", 12)],
      0,
      false,
      0,
    );
    expect([s.situacao, s.travada, s.podeFazerAlteracao, s.podePublicarAlteracao]).toEqual([
      "publicado",
      true,
      true,
      false,
    ]);
  });
  it("pode desistir sem ter mexido em nada; no banco sem a regra nova, só com rascunho", () => {
    expect(situacaoDaSemana(publicada, 0, false, 0).podeDescartar).toBe(true);
    expect(situacaoDaSemana(publicada, 0, false, null).podeDescartar).toBe(false);
  });
  it("o descarte de antes desta regra não fecha a alteração antiga", () => {
    expect(
      situacaoDaSemana([...publicada, ev("rascunho_descartado", 11)], 0, false, 0).travada,
    ).toBe(false);
  });
});

describe("o que ainda não foi salvo na alteração", () => {
  it("⚠️ rascunho já salvo espera a publicação, e não é «não salvo»", () => {
    const s = situacaoDaSemana([...publicada, ev("salvo", 11)], 3, false, 0);
    expect(s.naoSalvos).toBe(0);
    expect(s.rascunhos).toBe(3);
    expect(s.alteracaoSalva).toBe(true);
    expect(s.podeDescartar).toBe(true);
  });
  it("mudança nova depois do salvar volta a ser «não salvo»", () => {
    const s = situacaoDaSemana([...publicada, ev("salvo", 11)], 3, false, 1);
    expect(s.naoSalvos).toBe(1);
    expect(s.alteracaoSalva).toBe(false);
  });
  it("descartada, a alteração não está mais salva", () => {
    const s = situacaoDaSemana(
      [...publicada, ev("salvo", 11), ev("rascunho_descartado", 12)],
      0,
      false,
      0,
    );
    expect(s.alteracaoSalva).toBe(false);
  });
  it("sem a contagem do banco, vale a regra de antes: todo rascunho é «não salvo»", () => {
    expect(situacaoDaSemana([...publicada, ev("salvo", 11)], 3, false).naoSalvos).toBe(3);
  });
});

describe("as assinaturas não fazem a semana parecer alterada", () => {
  it("o retrato com outras assinaturas é o mesmo papel", () => {
    const base = {
      curso: "X",
      semana: 1,
      semanaDoCurso: 1,
      primeiro: "a",
      ultimo: "b",
      alunos: 10,
      dias: [],
    };
    expect(
      documentosIguais(
        conteudoComparavel({ ...base, assinaturas: { esquerda: 1 } }),
        conteudoComparavel({ ...base, assinaturas: { esquerda: 2 } }),
      ),
    ).toBe(true);
  });
});

describe("as semanas que esperam publicação", () => {
  const turma = { codigo: "T1 2026", inicio: "2026-02-01", termino: "2026-12-18" };
  const e = (semana: number, tipo: TipoDeEvento, hora: number) => ({
    turmaCodigo: "T1 2026",
    ano: 2026,
    semana,
    tipo,
    ocorridoEm: `2026-12-10T${String(hora).padStart(2, "0")}:00:00Z`,
  });
  /* 16/12/2026 é a semana ISO 51. */
  const hoje = "2026-12-16";
  const chaves = (eventos: Parameters<typeof semanasAPublicar>[1]) =>
    semanasAPublicar([turma], eventos, hoje).map((s) => `${s.semana}:${s.alteracao}`);

  it("salva e nunca publicada, da semana corrente em diante", () => {
    expect(chaves([e(51, "salvo", 8), e(40, "salvo", 8)])).toEqual(["51:false"]);
  });
  it("alteração salva espera, em qualquer semana do ano", () => {
    expect(
      chaves([e(40, "publicado", 8), e(40, "alteracao_iniciada", 9), e(40, "salvo", 10)]),
    ).toEqual(["40:true"]);
  });
  it("alteração só iniciada, ou salva e descartada, não espera", () => {
    const aberta = [e(40, "publicado", 8), e(40, "alteracao_iniciada", 9)];
    expect(chaves(aberta)).toEqual([]);
    expect(chaves([...aberta, e(40, "salvo", 10), e(40, "alteracao_descartada", 11)])).toEqual([]);
  });
  it("publicada, sai da lista", () => {
    expect(chaves([e(51, "salvo", 8), e(51, "publicado", 9)])).toEqual([]);
  });
});

describe("quem assina", () => {
  const responsavel: ResponsavelDoCurso = {
    papel: "elaborador",
    preenchimento: "fixo",
    cursoId: "c",
    vigenteDe: "2026-01-01",
    vigenteAte: null,
    exibirNoDsa: true,
    ordem: 1,
    nomeCompleto: "Fulano de Tal",
    postoGraduacao: "1ºTen",
    especialidade: "RM2-T",
    funcaoDescricao: "Aux. da Div. de Adm. Acadêmica",
  };
  it("a pessoa cadastrada como responsável leva o posto e a função do cadastro", () => {
    const a = assinaturaDaPessoa(
      { nome: "FULANO DE TAL", rotuloDoPerfil: "Operador", posto: null, especialidade: null },
      "elaborador",
      [responsavel],
    );
    expect(a.funcaoDescricao).toBe("Aux. da Div. de Adm. Acadêmica");
    expect(a.postoPorExtenso).toBe("Primeiro-Tenente (RM2-T)");
    expect(a.resolvePeloUsuarioLogado).toBe(false);
  });
  it("⚠️ quem não é o responsável assina com o próprio nome, e não com o dele", () => {
    const a = assinaturaDaPessoa(
      { nome: "Beltrano", rotuloDoPerfil: "Ajudante", posto: null, especialidade: null },
      "encarregado_divisao",
      [responsavel],
    );
    expect([a.nomeCompleto, a.funcaoDescricao, a.postoPorExtenso]).toEqual([
      "Beltrano",
      "Ajudante",
      "",
    ]);
  });
  it("Bloco 32: o posto e a função do cadastro da conta valem sobre os do responsável", () => {
    const a = assinaturaDaPessoa(
      {
        nome: "Beltrano",
        rotuloDoPerfil: "Encarregado",
        posto: "Primeiro-Tenente",
        especialidade: null,
        funcao: "Encarregado da Divisão de Administração Acadêmica",
      },
      "encarregado_divisao",
      [responsavel],
    );
    expect([a.nomeCompleto, a.funcaoDescricao, a.postoPorExtenso]).toEqual([
      "Beltrano",
      "Encarregado da Divisão de Administração Acadêmica",
      "Primeiro-Tenente",
    ]);
  });
  it("Bloco 32: função vazia no cadastro da conta não apaga a do responsável", () => {
    const a = assinaturaDaPessoa(
      {
        nome: "Fulano de Tal",
        rotuloDoPerfil: "Operador",
        posto: null,
        especialidade: null,
        funcao: "",
      },
      "elaborador",
      [responsavel],
    );
    expect(a.funcaoDescricao).toBe("Aux. da Div. de Adm. Acadêmica");
  });
  it("a assinatura escrita no diálogo vai inteira para o retrato", () => {
    const a = assinaturaPublicada("elaborador", {
      nome: "Beltrano",
      posto: "Capitão-Tenente",
      funcao: "Auxiliar",
    });
    expect(a?.postoPorExtenso).toBe("Capitão-Tenente");
    expect(assinaturaPublicada("elaborador", { nome: "", posto: "", funcao: "" })).toBeNull();
  });
});
