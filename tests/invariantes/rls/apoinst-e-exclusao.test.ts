/**
 * Spec 035, terceira emenda de 08/12/2026 — quem pode o quê, provado com SESSÃO AUTENTICADA (DoD 4):
 *
 * · D-E20: `visualizacao` LÊ o catálogo das APOINST; `operador` NÃO inclui evento (`42501`); o `admin` inclui, vincula a
 *   turma e o evento aparece na view de execução quando um lançamento de APOINST aponta para ele;
 * · D-E21: `operador` e `encarregado` NÃO excluem turma com registros (`42501`); o `admin` exclui uma turma com um evento
 *   do DSA (trilha imutável) — a turma some, o rastro fica em `exclusoes_registradas` com as contagens;
 * · D-E22 (o caso que DISCRIMINA): o `operador` muda a CH de uma disciplina de currículo EM USO — antes recebia `42501`
 *   (`curriculo_em_uso`); agora grava e a trilha `correcoes_de_curriculo` ganha a linha, sem justificativa.
 *
 * ⚠️ UMA CONTA É `admin`, como em `cronograma.test.ts`; sai no `afterAll`. Curso reaproveitado (regra 9.1); o resto nasce
 *    e sai a cada execução. O que a exclusão apaga é a turma da amostra.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { chaveLocal } from "./chaves-locais";

const URL_SUPABASE = chaveLocal("API_URL", "SUPABASE_URL_TESTE");
const CHAVE_ANON = chaveLocal("PUBLISHABLE_KEY", "SUPABASE_ANON_KEY_TESTE");
const CHAVE_SERVICO = chaveLocal("SECRET_KEY", "SUPABASE_SERVICE_ROLE_KEY_TESTE");

const DOMINIO = "ciaara.testeapo";
const SENHA = "senha-de-teste-com-12+";
const ANO = 2046;

const servico = createClient(URL_SUPABASE, CHAVE_SERVICO, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const CONTAS = {
  admin: { perfil: "admin", escopo: "geral" },
  encarregado: { perfil: "encarregado_administracao_academica", escopo: "geral" },
  visualizacao: { perfil: "visualizacao", escopo: "geral" },
  operador: { perfil: "operador", escopo: "regular" },
} as const;
type Conta = keyof typeof CONTAS;

const sessoes = new Map<Conta, SupabaseClient>();
const sessao = (c: Conta) => sessoes.get(c)!;
const email = (c: Conta) => `apo-${c}@${DOMINIO}`;
let cursoId = "";
let curriculoId = "";
let disciplinaId = "";
let turmaId = "";
let turmaComRegistroId = "";
let turmaComRegistroCodigo = "";
let eventoId = "";
let tipoApoinstId = "";

function conferir(o: string, error: { message: string } | null): void {
  if (error) throw new Error(`${o}: ${error.message}`);
}

async function criarConta(c: Conta): Promise<void> {
  const { data, error } = await servico.auth.admin.createUser({
    email: email(c),
    password: SENHA,
    email_confirm: true,
  });
  conferir(`conta ${c}`, error);
  const { error: e2 } = await servico.from("usuarios").insert({
    codigo: `USR-APO-${c.toUpperCase()}`,
    auth_user_id: data.user!.id,
    email: email(c),
    nome: `Prova APO ${c}`,
    perfil: CONTAS[c].perfil,
    escopo_curso: CONTAS[c].escopo,
  });
  conferir(`cadastro ${c}`, e2);
  const cliente = createClient(URL_SUPABASE, CHAVE_ANON, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error: e3 } = await cliente.auth.signInWithPassword({ email: email(c), password: SENHA });
  conferir(`login ${c}`, e3);
  sessoes.set(c, cliente);
}

async function apagarConta(c: Conta): Promise<void> {
  const { data } = await servico
    .from("usuarios")
    .select("auth_user_id")
    .eq("email", email(c))
    .maybeSingle();
  await servico.from("usuarios").delete().eq("email", email(c));
  const id = (data as { auth_user_id: string | null } | null)?.auth_user_id;
  if (id) await servico.auth.admin.deleteUser(id);
}

async function cursoRegular(): Promise<string> {
  const { data: existe } = await servico
    .from("cursos")
    .select("id")
    .eq("codigo", "APO-REG")
    .maybeSingle();
  if (existe) return (existe as { id: string }).id;
  const { data, error } = await servico.rpc("criar_curso_com_regime", {
    p_curso: {
      codigo: "APO-REG",
      nome_curso: "Curso regular da prova APO",
      classificacao: "regular",
      modalidade: "presencial",
      duracao_dias: 100,
    },
    p_regime: {
      regime_tempos: 8,
      ta_duracao_min: 45,
      intervalo_manha_min: 10,
      intervalo_tarde_min: 10,
      hora_inicio_manha: "07:30",
      hora_inicio_tarde: "13:30",
      vigente_de: "2020-01-01",
    },
  } as never);
  conferir("curso", error);
  return (data as { id: string }).id;
}

beforeAll(async () => {
  for (const c of Object.keys(CONTAS) as Conta[]) await criarConta(c);
  cursoId = await cursoRegular();
  const { data: cur } = await servico
    .from("curriculos")
    .select("id")
    .eq("curso_id", cursoId)
    .eq("status", "ativo")
    .limit(1)
    .maybeSingle();
  curriculoId = (cur as { id: string }).id;
  const { data: disc, error: e1 } = await servico
    .from("disciplinas")
    .insert({
      codigo: `APO-DIS-${Date.now() % 100000}`,
      curso_id: cursoId,
      cod_disciplina: "APO-I",
      nome_disciplina: "DISCIPLINA DA PROVA APO",
      carga_horaria_tempos: 20,
    })
    .select("id")
    .single();
  conferir("disciplina", e1);
  disciplinaId = (disc as { id: string }).id;
  const criarTurma = async (sufixo: string, inicio: string, fim: string) => {
    const { data, error } = await servico
      .from("turmas")
      .insert({
        curso_id: cursoId,
        turma: sufixo,
        ano_letivo: ANO,
        status: "ativa",
        modalidade: "presencial",
        data_inicio: inicio,
        data_termino: fim,
        curriculo_id: curriculoId,
      })
      .select("id, codigo")
      .single();
    conferir(`turma ${sufixo}`, error);
    return data as { id: string; codigo: string };
  };
  /* o rótulo leva o instante: a turma COM registro não se apaga pela limpeza comum, e um resto de rodada anterior
     colidiria no código da turma (`turmas_codigo_key`) */
  const n = (Date.now() % 90_000) + 10;
  const t1 = await criarTurma(`T${n}`, `${ANO}-03-02`, `${ANO}-06-30`);
  turmaId = t1.id;
  const t2 = await criarTurma(`T${n + 1}`, `${ANO}-03-02`, `${ANO}-06-30`);
  turmaComRegistroId = t2.id;
  turmaComRegistroCodigo = t2.codigo;
  /* a turma COM registro: um evento do DSA (trilha imutável) e uma atividade salva que a põe «em uso» */
  const { error: e2 } = await servico
    .from("dsa_eventos_da_semana")
    .insert({ turma_id: turmaComRegistroId, ano: ANO, semana: 10, tipo: "salvo" });
  conferir("evento do dsa", e2);
  const { data: tipo } = await servico
    .from("config_listas")
    .select("id")
    .eq("lista", "tipos_atividade")
    .eq("valor", "Apoio à Instrução")
    .maybeSingle();
  tipoApoinstId = (tipo as { id: string } | null)?.id ?? "";
  for (const id of [turmaId, turmaComRegistroId]) {
    const { error: e3 } = await servico.from("atividades_nao_letivas").insert({
      codigo: `APO-ATV-${id.slice(0, 8)}`,
      turma_id: id,
      escopo: "turma",
      data: `${ANO}-03-10`,
      ta_inicial: 1,
      tempos_consumidos: 4,
      tipo_atividade_id: tipoApoinstId,
      categoria_normativa: "AEC",
      descricao: "APOINST da prova",
    });
    conferir("atividade", e3);
  }
});

afterAll(async () => {
  /* a turma COM registro só sai pela RPC (a trilha é imutável): se um caso falhou antes de a excluir, o admin a exclui aqui */
  const { data: resta } = await servico
    .from("turmas")
    .select("codigo")
    .eq("id", turmaComRegistroId)
    .maybeSingle();
  if (resta) {
    await sessao("admin").rpc("excluir_turma_com_registros", {
      p_turma_id: turmaComRegistroId,
      p_codigo_digitado: (resta as { codigo: string }).codigo,
    });
  }
  for (const id of [turmaId, turmaComRegistroId]) {
    await servico.from("atividades_nao_letivas").delete().eq("turma_id", id);
    await servico.from("apoinst_eventos_turmas").delete().eq("turma_id", id);
    await servico.from("turma_disciplina").delete().eq("turma_id", id);
    await servico.from("turmas").delete().eq("id", id);
  }
  if (eventoId) await servico.from("apoinst_eventos").delete().eq("id", eventoId);
  await servico.from("disciplinas").delete().eq("id", disciplinaId);
  for (const c of Object.keys(CONTAS) as Conta[]) await apagarConta(c);
});

describe("D-E20 · o catálogo das APOINST", () => {
  it("o operador não inclui evento (42501, linha completa); o admin inclui e vincula a turma", async () => {
    const linha = {
      ano: ANO,
      numero: 901,
      tipo: "evento",
      comissao: "APOINST DA PROVA",
      atividade: "Prática",
      epoca_texto: "MAR",
      epoca_inicio: `${ANO}-03-01`,
      epoca_fim: `${ANO}-03-31`,
    };
    const negado = await sessao("operador").from("apoinst_eventos").insert(linha).select("id");
    expect(negado.error?.code).toBe("42501");
    const { data, error } = await sessao("admin")
      .from("apoinst_eventos")
      .insert(linha)
      .select("id")
      .single();
    expect(error).toBeNull();
    eventoId = (data as { id: string }).id;
    const vinculo = await sessao("admin")
      .from("apoinst_eventos_turmas")
      .insert({ evento_id: eventoId, turma_id: turmaId })
      .select("id");
    expect(vinculo.error).toBeNull();
  });
  it("a visualização lê o catálogo; o lançamento vinculado aparece na view de execução", async () => {
    const { data } = await sessao("visualizacao")
      .from("apoinst_eventos")
      .select("id")
      .eq("id", eventoId);
    expect(data?.length).toBe(1);
    const { data: ativ } = await servico
      .from("atividades_nao_letivas")
      .select("id")
      .eq("turma_id", turmaId)
      .limit(1)
      .single();
    /* o UPDATE direto é recusado pela guarda da publicação (lançamento salvo, D-12); o vínculo vai pela RPC */
    const direto = await sessao("admin")
      .from("atividades_nao_letivas")
      .update({ apoinst_evento_id: eventoId })
      .eq("id", (ativ as { id: string }).id)
      .select("id");
    expect(direto.error?.hint).toBe("lancamento_salvo_so_pelo_salvar");
    const negado = await sessao("operador").rpc("vincular_apoinst_ao_evento", {
      p_atividade_id: (ativ as { id: string }).id,
      p_evento_id: eventoId,
    });
    expect(negado.error?.code).toBe("42501");
    const r = await sessao("admin").rpc("vincular_apoinst_ao_evento", {
      p_atividade_id: (ativ as { id: string }).id,
      p_evento_id: eventoId,
    });
    expect(r.error).toBeNull();
    const { data: exec } = await sessao("admin")
      .from("vw_apoinst_eventos_execucao")
      .select("*")
      .eq("evento_id", eventoId);
    expect(exec?.length).toBe(1);
    expect((exec?.[0] as { lancamentos: number }).lancamentos).toBe(1);
  });
});

describe("D-E22 · a RC-6 emendada: o operador edita o currículo em uso (o caso que discrimina)", () => {
  it("antes, 42501 curriculo_em_uso; agora grava, e a trilha ganha a linha sem justificativa", async () => {
    const { data, error } = await sessao("operador")
      .from("disciplinas")
      .update({ carga_horaria_tempos: 24 })
      .eq("id", disciplinaId)
      .select("id");
    expect(error).toBeNull();
    expect(data?.length).toBe(1);
    const { data: trilha } = await servico
      .from("correcoes_de_curriculo")
      .select("acao, justificativa")
      .eq("registro_id", disciplinaId);
    expect(trilha?.length).toBeGreaterThanOrEqual(1);
    expect((trilha?.[0] as { justificativa: string | null }).justificativa).toBeNull();
  });
  it("a visualização continua sem editar (a policy de disciplinas.editar)", async () => {
    const { data } = await sessao("visualizacao")
      .from("disciplinas")
      .update({ carga_horaria_tempos: 30 })
      .eq("id", disciplinaId)
      .select("id");
    expect(data?.length ?? 0).toBe(0);
  });
});

describe("D-E21 · excluir turma com registros", () => {
  it("o operador e o encarregado recebem 42501", async () => {
    for (const c of ["operador", "encarregado"] as const) {
      const r = await sessao(c).rpc("excluir_turma_com_registros", {
        p_turma_id: turmaComRegistroId,
        p_codigo_confirmacao: turmaComRegistroCodigo,
      });
      expect(r.error?.code, c).toBe("42501");
    }
  });
  it("o admin vê as contagens, exclui com o código certo, e o rastro fica com as contagens", async () => {
    const contagens = await sessao("admin").rpc("contagens_da_turma", {
      p_turma_id: turmaComRegistroId,
    });
    expect(contagens.error).toBeNull();
    expect((contagens.data as { eventos_do_dsa: number }).eventos_do_dsa).toBe(1);
    const errado = await sessao("admin").rpc("excluir_turma_com_registros", {
      p_turma_id: turmaComRegistroId,
      p_codigo_confirmacao: "X",
    });
    expect(errado.error?.code).toBe("22023");
    const r = await sessao("admin").rpc("excluir_turma_com_registros", {
      p_turma_id: turmaComRegistroId,
      p_codigo_confirmacao: turmaComRegistroCodigo,
    });
    expect(r.error).toBeNull();
    const { data: sumiu } = await servico.from("turmas").select("id").eq("id", turmaComRegistroId);
    expect(sumiu?.length).toBe(0);
    const { data: rastro } = await servico
      .from("exclusoes_registradas")
      .select("retrato")
      .eq("registro_id", turmaComRegistroId)
      .single();
    const retrato = (
      rastro as {
        retrato: { modo: string; contagens: { eventos_do_dsa: number; atividades: number } };
      }
    ).retrato;
    expect(retrato.modo).toBe("com_registros");
    expect(retrato.contagens.eventos_do_dsa).toBe(1);
    expect(retrato.contagens.atividades).toBe(1);
  });
});
