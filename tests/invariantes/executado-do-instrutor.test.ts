/**
 * Spec 039 (Bloco 23, TC-004) — **a leitura do executado por instrutor dá o MESMO total da ficha**: `vw_instrutor_carga_anual`
 * mais o TA fora do DSA (`lerTaForaDoDsa`, spec 040, item 1), que a view anual não conta (PEND-040-1).
 *
 * ⚠️ Se a view passar a contar o fora do DSA, a ficha contaria em dobro: este teste reprova.
 *
 * ⚠️ **SÃO DUAS IMPLEMENTAÇÕES DA MESMA REGRA** (a view, em SQL; `fatosDeAvaliacao`, em TypeScript, para não precisar de
 *    migration), e só este teste as mantém iguais. Ele compara TODOS os instrutores do ano que a sessão lê: na base semeada,
 *    os da semente; numa cópia do remoto, todos.
 * ⚠️ O CASO QUE DISCRIMINA: a avaliação da semente ganha uma sessão de aplicação (ao responsável) e duas vistas — uma
 *    conduzida por OUTRO instrutor, outra sem quem conduza. Trocar a atribuição de qualquer das três reprova.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { lerTurmasDoAno } from "@/app/(app)/cronograma/leitura";
import { montarTurmasDoAno } from "@/app/(app)/cronograma/montagem-do-ano";
import { lerFatosPorInstrutor } from "@/lib/cronograma/ler-fatos-por-instrutor";
import { lerTaForaDoDsa } from "@/lib/cronograma/ler-ta-fora-do-dsa";
import { cargaPorDisciplina } from "@/lib/dominio/cronograma/carga-do-instrutor";

import { apagarConta, chaveLocal, criarConta, emailDeTeste } from "../e2e/conta-de-teste";
import { sessaoDe } from "../e2e/curso-de-teste";
import { ANO, limparDsa, QUINTA, SEGUNDA, semearDsa, type DsaSemeado } from "../e2e/dsa-de-teste";

const PROCESSO = 96;
const FORA_DO_DSA = 25;
type Cliente = Parameters<typeof lerFatosPorInstrutor>[0];

const admin = createClient(chaveLocal("API_URL"), chaveLocal("SECRET_KEY"), {
  auth: { persistSession: false, autoRefreshToken: false },
});

let EMAIL = "";
let semeado: DsaSemeado | undefined;
let sessao: SupabaseClient;
let turmaId = "";
let responsavelId = "";
let condutorId = "";

async function um(tabela: string, colunas: string, coluna: string, valor: string) {
  const { data, error } = await admin.from(tabela).select(colunas).eq(coluna, valor).single();
  if (error || !data) throw new Error(`${tabela}: ${error?.message}`);
  return data as unknown as Record<string, string>;
}

beforeAll(async () => {
  EMAIL = emailDeTeste("executadoinstrutor", PROCESSO);
  await criarConta(EMAIL, `USR-EXEC-${PROCESSO}`);
  semeado = await semearDsa(PROCESSO, EMAIL);
  sessao = await sessaoDe(EMAIL);
  turmaId = (await um("turmas", "id", "codigo", semeado.turmaComRelogio)).id!;
  const { data: prova, error } = await admin
    .from("avaliacoes")
    .select("id, disciplina_id, instrutor_responsavel_id")
    .eq("turma_id", turmaId)
    .eq("data_avaliacao", QUINTA)
    .single();
  if (error || !prova) throw new Error(`avaliação da semente: ${error?.message}`);
  responsavelId = prova.instrutor_responsavel_id as string;
  const { data: outro } = await admin
    .from("instrutores")
    .select("id")
    .neq("id", responsavelId)
    .limit(1)
    .single();
  condutorId = (outro as { id: string }).id;
  const gravar = async (tabela: string, linhas: Record<string, unknown>[]) => {
    const r = await admin.from(tabela).insert(linhas);
    if (r.error) throw new Error(`${tabela}: ${r.error.message}`);
  };
  /* Spec 040: 25 TA fora do DSA, do condutor — o caso que separa a view (sem eles) da ficha (com eles). */
  /* A semente não cria a linha da turma, onde o TA fora do DSA se registra; a limpeza (`limparDsa`) leva as duas. */
  await gravar("turma_disciplina", [{ turma_id: turmaId, disciplina_id: prova.disciplina_id }]);
  const { data: linha, error: semLinha } = await admin
    .from("turma_disciplina")
    .select("id, disciplina_id")
    .eq("turma_id", turmaId)
    .eq("disciplina_id", prova.disciplina_id as string)
    .single();
  if (semLinha || !linha) throw new Error(`linha da turma: ${semLinha?.message}`);
  await gravar("ta_fora_do_dsa", [
    {
      turma_disciplina_id: linha.id,
      turma_id: turmaId,
      disciplina_id: linha.disciplina_id,
      data: "2026-04-14",
      tempos: FORA_DO_DSA,
      instrutor_id: condutorId,
      observacao: "Conteúdo Ministrado EAD",
    },
  ]);
  const base = { avaliacao_id: prova.id, status: "ativo", salvo: true, ta_inicial: 1 };
  await gravar("sessoes_de_aplicacao", [
    {
      ...base,
      codigo: `SES-EXEC-${PROCESSO}`,
      numero: 2,
      data: "2026-04-13",
      tempos_consumidos: 3,
    },
  ]);
  await gravar("vistas_de_avaliacao", [
    {
      ...base,
      codigo: `VIS-EXEC-${PROCESSO}-1`,
      numero: 1,
      data: "2026-04-20",
      tempos_consumidos: 5,
      conduz_instrutor_id: condutorId,
    },
    {
      ...base,
      codigo: `VIS-EXEC-${PROCESSO}-2`,
      numero: 2,
      data: "2026-04-21",
      tempos_consumidos: 1,
      conduz_instrutor_id: null,
    },
  ]);
}, 120_000);

afterAll(async () => {
  if (turmaId) await admin.from("ta_fora_do_dsa").delete().eq("turma_id", turmaId);
  await limparDsa(semeado);
  await apagarConta(EMAIL);
});

describe("RN-INST-04 · o executado do instrutor é o da view anual mais o fora do DSA", () => {
  it("o total por instrutor, somado dos fatos, é o `ta_ministrado_ano` mais o fora do DSA — para todos os instrutores do ano", async () => {
    const { data: turmas } = await sessao.from("turmas").select("id").eq("ano_letivo", ANO);
    const ids = ((turmas ?? []) as { id: string }[]).map((t) => t.id);
    const lido = await lerFatosPorInstrutor(sessao as unknown as Cliente, ids);
    expect(lido.erro).toBeNull();
    const porInstrutor = new Map<string, (typeof lido.dados)[number][]>();
    for (const f of lido.dados)
      porInstrutor.set(f.instrutorId, [...(porInstrutor.get(f.instrutorId) ?? []), f]);

    const { data: anual, error } = await sessao
      .from("vw_instrutor_carga_anual")
      .select("instrutor_id, ta_ministrado_ano")
      .eq("ano", ANO);
    expect(error).toBeNull();
    const daView = new Map(
      ((anual ?? []) as { instrutor_id: string; ta_ministrado_ano: number }[])
        .filter((l) => Number(l.ta_ministrado_ano) > 0)
        .map((l) => [l.instrutor_id, Number(l.ta_ministrado_ano)]),
    );
    expect(daView.size, "a semente não deu tempo a ninguém").toBeGreaterThanOrEqual(2);
    const fora = await lerTaForaDoDsa(sessao as unknown as Cliente, { ano: ANO });
    expect(fora.erro).toBeNull();
    expect(
      fora.dados
        .filter((l) => l.turmaId === turmaId)
        .map((l) => [l.instrutorId, l.tempos, l.observacao]),
    ).toEqual([[condutorId, FORA_DO_DSA, "Conteúdo Ministrado EAD"]]);
    for (const l of fora.dados)
      if (l.instrutorId) daView.set(l.instrutorId, (daView.get(l.instrutorId) ?? 0) + l.tempos);
    const dosFatos = new Map(
      [...porInstrutor]
        .map(([id, fatos]) => [id, cargaPorDisciplina([], fatos).totalMinistrado] as const)
        .filter(([, ta]) => ta > 0),
    );
    expect(Object.fromEntries([...dosFatos].sort())).toEqual(
      Object.fromEntries([...daView].sort()),
    );
  }, 120_000);

  it("a sessão vai ao responsável; a vista, a quem a conduz, e sem ele ao responsável; um instrutor só, pela ficha", async () => {
    const de = async (id: string) =>
      (await lerFatosPorInstrutor(sessao as unknown as Cliente, [turmaId], id)).dados
        .filter((f) => f.origem === "sessao" || f.origem === "vista")
        .map((f) => [f.origem, f.data, f.tempos]);
    expect(await de(responsavelId)).toEqual([
      ["sessao", "2026-04-13", 3],
      ["vista", "2026-04-21", 1],
    ]);
    expect(await de(condutorId)).toEqual([["vista", "2026-04-20", 5]]);
  }, 60_000);

  it("a aula a DOIS conta uma vez para a turma e inteira em cada instrutor — nas visões do ano (TC-003)", async () => {
    const aula = await um("registros_aula", "id, instrutor_id", "codigo", `DSA-E2D${PROCESSO}-A1`);
    const r = await admin
      .from("registros_aula")
      .update({ instrutores_adicionais: [condutorId] })
      .eq("id", aula.id!);
    expect(r.error).toBeNull();
    const cliente = sessao as unknown as Cliente;
    const turmas = (await lerTurmasDoAno(cliente, ANO)).dados.filter((t) => t.id === turmaId);
    const { montadas, erro } = await montarTurmasDoAno({
      supabase: cliente,
      turmas,
      modo: "executado",
      hoje: "2026-12-15",
    });
    expect(erro).toBeNull();
    const t = montadas[0]!;
    const { data: daView } = await sessao
      .from("vw_chd_por_fato")
      .select("tempos")
      .eq("turma_id", turmaId)
      .gte("data", SEGUNDA)
      .lte("data", "2026-04-11");
    const esperado = ((daView ?? []) as { tempos: number }[]).reduce((a, l) => a + l.tempos, 0);
    const daTurma = t.linhas
      .filter((l) => l.tipo === "disciplina")
      .reduce((a, l) => a + (t.executado(l.id, SEGUNDA) ?? 0), 0);
    expect(esperado).toBeGreaterThan(4);
    expect(daTurma).toBe(esperado);
    const de = (id: string) =>
      [...t.ministrado]
        .filter(([c]) => c.startsWith(`${id}|`) && c.endsWith(`|${SEGUNDA}`))
        .reduce((a, [, ta]) => a + ta, 0);
    expect(de(condutorId), "a aula inteira no adicional").toBe(4);
    expect(de(responsavelId)).toBe(esperado);
  }, 60_000);
});
