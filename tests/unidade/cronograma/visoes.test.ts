import { describe, expect, it } from "vitest";

import {
  alertaDeSobreposicao,
  gradeDeSalas,
  textoDasSemanasLivres,
  turmasSemSala,
  type AlocacaoDeSala,
} from "@/lib/dominio/cronograma/alocacao-de-salas";
import {
  classificacaoDoTexto,
  divergenciasDeDatas,
  gruposDoCalendario,
  periodoDaTurma,
  tituloComContagem,
  type TurmaDoCalendario,
} from "@/lib/dominio/cronograma/calendario-proens";
import { valorDasCelulas } from "@/lib/dominio/cronograma/grade";
import { opcoesDeDisciplina, visaoPorDisciplina } from "@/lib/dominio/cronograma/por-disciplina";
import {
  faixaDoTotal,
  legendaDasFaixas,
  rotuloDoInstrutor,
  visaoPorInstrutor,
} from "@/lib/dominio/cronograma/por-instrutor";
import { semanasDoAnoLetivo } from "@/lib/dominio/cronograma/semanas";
import { chaveDeDisciplina, chavesCasam, normalizarTexto } from "@/lib/dominio/cronograma/texto";

import { CELULAS, LINHAS, designado, semanasSinteticas } from "./sintetico";

const semanas = semanasSinteticas();
const ESCALA = { CMG: 1, CF: 2, CC: 3, CT: 4, "1ºTen": 5, "2ºTen": 6, SO: 7, "3ºSG": 10, Prof: 99 };

describe("spec 035 · texto normalizado para casar (C-8, C-9)", () => {
  it("sem acento, caixa, pontuação; abreviações da planilha expandidas; palavras de ligação fora", () => {
    expect(normalizarTexto("  INFO. APLICADA À HIDROGRAFIA ")).toBe("info aplicada a hidrografia");
    expect(chaveDeDisciplina("INFO. APLICADA À HIDROGRAFIA")).toBe(
      "informatica aplicada hidrografia",
    );
    expect(chaveDeDisciplina("Informática Aplicada à Hidrografia")).toBe(
      "informatica aplicada hidrografia",
    );
    expect(chaveDeDisciplina("HIDRO. E NAV. - ASPECTOS LEGAIS")).toBe(
      "hidrografia navegacao aspectos legais",
    );
    expect(chaveDeDisciplina("Hidrografia e Navegação: Aspectos Legais")).toBe(
      "hidrografia navegacao aspectos legais",
    );
  });
  it("casa por prefixo quando a planilha corta a palavra", () => {
    expect(
      chavesCasam(
        chaveDeDisciplina("EFEITOS ATMOSF. SOBRE A PROPAG. ELETROMAGNÉTICA"),
        chaveDeDisciplina("Efeitos Atmosféricos sobre a Propagação Eletromagnética"),
      ),
    ).toBe(true);
    expect(chavesCasam(chaveDeDisciplina("MARÉS"), chaveDeDisciplina("Meteorologia"))).toBe(false);
    expect(
      chavesCasam(chaveDeDisciplina("NAVEGAÇÃO"), chaveDeDisciplina("Navegação Astronômica")),
    ).toBe(false);
  });
});

describe("spec 035 · por instrutor (US3, FR-011, RN-ANT-01)", () => {
  const turma = {
    id: "t1",
    codigo: "C-Ap-HN 2027",
    cursoCodigo: "C-Ap-HN",
    linhas: LINHAS,
    valor: valorDasCelulas(CELULAS),
  };
  const outra = {
    id: "t2",
    codigo: "CAHO 2027",
    cursoCodigo: "CAHO",
    linhas: [
      { ...LINHAS[3]!, id: "met-caho", chPrevista: 30 },
      { ...LINHAS[4]!, id: "tfm-caho", instrutores: [designado("i1", 8)] },
    ],
    valor: valorDasCelulas([
      { linhaId: "met-caho", semana: "2027-05-10", ta: 7 },
      { linhaId: "tfm-caho", semana: "2027-05-10", ta: 2 },
    ]),
  };
  const instrutores = [
    { id: "i1", pg: "2ºTen", nomeCompleto: "ANA BEATRIZ", nomeDeGuerra: "ANA", ativo: true },
    { id: "i2", pg: "CMG", nomeCompleto: "CARLOS DANTAS", nomeDeGuerra: null, ativo: false },
    { id: "i3", pg: "CC", nomeCompleto: "RITA PAIVA", nomeDeGuerra: "PAIVA", ativo: true },
  ];
  const visao = visaoPorInstrutor({
    semanas,
    turmas: [turma, outra],
    instrutores,
    escala: ESCALA,
    limite: 15,
  });

  it("ordem por antiguidade (CMG, CC, 2ºTen), inativo marcado, rótulo posto + nome — sem coletivo (D-E14)", () => {
    /* O rótulo é o formato do RF-INSTR-15 (`nomeEmTexto`): P/G + nome completo, nunca o nome de guerra sozinho. */
    expect(visao.linhas.map((l) => l.rotulo)).toEqual([
      "CMG CARLOS DANTAS",
      "CC RITA PAIVA",
      "2ºTen ANA BEATRIZ",
    ]);
    expect(visao.linhas[0]?.inativo).toBe(true);
    expect(visao.avisos).toEqual([]);
  });

  it("a linha-mãe soma os subitens «↳ DISCIPLINA – curso» de todas as turmas; a coluna TOTAL soma o ano", () => {
    const paiva = visao.linhas[1]!;
    expect(paiva.subitens.map((s) => s.rotulo)).toEqual([
      "↳ METEOROLOGIA – C-Ap-HN",
      "↳ METEOROLOGIA – CAHO",
    ]);
    expect(paiva.porSemana.get("2027-05-10")).toBe(17);
    expect(paiva.total).toBe(78 + 7);
    const ana = visao.linhas[2]!;
    expect(ana.subitens.map((s) => s.rotulo)).toEqual([
      "↳ MAT E FÍSICA APLICADAS À HIDROGRAFIA – C-Ap-HN",
      "↳ TFM – CAHO",
    ]);
    expect(ana.porSemana.get("2027-05-10")).toBe(8);
  });

  it("a disciplina sem designado na ficha fica à parte e não entra em linha nenhuma", () => {
    expect(visao.semInstrutor).toEqual([
      { turmaCodigo: "C-Ap-HN 2027", rotulo: "TFM", chPrevista: 8 },
      { turmaCodigo: "C-Ap-HN 2027", rotulo: "LEVAN. HIDROG. FIM DE CURSO", chPrevista: 45 },
    ]);
  });

  it("as faixas 1–4, 5–9, 10–15, 16–20, >20 — com o limite como parâmetro", () => {
    expect([0, 1, 4, 5, 9, 10, 15, 16, 20, 21].map((ta) => faixaDoTotal(ta, 15))).toEqual([
      0, 1, 1, 2, 2, 3, 3, 4, 4, 5,
    ]);
    expect(faixaDoTotal(16, 20)).toBe(3);
    expect(faixaDoTotal(26, 20)).toBe(5);
    expect(legendaDasFaixas(15)[3]?.texto).toBe("16 a 20 TA — acima do limite geral de 15");
  });

  it("instrutor do previsto fora do cadastro recebido vira aviso, não exceção", () => {
    const v = visaoPorInstrutor({
      semanas,
      turmas: [turma],
      instrutores: [],
      escala: ESCALA,
      limite: 15,
    });
    expect(v.avisos.length).toBeGreaterThan(0);
    expect(v.linhas.length).toBe(3);
  });

  it("o rótulo cai no nome completo quando não há nome de guerra", () => {
    expect(rotuloDoInstrutor({ pg: "Prof", nomeCompleto: "Fulano", nomeDeGuerra: " " })).toBe(
      "Prof Fulano",
    );
  });
});

describe("spec 035 · por disciplina (US4)", () => {
  const t1 = {
    id: "t1",
    codigo: "C-Ap-HN 2027",
    cursoCodigo: "C-Ap-HN",
    linhas: LINHAS,
    valor: valorDasCelulas(CELULAS),
    instrutorDaLinha: (l: { instrutores: readonly { instrutorId: string }[] }) =>
      l.instrutores.map((i) => i.instrutorId).join(" · ") || null,
  };
  const t2 = {
    ...t1,
    id: "t2",
    codigo: "CAHO 2027",
    cursoCodigo: "CAHO",
    linhas: [{ ...LINHAS[3]!, id: "met-caho", rotulo: "Meteorologia", chPrevista: 30 }],
    valor: valorDasCelulas([{ linhaId: "met-caho", semana: "2027-05-17", ta: 7 }]),
  };
  it("as opções agrupam as linhagens pelo nome normalizado, contando as turmas", () => {
    const opcoes = opcoesDeDisciplina([t1, t2]);
    expect(opcoes.find((o) => o.chave === "meteorologia")).toEqual({
      chave: "meteorologia",
      rotulo: "METEOROLOGIA",
      turmas: 2,
    });
    expect(opcoes.find((o) => o.chave === chaveDeDisciplina("TFM"))?.turmas).toBe(1);
  });
  it("uma linha por turma, com a mãe somando os subitens e os instrutores dos subitens listados", () => {
    const linhas = visaoPorDisciplina({ chave: "meteorologia", semanas, turmas: [t1, t2] });
    expect(linhas.map((l) => l.cursoCodigo)).toEqual(["C-Ap-HN", "CAHO"]);
    expect(linhas[0]?.porSemana.get("2027-05-10")).toBe(10);
    expect(linhas[0]?.distribuida).toBe(78);
    expect(linhas[1]?.porSemana.get("2027-05-17")).toBe(7);
    const mat = visaoPorDisciplina({
      chave: chaveDeDisciplina("MAT E FÍSICA APLICADAS À HIDROGRAFIA"),
      semanas,
      turmas: [t1],
    });
    expect(mat[0]).toMatchObject({ instrutor: "i1 · i2", chPrevista: 18, distribuida: 18 });
  });
});

describe("spec 035 · Calendário PROENS (US5, FR-013)", () => {
  const turma = (
    codigo: string,
    curso: string,
    classificacao: string,
    inicio: string | null,
    fim: string | null,
    t: string | null = null,
  ): TurmaDoCalendario => ({
    id: codigo,
    codigo,
    cursoCodigo: curso,
    nomeCurso: curso,
    classificacao,
    ano: 2027,
    dataInicio: inicio,
    dataTermino: fim,
    turma: t,
  });
  const turmas = [
    turma("C-Exp-BATI T2 2027", "C-Exp-BATI", "expedito", null, null, "T2"),
    turma("CAHO 2027", "CAHO", "regular", "2027-01-05", "2027-12-17"),
    turma("C-Exp-BATI T1 2027", "C-Exp-BATI", "expedito", "2027-03-08", "2027-03-12", "T1"),
    turma("C-Ap-HN 2027", "C-Ap-HN", "regular", "2027-05-10", "2027-12-17"),
    turma("EST-QF-APOC 2027", "EST-QF-APOC", "estagio_qualificacao", "2027-02-15", "2027-02-26"),
  ];
  const semanasDoAno = semanasDoAnoLetivo(turmas);
  const grupos = gruposDoCalendario(turmas, semanasDoAno);

  it("grupos na ordem canônica com contagem; dentro, a ordem de turmas; a «A definir» sem barra", () => {
    expect(grupos.map(tituloComContagem)).toEqual([
      "CURSOS REGULARES  ·  2",
      "CURSOS EXPEDITOS  ·  2",
      "ESTÁGIOS DE QUALIFICAÇÃO  ·  1",
    ]);
    expect(grupos[0]?.linhas.map((l) => l.rotulo)).toEqual(["CAHO", "C-Ap-HN"]);
    const bati = grupos[1]!.linhas;
    expect(bati.map((l) => l.rotulo)).toEqual(["C-Exp-BATI (T1)", "C-Exp-BATI (T2)"]);
    expect(bati[0]?.semanas).toEqual(["2027-03-08"]);
    expect(bati[1]).toMatchObject({ periodo: "A definir", semanas: [] });
    expect(grupos[0]?.linhas[0]?.periodo).toBe("05/01 – 17/12");
    expect(grupos[0]?.linhas[0]?.semanas).toHaveLength(50);
  });

  it("período como a planilha; classificação a partir do texto", () => {
    expect(periodoDaTurma({ dataInicio: "2027-06-07", dataTermino: "2027-09-30" })).toBe(
      "07/06 – 30/09",
    );
    expect(classificacaoDoTexto("Aperfeiçoamento Avançado")).toBe("aperfeicoamento_avancado");
    expect(classificacaoDoTexto("Estágio de Qualificação")).toBe("estagio_qualificacao");
    expect(classificacaoDoTexto("Regular")).toBe("regular");
    expect(classificacaoDoTexto("Outra coisa")).toBeNull();
  });

  it("as divergências nomeiam turma, campo, PROENS e sistema; turma sem par é divergência de turma; nada muda", () => {
    const d = divergenciasDeDatas([
      {
        lida: {
          classificacao: "Regular",
          curso: "C-Ap-HN",
          turma: "01/2027",
          inicio: "2027-05-10",
          fim: "2027-12-16",
        },
        turma: turmas[3]!,
      },
      {
        lida: {
          classificacao: "Regular",
          curso: "CAHO",
          turma: "01/2027",
          inicio: "2027-01-05",
          fim: "2027-12-17",
        },
        turma: turmas[1]!,
      },
      {
        lida: {
          classificacao: "Regular",
          curso: "C-Ap-FR",
          turma: "01/2027",
          inicio: "2027-06-07",
          fim: "2027-09-30",
        },
        turma: null,
      },
    ]);
    expect(d).toEqual([
      {
        turmaCodigo: "C-Ap-HN 2027",
        cursoDoProens: "C-Ap-HN",
        turmaDoProens: "01/2027",
        campo: "fim",
        proens: "2027-12-16",
        sistema: "2027-12-17",
      },
      {
        turmaCodigo: null,
        cursoDoProens: "C-Ap-FR",
        turmaDoProens: "01/2027",
        campo: "turma",
        proens: "C-Ap-FR 01/2027",
        sistema: null,
      },
    ]);
  });
});

describe("spec 035 · Alocação por sala (US6, FR-014, RN-CONF-01 — alerta, nunca bloqueio)", () => {
  const semanasDoAno = semanasDoAnoLetivo([
    { dataInicio: "2027-01-04", dataTermino: "2027-12-17" },
  ]);
  const salas = [
    { id: "s-lab", nome: "Laboratório de Informática", virtual: false, ativa: true },
    { id: "s-moodle", nome: "Moodle", virtual: true, ativa: true },
  ];
  const aloc = (
    id: string,
    salaId: string,
    turmaCodigo: string,
    cursoCodigo: string,
    inicio: string,
    fim: string,
  ): AlocacaoDeSala => ({
    id,
    salaId,
    turmaId: `t-${id}`,
    turmaCodigo,
    cursoCodigo,
    classificacao: "especial",
    inicio,
    fim,
  });
  const alocacoes = [
    aloc("a1", "s-lab", "C-Esp-GAN-IALA 2027", "C-ESP-GAN", "2027-05-03", "2027-05-28"),
    aloc("a2", "s-lab", "CURSO IALA 2027", "IALA", "2027-05-24", "2027-05-28"),
    aloc("a3", "s-lab", "EST-QF-APOC 2027", "EST-QF-APOC", "2027-02-15", "2027-02-26"),
    aloc(
      "a4",
      "s-moodle",
      "EST-QF-PROC-MF-EAD 2027",
      "EST-QF-PROC-MF-EAD",
      "2027-05-04",
      "2027-06-02",
    ),
    aloc(
      "a5",
      "s-moodle",
      "C-ApA-PCN-PR-EAD T1 2027",
      "C-ApA-PCN-PR-EAD",
      "2027-03-01",
      "2027-06-02",
    ),
  ];
  const grade = gradeDeSalas({ semanas: semanasDoAno, salas, alocacoes });

  it("a célula traz as turmas da semana; duas numa sala física é sobreposição; na virtual não", () => {
    const lab = grade.linhas[0]!;
    const semanaDoIala = lab.celulas.find((c) => c.segunda === "2027-05-24")!;
    expect(semanaDoIala.turmas.map((t) => t.rotulo)).toEqual(["C-ESP-GAN", "IALA"]);
    expect(semanaDoIala.sobreposta).toBe(true);
    expect(grade.sobreposicoes).toEqual([
      {
        salaNome: "Laboratório de Informática",
        segunda: "2027-05-24",
        turmas: ["C-ESP-GAN", "IALA"],
      },
    ]);
    const moodle = grade.linhas[1]!;
    expect(moodle.celulas.find((c) => c.segunda === "2027-05-10")?.turmas).toHaveLength(2);
    expect(moodle.celulas.every((c) => !c.sobreposta)).toBe(true);
  });

  it("Bloco 25 · a sala ocupada por turma fora do acesso não é livre, e a grade não diz de quem é", () => {
    const comOutra = gradeDeSalas({
      semanas: semanasDoAno,
      salas,
      alocacoes,
      foraDoAlcance: [
        { salaId: salas[0]!.id, inicio: "2027-01-04", fim: "2027-01-15" },
        { salaId: salas[0]!.id, inicio: "2027-05-24", fim: "2027-05-28" },
      ],
    });
    const lab = comOutra.linhas[0]!;
    expect(lab.semanasLivres).toBe(grade.linhas[0]!.semanasLivres - 2);
    expect(lab.celulas[0]).toMatchObject({ turmas: [], ocupadaPorOutra: true, sobreposta: false });
    expect(comOutra.sobreposicoes[0]!.turmas).toEqual([
      "C-ESP-GAN",
      "IALA",
      "turma fora do seu acesso",
    ]);
  });

  it("as semanas livres e as faixas LIVRE", () => {
    const lab = grade.linhas[0]!;
    expect(semanasDoAno).toHaveLength(50);
    expect(lab.semanasLivres).toBe(50 - 2 - 4);
    expect(lab.faixasLivres.map((f) => f.semanas)).toEqual([6, 9, 29]);
    expect(lab.faixasLivres[0]).toMatchObject({ de: "2027-01-04", ate: "2027-02-08" });
    expect(textoDasSemanasLivres(0)).toBe("Nenhuma");
    expect(textoDasSemanasLivres(1)).toBe("1 semana");
    expect(textoDasSemanasLivres(42)).toBe("42 semanas");
  });

  it("turmas sem sala, com a sala da ficha como sugestão; turma sem data não entra", () => {
    expect(
      turmasSemSala(
        [
          {
            id: "t-a1",
            codigo: "C-Esp-GAN-IALA 2027",
            salaAlocada: null,
            dataInicio: "2027-05-03",
          },
          { id: "t-x", codigo: "C-Esp-ME 2027", salaAlocada: "Sala 04", dataInicio: "2027-04-12" },
          { id: "t-y", codigo: "C-Exp-BATI T2 2027", salaAlocada: "Sala 04", dataInicio: null },
        ],
        alocacoes,
      ),
    ).toEqual([{ id: "t-x", codigo: "C-Esp-ME 2027", sugestao: "Sala 04" }]);
  });

  it("o alerta do diálogo nomeia a turma atingida e diz que grava mesmo assim; sala virtual não alerta", () => {
    expect(
      alertaDeSobreposicao(
        { salaId: "s-lab", turmaId: "t-nova", inicio: "2027-05-17", fim: "2027-05-21" },
        alocacoes,
        false,
      ),
    ).toMatch(/C-Esp-GAN-IALA 2027.*gravada mesmo assim/);
    expect(
      alertaDeSobreposicao(
        { salaId: "s-lab", turmaId: "t-nova", inicio: "2027-06-07", fim: "2027-06-11" },
        alocacoes,
        false,
      ),
    ).toBeNull();
    expect(
      alertaDeSobreposicao(
        { salaId: "s-moodle", turmaId: "t-nova", inicio: "2027-05-10", fim: "2027-05-14" },
        alocacoes,
        true,
      ),
    ).toBeNull();
    // A própria turma não é sobreposição consigo mesma (editar a alocação).
    expect(
      alertaDeSobreposicao(
        { salaId: "s-lab", turmaId: "t-a3", inicio: "2027-02-15", fim: "2027-02-26" },
        alocacoes,
        false,
      ),
    ).toBeNull();
  });
});
