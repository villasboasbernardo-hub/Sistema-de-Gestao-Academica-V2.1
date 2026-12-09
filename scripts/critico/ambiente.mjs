/**
 * O ambiente do testador crítico — SÓ O STACK LOCAL, e a recusa é explícita.
 *
 * Tudo em `scripts/critico/` lê o endereço e as chaves do `supabase status`, nunca do `.env.local`:
 * o `.env.local` aponta para o Supabase REMOTO (achado 3 do Épico 3, que continua valendo), e um
 * script que o lesse por descuido falaria com o banco errado sem erro nenhum. Do `.env.local` sai
 * UMA variável só, `CRITICO_SENHA_LOCAL`, que é a senha das nove contas de teste — ela fica lá
 * porque o arquivo está fora do git, e é gerada por `semear_usuarios_locais.mjs` na primeira vez.
 *
 * ⚠️ **A RECUSA VALE EM TODO SCRIPT DESTA PASTA, e é a mesma dos scripts de manutenção**
 *    (`dado_do_remoto.py`, `conta_local.py`, `dev-local.mjs`): endereço que não seja
 *    `127.0.0.1`/`localhost` → o script para antes de tocar em qualquer coisa. Pedido de Bernardo
 *    Villas Boas de 09/12/2026 (spec 036): "nada no remoto: sem --linked, sem db push, sem conta
 *    no Supabase remoto".
 */
import { execSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, appendFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");

/** A porta do sistema durante a rodada — nem a 3000 (quem confere) nem a 3100 (a ponta a ponta). */
export const PORTA_CRITICO = process.env.PORTA_CRITICO ?? "3200";
export const URL_DO_SISTEMA = `http://localhost:${PORTA_CRITICO}`;

/** A pasta de estado da rodada (pid do servidor, cópia usada). Fora do git (`.gitignore`). */
export const PASTA_DE_ESTADO = resolve(RAIZ, ".critico");

/** Os nove perfis do enum `perfil_usuario` — a semente cria uma conta por perfil. */
export const PERFIS = [
  "admin",
  "chefe_departamento_ensino",
  "encarregado_administracao_academica",
  "ajudante_administracao_academica",
  "encarregado_orientacao_pedagogica",
  "ajudante_orientacao_pedagogica",
  "encarregado_curso",
  "operador",
  "visualizacao",
];

/** O e-mail da conta de teste de um perfil. O domínio `.local` não é roteável de propósito. */
export function emailDoPerfil(perfil) {
  return `critico.${perfil}@teste.local`;
}

/**
 * A pergunta que decide se um endereço é local. É função pura para o teste de unidade a provar
 * nos dois sentidos — `tests/unidade/critico-so-local.test.ts`.
 */
export function ehEnderecoLocal(url) {
  try {
    const { hostname, protocol } = new URL(url);
    if (!/^https?:$/.test(protocol)) return false;
    return hostname === "127.0.0.1" || hostname === "localhost" || hostname === "[::1]";
  } catch {
    return false;
  }
}

/**
 * O que o `supabase status -o env` diz. Nenhuma chave escrita no arquivo.
 *
 * `CRITICO_SUPABASE_STATUS` substitui a saída do CLI — serve ao teste de unidade, que precisa ver
 * a recusa sem subir stack nenhum.
 */
export function lerStackLocal() {
  const saida =
    process.env.CRITICO_SUPABASE_STATUS ??
    execSync("supabase status -o env", { encoding: "utf-8", stdio: ["ignore", "pipe", "pipe"] });
  const mapa = {};
  for (const linha of saida.split("\n")) {
    const corte = linha.indexOf("=");
    if (corte <= 0) continue;
    mapa[linha.slice(0, corte).trim()] = linha
      .slice(corte + 1)
      .trim()
      .replace(/^"|"$/g, "");
  }
  const url = mapa.API_URL;
  if (!url)
    throw new Recusa(
      "o `supabase status` nao trouxe API_URL. O stack local esta de pe? `pnpm db:start`.",
      2,
    );
  if (!ehEnderecoLocal(url)) {
    throw new Recusa(
      `o \`supabase status\` aponta para ${url}, que nao e o stack local. ` +
        "Os scripts do testador critico so rodam contra o Docker desta maquina.",
      3,
    );
  }
  // ⚠️ O NOME DA CHAVE MUDOU ENTRE VERSÕES DO CLI, e os dois são aceitos (como em `conta_local.py`).
  const servico = mapa.SECRET_KEY ?? mapa.SERVICE_ROLE_KEY;
  const publica = mapa.PUBLISHABLE_KEY ?? mapa.ANON_KEY;
  if (!servico || !publica || !mapa.DB_URL) {
    throw new Recusa(
      "o `supabase status` nao trouxe as chaves (SECRET_KEY/SERVICE_ROLE_KEY, PUBLISHABLE_KEY/ANON_KEY, DB_URL).",
      2,
    );
  }
  return { url, servico, publica, bancoUrl: mapa.DB_URL };
}

/** Recusa com código de saída — quem chama imprime `[RECUSADO]` e sai com o código. */
export class Recusa extends Error {
  constructor(mensagem, codigo = 1) {
    super(mensagem);
    this.codigo = codigo;
  }
}

const CHAVE_DA_SENHA = "CRITICO_SENHA_LOCAL";

/**
 * A senha das contas de teste, lida do `.env.local` (fora do git). Ausente, ela é GERADA e gravada
 * lá — nunca impressa, nunca no repositório. A mesma senha vale para as nove contas: são contas de
 * um banco descartável, e nove senhas diferentes só atrapalhariam quem as digita.
 */
export function senhaDasContasDeTeste({ gerarSeFaltar = false } = {}) {
  const doAmbiente = process.env[CHAVE_DA_SENHA]?.trim();
  if (doAmbiente) return doAmbiente;
  const arquivo = resolve(RAIZ, ".env.local");
  if (existsSync(arquivo)) {
    for (const linha of readFileSync(arquivo, "utf-8").split("\n")) {
      const m = linha.match(new RegExp(`^\\s*${CHAVE_DA_SENHA}\\s*=\\s*(.+?)\\s*$`));
      if (m) return m[1].replace(/^["']|["']$/g, "");
    }
  }
  if (!gerarSeFaltar) {
    throw new Recusa(
      `${CHAVE_DA_SENHA} nao esta no .env.local. Rode antes: node scripts/critico/semear_usuarios_locais.mjs`,
      4,
    );
  }
  // 20 caracteres de base64url: acima do mínimo de 12 da política, sem caractere que o shell confunda.
  const senha = randomBytes(15).toString("base64url");
  appendFileSync(
    arquivo,
    `\n# Senha das nove contas de teste do testador critico (so no stack LOCAL; gerada por scripts/critico).\n${CHAVE_DA_SENHA}="${senha}"\n`,
    "utf-8",
  );
  return senha;
}

/** Pedido à API do Supabase LOCAL com a chave de serviço (ignora a RLS — só aqui, só local). */
export async function api(stack, caminho, { metodo = "GET", corpo, cabecalhos = {} } = {}) {
  const resposta = await fetch(`${stack.url}${caminho}`, {
    method: metodo,
    headers: {
      apikey: stack.servico,
      Authorization: `Bearer ${stack.servico}`,
      "Content-Type": "application/json",
      ...cabecalhos,
    },
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
  });
  const texto = await resposta.text();
  if (!resposta.ok) {
    throw new Error(`${metodo} ${caminho} devolveu ${resposta.status}: ${texto.slice(0, 300)}`);
  }
  return texto ? JSON.parse(texto) : null;
}

/** Imprime a recusa no padrão dos scripts de manutenção e devolve o código de saída. */
export function tratarRecusa(erro) {
  if (erro instanceof Recusa) {
    console.error(`[RECUSADO] ${erro.message}`);
    return erro.codigo;
  }
  console.error(`[ABORTADO] ${erro?.message ?? erro}`);
  return 1;
}
