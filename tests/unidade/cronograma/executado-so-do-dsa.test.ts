/**
 * Spec 039 (Bloco 23) — o EXECUTADO vem só do que foi lançado no DSA (`RN-CRONOS-01`), e o PREVISTO continua do planejado.
 *
 * ⚠️ OS DOIS CASOS DO RELATO, com a geometria do real e instrutores sintéticos (só os números são os do DSA):
 *    - LHFC do CAHO: cinco semanas, seis designados «simultâneo» com 200 TA previstos, executado 64/40/24/72/168/104;
 *    - LHFC do C-Ap-HN: um designado só, executado 180/180/90, a turma com 180.
 */
import { describe, expect, it } from "vitest";

import { cargaPorDisciplina, semanasEmTexto } from "@/lib/dominio/cronograma/carga-do-instrutor";
import {
  executadoDaTurma,
  valorDoExecutado,
  type FatoExecutado,
} from "@/lib/dominio/cronograma/executado";
import { fatosDeAvaliacao } from "@/lib/dominio/cronograma/fatos-de-avaliacao";
import { valorDasCelulas } from "@/lib/dominio/cronograma/grade";
import {
  avisosDoExecutado,
  linhasDasDisciplinasSemLinha,
  textoDosInstrutores,
} from "@/lib/dominio/cronograma/ministrado";
import { visaoPorDisciplina } from "@/lib/dominio/cronograma/por-disciplina";
import { compararPorInstrutor, visaoPorInstrutor } from "@/lib/dominio/cronograma/por-instrutor";
import { semanaDaSegunda, type SemanaDaGrade } from "@/lib/dominio/cronograma/semanas";
import type { LinhaDoPrevisto } from "@/lib/dominio/cronograma/tipos";
import { enderecoDoCronogramaDoInstrutor } from "@/lib/navegacao/endereco-de-turma";

import { designado } from "./sintetico";

const S = ["2026-11-02", "2026-11-09", "2026-11-16", "2026-11-23", "2026-11-30"] as const;
const semanas: readonly SemanaDaGrade[] = S.map((segunda, i) => ({
  ...semanaDaSegunda(segunda),
  numero: i + 1,
  rotuloEspecial: null,
  fase: null,
}));
const HOJE = "2026-12-15";
const ESCALA = { CF: 1, CC: 2, CT: 3 };
const NOMES = ["a", "b", "c", "d", "e", "f", "x", "y"];
const instrutores = NOMES.map((id) => ({
  id,
  pg: "CT",
  nomeCompleto: `SINTETICO ${id.toUpperCase()}`,
  nomeDeGuerra: null,
  ativo: true,
}));

const linha = (id: string, extra: Partial<LinhaDoPrevisto> = {}): LinhaDoPrevisto => ({
  id,
  tipo: "disciplina",
  linhaMaeId: null,
  disciplinaId: `d-${id}`,
  rotulo: "LEVANTAMENTO DE FIM DE CURSO",
  sigla: "XVIII",
  parte: null,
  designacaoId: null,
  instrutores: [],
  simultaneo: false,
  chPrevista: 200,
  contaNaNumeracao: true,
  ordem: 1,
  ...extra,
});

/** O TA da semana em fatos de um dia (segunda), um por instrutor — como a view por instrutor os entrega. */
const fatosDe = (tabela: Readonly<Record<string, readonly number[]>>, disciplinaId: string) =>
  Object.entries(tabela).flatMap(([i, tas]) =>
    tas.flatMap((ta, k): FatoExecutado[] =>
      ta === 0
        ? []
        : [
            {
              data: S[k]!,
              tempos: ta,
              categoria: "CHD",
              disciplinaId,
              instrutorIds: [i],
              tipo: null,
            },
          ],
    ),
  );
const daTurma = (tas: readonly number[], disciplinaId: string): FatoExecutado[] =>
  fatosDe({ turma: tas }, disciplinaId).map((f) => ({ ...f, instrutorIds: [] }));

const ministradoDe = (linhas: readonly LinhaDoPrevisto[], fatos: readonly FatoExecutado[]) =>
  executadoDaTurma({ semanas, linhas, fatos, hoje: HOJE }).porInstrutorEDisciplina;

/* ---------------------------------------------------------------- CAHO */
const DADO_NO_CAHO = {
  a: [24, 40, 0, 0, 0],
  b: [0, 40, 0, 0, 0],
  c: [24, 0, 0, 0, 0],
  d: [40, 32, 0, 0, 0],
  e: [40, 40, 40, 40, 8],
  f: [24, 40, 0, 40, 0],
} as const;
const lhfcDoCaho = linha("lhfc", {
  instrutores: ["a", "b", "c", "d", "e", "f"].map((i) => designado(i, 200)),
  simultaneo: true,
});
const previstoDoCaho = valorDasCelulas(S.map((semana) => ({ linhaId: "lhfc", semana, ta: 40 })));
const turmaCaho = { id: "t-caho", codigo: "CAHO 2026", cursoCodigo: "CAHO", linhas: [lhfcDoCaho] };

/* ---------------------------------------------------------------- C-Ap-HN */
const DADO_NO_HN = {
  x: [0, 45, 45, 45, 45],
  f: [45, 45, 45, 45, 0],
  y: [45, 45, 0, 0, 0],
} as const;
const lhfcDoHn = linha("hn", {
  instrutores: [designado("f", 160)],
  chPrevista: 160,
});
const turmaHn = { id: "t-hn", codigo: "C-Ap-HN 2026", cursoCodigo: "C-Ap-HN", linhas: [lhfcDoHn] };

const visao = (turmas: Parameters<typeof visaoPorInstrutor>[0]["turmas"]) =>
  visaoPorInstrutor({ semanas, turmas, instrutores, escala: ESCALA, limite: 15 });
const totais = (v: ReturnType<typeof visao>) =>
  Object.fromEntries(v.linhas.map((l) => [l.instrutorId, l.total]));

const executadaDoCaho = () =>
  visao([
    {
      ...turmaCaho,
      valor: () => null,
      ministrado: ministradoDe([lhfcDoCaho], fatosDe(DADO_NO_CAHO, "d-lhfc")),
    },
  ]);
const previstaDoCaho = () => visao([{ ...turmaCaho, valor: previstoDoCaho }]);

describe("LHFC do CAHO — seis designados, cada um só com o que deu no DSA", () => {
  it("executado 64/40/24/72/168/104, nas semanas em que cada um deu; a semana não dada fica vazia", () => {
    const v = executadaDoCaho();
    expect(totais(v)).toEqual({ a: 64, b: 40, c: 24, d: 72, e: 168, f: 104 });
    const a = v.linhas.find((l) => l.instrutorId === "a")!;
    expect([...a.porSemana]).toEqual([
      [S[0], 24],
      [S[1], 40],
    ]);
  });

  it("o previsto não mudou: 200 TA para cada um dos seis (simultâneo, RN-MAT-05)", () => {
    expect(new Set(Object.values(totais(previstaDoCaho())))).toEqual(new Set([200]));
  });

  it("TC-006 · a comparação mostra «p/0» na semana prevista e não dada, e o total «200/64»", () => {
    const c = compararPorInstrutor({
      prevista: previstaDoCaho(),
      executada: executadaDoCaho(),
      hoje: HOJE,
    });
    const a = c.find((l) => l.chave === "a")!;
    const textos = S.map((s) => a.subitens[0]!.celulas.get(s)?.texto);
    expect(textos).toEqual(["40/24", "40/40", "40/0", "40/0", "40/0"]);
    expect(S.map((s) => a.celulas.get(s)?.texto)).toEqual(textos);
    expect(a.totalTexto).toBe("200/64");
    expect(a.subitens[0]!.totalTexto).toBe("200/64");
  });

  it("a semana que ainda não chegou sai «p/—», nunca «p/0»", () => {
    const c = compararPorInstrutor({
      prevista: previstaDoCaho(),
      executada: executadaDoCaho(),
      hoje: "2026-11-18",
    });
    const a = c.find((l) => l.chave === "a")!;
    expect(S.map((s) => a.celulas.get(s)?.texto)).toEqual([
      "40/24",
      "40/40",
      "40/0",
      "40/—",
      "40/—",
    ]);
  });

  it("TC-003 · a turma conta a aula UMA vez: 168, e não a soma dos seis (472)", () => {
    const ex = executadoDaTurma({
      semanas,
      linhas: [lhfcDoCaho],
      fatos: daTurma([40, 40, 40, 40, 8], "d-lhfc"),
      hoje: HOJE,
    });
    const [l] = visaoPorDisciplina({
      chave: "levantamento fim curso",
      semanas,
      turmas: [
        {
          ...turmaCaho,
          valor: valorDoExecutado(ex, HOJE),
          instrutorDaLinha: () => null,
        },
      ],
    });
    expect(l?.distribuida).toBe(168);
  });
});

describe("LHFC do C-Ap-HN — quem deu sem estar designado também aparece (TC-001, TC-002)", () => {
  it("executado 180/180/90, com só um designado; a disciplina não vai para «sem instrutor»", () => {
    const v = visao([
      {
        ...turmaHn,
        valor: () => null,
        ministrado: ministradoDe([lhfcDoHn], fatosDe(DADO_NO_HN, "d-hn")),
      },
    ]);
    expect(totais(v)).toEqual({ x: 180, f: 180, y: 90 });
    expect(v.semInstrutor).toEqual([]);
  });

  it("turma SEM previsto e disciplina sem designado: quem deu tem linha (TC-001) e ela sai de «sem instrutor» (TC-014)", () => {
    const semDesignado = { ...lhfcDoHn, instrutores: [] };
    const nuncaDada = linha("nunca", { rotulo: "NUNCA DADA", ordem: 2 });
    const linhas = [semDesignado, nuncaDada];
    const v = visao([
      {
        ...turmaHn,
        linhas,
        valor: () => null,
        ministrado: ministradoDe(linhas, fatosDe(DADO_NO_HN, "d-hn")),
      },
    ]);
    expect(totais(v)).toEqual({ x: 180, f: 180, y: 90 });
    expect(v.semInstrutor.map((d) => d.rotulo)).toEqual(["NUNCA DADA"]);
  });

  it("o designado que não deu aula continua na visão, com 0 (decisão da ordem: mantém como está)", () => {
    const v = visao([
      {
        ...turmaHn,
        valor: () => null,
        ministrado: ministradoDe([lhfcDoHn], fatosDe({ x: DADO_NO_HN.x }, "d-hn")),
      },
    ]);
    expect(totais(v)).toEqual({ x: 180, f: 0 });
  });

  it("⚠️ linha em partes («em sala»/«Prática»): a aula conta UMA vez para o mesmo instrutor, designado ou não", () => {
    const mae = { ...lhfcDoHn, chPrevista: null };
    const parte = (id: string, nome: string, ordem: number): LinhaDoPrevisto => ({
      ...lhfcDoHn,
      id,
      tipo: "subitem",
      linhaMaeId: "hn",
      parte: nome,
      rotulo: `↳ ${nome}`,
      ordem,
    });
    const linhas = [mae, parte("hn-1", "em sala", 2), parte("hn-2", "Prática", 3)];
    const v = visao([
      {
        ...turmaHn,
        linhas,
        valor: () => null,
        ministrado: ministradoDe(linhas, fatosDe(DADO_NO_HN, "d-hn")),
      },
    ]);
    expect(totais(v)).toEqual({ x: 180, f: 180, y: 90 });
    expect(v.linhas.every((l) => l.subitens.length === 1)).toBe(true);
  });

  it("TC-008 · a coluna Instrutor: designados no Previsto, quem deu no Executado, os dois na Comparação", () => {
    const ministrado = ministradoDe([lhfcDoHn], fatosDe(DADO_NO_HN, "d-hn"));
    const base = { linha: lhfcDoHn, ministrado, ordem: ["x", "f", "y"], rotulo: (i: string) => i };
    expect(textoDosInstrutores({ ...base, modo: "previsto" })).toBe("f (160)");
    expect(textoDosInstrutores({ ...base, modo: "executado" })).toBe("x (180) · f (180) · y (90)");
    expect(textoDosInstrutores({ ...base, modo: "comparacao" })).toBe(
      "x (0/180) · f (160/180) · y (0/90)",
    );
    const ninguem = { ...base, ministrado: new Map<string, number>() };
    expect(textoDosInstrutores({ ...ninguem, modo: "executado" })).toBe("—");
    expect(
      textoDosInstrutores({ ...base, linha: { ...lhfcDoHn, instrutores: [] }, modo: "previsto" }),
    ).toBeNull();
  });
});

describe("TC-004 · avaliações, sessões de aplicação e vistas (RN-INST-04, RN-AV-12)", () => {
  const avaliacao = {
    turmaId: "t",
    disciplinaId: "d",
    status: "concluida",
    salvo: true,
    responsavelId: "a",
    data: S[0],
    tempos: 4,
    sessoes: [
      { data: S[1], tempos: 2, status: "ativo", salvo: true },
      { data: S[1], tempos: 9, status: "inativo", salvo: true },
      { data: S[1], tempos: 9, status: "ativo", salvo: false },
    ],
    vistas: [
      { data: S[2], tempos: 1, status: "ativo", salvo: true, conduzId: "b" },
      { data: S[2], tempos: 3, status: "ativo", salvo: true, conduzId: null },
    ],
  } as const;

  it("aplicação e sessão ao responsável; a vista a quem a conduz, e sem ele ao responsável", () => {
    expect(fatosDeAvaliacao([avaliacao]).map((f) => [f.instrutorId, f.data, f.tempos])).toEqual([
      ["a", S[0], 4],
      ["a", S[1], 2],
      ["b", S[2], 1],
      ["a", S[2], 3],
    ]);
  });
  it("avaliação morta ou em rascunho não dá nada, nem pela sessão e pela vista", () => {
    for (const troca of [
      { status: "cancelada" },
      { status: "substituida_pela_planilha" },
      { salvo: false },
    ])
      expect(fatosDeAvaliacao([{ ...avaliacao, ...troca }])).toEqual([]);
  });
  it("sem responsável, ninguém recebe a aplicação; a vista conduzida continua de quem a conduz; TA nulo é 0", () => {
    const f = fatosDeAvaliacao([{ ...avaliacao, responsavelId: null, tempos: null }]);
    expect(f.map((x) => [x.instrutorId, x.tempos])).toEqual([["b", 1]]);
  });
  it("a atividade que não é CHD não entra na disciplina do instrutor", () => {
    const m = ministradoDe(
      [lhfcDoHn],
      [
        {
          data: S[0],
          tempos: 5,
          categoria: "AEC",
          disciplinaId: "d-hn",
          instrutorIds: ["f"],
          tipo: null,
        },
      ],
    );
    expect([...m]).toEqual([]);
  });
});

describe("TC-009 · o que não tem linha ou caiu fora do período é nomeado, nunca perdido", () => {
  const disciplinas = new Map([
    ["d-xiii", { codigo: "XIII", nome: "PROJETO" }],
    ["d-hn", { codigo: "XVIII", nome: "LHFC" }],
  ]);
  const fatos = [
    ...daTurma([0, 27, 0, 0, 0], "d-xiii"),
    ...daTurma([45, 0, 0, 0, 0], "d-hn"),
    { ...daTurma([1], "d-hn")[0]!, data: "2026-10-19" },
  ];
  it("as duas frases nomeiam a disciplina e os TA", () => {
    const avisos = avisosDoExecutado({
      semanas,
      linhas: [lhfcDoHn],
      fatos,
      disciplinas,
      hoje: HOJE,
    });
    expect(avisos.map((a) => a.tipo)).toEqual(["sem_linha", "fora_do_periodo"]);
    expect(avisos[0]!.texto).toBe(
      "27 TA lançados em disciplina que não tem linha nesta grade: XIII — PROJETO (27 TA).",
    );
    expect(avisos[1]!.texto).toBe(
      "1 TA lançado fora do período da turma, sem semana na grade dela: XVIII — LHFC (1 TA, semana de 19/10/2026).",
    );
  });
  it("sem nada fora, nenhum aviso", () => {
    expect(
      avisosDoExecutado({
        semanas,
        linhas: [lhfcDoHn],
        fatos: daTurma([45], "d-hn"),
        disciplinas,
        hoje: HOJE,
      }),
    ).toEqual([]);
  });
  it("a disciplina sem linha ganha uma nas visões do ano — uma vez, depois das outras disciplinas", () => {
    const novas = linhasDasDisciplinasSemLinha([lhfcDoHn], fatos, disciplinas);
    expect(novas.map((l) => [l.tipo, l.disciplinaId, l.rotulo, l.chPrevista])).toEqual([
      ["disciplina", "d-xiii", "PROJETO", null],
    ]);
  });
});

describe("TC-010 · a ficha do instrutor: previsto e ministrado por disciplina", () => {
  const fato = (turmaId: string, disciplinaId: string, data: string, tempos: number) => ({
    turmaId,
    disciplinaId,
    data,
    tempos,
    instrutorId: "a",
    categoria: "CHD",
    origem: "aula",
  });
  const atribuicoes = [
    { id: "1", turmaId: "t1", disciplinaId: "d1", tempos: 200 },
    { id: "2", turmaId: "t1", disciplinaId: "d2", tempos: 10 },
  ];
  const fatos = [
    fato("t1", "d1", S[0], 24),
    fato("t1", "d1", S[1], 40),
    fato("t2", "d9", S[3], 180),
    { ...fato("t1", "d1", S[2], 25), origem: "fora_do_dsa" },
    { ...fato("t1", "d1", S[2], 7), categoria: "AEC" },
  ];
  it("une as designadas às dadas sem designação; o fora do DSA conta e é dito à parte (spec 040); não CHD não entra", () => {
    const c = cargaPorDisciplina(atribuicoes, fatos);
    expect(
      c.linhas.map((l) => [l.atribuicao?.id ?? null, l.turmaId, l.disciplinaId, l.ministrado]),
    ).toEqual([
      ["1", "t1", "d1", 89],
      ["2", "t1", "d2", 0],
      [null, "t2", "d9", 180],
    ]);
    expect(c.linhas.map((l) => l.foraDoDsa)).toEqual([25, 0, 0]);
    expect(c.linhas[0]!.semanas).toEqual([S[0], S[1], S[2]]);
    expect(c.totalMinistrado).toBe(269);
    expect(c.totalPrevisto).toBe(210);
  });
  it("as semanas em texto: seguidas viram intervalo, separadas por ponto", () => {
    expect(semanasEmTexto([S[0], S[1], S[3]])).toBe("02/11 a 13/11 · 23/11 a 27/11");
    expect(semanasEmTexto([])).toBe("");
  });
});

describe("TC-013 e TC-005 · o endereço do cronograma a partir da ficha", () => {
  it("leva o ano; abre em Comparação quando o ano não é futuro, e no padrão (Previsto) quando é", () => {
    expect(enderecoDoCronogramaDoInstrutor("7", { ano: 2026, vigente: 2026 })).toBe(
      "/cronograma?visao=instrutor&instrutor=7&ano=2026&modo=comparacao",
    );
    expect(enderecoDoCronogramaDoInstrutor("7", { ano: 2025, vigente: 2026 })).toContain(
      "modo=comparacao",
    );
    expect(enderecoDoCronogramaDoInstrutor("7", { ano: 2027, vigente: 2026 })).toBe(
      "/cronograma?visao=instrutor&instrutor=7&ano=2027",
    );
  });
});
