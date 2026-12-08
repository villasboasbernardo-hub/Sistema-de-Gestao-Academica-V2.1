/**
 * Spec 035, terceira emenda de 08/12/2026 (D-E17 e D-E24) — o LANÇAMENTO ÚNICO do cronograma previsto das turmas de
 * 2026, a partir das grades do item 4 do PROENS 2026 (extraídas do PDF por `extrair_proens.py` para `grades.json`), e o
 * alinhamento das datas de 2027 ao Anexo A da minuta v5 (item 8 do pedido). O mesmo desenho do gerador de 2027.
 *
 * ⚠️ **ESTE ARQUIVO NÃO GRAVA NADA.** Ele lê o banco LOCAL (com a cópia do remoto restaurada — os `id` são os do remoto) e
 * `docs/fontes/2026/grades.json` (fora do git), e ESCREVE, fora do git:
 *   - `lancamento-2026.sql`: uma transação com guardas (aborta se a turma já tiver previsto ou se o currículo mudou);
 *   - `relatorio-2026.json`: a turma de cada grade, a disciplina de cada linha (casada ou não), a CH do PROENS × a do
 *     currículo, as semanas especiais, o que ficou sem turma e as datas de 2027. Sem nome de pessoa (o PROENS não traz).
 *
 *   SAIDA=docs/fontes/2026/lancamento FONTES=docs/fontes/2026 \
 *   SUPABASE_URL_TESTE=… SUPABASE_SERVICE_ROLE_KEY_TESTE=… (supabase status -o env) \
 *   pnpm exec vitest run --config scripts/manutencao/lancar_cronograma_2026/vitest.config.mjs --silent=false
 *
 * As regras (D-E17): a turma de 2026 do curso (T1/T2), inclusive arquivada e concluída, NÃO a cancelada (só listada); a
 * disciplina casa com o CURRÍCULO DA TURMA (`casarDisciplina`); a CH gravada é a do PROENS, a diferença vai ao relatório; as
 * semanas especiais contam na numeração (o PROENS numera 1…N; a coluna «---» não conta); LP, FE, AD, TR e as extraclasse vão
 * às linhas padrão; nada de instrutor (D-E11). D-E24: EST-QF-PROC-MF-EAD 2027 → 04/05–02/06 e EST-QF-NAVFLU-EAD 2027 →
 * 18/10–29/10 — só porque não têm lançamento; as células do previsto e a alocação ficam onde estão (já seguem o Anexo A).
 */
import { createHash, randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { createClient } from "@supabase/supabase-js";
import { test } from "vitest";

import { ROTULOS, SIGLAS, type TipoDeLinha } from "@/lib/dominio/cronograma/tipos";

import {
  casarDisciplina,
  type DisciplinaCandidata,
} from "../lancar_cronograma_2027/leitura/casamento";

const ORIGEM = "PROENS-2026";
const ARQUIVO = "grades.json";
const ANO = 2026;

type GradeLida = {
  readonly secao: string;
  readonly tipo: "semanal" | "diaria";
  readonly curso: string;
  readonly turma: number | null;
  readonly paginas: readonly number[];
  readonly avisos?: readonly string[];
  readonly semanas: readonly {
    readonly segunda: string;
    readonly numero: number | null;
    readonly conta: boolean;
    readonly especial: string | null;
  }[];
  readonly linhas: readonly {
    readonly sigla: string | null;
    readonly nome: string;
    readonly categoria: "disciplina" | "lp" | "feriados" | "administracao" | "tr" | "extraclasse";
    readonly ch: number | null;
    readonly celulas: Readonly<Record<string, number>>;
    readonly soma: number;
    readonly confere: boolean;
  }[];
};

type Linha = {
  readonly id: string;
  readonly turmaId: string;
  readonly tipo: TipoDeLinha;
  readonly disciplinaId: string | null;
  readonly rotulo: string;
  readonly sigla: string | null;
  readonly ch: number | null;
  readonly conta: boolean;
  readonly ordem: number;
  readonly celulas: readonly (readonly [string, number])[];
};

const q = (v: string | null): string => (v === null ? "null" : `'${v.replace(/'/g, "''")}'`);
const n = (v: number | null): string => (v === null ? "null" : String(Math.trunc(v)));
const u = (v: string | null): string => (v === null ? "null" : `'${v}'::uuid`);
const DIA_MS = 86_400_000;
const somaDias = (d: string, dias: number) =>
  new Date(new Date(`${d}T12:00:00Z`).getTime() + dias * DIA_MS).toISOString().slice(0, 10);

/**
 * O casamento da linha do PROENS com a disciplina do currículo: pela sigla e pelo nome (`casarDisciplina`); quando a sigla
 * casa uma disciplina cujo nome não tem nada a ver e o NOME casa outra, vale o nome — o PROENS 2026 escreve «XII» duas
 * vezes na grade do C-Ap-FR (a segunda é a XIII). O nome com parêntese («RADAR BEACON (RACON) E AIS (AtoN)») é tentado
 * inteiro e sem o último parêntese.
 */
function casarLinha(
  sigla: string | null,
  nome: string,
  candidatas: readonly DisciplinaCandidata[],
): DisciplinaCandidata | null {
  const porNome = [nome, nome.replace(/\s*\([^()]*\)\s*$/, ""), nome.replace(/\([^()]*\)/g, " ")]
    .map((r) => casarDisciplina({ sigla: null, rotulo: r, disciplinasDaTurma: candidatas }))
    .find((c) => c.tipo === "casada");
  const nomeCasado = porNome?.tipo === "casada" ? porNome.disciplina : null;
  const porSigla = casarDisciplina({ sigla, rotulo: nome, disciplinasDaTurma: candidatas });
  const siglaCasada = porSigla.tipo === "casada" ? porSigla.disciplina : null;
  const siglaPorCodigo = porSigla.tipo === "casada" && porSigla.por === "codigo";
  if (siglaCasada && nomeCasado && siglaCasada.id !== nomeCasado.id && siglaPorCodigo)
    return nomeCasado;
  if (siglaCasada) {
    // a sigla casou; se o nome não tem nada a ver com ela e UMA OUTRA disciplina casa por palavras, o PROENS repetiu a
    // sigla (XII duas vezes na C-Ap-FR) — vale a outra. Senão, a sigla manda (as abreviações do PROENS não decidem).
    if (!palavrasCasam(nome, siglaCasada.nome)) {
      const outras = candidatas.filter(
        (d) => d.id !== siglaCasada.id && palavrasCasam(nome, d.nome),
      );
      if (outras.length === 1) return outras[0] as DisciplinaCandidata;
    }
    return siglaCasada;
  }
  if (nomeCasado) return nomeCasado;
  const porPalavras = candidatas.filter((d) => palavrasCasam(nome, d.nome));
  return porPalavras.length === 1 ? (porPalavras[0] as DisciplinaCandidata) : null;
}

const semAcento = (t: string) =>
  t
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase();
const PALAVRAS_DE_LIGACAO = new Set([
  "DE",
  "DA",
  "DO",
  "DAS",
  "DOS",
  "E",
  "A",
  "O",
  "AS",
  "OS",
  "AO",
  "AOS",
  "EM",
  "PARA",
]);

/**
 * As palavras do PROENS (abreviadas: «AUX.», «NAV.», «ENER.», «PROJ.») são PREFIXO de palavras do nome do currículo — todas,
 * com ao menos 4 letras, fora as de ligação e o que está entre parênteses. É o casamento de reserva, nunca o primeiro.
 */
function palavrasCasam(doProens: string, doCurriculo: string): boolean {
  const limpar = (t: string) =>
    semAcento(t.replace(/\([^()]*\)/g, " "))
      .split(/[^A-Z0-9]+/)
      .filter((w) => w.length >= 3 && !PALAVRAS_DE_LIGACAO.has(w));
  const proens = limpar(doProens).filter((w) => w.length >= 4 || /^\w{3}$/.test(w));
  const curriculo = limpar(doCurriculo);
  if (proens.length === 0 || curriculo.length === 0) return false;
  return proens.every((w) =>
    curriculo.some((c) => c.startsWith(w) || (w.length >= 5 && w.startsWith(c))),
  );
}

/** As datas de 2027 que o Anexo A da minuta v5 corrige (item 8 do pedido; D-E24). */
const DATAS_2027 = [
  { codigo: "EST-QF-PROC-MF-EAD 2027", inicio: "2027-05-04", fim: "2027-06-02" },
  { codigo: "EST-QF-NAVFLU-EAD 2027", inicio: "2027-10-18", fim: "2027-10-29" },
] as const;

test("o lançamento do cronograma de 2026 (PROENS 2026) e as datas de 2027: gera o SQL e o relatório, sem gravar", async () => {
  const fontes = process.env.FONTES ?? "docs/fontes/2026";
  const saida = process.env.SAIDA ?? join(fontes, "lancamento");
  const url = process.env.SUPABASE_URL_TESTE;
  const chave = process.env.SUPABASE_SERVICE_ROLE_KEY_TESTE;
  if (!url || !chave)
    throw new Error("faltam SUPABASE_URL_TESTE e SUPABASE_SERVICE_ROLE_KEY_TESTE");
  if (!url.includes("127.0.0.1") && !url.includes("localhost"))
    throw new Error("o gerador só lê o banco LOCAL (com a cópia do remoto restaurada)");
  const banco = createClient(url, chave, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const ler = async <T>(
    p: PromiseLike<{ data: unknown; error: { message: string } | null }>,
  ): Promise<T> => {
    const { data, error } = await p;
    if (error) throw new Error(error.message);
    return data as T;
  };

  /* ------------------------------------------------------------------ a fonte */
  const bytes = readFileSync(join(fontes, ARQUIVO));
  const grades = (JSON.parse(bytes.toString("utf-8")) as { grades: GradeLida[] }).grades;

  /* ------------------------------------------------------------------ o banco (a cópia) */
  type Turma = {
    id: string;
    codigo: string;
    turma: string | null;
    ano_letivo: number;
    status: string;
    data_inicio: string | null;
    data_termino: string | null;
    curriculo_id: string | null;
    curso: { codigo: string } | null;
  };
  const turmas = await ler<Turma[]>(
    banco
      .from("turmas")
      .select(
        "id, codigo, turma, ano_letivo, status, data_inicio, data_termino, curriculo_id, curso:cursos(codigo)",
      )
      .in("ano_letivo", [ANO, 2027]),
  );
  const de2026 = turmas.filter((t) => t.ano_letivo === ANO);
  const curriculos = [
    ...new Set(de2026.map((t) => t.curriculo_id).filter((c): c is string => c !== null)),
  ];
  const [disciplinas, previstoAtual, lancamentos2027, celulas2027, alocacoes2027] =
    await Promise.all([
      ler<
        {
          id: string;
          curriculo_id: string;
          cod_disciplina: string;
          nome_disciplina: string;
          nome_no_dsa: string | null;
          carga_horaria_tempos: number | null;
        }[]
      >(
        banco
          .from("disciplinas")
          .select(
            "id, curriculo_id, cod_disciplina, nome_disciplina, nome_no_dsa, carga_horaria_tempos",
          )
          .in("curriculo_id", curriculos)
          .eq("status", "ativo"),
      ),
      ler<{ turma_id: string }[]>(
        banco
          .from("cronograma_linhas")
          .select("turma_id")
          .in(
            "turma_id",
            turmas.map((t) => t.id),
          )
          .eq("status", "ativo")
          .limit(10000),
      ),
      Promise.all(
        DATAS_2027.map(async (d) => {
          const t = turmas.find((x) => x.codigo === d.codigo);
          if (!t) return { codigo: d.codigo, turma: null, lancamentos: 0 };
          const [a, b, c] = await Promise.all([
            ler<{ id: string }[]>(
              banco.from("registros_aula").select("id").eq("turma_id", t.id).eq("status", "ativo"),
            ),
            ler<{ id: string }[]>(
              banco.from("avaliacoes").select("id").eq("turma_id", t.id).neq("status", "cancelada"),
            ),
            ler<{ id: string }[]>(
              banco
                .from("atividades_nao_letivas")
                .select("id")
                .eq("turma_id", t.id)
                .eq("status", "ativo"),
            ),
          ]);
          return { codigo: d.codigo, turma: t, lancamentos: a.length + b.length + c.length };
        }),
      ),
      ler<{ id: string; turma_id: string; semana: string }[]>(
        banco
          .from("cronograma_celulas")
          .select("id, turma_id, semana")
          .in(
            "turma_id",
            turmas.filter((t) => DATAS_2027.some((d) => d.codigo === t.codigo)).map((t) => t.id),
          )
          .eq("status", "ativo"),
      ),
      ler<{ id: string; turma_id: string; inicio: string; fim: string }[]>(
        banco
          .from("alocacoes_de_sala")
          .select("id, turma_id, inicio, fim")
          .in(
            "turma_id",
            turmas.filter((t) => DATAS_2027.some((d) => d.codigo === t.codigo)).map((t) => t.id),
          )
          .eq("status", "ativo"),
      ),
    ]);
  const comPrevisto = new Set(previstoAtual.map((l) => l.turma_id));
  const disciplinasDoCurriculo = new Map<string, DisciplinaCandidata[]>();
  for (const d of disciplinas)
    disciplinasDoCurriculo.set(d.curriculo_id, [
      ...(disciplinasDoCurriculo.get(d.curriculo_id) ?? []),
      {
        id: d.id,
        codigo: d.cod_disciplina,
        nome: d.nome_disciplina,
        nomeNoDsa: d.nome_no_dsa,
        chPrevista: d.carga_horaria_tempos,
      },
    ]);

  /* ------------------------------------------------------------------ grade → turma */
  const turmaDaGrade = (g: GradeLida): Turma | null => {
    const candidatos = de2026.filter((t) => t.curso?.codigo === g.curso);
    if (g.turma !== null) {
      const porT = candidatos.find((t) => t.codigo === `${g.curso} T${g.turma} ${ANO}`);
      if (porT) return porT;
      if (g.turma === 1) return candidatos.find((t) => t.codigo === `${g.curso} ${ANO}`) ?? null;
      return null;
    }
    return candidatos.find((t) => t.codigo === `${g.curso} ${ANO}`) ?? candidatos[0] ?? null;
  };

  const linhas: Linha[] = [];
  const porTurma: {
    turma: string;
    secao: string;
    paginas: readonly number[];
    semanas: number;
    semanasForaDoPeriodo: readonly string[];
    especiais: readonly string[];
    disciplinas: number;
    semPar: readonly string[];
    chProens: number;
    chCurriculo: number;
    diferencasDeCh: readonly { linha: string; proens: number | null; curriculo: number | null }[];
    naoConfere: readonly { linha: string; ch: number | null; soma: number }[];
    avisos: readonly string[];
  }[] = [];
  const semTurma: { secao: string; curso: string; turma: number | null; motivo: string }[] = [];
  const padrao: Readonly<Record<string, { tipo: TipoDeLinha; sigla: string; rotulo: string }>> = {
    lp: { tipo: "lp", sigla: SIGLAS.lp, rotulo: ROTULOS.lp },
    feriados: { tipo: "feriados", sigla: SIGLAS.feriados, rotulo: ROTULOS.feriados },
    administracao: {
      tipo: "administracao",
      sigla: SIGLAS.administracao,
      rotulo: ROTULOS.administracao,
    },
    tr: { tipo: "tr", sigla: SIGLAS.tr, rotulo: ROTULOS.tr },
    extraclasse: { tipo: "extraclasse", sigla: SIGLAS.extraclasse, rotulo: ROTULOS.extraclasse },
  };

  for (const g of grades) {
    const t = turmaDaGrade(g);
    const rotuloDaGrade = `${g.secao} ${g.curso}${g.turma ? ` T${g.turma}` : ""}`;
    if (!t) {
      semTurma.push({
        secao: g.secao,
        curso: g.curso,
        turma: g.turma,
        motivo: "sem turma de 2026 no sistema",
      });
      continue;
    }
    if (t.status === "cancelada") {
      semTurma.push({
        secao: g.secao,
        curso: g.curso,
        turma: g.turma,
        motivo: `turma ${t.codigo} cancelada — sem previsto`,
      });
      continue;
    }
    if (comPrevisto.has(t.id)) {
      semTurma.push({
        secao: g.secao,
        curso: g.curso,
        turma: g.turma,
        motivo: `turma ${t.codigo} já tem cronograma previsto`,
      });
      continue;
    }
    const candidatas = t.curriculo_id ? (disciplinasDoCurriculo.get(t.curriculo_id) ?? []) : [];
    const semanasDaTurma = new Set<string>();
    if (t.data_inicio && t.data_termino) {
      for (const s of g.semanas) {
        const sabado = somaDias(s.segunda, 5);
        if (s.segunda <= t.data_termino && sabado >= t.data_inicio) semanasDaTurma.add(s.segunda);
      }
    }
    const fora = g.semanas
      .map((s) => s.segunda)
      .filter((s) => !semanasDaTurma.has(s) && g.linhas.some((l) => (l.celulas[s] ?? 0) > 0));
    let ordem = 0;
    const proxima = () => (ordem += 10);
    const semPar: string[] = [];
    const diferencas: { linha: string; proens: number | null; curriculo: number | null }[] = [];
    let chProens = 0;
    const somaPadrao = new Map<string, Map<string, number>>();
    for (const l of g.linhas) {
      if (l.categoria !== "disciplina") {
        const acc = somaPadrao.get(l.categoria) ?? new Map<string, number>();
        for (const [s, ta] of Object.entries(l.celulas)) acc.set(s, (acc.get(s) ?? 0) + ta);
        somaPadrao.set(l.categoria, acc);
        continue;
      }
      const disciplina = casarLinha(l.sigla, l.nome, candidatas);
      if (!disciplina) semPar.push(`${l.sigla ?? ""} ${l.nome}`.trim());
      chProens += l.ch ?? 0;
      if (disciplina && l.ch !== null && disciplina.chPrevista !== l.ch)
        diferencas.push({
          linha: `${l.sigla ?? ""} ${l.nome}`.trim(),
          proens: l.ch,
          curriculo: disciplina.chPrevista,
        });
      linhas.push({
        id: randomUUID(),
        turmaId: t.id,
        tipo: "disciplina",
        disciplinaId: disciplina?.id ?? null,
        rotulo: disciplina ? disciplina.nome.toLocaleUpperCase("pt-BR") : l.nome,
        sigla: l.sigla ?? disciplina?.codigo ?? null,
        ch: l.ch,
        conta: true,
        ordem: proxima(),
        celulas: Object.entries(l.celulas).filter(([, ta]) => ta > 0),
      });
    }
    for (const chave of ["lp", "feriados", "administracao", "tr", "extraclasse"] as const) {
      const p = padrao[chave] as { tipo: TipoDeLinha; sigla: string; rotulo: string };
      const cel = somaPadrao.get(chave) ?? new Map<string, number>();
      linhas.push({
        id: randomUUID(),
        turmaId: t.id,
        tipo: p.tipo,
        disciplinaId: null,
        rotulo: p.rotulo,
        sigla: p.sigla,
        ch: null,
        conta: true,
        ordem: proxima(),
        celulas: [...cel].filter(([, ta]) => ta > 0),
      });
    }
    const especiais = g.semanas.filter((s) => s.especial !== null || !s.conta);
    for (const s of especiais) {
      linhas.push({
        id: randomUUID(),
        turmaId: t.id,
        tipo: "semana_especial",
        disciplinaId: null,
        rotulo: s.especial ?? "SEMANA QUE NÃO CONTA",
        sigla: null,
        ch: null,
        conta: s.conta,
        ordem: proxima(),
        celulas: [[s.segunda, 0]],
      });
    }
    porTurma.push({
      turma: t.codigo,
      secao: rotuloDaGrade,
      paginas: g.paginas,
      semanas: g.semanas.length,
      semanasForaDoPeriodo: fora,
      especiais: especiais.map(
        (s) => `${s.segunda}: ${s.especial ?? "---"}${s.conta ? "" : " (não conta)"}`,
      ),
      disciplinas: g.linhas.filter((l) => l.categoria === "disciplina").length,
      semPar,
      chProens,
      chCurriculo: candidatas.reduce((s, d) => s + (d.chPrevista ?? 0), 0),
      diferencasDeCh: diferencas,
      naoConfere: g.linhas
        .filter((l) => !l.confere)
        .map((l) => ({ linha: `${l.sigla ?? ""} ${l.nome}`.trim(), ch: l.ch, soma: l.soma })),
      avisos: g.avisos ?? [],
    });
  }

  /* ------------------------------------------------------------------ as datas de 2027 (D-E24) */
  const datas: {
    codigo: string;
    antes: string;
    depois: string;
    deslocamentoSemanas: number;
    celulas: number;
    celulasDentroDepois?: number;
    alocacoes: number;
    motivo: string | null;
  }[] = [];
  const sqlDatas: string[] = [];
  for (const d of DATAS_2027) {
    const l = lancamentos2027.find((x) => x.codigo === d.codigo);
    const t = l?.turma ?? null;
    if (!t) {
      datas.push({
        codigo: d.codigo,
        antes: "—",
        depois: `${d.inicio}–${d.fim}`,
        deslocamentoSemanas: 0,
        celulas: 0,
        alocacoes: 0,
        motivo: "turma não encontrada",
      });
      continue;
    }
    const antes = `${t.data_inicio}–${t.data_termino}`;
    if ((l?.lancamentos ?? 0) > 0) {
      datas.push({
        codigo: d.codigo,
        antes,
        depois: `${d.inicio}–${d.fim}`,
        deslocamentoSemanas: 0,
        celulas: 0,
        alocacoes: 0,
        motivo: `tem ${l?.lancamentos} lançamento(s) no DSA — mantida`,
      });
      continue;
    }
    if (t.data_inicio === d.inicio && t.data_termino === d.fim) {
      datas.push({
        codigo: d.codigo,
        antes,
        depois: antes,
        deslocamentoSemanas: 0,
        celulas: 0,
        alocacoes: 0,
        motivo: "já alinhada",
      });
      continue;
    }
    /*
     * ⚠️ MEDIDO NO ENSAIO de 08/12/2026: as células do previsto de 2027 (e a alocação do Moodle) JÁ estão nas semanas do
     *    Anexo A — o CRONOS v13 trazia as datas novas; só o cadastro da turma ficou com as da tabela 2.5. Deslocá-las junto
     *    (a primeira redação desta função) as jogava para fora. Só a data da turma muda; as células que já estavam fora
     *    do período passam a ficar dentro — e o relatório conta quantas.
     */
    const cel = celulas2027.filter((c) => c.turma_id === t.id);
    const alo = alocacoes2027.filter((a) => a.turma_id === t.id);
    const dentroDepois = cel.filter(
      (c) => c.semana <= d.fim && somaDias(c.semana, 5) >= d.inicio,
    ).length;
    sqlDatas.push(
      `  if (select data_inicio from public.turmas where id = ${u(t.id)}) is distinct from ${q(t.data_inicio)}::date then raise exception 'lancamento_recusado: o período da ${d.codigo} mudou desde a cópia'; end if;`,
    );
    sqlDatas.push(
      `  update public.turmas set data_inicio = '${d.inicio}', data_termino = '${d.fim}' where id = ${u(t.id)};`,
    );
    datas.push({
      codigo: d.codigo,
      antes,
      depois: `${d.inicio}–${d.fim}`,
      deslocamentoSemanas: 0,
      celulas: cel.length,
      celulasDentroDepois: dentroDepois,
      alocacoes: alo.length,
      motivo: null,
    });
  }

  /* ------------------------------------------------------------------ o SQL */
  const idImportacao = randomUUID();
  const md5 = createHash("md5").update(bytes).digest("hex");
  const turmasTocadas = [...new Set(linhas.map((l) => l.turmaId))];
  const turmaPorId = new Map(turmas.map((t) => [t.id, t]));
  const sql: string[] = [
    "-- Lançamento ÚNICO do cronograma previsto de 2026 (spec 035, terceira emenda de 08/12/2026, D-E17) e as datas de 2027 (D-E24). GERADO — fora do git.",
    `-- Gerado em ${new Date().toISOString()} a partir de ${ARQUIVO} (md5 ${md5}) — PROENS 2026, item 4.`,
    "begin;",
    "do $$ begin",
    `  if exists (select 1 from public.cronograma_linhas where status = 'ativo' and turma_id in (${turmasTocadas.map(u).join(", ")})) then`,
    "    raise exception 'lancamento_recusado: uma das turmas já tem cronograma previsto';",
    "  end if;",
    ...turmasTocadas.map((id) => {
      const t = turmaPorId.get(id)!;
      return `  if (select curriculo_id from public.turmas where id = ${u(id)}) is distinct from ${u(t.curriculo_id)} then raise exception 'lancamento_recusado: o currículo da ${t.codigo.replace(/'/g, "")} mudou desde a cópia'; end if;`;
    }),
    ...sqlDatas,
    "end $$;",
    "insert into public.cronograma_importacoes (id, tipo, nome_arquivo, md5, versao, resumo, origem_migracao_v1) values",
    `  (${u(idImportacao)}, 'proens', ${q(ARQUIVO)}, ${q(md5)}, 'PROENS-2026 item 4', ${q(JSON.stringify({ lancamento_unico: true, ano: ANO, turmas: turmasTocadas.length }))}::jsonb, ${q(ORIGEM)});`,
  ];
  for (let i = 0; i < linhas.length; i += 200) {
    sql.push(
      "insert into public.cronograma_linhas (id, turma_id, tipo, linha_mae_id, disciplina_id, rotulo, sigla, parte, turma_disciplina_instrutor_id, ch_prevista, conta_na_numeracao, ordem, importacao_id, origem_migracao_v1) values",
      linhas
        .slice(i, i + 200)
        .map(
          (l) =>
            `  (${u(l.id)}, ${u(l.turmaId)}, '${l.tipo}', null, ${u(l.disciplinaId)}, ${q(l.rotulo)}, ${q(l.sigla)}, null, null, ${n(l.ch)}, ${l.conta}, ${l.ordem}, ${u(idImportacao)}, ${q(ORIGEM)})`,
        )
        .join(",\n") + ";",
    );
  }
  const celulas = linhas.flatMap((l) => l.celulas.map(([semana, ta]) => ({ l, semana, ta })));
  for (let i = 0; i < celulas.length; i += 500) {
    sql.push(
      "insert into public.cronograma_celulas (linha_id, turma_id, semana, ta, importacao_id, origem_migracao_v1) values",
      celulas
        .slice(i, i + 500)
        .map(
          (c) =>
            `  (${u(c.l.id)}, ${u(c.l.turmaId)}, '${c.semana}', ${n(c.ta)}, ${u(idImportacao)}, ${q(ORIGEM)})`,
        )
        .join(",\n") + ";",
    );
  }
  sql.push(
    "do $$ begin",
    `  if (select count(*) from public.cronograma_linhas where origem_migracao_v1 = '${ORIGEM}' and status = 'ativo') <> ${linhas.length} then raise exception 'lancamento_recusado: contagem de linhas'; end if;`,
    `  if (select count(*) from public.cronograma_celulas where origem_migracao_v1 = '${ORIGEM}' and status = 'ativo') <> ${celulas.length} then raise exception 'lancamento_recusado: contagem de células'; end if;`,
    "end $$;",
    "commit;",
  );

  /* ------------------------------------------------------------------ o relatório */
  const relatorio = {
    geradoEm: new Date().toISOString(),
    fonte: { arquivo: ARQUIVO, md5 },
    turmasLancadas: turmasTocadas.length,
    linhas: linhas.length,
    celulas: celulas.length,
    taDistribuido: celulas.reduce((s, c) => s + c.ta, 0),
    porTurma: porTurma.sort((a, b) => a.turma.localeCompare(b.turma)),
    gradesSemTurma: semTurma,
    turmas2026SemGrade: de2026
      .filter((t) => !turmasTocadas.includes(t.id))
      .map((t) => ({
        turma: t.codigo,
        status: t.status,
        motivo:
          semTurma.find((s) => s.motivo.includes(t.codigo))?.motivo ??
          "sem grade no PROENS 2026 — só executado",
      }))
      .sort((a, b) => a.turma.localeCompare(b.turma)),
    datas2027: datas,
  };
  mkdirSync(saida, { recursive: true });
  writeFileSync(join(saida, "lancamento-2026.sql"), sql.join("\n") + "\n", "utf-8");
  writeFileSync(join(saida, "relatorio-2026.json"), JSON.stringify(relatorio, null, 1), "utf-8");
  console.log(
    `turmas lançadas: ${turmasTocadas.length}; linhas: ${linhas.length}; células: ${celulas.length}; TA: ${relatorio.taDistribuido}; sem turma/grade: ${semTurma.length}; datas 2027: ${datas.map((d) => `${d.codigo} ${d.motivo ?? `${d.antes} → ${d.depois}; ${d.celulasDentroDepois ?? 0} de ${d.celulas} células dentro do período novo, ${d.alocacoes} alocação(ões)`}`).join(" | ")}`,
  );
});
