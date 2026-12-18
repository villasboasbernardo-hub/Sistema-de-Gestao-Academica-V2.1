/**
 * Spec 014 · `FR-024` a `FR-025.1`, `FR-028.1`, `FR-065` — quem lança dia parado, atividade global
 * bloqueante e limite do currículo, provado com SESSÃO AUTENTICADA (DoD 4: permissão não mora em pgTAP).
 *
 * ⚠️ O CASO QUE DISCRIMINA (DoD 8) É O AJUDANTE: ele tem `atividades_globais.criar` e NÃO tem
 * `calendario.criar` (medido na matriz `perfil_permissao` em 14/10/2026). Ele cria a AEC global — o
 * controle positivo — e recebe `42501` no dia parado global e no TR global com `bloqueia_aula`, que
 * passaram a pedir `calendario.criar` na E-1/E-2. Antes delas, o TR global bloqueante não existia como
 * coluna, e o dia parado não existia como tabela: a suíte reprova na `main` pela ausência.
 *
 * ⚠️ A recusa é conferida pelo CÓDIGO `42501`, com a linha completa (o `23514` de um CHECK passaria pelo
 * motivo errado), e o `UPDATE` recusado volta VAZIO com o valor intacto no banco (gotcha 4).
 *
 * ⚠️ Nenhuma conta é `admin` (gotcha 8). Identificadores gerados, nunca fixos (regra 9.1).
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { chaveLocal } from "./chaves-locais";

const URL_SUPABASE = chaveLocal("API_URL", "SUPABASE_URL_TESTE");
const CHAVE_ANON = chaveLocal("PUBLISHABLE_KEY", "SUPABASE_ANON_KEY_TESTE");
const CHAVE_SERVICO = chaveLocal("SECRET_KEY", "SUPABASE_SERVICE_ROLE_KEY_TESTE");

const DOMINIO = "ciaara.testeaav";
const SENHA = "senha-de-teste-com-12+";
const SELO = Date.now().toString(36).toUpperCase().slice(-5);
const MARCA = "semeado pela suite de atividades e avaliacoes";

const servico = createClient(URL_SUPABASE, CHAVE_SERVICO, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const PAPEIS = [
  "operador",
  "ajudante_administracao_academica",
  "encarregado_administracao_academica",
] as const;
type Papel = (typeof PAPEIS)[number];
const ESCOPO: Record<Papel, string> = {
  operador: "regular",
  ajudante_administracao_academica: "geral",
  encarregado_administracao_academica: "geral",
};

const sessoes = new Map<Papel, SupabaseClient>();
const sessao = (p: Papel) => sessoes.get(p)!;
const email = (p: Papel) => `aav-${p}@${DOMINIO}`;

let cursoRegularId = "";
let cursoExpeditoId = "";
let turmaRegularId = "";
let turmaExpeditaId = "";
let paradaLaId = "";
let tipoAecId = "";
let tipoTrId = "";
/**
 * Spec 021 (Bloco 6): a disciplina do bloco do ARBITRADO mora num curso próprio, SEM turma. O curso regular da amostra
 * ganha dia parado (lançamento) nos casos acima, e a versão do currículo seguida por turma com lançamento trava a
 * escrita do currículo (RF-HOR-05) — a recusa chegaria antes da permissão, e o bloco deixaria de medir permissão.
 */
let disciplinaDoArbitradoId = "";
let cursoDoArbitradoId = "";
let instrumentoPmId = "";
const DIA = "2026-04-08";

async function criarConta(p: Papel): Promise<void> {
  const { data, error } = await servico.auth.admin.createUser({
    email: email(p),
    password: SENHA,
    email_confirm: true,
  });
  if (error) throw new Error(`conta ${p}: ${error.message}`);
  const { error: e2 } = await servico.from("usuarios").insert({
    codigo: `USR-AAV-${p}`,
    auth_user_id: data.user.id,
    email: email(p),
    nome: `Prova AAV ${p}`,
    perfil: p,
    escopo_curso: ESCOPO[p],
  });
  if (e2) throw new Error(`cadastro ${p}: ${e2.message}`);
  const cliente = createClient(URL_SUPABASE, CHAVE_ANON, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error: e3 } = await cliente.auth.signInWithPassword({ email: email(p), password: SENHA });
  if (e3) throw new Error(`login ${p}: ${e3.message}`);
  sessoes.set(p, cliente);
}

async function curso(sigla: string, classificacao: string): Promise<string> {
  const { data: existente } = await servico
    .from("cursos")
    .select("id")
    .eq("codigo", sigla)
    .maybeSingle();
  if (existente) return (existente as { id: string }).id;
  const { data, error } = await servico
    .rpc(
      "criar_curso_com_regime" as never,
      {
        p_curso: {
          codigo: sigla,
          nome_curso: `Curso ${sigla}`,
          classificacao,
          modalidade: "presencial",
          duracao_dias: 20,
        },
        p_regime: {
          regime_tempos: 8,
          ta_duracao_min: 45,
          intervalo_manha_min: 5,
          intervalo_tarde_min: 5,
          hora_inicio_manha: "07:50",
          hora_inicio_tarde: "13:05",
          vigente_de: "2020-01-01",
        },
      } as never,
    )
    .single();
  if (error) throw new Error(`curso ${sigla}: ${error.message}`);
  return (data as { id: string }).id;
}

async function turma(cursoId: string): Promise<string> {
  const { data, error } = await servico
    .from("turmas")
    .insert({
      curso_id: cursoId,
      turma: "T1",
      ano_letivo: 2026,
      status: "ativa",
      modalidade: "presencial",
      data_inicio: "2026-03-02",
      data_termino: "2026-06-30",
    })
    .select("id")
    .single();
  if (error) throw new Error(`turma: ${error.message}`);
  return (data as { id: string }).id;
}

async function idDaLista(lista: string, valor: string, metadados: object | null): Promise<string> {
  const { data } = await servico
    .from("config_listas")
    .select("id")
    .eq("lista", lista)
    .eq("valor", valor)
    .maybeSingle();
  if (data) return (data as { id: string }).id;
  const { data: novo, error } = await servico
    .from("config_listas")
    .insert({ lista, valor, rotulo_exibicao: valor, metadados: metadados ?? {}, observacao: MARCA })
    .select("id")
    .single();
  if (error) throw new Error(`lista ${lista}/${valor}: ${error.message}`);
  return (novo as { id: string }).id;
}

async function limpar(): Promise<void> {
  for (let pagina = 1; pagina <= 20; pagina += 1) {
    const { data, error } = await servico.auth.admin.listUsers({ page: pagina, perPage: 200 });
    if (error || !data.users.length) break;
    for (const u of data.users) {
      if ((u.email ?? "").endsWith(`@${DOMINIO}`))
        await servico.auth.admin.deleteUser(u.id).catch(() => undefined);
    }
    if (data.users.length < 200) break;
  }
  await servico.from("usuarios").delete().like("codigo", "USR-AAV-%");
  await servico.from("avaliacoes_curriculo").delete().like("fonte_arquivo", "aav-%");
  await servico.from("avaliacoes_curriculo").delete().like("ues_abordadas", "AAV%");
  await servico.from("disciplinas").delete().like("codigo", "AAV-DIS-%");
  const { data: turmas } = await servico.from("turmas").select("id").like("codigo", "AAV-%");
  for (const t of turmas ?? []) {
    const id = (t as { id: string }).id;
    await servico.from("atividades_nao_letivas").delete().eq("turma_id", id);
    await servico.from("dias_parados").delete().eq("turma_id", id);
    await servico.from("previstos_proens_turma").delete().eq("turma_id", id);
    await servico.from("turmas").delete().eq("id", id);
  }
  await servico.from("atividades_nao_letivas").delete().like("codigo", "AAV-%");
  await servico.from("dias_parados").delete().like("motivo", "AAV %");
  await servico.from("limites_curriculo").delete().like("fonte_arquivo", "aav-%");
  await servico.from("config_listas").delete().eq("observacao", MARCA);
}

/** A linha completa de uma atividade — o negativo manda tudo, para que só a RLS possa recusar. */
function atividade(codigo: string, turmaId: string | null, extra: Record<string, unknown> = {}) {
  return {
    codigo,
    categoria_normativa: "AEC",
    escopo: turmaId ? "turma" : "global",
    turma_id: turmaId,
    data: DIA,
    descricao: `AAV ${codigo}`,
    tipo_atividade_id: tipoAecId,
    tempos_consumidos: 2,
    ta_inicial: 1,
    ...extra,
  };
}

function paradaGlobal(motivo: string) {
  return {
    turma_id: null,
    data: DIA,
    ta_inicial: 1,
    tempos: 2,
    tipo_parada_id: paradaLaId,
    motivo,
    prevista: false,
  };
}

beforeAll(async () => {
  await limpar();
  cursoRegularId = await curso("AAV-REG", "regular");
  cursoExpeditoId = await curso("AAV-EXP", "expedito");
  turmaRegularId = await turma(cursoRegularId);
  turmaExpeditaId = await turma(cursoExpeditoId);
  paradaLaId = await idDaLista("tipos_parada", "LA", { pode_global: true, aceita_tr: true });
  tipoAecId = await idDaLista("tipos_atividade", "AAV Palestra", { categoria: "AEC" });
  tipoTrId = await idDaLista("tipos_atividade", "AAV Tempo Reserva", { categoria: "TR" });
  instrumentoPmId = await idDaLista("instrumentos_avaliacao", "PM", { natureza: "prova" });
  cursoDoArbitradoId = await curso("AAV-AVC", "regular");
  const { data: disAvc, error: eDisAvc } = await servico
    .from("disciplinas")
    .insert({
      codigo: `AAV-DIS-AVC-${SELO}`,
      curso_id: cursoDoArbitradoId,
      cod_disciplina: `AAVC${SELO}`,
      nome_disciplina: "Disciplina AAV do arbitrado",
      carga_horaria_tempos: 40,
    })
    .select("id")
    .single();
  if (eDisAvc) throw new Error(`disciplina do arbitrado: ${eDisAvc.message}`);
  disciplinaDoArbitradoId = (disAvc as { id: string }).id;
  for (const p of PAPEIS) await criarConta(p);
}, 120_000);

afterAll(async () => {
  await limpar();
}, 120_000);

describe("dias parados (FR-024, FR-028.1)", () => {
  it("o Operador cria o dia parado da turma do seu alcance (controle positivo)", async () => {
    const { error } = await sessao("operador").from("dias_parados").insert({
      turma_id: turmaRegularId,
      data: DIA,
      ta_inicial: 3,
      tempos: 2,
      tipo_parada_id: paradaLaId,
      motivo: "AAV parada da turma",
      prevista: true,
    });
    expect(error).toBeNull();
  });

  it("o Operador recebe 42501 no dia parado da turma FORA do seu alcance", async () => {
    const { error } = await sessao("operador").from("dias_parados").insert({
      turma_id: turmaExpeditaId,
      data: DIA,
      ta_inicial: 3,
      tempos: 2,
      tipo_parada_id: paradaLaId,
      motivo: "AAV parada alheia",
      prevista: true,
    });
    expect(error?.code).toBe("42501");
  });

  it.each(["operador", "ajudante_administracao_academica"] as const)(
    "%s para o dia de TODAS as turmas — não tem calendario.criar (spec 044, item 2: o veredito virou)",
    async (perfil) => {
      const { error } = await sessao(perfil)
        .from("dias_parados")
        .insert(paradaGlobal(`AAV global do ${perfil}`));
      expect(error).toBeNull();
    },
  );

  it("o Encarregado cria o dia parado GLOBAL (controle positivo)", async () => {
    const { error } = await sessao("encarregado_administracao_academica")
      .from("dias_parados")
      .insert(paradaGlobal("AAV global do encarregado"));
    expect(error).toBeNull();
  });

  it("o UPDATE direto do global é de quem edita o calendário: o do Operador volta vazio (ele desfaz pela função)", async () => {
    const { data: linha } = await servico
      .from("dias_parados")
      .select("id")
      .eq("motivo", "AAV global do encarregado")
      .single();
    const id = (linha as { id: string }).id;
    const { data } = await sessao("operador")
      .from("dias_parados")
      .update({ status: "inativo" })
      .eq("id", id)
      .select("id");
    expect(data ?? []).toHaveLength(0);
    const { data: depois } = await servico
      .from("dias_parados")
      .select("status")
      .eq("id", id)
      .single();
    expect((depois as { status: string }).status).toBe("ativo");

    const { data: desfeito, error } = await sessao("encarregado_administracao_academica")
      .from("dias_parados")
      .update({ status: "inativo" })
      .eq("id", id)
      .select("id");
    expect(error).toBeNull();
    expect(desfeito).toHaveLength(1);
  });
});

describe("atividade global bloqueante (FR-025.1, FR-065)", () => {
  it("o Ajudante cria a AEC global (controle positivo: tem atividades_globais.criar)", async () => {
    const { error } = await sessao("ajudante_administracao_academica")
      .from("atividades_nao_letivas")
      .insert(atividade(`AAV-AECG-${SELO}`, null));
    expect(error).toBeNull();
  });

  it("o Ajudante cria o TR global com bloqueia_aula e tipo de licença (spec 044: o veredito virou); sem o tipo, o banco recusa (23514: desde 17/12/2026 ele tem calendario.criar)", async () => {
    const { error } = await sessao("ajudante_administracao_academica")
      .from("atividades_nao_letivas")
      .insert(
        atividade(`AAV-TRG-AJ-${SELO}`, null, {
          categoria_normativa: "TR",
          tipo_atividade_id: tipoTrId,
          bloqueia_aula: true,
          tipo_parada_id: paradaLaId,
        }),
      );
    expect(error).toBeNull();
    const semTipo = await sessao("ajudante_administracao_academica")
      .from("atividades_nao_letivas")
      .insert(
        atividade(`AAV-TRG-AJ2-${SELO}`, null, {
          categoria_normativa: "TR",
          tipo_atividade_id: tipoTrId,
          bloqueia_aula: true,
        }),
      );
    expect(semTipo.error?.code).toBe("23514");
  });

  it("o Encarregado cria o TR global com bloqueia_aula (controle positivo)", async () => {
    const { error } = await sessao("encarregado_administracao_academica")
      .from("atividades_nao_letivas")
      .insert(
        atividade(`AAV-TRG-EN-${SELO}`, null, {
          categoria_normativa: "TR",
          tipo_atividade_id: tipoTrId,
          bloqueia_aula: true,
          tipo_parada_id: paradaLaId,
        }),
      );
    expect(error).toBeNull();
  });

  it("o Operador recebe 42501 em qualquer atividade global", async () => {
    const { error } = await sessao("operador")
      .from("atividades_nao_letivas")
      .insert(atividade(`AAV-AECG-OP-${SELO}`, null));
    expect(error?.code).toBe("42501");
  });
});

describe("limites do currículo (FR-001.1, R-11)", () => {
  it("o Operador recebe 42501 — não tem cursos.editar", async () => {
    const { error } = await sessao("operador").from("limites_curriculo").insert({
      curso_id: cursoRegularId,
      categoria: "AEC",
      tempos: 10,
      fonte_arquivo: "aav-op.pdf",
      fonte_pagina: 1,
    });
    expect(error?.code).toBe("42501");
  });

  /*
   * ⚠️ SPEC 021 (RC-6): o currículo deste curso é seguido por turma com lançamento, então ACRESCENTAR limite é correção
   *    — o trio a faz com justificativa. Até a correção do buraco da M4 (o porteiro rodava antes de o currículo ser
   *    preenchido na inserção só com `curso_id`), este caso passava sem ela: era o buraco, não a regra.
   */
  it("o Ajudante grava (controle positivo: tem cursos.editar), com a justificativa da RC-6", async () => {
    const { error } = await sessao("ajudante_administracao_academica")
      .from("limites_curriculo")
      .insert({
        curso_id: cursoRegularId,
        categoria: "AEC",
        tempos: 10,
        fonte_arquivo: "aav-aj.pdf",
        fonte_pagina: 1,
      })
      .setHeader(
        "x-justificativa-de-correcao",
        Buffer.from("Limite de AEC declarado no currículo.", "utf8").toString("base64"),
      );
    expect(error).toBeNull();
  });

  it("o Operador lê o limite do curso do seu alcance e não lê o do curso alheio", async () => {
    await servico.from("limites_curriculo").insert({
      curso_id: cursoExpeditoId,
      categoria: "TR",
      tempos: 4,
      fonte_arquivo: "aav-exp.pdf",
      fonte_pagina: 2,
    });
    const { data: proprio } = await sessao("operador")
      .from("limites_curriculo")
      .select("id")
      .eq("curso_id", cursoRegularId);
    const { data: alheio } = await sessao("operador")
      .from("limites_curriculo")
      .select("id")
      .eq("curso_id", cursoExpeditoId);
    expect((proprio ?? []).length).toBeGreaterThan(0);
    expect(alheio ?? []).toHaveLength(0);
  });
});

describe("previsto do PROENS por turma (FR-008.1, SC-018) — PR 1.1", () => {
  const linha = (turmaId: string, categoria: string, tempos: number) => ({
    turma_id: turmaId,
    categoria,
    tempos_previstos: tempos,
    origem_proens: "AAV PROENS de teste",
  });

  it("o Ajudante GRAVA o previsto — o caso que discrimina (não tem calendario.criar)", async () => {
    const { error } = await sessao("ajudante_administracao_academica")
      .from("previstos_proens_turma")
      .insert(linha(turmaRegularId, "TAD", 5));
    expect(error).toBeNull();
  });

  it("o Operador recebe 42501 no INSERT, com a linha completa", async () => {
    const { error } = await sessao("operador")
      .from("previstos_proens_turma")
      .insert(linha(turmaRegularId, "TR", 9));
    expect(error?.code).toBe("42501");
  });

  it("o UPDATE do Operador volta vazio e o valor fica; o Encarregado grava", async () => {
    const { data: antes } = await servico
      .from("previstos_proens_turma")
      .select("id, tempos_previstos")
      .eq("turma_id", turmaRegularId)
      .eq("categoria", "TAD")
      .eq("status", "ativo")
      .single();
    const id = (antes as { id: string }).id;
    const { data: nada } = await sessao("operador")
      .from("previstos_proens_turma")
      .update({ tempos_previstos: 99 })
      .eq("id", id)
      .select("id");
    expect(nada ?? []).toHaveLength(0);
    const { data: intacto } = await servico
      .from("previstos_proens_turma")
      .select("tempos_previstos")
      .eq("id", id)
      .single();
    expect((intacto as { tempos_previstos: number }).tempos_previstos).toBe(5);

    const { data: gravou, error } = await sessao("encarregado_administracao_academica")
      .from("previstos_proens_turma")
      .update({ tempos_previstos: 6 })
      .eq("id", id)
      .select("id");
    expect(error).toBeNull();
    expect(gravou).toHaveLength(1);
  });

  it("leitura por alcance: o Operador lê o da turma regular e não o da expedita", async () => {
    await servico.from("previstos_proens_turma").insert(linha(turmaExpeditaId, "TAD", 3));
    const { data: proprio } = await sessao("operador")
      .from("previstos_proens_turma")
      .select("id")
      .eq("turma_id", turmaRegularId);
    const { data: alheio } = await sessao("operador")
      .from("previstos_proens_turma")
      .select("id")
      .eq("turma_id", turmaExpeditaId);
    expect((proprio ?? []).length).toBeGreaterThan(0);
    expect(alheio ?? []).toHaveLength(0);
  });

  it("a trilha registra a alteração com o autor, e ninguém escreve nela direto", async () => {
    const { data: trilha } = await sessao("encarregado_administracao_academica")
      .from("previstos_proens_alteracoes")
      .select("tempos_antes, tempos_depois, autor_id")
      .eq("turma_id", turmaRegularId)
      .order("registrado_em");
    expect((trilha ?? []).map((t) => [t.tempos_antes, t.tempos_depois])).toEqual([
      [null, 5],
      [5, 6],
    ]);
    expect((trilha ?? []).every((t) => t.autor_id !== null)).toBe(true);

    const { error } = await sessao("encarregado_administracao_academica")
      .from("previstos_proens_alteracoes")
      .insert({
        previsto_id: crypto.randomUUID(),
        turma_id: turmaRegularId,
        categoria: "TAD",
        tempos_antes: 1,
        tempos_depois: 2,
      });
    expect(error?.code).toBe("42501");
  });

  it("reservas_proens ficou só de leitura: o Encarregado recebe 42501 no INSERT", async () => {
    const { error } = await sessao("encarregado_administracao_academica")
      .from("reservas_proens")
      .insert({
        codigo: `AAV-RES-${SELO}`,
        ano: 2026,
        curso_id: cursoRegularId,
        tipo_reserva: "TAD",
        tempos_reservados: 1,
      });
    expect(error?.code).toBe("42501");
  });
});

/**
 * Spec 014, PR 4 (T142; FR-031.7, FR-038, FR-039.1): o item de avaliação do currículo se escreve com a permissão
 * das UEs (`disciplinas.editar`), mas o ARBITRADO — tempo, quantidade e a UE decidida pela Divisão — só por
 * `avaliacoes_curriculo_arbitrado.editar` (Admin e Encarregado).
 * ⚠️ O CASO QUE DISCRIMINA (DoD 8) É O OPERADOR: ele JÁ tem `disciplinas.editar` (T133); sem o gatilho
 * `app.proteger_arbitrado()`, a policy deixaria ele arbitrar. O controle positivo é ele mudar `ues_abordadas`.
 */
describe("avaliações do currículo e o arbitrado (FR-031.7, T142)", () => {
  function item(extra: Record<string, unknown> = {}) {
    return {
      disciplina_id: disciplinaDoArbitradoId,
      curso_id: cursoDoArbitradoId,
      ordem: 1,
      instrumento_id: instrumentoPmId,
      numero: 1,
      origem_item: "curriculo",
      fonte_arquivo: `aav-${SELO}.pdf`,
      fonte_pagina: 1,
      ta_aplicacao: 2,
      origem_ta_aplicacao: "curriculo",
      ...extra,
    };
  }
  let itemId = "";

  it("o Operador cria o item de origem currículo (controle positivo da permissão das UEs)", async () => {
    const { error } = await sessao("operador").from("avaliacoes_curriculo").insert(item());
    expect(error).toBeNull();
    const { data } = await servico
      .from("avaliacoes_curriculo")
      .select("id")
      .eq("fonte_arquivo", `aav-${SELO}.pdf`)
      .single();
    itemId = (data as { id: string }).id;
  });

  it("o Operador recebe 42501 ao criar item ARBITRADO", async () => {
    const { error } = await sessao("operador")
      .from("avaliacoes_curriculo")
      .insert(
        item({
          numero: 2,
          origem_item: "arbitrado",
          fonte_arquivo: null,
          fonte_pagina: null,
          origem_ta_aplicacao: "arbitrado",
        }),
      );
    expect(error?.code).toBe("42501");
  });

  it("o Operador recebe 42501 ao mudar o tempo para arbitrado, e o valor fica intacto (o caso que discrimina)", async () => {
    const { error } = await sessao("operador")
      .from("avaliacoes_curriculo")
      .update({ ta_aplicacao: 5, origem_ta_aplicacao: "arbitrado" })
      .eq("id", itemId);
    expect(error?.code).toBe("42501");
    const { data } = await servico
      .from("avaliacoes_curriculo")
      .select("ta_aplicacao")
      .eq("id", itemId)
      .single();
    expect((data as { ta_aplicacao: number }).ta_aplicacao).toBe(2);
  });

  it("o Operador muda as UEs abordadas de um item de origem currículo (controle positivo)", async () => {
    const { error } = await sessao("operador")
      .from("avaliacoes_curriculo")
      .update({ ues_abordadas: "AAV UE 1 a 2" })
      .eq("id", itemId);
    expect(error).toBeNull();
  });

  it("o Encarregado arbitra o tempo (controle positivo)", async () => {
    const { error } = await sessao("encarregado_administracao_academica")
      .from("avaliacoes_curriculo")
      .update({ ta_vista: 1, origem_ta_vista: "arbitrado" })
      .eq("id", itemId);
    expect(error).toBeNull();
  });

  /*
   * D5.3 (condição de Bernardo Villas Boas, 14/10/2026): a trilha registra quem arbitrou, quando e o valor
   * anterior. As tentativas recusadas do Operador NÃO deixam linha (a transação desfaz o gatilho).
   */
  it("a trilha do arbitrado tem UMA linha — a do Encarregado —, com o valor anterior e o autor", async () => {
    const { data } = await sessao("encarregado_administracao_academica")
      .from("avaliacoes_curriculo_arbitragens")
      .select("operacao, antes, depois, autor_id, registrado_em")
      .eq("avaliacao_curriculo_id", itemId);
    const linhas = (data ?? []) as {
      operacao: string;
      antes: Record<string, unknown> | null;
      depois: Record<string, unknown>;
      autor_id: string | null;
      registrado_em: string | null;
    }[];
    expect(linhas).toHaveLength(1);
    expect(linhas[0]?.operacao).toBe("UPDATE");
    expect(linhas[0]?.antes?.["ta_vista"]).toBeNull();
    expect(linhas[0]?.antes?.["origem_ta_vista"]).toBeNull();
    expect(linhas[0]?.depois["ta_vista"]).toBe(1);
    expect(linhas[0]?.depois["origem_ta_vista"]).toBe("arbitrado");
    expect(linhas[0]?.autor_id).not.toBeNull();
    expect(linhas[0]?.registrado_em).not.toBeNull();
  });

  it("o Ajudante também arbitra (Bernardo Villas Boas, 17/12/2026: igual ao Encarregado)", async () => {
    const { error } = await sessao("ajudante_administracao_academica")
      .from("avaliacoes_curriculo")
      .update({ ta_vista: 2, origem_ta_vista: "arbitrado" })
      .eq("id", itemId);
    expect(error).toBeNull();
  });

  it("ninguém escreve na trilha do arbitrado direto: o Encarregado recebe 42501", async () => {
    const { error } = await sessao("encarregado_administracao_academica")
      .from("avaliacoes_curriculo_arbitragens")
      .insert({
        tabela: "avaliacoes_curriculo",
        registro_id: itemId,
        avaliacao_curriculo_id: itemId,
        curso_id: cursoRegularId,
        operacao: "INSERT",
        depois: {},
      });
    expect(error?.code).toBe("42501");
  });

  it("avaliacoes_planejadas ficou só de leitura: o Encarregado recebe 42501 no INSERT", async () => {
    const { error } = await sessao("encarregado_administracao_academica")
      .from("avaliacoes_planejadas")
      .insert({
        codigo: `AAV-AVP-${SELO}`,
        curso_id: cursoRegularId,
        nome_disciplina: "Disciplina AAV",
      });
    expect(error?.code).toBe("42501");
  });
});
