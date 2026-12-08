/**
 * A importação do CRONOS e do PROENS (spec 035, T009): a leitura das abas sobre pastas sintéticas (geometria do v13, sem nome real),
 * o casamento de turma/disciplina/instrutor e a prévia idempotente. O arquivo real só quando está nesta máquina.
 */
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import {
  casarDisciplina,
  casarInstrutor,
  casarTurma,
  chaveDeCurso,
  separarInstrutor,
  separarNomeDaTurma,
  type InstrutorCandidato,
  type TurmaCandidata,
} from "@/scripts/manutencao/lancar_cronograma_2027/leitura/casamento";
import {
  distribuidaDaLinha,
  ehAbaDeTurma,
  lerAbaCronos,
  lerTitulo,
  separarSubitem,
} from "@/scripts/manutencao/lancar_cronograma_2027/leitura/cronos";
import {
  chaveNatural,
  previaDaTurma,
  resumoDaPrevia,
  type LinhaParaGravar,
} from "@/scripts/manutencao/lancar_cronograma_2027/leitura/previa";
import { montarImportacaoProens } from "@/scripts/manutencao/lancar_cronograma_2027/leitura/pipeline";
import {
  lerAlocacaoPorSala,
  lerDatasDosCursos,
  nomeDaSalaNoCadastro,
} from "@/scripts/manutencao/lancar_cronograma_2027/leitura/proens";
import type { LinhaDoPrevisto } from "@/lib/dominio/cronograma/tipos";
import {
  lerXlsx,
  abaChamada,
  type AbaLida,
} from "@/scripts/manutencao/lancar_cronograma_2027/leitura/planilha";
import { serieDaData } from "@/lib/planilha/pasta";

const FONTES = resolve(process.cwd(), "docs/fontes/2027");
const CRONOS = resolve(FONTES, "CRONOS_2027_v13_todos_os_cursos.xlsx");
const PROENS = resolve(FONTES, "Calendario_PROENS_2027_v10.xlsx");

/** Monta uma `AbaLida` a partir de um mapa `A1 → valor` e das mesclas. */
function aba(
  nome: string,
  celulas: Record<string, string | number | boolean>,
  mesclas: string[] = [],
): AbaLida {
  return { nome, celulas: new Map(Object.entries(celulas)), mesclas };
}

/** Uma aba CRONOS sintética: 4 semanas (10/05 a 31/05), a de 31/05 como «TREINAMENTO CIAA» («---»). */
function abaCronosSintetica(): AbaLida {
  const c: Record<string, string | number | boolean> = {
    A1: "C-Ap-HN 2027 — CRONOS (10/05 a 16/12/2027) — 45 TA por semana",
    A4: "CÓD.",
    B4: "DISCIPLINAS",
    C4: "10–14",
    D4: "17–21",
    E4: "24–28",
    F4: "31–04",
    G4: "CARGA HORÁRIA PREVISTA",
    H4: "CARGA HORÁRIA DISTRIBUÍDA",
    I4: "SITUAÇÃO",
    J4: "CARGA HORÁRIA RESTANTE",
    K4: "INSTRUTOR (p/ planilhão)",
    B5: "segunda",
    C5: serieDaData("2027-05-10"),
    D5: serieDaData("2027-05-17"),
    E5: serieDaData("2027-05-24"),
    F5: serieDaData("2027-05-31"),
    B6: "semana",
    C6: 1,
    D6: 2,
    E6: 3,
    F6: "---",
    A7: "I",
    B7: "MAT E FÍSICA APLICADAS À HIDROGRAFIA",
    D7: 6,
    E7: 6,
    F7: "TREINAMENTO CIAA",
    G7: 12,
    H7: 12,
    I7: "CORRETO",
    J7: 0,
    B8: "↳ Matemática – 2ºTen (RM2-T) Fulana Souza",
    D8: 3,
    E8: 3,
    G8: 6,
    K8: "2ºTen (RM2-T) Fulana Souza",
    B9: "↳ Física – CC Beltrano",
    C9: "RECON",
    D9: 3,
    E9: 3,
    G9: 6,
    K9: "CC Beltrano",
    A10: "IV",
    B10: "METEOROLOGIA",
    C10: 12,
    D10: 12,
    E10: "q",
    G10: 24,
    K10: "CC (T) Sicrano Barreto",
    A11: "XVII",
    B11: "TFM",
    C11: 2,
    D11: 2.5,
    G11: 4,
    K11: "",
    A12: "RE",
    B12: "TOTAL DAS DISCIPLINAS",
    C12: 14,
    D12: 20,
    E12: 6,
    G12: 40,
    A13: "LP",
    B13: "LICENÇA DE PAGAMENTO",
    E13: 9,
    G13: 9,
    A14: "FE",
    B14: "FERIADOS",
    G14: 0,
    A15: "TR",
    B15: "TEMPO RESERVA",
    C15: 4,
    G15: 4,
    B16: "TOTAL RESERVA (LP + FE + TR)",
    C16: 4,
    E16: 9,
    G16: 13,
    A17: "TA",
    B17: "TEMPO PARA ADMINISTRAÇÃO",
    C17: 5,
    G17: 5,
    B18: "TOTAL ADMINISTRAÇÃO",
    C18: 5,
    G18: 5,
    A19: "SO",
    B19: "SEGORG",
    C19: 8,
    G19: 8,
    A20: "EX",
    B20: "EXTRA-CLASSE",
    D20: 21,
    G20: 21,
    A21: "TEC",
    B21: "TOTAL EXTRA-CLASSE",
    C21: 8,
    D21: 21,
    G21: 29,
    A22: "GE",
    B22: "TOTAL GERAL",
    C22: 31,
    D22: 41,
    E22: 15,
    F22: 0,
    G22: 87,
    A23: "META",
    B23: "TA DISPONÍVEIS NA SEMANA (dias do período × TA/dia)",
    C23: 45,
    D23: 45,
    E23: 45,
    F23: 0,
    B25: "LEGENDA",
    B26: "Disciplina — carga digitada na semana",
  };
  return aba("CRONOS Ap-HN", c, ["F7:F11"]);
}

describe("spec 035 · a aba CRONOS lida (FR-016, contracts/importacao.md)", () => {
  const lida = lerAbaCronos(abaCronosSintetica());

  it("título, semanas (segunda e número, «---» = null) e colunas", () => {
    expect(lida.nomeDaTurma).toBe("C-Ap-HN 2027");
    expect(lida.taPorSemanaDeclarado).toBe(45);
    expect(lida.semanas.map((s) => [s.segunda, s.numero])).toEqual([
      ["2027-05-10", 1],
      ["2027-05-17", 2],
      ["2027-05-24", 3],
      ["2027-05-31", null],
    ]);
    expect(
      lerTitulo(
        "EST-QF-PROC-MF-EAD 2027 — CRONOS (04/05 a 02/06/2027) — a distância, 3 TA/dia (20 dias letivos)",
      ),
    ).toEqual({
      nomeDaTurma: "EST-QF-PROC-MF-EAD 2027",
      taPorSemanaDeclarado: null,
      taPorDiaDeclarado: 3,
    });
  });

  it("as linhas na ordem, com os tipos pelo bloco e pela sigla; os totais NÃO entram; a META é lida à parte", () => {
    expect(lida.linhas.map((l) => [l.tipo, l.sigla, l.rotulo])).toEqual([
      ["disciplina", "I", "MAT E FÍSICA APLICADAS À HIDROGRAFIA"],
      ["disciplina", "IV", "METEOROLOGIA"],
      ["disciplina", "XVII", "TFM"],
      ["lp", "LP", "LICENÇA DE PAGAMENTO"],
      ["feriados", "FE", "FERIADOS"],
      ["tr", "TR", "TEMPO RESERVA"],
      ["administracao", "TA", "TEMPO PARA ADMINISTRAÇÃO"],
      ["extraclasse", "SO", "SEGORG"],
      ["extraclasse", "EX", "EXTRA-CLASSE"],
    ]);
    expect(lida.totaisLidos.map((t) => t.rotulo)).toEqual([
      "TOTAL DAS DISCIPLINAS",
      "TOTAL RESERVA (LP + FE + TR)",
      "TOTAL ADMINISTRAÇÃO",
      "TOTAL EXTRA-CLASSE",
      "TOTAL GERAL",
    ]);
    expect(lida.totaisLidos[4]?.porSemana.get("2027-05-17")).toBe(41);
    expect([...lida.metaLida]).toEqual([
      ["2027-05-10", 45],
      ["2027-05-17", 45],
      ["2027-05-24", 45],
      ["2027-05-31", 0],
    ]);
  });

  it("os subitens ficam dentro da disciplina, com instrutor e rótulo separados pelo «–»; a mãe sem células próprias", () => {
    const mat = lida.linhas[0]!;
    expect(mat.subitens.map((s) => [s.rotulo, s.instrutorTexto, s.chPrevista])).toEqual([
      ["↳ Matemática", "2ºTen (RM2-T) Fulana Souza", 6],
      ["↳ Física", "CC Beltrano", 6],
    ]);
    expect([...mat.celulas]).toEqual([]); // a mãe tem só fórmulas: a soma vem dos subitens
    expect(distribuidaDaLinha(mat)).toBe(12);
    expect(mat.chPrevista).toBe(12);
    expect(mat.instrutorTexto).toBeNull();
  });

  it("células: inteiro entra; zero não; texto em maiúsculas (mesclado na disciplina, ou numa célula só do subitem — o «RECON» do CAHO) é semana especial; «q» e 2.5 são pendências", () => {
    expect([...lida.linhas[1]!.celulas]).toEqual([
      ["2027-05-10", 12],
      ["2027-05-17", 12],
    ]);
    expect([...lida.linhas[4]!.celulas]).toEqual([]);
    expect(lida.especiais).toEqual([
      { segunda: "2027-05-31", rotulo: "TREINAMENTO CIAA", contaNaNumeracao: false },
      { segunda: "2027-05-10", rotulo: "RECON", contaNaNumeracao: true },
    ]);
    expect(lida.pendencias.map((p) => p.tipo)).toEqual(["celula_com_texto", "celula_nao_inteira"]);
    expect(lida.pendencias[0]?.descricao).toMatch(/«q».*linha 10.*2027-05-24/);
    expect(lida.linhas[2]!.instrutorTexto).toBeNull(); // «» = a definir
  });

  it("separações: subitem com parte; aba de turma × PREMISSAS/CARGA", () => {
    expect(separarSubitem("↳ Hidrografia em sala – CF Fulano")).toEqual({
      rotulo: "Hidrografia em sala",
      instrutorTexto: "CF Fulano",
      parte: "em sala",
    });
    expect(separarSubitem("↳ RECON")).toEqual({
      rotulo: "RECON",
      instrutorTexto: null,
      parte: "RECON",
    });
    expect(ehAbaDeTurma("PREMISSAS")).toBe(false);
    expect(ehAbaDeTurma("CARGA POR INSTRUTOR")).toBe(false);
    expect(ehAbaDeTurma("Exp-OBS-ME 1")).toBe(true);
  });
});

describe("spec 035 · o casamento (FR-017; C-8, C-9)", () => {
  const turmas: TurmaCandidata[] = [
    { id: "t-aphn", codigo: "C-Ap-HN 2027", cursoCodigo: "C-Ap-HN", turma: null, ano: 2027 },
    { id: "t-espchn", codigo: "C-Espc-HN 2027", cursoCodigo: "C-Espc-HN", turma: null, ano: 2027 },
    {
      id: "t-obs1",
      codigo: "C-Exp-Obs-ME T1 2027",
      cursoCodigo: "C-Exp-Obs-ME",
      turma: "T1",
      ano: 2027,
    },
    {
      id: "t-obs2",
      codigo: "C-Exp-Obs-ME T2 2027",
      cursoCodigo: "C-Exp-Obs-ME",
      turma: "T2",
      ano: 2027,
    },
    {
      id: "t-apoc",
      codigo: "EST-QF-APOC 2027",
      cursoCodigo: "EST-QF-APOC",
      turma: null,
      ano: 2027,
    },
    {
      id: "t-gan",
      codigo: "C-Esp-GAN-IALA 2027",
      cursoCodigo: "C-Esp-GAN-IALA",
      turma: null,
      ano: 2027,
    },
    {
      id: "t-metocsp",
      codigo: "C-Exp-Metoc-OF-SP 2027",
      cursoCodigo: "C-Exp-Metoc-OF-SP",
      turma: null,
      ano: 2027,
    },
    {
      id: "t-metoc",
      codigo: "C-Exp-Metoc-Of 2027",
      cursoCodigo: "C-Exp-Metoc-Of",
      turma: null,
      ano: 2027,
    },
  ];
  const casar = (nomeDaAba: string, nomeDaTurma: string) =>
    casarTurma({ nomeDaAba, nomeDaTurma, turmasDoAno: turmas });

  it("a chave do curso ignora hífens, caixa, o «C-» inicial e o «QF»", () => {
    expect(chaveDeCurso("C-Ap-HN")).toBe("aphn");
    expect(chaveDeCurso("Ap-HN")).toBe("aphn");
    expect(chaveDeCurso("C-Espc-HN")).toBe("espchn");
    expect(chaveDeCurso("EST-QF-APOC")).toBe("estapoc");
    expect(chaveDeCurso("EST-APOC")).toBe("estapoc");
    expect(chaveDeCurso("C-Exp-Metoc-OF-SP")).toBe("expmetocofsp");
    expect(separarNomeDaTurma("C-Exp-OBS-ME 01/2027")).toEqual({
      sigla: "C-Exp-OBS-ME",
      numero: 1,
      ano: 2027,
    });
    expect(separarNomeDaTurma("Exp-OBS-ME 2")).toEqual({
      sigla: "Exp-OBS-ME",
      numero: 2,
      ano: null,
    });
    expect(separarNomeDaTurma("C-Ap-HN 2027")).toEqual({
      sigla: "C-Ap-HN",
      numero: null,
      ano: 2027,
    });
  });

  it("o código entre parênteses no fim do nome casa o código do currículo («… (OPAP I)»)", () => {
    const opap = [
      {
        id: "o1",
        codigo: "OPAP I",
        nome: "CONCEITOS BÁSICOS SOBRE OPERAÇÕES POLARES.",
        nomeNoDsa: null,
        chPrevista: 15,
      },
      {
        id: "o2",
        codigo: "OPAP II",
        nome: "METEOROLOGIA ANTÁRTICA.",
        nomeNoDsa: null,
        chPrevista: 13,
      },
    ];
    expect(
      casarDisciplina({
        sigla: "II",
        rotulo: "METEOROLOGIA ANTÁRTICA (OPAP II)",
        disciplinasDaTurma: opap,
      }),
    ).toMatchObject({ tipo: "casada", disciplina: { id: "o2" } });
    expect(
      casarDisciplina({ sigla: "AV", rotulo: "AMBIENTAÇÃO (AVA)", disciplinasDaTurma: opap }),
    ).toMatchObject({ tipo: "sem_par" });
  });

  it("a aba com sufixo de modalidade (-SP) NÃO casa o curso presencial de mesma raiz (ensaio de 08/12/2026)", () => {
    const semSp = turmas.filter((t) => t.id !== "t-metocsp");
    expect(
      casarTurma({ nomeDaAba: "Exp-METOC-OF-SP", nomeDaTurma: "", turmasDoAno: semSp }),
    ).toMatchObject({ tipo: "sem_par" });
    expect(
      casarTurma({ nomeDaAba: "Exp-METOC-OF", nomeDaTurma: "", turmasDoAno: semSp }),
    ).toMatchObject({
      tipo: "casada",
      turma: { id: "t-metoc" },
    });
  });

  it("casa a turma pelo título e, se não, pelo nome da aba; o número escolhe T1/T2; Ap-HN não vira Espc-HN", () => {
    expect(casar("CRONOS Ap-HN", "C-Ap-HN 2027")).toMatchObject({
      tipo: "casada",
      turma: { id: "t-aphn" },
    });
    expect(casar("CRONOS Espc-HN", "C-Espc-HN 2027")).toMatchObject({
      tipo: "casada",
      turma: { id: "t-espchn" },
    });
    expect(casar("Exp-OBS-ME 1", "C-Exp-OBS-ME 01/2027")).toMatchObject({
      tipo: "casada",
      turma: { id: "t-obs1" },
    });
    expect(casar("Exp-OBS-ME 2", "")).toMatchObject({ tipo: "casada", turma: { id: "t-obs2" } });
    expect(casar("EST-APOC", "EST-QF-APOC 2027")).toMatchObject({
      tipo: "casada",
      turma: { id: "t-apoc" },
    });
    expect(casar("Exp-METOC-OF-SP", "C-Exp-METOC-OF-SP 2027")).toMatchObject({
      tipo: "casada",
      turma: { id: "t-metocsp" },
    });
    expect(casar("Exp-METOC-OF", "C-Exp-METOC-OF 2027")).toMatchObject({
      tipo: "casada",
      turma: { id: "t-metoc" },
    });
    expect(casar("x", "C-ESP-GAN")).toMatchObject({ tipo: "casada", turma: { id: "t-gan" } });
  });

  it("sem par: curso que não existe no ano; ou duas turmas sem número", () => {
    expect(casar("CRONOS Ap-FR", "C-Ap-FR 2027")).toMatchObject({
      tipo: "sem_par",
      candidatos: [],
    });
    const r = casar("Exp-OBS-ME", "C-Exp-OBS-ME 2027");
    expect(r.tipo).toBe("sem_par");
    if (r.tipo === "sem_par") expect(r.candidatos.map((c) => c.id)).toEqual(["t-obs1", "t-obs2"]);
  });

  const disciplinas = [
    {
      id: "d1",
      codigo: "HN-2701-0338",
      nome: "Matemática e Física Aplicadas à Hidrografia",
      nomeNoDsa: "MAT E FÍSICA",
      chPrevista: 114,
    },
    {
      id: "d2",
      codigo: "HN-2702-0450",
      nome: "Informática Aplicada à Hidrografia",
      nomeNoDsa: null,
      chPrevista: 45,
    },
    { id: "d3", codigo: "IV", nome: "Meteorologia", nomeNoDsa: null, chPrevista: 55 },
    { id: "d4", codigo: "V", nome: "Navegação", nomeNoDsa: null, chPrevista: 70 },
    { id: "d5", codigo: "VII", nome: "Navegação Astronômica", nomeNoDsa: null, chPrevista: 50 },
    { id: "d6", codigo: "XI", nome: "Hidrografia", nomeNoDsa: null, chPrevista: 142 },
    {
      id: "d7",
      codigo: "XIII",
      nome: "Hidrografia e Navegação: Aspectos Legais",
      nomeNoDsa: null,
      chPrevista: 30,
    },
  ];
  const casarD = (sigla: string | null, rotulo: string) =>
    casarDisciplina({ sigla, rotulo, disciplinasDaTurma: disciplinas });

  it("disciplina: pelo código, pelo romano, pelo nome normalizado (com abreviação), pelo nome no DSA, por prefixo; senão sem par", () => {
    expect(casarD("HN-2701-0338", "qualquer")).toMatchObject({
      tipo: "casada",
      disciplina: { id: "d1" },
      por: "codigo",
    });
    expect(casarD("IV", "METEOROLOGIA")).toMatchObject({
      tipo: "casada",
      disciplina: { id: "d3" },
      por: "codigo",
    });
    expect(casarD("II", "INFO. APLICADA À HIDROGRAFIA")).toMatchObject({
      tipo: "casada",
      disciplina: { id: "d2" },
      por: "nome",
    });
    expect(casarD("I", "MAT E FÍSICA")).toMatchObject({
      tipo: "casada",
      disciplina: { id: "d1" },
      por: "nome",
    });
    expect(casarD(null, "NAVEGAÇÃO")).toMatchObject({
      tipo: "casada",
      disciplina: { id: "d4" },
      por: "nome",
    });
    expect(casarD(null, "HIDRO. E NAV. - ASPECTOS LEGAIS")).toMatchObject({
      tipo: "casada",
      disciplina: { id: "d7" },
      por: "nome",
    });
    expect(casarD(null, "NAVEGAÇÃO ASTRON.")).toMatchObject({
      tipo: "casada",
      disciplina: { id: "d5" },
      por: "prefixo",
    });
    expect(casarD("XX", "GEODÉSIA")).toMatchObject({ tipo: "sem_par", candidatos: [] });
  });

  /* ⚠️ Nomes SINTÉTICOS (repositório público): a forma reproduz os casos da planilha — dois CC com o mesmo sobrenome, um
   *    nome de guerra, civis pelo primeiro nome —, nunca uma pessoa. */
  const instrutores: InstrutorCandidato[] = [
    {
      id: "i1",
      codigo: "10",
      pg: "CC",
      nomeCompleto: "PRIMEIRO FULANO DA AMOSTRA",
      nomeDeGuerra: "FULANO",
      categoria: "Militar",
    },
    {
      id: "i2",
      codigo: "11",
      pg: "CC",
      nomeCompleto: "SEGUNDO FULANO DE TESTE",
      nomeDeGuerra: null,
      categoria: "Militar",
    },
    {
      id: "i3",
      codigo: "12",
      pg: "CMG",
      nomeCompleto: "BELTRANO SINTETICO TERCEIRO",
      nomeDeGuerra: null,
      categoria: "Militar",
    },
    {
      id: "i4",
      codigo: "13",
      pg: "2ºTen",
      nomeCompleto: "SICRANA AMOSTRAL QUARTA",
      nomeDeGuerra: null,
      categoria: "Militar",
    },
    {
      id: "i5",
      codigo: "14",
      pg: "Prof",
      nomeCompleto: "QUINTO DOCENTE CIVIL",
      nomeDeGuerra: null,
      categoria: "Civil",
    },
    {
      id: "i6",
      codigo: "15",
      pg: "Profª",
      nomeCompleto: "SEXTA DOCENTE CIVIL",
      nomeDeGuerra: null,
      categoria: "Civil",
    },
    {
      id: "i7",
      codigo: "16",
      pg: "SO",
      nomeCompleto: "SETIMO PRACA DE GUERRA",
      nomeDeGuerra: "PRACA",
      categoria: "Militar",
    },
    {
      id: "i8",
      codigo: "17",
      pg: "SC",
      nomeCompleto: "OITAVO LUIZ AMOSTRAL",
      nomeDeGuerra: null,
      categoria: "SCNS",
    },
  ];
  const casarI = (
    texto: string | null,
    apelidos: Map<string, { instrutorId: string | null; coletivo: string | null }> = new Map(),
  ) => casarInstrutor({ texto, instrutores, apelidos });

  it("separa posto, qualificador e nome", () => {
    expect(separarInstrutor("2ºTen (RM2-T) Sicrana Amostral")).toEqual({
      posto: "2ºTen",
      nome: "Sicrana Amostral",
    });
    expect(separarInstrutor("CMG (RM1) Terceiro")).toEqual({ posto: "CMG", nome: "Terceiro" });
    expect(separarInstrutor("3ºSG-EP Fulano Teste")).toEqual({
      posto: "3ºSG",
      nome: "Fulano Teste",
    });
    expect(separarInstrutor("Prof Quinto")).toEqual({ posto: "Prof", nome: "Quinto" });
    expect(separarInstrutor("Profª Sexta")).toEqual({ posto: "Profª", nome: "Sexta" });
    expect(separarInstrutor("SO (RM1-ME) Praca")).toEqual({ posto: "SO", nome: "Praca" });
  });

  it("vazio = a definir; LHFC/Orientadores = coletivo; XXX = a definir", () => {
    expect(casarI(null)).toEqual({ tipo: "a_definir" });
    expect(casarI("")).toEqual({ tipo: "a_definir" });
    expect(casarI("LHFC (Ap-HN) – todos os instrutores")).toEqual({
      tipo: "coletivo",
      texto: "LHFC (Ap-HN) – todos os instrutores",
    });
    expect(casarI("Orientadores")).toEqual({ tipo: "coletivo", texto: "Orientadores" });
    expect(casarI("XXX")).toEqual({ tipo: "a_definir" });
  });

  it("«CC Fulano» é AMBÍGUO (dois CC com Fulano) — pendência com os candidatos, nunca palpite", () => {
    const r = casarI("CC Fulano");
    expect(r.tipo).toBe("ambiguo");
    if (r.tipo === "ambiguo") expect(r.candidatos.map((c) => c.id)).toEqual(["i1", "i2"]);
  });

  it("casa por posto + nome (todos os tokens no nome completo), por nome de guerra, civil pelo primeiro nome; só com UM candidato", () => {
    expect(casarI("CMG (RM1) Terceiro")).toEqual({
      tipo: "casado",
      instrutorId: "i3",
      por: "nome",
    });
    expect(casarI("2ºTen (RM2-T) Sicrana Amostral")).toEqual({
      tipo: "casado",
      instrutorId: "i4",
      por: "nome",
    });
    expect(casarI("SO (RM1-ME) Praca")).toEqual({
      tipo: "casado",
      instrutorId: "i7",
      por: "guerra",
    });
    expect(casarI("SO (RM1-ME) Zé Praca")).toEqual({
      tipo: "casado",
      instrutorId: "i7",
      por: "sobrenome",
    });
    expect(casarI("Prof Quinto")).toEqual({ tipo: "casado", instrutorId: "i5", por: "nome" });
    expect(casarI("Profª Sexta")).toEqual({ tipo: "casado", instrutorId: "i6", por: "nome" });
    expect(casarI("CT Ninguem")).toEqual({ tipo: "sem_par" });
    // D-E12: «Prof»/«Profª» é o servidor civil — no cadastro, «SC» com categoria «SCNS».
    expect(casarI("Prof Oitavo")).toEqual({ tipo: "casado", instrutorId: "i8", por: "nome" });
    expect(casarI("SC NS Oitavo Luiz")).toEqual({ tipo: "casado", instrutorId: "i8", por: "nome" });
    expect(casarI("CC Oitavo")).toEqual({ tipo: "sem_par" }); // o civil não casa com posto militar
    expect(casarI("CC Terceiro")).toEqual({ tipo: "sem_par" }); // o posto errado não casa
  });

  it("o apelido decidido pelo Admin vence tudo e vale para o coletivo também", () => {
    const apelidos = new Map([
      ["cc fulano", { instrutorId: "i2", coletivo: null }],
      ["monitores do chm", { instrutorId: null, coletivo: "Oficiais-monitores do CHM" }],
    ]);
    expect(casarI("CC Fulano", apelidos)).toEqual({
      tipo: "casado",
      instrutorId: "i2",
      por: "apelido",
    });
    expect(casarI("Monitores do CHM", apelidos)).toEqual({
      tipo: "coletivo",
      texto: "Oficiais-monitores do CHM",
    });
  });
});

describe("spec 035 · a prévia (FR-019; SC-003 idempotência)", () => {
  const lida = (
    extra: Partial<LinhaParaGravar> = {},
    celulas: [string, number][] = [["2027-05-10", 10]],
  ): LinhaParaGravar => ({
    tipo: "disciplina",
    chaveDaMae: null,
    disciplinaId: "d-met",
    rotulo: "METEOROLOGIA",
    sigla: "IV",
    parte: null,
    instrutorId: "i3",
    quem: { texto: "CMG Terceiro", tipo: "casado", candidatos: [] },
    chPrevista: 20,
    contaNaNumeracao: true,
    ordem: 4,
    celulas: new Map(celulas),
    ...extra,
  });
  const atual: LinhaDoPrevisto = {
    id: "L1",
    tipo: "disciplina",
    linhaMaeId: null,
    disciplinaId: "d-met",
    rotulo: "Meteorologia",
    sigla: "IV",
    parte: null,
    designacaoId: null,
    instrutores: [],
    simultaneo: false,
    chPrevista: 20,
    contaNaNumeracao: true,
    ordem: 4,
  };
  const celulasAtuais = [{ linhaId: "L1", semana: "2027-05-10", ta: 10 }];

  it("o mesmo arquivo sobre o previsto que ele gerou: nenhuma mudança", () => {
    const p = previaDaTurma({ linhasAtuais: [atual], celulasAtuais, lidas: [lida()] });
    expect(p.semMudanca).toBe(true);
    expect(p.idExistente.get(chaveNatural(atual, null))).toBe("L1");
    expect(resumoDaPrevia(p)).toBe("Nenhuma mudança.");
  });

  it("entra, muda célula (antes → depois), muda campo, sai", () => {
    const p = previaDaTurma({
      linhasAtuais: [atual],
      celulasAtuais,
      lidas: [
        lida({ chPrevista: 24 }, [
          ["2027-05-10", 12],
          ["2027-05-17", 12],
        ]),
        lida({ rotulo: "MARÉS", sigla: "X", disciplinaId: "d-mar", ordem: 5 }, [["2027-05-10", 6]]),
      ],
    });
    expect(p.entra.map((l) => l.rotulo)).toEqual(["MARÉS"]);
    expect(p.sai).toEqual([]);
    expect(p.celulas).toEqual([
      {
        chave: chaveNatural(atual, null),
        rotulo: "METEOROLOGIA",
        semana: "2027-05-10",
        antes: 10,
        depois: 12,
      },
      {
        chave: chaveNatural(atual, null),
        rotulo: "METEOROLOGIA",
        semana: "2027-05-17",
        antes: null,
        depois: 12,
      },
      {
        chave: expect.stringContaining("mares"),
        rotulo: "MARÉS",
        semana: "2027-05-10",
        antes: null,
        depois: 6,
      },
    ]);
    expect(p.linhas).toEqual([
      {
        chave: chaveNatural(atual, null),
        rotulo: "METEOROLOGIA",
        campo: "ch_prevista",
        antes: 20,
        depois: 24,
      },
    ]);
    const semEla = previaDaTurma({ linhasAtuais: [atual], celulasAtuais, lidas: [] });
    expect(semEla.sai.map((l) => l.id)).toEqual(["L1"]);
    expect(resumoDaPrevia(semEla)).toBe("1 sai(em).");
  });

  it("o subitem é achado pela chave da mãe", () => {
    const mae: LinhaDoPrevisto = {
      ...atual,
      id: "M",
      rotulo: "MAT E FÍSICA",
      sigla: "I",
      disciplinaId: "d-mat",
      chPrevista: null,
      ordem: 1,
    };
    const sub: LinhaDoPrevisto = {
      ...atual,
      id: "S",
      tipo: "subitem",
      linhaMaeId: "M",
      rotulo: "↳ Matemática",
      sigla: null,
      disciplinaId: "d-mat",
      chPrevista: 12,
      ordem: 2,
    };
    const p = previaDaTurma({
      linhasAtuais: [mae, sub],
      celulasAtuais: [{ linhaId: "S", semana: "2027-05-10", ta: 6 }],
      lidas: [
        lida(
          {
            rotulo: "MAT E FÍSICA",
            sigla: "I",
            disciplinaId: "d-mat",
            instrutorId: null,
            chPrevista: null,
            ordem: 1,
          },
          [],
        ),
        lida(
          {
            tipo: "subitem",
            chaveDaMae: chaveNatural(mae, null),
            rotulo: "↳ Matemática",
            sigla: null,
            disciplinaId: "d-mat",
            instrutorId: "i1",
            chPrevista: 12,
            ordem: 2,
          },
          [["2027-05-10", 6]],
        ),
      ],
    });
    expect(p.celulas).toEqual([]);
    expect(p.semMudanca).toBe(true);
  });
});

describe("spec 035 · o PROENS lido (US5, US6)", () => {
  it("Datas dos cursos: datas e «A definir»", () => {
    const datas = lerDatasDosCursos(
      aba("Datas dos cursos", {
        B5: "CLASSIFICAÇÃO",
        C5: "CURSO",
        D5: "TURMA",
        E5: "INÍCIO",
        F5: "FIM",
        B6: "Regular",
        C6: "CAHO",
        D6: "01/2027",
        E6: serieDaData("2027-01-05"),
        F6: serieDaData("2027-12-17"),
        B7: "Expedito",
        C7: "C-EXP-BATI",
        D7: "02/2027",
        E7: "A definir",
        F7: "A definir",
      }),
    );
    expect(datas).toEqual([
      {
        classificacao: "Regular",
        curso: "CAHO",
        turma: "01/2027",
        inicio: "2027-01-05",
        fim: "2027-12-17",
      },
      { classificacao: "Expedito", curso: "C-EXP-BATI", turma: "02/2027", inicio: null, fim: null },
    ]);
  });

  it("Alocação por sala: a semana da coluna pelo «dd–dd» e o mês; a mescla dá o período; «A / B» vira duas", () => {
    const a = aba(
      "Alocação por sala",
      {
        B2: "ALOCAÇÃO POR SALA · PROENS 2027",
        B4: "SALA",
        E4: "JAN",
        I4: "FEV",
        E5: "04–08",
        F5: "11–15",
        G5: "18–22",
        H5: "25–29",
        I5: "01–05",
        J5: "08–12",
        B7: "DETALHE DA OCUPAÇÃO",
        B9: "Sala CAHO",
        E9: "CAHO",
        B11: "Lab. Informática",
        F11: "EST-QF-APOC",
        I11: "C-ESP-GAN / IALA",
        B13: "EAD (Moodle)",
        J13: "EST-QF-PROC-MF-EAD",
        B15: "LEGENDA",
      },
      ["E9:J9", "F11:G11"],
    );
    const { alocacoes, pendencias } = lerAlocacaoPorSala(a);
    expect(pendencias).toEqual([]);
    expect(alocacoes).toEqual([
      {
        salaTexto: "Sala CAHO",
        turmaTexto: "CAHO",
        inicio: "2027-01-04",
        fim: "2027-02-14",
        linhaDaPlanilha: 9,
      },
      {
        salaTexto: "Lab. Informática",
        turmaTexto: "EST-QF-APOC",
        inicio: "2027-01-11",
        fim: "2027-01-24",
        linhaDaPlanilha: 11,
      },
      {
        salaTexto: "Lab. Informática",
        turmaTexto: "C-ESP-GAN",
        inicio: "2027-02-01",
        fim: "2027-02-07",
        linhaDaPlanilha: 11,
      },
      {
        salaTexto: "Lab. Informática",
        turmaTexto: "IALA",
        inicio: "2027-02-01",
        fim: "2027-02-07",
        linhaDaPlanilha: 11,
      },
      {
        salaTexto: "EAD (Moodle)",
        turmaTexto: "EST-QF-PROC-MF-EAD",
        inicio: "2027-02-08",
        fim: "2027-02-14",
        linhaDaPlanilha: 13,
      },
    ]);
    expect(nomeDaSalaNoCadastro("Lab. Informática")).toBe("Laboratório de Informática");
    expect(nomeDaSalaNoCadastro("EAD (Moodle)")).toBe("Moodle");
    expect(nomeDaSalaNoCadastro("Sala 04")).toBe("Sala 04");
  });

  it("a alocação sem número de turma («C-EXP-OBS-ME-PR») casa T1 ou T2 pelo PERÍODO; fora dos dois períodos fica pendência", () => {
    const turmaBase = {
      cursoCodigo: "C-Exp-Obs-ME",
      nomeCurso: "Observador",
      classificacao: "expedito",
      ano: 2027,
    };
    const turmasDoAno = [
      {
        ...turmaBase,
        id: "t1",
        codigo: "C-Exp-Obs-ME T1 2027",
        turma: "T1",
        dataInicio: "2027-02-15",
        dataTermino: "2027-03-12",
      },
      {
        ...turmaBase,
        id: "t2",
        codigo: "C-Exp-Obs-ME T2 2027",
        turma: "T2",
        dataInicio: "2027-09-13",
        dataTermino: "2027-10-08",
      },
    ];
    const pasta = {
      abas: [
        aba(
          "Alocação por sala",
          {
            B2: "ALOCAÇÃO POR SALA · PROENS 2027",
            B4: "SALA",
            E4: "FEV",
            I4: "MAR",
            E5: "15–19",
            F5: "22–26",
            G5: "01–05",
            H5: "08–12",
            I5: "15–19",
            J5: "22–26",
            B7: "DETALHE DA OCUPAÇÃO",
            B9: "Sala 06",
            E9: "C-EXP-OBS-ME-PR",
            B11: "Sala 04",
            I11: "C-EXP-OBS-ME-PR",
            B13: "LEGENDA",
          },
          ["E9:H9", "I11:J11"],
        ),
      ],
    };
    const salas = [
      { id: "s6", nome: "Sala 06" },
      { id: "s4", nome: "Sala 04" },
    ];
    const r = montarImportacaoProens({ pasta, turmasDoAno, salas });
    /* 15/02 a 14/03 toca só a T1; 15/03 a 28/03 não toca nenhuma das duas. */
    expect(r.alocacoes).toEqual([
      { turmaId: "t1", salaNome: "Sala 06", inicio: "2027-02-15", fim: "2027-03-14" },
    ]);
    expect(r.pendencias.map((p) => p.tipo)).toEqual(["sala_sem_turma"]);
  });

  it("cabeçalho de semana que não bate com a conta vira pendência", () => {
    const a = aba("Alocação por sala", {
      B2: "PROENS 2027",
      E4: "JAN",
      E5: "04–08",
      F5: "12–16",
      B9: "Sala 01",
      B11: "LEGENDA",
    });
    expect(lerAlocacaoPorSala(a).pendencias.map((p) => p.tipo)).toEqual(["cabecalho_de_semana"]);
  });
});

describe.skipIf(!existsSync(CRONOS) || !existsSync(PROENS))(
  "as fontes reais de 2027 (só nesta máquina)",
  () => {
    it("a aba CRONOS Ap-HN do v13: 18 disciplinas, 4 subitens em I, 1.145 TA, 2 semanas especiais, as pendências medidas", () => {
      const pasta = lerXlsx(new Uint8Array(readFileSync(CRONOS)));
      const lida = lerAbaCronos(abaChamada(pasta, "CRONOS Ap-HN")!);
      const disciplinas = lida.linhas.filter((l) => l.tipo === "disciplina");
      expect(disciplinas).toHaveLength(18);
      expect(disciplinas[0]!.subitens).toHaveLength(4);
      expect(disciplinas.reduce((s, d) => s + (d.chPrevista ?? 0), 0)).toBe(1145);
      expect(disciplinas.reduce((s, d) => s + distribuidaDaLinha(d), 0)).toBe(1145);
      expect(lida.especiais.map((e) => [e.segunda, e.rotulo, e.contaNaNumeracao])).toEqual([
        ["2027-05-31", "TREINAMENTO CIAA", false],
        ["2027-11-08", "LHFC", true],
        ["2027-11-15", "LHFC", true],
        ["2027-11-22", "LHFC", true],
        ["2027-11-29", "LHFC", true],
        ["2027-12-13", "ENCERRAMENTO E FORMATURA", false],
      ]);
      expect(lida.semanas).toHaveLength(32);
      expect(lida.linhas.map((l) => l.tipo).filter((t) => t !== "disciplina")).toEqual([
        "lp",
        "feriados",
        "tr",
        "administracao",
        "extraclasse",
        "extraclasse",
        "extraclasse",
        "extraclasse",
        "extraclasse",
      ]);
      expect(lida.pendencias.map((p) => p.tipo)).toEqual(["celula_com_texto"]); // o «q» em X17
      expect(lida.totaisLidos.find((t) => t.rotulo === "TOTAL GERAL")?.prevista).toBe(1348);
      expect(lida.metaLida.size).toBe(0); // o Ap-HN não tem linha META
      expect(pasta.abas.filter((a) => ehAbaDeTurma(a.nome))).toHaveLength(21);
      for (const a of pasta.abas.filter((x) => ehAbaDeTurma(x.nome))) {
        const l = lerAbaCronos(a);
        expect(l.semanas.length, a.nome).toBeGreaterThan(0);
        expect(l.linhas.filter((x) => x.tipo === "disciplina").length, a.nome).toBeGreaterThan(0);
      }
    });

    it("o PROENS v10: 29 datas; a alocação por sala com 8 salas e o C-ESP-GAN / IALA dividido", () => {
      const pasta = lerXlsx(new Uint8Array(readFileSync(PROENS)));
      const datas = lerDatasDosCursos(abaChamada(pasta, "Datas dos cursos")!);
      expect(datas).toHaveLength(29);
      expect(datas.filter((d) => d.inicio === null)).toHaveLength(2);
      const { alocacoes, pendencias } = lerAlocacaoPorSala(abaChamada(pasta, "Alocação por sala")!);
      expect(pendencias).toEqual([]);
      expect(new Set(alocacoes.map((a) => a.salaTexto)).size).toBe(8);
      expect(
        alocacoes.filter((a) => a.salaTexto === "Lab. Informática").map((a) => a.turmaTexto),
      ).toContain("IALA");
      expect(alocacoes.find((a) => a.turmaTexto === "CAHO")).toMatchObject({
        inicio: "2027-01-04",
        fim: "2027-12-19",
      });
      expect(alocacoes.find((a) => a.turmaTexto === "C-Ap-HN")).toMatchObject({
        inicio: "2027-05-10",
        fim: "2027-12-19",
      });
    });
  },
);
