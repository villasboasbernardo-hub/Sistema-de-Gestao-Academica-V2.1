/**
 * As NOVE contas de teste do testador crítico, uma por perfil — SÓ NO STACK LOCAL, idempotente.
 *
 *     node scripts/critico/semear_usuarios_locais.mjs
 *
 * O QUÊ   : para cada valor do enum `perfil_usuario`, garante a credencial `critico.<perfil>@teste.local`
 *           no Auth LOCAL, a linha de `usuarios` com o perfil, e o vínculo entre as duas. A senha é
 *           `CRITICO_SENHA_LOCAL` do `.env.local` — gerada e gravada lá na primeira vez, nunca no git,
 *           nunca impressa aqui. Rodar de novo não duplica: cada passo confere antes de escrever, e a
 *           conta que já existe é posta no estado esperado (senha, perfil, ativa, sem troca obrigatória).
 *
 * PARA QUÊ: o agente `testador-critico` entra no sistema com cada perfil e julga o que vê. Sem conta
 *           por perfil não há como provar o que cada um alcança — e cadastrar nove contas pela tela a
 *           cada rodada é o atrito que faz a rodada não acontecer.
 *
 * ⚠️ **SÓ LOCAL** — `lerStackLocal()` recusa qualquer endereço que não seja 127.0.0.1/localhost, ANTES
 *    de qualquer escrita (pedido de Bernardo Villas Boas, 09/12/2026, spec 036). Usa a chave de serviço
 *    do Docker desta máquina: um dos três usos autorizados do `CLAUDE.md` (script de manutenção
 *    versionado, rodado à mão).
 *
 * ⚠️ **A CONTA NASCE SEM A TROCA OBRIGATÓRIA DE SENHA** (`app_metadata.trocar_senha = false`), ao
 *    contrário do cadastro pelo Admin (`FR-035`): a troca é um percurso do primeiro acesso de uma
 *    pessoa, e aqui a pessoa é um agente que precisa chegar à tela que vai criticar. O percurso do
 *    primeiro acesso continua sendo testado pela ponta a ponta e pelo guia de testes.
 *
 * ⚠️ **O ENCARREGADO DE CURSO PRECISA DE CURSO** — sem vínculo em `usuario_curso` ele entra e não vê
 *    nada (gotcha 4: RLS que nega em silêncio). A semente liga a conta a UM curso: o de
 *    `CRITICO_CURSO_DO_ENCARREGADO` (código do curso), ou o primeiro curso regular ativo em ordem de
 *    código. O Operador fica com escopo `geral` (vê todos), como a `usuarios_escopo_coerente` exige.
 */
import {
  PERFIS,
  Recusa,
  api,
  emailDoPerfil,
  lerStackLocal,
  senhaDasContasDeTeste,
  tratarRecusa,
} from "./ambiente.mjs";

/** Rótulos dos nove perfis — os mesmos de `lib/dominio/perfis.ts`, para o nome da conta. */
const ROTULOS = {
  admin: "Administrador do sistema",
  chefe_departamento_ensino: "Chefe do Departamento de Ensino",
  encarregado_administracao_academica: "Encarregado da Administração Acadêmica",
  ajudante_administracao_academica: "Ajudante da Administração Acadêmica",
  encarregado_orientacao_pedagogica: "Encarregado da Orientação Pedagógica",
  ajudante_orientacao_pedagogica: "Ajudante da Orientação Pedagógica",
  encarregado_curso: "Encarregado de Curso",
  operador: "Operador",
  visualizacao: "Visualização",
};

async function contaDoAuth(stack, email) {
  // `listUsers` PAGINA (padrão 50) — varrer até acabar, como `conta_local.py` (lição de 23/09/2026).
  for (let pagina = 1; ; pagina += 1) {
    const dados = await api(stack, `/auth/v1/admin/users?page=${pagina}&per_page=200`);
    const usuarios = dados?.users ?? [];
    const achada = usuarios.find((u) => (u.email ?? "").toLowerCase() === email);
    if (achada) return achada;
    if (usuarios.length < 200) return null;
  }
}

async function cursoDoEncarregado(stack) {
  const codigo = process.env.CRITICO_CURSO_DO_ENCARREGADO?.trim();
  const filtro = codigo
    ? `codigo=eq.${encodeURIComponent(codigo)}`
    : "status=eq.ativo&classificacao=eq.regular&order=codigo.asc&limit=1";
  let cursos = await api(stack, `/rest/v1/cursos?select=id,codigo&${filtro}`);
  if (!cursos?.length && !codigo) {
    cursos = await api(
      stack,
      "/rest/v1/cursos?select=id,codigo&status=eq.ativo&order=codigo.asc&limit=1",
    );
  }
  if (!cursos?.length) {
    throw new Recusa(
      codigo
        ? `o curso ${codigo} (CRITICO_CURSO_DO_ENCARREGADO) nao existe no banco local.`
        : "nao ha curso ativo no banco local para ligar ao Encarregado de Curso. Restaure a copia do remoto antes.",
      5,
    );
  }
  return cursos[0];
}

async function garantirConta(stack, perfil, senha, indice) {
  const email = emailDoPerfil(perfil);
  const feito = [];

  // ------------------------------------------------------------------ 1. a credencial
  let conta = await contaDoAuth(stack, email);
  const corpo = {
    email,
    password: senha,
    email_confirm: true,
    app_metadata: { trocar_senha: false },
  };
  if (conta) {
    await api(stack, `/auth/v1/admin/users/${conta.id}`, { metodo: "PUT", corpo });
    feito.push("credencial: ja existia (senha e marca conferidas)");
  } else {
    conta = await api(stack, "/auth/v1/admin/users", { metodo: "POST", corpo });
    feito.push("credencial: CRIADA");
  }

  // ------------------------------------------------------------------ 2. a linha de usuarios
  const consulta = `/rest/v1/usuarios?email=eq.${encodeURIComponent(email)}&select=id,codigo,perfil,status,auth_user_id`;
  let [linha] = (await api(stack, consulta)) ?? [];
  if (linha) {
    const ajuste = {};
    if (linha.perfil !== perfil) ajuste.perfil = perfil;
    if (linha.status !== "ativo") ajuste.status = "ativo";
    if (linha.auth_user_id !== conta.id) ajuste.auth_user_id = conta.id;
    if (Object.keys(ajuste).length) {
      await api(stack, `/rest/v1/usuarios?id=eq.${linha.id}`, { metodo: "PATCH", corpo: ajuste });
      feito.push(
        `cadastro: ja existia (${linha.codigo}), ajustado: ${Object.keys(ajuste).join(", ")}`,
      );
    } else {
      feito.push(`cadastro: ja existia (${linha.codigo})`);
    }
  } else {
    const codigo = `USR-CRITICO-${String(indice + 1).padStart(2, "0")}`;
    const nome = `Testador crítico — ${ROTULOS[perfil]}`;
    await api(stack, "/rest/v1/usuarios", {
      metodo: "POST",
      corpo: {
        codigo,
        email,
        nome,
        nome_exibicao: nome,
        perfil,
        escopo_curso: "geral",
        auth_user_id: conta.id,
      },
      cabecalhos: { Prefer: "return=minimal" },
    });
    [linha] = await api(stack, consulta);
    feito.push(`cadastro: CRIADO (${codigo})`);
  }

  // ------------------------------------------------------------------ 3. o curso do Encarregado
  if (perfil === "encarregado_curso") {
    const vinculos = await api(
      stack,
      `/rest/v1/usuario_curso?usuario_id=eq.${linha.id}&select=id,curso_id,status`,
    );
    if (vinculos?.length) {
      feito.push(`curso: ja ligado a ${vinculos.length} curso(s)`);
    } else {
      const curso = await cursoDoEncarregado(stack);
      await api(stack, "/rest/v1/usuario_curso", {
        metodo: "POST",
        corpo: {
          codigo: `UC-${linha.id.slice(0, 8)}-${curso.id.slice(0, 8)}`,
          usuario_id: linha.id,
          curso_id: curso.id,
        },
        cabecalhos: { Prefer: "return=minimal" },
      });
      feito.push(`curso: LIGADO a ${curso.codigo}`);
    }
  }

  console.log(`  ${perfil.padEnd(38)} ${email}\n      ${feito.join(" · ")}`);
}

async function main() {
  const stack = lerStackLocal();
  const senha = senhaDasContasDeTeste({ gerarSeFaltar: true });
  console.log(`[critico] semeando as ${PERFIS.length} contas de teste em ${stack.url} (so local)`);
  for (const [indice, perfil] of PERFIS.entries()) {
    await garantirConta(stack, perfil, senha, indice);
  }
  console.log(
    "\nPRONTO. As nove contas entram com a senha de CRITICO_SENHA_LOCAL (no .env.local, fora do git).",
  );
  return 0;
}

main().then(
  (codigo) => process.exit(codigo),
  (erro) => process.exit(tratarRecusa(erro)),
);
