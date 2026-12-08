// Configuração PRÓPRIA do ensaio da importação do Épico 7 (spec 035) — fora da suíte (o `include` do projeto é `tests/`).
// Uso (com o stack local de pé e a cópia do remoto restaurada):
//   supabase status -o env  →  SUPABASE_URL_TESTE / SUPABASE_SERVICE_ROLE_KEY_TESTE no ambiente, e então
//   FONTES=docs/fontes/2027 ANO=2027 SAIDA=<arquivo.json> pnpm exec vitest run --config scripts/provas/medir_epico_7/vitest.config.mjs --silent=false
import { fileURLToPath } from "node:url";

const raiz = fileURLToPath(new URL("../../../", import.meta.url));

const configuracao = {
  root: raiz,
  resolve: { alias: { "@": raiz } },
  test: {
    include: ["scripts/provas/medir_epico_7/ensaio-da-importacao.test.ts"],
    environment: "node",
    testTimeout: 120_000,
  },
};

export default configuracao;
