/**
 * Spec 035, emenda de 08/12/2026 (D-E2) — o LANÇAMENTO ÚNICO do cronograma previsto das turmas de 2027, a partir do
 * CRONOS v13 (abas de turma = modelo) e do Calendário PROENS v10 (períodos e salas). Substitui a importação pela tela.
 *
 * ⚠️ **ESTE ARQUIVO NÃO GRAVA NADA.** Ele lê o banco LOCAL (com a cópia do remoto restaurada — os `id` são os do remoto,
 * porque a cópia é um retrato dele) e os dois `.xlsx` de `docs/fontes/2027/` (fora do git), e ESCREVE, fora do git:
 *   - `lancamento.sql`: uma transação com guardas, que aborta se a turma já tiver previsto, se o período da turma mudou
 *     desde a cópia ou se o curso perdeu o currículo lido. Aplica-se primeiro no local (o ensaio) e, aprovado, no remoto;
 *   - `relatorio.json`: o mapa aba → turma, a CH por turma × currículo, as designações criadas, o que ficou «a definir» (e
 *     por quê), as designações que já existiam e divergem do CRONOS, os ajustes de data e as salas. **Traz nome de pessoa e
 *     por isso só existe fora do git — e nunca vai ao banco.**
 *
 *   SAIDA=docs/fontes/2027/lancamento FONTES=docs/fontes/2027 \
 *   SUPABASE_URL_TESTE=… SUPABASE_SERVICE_ROLE_KEY_TESTE=… (supabase status -o env) \
 *   pnpm exec vitest run --config scripts/manutencao/lancar_cronograma_2027/vitest.config.mjs --silent=false
 *
 * As regras do pedido de Bernardo Villas Boas (08/12/2026), cada uma num lugar:
 *   - uma aba CRONOS = uma turma 2027; a disciplina casa com o CURRÍCULO DA TURMA (`turmas.curriculo_id`);
 *   - instrutor (emenda de 08/12/2026, D-E11 a D-E14): o cronograma NÃO guarda instrutor. «Prof»/«Profª» = SC NS. Casado de
 *     forma única E habilitado na disciplina → DESIGNAÇÃO na ficha da turma (`turma_disciplina_instrutor`), com a CH da
 *     linha/subitem; o subitem por instrutor aponta a designação. Ambíguo, sem par, não habilitado, coletivo ou em branco →
 *     «a definir», sem nada gravado (a lista vai só no relatório). Designação que já existe na ficha PREVALECE: não é
 *     sobrescrita; se diverge do CRONOS, só é listada;
 *   - turma 2027 sem aba → o cronograma em branco do currículo (`previstoDoCurriculo`);
 *   - aba sem turma → não cria turma, só lista;
 *   - datas: diverge do PROENS → ajusta ao PROENS, EXCETO semipresencial/EAD (o PROENS mostra só a fase presencial) e turma
 *     com lançamento no DSA (só lista);
 *   - salas: a aba «Alocação por sala», com a turma casada.
 */
import { createHash, randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { createClient } from "@supabase/supabase-js";
import { test } from "vitest";

import type { TurmaDoCalendario } from "@/lib/dominio/cronograma/calendario-proens";
import { previstoDoCurriculo, type LinhaNova } from "@/lib/dominio/cronograma/criacao";

import type { Apelido, DisciplinaCandidata, InstrutorCandidato } from "./leitura/casamento";
import type { QuemDaPlanilha } from "./leitura/previa";
import {
  montarImportacaoCronos,
  montarImportacaoProens,
  type PendenciaDaImportacao,
  type TurmaParaImportar,
} from "./leitura/pipeline";
import { lerXlsx } from "./leitura/planilha";
import { chaveNatural, type LinhaParaGravar } from "./leitura/previa";

const CRONOS = "CRONOS_2027_v13_todos_os_cursos.xlsx";
const PROENS = "Calendario_PROENS_2027_v10.xlsx";
const ORIGEM = "CRONOS-2027-v13";
const ORIGEM_PROENS = "PROENS-2027-v10";

type Linha = {
  readonly id: string;
  readonly turmaId: string;
  readonly tipo: string;
  readonly maeId: string | null;
  readonly disciplinaId: string | null;
  readonly rotulo: string;
  readonly sigla: string | null;
  readonly parte: string | null;
  /** A designação da ficha (só no subitem por instrutor). */
  designacaoId: string | null;
  readonly ch: number | null;
  readonly conta: boolean;
  readonly ordem: number;
  readonly celulas: readonly (readonly [string, number])[];
};

const q = (v: string | null): string => (v === null ? "null" : `'${v.replace(/'/g, "''")}'`);
const n = (v: number | null): string => (v === null ? "null" : String(Math.trunc(v)));
const u = (v: string | null): string => (v === null ? "null" : `'${v}'::uuid`);

test("o lançamento do cronograma de 2027: gera o SQL e o relatório, sem gravar", async () => {
  const fontes = process.env.FONTES ?? "docs/fontes/2027";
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

  /* ------------------------------------------------------------------ o banco (a cópia) */
  const turmas = await ler<
    {
      id: string;
      codigo: string;
      turma: string | null;
      ano_letivo: number;
      data_inicio: string | null;
      data_termino: string | null;
      modalidade: string | null;
      curriculo_id: string | null;
      curso: { codigo: string; nome_curso: string; classificacao: string | null } | null;
    }[]
  >(
    banco
      .from("turmas")
      .select(
        "id, codigo, turma, ano_letivo, data_inicio, data_termino, modalidade, curriculo_id, curso:cursos(codigo, nome_curso, classificacao)",
      )
      .eq("ano_letivo", 2027)
      .neq("status", "cancelada"),
  );
  const ids = turmas.map((t) => t.id);
  const curriculos = [
    ...new Set(turmas.map((t) => t.curriculo_id).filter((c): c is string => c !== null)),
  ];
  const [
    disciplinas,
    instrutoresLidos,
    linhasDeTurma,
    salasLidas,
    previstoAtual,
    aulas,
    atividades,
    avaliacoes,
    arquivadas,
  ] = await Promise.all([
    ler<
      {
        id: string;
        curriculo_id: string;
        cod_disciplina: string;
        nome_disciplina: string;
        nome_no_dsa: string | null;
        carga_horaria_tempos: number | null;
        linhagem_id: string | null;
        modo_atribuicao_padrao: string | null;
      }[]
    >(
      banco
        .from("disciplinas")
        .select(
          "id, curriculo_id, cod_disciplina, nome_disciplina, nome_no_dsa, carga_horaria_tempos, linhagem_id, modo_atribuicao_padrao",
        )
        .in("curriculo_id", curriculos)
        .eq("status", "ativo"),
    ),
    ler<
      {
        id: string;
        codigo: string;
        posto_graduacao: string;
        nome_completo: string;
        nome_guerra: string | null;
        categoria: string | null;
      }[]
    >(
      banco
        .from("instrutores")
        .select("id, codigo, posto_graduacao, nome_completo, nome_guerra, categoria")
        .eq("status", "ativo"),
    ),
    ler<{ id: string; codigo: string; turma_id: string; disciplina_id: string }[]>(
      banco
        .from("turma_disciplina")
        .select("id, codigo, turma_id, disciplina_id")
        .in("turma_id", ids)
        .eq("status", "ativo"),
    ),
    ler<{ id: string; valor: string }[]>(
      banco.from("config_listas").select("id, valor").eq("lista", "salas").eq("ativo", true),
    ),
    ler<{ turma_id: string }[]>(
      banco.from("cronograma_linhas").select("turma_id").in("turma_id", ids).eq("status", "ativo"),
    ),
    ler<{ turma_id: string }[]>(
      banco
        .from("registros_aula")
        .select("turma_id")
        .in("turma_id", ids)
        .eq("status", "ativo")
        .limit(10000),
    ),
    ler<{ turma_id: string | null }[]>(
      banco
        .from("atividades_nao_letivas")
        .select("turma_id")
        .in("turma_id", ids)
        .eq("status", "ativo")
        .limit(10000),
    ),
    ler<{ turma_id: string }[]>(
      banco
        .from("avaliacoes")
        .select("turma_id")
        .in("turma_id", ids)
        .neq("status", "cancelada")
        .limit(10000),
    ),
    ler<{ turma_id: string }[]>(
      banco.from("vw_turmas_arquivadas").select("turma_id").in("turma_id", ids),
    ),
  ]);
  const [designacoesLidas, habilitacoes] = await Promise.all([
    ler<
      {
        id: string;
        turma_disciplina_id: string;
        instrutor_id: string;
        ch_prevista_tempos: number | null;
        status: string;
      }[]
    >(
      banco
        .from("turma_disciplina_instrutor")
        .select("id, turma_disciplina_id, instrutor_id, ch_prevista_tempos, status")
        .in(
          "turma_disciplina_id",
          linhasDeTurma.map((td) => td.id),
        ),
    ),
    ler<{ instrutor_id: string; disciplina_id: string | null }[]>(
      banco
        .from("instrutor_disciplina")
        .select("instrutor_id, disciplina_id")
        .in(
          "disciplina_id",
          disciplinas.map((d) => d.id),
        )
        .eq("status", "ativo")
        .limit(10000),
    ),
  ]);
  const comPrevisto = new Set(previstoAtual.map((l) => l.turma_id));
  const lancamentos = new Map<string, number>();
  for (const x of [...aulas, ...atividades, ...avaliacoes])
    if (x.turma_id) lancamentos.set(x.turma_id, (lancamentos.get(x.turma_id) ?? 0) + 1);
  const arquivada = new Set(arquivadas.map((a) => a.turma_id));

  const disciplinasDoCurriculo = new Map<string, typeof disciplinas>();
  for (const d of disciplinas)
    disciplinasDoCurriculo.set(d.curriculo_id, [
      ...(disciplinasDoCurriculo.get(d.curriculo_id) ?? []),
      d,
    ]);
  const candidatas = (curriculoId: string | null): DisciplinaCandidata[] =>
    (curriculoId === null ? [] : (disciplinasDoCurriculo.get(curriculoId) ?? [])).map((d) => ({
      id: d.id,
      codigo: d.cod_disciplina,
      nome: d.nome_disciplina,
      nomeNoDsa: d.nome_no_dsa,
      chPrevista: d.carga_horaria_tempos,
    }));

  const turmasDoAno: (TurmaParaImportar & TurmaDoCalendario)[] = turmas.map((t) => ({
    id: t.id,
    codigo: t.codigo,
    cursoCodigo: t.curso?.codigo ?? "",
    nomeCurso: t.curso?.nome_curso ?? "",
    classificacao: t.curso?.classificacao ?? null,
    turma: t.turma,
    ano: t.ano_letivo,
    dataInicio: t.data_inicio,
    dataTermino: t.data_termino,
    disciplinas: candidatas(t.curriculo_id),
    linhasAtuais: [],
    celulasAtuais: [],
  }));
  const instrutores: InstrutorCandidato[] = instrutoresLidos.map((i) => ({
    id: i.id,
    codigo: i.codigo,
    pg: i.posto_graduacao,
    nomeCompleto: i.nome_completo,
    nomeDeGuerra: i.nome_guerra,
    categoria: i.categoria,
  }));
  const codigoDoInstrutor = new Map(instrutores.map((i) => [i.id, i.codigo]));
  // D-E11: o de-para de instrutor saiu do banco — o casamento roda só pelo cadastro, a cada execução.
  const apelidos = new Map<string, Apelido>();
  const nomeDoInstrutor = new Map(
    instrutoresLidos.map((i) => [i.id, `${i.posto_graduacao} ${i.nome_completo}`]),
  );
  const disciplinaPorId = new Map(disciplinas.map((d) => [d.id, d]));
  const tdDe = new Map(linhasDeTurma.map((td) => [`${td.turma_id}|${td.disciplina_id}`, td]));
  const habilitado = new Set(
    habilitacoes.filter((h) => h.disciplina_id).map((h) => `${h.instrutor_id}|${h.disciplina_id}`),
  );
  const salas = salasLidas.map((s) => ({ id: s.id, nome: s.valor }));

  /* ------------------------------------------------------------------ as duas planilhas */
  const bytesCronos = readFileSync(join(fontes, CRONOS));
  const bytesProens = readFileSync(join(fontes, PROENS));
  const cronos = montarImportacaoCronos({
    pasta: lerXlsx(new Uint8Array(bytesCronos)),
    turmasDoAno,
    instrutores,
    apelidos,
  });
  const proens = montarImportacaoProens({
    pasta: lerXlsx(new Uint8Array(bytesProens)),
    turmasDoAno,
    salas,
  });

  /* ------------------------------------------------------------------ as linhas de cada turma */
  const linhas: Linha[] = [];
  const doLote = (turmaId: string, lote: readonly LinhaParaGravar[]): void => {
    const idPorChave = new Map<string, string>();
    for (const l of lote) {
      const id = randomUUID();
      idPorChave.set(chaveNatural(l, l.chaveDaMae), id);
      linhas.push({
        id,
        turmaId,
        tipo: l.tipo,
        maeId: l.chaveDaMae === null ? null : (idPorChave.get(l.chaveDaMae) ?? null),
        disciplinaId: l.disciplinaId,
        rotulo: l.rotulo,
        sigla: l.sigla,
        parte: l.parte,
        designacaoId: null,
        ch: l.tipo === "semana_especial" ? null : l.chPrevista,
        conta: l.contaNaNumeracao,
        ordem: l.ordem * 10,
        celulas: [...l.celulas].filter(([, ta]) => Number.isFinite(ta) && ta >= 0),
      });
      if (l.chaveDaMae !== null && !idPorChave.has(l.chaveDaMae))
        throw new Error(`subitem sem mãe no lote: ${l.rotulo}`);
    }
  };
  const doCurriculo = (turmaId: string, novas: readonly LinhaNova[]): void => {
    for (const l of novas)
      linhas.push({
        id: randomUUID(),
        turmaId,
        tipo: l.tipo,
        maeId: null,
        disciplinaId: l.disciplinaId,
        rotulo: l.rotulo,
        sigla: l.sigla,
        parte: l.parte,
        designacaoId: null,
        ch: l.chPrevista,
        conta: l.contaNaNumeracao,
        ordem: l.ordem,
        celulas: [],
      });
  };

  const turmaPorId = new Map(turmas.map((t) => [t.id, t]));
  const lancadas = new Set<string>();
  const lotes = new Map<string, readonly LinhaParaGravar[]>();
  const recusadas: { turma: string; motivo: string }[] = [];
  for (const a of cronos.abas) {
    if (a.turma === null || a.lote.length === 0) continue;
    const t = turmaPorId.get(a.turma.id)!;
    if (comPrevisto.has(t.id)) {
      recusadas.push({ turma: t.codigo, motivo: "já tem cronograma previsto" });
      continue;
    }
    if (arquivada.has(t.id)) {
      recusadas.push({ turma: t.codigo, motivo: "turma arquivada" });
      continue;
    }
    doLote(t.id, a.lote);
    lancadas.add(t.id);
    lotes.set(t.id, a.lote);
  }
  const emBranco: string[] = [];
  for (const t of turmas) {
    if (lancadas.has(t.id) || comPrevisto.has(t.id) || arquivada.has(t.id)) continue;
    const ds = (
      t.curriculo_id === null ? [] : (disciplinasDoCurriculo.get(t.curriculo_id) ?? [])
    ).map((d) => ({
      id: d.id,
      codigo: d.cod_disciplina,
      nome: d.nome_disciplina,
      chPrevista: d.carga_horaria_tempos,
      linhagemId: d.linhagem_id,
    }));
    if (ds.length === 0) {
      recusadas.push({
        turma: t.codigo,
        motivo: "sem aba e sem disciplina no currículo — nada a criar",
      });
      continue;
    }
    doCurriculo(t.id, previstoDoCurriculo(ds));
    emBranco.push(t.codigo);
  }

  /* ------------------------------------------------------------------ as designações na ficha (D-E11 a D-E14) */
  type Motivo = "ambíguo" | "sem par" | "não habilitado" | "coletivo (a ficha não aceita)";
  type Novo = {
    id: string;
    codigo: string;
    tdId: string;
    instrutorId: string;
    ch: number | null;
    reativa: boolean;
  };
  const novos: Novo[] = [];
  const aDefinir: {
    turma: string;
    disciplina: string;
    linha: string;
    texto: string | null;
    motivo: Motivo;
    candidatos: readonly string[];
  }[] = [];
  const divergentes: {
    turma: string;
    disciplina: string;
    naFicha: string[];
    noCronos: string[];
  }[] = [];
  const rateioIgual: { turma: string; disciplina: string; motivo: string }[] = [];
  const motivoDe = (
    quem: QuemDaPlanilha,
    instrutorId: string | null,
    disciplinaId: string,
  ): Motivo | null => {
    if (quem.tipo === "ambiguo") return "ambíguo";
    if (quem.tipo === "sem_par") return "sem par";
    if (quem.tipo === "coletivo") return "coletivo (a ficha não aceita)";
    if (quem.tipo === "casado" && instrutorId && !habilitado.has(`${instrutorId}|${disciplinaId}`))
      return "não habilitado";
    return null;
  };
  const turmaCodigo = (id: string) => turmaPorId.get(id)?.codigo ?? id;
  for (const [turmaId, lote] of lotes) {
    const ls = linhas.filter((l) => l.turmaId === turmaId);
    const porChave = new Map(
      lote.map((l, i) => [chaveNatural(l, l.chaveDaMae), { l, linha: ls[i] as Linha }]),
    );
    for (const mae of lote) {
      if (mae.tipo !== "disciplina" || mae.disciplinaId === null) continue;
      const chaveDaMae = chaveNatural(mae, null);
      const subitens = lote.filter((x) => x.chaveDaMae === chaveDaMae);
      const comTexto = subitens.filter((x) => (x.quem.texto ?? "").trim() !== "");
      const entradas = comTexto.length > 0 ? subitens : [mae];
      const disciplinaId = mae.disciplinaId;
      const disc = disciplinaPorId.get(disciplinaId);
      const nomeDisc = disc?.nome_disciplina ?? mae.rotulo;
      const td = tdDe.get(`${turmaId}|${disciplinaId}`);
      const ok: { entrada: LinhaParaGravar; instrutorId: string }[] = [];
      let todasOk = true;
      for (const e of entradas) {
        const motivo = motivoDe(e.quem, e.instrutorId, disciplinaId);
        if (motivo !== null) {
          todasOk = false;
          aDefinir.push({
            turma: turmaCodigo(turmaId),
            disciplina: nomeDisc,
            linha: e.rotulo,
            texto: e.quem.texto,
            motivo,
            candidatos: e.quem.candidatos,
          });
          continue;
        }
        if (e.quem.tipo !== "casado" || e.instrutorId === null) {
          todasOk = false; // em branco: «a definir», sem lista (nada a decidir com nome)
          continue;
        }
        ok.push({ entrada: e, instrutorId: e.instrutorId });
      }
      if (!td) continue; // a disciplina não está na grade da turma — nada a designar
      const existentes = designacoesLidas.filter(
        (x) => x.turma_disciplina_id === td.id && x.status === "ativo",
      );
      const tdiDe = new Map<string, string>();
      if (existentes.length > 0) {
        // A designação que já existe PREVALECE (D-E13): nada é sobrescrito; a divergência só é listada.
        for (const x of existentes) tdiDe.set(x.instrutor_id, x.id);
        const naFicha = [...new Set(existentes.map((x) => x.instrutor_id))].sort();
        const noCronos = [...new Set(ok.map((o) => o.instrutorId))].sort();
        if (naFicha.join() !== noCronos.join() || !todasOk)
          divergentes.push({
            turma: turmaCodigo(turmaId),
            disciplina: nomeDisc,
            naFicha: naFicha.map((i) => nomeDoInstrutor.get(i) ?? i),
            noCronos: [
              ...noCronos.map((i) => nomeDoInstrutor.get(i) ?? i),
              ...entradas
                .filter((e) => e.quem.tipo !== "casado" && (e.quem.texto ?? "").trim() !== "")
                .map((e) => `«${e.quem.texto}» (não designável)`),
            ],
          });
      } else if (ok.length > 0) {
        const parcela = new Map<string, number>();
        for (const o of ok)
          parcela.set(
            o.instrutorId,
            (parcela.get(o.instrutorId) ?? 0) + (o.entrada.chPrevista ?? 0),
          );
        const simultaneo = disc?.modo_atribuicao_padrao === "simultaneo";
        const soma = [...parcela.values()].reduce((a, b) => a + b, 0);
        const fecha =
          !simultaneo &&
          todasOk &&
          disc?.carga_horaria_tempos !== null &&
          soma === disc?.carga_horaria_tempos;
        if (!fecha && parcela.size > 1)
          rateioIgual.push({
            turma: turmaCodigo(turmaId),
            disciplina: nomeDisc,
            motivo: simultaneo
              ? "modo simultâneo: cada um com a CH inteira"
              : !todasOk
                ? "há linha «a definir»: a ficha divide igual entre os designados até completar"
                : `as linhas somam ${soma} e a disciplina tem ${disc?.carga_horaria_tempos ?? "—"}: a ficha divide igual`,
          });
        for (const [instrutorId, ch] of parcela) {
          const inativa = designacoesLidas.find(
            (x) => x.turma_disciplina_id === td.id && x.instrutor_id === instrutorId,
          );
          const id = inativa?.id ?? randomUUID();
          novos.push({
            id,
            codigo: `${td.codigo}#${codigoDoInstrutor.get(instrutorId) ?? ""}`,
            tdId: td.id,
            instrutorId,
            ch: fecha && parcela.size > 1 ? ch : null,
            reativa: inativa !== undefined,
          });
          tdiDe.set(instrutorId, id);
        }
      }
      // O subitem POR INSTRUTOR (sem parte) aponta a designação do instrutor dele.
      for (const o of ok) {
        const e = o.entrada;
        if (e.tipo !== "subitem" || (e.parte ?? "").trim() !== "") continue;
        const alvo = porChave.get(chaveNatural(e, e.chaveDaMae))?.linha;
        const tdi = tdiDe.get(o.instrutorId);
        if (alvo && tdi) alvo.designacaoId = tdi;
      }
    }
  }

  /* ------------------------------------------------------------------ as datas e as salas */
  type Ajuste = {
    turmaId: string;
    codigo: string;
    campo: "inicio" | "fim";
    antes: string | null;
    depois: string;
  };
  const ajustes: Ajuste[] = [];
  const mantidas: {
    codigo: string;
    campo: string;
    sistema: string | null;
    proens: string | null;
    motivo: string;
  }[] = [];
  for (const d of proens.divergencias) {
    if (d.campo === "turma" || d.turmaCodigo === null) continue;
    const t = turmas.find((x) => x.codigo === d.turmaCodigo)!;
    const motivo =
      t.modalidade === "semipresencial" || t.modalidade === "ead"
        ? `${t.modalidade}: o PROENS mostra só a fase presencial`
        : (lancamentos.get(t.id) ?? 0) > 0
          ? `tem ${lancamentos.get(t.id)} lançamento(s) no DSA`
          : d.proens === null
            ? "o PROENS não traz a data"
            : null;
    if (motivo !== null) {
      mantidas.push({
        codigo: t.codigo,
        campo: d.campo,
        sistema: d.sistema,
        proens: d.proens,
        motivo,
      });
      continue;
    }
    ajustes.push({
      turmaId: t.id,
      codigo: t.codigo,
      campo: d.campo,
      antes: d.sistema,
      depois: d.proens as string,
    });
  }
  const salaPorNome = new Map(salas.map((s) => [s.nome, s.id]));

  /* ------------------------------------------------------------------ o SQL */
  const idCronos = randomUUID();
  const idProens = randomUUID();
  const md5 = (b: Buffer) => createHash("md5").update(b).digest("hex");
  // D-E13: pendência de instrutor NÃO vai ao banco (traz nome de pessoa) — o «a definir» é derivado da ficha.
  const pendencias: (PendenciaDaImportacao & { importacao: string })[] = [
    ...cronos.pendencias.map((p) => ({ ...p, importacao: idCronos })),
    ...cronos.abas.flatMap((a) => a.pendencias.map((p) => ({ ...p, importacao: idCronos }))),
    ...proens.pendencias.map((p) => {
      // A data que o lançamento AJUSTA não é «só listada»: a descrição diz o que aconteceu (D-E7).
      const ajuste = ajustes.find(
        (a) => p.tipo === "data_diverge" && a.turmaId === p.turmaId && a.campo === p.dados.campo,
      );
      return {
        ...p,
        importacao: idProens,
        ...(ajuste
          ? {
              descricao: `${ajuste.codigo}: ${ajuste.campo === "inicio" ? "início" : "fim"} ajustado ao PROENS v10 — de ${ajuste.antes ?? "sem data"} para ${ajuste.depois} (D-E7).`,
            }
          : {}),
      };
    }),
  ].filter((p) => !p.tipo.startsWith("instrutor"));
  const turmasTocadas = [...new Set(linhas.map((l) => l.turmaId))];

  const sql: string[] = [
    "-- Lançamento ÚNICO do cronograma previsto de 2027 (spec 035, emenda de 08/12/2026, D-E2). GERADO — fora do git.",
    `-- Gerado em ${new Date().toISOString()} a partir de ${CRONOS} (md5 ${md5(bytesCronos)}) e ${PROENS} (md5 ${md5(bytesProens)}).`,
    "begin;",
    "do $$ begin",
    `  if exists (select 1 from public.cronograma_linhas where status = 'ativo' and turma_id in (${turmasTocadas.map(u).join(", ")})) then`,
    "    raise exception 'lancamento_recusado: uma das turmas já tem cronograma previsto';",
    "  end if;",
    ...ajustes.map(
      (a) =>
        `  if (select ${a.campo === "inicio" ? "data_inicio" : "data_termino"} from public.turmas where id = ${u(a.turmaId)}) is distinct from ${a.antes === null ? "null" : `${q(a.antes)}::date`} then raise exception 'lancamento_recusado: o período da ${a.codigo.replace(/'/g, "")} mudou desde a cópia'; end if;`,
    ),
    ...turmasTocadas.map((id) => {
      const t = turmaPorId.get(id)!;
      return `  if (select curriculo_id from public.turmas where id = ${u(id)}) is distinct from ${u(t.curriculo_id)} then raise exception 'lancamento_recusado: o currículo da ${t.codigo.replace(/'/g, "")} mudou desde a cópia'; end if;`;
    }),
    ...[...new Set(novos.map((x) => x.tdId))].map(
      (td) =>
        `  if exists (select 1 from public.turma_disciplina_instrutor where turma_disciplina_id = ${u(td)} and status = 'ativo') then raise exception 'lancamento_recusado: a ficha ganhou designação desde a cópia'; end if;`,
    ),
    ...[...new Set(linhas.map((l) => l.designacaoId).filter((x): x is string => x !== null))]
      .filter((id) => !novos.some((x) => x.id === id))
      .map(
        (id) =>
          `  if not exists (select 1 from public.turma_disciplina_instrutor where id = ${u(id)} and status = 'ativo') then raise exception 'lancamento_recusado: uma designação da ficha saiu desde a cópia'; end if;`,
      ),
    "end $$;",
    "insert into public.cronograma_importacoes (id, tipo, nome_arquivo, md5, versao, resumo, origem_migracao_v1) values",
    `  (${u(idCronos)}, 'cronos', ${q(CRONOS)}, ${q(md5(bytesCronos))}, 'v13', ${q(JSON.stringify({ lancamento_unico: true, turmas: lancadas.size, em_branco: emBranco.length }))}::jsonb, ${q(ORIGEM)}),`,
    `  (${u(idProens)}, 'proens', ${q(PROENS)}, ${q(md5(bytesProens))}, 'v10', ${q(JSON.stringify({ lancamento_unico: true, ajustes: ajustes.length, alocacoes: proens.alocacoes.length }))}::jsonb, ${q(ORIGEM_PROENS)});`,
  ];
  // As designações na ficha ANTES das linhas (o subitem aponta a designação). O rateio é conferido no commit pelo gatilho
  // adiado da ficha (`trg_tdi_soma_do_rateio`).
  const inseridas = novos.filter((x) => !x.reativa);
  if (inseridas.length > 0)
    sql.push(
      "insert into public.turma_disciplina_instrutor (id, codigo, turma_disciplina_id, instrutor_id, ch_prevista_tempos, status, origem_migracao_v1) values",
      inseridas
        .map(
          (x) =>
            `  (${u(x.id)}, ${q(x.codigo)}, ${u(x.tdId)}, ${u(x.instrutorId)}, ${n(x.ch)}, 'ativo', ${q(ORIGEM)})`,
        )
        .join(",\n") + ";",
    );
  for (const x of novos.filter((y) => y.reativa))
    sql.push(
      `update public.turma_disciplina_instrutor set status = 'ativo', ch_prevista_tempos = ${n(x.ch)} where id = ${u(x.id)};`,
    );
  // As mães antes dos subitens (a FK de `linha_mae_id`).
  const emOrdem = [
    ...linhas.filter((l) => l.maeId === null),
    ...linhas.filter((l) => l.maeId !== null),
  ];
  for (let i = 0; i < emOrdem.length; i += 200) {
    sql.push(
      "insert into public.cronograma_linhas (id, turma_id, tipo, linha_mae_id, disciplina_id, rotulo, sigla, parte, turma_disciplina_instrutor_id, ch_prevista, conta_na_numeracao, ordem, importacao_id, origem_migracao_v1) values",
      emOrdem
        .slice(i, i + 200)
        .map(
          (l) =>
            `  (${u(l.id)}, ${u(l.turmaId)}, '${l.tipo}', ${u(l.maeId)}, ${u(l.disciplinaId)}, ${q(l.rotulo)}, ${q(l.sigla)}, ${q(l.parte)}, ${u(l.designacaoId)}, ${n(l.ch)}, ${l.conta}, ${l.ordem}, ${u(lancadas.has(l.turmaId) ? idCronos : null)}, ${q(lancadas.has(l.turmaId) ? ORIGEM : `${ORIGEM}-curriculo`)})`,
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
            `  (${u(c.l.id)}, ${u(c.l.turmaId)}, '${c.semana}', ${n(c.ta)}, ${u(idCronos)}, ${q(ORIGEM)})`,
        )
        .join(",\n") + ";",
    );
  }
  for (const p of pendencias)
    sql.push(
      `insert into public.cronograma_pendencias (importacao_id, turma_id, aba, tipo, descricao, dados, origem_migracao_v1) values (${u(p.importacao)}, ${u(p.turmaId)}, ${q(p.aba)}, ${q(p.tipo.slice(0, 40))}, ${q(p.descricao.slice(0, 1000))}, ${q(JSON.stringify(p.dados))}::jsonb, ${q(ORIGEM)});`,
    );
  for (const a of ajustes)
    sql.push(
      `update public.turmas set ${a.campo === "inicio" ? "data_inicio" : "data_termino"} = '${a.depois}' where id = ${u(a.turmaId)};`,
    );
  const alocacoes = proens.alocacoes.filter((a) => salaPorNome.has(a.salaNome));
  if (alocacoes.length > 0)
    sql.push(
      "insert into public.alocacoes_de_sala (turma_id, sala_id, inicio, fim, origem, importacao_id, origem_migracao_v1) values",
      alocacoes
        .map(
          (a) =>
            `  (${u(a.turmaId)}, ${u(salaPorNome.get(a.salaNome) as string)}, '${a.inicio}', '${a.fim}', 'proens', ${u(idProens)}, ${q(ORIGEM_PROENS)})`,
        )
        .join(",\n") + ";",
    );
  sql.push(
    "do $$ begin",
    `  if (select count(*) from public.cronograma_linhas where origem_migracao_v1 like '${ORIGEM}%' and status = 'ativo') <> ${linhas.length} then raise exception 'lancamento_recusado: contagem de linhas'; end if;`,
    `  if (select count(*) from public.cronograma_celulas where origem_migracao_v1 = '${ORIGEM}' and status = 'ativo') <> ${celulas.length} then raise exception 'lancamento_recusado: contagem de células'; end if;`,
    `  if (select count(*) from public.turma_disciplina_instrutor where origem_migracao_v1 = '${ORIGEM}' and status = 'ativo') <> ${inseridas.length} then raise exception 'lancamento_recusado: contagem de designações'; end if;`,
    "end $$;",
    "commit;",
  );

  /* ------------------------------------------------------------------ o relatório */
  const chCurriculo = (id: string) =>
    (disciplinasDoCurriculo.get(turmaPorId.get(id)?.curriculo_id ?? "") ?? []).reduce(
      (s, d) => s + (d.carga_horaria_tempos ?? 0),
      0,
    );
  const porTurma = turmasTocadas
    .map((id) => {
      const t = turmaPorId.get(id)!;
      const ls = linhas.filter((l) => l.turmaId === id);
      const aba = cronos.abas.find((a) => a.turma?.id === id);
      const disc = ls.filter((l) => l.tipo === "disciplina" || l.tipo === "subitem");
      const designacoesCriadas = novos.filter((x) =>
        linhasDeTurma.some((td) => td.id === x.tdId && td.turma_id === id),
      ).length;
      return {
        turma: t.codigo,
        aba: aba?.nomeDaAba ?? "(sem aba — em branco do currículo)",
        linhas: ls.length,
        disciplinas: ls.filter((l) => l.tipo === "disciplina").length,
        subitens: ls.filter((l) => l.tipo === "subitem").length,
        disciplinasSemPar: ls.filter((l) => l.tipo === "disciplina" && l.disciplinaId === null)
          .length,
        chNasLinhas: ls.filter((l) => l.tipo === "disciplina").reduce((s, l) => s + (l.ch ?? 0), 0),
        chDoCurriculo: chCurriculo(id),
        taDistribuido: ls
          .filter((l) => l.tipo === "disciplina" || l.tipo === "subitem")
          .reduce((s, l) => s + l.celulas.reduce((x, [, ta]) => x + ta, 0), 0),
        designacoesCriadas,
        subitensLigados: disc.filter((l) => l.designacaoId !== null).length,
        aDefinirListadas: aDefinir.filter((x) => x.turma === t.codigo).length,
        especiais: [
          ...new Set(ls.filter((l) => l.tipo === "semana_especial").map((l) => l.rotulo)),
        ],
        lancamentosNoDsa: lancamentos.get(id) ?? 0,
      };
    })
    .sort((a, b) => a.turma.localeCompare(b.turma));
  const relatorio = {
    geradoEm: new Date().toISOString(),
    mapa: cronos.abas.map((a) => ({
      aba: a.nomeDaAba,
      titulo: a.nomeDaTurma,
      turma: a.turma?.codigo ?? null,
    })),
    abasSemTurma: cronos.abas.filter((a) => a.turma === null).map((a) => a.nomeDaAba),
    porTurma,
    emBranco,
    recusadas,
    designacoes: novos.map((x) => {
      const td = linhasDeTurma.find((y) => y.id === x.tdId);
      return {
        turma: td ? turmaCodigo(td.turma_id) : null,
        disciplina: td ? (disciplinaPorId.get(td.disciplina_id)?.nome_disciplina ?? null) : null,
        instrutor: nomeDoInstrutor.get(x.instrutorId) ?? x.instrutorId,
        ch: x.ch,
        reativada: x.reativa,
      };
    }),
    aDefinir,
    designacoesQueDivergem: divergentes,
    rateioPelaFicha: rateioIgual,
    outrasPendencias: pendencias
      .filter((p) => !p.tipo.startsWith("instrutor"))
      .map((p) => ({
        turma: turmaPorId.get(p.turmaId ?? "")?.codigo ?? null,
        aba: p.aba,
        tipo: p.tipo,
        descricao: p.descricao,
      })),
    ajustesDeData: ajustes.map((a) => ({
      turma: a.codigo,
      campo: a.campo,
      antes: a.antes,
      depois: a.depois,
    })),
    datasMantidas: mantidas,
    alocacoes: alocacoes.map((a) => ({
      turma: turmaPorId.get(a.turmaId)?.codigo ?? null,
      sala: a.salaNome,
      inicio: a.inicio,
      fim: a.fim,
    })),

    totais: {
      turmas: turmasTocadas.length,
      daPlanilha: lancadas.size,
      emBranco: emBranco.length,
      linhas: linhas.length,
      celulas: celulas.length,
      ajustesDeData: ajustes.length,
      alocacoes: alocacoes.length,
      pendencias: pendencias.length,
      designacoes: novos.length,
      subitensLigados: linhas.filter((l) => l.designacaoId !== null).length,
      aDefinir: aDefinir.length,
    },
  };

  mkdirSync(saida, { recursive: true });
  writeFileSync(join(saida, "lancamento.sql"), sql.join("\n") + "\n", "utf8");
  writeFileSync(join(saida, "relatorio.json"), JSON.stringify(relatorio, null, 2), "utf8");
  console.log(JSON.stringify(relatorio.totais));
});
