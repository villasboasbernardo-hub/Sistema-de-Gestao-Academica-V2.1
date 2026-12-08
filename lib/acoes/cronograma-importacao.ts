"use server";

/**
 * A importação do CRONOS e do PROENS pela tela (spec 035, US7, FR-016 a FR-021).
 *
 * ⚠️ **A PRÉVIA NÃO GRAVA NADA.** `preverImportacao` lê o arquivo, casa e devolve a diferença; `confirmarImportacao` recebe o
 *    MESMO arquivo de novo (o cliente o guarda) e RECOMPUTA tudo antes de gravar — o cliente não decide o que grava. O md5
 *    confere que é o mesmo arquivo.
 * ⚠️ **TUDO OU NADA POR TURMA**: a RPC `gravar_previsto_da_turma` grava o lote de uma turma numa transação; a RLS vale
 *    (security invoker); o porteiro é `cronograma:editar`.
 * ⚠️ **A IMPORTAÇÃO NÃO TOCA EM DSA, TURMAS, DISCIPLINAS, CURRÍCULOS NEM INSTRUTORES** (FR-020): ela só escreve nas tabelas
 *    `cronograma_*` e em `alocacoes_de_sala`. A aba *Datas dos cursos* só produz pendências (divergências).
 * ⚠️ O arquivo vai por `FormData`; o limite da Server Action é 3 MB (gotcha 14); o CRONOS v13 tem 272 KB.
 */
import { createHash, randomUUID } from "node:crypto";

import { revalidatePath } from "next/cache";

import { traduzirRecusa, type ErroDoBanco } from "@/lib/acoes/traducao-de-recusas";
import type { TurmaDoCalendario } from "@/lib/dominio/cronograma/calendario-proens";
import type {
  Apelido,
  DisciplinaCandidata,
  InstrutorCandidato,
} from "@/lib/dominio/cronograma/importacao/casamento";
import {
  loteParaRpc,
  montarImportacaoCronos,
  montarImportacaoProens,
  tipoDoArquivo,
  versaoDoNome,
  type ImportacaoCronos,
  type ImportacaoProens,
  type PendenciaDaImportacao,
  type TurmaParaImportar,
} from "@/lib/dominio/cronograma/importacao/pipeline";
import type { MudancaDeCelula, MudancaDeLinha } from "@/lib/dominio/cronograma/importacao/previa";
import { resumoDaPrevia } from "@/lib/dominio/cronograma/importacao/previa";
import type { CelulaDoPrevisto, LinhaDoPrevisto } from "@/lib/dominio/cronograma/tipos";
import { lerXlsx, type PastaLida } from "@/lib/planilha/leitura";
import { lerTodasAsPaginas, contagemNaPrimeira } from "@/lib/supabase/paginacao";
import { criarClienteDeServidor } from "@/lib/supabase/server";
import { conferirArquivo } from "@/lib/validacao/cronograma";

type Cliente = Awaited<ReturnType<typeof criarClienteDeServidor>>;

export type AbaDaPrevia = {
  readonly nomeDaAba: string;
  readonly nomeDaTurma: string;
  readonly turma: { readonly id: string; readonly codigo: string } | null;
  readonly linhas: number;
  readonly ta: number;
  readonly resumo: string;
  readonly entra: readonly string[];
  readonly sai: readonly string[];
  readonly celulas: readonly MudancaDeCelula[];
  readonly camposDeLinha: readonly MudancaDeLinha[];
  readonly pendencias: readonly { readonly tipo: string; readonly descricao: string }[];
  readonly semMudanca: boolean;
};

export type PreviaSerializavel = {
  readonly tipo: "cronos" | "proens";
  readonly md5: string;
  readonly nomeArquivo: string;
  readonly versao: string | null;
  readonly abas: readonly AbaDaPrevia[];
  readonly divergencias: readonly {
    readonly turmaCodigo: string | null;
    readonly campo: string;
    readonly proens: string | null;
    readonly sistema: string | null;
    readonly cursoDoProens: string;
    readonly turmaDoProens: string;
  }[];
  readonly alocacoes: readonly {
    readonly turmaCodigo: string;
    readonly salaNome: string;
    readonly inicio: string;
    readonly fim: string;
  }[];
  readonly pendencias: readonly {
    readonly aba: string | null;
    readonly tipo: string;
    readonly descricao: string;
  }[];
};

export type RespostaDaPrevia =
  | { readonly ok: true; readonly previa: PreviaSerializavel }
  | { readonly ok: false; readonly erro: string };
export type RespostaDaConfirmacao =
  | {
      readonly ok: true;
      readonly mensagem: string;
      readonly importacaoId: string;
      readonly pendencias: number;
    }
  | { readonly ok: false; readonly erro: string };

const SEM_PERMISSAO = "O seu perfil não importa cronogramas (só o Admin).";

function recusa(erro: ErroDoBanco): string {
  return erro.code === "42501" ? SEM_PERMISSAO : traduzirRecusa(erro);
}

type Lido = {
  readonly pasta: PastaLida;
  readonly md5: string;
  readonly nomeArquivo: string;
  readonly ano: number;
};

async function lerArquivo(formData: FormData): Promise<Lido | { readonly erro: string }> {
  const conferido = conferirArquivo(formData.get("arquivo"));
  if (!conferido.ok) return { erro: conferido.erro };
  const ano = Number(formData.get("ano"));
  if (!Number.isInteger(ano) || ano < 2020 || ano > 2099) return { erro: "Ano inválido." };
  const bytes = new Uint8Array(await conferido.arquivo.arrayBuffer());
  const md5 = createHash("md5").update(bytes).digest("hex");
  try {
    return { pasta: lerXlsx(bytes), md5, nomeArquivo: conferido.arquivo.name, ano };
  } catch (e) {
    return { erro: e instanceof Error ? e.message : "Não foi possível ler o arquivo." };
  }
}

/* ------------------------------------------------------------------ o que o banco já tem */

type TurmaLida = TurmaParaImportar & TurmaDoCalendario;

async function turmasDoAno(
  supabase: Cliente,
  ano: number,
): Promise<TurmaLida[] | { readonly erro: string }> {
  const { data, error } = await supabase
    .from("turmas")
    .select(
      "id, codigo, turma, ano_letivo, data_inicio, data_termino, curso:cursos(codigo, nome_curso, classificacao)",
    )
    .eq("ano_letivo", ano);
  if (error) return { erro: recusa(error as ErroDoBanco) };
  const turmas = (data ?? []) as unknown as {
    id: string;
    codigo: string;
    turma: string | null;
    ano_letivo: number;
    data_inicio: string | null;
    data_termino: string | null;
    curso: { codigo: string; nome_curso: string; classificacao: string | null } | null;
  }[];
  const ids = turmas.map((t) => t.id);
  if (ids.length === 0) return [];
  const [{ data: td, error: eTd }, linhas, celulas] = await Promise.all([
    supabase
      .from("turma_disciplina")
      .select(
        "turma_id, disciplina:disciplinas(id, cod_disciplina, nome_disciplina, nome_no_dsa, carga_horaria_tempos)",
      )
      .in("turma_id", ids)
      .eq("status", "ativo"),
    lerTodasAsPaginas((faixa) =>
      supabase
        .from("cronograma_linhas")
        .select("*", contagemNaPrimeira(faixa))
        .in("turma_id", ids)
        .eq("status", "ativo")
        .order("ordem")
        .range(faixa.de, faixa.ate),
    ),
    lerTodasAsPaginas((faixa) =>
      supabase
        .from("cronograma_celulas")
        .select("linha_id, semana, ta, turma_id", contagemNaPrimeira(faixa))
        .in("turma_id", ids)
        .eq("status", "ativo")
        .order("id")
        .range(faixa.de, faixa.ate),
    ),
  ]);
  if (eTd) return { erro: recusa(eTd as ErroDoBanco) };
  if (linhas.error) return { erro: linhas.error.message };
  if (celulas.error) return { erro: celulas.error.message };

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
  const linhasPorTurma = new Map<string, LinhaDoPrevisto[]>();
  for (const l of (linhas.data ?? []) as Record<string, unknown>[]) {
    const turmaId = l.turma_id as string;
    linhasPorTurma.set(turmaId, [
      ...(linhasPorTurma.get(turmaId) ?? []),
      {
        id: l.id as string,
        tipo: l.tipo as LinhaDoPrevisto["tipo"],
        linhaMaeId: (l.linha_mae_id as string | null) ?? null,
        disciplinaId: (l.disciplina_id as string | null) ?? null,
        rotulo: l.rotulo as string,
        sigla: (l.sigla as string | null) ?? null,
        parte: (l.parte as string | null) ?? null,
        instrutorId: (l.instrutor_id as string | null) ?? null,
        responsavelColetivo: (l.responsavel_coletivo as string | null) ?? null,
        chPrevista: (l.ch_prevista as number | null) ?? null,
        contaNaNumeracao: l.conta_na_numeracao as boolean,
        ordem: l.ordem as number,
      },
    ]);
  }
  const celulasPorTurma = new Map<string, CelulaDoPrevisto[]>();
  for (const c of (celulas.data ?? []) as {
    linha_id: string;
    semana: string;
    ta: number;
    turma_id: string;
  }[]) {
    celulasPorTurma.set(c.turma_id, [
      ...(celulasPorTurma.get(c.turma_id) ?? []),
      { linhaId: c.linha_id, semana: c.semana, ta: c.ta },
    ]);
  }
  return turmas.map((t) => ({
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
    linhasAtuais: linhasPorTurma.get(t.id) ?? [],
    celulasAtuais: celulasPorTurma.get(t.id) ?? [],
  }));
}

async function instrutoresEApelidos(
  supabase: Cliente,
): Promise<
  { instrutores: InstrutorCandidato[]; apelidos: Map<string, Apelido> } | { readonly erro: string }
> {
  const [{ data: ins, error: eI }, { data: ap, error: eA }] = await Promise.all([
    /* `RN-ANT-01`/`SC-002.1`: toda lista de instrutor pede a antiguidade ao banco — a ordem decide o desempate do casamento. */
    supabase
      .from("vw_instrutores")
      .select("id, codigo, posto_graduacao, nome_completo, nome_guerra, categoria")
      .eq("status", "ativo")
      .order("ordem_antiguidade"),
    supabase
      .from("cronograma_apelidos_de_instrutor")
      .select("texto, instrutor_id, coletivo")
      .eq("status", "ativo"),
  ]);
  if (eI) return { erro: recusa(eI as ErroDoBanco) };
  if (eA) return { erro: recusa(eA as ErroDoBanco) };
  return {
    instrutores: (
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
    })),
    apelidos: new Map(
      (ap ?? []).map((a) => [a.texto, { instrutorId: a.instrutor_id, coletivo: a.coletivo }]),
    ),
  };
}

async function salasDoCadastro(supabase: Cliente): Promise<{ id: string; nome: string }[]> {
  const { data } = await supabase
    .from("config_listas")
    .select("id, valor")
    .eq("lista", "salas")
    .eq("ativo", true);
  return (data ?? []).map((s) => ({ id: s.id, nome: s.valor }));
}

type Montado =
  | { readonly tipo: "cronos"; readonly importacao: ImportacaoCronos; readonly turmas: TurmaLida[] }
  | {
      readonly tipo: "proens";
      readonly importacao: ImportacaoProens;
      readonly turmas: TurmaLida[];
      readonly salas: { id: string; nome: string }[];
    };

async function montar(supabase: Cliente, lido: Lido): Promise<Montado | { readonly erro: string }> {
  const tipo = tipoDoArquivo(lido.pasta);
  if (tipo === null)
    return {
      erro: "O arquivo não é o CRONOS (abas CRONOS e CARGA POR INSTRUTOR) nem o Calendário PROENS (Datas dos cursos e Alocação por sala).",
    };
  const turmas = await turmasDoAno(supabase, lido.ano);
  if ("erro" in turmas) return turmas;
  if (tipo === "cronos") {
    const ia = await instrutoresEApelidos(supabase);
    if ("erro" in ia) return ia;
    return {
      tipo,
      importacao: montarImportacaoCronos({
        pasta: lido.pasta,
        turmasDoAno: turmas,
        instrutores: ia.instrutores,
        apelidos: ia.apelidos,
      }),
      turmas,
    };
  }
  const salas = await salasDoCadastro(supabase);
  return {
    tipo,
    importacao: montarImportacaoProens({ pasta: lido.pasta, turmasDoAno: turmas, salas }),
    turmas,
    salas,
  };
}

function serializar(lido: Lido, m: Montado): PreviaSerializavel {
  const base = {
    md5: lido.md5,
    nomeArquivo: lido.nomeArquivo,
    versao: versaoDoNome(lido.nomeArquivo),
  };
  const pendencias = (ps: readonly PendenciaDaImportacao[]) =>
    ps.map((p) => ({ aba: p.aba, tipo: p.tipo, descricao: p.descricao }));
  if (m.tipo === "cronos") {
    return {
      ...base,
      tipo: "cronos",
      abas: m.importacao.abas.map((a) => ({
        nomeDaAba: a.nomeDaAba,
        nomeDaTurma: a.nomeDaTurma,
        turma: a.turma ? { id: a.turma.id, codigo: a.turma.codigo } : null,
        linhas: a.lote.filter((l) => l.tipo !== "semana_especial").length,
        ta: a.lote.reduce((s, l) => s + [...l.celulas.values()].reduce((x, y) => x + y, 0), 0),
        resumo: a.previa ? resumoDaPrevia(a.previa) : "Aba não importada.",
        entra: a.previa?.entra.map((l) => l.rotulo) ?? [],
        sai: a.previa?.sai.map((l) => l.rotulo) ?? [],
        celulas: a.previa?.celulas ?? [],
        camposDeLinha: a.previa?.linhas ?? [],
        pendencias: a.pendencias.map((p) => ({ tipo: p.tipo, descricao: p.descricao })),
        semMudanca: a.previa?.semMudanca ?? true,
      })),
      divergencias: [],
      alocacoes: [],
      pendencias: pendencias(m.importacao.pendencias),
    };
  }
  const codigo = (id: string) => m.turmas.find((t) => t.id === id)?.codigo ?? id;
  return {
    ...base,
    tipo: "proens",
    abas: [],
    divergencias: m.importacao.divergencias.map((d) => ({
      turmaCodigo: d.turmaCodigo,
      campo: d.campo,
      proens: d.proens,
      sistema: d.sistema,
      cursoDoProens: d.cursoDoProens,
      turmaDoProens: d.turmaDoProens,
    })),
    alocacoes: m.importacao.alocacoes.map((a) => ({
      turmaCodigo: codigo(a.turmaId),
      salaNome: a.salaNome,
      inicio: a.inicio,
      fim: a.fim,
    })),
    pendencias: pendencias(m.importacao.pendencias),
  };
}

/** FR-019: a prévia — nada gravado. */
export async function preverImportacao(formData: FormData): Promise<RespostaDaPrevia> {
  const lido = await lerArquivo(formData);
  if ("erro" in lido) return { ok: false, erro: lido.erro };
  const supabase = await criarClienteDeServidor();
  const m = await montar(supabase, lido);
  if ("erro" in m) return { ok: false, erro: m.erro };
  return { ok: true, previa: serializar(lido, m) };
}

/** A confirmação: o mesmo arquivo, recomputado; grava por turma (RPC), a importação, as pendências e os apelidos. */
export async function confirmarImportacao(formData: FormData): Promise<RespostaDaConfirmacao> {
  const lido = await lerArquivo(formData);
  if ("erro" in lido) return { ok: false, erro: lido.erro };
  const md5Esperado = String(formData.get("md5") ?? "");
  if (md5Esperado !== lido.md5)
    return { ok: false, erro: "O arquivo mudou desde a prévia. Gere a prévia de novo." };
  const escolhidas = String(formData.get("turmas") ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const supabase = await criarClienteDeServidor();
  const m = await montar(supabase, lido);
  if ("erro" in m) return { ok: false, erro: m.erro };

  const importacaoId = randomUUID();
  const resumo: Record<string, unknown> = { ano: lido.ano };
  const pendencias: PendenciaDaImportacao[] = [];

  if (m.tipo === "cronos") {
    const abas = m.importacao.abas.filter(
      (a) =>
        a.turma !== null &&
        a.previa !== null &&
        (escolhidas.length === 0 || escolhidas.includes(a.turma.id)),
    );
    const { error: eImp } = await supabase.from("cronograma_importacoes").insert({
      id: importacaoId,
      tipo: "cronos",
      nome_arquivo: lido.nomeArquivo,
      md5: lido.md5,
      versao: versaoDoNome(lido.nomeArquivo),
      resumo: { ...resumo, abas: abas.length },
    });
    if (eImp) return { ok: false, erro: recusa(eImp as ErroDoBanco) };
    const gravadas: Record<string, unknown>[] = [];
    for (const a of abas) {
      if (!a.turma || !a.previa) continue;
      if (a.previa.semMudanca) {
        gravadas.push({ turma: a.turma.codigo, resultado: "sem mudança" });
        continue;
      }
      const { data, error } = await supabase.rpc("gravar_previsto_da_turma", {
        p_turma: a.turma.id,
        p_linhas: loteParaRpc(a.previa, a.lote) as never,
        p_importacao: importacaoId,
      });
      if (error) return { ok: false, erro: `${a.turma.codigo}: ${recusa(error as ErroDoBanco)}` };
      gravadas.push({ turma: a.turma.codigo, resultado: data });
    }
    for (const a of m.importacao.abas) pendencias.push(...a.pendencias);
    pendencias.push(...m.importacao.pendencias);
    const apelidos = new Map<string, { textoOriginal: string; instrutorId: string }>();
    for (const a of abas)
      for (const ap of a.apelidosNovos)
        if (!apelidos.has(ap.texto))
          apelidos.set(ap.texto, { textoOriginal: ap.textoOriginal, instrutorId: ap.instrutorId });
    for (const [texto, ap] of apelidos) {
      const { error } = await supabase
        .from("cronograma_apelidos_de_instrutor")
        .insert({ texto, texto_original: ap.textoOriginal, instrutor_id: ap.instrutorId });
      if (error && error.code !== "23505") return { ok: false, erro: recusa(error as ErroDoBanco) };
    }
    await supabase
      .from("cronograma_importacoes")
      .update({ resumo: { ...resumo, abas: abas.length, gravadas } })
      .eq("id", importacaoId);
  } else {
    const { error: eImp } = await supabase.from("cronograma_importacoes").insert({
      id: importacaoId,
      tipo: "proens",
      nome_arquivo: lido.nomeArquivo,
      md5: lido.md5,
      versao: versaoDoNome(lido.nomeArquivo),
      resumo: {
        ...resumo,
        divergencias: m.importacao.divergencias.length,
        alocacoes: m.importacao.alocacoes.length,
      },
    });
    if (eImp) return { ok: false, erro: recusa(eImp as ErroDoBanco) };
    pendencias.push(...m.importacao.pendencias);
    const salaPorNome = new Map(m.salas.map((s) => [s.nome, s.id]));
    const turmasComAlocacao = [...new Set(m.importacao.alocacoes.map((a) => a.turmaId))];
    if (turmasComAlocacao.length > 0) {
      const { error } = await supabase
        .from("alocacoes_de_sala")
        .update({ status: "inativo" })
        .in("turma_id", turmasComAlocacao)
        .eq("origem", "proens")
        .eq("status", "ativo");
      if (error) return { ok: false, erro: recusa(error as ErroDoBanco) };
    }
    if (m.importacao.alocacoes.length > 0) {
      const { error } = await supabase.from("alocacoes_de_sala").insert(
        m.importacao.alocacoes.map((a) => ({
          turma_id: a.turmaId,
          sala_id: salaPorNome.get(a.salaNome) as string,
          inicio: a.inicio,
          fim: a.fim,
          origem: "proens",
          importacao_id: importacaoId,
        })),
      );
      if (error) return { ok: false, erro: recusa(error as ErroDoBanco) };
    }
  }

  if (pendencias.length > 0) {
    const { error } = await supabase.from("cronograma_pendencias").insert(
      pendencias.map((p) => ({
        importacao_id: importacaoId,
        turma_id: p.turmaId,
        aba: p.aba,
        tipo: p.tipo,
        descricao: p.descricao.slice(0, 1000),
        dados: p.dados as never,
      })),
    );
    if (error) return { ok: false, erro: recusa(error as ErroDoBanco) };
  }
  revalidatePath("/cronograma");
  revalidatePath("/print/cronograma");
  return {
    ok: true,
    importacaoId,
    pendencias: pendencias.length,
    mensagem:
      m.tipo === "cronos"
        ? `CRONOS importado: ${m.importacao.abas.filter((a) => a.turma).length} turma(s) casada(s), ${pendencias.length} pendência(s).`
        : `PROENS importado: ${m.importacao.alocacoes.length} alocação(ões) de sala, ${m.importacao.divergencias.length} divergência(s) de data listada(s).`,
  };
}
