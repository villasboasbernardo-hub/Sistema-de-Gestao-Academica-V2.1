/**
 * Spec 035 (Épico 7) — o ENSAIO da importação do CRONOS v13 e do PROENS v10 sobre a cópia do remoto, SEM gravar nada:
 * a mesma função pura da tela (`montarImportacaoCronos` / `montarImportacaoProens`) com o que o banco local tem
 * (turmas do ano, disciplinas de cada turma, instrutores ativos, apelidos). Sai um JSON com, por aba, a turma casada,
 * as linhas, o TA distribuído e as pendências por tipo — e, no texto, só o que NÃO é nome de pessoa (repositório
 * público): o texto da coluna INSTRUTOR fica no JSON fora do git.
 *
 *   FONTES=docs/fontes/2027 ANO=2027 SAIDA=<arquivo.json> pnpm exec vitest run --config scripts/provas/medir_epico_7/vitest.config.mjs --silent=false
 *
 * ⚠️ FORA DA SUÍTE. ⚠️ Lê com a chave de serviço LOCAL (`supabase status -o env`), nunca o remoto.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { createClient } from "@supabase/supabase-js";
import { test } from "vitest";

import type {
  Apelido,
  DisciplinaCandidata,
  InstrutorCandidato,
} from "@/lib/dominio/cronograma/importacao/casamento";
import {
  montarImportacaoCronos,
  montarImportacaoProens,
  type TurmaParaImportar,
} from "@/lib/dominio/cronograma/importacao/pipeline";
import type { TurmaDoCalendario } from "@/lib/dominio/cronograma/calendario-proens";
import { lerXlsx } from "@/lib/planilha/leitura";

const CRONOS = "CRONOS_2027_v13_todos_os_cursos.xlsx";
const PROENS = "Calendario_PROENS_2027_v10.xlsx";

test("o ensaio da importação sobre a cópia do remoto", async () => {
  const fontes = process.env.FONTES ?? "docs/fontes/2027";
  const ano = Number(process.env.ANO ?? "2027");
  const url = process.env.SUPABASE_URL_TESTE;
  const chave = process.env.SUPABASE_SERVICE_ROLE_KEY_TESTE;
  if (!url || !chave)
    throw new Error(
      "faltam SUPABASE_URL_TESTE e SUPABASE_SERVICE_ROLE_KEY_TESTE (supabase status -o env)",
    );
  const banco = createClient(url, chave, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: turmas, error } = await banco
    .from("turmas")
    .select(
      "id, codigo, turma, ano_letivo, data_inicio, data_termino, curso:cursos(codigo, nome_curso, classificacao)",
    )
    .eq("ano_letivo", ano);
  if (error) throw new Error(error.message);
  const ids = (turmas ?? []).map((t) => t.id as string);
  const [{ data: td }, { data: ins }, { data: ap }, { data: salasLidas }] = await Promise.all([
    banco
      .from("turma_disciplina")
      .select(
        "turma_id, disciplina:disciplinas(id, cod_disciplina, nome_disciplina, nome_no_dsa, carga_horaria_tempos)",
      )
      .in("turma_id", ids)
      .eq("status", "ativo"),
    banco
      .from("instrutores")
      .select("id, codigo, posto_graduacao, nome_completo, nome_guerra, categoria")
      .eq("status", "ativo"),
    banco
      .from("cronograma_apelidos_de_instrutor")
      .select("texto, instrutor_id, coletivo")
      .eq("status", "ativo"),
    banco.from("config_listas").select("id, valor").eq("lista", "salas").eq("ativo", true),
  ]);
  const salas = ((salasLidas ?? []) as { id: string; valor: string }[]).map((s) => ({
    id: s.id,
    nome: s.valor,
  }));
  const disciplinasPorTurma = new Map<string, DisciplinaCandidata[]>();
  for (const l of (td ?? []) as unknown as {
    turma_id: string;
    disciplina: {
      id: string;
      cod_disciplina: string;
      nome_disciplina: string;
      nome_no_dsa: string | null;
      carga_horaria_tempos: number | null;
    } | null;
  }[]) {
    if (!l.disciplina) continue;
    disciplinasPorTurma.set(l.turma_id, [
      ...(disciplinasPorTurma.get(l.turma_id) ?? []),
      {
        id: l.disciplina.id,
        codigo: l.disciplina.cod_disciplina,
        nome: l.disciplina.nome_disciplina,
        nomeNoDsa: l.disciplina.nome_no_dsa,
        chPrevista: l.disciplina.carga_horaria_tempos,
      },
    ]);
  }
  const turmasDoAno: (TurmaParaImportar & TurmaDoCalendario)[] = (
    (turmas ?? []) as unknown as {
      id: string;
      codigo: string;
      turma: string | null;
      ano_letivo: number;
      data_inicio: string | null;
      data_termino: string | null;
      curso: { codigo: string; nome_curso: string; classificacao: string | null } | null;
    }[]
  ).map((t) => ({
    id: t.id,
    codigo: t.codigo,
    cursoCodigo: t.curso?.codigo ?? "",
    nomeCurso: t.curso?.nome_curso ?? "",
    classificacao: t.curso?.classificacao ?? null,
    turma: t.turma,
    ano: t.ano_letivo,
    dataInicio: t.data_inicio,
    dataTermino: t.data_termino,
    disciplinas: disciplinasPorTurma.get(t.id) ?? [],
    linhasAtuais: [],
    celulasAtuais: [],
  }));
  const instrutores: InstrutorCandidato[] = (
    (ins ?? []) as {
      id: string;
      codigo: string;
      posto_graduacao: string;
      nome_completo: string;
      nome_guerra: string | null;
      categoria: string | null;
    }[]
  ).map((i) => ({
    id: i.id,
    codigo: i.codigo,
    pg: i.posto_graduacao,
    nomeCompleto: i.nome_completo,
    nomeDeGuerra: i.nome_guerra,
    categoria: i.categoria,
  }));
  const apelidos = new Map<string, Apelido>(
    ((ap ?? []) as { texto: string; instrutor_id: string | null; coletivo: string | null }[]).map(
      (a) => [a.texto, { instrutorId: a.instrutor_id, coletivo: a.coletivo }],
    ),
  );

  const cronos = montarImportacaoCronos({
    pasta: lerXlsx(new Uint8Array(readFileSync(join(fontes, CRONOS)))),
    turmasDoAno,
    instrutores,
    apelidos,
  });
  const proens = montarImportacaoProens({
    pasta: lerXlsx(new Uint8Array(readFileSync(join(fontes, PROENS)))),
    turmasDoAno,
    salas,
  });

  const porTipo = (ps: readonly { tipo: string }[]) => {
    const m: Record<string, number> = {};
    for (const p of ps) m[p.tipo] = (m[p.tipo] ?? 0) + 1;
    return m;
  };
  const abas = cronos.abas.map((a) => ({
    aba: a.nomeDaAba,
    turmaNaPlanilha: a.nomeDaTurma,
    turma: a.turma?.codigo ?? null,
    linhas: a.lote.length,
    disciplinas: a.lote.filter((l) => l.tipo === "disciplina").length,
    subitens: a.lote.filter((l) => l.tipo === "subitem").length,
    taDistribuido: a.lote.reduce(
      (s, l) => s + [...l.celulas.values()].reduce((x, y) => x + y, 0),
      0,
    ),
    semanas: a.lida.semanas.length,
    especiais: a.lida.especiais.map((e) => e.rotulo),
    pendencias: porTipo(a.pendencias),
    pendenciasSemNome: a.pendencias
      .filter((p) => !p.tipo.startsWith("instrutor"))
      .map((p) => `${p.tipo}: ${p.descricao}`),
    pendenciasDeInstrutor: a.pendencias
      .filter((p) => p.tipo.startsWith("instrutor"))
      .map((p) => p.descricao),
    apelidosNovos: a.apelidosNovos.length,
  }));
  const resumo = {
    medidoEm: new Date().toISOString(),
    ano,
    turmasNoBanco: turmasDoAno.length,
    instrutoresAtivos: instrutores.length,
    cronos: {
      abas,
      abasCasadas: abas.filter((a) => a.turma !== null).length,
      pendenciasGerais: cronos.pendencias.map((p) => `${p.tipo}: ${p.descricao}`),
      totalPorTipo: porTipo([...cronos.pendencias, ...cronos.abas.flatMap((a) => a.pendencias)]),
    },
    proens: {
      alocacoes: proens.alocacoes.length,
      alocacoesPorSala: Object.fromEntries(
        [...new Set(proens.alocacoes.map((a) => a.salaNome))].map((s) => [
          s,
          proens.alocacoes.filter((a) => a.salaNome === s).length,
        ]),
      ),
      divergencias: proens.divergencias.map(
        (d) =>
          `${d.turmaCodigo ?? `${d.cursoDoProens} ${d.turmaDoProens}`} · ${d.campo}: PROENS ${d.proens ?? "a definir"} × sistema ${d.sistema ?? "sem data"}`,
      ),
      pendencias: proens.pendencias.map((p) => `${p.tipo}: ${p.descricao}`),
      turmasSemPar: proens.pendencias.filter((p) => p.tipo === "turma_sem_par").length,
    },
  };
  const saida = process.env.SAIDA;
  if (saida) writeFileSync(saida, JSON.stringify(resumo, null, 2), "utf8");
  console.log(
    JSON.stringify(
      {
        ...resumo,
        cronos: {
          ...resumo.cronos,
          /* No terminal, o texto da coluna INSTRUTOR vira só a contagem — nome de pessoa fica no JSON, fora do git. */
          abas: resumo.cronos.abas.map((a) => ({
            ...a,
            pendenciasDeInstrutor: a.pendenciasDeInstrutor.length,
          })),
        },
      },
      null,
      1,
    ),
  );
});
