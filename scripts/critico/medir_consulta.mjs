/**
 * MEDIR CONSULTA — `EXPLAIN ANALYZE` de uma consulta no banco LOCAL, para o testador crítico separar lentidão do
 * SISTEMA (a consulta é lenta com o dado igual ao de produção) de lentidão do AMBIENTE (o banco responde rápido e
 * o resto da máquina é que demora). Calibração 1, 10/12/2026.
 *
 *     node scripts/critico/medir_consulta.mjs --sql "select * from vw_instrutor_carga_anual" [--perfil operador]
 *     node scripts/critico/medir_consulta.mjs --arquivo docs/critica/<rodada>/consultas/inicio.sql --perfil operador \
 *          --saida docs/critica/<rodada>
 *
 * - `--perfil <p>` roda **como a conta de teste** `critico.<p>@teste.local`: `set local role authenticated` e o
 *   `request.jwt.claims` com o `sub` dela — a RLS e as funções de alcance (`app.cursos_do_usuario()` etc.) pesam
 *   como pesam na tela. Sem `--perfil`, roda como dono (sem RLS): a diferença entre os dois é informação.
 * - Sempre dentro de `begin … rollback`: `EXPLAIN ANALYZE` EXECUTA a consulta, e uma que grave não deixa rastro.
 * - Com o `statement_timeout` do papel `authenticated` (o mesmo do remoto, lido no banco), para reproduzir o
 *   "tempo esgotado" da tela; `--sem-limite` mede o tempo inteiro.
 * - Saída: tempo de planejamento e de execução, linhas, e os 5 nós mais caros; com `--saida`, grava
 *   `<saida>/consultas/<nome>.json` (o plano inteiro) e uma linha legível no terminal.
 *
 * ⚠️ **Só local**: o porteiro `lerStackLocal()` recusa antes de tudo, e a consulta vai ao contêiner `supabase_db_*`
 *    desta máquina por `docker exec` — não há endereço de banco remoto em lugar nenhum deste arquivo.
 */

import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, resolve } from "node:path";

import { PERFIS, Recusa, emailDoPerfil, lerStackLocal, tratarRecusa } from "./ambiente.mjs";

function argumento(nome, padrao = null) {
  const i = process.argv.indexOf(`--${nome}`);
  return i >= 0 ? process.argv[i + 1] : padrao;
}
const bandeira = (nome) => process.argv.includes(`--${nome}`);

function conteinerDoBanco() {
  const nomes = execFileSync(
    "docker",
    ["ps", "--filter", "name=supabase_db_", "--format", "{{.Names}}"],
    { encoding: "utf-8" },
  )
    .split("\n")
    .filter((n) => n.trim());
  if (nomes.length !== 1)
    throw new Recusa(
      `esperava exatamente um conteiner supabase_db_* no ar, achei ${nomes.length}.`,
      3,
    );
  return nomes[0].trim();
}

function psql(conteiner, sql) {
  const r = spawnSync(
    "docker",
    [
      "exec",
      "-i",
      conteiner,
      "psql",
      "-U",
      "postgres",
      "-d",
      "postgres",
      "-At",
      "-v",
      "ON_ERROR_STOP=1",
    ],
    { input: sql, encoding: "utf-8", maxBuffer: 64 * 1024 * 1024 },
  );
  if (r.status !== 0) throw new Error((r.stderr || r.stdout || "psql falhou").trim().slice(0, 600));
  return r.stdout;
}

const literal = (texto) => `'${String(texto).replace(/'/g, "''")}'`;

/** Os nós mais caros do plano (tempo exclusivo aproximado = total do nó − total dos filhos) × laços. */
function nosMaisCaros(plano, n = 5) {
  const nos = [];
  const andar = (no) => {
    const filhos = no.Plans ?? [];
    const total = (no["Actual Total Time"] ?? 0) * (no["Actual Loops"] ?? 1);
    const dosFilhos = filhos.reduce(
      (s, f) => s + (f["Actual Total Time"] ?? 0) * (f["Actual Loops"] ?? 1),
      0,
    );
    nos.push({
      no: [no["Node Type"], no["Relation Name"] ?? no["Function Name"] ?? ""]
        .filter(Boolean)
        .join(" "),
      ms: Math.round(Math.max(0, total - dosFilhos)),
      lacos: no["Actual Loops"] ?? 1,
      linhas: no["Actual Rows"] ?? null,
    });
    filhos.forEach(andar);
  };
  andar(plano);
  return nos.sort((a, b) => b.ms - a.ms).slice(0, n);
}

async function main() {
  lerStackLocal(); // porteiro: recusa (saída 3) se o stack não for desta máquina
  const arquivo = argumento("arquivo");
  const consulta = (arquivo ? readFileSync(arquivo, "utf-8") : (argumento("sql") ?? ""))
    .trim()
    .replace(/;\s*$/, "");
  if (!consulta) throw new Recusa('informe --sql "<consulta>" ou --arquivo <arquivo.sql>.', 2);
  const perfil = argumento("perfil");
  if (perfil && !PERFIS.includes(perfil))
    throw new Recusa(`perfil desconhecido: ${perfil}. Os nove: ${PERFIS.join(", ")}`, 2);

  const conteiner = conteinerDoBanco();
  const limite = psql(
    conteiner,
    "select coalesce((select split_part(c, '=', 2) from pg_roles r, unnest(r.rolconfig) c where r.rolname = 'authenticated' and c like 'statement_timeout=%'), current_setting('statement_timeout'));",
  ).trim();

  let sessao = "";
  if (perfil) {
    const sub = psql(
      conteiner,
      `select id from auth.users where email = ${literal(emailDoPerfil(perfil))};`,
    ).trim();
    if (!sub)
      throw new Recusa(
        `a conta de teste de ${perfil} não existe no banco local — rode preparar_rodada.mjs.`,
        4,
      );
    const claims = JSON.stringify({ sub, role: "authenticated", email: emailDoPerfil(perfil) });
    sessao = `set local role authenticated;\nselect set_config('request.jwt.claims', ${literal(claims)}, true);\n`;
  }
  const tempoLimite = bandeira("sem-limite") ? "0" : limite || "0";
  const sql =
    `begin;\nset local statement_timeout = ${literal(tempoLimite)};\n${sessao}` +
    `explain (analyze, buffers, format json) ${consulta};\nrollback;\n`;

  const inicio = Date.now();
  let resultado;
  try {
    const saida = psql(conteiner, sql);
    const json = saida.slice(saida.indexOf("["), saida.lastIndexOf("]") + 1);
    const [plano] = JSON.parse(json);
    resultado = {
      ok: true,
      planejamentoMs: Math.round(plano["Planning Time"]),
      execucaoMs: Math.round(plano["Execution Time"]),
      linhas: plano.Plan["Actual Rows"],
      nosMaisCaros: nosMaisCaros(plano.Plan),
      plano,
    };
  } catch (erro) {
    const msg = String(erro.message ?? erro);
    resultado = {
      ok: false,
      tempoEsgotado: /statement timeout|canceling statement/i.test(msg),
      erro: msg.split("\n")[0].slice(0, 300),
      decorridoMs: Date.now() - inicio,
    };
  }
  const registro = {
    consulta,
    perfil: perfil ?? "dono (sem RLS)",
    statementTimeout: tempoLimite === "0" ? "sem limite" : tempoLimite,
    medidoEm: new Date().toISOString(),
    ...resultado,
  };

  const pasta = argumento("saida");
  if (pasta) {
    const nome = (argumento("nome") ?? (arquivo ? basename(arquivo, ".sql") : "consulta")).replace(
      /[^\w.-]+/g,
      "-",
    );
    mkdirSync(resolve(pasta, "consultas"), { recursive: true });
    writeFileSync(
      resolve(pasta, "consultas", `${nome}--${perfil ?? "dono"}.json`),
      JSON.stringify(registro, null, 2) + "\n",
    );
  }
  if (resultado.ok)
    console.log(
      `[critico] ${registro.perfil}: execucao ${resultado.execucaoMs} ms (planejamento ${resultado.planejamentoMs} ms, ${resultado.linhas} linhas, limite ${registro.statementTimeout}) · mais caro: ${resultado.nosMaisCaros[0]?.no} ${resultado.nosMaisCaros[0]?.ms} ms`,
    );
  else
    console.log(
      `[critico] ${registro.perfil}: ${resultado.tempoEsgotado ? "TEMPO ESGOTADO" : "ERRO"} em ${resultado.decorridoMs} ms (limite ${registro.statementTimeout}) — ${resultado.erro}`,
    );
  return 0;
}

main()
  .then((c) => {
    process.exitCode = c;
  })
  .catch((e) => {
    process.exitCode = tratarRecusa(e);
  });
