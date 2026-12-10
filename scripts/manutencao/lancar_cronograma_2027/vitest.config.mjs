// Configuração PRÓPRIA do lançamento único do cronograma de 2027 (spec 035, emenda de 08/12/2026, D-E2) — fora da suíte
// (o `include` do projeto é `tests/`). Uso: ver o cabeçalho de `gerar.test.ts`.
import { fileURLToPath } from "node:url";

const raiz = fileURLToPath(new URL("../../../", import.meta.url));

const configuracao = {
  root: raiz,
  resolve: { alias: { "@": raiz } },
  test: {
    include: ["scripts/manutencao/lancar_cronograma_2027/gerar.test.ts"],
    environment: "node",
    testTimeout: 300_000,
  },
};

export default configuracao;
