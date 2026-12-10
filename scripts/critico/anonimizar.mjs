/**
 * ANONIMIZAR — troca nome de pessoa por código em tudo o que o testador crítico escreve (PEND-036-1).
 *
 * A cópia do remoto tem nomes reais de instrutor e de conta, e as listas que o `percorrer.mjs` grava
 * (textos < 14 px, parágrafos, botões, anotações) copiam texto da tela. O repositório é PÚBLICO, e o
 * `relatorio.md` e o `achados.json` vão para o git — então o padrão é anonimizar, e desligar é que exige
 * bandeira (`--sem-anonimizar`, só para leitura local, nunca para o que entra na pasta da rodada).
 *
 * O dicionário sai do banco LOCAL (porteiro de `lerStackLocal`): `instrutores` (nome completo e nome de
 * guerra) e `usuarios` (nome e nome de exibição); e-mails saem por padrão de texto. Cada ocorrência vira
 * `«instrutor <codigo>»`, `«conta <codigo>»` ou `«e-mail»` — o que a regra 2 do agente pede: papel ou código.
 *
 *     node scripts/critico/anonimizar.mjs <arquivo.md|json> [...]     (reescreve o arquivo no lugar)
 *
 * Como módulo: `const dic = await dicionarioDoBancoLocal(stack); anonimizarValor(obj, dic)`.
 */

import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { api, lerStackLocal, tratarRecusa } from "./ambiente.mjs";

/** Palavras de ligação e sufixos que aparecem em nome e não identificam ninguém. */
const LIGACAO = new Set([
  "DA",
  "DE",
  "DO",
  "DAS",
  "DOS",
  "E",
  "DEL",
  "DI",
  "VON",
  "VAN",
  "JUNIOR",
  "FILHO",
  "NETO",
]);

/** Palavras só de letras (hífen permitido entre letras), separadas por espaço — "Villas-Boas" sim, "CIAARA-11" não. */
const PARECE_NOME = /^\p{L}+(?:-\p{L}+)?(?:\s+\p{L}+(?:-\p{L}+)?)*$/u;

const E_MAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;

function escapar(texto) {
  return texto.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Tira acento sem mudar o comprimento (NFD + remoção dos combinantes; "ç" vira "c"). */
export function semAcento(texto) {
  return texto.normalize("NFD").replace(/[̀-ͯ]/g, "");
}

/**
 * Monta o dicionário a partir de listas de pessoas `{ codigo, nomes: [..] }`.
 *
 * - **Instrutor**: entram o nome inteiro, o nome de guerra e cada palavra com 4+ letras que não seja de ligação —
 *   a tela mostra "1T SILVA" ou o nome inteiro com o de guerra destacado (`RF-INSTR-15`). A palavra isolada só
 *   casa escrita em **CAIXA ALTA** no texto — é como os 181 nomes estão no banco (medido em 09/12/2026) e como a
 *   tela os mostra; "Campos obrigatórios" e "Fontes < 14 px" não são ninguém (TC-019).
 * - **Conta**: o nome inteiro (nome e nome de exibição) e o nome de exibição de uma palavra só, este só com inicial
 *   maiúscula (conta é escrita como a pessoa digitou, não em caixa alta). Palavra isolada tirada de dentro do nome não entra: as contas de
 *   sistema e de teste têm nomes genéricos ("conta local", "Testador crítico — Operador"), e foi isso que, na
 *   piloto de 09/12/2026 (TC-019), transformou "Operador", "Sistema" e "Conta" em código. Conta com código
 *   `USR-CRITICO-*` ou `USR-DEV-*` nem entra: não é pessoa.
 * - **Uma passada só**: todos os termos viram UMA expressão (o mais longo primeiro), e o texto trocado não é
 *   relido — sem isso, `«conta USR-DEV-LOCAL»` casava "conta" e "LOCAL" de novo, em cascata.
 *
 * Casa sem acento e sem distinguir caixa (salvo a inicial da palavra isolada), só palavra inteira.
 */
export function montarDicionario({ instrutores = [], contas = [] }) {
  /** termo normalizado (sem acento, maiúsculo) → { troca, caixa: false | "inicial" | "caixa-alta" } */
  const termos = new Map();
  const registrar = (termo, troca, caixa) => {
    const chave = termo.toUpperCase();
    if (!termos.has(chave)) termos.set(chave, { troca, caixa });
  };
  for (const pessoa of instrutores) {
    for (const nome of pessoa.nomes.filter(Boolean)) {
      const limpo = semAcento(String(nome)).trim();
      // Nome de uma palavra só (o nome de guerra, quase sempre) obedece à mesma regra do sobrenome isolado: caixa alta.
      if (limpo.length >= 3)
        registrar(limpo, `«instrutor ${pessoa.codigo}»`, /\s/.test(limpo) ? false : "caixa-alta");
      for (const palavra of limpo.split(/\s+/))
        if (palavra.length >= 4 && !LIGACAO.has(palavra.toUpperCase()))
          registrar(palavra, `«instrutor ${pessoa.codigo}»`, "caixa-alta");
    }
  }
  for (const pessoa of contas) {
    if (/^USR-(CRITICO|DEV)-/i.test(pessoa.codigo)) continue;
    for (const nome of pessoa.nomes.filter(Boolean)) {
      const limpo = semAcento(String(nome)).trim();
      // Nome de conta que não parece nome de pessoa (dígito, sigla com hífen e número, "CIAARA-11") fica fora.
      if (limpo.length < 3 || !PARECE_NOME.test(limpo)) continue;
      // Nome inteiro casa sempre; nome de exibição de UMA palavra (o que o cabeçalho mostra) só com inicial maiúscula.
      if (/\s/.test(limpo)) registrar(limpo, `«conta ${pessoa.codigo}»`, false);
      else if (limpo.length >= 4) registrar(limpo, `«conta ${pessoa.codigo}»`, "inicial");
    }
  }
  if (!termos.size) return [];
  const ordenados = [...termos.keys()].sort((a, b) => b.length - a.length);
  const regex = new RegExp(
    `(?<![\\p{L}\\p{N}])(?:${ordenados.map(escapar).join("|")})(?![\\p{L}\\p{N}])`,
    "giu",
  );
  return [{ regex, termos }];
}

/**
 * Anonimiza um texto numa passada só. O casamento é feito sobre a versão SEM acento, e a troca é aplicada no texto
 * ORIGINAL pelas mesmas posições — `semAcento` preserva o comprimento em português (cada letra acentuada vira uma letra),
 * então o resto do texto fica como estava, com acento. Se algum caractere mudar o comprimento (ligadura, raro), a
 * saída é a versão sem acento inteira, para não deslocar a troca.
 */
export function anonimizarTexto(texto, dicionario) {
  const base = semAcento(texto);
  const original = base.length === texto.length ? texto : base;
  let saida = original;
  for (const { regex, termos } of dicionario) {
    const partes = [];
    let cursor = 0;
    for (const m of base.matchAll(regex)) {
      const regra = termos.get(m[0].toUpperCase());
      if (!regra) continue;
      if (regra.caixa === "inicial" && m[0][0] !== m[0][0].toUpperCase()) continue;
      if (regra.caixa === "caixa-alta" && m[0] !== m[0].toUpperCase()) continue;
      partes.push(saida.slice(cursor, m.index), regra.troca);
      cursor = m.index + m[0].length;
    }
    if (partes.length) {
      partes.push(saida.slice(cursor));
      saida = partes.join("");
    }
  }
  return saida.replace(E_MAIL, "«e-mail»");
}

/** Percorre objeto/array e anonimiza toda string. */
export function anonimizarValor(valor, dicionario) {
  if (typeof valor === "string") return anonimizarTexto(valor, dicionario);
  if (Array.isArray(valor)) return valor.map((v) => anonimizarValor(v, dicionario));
  if (valor && typeof valor === "object")
    return Object.fromEntries(
      Object.entries(valor).map(([k, v]) => [k, anonimizarValor(v, dicionario)]),
    );
  return valor;
}

/** Lê instrutores e contas do banco LOCAL (chave de serviço local, porteiro de `lerStackLocal`). */
export async function dicionarioDoBancoLocal(stack = lerStackLocal()) {
  const instrutores = await api(
    stack,
    "/rest/v1/instrutores?select=codigo,nome_completo,nome_guerra",
  );
  const contas = await api(stack, "/rest/v1/usuarios?select=codigo,nome,nome_exibicao");
  return montarDicionario({
    instrutores: instrutores.map((i) => ({
      codigo: i.codigo,
      nomes: [i.nome_completo, i.nome_guerra],
    })),
    contas: contas.map((u) => ({ codigo: u.codigo, nomes: [u.nome, u.nome_exibicao] })),
  });
}

async function main() {
  const arquivos = process.argv.slice(2);
  if (!arquivos.length) {
    console.error("uso: node scripts/critico/anonimizar.mjs <arquivo.md|json> [...]");
    return 2;
  }
  const dicionario = await dicionarioDoBancoLocal();
  for (const arquivo of arquivos) {
    const antes = readFileSync(arquivo, "utf-8");
    const depois = arquivo.endsWith(".json")
      ? JSON.stringify(anonimizarValor(JSON.parse(antes), dicionario), null, 2) + "\n"
      : anonimizarTexto(antes, dicionario);
    const trocas = (depois.match(/«(instrutor|conta|e-mail)/g) ?? []).length;
    writeFileSync(arquivo, depois);
    console.log(`[critico] ${arquivo}: ${trocas} marca(s) de anonimizacao`);
  }
  return 0;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main()
    .then((c) => {
      process.exitCode = c;
    })
    .catch((e) => {
      process.exitCode = tratarRecusa(e);
    });
}
