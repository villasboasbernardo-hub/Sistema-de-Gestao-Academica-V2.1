/**
 * Spec 023 (Bloco 8) — quem pode o quê no calendário, com SESSÃO REAL (DoD 4, SC-003).
 *
 * - `feriados` e `feriado_turma`: grava quem tem `calendario.criar`/`editar` (Admin e Encarregado); o Operador é recusado
 *   pelo banco — `42501` no insert (linha COMPLETA, para a recusa não ser de coluna obrigatória) e 0 linhas no update
 *   (a RLS nega em silêncio, gotcha 4), com o banco conferido.
 * - A leitura é ampla: a grade e o saldo de toda turma dependem dela.
 * - Ninguém apaga: `authenticated` não tem DELETE, e a linha continua no banco.
 *
 * ⚠️ Regra 9.1: curso não se apaga — reaproveitado. Contas, linhas do calendário e a turma saem no começo e no fim.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { chaveLocal } from "./chaves-locais";

const URL_SUPABASE = chaveLocal("API_URL", "SUPABASE_URL_TESTE");
const CHAVE_ANON = chaveLocal("PUBLISHABLE_KEY", "SUPABASE_ANON_KEY_TESTE");
const CHAVE_SERVICO = chaveLocal("SECRET_KEY", "SUPABASE_SERVICE_ROLE_KEY_TESTE");

const DOMINIO = "ciaara.testeb8";
const SENHA = "senha-de-teste-com-12+";
const SIGLA = "B8-CUR";
const PREFIXO = "Prova B8";

const servico = createClient(URL_SUPABASE, CHAVE_SERVICO, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const CONTAS = {
  encarregado: "encarregado_administracao_academica",
  operador: "operador",
  ajudante: "ajudante_administracao_academica",
  visualizacao: "visualizacao",
  orientacao: "encarregado_orientacao_pedagogica",
} as const;
type Conta = keyof typeof CONTAS;

const sessoes = new Map<Conta, SupabaseClient>();
const sessao = (c: Conta) => sessoes.get(c)!;
const email = (c: Conta) => `b8-${c}@${DOMINIO}`;
let CURSO_ID = "";
let TURMA_ID = "";
let TIPO_LA = "";
let TIPO_FR = "";

function conferir(o: string, error: { message: string } | null): void {
  if (error) throw new Error(`${o}: ${error.message}`);
}

async function limpar(): Promise<void> {
  const { data: feriados } = await servico
    .from("feriados")
    .select("id")
    .like("descricao", `${PREFIXO}%`);
  const ids = (feriados ?? []).map((f) => f.id as string);
  if (ids.length > 0) {
    // ⚠️ Pela chave de serviço: pela sessão não sairia (não há DELETE para `authenticated` — um caso abaixo prova).
    await servico.from("feriado_turma").delete().in("feriado_id", ids);
    await servico.from("feriados").delete().in("id", ids);
  }
  conferir(
    "paradas",
    (await servico.from("dias_parados").delete().like("motivo", `${PREFIXO}%`)).error,
  );
  conferir(
    "reservas",
    (await servico.from("atividades_nao_letivas").delete().like("codigo", "B8-TR-%")).error,
  );
  if (CURSO_ID) await servico.from("turmas").delete().eq("curso_id", CURSO_ID);
  conferir("usuarios", (await servico.from("usuarios").delete().like("codigo", "USR-B8-%")).error);
  for (let pagina = 1; pagina <= 20; pagina += 1) {
    const { data, error } = await servico.auth.admin.listUsers({ page: pagina, perPage: 200 });
    if (error || !data.users.length) break;
    for (const u of data.users) {
      if ((u.email ?? "").endsWith(`@${DOMINIO}`))
        await servico.auth.admin.deleteUser(u.id).catch(() => undefined);
    }
    if (data.users.length < 200) break;
  }
}

async function criarConta(c: Conta): Promise<void> {
  const { data, error } = await servico.auth.admin.createUser({
    email: email(c),
    password: SENHA,
    email_confirm: true,
  });
  conferir(`conta ${c}`, error);
  conferir(
    `cadastro ${c}`,
    (
      await servico.from("usuarios").insert({
        codigo: `USR-B8-${c.toUpperCase()}`,
        auth_user_id: data.user!.id,
        email: email(c),
        nome: `Prova B8 ${c}`,
        perfil: CONTAS[c],
        escopo_curso: "geral",
      })
    ).error,
  );
  const cliente = createClient(URL_SUPABASE, CHAVE_ANON, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  conferir(
    `login ${c}`,
    (await cliente.auth.signInWithPassword({ email: email(c), password: SENHA })).error,
  );
  sessoes.set(c, cliente);
}

beforeAll(async () => {
  const { data: existe } = await servico
    .from("cursos")
    .select("id")
    .eq("codigo", SIGLA)
    .maybeSingle();
  if (existe) CURSO_ID = (existe as { id: string }).id;
  else {
    const { data, error } = await servico.rpc(
      "criar_curso_com_regime" as never,
      {
        p_curso: {
          codigo: SIGLA,
          nome_curso: "Curso do Bloco 8",
          classificacao: "especial",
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
      } as never,
    );
    conferir("curso", error);
    CURSO_ID = (data as unknown as { id: string }).id;
  }
  await limpar();
  const { data: turma, error: erroTurma } = await servico
    .from("turmas")
    .insert({
      curso_id: CURSO_ID,
      turma: "T1",
      ano_letivo: 2046,
      status: "ativa",
      modalidade: "presencial",
      data_inicio: "2046-03-02",
      data_termino: "2046-06-30",
    } as never)
    .select("id")
    .single();
  conferir("turma", erroTurma);
  TURMA_ID = (turma as { id: string }).id;
  const tipo = async (valor: string) => {
    const { data } = await servico
      .from("config_listas")
      .select("id")
      .eq("lista", "tipos_parada")
      .eq("valor", valor)
      .single();
    return (data as { id: string }).id;
  };
  TIPO_LA = await tipo("LA");
  TIPO_FR = await tipo("FR");
  for (const c of Object.keys(CONTAS) as Conta[]) await criarConta(c);
}, 120_000);

afterAll(limpar);

const linhaCompleta = (nome: string) => ({
  id: crypto.randomUUID(),
  ano: 2046,
  data: "2046-04-15",
  descricao: `${PREFIXO} ${nome}`,
  impacto: "dia_inteiro",
  tipo_parada_id: TIPO_LA,
});

async function feriadoDoServico(nome: string): Promise<string> {
  const linha = linhaCompleta(nome);
  conferir("feriado", (await servico.from("feriados").insert(linha as never)).error);
  return linha.id;
}

describe("SC-003 · o calendário é de quem tem permissão de calendário", () => {
  it("o Operador NÃO cadastra feriado no calendário (42501, linha completa)", async () => {
    const { error } = await sessao("operador")
      .from("feriados")
      .insert({ ...linhaCompleta("operador"), tipo_parada_id: TIPO_FR } as never);
    expect(error?.code).toBe("42501");
  });

  it("controle positivo: o Encarregado cadastra, com o tipo", async () => {
    const linha = linhaCompleta("encarregado");
    const { error } = await sessao("encarregado")
      .from("feriados")
      .insert(linha as never);
    expect(error).toBeNull();
    const { data } = await servico
      .from("feriados")
      .select("tipo_parada_id, codigo")
      .eq("id", linha.id)
      .single();
    expect((data as { tipo_parada_id: string }).tipo_parada_id).toBe(TIPO_LA);
    expect((data as { codigo: string }).codigo).toMatch(/^FER-\d{6}$/);
  });

  it("o Operador NÃO escolhe turma para uma linha (42501, linha completa)", async () => {
    const feriadoId = await feriadoDoServico("turma do operador");
    const { error } = await sessao("operador")
      .from("feriado_turma")
      .insert({ feriado_id: feriadoId, turma_id: TURMA_ID } as never);
    expect(error?.code).toBe("42501");
    const { count } = await servico
      .from("feriado_turma")
      .select("id", { count: "exact", head: true })
      .eq("feriado_id", feriadoId);
    expect(count).toBe(0);
  });

  it("o caso que discrimina: o Encarregado escolhe a turma, e a Visualização LÊ a ligação", async () => {
    const feriadoId = await feriadoDoServico("turma do encarregado");
    const { error } = await sessao("encarregado")
      .from("feriado_turma")
      .insert({ feriado_id: feriadoId, turma_id: TURMA_ID } as never);
    expect(error).toBeNull();
    const { data } = await sessao("visualizacao")
      .from("feriado_turma")
      .select("turma_id, status")
      .eq("feriado_id", feriadoId);
    expect(data).toEqual([{ turma_id: TURMA_ID, status: "ativo" }]);
  });

  it("o Operador NÃO inativa a linha: 0 linhas, e o banco continua ativo (gotcha 4)", async () => {
    const feriadoId = await feriadoDoServico("inativar pelo operador");
    const { data, error } = await sessao("operador")
      .from("feriados")
      .update({ status: "inativo" } as never)
      .eq("id", feriadoId)
      .select("id");
    expect(error).toBeNull();
    expect(data).toHaveLength(0);
    const { data: noBanco } = await servico
      .from("feriados")
      .select("status")
      .eq("id", feriadoId)
      .single();
    expect((noBanco as { status: string }).status).toBe("ativo");
  });

  it("controle positivo: o Encarregado inativa, e a linha fica (nada é apagado)", async () => {
    const feriadoId = await feriadoDoServico("inativar pelo encarregado");
    const { data } = await sessao("encarregado")
      .from("feriados")
      .update({ status: "inativo" } as never)
      .eq("id", feriadoId)
      .select("id");
    expect(data).toHaveLength(1);
    const { data: noBanco } = await servico
      .from("feriados")
      .select("status")
      .eq("id", feriadoId)
      .single();
    expect((noBanco as { status: string }).status).toBe("inativo");
  });

  it("regra 4: nem o Encarregado apaga a ligação — ela continua no banco", async () => {
    const feriadoId = await feriadoDoServico("apagar ligacao");
    conferir(
      "ligação",
      (
        await servico
          .from("feriado_turma")
          .insert({ feriado_id: feriadoId, turma_id: TURMA_ID } as never)
      ).error,
    );
    const { error } = await sessao("encarregado")
      .from("feriado_turma")
      .delete()
      .eq("feriado_id", feriadoId);
    expect(error?.code).toBe("42501");
    const { count } = await servico
      .from("feriado_turma")
      .select("id", { count: "exact", head: true })
      .eq("feriado_id", feriadoId);
    expect(count).toBe(1);
  });
});

/**
 * Spec 040 (Bloco 24, item 3) — a aba Calendário aparece para Operador e Ajudante. O que o BANCO deixa: a parada da turma que
 * alcançam, gravar e desfazer. O que recusa: a de todas as turmas e a linha do calendário. Nenhuma policy mudou.
 */
describe.each(["operador", "ajudante"] as const)(
  "specs 040 e 044 · %s: a parada da turma e a de todas",
  (conta) => {
    const parada = (turma_id: string | null, qual: string, parte = false) => ({
      id: crypto.randomUUID(),
      turma_id,
      data: "2046-04-16",
      ta_inicial: parte ? 6 : null,
      tempos: parte ? 3 : null,
      tipo_parada_id: TIPO_LA,
      motivo: `${PREFIXO} ${conta} ${qual}`,
      prevista: true,
    });

    it("para o dia da turma, inteiro e em parte, lê e desfaz — a linha fica inativa", async () => {
      const linhas = [parada(TURMA_ID, "inteiro"), parada(TURMA_ID, "parte", true)];
      const { error } = await sessao(conta)
        .from("dias_parados")
        .insert(linhas as never);
      expect(error).toBeNull();
      const ids = linhas.map((l) => l.id);
      const { data: lidas } = await sessao(conta).from("dias_parados").select("id").in("id", ids);
      expect(lidas).toHaveLength(2);
      const { data: desfeitas, error: erroAoDesfazer } = await sessao(conta)
        .from("dias_parados")
        .update({ status: "inativo" } as never)
        .in("id", ids)
        .select("id");
      expect(erroAoDesfazer).toBeNull();
      expect(desfeitas).toHaveLength(2);
      const { data: noBanco } = await servico.from("dias_parados").select("status").in("id", ids);
      expect((noBanco ?? []).map((l) => (l as { status: string }).status)).toEqual([
        "inativo",
        "inativo",
      ]);
    });

    /* Spec 044, item 2 (responde à PEND-040-5): a partir daqui, a licença de TODAS as turmas. */
    const licencaInteira = (qual: string, tipo = TIPO_LA) => ({
      ...linhaCompleta(`${conta} ${qual}`),
      tipo_parada_id: tipo,
    });
    const desfazer = (p_destino: string, p_codigo: string) =>
      sessao(conta).rpc("desfazer_licenca_de_todas", { p_destino, p_codigo });
    const noBanco = async (tabela: string, id: string) => {
      const { data, error } = await servico
        .from(tabela)
        .select("codigo, status")
        .eq("id", id)
        .single();
      conferir(tabela, error);
      return data as { codigo: string; status: string };
    };

    it("para TODAS as turmas, o dia inteiro e parte dele, e desfaz as duas (spec 044)", async () => {
      const parte = parada(null, "todas", true);
      const inteira = licencaInteira("todas, dia inteiro");
      const a = await sessao(conta)
        .from("dias_parados")
        .insert(parte as never);
      expect(a.error).toBeNull();
      const b = await sessao(conta)
        .from("feriados")
        .insert(inteira as never);
      expect(b.error).toBeNull();
      for (const [destino, tabela, id] of [
        ["dia_parado", "dias_parados", parte.id],
        ["feriado", "feriados", inteira.id],
      ] as const) {
        expect((await desfazer(destino, (await noBanco(tabela, id)).codigo)).error).toBeNull();
        expect((await noBanco(tabela, id)).status).toBe("inativo");
      }
    });

    it("para todas com Tempo Reserva, e desfaz; outra atividade bloqueante de todas, não", async () => {
      const reserva = {
        id: crypto.randomUUID(),
        codigo: `B8-TR-${crypto.randomUUID().slice(0, 8)}`,
        categoria_normativa: "TR",
        subtipo: "Tempo Reserva",
        escopo: "global",
        turma_id: null,
        data: "2046-04-17",
        ta_inicial: 1,
        tempos_consumidos: 8,
        descricao: `${PREFIXO} ${conta} TR de todas`,
        bloqueia_aula: true,
        tipo_parada_id: TIPO_LA,
      };
      const { error } = await sessao(conta)
        .from("atividades_nao_letivas")
        .insert(reserva as never);
      expect(error).toBeNull();
      expect((await desfazer("atividade", reserva.codigo)).error).toBeNull();
      expect((await noBanco("atividades_nao_letivas", reserva.id)).status).toBe("inativo");
      const outra = await sessao(conta)
        .from("atividades_nao_letivas")
        .insert({
          ...reserva,
          id: crypto.randomUUID(),
          codigo: `${reserva.codigo}-B`,
          tipo_parada_id: null,
        } as never);
      expect(outra.error?.code).toBe(conta === "ajudante" ? "23514" : "42501");
    });

    /* Desde 17/12/2026 (Bernardo Villas Boas) o Ajudante pode no calendário o que o Encarregado pode; o Operador, não. */
    it("o resto do calendário: o Operador recebe 42501 em feriado, linha informativa e sem tipo; o Ajudante cadastra", async () => {
      for (const linha of [
        licencaInteira("feriado", TIPO_FR),
        { ...licencaInteira("informativa"), impacto: "informativo" },
        { ...licencaInteira("sem tipo"), tipo_parada_id: null },
      ]) {
        const { error } = await sessao(conta)
          .from("feriados")
          .insert(linha as never);
        expect(error?.code, linha.descricao).toBe(conta === "ajudante" ? undefined : "42501");
      }
    });

    it("desfaz a licença que OUTRA pessoa parou, e só quem edita o calendário muda a data por UPDATE", async () => {
      const id = await feriadoDoServico(`${conta} licença do serviço`);
      const { data } = await sessao(conta)
        .from("feriados")
        .update({ data: "2046-05-02" } as never)
        .eq("id", id)
        .select("id");
      expect(data ?? []).toHaveLength(conta === "ajudante" ? 1 : 0);
      expect((await desfazer("feriado", (await noBanco("feriados", id)).codigo)).error).toBeNull();
      expect((await noBanco("feriados", id)).status).toBe("inativo");
    });

    it("NÃO desfaz feriado nem linha de turmas escolhidas (P0002), e elas continuam ativas", async () => {
      const feriado = { ...linhaCompleta(`${conta} FR`), tipo_parada_id: TIPO_FR };
      conferir("feriado", (await servico.from("feriados").insert(feriado as never)).error);
      const restrita = await feriadoDoServico(`${conta} de uma turma`);
      conferir(
        "ligação",
        (
          await servico
            .from("feriado_turma")
            .insert({ feriado_id: restrita, turma_id: TURMA_ID } as never)
        ).error,
      );
      for (const id of [feriado.id, restrita]) {
        const linha = await noBanco("feriados", id);
        expect((await desfazer("feriado", linha.codigo)).error?.code).toBe("P0002");
        expect((await noBanco("feriados", id)).status).toBe("ativo");
      }
    });
  },
);

describe("spec 044 · quem não ganhou a licença de todas as turmas", () => {
  it.each(["visualizacao", "orientacao"] as const)(
    "%s: 42501 ao parar e ao desfazer, e a linha continua ativa",
    async (conta) => {
      const { error } = await sessao(conta)
        .from("feriados")
        .insert(linhaCompleta(`${conta} todas`) as never);
      expect(error?.code).toBe("42501");
      const id = await feriadoDoServico(`${conta} intocada`);
      const { data } = await servico.from("feriados").select("codigo").eq("id", id).single();
      const r = await sessao(conta).rpc("desfazer_licenca_de_todas", {
        p_destino: "feriado",
        p_codigo: (data as { codigo: string }).codigo,
      });
      expect(r.error?.code).toBe("42501");
    },
  );
});
