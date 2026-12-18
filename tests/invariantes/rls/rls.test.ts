/**
 * Suíte de RLS — TESTE NEGATIVO por perfil (BRIEF §7 item 4 · FR-058 · `RN-RBAC-02`).
 *
 * POR QUE ISTO NÃO É pgTAP. O pgTAP roda como dono do schema, e **sob privilégio de dono a
 * RLS não se aplica**. Um teste de RLS escrito lá passaria com a RLS desligada. Aqui cada
 * perfil recebe um **JWT de verdade**, obtido por autenticação real — foi exatamente rodar
 * assim que revelou o defeito do `GRANT` do schema `extensions`, que passa despercebido em
 * migration, semente e ETL e quebra todo cadastro de usuário real em produção.
 *
 * A REGRA: prova-se o que cada perfil **NÃO** pode. *"Testar que o Operador consegue ler a
 * turma dele não prova nada sobre segurança — uma policy `using (true)` passa nesse teste."*
 *
 * Porta os doze testes T-01 a T-12 de `docs/sql-referencia/05_rls_policies.sql`, Parte VI.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

// As chaves do stack LOCAL vêm do próprio CLI, nunca do versionamento nem do `.env.local`.
// O porquê está inteiro em `chaves-locais.ts`, que a suíte de política de senha também usa.
import { chaveLocal } from "./chaves-locais";

const URL_SUPABASE = chaveLocal("API_URL", "SUPABASE_URL_TESTE");
const CHAVE_ANON = chaveLocal("PUBLISHABLE_KEY", "SUPABASE_ANON_KEY_TESTE");
const CHAVE_SERVICO = chaveLocal("SECRET_KEY", "SUPABASE_SERVICE_ROLE_KEY_TESTE");

const SENHA = "senha-de-teste-com-12+";

/** Cliente de privilégio elevado — só para MONTAR o cenário. Nunca para asserção. */
const admin = createClient(URL_SUPABASE, CHAVE_SERVICO, {
  auth: { persistSession: false, autoRefreshToken: false },
});

/** Um curso regular e um expedito: é o recorte que o escopo do Operador precisa distinguir. */
let CURSO_REGULAR = "";
let CURSO_EXPEDITO = "";
const TURMA_REGULAR = "aaaa0000-0000-0000-0000-0000000a0001";
const TURMA_EXPEDITA = "aaaa0000-0000-0000-0000-0000000a0002";
// ⚠️ Disciplina e Unidade de Ensino de teste, no curso EXPEDITO. Existem por uma razao precisa:
// `registros_aula` tem a catraca `reg_aula_ue_so_nula_no_historico`, que exige UE em toda linha
// NOVA. Sem esta fixture, o insert do T-02 falha com `23514` — e o teste negativo passaria pelo
// motivo errado, medindo a catraca em vez do alcance. Foi o controle positivo que revelou isso.
const DISCIPLINA_EXPEDITA = "aaaa0000-0000-0000-0000-0000000d0001";
const UE_EXPEDITA = "aaaa0000-0000-0000-0000-0000000e0001";
// ⚠️ E um instrutor, porque `reg_aula_instrutor_obrigatorio` exige um em toda linha de categoria
// `aula`. Sao TRES catracas guardando `registros_aula` — UE, tempos e instrutor —, e cada uma
// delas faria o teste de escopo passar pelo motivo errado se a fixture nao a satisfizesse.
const INSTRUTOR_TESTE = "aaaa0000-0000-0000-0000-0000000f0001";

type Perfil =
  | "admin"
  | "operador"
  | "visualizacao"
  | "encarregado_curso"
  | "encarregado_administracao_academica"
  | "ajudante_administracao_academica"
  | "chefe_departamento_ensino"
  | "encarregado_orientacao_pedagogica"
  | "ajudante_orientacao_pedagogica";

const sessoes = new Map<Perfil, SupabaseClient>();

/** Autentica de verdade e devolve um cliente com JWT — não um cliente de serviço. */
async function autenticar(perfil: Perfil, email: string): Promise<SupabaseClient> {
  const cliente = createClient(URL_SUPABASE, CHAVE_ANON, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error } = await cliente.auth.signInWithPassword({ email, password: SENHA });
  if (error) throw new Error(`falha ao autenticar ${perfil}: ${error.message}`);
  return cliente;
}

async function criarUsuario(
  perfil: Perfil,
  email: string,
  escopo: string,
  cursos: string[] = [],
): Promise<void> {
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password: SENHA,
    email_confirm: true,
  });
  if (error) throw new Error(`falha ao criar conta ${email}: ${error.message}`);

  const authUserId = data.user.id;
  const { data: linha, error: erroUsuario } = await admin
    .from("usuarios")
    .insert({
      codigo: `USR-RLS-${perfil}`,
      auth_user_id: authUserId,
      email,
      nome: `Teste ${perfil}`,
      perfil,
      escopo_curso: escopo,
    })
    .select("id")
    .single();
  if (erroUsuario) throw new Error(`falha ao cadastrar usuario ${perfil}: ${erroUsuario.message}`);

  for (const cursoId of cursos) {
    const { error: erroVinculo } = await admin.from("usuario_curso").insert({
      codigo: `UC-${perfil}-${cursoId.slice(-4)}`,
      usuario_id: linha.id,
      curso_id: cursoId,
    });
    if (erroVinculo) throw new Error(`falha ao vincular curso: ${erroVinculo.message}`);
  }

  sessoes.set(perfil, await autenticar(perfil, email));
}

/**
 * Deixa a base no estado inicial. Roda ANTES e DEPOIS: uma execução interrompida no meio do
 * `beforeAll` não pode inviabilizar a seguinte — suíte que só funciona na primeira tentativa
 * é suíte que ninguém roda.
 */
async function limpar(): Promise<void> {
  await admin.from("instrutores").delete().eq("codigo", "RLS-INS-OK");
  await admin.from("migracao_log").delete().eq("codigo", "LOG-RLS-1");
  await admin.from("usuario_curso").delete().like("codigo", "UC-%");
  await admin.from("usuarios").delete().like("email", "%@ciaara.teste");
  await admin.from("registros_aula").delete().like("codigo", "REG-%T02");
  await admin.from("instrutores").delete().eq("codigo", "RLS-INS-BASE");
  /*
   * ⚠️ **A LIMPEZA APAGAVA AS LISTAS INTEIRAS, E DESDE 05/10/2026 ISSO DESTRÓI A SEMENTE DA
   * MIGRATION.** Ela era `.in("lista", ["tipos_atividade", "metodologias"])` — e estava correta
   * enquanto **só este arquivo** criava aquelas linhas. O PR B da spec 013 passou a semeá-las por
   * migration (9 siglas em `metodologias`, 10 categorias em `tipos_atividade`), e o `delete` amplo
   * levava as duas listas embora **no meio da suíte**.
   *
   * ⚠️ **O SINTOMA ERA EM OUTRO ARQUIVO, E ISSO É O CARO:** o percurso do DSA reprovava com o
   * seletor de subtipo **vazio** — *"Escolha o subtipo…"* e nada mais —, e o pgTAP passava, porque
   * ele roda **antes** deste. Um teste que apaga dado de outro é a forma de interferência mais
   * difícil de ler, porque o arquivo que falha não é o que causou.
   *
   * ⚠️ **AGORA ELA APAGA SÓ O QUE ESTE ARQUIVO CRIA:** `tipos_atividade/Aula`, que a migration
   * **não** semeia. `metodologias/Exposição Oral` **é** da migration (medido) e fica.
   */
  await admin.from("config_listas").delete().eq("lista", "tipos_atividade").eq("valor", "Aula");
  await admin.from("unidades_ensino").delete().eq("codigo", "RLS-UE-EXP");
  await admin.from("disciplinas").delete().eq("codigo", "RLS-DISC-EXP");
  await admin.from("turmas").delete().in("id", [TURMA_REGULAR, TURMA_EXPEDITA]);
  // ⚠️ OS CURSOS FICAM — ver a nota da fixture: vigência append-only + FK `restrict`.
  await admin.from("cursos").delete().eq("codigo", "RLS-NEG-CONTROLE");
  const { data } = await admin.auth.admin.listUsers();
  for (const u of data?.users ?? []) {
    if (u.email?.endsWith("@ciaara.teste")) await admin.auth.admin.deleteUser(u.id);
  }
}

beforeAll(async () => {
  await limpar();
  // Cenário mínimo que permite distinguir alcance: dois cursos de classificações diferentes.
  //
  // CADA INSERÇÃO É CONFERIDA. Uma fixture que falha em silêncio torna toda assercão
  // negativa VACUOSA — "o operador não vê a turma alheia" passa trivialmente quando turma
  // nenhuma foi criada. É o modo de falha que esta suíte existe para impedir, e ela não
  // pode cair nele.
  /*
   * ⚠️ CURSO NASCE PELA RPC, E NÃO SE APAGA MAIS (spec 009, migration 6): `insert into cursos` solto
   * é recusado no COMMIT (`curso_sem_regime`), e a vigência de regime é append-only — `DELETE`
   * recusado por gatilho **inclusive para a `service_role`**, o que, com a FK `restrict`, torna o
   * curso não apagável. Daí a fixture ser IDEMPOTENTE: reaproveita o curso que já está aqui.
   *
   * ⚠️ E o `id` fixo não pode mais ser imposto — a RPC gera o dela. As constantes viraram o que
   * sempre foram de fato: a CHAVE de busca. Os ids reais são lidos de volta.
   */
  for (const linha of [
    {
      codigo: "RLS-REG",
      nome_curso: "Curso Regular RLS",
      classificacao: "regular",
      modalidade: "presencial",
      duracao_dias: 30,
    },
    {
      codigo: "RLS-EXP",
      nome_curso: "Curso Expedito RLS",
      classificacao: "expedito",
      modalidade: "presencial",
      duracao_dias: 10,
    },
  ]) {
    const { data: existe } = await admin
      .from("cursos")
      .select("id")
      .eq("codigo", linha.codigo)
      .maybeSingle();
    if (existe) continue;
    const { error } = await admin.rpc("criar_curso_com_regime", {
      p_curso: linha,
      p_regime: {
        regime_tempos: 8,
        ta_duracao_min: 45,
        intervalo_manha_min: 10,
        intervalo_tarde_min: 10,
        hora_inicio_manha: "07:30",
        hora_inicio_tarde: "13:30",
        vigente_de: "2020-01-01",
      },
    });
    if (error) throw new Error(`fixture de cursos falhou: ${error.message}`);
  }

  const { data: cursosDaAmostra } = await admin
    .from("cursos")
    .select("id, codigo")
    .in("codigo", ["RLS-REG", "RLS-EXP"]);
  CURSO_REGULAR = (cursosDaAmostra ?? []).find((c) => c.codigo === "RLS-REG")?.id as string;
  CURSO_EXPEDITO = (cursosDaAmostra ?? []).find((c) => c.codigo === "RLS-EXP")?.id as string;

  const erroTurmas = (
    await admin.from("turmas").insert([
      {
        id: TURMA_REGULAR,
        codigo: "RLS-REG T1 2026",
        curso_id: CURSO_REGULAR,
        turma: "T1",
        ano_letivo: 2026,
        status: "ativa",
        modalidade: "presencial",
      },
      {
        id: TURMA_EXPEDITA,
        codigo: "RLS-EXP T1 2026",
        curso_id: CURSO_EXPEDITO,
        turma: "T1",
        ano_letivo: 2026,
        status: "ativa",
        modalidade: "presencial",
      },
    ])
  ).error;
  if (erroTurmas) throw new Error(`fixture de turmas falhou: ${erroTurmas.message}`);

  await admin.from("disciplinas").insert({
    id: DISCIPLINA_EXPEDITA,
    codigo: "RLS-DISC-EXP",
    curso_id: CURSO_EXPEDITO,
    cod_disciplina: "RLS-I",
    nome_disciplina: "Disciplina de Teste",
    carga_horaria_tempos: 10,
  });
  await admin.from("unidades_ensino").insert({
    id: UE_EXPEDITA,
    codigo: "RLS-UE-EXP",
    disciplina_id: DISCIPLINA_EXPEDITA,
    curso_id: CURSO_EXPEDITO,
    numero_ue: 1,
    topico: "Unidade de Teste",
    ch_prevista_tempos: 10,
  });

  // ⚠️ VOCABULARIO. Quatro gatilhos validam valor contra `config_listas`, e um banco recem
  // resetado so tem a `escala_antiguidade` semeada pela migration — as listas de metodologia e
  // tipo de atividade nascem VAZIAS. Sem esta fixture, todo insert em `registros_aula` falha com
  // "o valor nao pertence a lista", e o teste NEGATIVO de escopo passaria por esse motivo, nao
  // pela RLS. Foi o controle positivo que revelou.
  /*
   * ⚠️ **É `upsert` TOLERANTE, e não `insert`, desde 05/10/2026:** `metodologias/Exposição Oral`
   * passou a ser semeada pela migration do DSA, e um `insert` cru colidiria com a restrição única
   * `(lista, valor)` — `23505`, que numa amostra parece recusa de permissão e não é.
   */
  await admin.from("config_listas").upsert(
    [
      { lista: "tipos_atividade", valor: "Aula", rotulo_exibicao: "Aula", ordem: 1, ativo: true },
      {
        lista: "metodologias",
        valor: "Exposição Oral",
        rotulo_exibicao: "Exposição Oral",
        ordem: 1,
        ativo: true,
      },
    ],
    { onConflict: "lista,valor", ignoreDuplicates: true },
  );

  await admin.from("instrutores").insert({
    id: INSTRUTOR_TESTE,
    codigo: "RLS-INS-BASE",
    posto_graduacao: "CT",
    esp_hab_obs: "-EF",
    nome_completo: "Instrutor De Fixture",
    categoria: "Militar",
    om: "CIAARA",
  });

  await criarUsuario("admin", "rls-admin@ciaara.teste", "geral");
  await criarUsuario("operador", "rls-operador@ciaara.teste", "expedito");
  await criarUsuario("visualizacao", "rls-visual@ciaara.teste", "geral");
  // O alcance do Encarregado de Curso vem de `usuario_curso`, nao de `escopo_curso` —
  // por isso ele recebe escopo "geral" e mesmo assim so enxerga o curso vinculado.
  await criarUsuario("encarregado_curso", "rls-enc-curso@ciaara.teste", "geral", [CURSO_EXPEDITO]);
  await criarUsuario("encarregado_administracao_academica", "rls-ciaara11@ciaara.teste", "geral");
  // O Ajudante existe nesta suite por causa do recorte de PII: ele e um dos TRES perfis que
  // leem identificacao civil, e sem ele o lado autorizado ficaria sem prova.
  await criarUsuario("ajudante_administracao_academica", "rls-ajudante@ciaara.teste", "geral");
  // Os tres ultimos fecham os NOVE perfis do ENUM. O SC-004 exige um negativo para CADA um, e
  // uma suite que cobre seis de nove nao prova nada sobre os outros tres.
  await criarUsuario("chefe_departamento_ensino", "rls-chefe@ciaara.teste", "geral");
  await criarUsuario("encarregado_orientacao_pedagogica", "rls-enc-oe@ciaara.teste", "geral");
  await criarUsuario("ajudante_orientacao_pedagogica", "rls-aju-oe@ciaara.teste", "geral");
}, 60_000);

afterAll(limpar);

const cliente = (p: Perfil): SupabaseClient => {
  const c = sessoes.get(p);
  if (!c) throw new Error(`sessao ausente para ${p}`);
  return c;
};

describe("T-01 · alcance: o Operador não enxerga curso fora do escopo", () => {
  /*
   * ⚠️ OS DOIS LITERAIS MUDARAM JUNTO COM A AMOSTRA (spec 009, T015) — `RLS-REG 2026` virou
   * `RLS-REG T1 2026` e `RLS-EXP 2026` virou `RLS-EXP T1 2026`, porque o código da turma passa a ser
   * `sigla [rótulo] ano` (`FR-025.1`). **Regra dos valores esperados: (a)** — o valor novo é o correto:
   * ele é a IDENTIDADE da linha que esta mesma amostra renomeou, e o fato provado — o alcance do
   * Operador — não mudou. Deixar o literal antigo seria pior do que falhar: a asserção NEGATIVA
   * passaria a valer por vacuidade, porque `RLS-REG 2026` deixou de existir em qualquer lugar.
   */
  it("Operador de escopo expedito NÃO lê a turma de curso regular", async () => {
    const { data } = await cliente("operador").from("turmas").select("id, codigo");
    const codigos = (data ?? []).map((t) => t.codigo);
    expect(codigos).not.toContain("RLS-REG T1 2026");
  });

  it("controle positivo: ele lê a turma do curso expedito", async () => {
    const { data } = await cliente("operador").from("turmas").select("codigo");
    expect((data ?? []).map((t) => t.codigo)).toContain("RLS-EXP T1 2026");
  });
});

describe("T-04 · o perfil de visualização não escreve em lugar nenhum", () => {
  it("não cria curso", async () => {
    // ⚠️ LINHA COMPLETA E CÓDIGO CONFERIDO (spec 009, T015 / A-3): com `modalidade` e
    // `duracao_dias` obrigatórias a partir da migration 2, uma linha incompleta seria recusada
    // com `23502` ANTES de a policy ser consultada — e este teste ficaria verde com a RLS
    // desligada. É o modo de falha que os controles positivos deste arquivo existem para pegar.
    const { error } = await cliente("visualizacao").from("cursos").insert({
      codigo: "RLS-NEG-1",
      nome_curso: "Nao deve entrar",
      classificacao: "regular",
      modalidade: "presencial",
      duracao_dias: 30,
    });
    expect(error?.code, "o `visualizacao` criou curso").toBe("42501");
  });

  it("não cria instrutor", async () => {
    const { error } = await cliente("visualizacao").from("instrutores").insert({
      codigo: "RLS-NEG-INS",
      posto_graduacao: "CT",
      esp_hab_obs: "AA",
      nome_completo: "Nao deve entrar",
      categoria: "Militar",
      om: "CIAARA",
    });
    expect(error).not.toBeNull();
  });
});

describe("T-05 · escalonamento de privilégio — o teste mais importante da suíte", () => {
  it("um não-admin NÃO eleva o próprio perfil a admin", async () => {
    // A policy aprovaria: a linha continua sendo dele, e `USING`/`WITH CHECK` avaliam a
    // linha inteira sem saber O QUE MUDOU. Quem barra é o gatilho.
    const { error } = await cliente("operador")
      .from("usuarios")
      .update({ perfil: "admin" })
      .eq("email", "rls-operador@ciaara.teste");
    expect(error).not.toBeNull();
  });

  it("nem o próprio escopo de curso", async () => {
    const { error } = await cliente("operador")
      .from("usuarios")
      .update({ escopo_curso: "geral" })
      .eq("email", "rls-operador@ciaara.teste");
    expect(error).not.toBeNull();
  });
});

describe("T-06 · só o Administrador escreve na matriz de permissões", () => {
  it("o Operador NÃO altera a matriz — quem escreve nela se autoconcede tudo", async () => {
    // ATENÇÃO À ARMADILHA: um UPDATE que a RLS filtra até sobrar zero linha NÃO devolve
    // erro — devolve sucesso tendo alterado nada. É a mesma "negativa silenciosa" que faz
    // a tela abrir vazia sem aviso. Por isso a asserção olha o EFEITO, não o erro.
    await cliente("operador")
      .from("perfil_permissao")
      .update({ permitido: true })
      .eq("perfil", "operador")
      .eq("recurso", "usuarios")
      .eq("acao", "editar");

    const { data } = await admin
      .from("perfil_permissao")
      .select("permitido")
      .eq("perfil", "operador")
      .eq("recurso", "usuarios")
      .eq("acao", "editar")
      .maybeSingle();
    expect(data?.permitido ?? false).toBe(false);
  });

  it("a LEITURA da matriz é aberta: a interface precisa saber quais ações oferecer", async () => {
    const { data, error } = await cliente("operador")
      .from("perfil_permissao")
      .select("perfil")
      .limit(1);
    expect(error).toBeNull();
    expect(data?.length).toBeGreaterThan(0);
  });
});

describe("T-07 · DELETE é impossível em toda tabela", () => {
  it.each(["cursos", "turmas", "disciplinas", "instrutores", "registros_aula", "unidades_ensino"])(
    "nenhuma linha de `%s` pode ser apagada nem pelo admin",
    async (tabela) => {
      const { error } = await cliente("admin")
        .from(tabela)
        .delete()
        .neq("codigo", "___inexistente___");
      expect(error).not.toBeNull();
    },
  );
});

describe("T-08 · o registro da migração é imutável", () => {
  it("nem o admin altera `migracao_log`", async () => {
    await admin
      .from("migracao_log")
      .insert({ codigo: "LOG-RLS-1", origem_tabela: "cursos", acao: "transportado" });
    const { error } = await cliente("admin")
      .from("migracao_log")
      .update({ origem_tabela: "x" })
      .eq("codigo", "LOG-RLS-1");
    expect(error).not.toBeNull();
    await admin.from("migracao_log").delete().eq("codigo", "LOG-RLS-1");
  });
});

describe("T-09 · sessão sem cadastro em `usuarios` não alcança nada", () => {
  it("um JWT válido sem linha correspondente lê zero", async () => {
    const email = "rls-sem-cadastro@ciaara.teste";
    const { data, error } = await admin.auth.admin.createUser({
      email,
      password: SENHA,
      email_confirm: true,
    });
    expect(error).toBeNull();
    const orfao = createClient(URL_SUPABASE, CHAVE_ANON, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    await orfao.auth.signInWithPassword({ email, password: SENHA });
    const { data: cursos } = await orfao.from("cursos").select("id");
    expect(cursos ?? []).toHaveLength(0);
    if (data?.user) await admin.auth.admin.deleteUser(data.user.id);
  });
});

describe("T-11 · usuário desativado perde o acesso imediatamente", () => {
  it("desativar a conta zera o alcance na requisição seguinte", async () => {
    await admin
      .from("usuarios")
      .update({ status: "inativo" })
      .eq("email", "rls-visual@ciaara.teste");
    const { data } = await cliente("visualizacao").from("cursos").select("id");
    expect(data ?? []).toHaveLength(0);
    await admin.from("usuarios").update({ status: "ativo" }).eq("email", "rls-visual@ciaara.teste");
  });
});

describe("T-12 · o Encarregado de Curso vê só os cursos vinculados", () => {
  it("vinculado ao expedito, NÃO enxerga o regular", async () => {
    const { data } = await cliente("encarregado_curso").from("cursos").select("codigo");
    const codigos = (data ?? []).map((c) => c.codigo);
    expect(codigos).not.toContain("RLS-REG");
    expect(codigos).toContain("RLS-EXP");
  });
});

describe("FR-044 · um usuário real, autenticado, consegue cadastrar", () => {
  it("a CIAARA-11 cria instrutor — o caminho que o GRANT de `extensions` quebraria", async () => {
    // Este é o teste que encontrou o defeito: migration, semente e ETL passam porque rodam
    // como dono do schema. Só a sessão real quebra, em produção, no primeiro cadastro.
    const { error } = await cliente("encarregado_administracao_academica")
      .from("instrutores")
      .insert({
        codigo: "RLS-INS-OK",
        posto_graduacao: "CC",
        esp_hab_obs: "AA",
        nome_completo: "Instrutor Cadastrado Por Usuario Real",
        categoria: "Militar",
        om: "CIAARA",
      });
    expect(error).toBeNull();
    await admin.from("instrutores").delete().eq("codigo", "RLS-INS-OK");
  });
});

// =================================================================================================
// O RECORTE DO DADO PESSOAL DE INSTRUTOR — as asserções de COMPORTAMENTO
//
// As estruturais vivem em `supabase/tests/092_recorte_pii.sql`. Estas precisam estar AQUI, e o
// motivo é o mesmo que o cabeçalho deste arquivo dá para a RLS: **o pgTAP roda como dono do
// schema, e o dono tem todo privilégio de coluna.** Um teste de recorte escrito lá passaria com o
// recorte desligado.
//
// ⚠️ P-2, P-3, P-7 e P-8 são o contrato. Os positivos são controle. Uma suíte só com os positivos
//    aprova um recorte que não recorta — foi exatamente o resultado da primeira tentativa do
//    experimento do research.md §R-1, com o CPF completamente exposto.
//
// Contrato: specs/004-auth-convite-e-rbac/contracts/recorte-pii.md
// =================================================================================================

const SEM_PII: readonly Perfil[] = ["operador", "visualizacao", "encarregado_curso"];
const COM_PII: readonly Perfil[] = [
  "admin",
  "encarregado_administracao_academica",
  "ajudante_administracao_academica",
];

describe("FR-028 · recorte do dado pessoal de instrutor", () => {
  beforeAll(async () => {
    const { error } = await admin.from("instrutores").insert({
      codigo: "RLS-INS-PII",
      posto_graduacao: "CT",
      esp_hab_obs: "-EF",
      nome_completo: "Instrutor Com Dado Pessoal",
      categoria: "Militar",
      om: "CIAARA",
      cpf: "111.222.333-44",
      endereco_logradouro: "RUA DE TESTE",
    });
    if (error) throw new Error(`falha ao criar instrutor de PII: ${error.message}`);
  });

  afterAll(async () => {
    await admin.from("instrutores").delete().eq("codigo", "RLS-INS-PII");
  });

  // ------------------------------------------------------------------ P-2 · NEGATIVO
  it.each(SEM_PII.concat(COM_PII))(
    "P-2 (NEGATIVO) · %s NÃO lê `cpf` direto da tabela — nem os três autorizados",
    async (perfil) => {
      const { error } = await cliente(perfil).from("instrutores").select("cpf");
      expect(error).not.toBeNull();
    },
  );

  // ------------------------------------------------------------------ P-3 · NEGATIVO
  it.each(SEM_PII.concat(COM_PII))(
    "P-3 (NEGATIVO) · %s NÃO faz `select *` na tabela — o `*` expande para as colunas revogadas",
    async (perfil) => {
      const { error } = await cliente(perfil).from("instrutores").select("*");
      expect(error).not.toBeNull();
    },
  );

  // ------------------------------------------------------------------ P-8 · NEGATIVO
  it.each(SEM_PII)(
    "P-8 (NEGATIVO) · %s NÃO usa `cpf` nem como FILTRO — o privilégio é do banco, não da forma da consulta",
    async (perfil) => {
      const { error } = await cliente(perfil)
        .from("instrutores")
        .select("codigo")
        .not("cpf", "is", null);
      expect(error).not.toBeNull();
    },
  );

  // ------------------------------------------------------------------ P-1 · controle positivo
  it.each(SEM_PII.concat(COM_PII))(
    "P-1 · %s LÊ o dado funcional — o recorte não pode recortar demais (FR-029)",
    async (perfil) => {
      const { data, error } = await cliente(perfil)
        .from("instrutores")
        .select("codigo, posto_graduacao, esp_hab_obs, area_conhecimento")
        .eq("codigo", "RLS-INS-PII");
      expect(error).toBeNull();
      expect(data?.[0]?.posto_graduacao).toBe("CT");
    },
  );

  // ------------------------------------------------------------------ P-4 · a ergonomia de volta
  it.each(SEM_PII.concat(COM_PII))(
    "P-4 · %s faz `select *` em `vw_instrutores` sem PII no resultado",
    async (perfil) => {
      const { data, error } = await cliente(perfil)
        .from("vw_instrutores")
        .select("*")
        .eq("codigo", "RLS-INS-PII");
      expect(error).toBeNull();
      expect(data?.[0]).not.toHaveProperty("cpf");
      expect(data?.[0]).not.toHaveProperty("endereco_logradouro");
    },
  );

  // ------------------------------------------------------------------ P-5 · os TRÊS autorizados
  it.each(COM_PII)("P-5 · %s LÊ a PII pela visão com porteiro", async (perfil) => {
    const { data, error } = await cliente(perfil)
      .from("vw_instrutor_dados_pessoais")
      .select("codigo, cpf")
      .eq("codigo", "RLS-INS-PII");
    expect(error).toBeNull();
    expect(data?.[0]?.cpf).toBe("111.222.333-44");
  });

  // ------------------------------------------------------------------ P-6 · os SEIS demais
  it.each(SEM_PII)(
    "P-6 (NEGATIVO) · %s recebe ZERO LINHAS da visão — vazio, não erro",
    async (perfil) => {
      const { data, error } = await cliente(perfil)
        .from("vw_instrutor_dados_pessoais")
        .select("codigo, cpf");
      // ⚠️ Vazio E NÃO ERRO é o comportamento correto, e a distinção importa: erro revelaria que
      // a coluna existe e que alguém a alcança. Zero linhas não conta nada a quem não pode ver.
      expect(error).toBeNull();
      expect(data).toEqual([]);
    },
  );

  // ------------------------------------------------------------------ P-9 · o ETL continua de pé
  it("P-9 · `service_role` continua lendo a PII — sem isto o ETL do Épico 2 pararia", async () => {
    const { data, error } = await admin
      .from("instrutores")
      .select("codigo, cpf")
      .eq("codigo", "RLS-INS-PII");
    expect(error).toBeNull();
    expect(data?.[0]?.cpf).toBe("111.222.333-44");
  });

  // ------------------------------------------------------------------ P-10 · nada quebrou
  it.each(["vw_instrutor_carga_anual", "vw_instrutor_disciplina_rotulada"])(
    "P-10 · a view existente `%s` continua de pé e não passou a vazar PII",
    async (view) => {
      const { data, error } = await cliente("operador").from(view).select("*").limit(1);
      expect(error).toBeNull();
      for (const linha of data ?? []) {
        expect(linha).not.toHaveProperty("cpf");
        expect(linha).not.toHaveProperty("endereco_cep");
      }
    },
  );
});

/**
 * `FR-032`, `FR-033` — a metade da ESCRITA do recorte, que o Épico 3 deixou aberta.
 *
 * Contrato: `specs/006-cadastro-de-instrutores/contracts/recorte-de-escrita.md`
 *
 * ⚠️ A FRASE INTEIRA DO CONTRATO É *"QUEM NÃO VÊ, NÃO ESCREVE"*. Medido em 10/09/2026: os dois perfis
 * de Orientação Pedagógica têm `editar` em instrutores e **não** leem a PII — gravavam CPF e endereço
 * que a tela nunca lhes mostra. São eles que as negativas N-1 e N-2 nomeiam.
 *
 * ⚠️ AS NEGATIVAS CONFEREM O CÓDIGO DO ERRO, E NÃO SÓ A PRESENÇA DE ERRO. Antes da migration a função
 * não existe, e a interface de dados responde "função não encontrada" — um teste que aceitasse
 * qualquer erro passaria com o recorte ausente. Foi o que a primeira escrita desta suíte fazia.
 *
 * ⚠️ N-3 E N-5 SÃO CONTROLE POSITIVO, E SEM ELAS O BLOCO NÃO VALE. Um recorte que negasse todo mundo
 * passaria em N-1, N-2 e N-6 — e quebraria a tela para quem tem direito, sem erro visível.
 */
const EDITAM_INSTRUTOR: readonly Perfil[] = COM_PII;
/** Desde 17/12/2026 (Bernardo Villas Boas, spec 048) a Orientação Pedagógica só edita avaliações. */
const SO_VISUALIZAM_INSTRUTOR: readonly Perfil[] = [
  "encarregado_orientacao_pedagogica",
  "ajudante_orientacao_pedagogica",
];
const NAO_LEEM_PII: readonly Perfil[] = [
  ...SEM_PII,
  "chefe_departamento_ensino",
  "encarregado_orientacao_pedagogica",
  "ajudante_orientacao_pedagogica",
];

describe("FR-032 · recorte de escrita do dado pessoal", () => {
  let idDoInstrutor = "";

  const lerComoDono = async () => {
    const { data } = await admin
      .from("instrutores")
      .select("cpf, endereco_cep, nome_guerra")
      .eq("id", idDoInstrutor)
      .single();
    return data;
  };

  beforeAll(async () => {
    await admin.from("instrutores").delete().like("codigo", "RLS-INS-ESC%");
    const { data, error } = await admin
      .from("instrutores")
      .insert({
        codigo: "RLS-INS-ESC",
        posto_graduacao: "CT",
        esp_hab_obs: "-EF",
        nome_completo: "Instrutor Da Escrita",
        categoria: "Militar",
        om: "CIAARA",
        cpf: "000.000.000-00",
        endereco_cep: "00000-000",
      })
      .select("id")
      .single();
    if (error) throw new Error(`falha ao criar instrutor da escrita: ${error.message}`);
    idDoInstrutor = data.id as string;
  });

  afterAll(async () => {
    await admin.from("instrutores").delete().like("codigo", "RLS-INS-ESC%");
  });

  // ------------------------------------------------------------------ N-1 · NEGATIVO
  it("N-1 (NEGATIVO) · encarregado_orientacao_pedagogica NÃO grava `cpf` — edita instrutor e não lê a PII", async () => {
    const { error } = await cliente("encarregado_orientacao_pedagogica")
      .from("instrutores")
      .update({ cpf: "999.999.999-99" })
      .eq("id", idDoInstrutor);
    expect(error?.code, "a gravação de cpf não foi negada pelo privilégio de coluna").toBe("42501");
    expect((await lerComoDono())?.cpf).toBe("000.000.000-00");
  });

  // ------------------------------------------------------------------ N-2 · NEGATIVO
  it("N-2 (NEGATIVO) · ajudante_orientacao_pedagogica NÃO grava `endereco_cep`", async () => {
    const { error } = await cliente("ajudante_orientacao_pedagogica")
      .from("instrutores")
      .update({ endereco_cep: "99999-999" })
      .eq("id", idDoInstrutor);
    expect(error?.code, "a gravação de endereco_cep não foi negada pelo banco").toBe("42501");
    expect((await lerComoDono())?.endereco_cep).toBe("00000-000");
  });

  // ------------------------------------------------------------------ N-3 · controle positivo
  it.each(COM_PII)("N-3 · %s grava `cpf` pela função com porteiro", async (perfil) => {
    const valor = `${String(COM_PII.indexOf(perfil) + 1).repeat(3)}.000.000-00`;
    const { error } = await cliente(perfil).rpc("gravar_dados_pessoais_instrutor", {
      p_instrutor_id: idDoInstrutor,
      p_dados: { cpf: valor },
    });
    expect(error).toBeNull();
    expect((await lerComoDono())?.cpf).toBe(valor);
  });

  // ------------------------------------------------------------------ N-6 · NEGATIVO
  it.each(NAO_LEEM_PII)(
    "N-6 (NEGATIVO) · %s NÃO grava PII pela função — o porteiro é o mesmo da leitura",
    async (perfil) => {
      const antes = (await lerComoDono())?.cpf;
      const { error } = await cliente(perfil).rpc("gravar_dados_pessoais_instrutor", {
        p_instrutor_id: idDoInstrutor,
        p_dados: { cpf: "888.888.888-88" },
      });
      expect(error?.code, "a função não recusou quem não lê a PII").toBe("42501");
      expect((await lerComoDono())?.cpf).toBe(antes);
    },
  );

  // ------------------------------------------------------------------ N-5 · controle positivo
  it.each(EDITAM_INSTRUTOR)(
    "N-5 · %s continua gravando coluna funcional — o recorte não recortou demais",
    async (perfil) => {
      const valor = `Guerra ${perfil}`;
      const { error } = await cliente(perfil)
        .from("instrutores")
        .update({ nome_guerra: valor })
        .eq("id", idDoInstrutor);
      expect(error).toBeNull();
      expect((await lerComoDono())?.nome_guerra).toBe(valor);
    },
  );

  it.each(SO_VISUALIZAM_INSTRUTOR)(
    "N-5 (NEGATIVO) · %s NÃO grava coluna funcional — o valor no banco continua o mesmo",
    async (perfil) => {
      const antes = (await lerComoDono())?.nome_guerra;
      await cliente(perfil)
        .from("instrutores")
        .update({ nome_guerra: `Guerra ${perfil}` })
        .eq("id", idDoInstrutor);
      expect((await lerComoDono())?.nome_guerra).toBe(antes);
    },
  );

  // ------------------------------------------------------------------ N-7 · NEGATIVO
  it.each(COM_PII)(
    "N-7 (NEGATIVO) · %s NÃO insere `cpf` direto na tabela — a inserção também passa pela função",
    async (perfil) => {
      const { error } = await cliente(perfil)
        .from("instrutores")
        .insert({
          codigo: `RLS-INS-ESC-${COM_PII.indexOf(perfil)}`,
          posto_graduacao: "CT",
          esp_hab_obs: "-EF",
          nome_completo: "Instrutor Inserido Com Cpf",
          categoria: "Militar",
          om: "CIAARA",
          cpf: "777.777.777-77",
        });
      expect(error?.code, "a inserção com cpf não foi negada pelo privilégio de coluna").toBe(
        "42501",
      );
    },
  );

  // ------------------------------------------------------------------ N-8 · NEGATIVO
  it("N-8 (NEGATIVO) · a função recusa coluna fora das 12 — não vira porta dos fundos", async () => {
    const { error } = await cliente("admin").rpc("gravar_dados_pessoais_instrutor", {
      p_instrutor_id: idDoInstrutor,
      p_dados: { nome_completo: "Nome Trocado Pela Porta Dos Fundos" },
    });
    expect(error?.code, "a função aceitou coluna que não é dado pessoal").toBe("22023");
  });
});

/**
 * `FR-029` da spec 006, `FR-027` da spec 004 — a autoria vem da SESSÃO, nunca do corpo da escrita.
 *
 * ⚠️ O CARIMBO É DO MOTOR. Quem grava pela interface de dados controla o corpo da requisição, e um
 * `criado_por` escolhido por quem escreve é autoria falsificável. Os dois casos mandam de propósito
 * um autor que não é a sessão, e exigem que o banco o ignore.
 */
describe("FR-029 · autoria vem da sessão, e não do que o cliente manda", () => {
  const AUTOR_FALSO = "00000000-0000-0000-0000-00000000dead";

  afterAll(async () => {
    await admin.from("instrutores").delete().eq("codigo", "RLS-INS-AUT");
  });

  it("INSERT autenticado grava `criado_por` com a sessão, mesmo mandando outro autor", async () => {
    await admin.from("instrutores").delete().eq("codigo", "RLS-INS-AUT");
    const {
      data: { user },
    } = await cliente("admin").auth.getUser();
    const { error } = await cliente("admin").from("instrutores").insert({
      codigo: "RLS-INS-AUT",
      posto_graduacao: "CT",
      esp_hab_obs: "-EF",
      nome_completo: "Instrutor Da Autoria",
      categoria: "Militar",
      om: "CIAARA",
      criado_por: AUTOR_FALSO,
    });
    expect(error).toBeNull();
    const { data } = await admin
      .from("instrutores")
      .select("criado_por")
      .eq("codigo", "RLS-INS-AUT")
      .single();
    expect(data?.criado_por, "o banco aceitou o autor mandado pelo cliente").toBe(user?.id);
  });

  it("UPDATE autenticado grava `editado_por` com a sessão, mesmo mandando outro autor", async () => {
    const {
      data: { user },
    } = await cliente("admin").auth.getUser();
    const { error } = await cliente("admin")
      .from("instrutores")
      .update({ nome_guerra: "Autoria", editado_por: AUTOR_FALSO })
      .eq("codigo", "RLS-INS-AUT");
    expect(error).toBeNull();
    const { data } = await admin
      .from("instrutores")
      .select("editado_por")
      .eq("codigo", "RLS-INS-AUT")
      .single();
    expect(data?.editado_por, "o banco aceitou o editor mandado pelo cliente").toBe(user?.id);
  });
});

describe("FR-026 · `ultimo_acesso` e o gatilho anti-escalonamento", () => {
  // ⚠️ ESTE TESTE EXISTE POR UMA RAZÃO ESPECÍFICA, e ela é fácil de esquecer:
  // `app.impedir_autoescalonamento` bloqueia mudança de `perfil`, `escopo_curso` e `status` feita
  // por quem não é admin. `ultimo_acesso` NÃO está nessa lista hoje — e o login depende disso.
  // A lista pode crescer; no dia em que `ultimo_acesso` entrar nela, o carimbo de acesso passaria
  // a falhar em silêncio e ninguém saberia, porque a escrita é deliberadamente tolerante a falha.
  it("o próprio usuário carimba o seu `ultimo_acesso` — não é escalonamento", async () => {
    const { error } = await cliente("operador")
      .from("usuarios")
      .update({ ultimo_acesso: new Date().toISOString() })
      .eq("email", "rls-operador@ciaara.teste");
    expect(error).toBeNull();
  });

  it("(NEGATIVO) mas continua NÃO podendo mexer no próprio perfil na mesma escrita", async () => {
    const { error } = await cliente("operador")
      .from("usuarios")
      .update({ ultimo_acesso: new Date().toISOString(), perfil: "admin" })
      .eq("email", "rls-operador@ciaara.teste");
    expect(error).not.toBeNull();
  });
});

// =================================================================================================
// SC-004 · UM NEGATIVO PARA CADA UM DOS NOVE PERFIS
//
// *"Testar que o Operador consegue ler a turma dele não prova nada sobre segurança — uma policy
// `using (true)` passa nesse teste."* (documento 22 §10.1)
//
// ⚠️ O QUE CADA PERFIL NÃO PODE FOI **MEDIDO NA MATRIZ**, não suposto. `perfil_permissao` guarda
//    somente o que é PERMITIDO — 152 linhas, todas `permitido = true`. A ausência de uma linha é a
//    negação, e `app.pode()` devolve falso quando não acha o par.
//
// ⚠️ E A MEDIÇÃO ENCONTROU UM LIMITE HONESTO: **três perfis não têm leitura negada nenhuma.**
//    `admin`, `encarregado_administracao_academica` e `ajudante_administracao_academica` leem
//    tudo, inclusive a PII. Para eles, um "teste de leitura negada" só existiria se fosse
//    inventado — e um teste inventado é pior que um teste ausente, porque some da lista de
//    pendências. Eles são cobertos pelas negações ESTRUTURAIS, que valem para todos: nenhum
//    perfil apaga nada, e nenhum reescreve `migracao_log`.
// =================================================================================================

/** Perfis que a matriz impede de LER `migracao_log` (recurso `auditoria`). */
const NAO_LEEM_AUDITORIA: readonly Perfil[] = [
  "operador",
  "visualizacao",
  "encarregado_curso",
  "encarregado_orientacao_pedagogica",
  "ajudante_orientacao_pedagogica",
];

/** Perfis que a matriz impede de LER `usuarios` — a tabela de fronteira. */
const NAO_LEEM_USUARIOS: readonly Perfil[] = NAO_LEEM_AUDITORIA;

/** Os três que leem tudo. Cobertos pelas negações estruturais, e a razão está acima. */
const LEEM_TUDO: readonly Perfil[] = [
  "admin",
  "encarregado_administracao_academica",
  "ajudante_administracao_academica",
];

/** Perfis que a matriz impede de ESCREVER em `cursos`. */
const NAO_ESCREVEM_CURSOS: readonly Perfil[] = [
  "chefe_departamento_ensino",
  "encarregado_orientacao_pedagogica",
  "ajudante_orientacao_pedagogica",
  "operador",
  "encarregado_curso",
  "visualizacao",
];

/** Perfis que a matriz impede de ESCREVER em `usuarios` — inclusive a CIAARA-11 inteira. */
const NAO_ESCREVEM_USUARIOS: readonly Perfil[] = [
  "chefe_departamento_ensino",
  "encarregado_administracao_academica",
  "ajudante_administracao_academica",
  "encarregado_orientacao_pedagogica",
  "ajudante_orientacao_pedagogica",
  "operador",
  "encarregado_curso",
  "visualizacao",
];

describe("SC-004 · LEITURA negada, por perfil", () => {
  it.each(NAO_LEEM_AUDITORIA)(
    "%s NÃO lê `migracao_log` — o recurso `auditoria`",
    async (perfil) => {
      const { data, error } = await cliente(perfil).from("migracao_log").select("codigo");
      // ⚠️ VAZIO, não erro: a RLS filtra a linha, ela não recusa a consulta. É por isso que o
      // `EstadoVazio` precisa distinguir "não há" de "você não vê" — daqui, os dois são iguais.
      expect(error).toBeNull();
      expect(data).toEqual([]);
    },
  );

  it.each(NAO_LEEM_USUARIOS)("%s NÃO lê a tabela `usuarios` de outros", async (perfil) => {
    const { data, error } = await cliente(perfil).from("usuarios").select("codigo, perfil");
    expect(error).toBeNull();
    // Pode enxergar a própria linha; o que não pode é enxergar as alheias.
    expect((data ?? []).length).toBeLessThanOrEqual(1);
  });

  it.each(LEEM_TUDO)(
    "%s NÃO tem leitura negada na matriz — coberto pelas negações estruturais",
    async (perfil) => {
      // Não há o que negar em leitura para este perfil. O teste registra o fato e prova a
      // negação que VALE para ele: nem o admin reescreve o log de migração.
      const { error } = await cliente(perfil)
        .from("migracao_log")
        .update({ regra_aplicada: "adulterado" })
        .eq("codigo", "LOG-RLS-1");
      expect(error).not.toBeNull();
    },
  );
});

describe("SC-004 · ESCRITA negada, por perfil", () => {
  // ⚠️ A LINHA VAI COMPLETA, E O CÓDIGO É CONFERIDO (spec 009, T015 / A-3). Ver a nota do T-04:
  // sem `modalidade` e `duracao_dias`, os seis passariam pelo `23502` — coluna obrigatória
  // ausente —, que é indistinguível de recusa da RLS quando só se olha `error not null`.
  it.each(NAO_ESCREVEM_CURSOS)("%s NÃO cria curso", async (perfil) => {
    const { error } = await cliente(perfil)
      .from("cursos")
      .insert({
        codigo: `RLS-NEG-${perfil.slice(0, 6)}`,
        nome_curso: "Curso Que Nao Deve Existir",
        classificacao: "regular",
        modalidade: "presencial",
        duracao_dias: 30,
      });
    expect(error?.code, `${perfil} criou curso`).toBe("42501");
  });

  it.each(NAO_ESCREVEM_USUARIOS)(
    "%s NÃO cria usuário — `usuarios` é tabela de fronteira",
    async (perfil) => {
      const { error } = await cliente(perfil)
        .from("usuarios")
        .insert({
          codigo: `USR-NEG-${perfil.slice(0, 6)}`,
          email: `neg-${perfil}@ciaara.teste`,
          nome: "Usuario Que Nao Deve Existir",
          perfil: "operador",
          escopo_curso: "geral",
        });
      expect(error).not.toBeNull();
    },
  );

  it("admin NÃO escreve em `migracao_log` — a única escrita negada a ele", async () => {
    const { error } = await cliente("admin")
      .from("migracao_log")
      .update({ regra_aplicada: "adulterado" })
      .eq("codigo", "LOG-RLS-1");
    expect(error).not.toBeNull();
  });
});

// =================================================================================================
// T-02, T-03 e T-10 — os três que o documento 22 §10.2 listava como pendentes.
//
// Eles dependiam de DADO REAL para existir, e o dado passou a existir no Épico 2.
// =================================================================================================

describe("T-02 · o Operador não cria registro fora do escopo", () => {
  it("(NEGATIVO) operador de escopo `expedito` NÃO lança aula na turma de curso regular", async () => {
    const { error } = await cliente("operador").from("registros_aula").insert({
      codigo: "REG-NEG-T02",
      data: "2026-04-13",
      turma_id: TURMA_REGULAR,
      curso_id: CURSO_REGULAR,
      unidade_ensino_id: UE_EXPEDITA,
      instrutor_id: INSTRUTOR_TESTE,
      categoria_normativa: "aula",
      tipo_atividade: "Aula",
      metodologia: "Exposição Oral",
      tempos_consumidos: 2,
    });
    expect(error).not.toBeNull();
  });
});

describe("T-03 · fuga de escopo por UPDATE — só o WITH CHECK pega", () => {
  // ⚠️ ESTE É O MAIS IMPORTANTE DOS TRÊS, e o motivo é sutil: mover uma linha PARA FORA do
  // próprio escopo passa pelo `USING`, porque a linha é visível ANTES da mudança. Só o
  // `WITH CHECK` avalia a linha DEPOIS. Uma policy que declare apenas `USING` aprova a fuga, e
  // nenhum teste de leitura percebe — a linha simplesmente some do alcance de quem a moveu.
  it("(NEGATIVO) operador NÃO move a própria turma para um curso que não alcança", async () => {
    const { error } = await cliente("operador")
      .from("turmas")
      .update({ curso_id: CURSO_REGULAR })
      .eq("id", TURMA_EXPEDITA);
    expect(error).not.toBeNull();
  });
});

describe("T-10 · o Operador não cria atividade de escopo global", () => {
  it("(NEGATIVO) atividade `global` exige alcance que o operador não tem", async () => {
    const { error } = await cliente("operador").from("atividades_nao_letivas").insert({
      codigo: "EXT-NEG-T10",
      categoria_normativa: "AEC",
      subtipo: "Palestra",
      escopo: "global",
      data: "2026-04-13",
      descricao: "Atividade global que o operador nao deve criar",
      tempos_consumidos: 2,
    });
    expect(error).not.toBeNull();
  });
});

// =================================================================================================
// CONTROLES POSITIVOS DOS NEGATIVOS ACIMA
//
// ⚠️ POR QUE ELES EXISTEM: um `insert` que falha por coluna obrigatória ausente produz `error`
// não-nulo exatamente como um `insert` barrado pela RLS. Os negativos passariam iguais, e a suíte
// aprovaria uma RLS desligada — o defeito que ela existe para não ter. Estes controles usam o
// MESMO payload e provam que ele é válido para quem tem permissão.
// =================================================================================================

describe("controle positivo · o mesmo payload passa para quem PODE", () => {
  it("admin CRIA o curso que os seis outros perfis não criaram", async () => {
    // ⚠️ PELA RPC, como os seis negativos acima (spec 009, T050): a partir da migration 6 um
    // `insert into cursos` solto é recusado no COMMIT com `curso_sem_regime`, e o controle
    // positivo tem de usar O MESMO CAMINHO que os negativos — senão ele deixa de ser controle.
    const { error } = await cliente("admin").rpc("criar_curso_com_regime", {
      p_curso: {
        // ⚠️ CÓDIGO ÚNICO POR EXECUÇÃO: o curso não é apagável (vigência append-only + FK
        // `restrict`), e um código fixo faria a segunda execução falhar por `23505` — que
        // pareceria recusa de permissão e não é.
        codigo: `RLS-NEG-CONTROLE-${Date.now()}`,
        nome_curso: "Curso Que Nao Deve Existir",
        classificacao: "regular",
        modalidade: "presencial",
        duracao_dias: 30,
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
    });
    expect(error, `o admin não criou o curso: ${error?.message}`).toBeNull();
    // O curso não é apagável (vigência append-only + FK `restrict`): a próxima execução o encontra
    // e o insert acima falharia por `codigo` repetido. Por isso ele sai da lista de limpeza e a
    // asserção passa a tolerar a existência — ver `limpar()`.
    await admin.from("curso_regime_historico").delete().eq("codigo", "RLS-NEG-CONTROLE-REG");
  });

  it("admin CRIA o usuário que os oito outros perfis não criaram", async () => {
    const { error } = await cliente("admin").from("usuarios").insert({
      codigo: "USR-NEG-CONTROLE",
      email: "neg-controle@ciaara.teste",
      nome: "Usuario Que Nao Deve Existir",
      perfil: "operador",
      escopo_curso: "geral",
    });
    expect(error).toBeNull();
    await admin.from("usuarios").delete().eq("codigo", "USR-NEG-CONTROLE");
  });

  it("o operador LANÇA aula na turma que alcança — o T-02 nega só a de fora", async () => {
    const { error } = await cliente("operador").from("registros_aula").insert({
      codigo: "REG-POS-T02",
      data: "2026-04-13",
      turma_id: TURMA_EXPEDITA,
      curso_id: CURSO_EXPEDITO,
      unidade_ensino_id: UE_EXPEDITA,
      instrutor_id: INSTRUTOR_TESTE,
      categoria_normativa: "aula",
      tipo_atividade: "Aula",
      metodologia: "Exposição Oral",
      tempos_consumidos: 2,
    });
    expect(error).toBeNull();
    await admin.from("registros_aula").delete().eq("codigo", "REG-POS-T02");
  });
});

// =================================================================================================
// US3 · administrar contas ao longo do tempo
// =================================================================================================

describe("FR-015 / SC-008 · desativar corta o alcance na requisição seguinte", () => {
  // ⚠️ ESTE TESTE PASSA POR ENGANO SE A APLICAÇÃO GUARDAR PERFIL EM CACHE — ele abre conexão nova
  // a cada caso, e conexão nova nunca tem cache. Por isso o quickstart V-6 manda verificar TAMBÉM
  // no navegador. O que este prova é o lado do banco: `app.usuario_atual()` filtra por
  // `status = 'ativo'`, então o token existente para de resolver.
  it("a conta desativada zera o alcance sem precisar fechar o navegador", async () => {
    const alvo = "rls-visual@ciaara.teste";

    // Antes: alcança.
    const antes = await cliente("visualizacao").from("cursos").select("codigo");
    expect(antes.error).toBeNull();
    expect((antes.data ?? []).length).toBeGreaterThan(0);

    await admin.from("usuarios").update({ status: "inativo" }).eq("email", alvo);

    // Depois, com O MESMO cliente e O MESMO token: zero.
    const depois = await cliente("visualizacao").from("cursos").select("codigo");
    expect(depois.error).toBeNull();
    expect(depois.data).toEqual([]);

    await admin.from("usuarios").update({ status: "ativo" }).eq("email", alvo);
  });
});

describe("FR-016 · o último Admin não se desativa nem se rebaixa", () => {
  it("(NEGATIVO) desativar o último Admin ativo é recusado PELO BANCO", async () => {
    // Só existe um Admin nesta suíte, e é o que torna o teste possível sem montar cenário.
    const { error } = await admin
      .from("usuarios")
      .update({ status: "inativo" })
      .eq("email", "rls-admin@ciaara.teste");

    // ⚠️ Recusado inclusive para `service_role` — que ignora a RLS inteira. O gatilho não é
    // policy justamente por isso: ele vale para quem a RLS não alcança.
    expect(error).not.toBeNull();
    expect(error?.message).toMatch(/ultima conta Admin/i);
  });

  it("(NEGATIVO) rebaixar o último Admin também é recusado", async () => {
    const { error } = await admin
      .from("usuarios")
      .update({ perfil: "operador" })
      .eq("email", "rls-admin@ciaara.teste");
    expect(error).not.toBeNull();
  });

  it("controle positivo: com DOIS Admins, desativar um passa", async () => {
    await admin.from("usuarios").insert({
      codigo: "USR-ADMIN-2",
      email: "rls-admin2@ciaara.teste",
      nome: "Segundo Admin",
      perfil: "admin",
      escopo_curso: "geral",
    });

    const { error } = await admin
      .from("usuarios")
      .update({ status: "inativo" })
      .eq("email", "rls-admin2@ciaara.teste");
    expect(error).toBeNull();

    await admin.from("usuarios").delete().eq("codigo", "USR-ADMIN-2");
  });
});

describe("FR-017 · vincular curso muda o alcance imediatamente", () => {
  it("o Encarregado de Curso passa a enxergar o curso recém-vinculado", async () => {
    const antes = await cliente("encarregado_curso").from("turmas").select("codigo");
    const quantasAntes = (antes.data ?? []).length;

    const { data: linha } = await admin
      .from("usuarios")
      .select("id")
      .eq("email", "rls-enc-curso@ciaara.teste")
      .single();

    await admin.from("usuario_curso").insert({
      codigo: "UC-FR017",
      usuario_id: linha!.id,
      curso_id: CURSO_REGULAR,
    });

    const depois = await cliente("encarregado_curso").from("turmas").select("codigo");
    expect((depois.data ?? []).length).toBeGreaterThan(quantasAntes);

    await admin.from("usuario_curso").delete().eq("codigo", "UC-FR017");
  });
});

// =================================================================================================
// SC-006 e SC-007 · a matriz é dado, e ocultar não é proteger
// =================================================================================================

describe("SC-006 · alterar a matriz muda o comportamento sem deploy nem migration", () => {
  it("tirar a linha de `perfil_permissao` muda a policy na consulta seguinte", async () => {
    const antes = await cliente("visualizacao").from("cursos").select("codigo");
    expect((antes.data ?? []).length).toBeGreaterThan(0);

    // Um UPDATE. Nenhum deploy, nenhuma migration.
    await admin
      .from("perfil_permissao")
      .update({ permitido: false })
      .eq("perfil", "visualizacao")
      .eq("recurso", "cursos")
      .eq("acao", "ler");

    const depois = await cliente("visualizacao").from("cursos").select("codigo");
    expect(depois.data).toEqual([]);

    await admin
      .from("perfil_permissao")
      .update({ permitido: true })
      .eq("perfil", "visualizacao")
      .eq("recurso", "cursos")
      .eq("acao", "ler");

    const restaurado = await cliente("visualizacao").from("cursos").select("codigo");
    expect((restaurado.data ?? []).length).toBeGreaterThan(0);
  });
});

describe("SC-007 (parte b) · a ação invocada FORA da tela é negada pelo banco", () => {
  // ⚠️ A parte (a) — o botão some — é do e2e. As duas são provadas SEPARADAMENTE de propósito:
  // provar só (a) é provar cortesia; provar só (b) é deixar a tela oferecer o que não funciona.
  // Este teste não passa por tela nenhuma: é chamada direta à interface de dados.
  /*
   * ⚠️ A LINHA VAI COMPLETA, E O CÓDIGO DO ERRO É CONFERIDO — emenda do `FR-044` (spec 009, T015).
   * Escrito como estava, com a linha incompleta e só `error not null`, este caso passaria a partir da
   * migration 2 desta fatia pelo motivo ERRADO: `modalidade` e `duracao_dias` viram obrigatórias, e o
   * banco devolveria `23502` (coluna nula) ANTES de a policy ser consultada. O teste ficaria verde
   * **com a RLS desligada** — que é exatamente o modo de falha que esta suíte existe para impedir.
   * Mandando a linha inteira, o único motivo possível de recusa é a política: `42501`.
   */
  it("o `visualizacao` não cria curso mesmo chamando a interface de dados diretamente", async () => {
    const { error } = await cliente("visualizacao").from("cursos").insert({
      codigo: "RLS-FORA-DA-TELA",
      nome_curso: "Criado Por Fora",
      classificacao: "regular",
      modalidade: "presencial",
      duracao_dias: 30,
    });
    expect(error?.code, "a criação de curso pelo `visualizacao` não foi negada pela policy").toBe(
      "42501",
    );
  });
});

describe("FR-010.1 · desativar instrutor não toca a conta", () => {
  // ⚠️ SÃO DOIS CADASTROS COM CICLOS DE VIDA DIFERENTES. Desativar o docente diz que ele não recebe
  // aula nova — não que perdeu o acesso. O Épico 3 decidiu o mesmo na direção inversa: usuário
  // ligado a instrutor inativo mantém o vínculo, e a tela mostra a situação.
  //
  // ⚠️ A DESATIVAÇÃO VAI PELA SESSÃO DO ADMIN, e não pela `service_role`: um gatilho que desativasse
  // a conta em cascata só dispararia pelo caminho real, e é esse caminho que precisa ficar provado.
  const EMAIL = "rls-visual@ciaara.teste";
  let idDoInstrutor = "";

  beforeAll(async () => {
    await admin.from("usuarios").update({ instrutor_id: null }).eq("email", EMAIL);
    await admin.from("instrutores").delete().eq("codigo", "RLS-INS-VIN");
    const { data, error } = await admin
      .from("instrutores")
      .insert({
        codigo: "RLS-INS-VIN",
        posto_graduacao: "CT",
        esp_hab_obs: "-EF",
        nome_completo: "Instrutor Com Conta",
        categoria: "Militar",
        om: "CIAARA",
      })
      .select("id")
      .single();
    if (error) throw new Error(`falha ao criar instrutor vinculado: ${error.message}`);
    idDoInstrutor = data.id as string;
    const { error: erroVinculo } = await admin
      .from("usuarios")
      .update({ instrutor_id: idDoInstrutor })
      .eq("email", EMAIL);
    if (erroVinculo) throw new Error(`falha ao vincular: ${erroVinculo.message}`);
  });

  afterAll(async () => {
    await admin.from("usuarios").update({ instrutor_id: null }).eq("email", EMAIL);
    await admin.from("instrutores").delete().eq("codigo", "RLS-INS-VIN");
  });

  it("com o instrutor vinculado desativado, a conta segue ativa, vinculada, e alcança o mesmo", async () => {
    const antes = await cliente("visualizacao").from("cursos").select("codigo").order("codigo");
    expect(
      (antes.data ?? []).length,
      "controle: a sessão precisa alcançar algo antes",
    ).toBeGreaterThan(0);

    const { data: desativado, error } = await cliente("admin")
      .from("instrutores")
      .update({ status: "inativo" })
      .eq("id", idDoInstrutor)
      .select("status");
    expect(error).toBeNull();
    expect(desativado?.[0]?.status, "a desativação pela sessão do admin não gravou").toBe(
      "inativo",
    );

    const { data: conta } = await admin
      .from("usuarios")
      .select("status, instrutor_id")
      .eq("email", EMAIL)
      .single();
    expect(conta?.status, "desativar o instrutor desativou a conta em cascata").toBe("ativo");
    expect(conta?.instrutor_id, "desativar o instrutor desfez o vínculo").toBe(idDoInstrutor);

    const depois = await cliente("visualizacao").from("cursos").select("codigo").order("codigo");
    expect(depois.data, "a sessão perdeu alcance quando o instrutor foi desativado").toEqual(
      antes.data,
    );

    // Reativar (FR-010) volta o cadastro sem mexer na conta, pelo mesmo caminho.
    const { error: erroReativar } = await cliente("admin")
      .from("instrutores")
      .update({ status: "ativo" })
      .eq("id", idDoInstrutor);
    expect(erroReativar).toBeNull();
  });
});

describe("FR-022 · painel de disciplinas — sincronizar habilitações", () => {
  // ⚠️ AS REGRAS SÃO AS DA SPEC 019 DA v2.0: desmarcar inativa e nunca apaga (FR-009); marcada sem
  // vínculo é criada (FR-010); marcada com vínculo inativo é reativada, sem duplicar (FR-011); e
  // vínculo com disciplina descontinuada fica como está (FR-013).
  //
  // ⚠️ PELA SESSÃO DO ADMIN, e não pela `service_role`: a função é SECURITY INVOKER, e é a RLS com JWT
  // de verdade que decide. A `service_role` só monta a amostra e confere o que ficou gravado.
  const CODIGOS_DISC = ["RLS-DISC-HAB1", "RLS-DISC-HAB2", "RLS-DISC-HAB3"];
  let instrutorId = "";
  const disc: Record<string, string> = {};

  const vinculos = async () => {
    const { data } = await admin
      .from("instrutor_disciplina")
      .select("codigo, disciplina_id, status")
      .eq("instrutor_id", instrutorId)
      .order("codigo");
    return data ?? [];
  };

  const limparAmostra = async () => {
    const { data: ins } = await admin.from("instrutores").select("id").eq("codigo", "RLS-INS-HAB");
    for (const i of ins ?? []) {
      await admin.from("instrutor_disciplina").delete().eq("instrutor_id", i.id);
    }
    await admin.from("disciplinas").delete().in("codigo", CODIGOS_DISC);
    await admin.from("instrutores").delete().eq("codigo", "RLS-INS-HAB");
  };

  beforeAll(async () => {
    await limparAmostra();
    const { data: ins, error } = await admin
      .from("instrutores")
      .insert({
        codigo: "RLS-INS-HAB",
        posto_graduacao: "CT",
        esp_hab_obs: "-EF",
        nome_completo: "Instrutor Do Painel",
        categoria: "Militar",
        om: "CIAARA",
      })
      .select("id")
      .single();
    if (error) throw new Error(`falha ao criar instrutor do painel: ${error.message}`);
    instrutorId = ins.id as string;

    const { data: ds, error: erroD } = await admin
      .from("disciplinas")
      .insert(
        CODIGOS_DISC.map((codigo, n) => ({
          codigo,
          curso_id: CURSO_REGULAR,
          cod_disciplina: `HAB-${n + 1}`,
          nome_disciplina: `Disciplina Do Painel ${n + 1}`,
          carga_horaria_tempos: 10,
          status: n === 2 ? "inativo" : "ativo",
        })),
      )
      .select("id, codigo");
    if (erroD) throw new Error(`falha ao criar disciplinas do painel: ${erroD.message}`);
    for (const d of ds ?? []) disc[d.codigo as string] = d.id as string;

    // HAB2 já teve vínculo, desmarcado antes; HAB3 é disciplina inativa com vínculo ainda ativo.
    const { error: erroV } = await admin.from("instrutor_disciplina").insert([
      {
        codigo: "VIN-RLSHAB2",
        instrutor_id: instrutorId,
        disciplina_id: disc["RLS-DISC-HAB2"],
        status: "inativo",
      },
      {
        codigo: "VIN-RLSHAB3",
        instrutor_id: instrutorId,
        disciplina_id: disc["RLS-DISC-HAB3"],
        status: "ativo",
      },
    ]);
    if (erroV) throw new Error(`falha ao criar vínculos do painel: ${erroV.message}`);
  });

  afterAll(async () => {
    await limparAmostra();
  });

  it("marcar cria o novo, reativa o antigo sem duplicar, e não toca a disciplina inativa", async () => {
    const { data, error } = await cliente("admin").rpc("sincronizar_habilitacoes", {
      p_instrutor_id: instrutorId,
      p_disciplinas: [disc["RLS-DISC-HAB1"], disc["RLS-DISC-HAB2"]],
    });
    expect(error).toBeNull();
    expect(data).toEqual({ criados: 1, reativados: 1, inativados: 0 });

    const linhas = await vinculos();
    const deHab2 = linhas.filter((l) => l.disciplina_id === disc["RLS-DISC-HAB2"]);
    expect(deHab2, "reativar duplicou o vínculo (FR-011)").toHaveLength(1);
    expect(deHab2[0]?.status).toBe("ativo");

    const criado = linhas.find((l) => l.disciplina_id === disc["RLS-DISC-HAB1"]);
    expect(criado?.status).toBe("ativo");
    expect(criado?.codigo, "o vínculo novo não recebeu o código VIN-NNNNNN").toMatch(/^VIN-\d{6}$/);

    const deHab3 = linhas.find((l) => l.disciplina_id === disc["RLS-DISC-HAB3"]);
    expect(deHab3?.status, "a disciplina inativa foi tocada (FR-013)").toBe("ativo");
  });

  it("desmarcar inativa e não apaga", async () => {
    const { data, error } = await cliente("admin").rpc("sincronizar_habilitacoes", {
      p_instrutor_id: instrutorId,
      p_disciplinas: [disc["RLS-DISC-HAB2"]],
    });
    expect(error).toBeNull();
    expect(data).toEqual({ criados: 0, reativados: 0, inativados: 1 });

    const deHab1 = (await vinculos()).filter((l) => l.disciplina_id === disc["RLS-DISC-HAB1"]);
    expect(deHab1, "desmarcar apagou o vínculo (FR-009, RN-INST-05)").toHaveLength(1);
    expect(deHab1[0]?.status).toBe("inativo");
  });

  it("marcar disciplina inativa é recusado", async () => {
    const { error } = await cliente("admin").rpc("sincronizar_habilitacoes", {
      p_instrutor_id: instrutorId,
      p_disciplinas: [disc["RLS-DISC-HAB3"]],
    });
    expect(error?.code).toBe("22023");
  });

  it("(NEGATIVO) o perfil de visualização não sincroniza, e nada muda", async () => {
    const antes = await vinculos();
    const { error } = await cliente("visualizacao").rpc("sincronizar_habilitacoes", {
      p_instrutor_id: instrutorId,
      p_disciplinas: [],
    });
    expect(error?.code, "a sincronização não foi negada pelo banco").toBe("42501");
    expect(await vinculos()).toEqual(antes);
  });
});

describe("Regra 4, exceção · exclusão permanente só de instrutor sem histórico", () => {
  // > "Autorização de Bernardo Villas Boas, 15/09/2026: fica autorizada a exclusão permanente de
  // > instrutor, delimitada a registro SEM HISTÓRICO NENHUM. [...] Instrutor com qualquer aula lançada,
  // > atribuição, vínculo de habilitação ou conta de acesso ligada continua não podendo ser excluído —
  // > só desativado."
  //
  // ⚠️ PELA SESSÃO REAL DE CADA PERFIL. A função é SECURITY DEFINER com porteiro: é o JWT que diz quem
  // chama. A `service_role` só monta a amostra e confere, depois, o que ficou no banco.
  const EMAIL_CONTA = "rls-chefe@ciaara.teste";
  const CODIGOS = [
    "RLS-EXC-LIMPO",
    "RLS-EXC-AULA",
    "RLS-EXC-ATRIB",
    "RLS-EXC-VINC",
    "RLS-EXC-CONTA",
  ];
  const id: Record<string, string> = {};

  const existe = async (codigo: string) => {
    const { data } = await admin.from("instrutores").select("id").eq("codigo", codigo);
    return (data ?? []).length === 1;
  };

  const limparAmostra = async () => {
    await admin.from("usuarios").update({ instrutor_id: null }).eq("email", EMAIL_CONTA);
    await admin.from("registros_aula").delete().eq("codigo", "REG-RLS-EXC");
    await admin.from("turma_disciplina_instrutor").delete().eq("codigo", "TDI-RLS-EXC");
    await admin.from("turma_disciplina").delete().eq("codigo", "TD-RLS-EXC");
    await admin.from("instrutor_disciplina").delete().eq("codigo", "VIN-RLS-EXC");
    await admin.from("disciplinas").delete().eq("codigo", "RLS-DISC-EXC");
    await admin.from("instrutores").delete().in("codigo", CODIGOS);
  };

  beforeAll(async () => {
    await limparAmostra();
    const { data: ins, error } = await admin
      .from("instrutores")
      .insert(
        CODIGOS.map((codigo) => ({
          codigo,
          posto_graduacao: "CT",
          esp_hab_obs: "-EF",
          nome_completo: `Instrutor ${codigo}`,
          categoria: "Militar",
          om: "CIAARA",
        })),
      )
      .select("id, codigo");
    if (error) throw new Error(`falha ao criar instrutores da exclusão: ${error.message}`);
    for (const i of ins ?? []) id[i.codigo as string] = i.id as string;

    const { data: disc, error: erroD } = await admin
      .from("disciplinas")
      .insert({
        codigo: "RLS-DISC-EXC",
        curso_id: CURSO_EXPEDITO,
        cod_disciplina: "EXC-1",
        nome_disciplina: "Disciplina Da Exclusao",
        carga_horaria_tempos: 10,
      })
      .select("id")
      .single();
    if (erroD) throw new Error(`falha ao criar disciplina da exclusão: ${erroD.message}`);

    const { data: td, error: erroTd } = await admin
      .from("turma_disciplina")
      .insert({ codigo: "TD-RLS-EXC", turma_id: TURMA_EXPEDITA, disciplina_id: disc.id })
      .select("id")
      .single();
    if (erroTd) throw new Error(`falha ao criar turma_disciplina: ${erroTd.message}`);

    const passos = await Promise.all([
      admin.from("registros_aula").insert({
        codigo: "REG-RLS-EXC",
        data: "2026-04-14",
        turma_id: TURMA_EXPEDITA,
        curso_id: CURSO_EXPEDITO,
        unidade_ensino_id: UE_EXPEDITA,
        instrutor_id: id["RLS-EXC-AULA"],
        categoria_normativa: "aula",
        tipo_atividade: "Aula",
        metodologia: "Exposição Oral",
        tempos_consumidos: 2,
      }),
      admin.from("turma_disciplina_instrutor").insert({
        codigo: "TDI-RLS-EXC",
        turma_disciplina_id: td.id,
        instrutor_id: id["RLS-EXC-ATRIB"],
        status: "inativo",
      }),
      admin.from("instrutor_disciplina").insert({
        codigo: "VIN-RLS-EXC",
        instrutor_id: id["RLS-EXC-VINC"],
        disciplina_id: disc.id,
        status: "inativo",
      }),
      admin.from("usuarios").update({ instrutor_id: id["RLS-EXC-CONTA"] }).eq("email", EMAIL_CONTA),
    ]);
    for (const p of passos) {
      if (p.error) throw new Error(`falha ao montar o histórico: ${p.error.message}`);
    }
  });

  afterAll(async () => {
    await limparAmostra();
  });

  it.each([
    ["RLS-EXC-AULA", "aula_lancada"],
    ["RLS-EXC-ATRIB", "atribuicao"],
    ["RLS-EXC-VINC", "vinculo_de_habilitacao"],
    ["RLS-EXC-CONTA", "conta_de_acesso"],
  ])(
    "(NEGATIVO) %s tem histórico (%s): o admin não exclui, e o banco diz por quê",
    async (codigo, chave) => {
      const { data: impedimentos } = await cliente("admin").rpc(
        "impedimentos_de_exclusao_do_instrutor",
        { p_instrutor_id: id[codigo] },
      );
      expect(impedimentos).toEqual([chave]);

      const { error } = await cliente("admin").rpc("excluir_instrutor", {
        p_instrutor_id: id[codigo],
        p_codigo_confirmacao: codigo,
      });
      expect(error?.code, "a exclusão de instrutor com histórico não foi negada").toBe("23503");
      expect(error?.message).toContain(chave);
      expect(await existe(codigo), "o instrutor com histórico sumiu").toBe(true);
    },
  );

  it("(NEGATIVO) a conta ligada não é tocada pela recusa", async () => {
    const { data } = await admin
      .from("usuarios")
      .select("status, instrutor_id")
      .eq("email", EMAIL_CONTA)
      .single();
    expect(data?.status).toBe("ativo");
    expect(data?.instrutor_id).toBe(id["RLS-EXC-CONTA"]);
  });

  it.each(["encarregado_orientacao_pedagogica", "visualizacao"] as const)(
    "(NEGATIVO) %s não exclui nem o instrutor limpo",
    async (perfil) => {
      const { error } = await cliente(perfil).rpc("excluir_instrutor", {
        p_instrutor_id: id["RLS-EXC-LIMPO"],
        p_codigo_confirmacao: "RLS-EXC-LIMPO",
      });
      expect(error?.code, `${perfil} excluiu instrutor`).toBe("42501");
      expect(await existe("RLS-EXC-LIMPO")).toBe(true);
    },
  );

  it("(NEGATIVO) com o código errado, nem o admin exclui", async () => {
    const { error } = await cliente("admin").rpc("excluir_instrutor", {
      p_instrutor_id: id["RLS-EXC-LIMPO"],
      p_codigo_confirmacao: "RLS-EXC-OUTRO",
    });
    expect(error?.code).toBe("22023");
    expect(await existe("RLS-EXC-LIMPO")).toBe(true);
  });

  it("(NEGATIVO) nem a exceção abre DELETE direto na tabela", async () => {
    const { data, error } = await cliente("admin")
      .from("instrutores")
      .delete()
      .eq("id", id["RLS-EXC-LIMPO"])
      .select("id");
    expect(error !== null || (data ?? []).length === 0, "DELETE direto apagou").toBe(true);
    expect(await existe("RLS-EXC-LIMPO")).toBe(true);
  });

  it("controle positivo: o admin exclui o instrutor limpo, com o código, e ele some do banco", async () => {
    const { data, error } = await cliente("admin").rpc("excluir_instrutor", {
      p_instrutor_id: id["RLS-EXC-LIMPO"],
      p_codigo_confirmacao: "RLS-EXC-LIMPO",
    });
    expect(error).toBeNull();
    expect(data).toMatchObject({ codigo: "RLS-EXC-LIMPO" });
    expect(await existe("RLS-EXC-LIMPO"), "o instrutor limpo continua no banco").toBe(false);
  });
});
