/**
 * O leitor do `.xlsx` — o espelho do escritor (`ooxml.ts` + `zip.ts`), sem pacote (spec 035, C-7 e T001).
 *
 * > *"Importação pela tela, com o arquivo `.xlsx` lido pelo próprio sistema (sem pacote novo; o repositório já
 * > escreve `.xlsx` sem pacote em `lib/planilha/`, e a leitura usa o mesmo ZIP/XML)."* — spec 035, C-7
 *
 * ⚠️ **SÓ O QUE A IMPORTAÇÃO PRECISA:** o VALOR de cada célula (número, texto, lógico), as MESCLAS e os nomes das abas.
 * Estilos, cores, larguras, fórmulas e validações não são lidos — a cor da planilha nunca entra no sistema (a legenda vira
 * token do tema), e o que importa de uma fórmula é o valor em cache que o programa gravou (`<v>`), que é o que se lê.
 *
 * ⚠️ **DATA É NÚMERO DE SÉRIE**, e o leitor não sabe qual célula é data: isso está no estilo, que ele não lê. Quem conhece a
 * geometria da aba (a linha 5 do CRONOS é a segunda-feira de cada semana) chama `dataDaSerie`, a inversa de `serieDaData`.
 *
 * ⚠️ **O ZIP É LIDO PELO DIRETÓRIO CENTRAL**, nunca varrendo cabeçalhos locais: o cabeçalho local pode trazer tamanhos zero com
 * um descritor de dados depois do conteúdo (bit 3 da flag), e o central é o único lugar onde o tamanho é confiável. Métodos:
 * `8` (deflate, por `inflateRawSync`) e `0` (guardado sem compressão). O CRC-32 de cada parte é conferido com a tabela
 * própria de `zip.ts` — um arquivo truncado pela rede acusa aqui, e não como "aba vazia" na prévia.
 *
 * ⚠️ **O XML É LIDO POR EXPRESSÃO REGULAR**, e isso é deliberado: as quatro partes que importam (`workbook`, `rels`,
 * `sharedStrings`, `sheetN`) têm vocabulário fechado e o Excel, o LibreOffice e o Google gravam `<c r t s>` com `<v>`, `<is>`
 * ou `<f>` dentro. Um analisador de XML genérico seria pacote novo ou centenas de linhas para o mesmo resultado.
 *
 * ⚠️ **NENHUMA COR AQUI, NEM EM TEXTO**: `tests/unidade/planilha-cores.test.ts` reprova `#RRGGBB` e `FFRRGGBB` em qualquer
 * arquivo de `lib/planilha/` que não seja `cores.ts` — inclusive em comentário? Não: ele lê sem comentário. Mas o código
 * não precisa de cor nenhuma, e não tem.
 */
import { inflateRawSync } from "node:zlib";

import type { Endereco } from "@/lib/planilha/formula";
import { crc32 } from "@/lib/planilha/zip";

/** O valor de uma célula lida. Texto vazio e célula sem `<v>` não entram no mapa. */
export type ValorLido = string | number | boolean;

export type AbaLida = {
  readonly nome: string;
  /** Por endereço A1 (`"C7"`). */
  readonly celulas: ReadonlyMap<string, ValorLido>;
  /** Intervalos mesclados, como no arquivo (`"AC7:AF7"`). */
  readonly mesclas: readonly string[];
};

export type PastaLida = {
  readonly abas: readonly AbaLida[];
};

/* ------------------------------------------------------------------ endereços */

/** `"AB"` → 28. */
export function indiceDaColuna(letras: string): number {
  let n = 0;
  for (const ch of letras.toUpperCase()) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n;
}

const ENDERECO = /^\$?([A-Z]{1,3})\$?(\d+)$/i;

/** `"C7"` → `{ linha: 7, coluna: 3 }`. */
export function desmontarEndereco(ref: string): Endereco {
  const m = ENDERECO.exec(ref.trim());
  if (!m) throw new Error(`endereço inválido: ${ref}`);
  return { linha: Number(m[2]), coluna: indiceDaColuna(m[1] as string) };
}

/** `"AC7:AF7"` → os dois cantos; `"B9"` → o mesmo canto duas vezes. */
export function cantosDoIntervalo(ref: string): { readonly de: Endereco; readonly ate: Endereco } {
  const separador = ref.indexOf(":");
  const de = desmontarEndereco(separador === -1 ? ref : ref.slice(0, separador));
  return { de, ate: separador === -1 ? de : desmontarEndereco(ref.slice(separador + 1)) };
}

/** Dias desde 30/12/1899 → `aaaa-mm-dd` (a inversa de `serieDaData`, R-13 da spec 015). Fração de dia é descartada. */
export function dataDaSerie(serie: number): string {
  const ms = Date.UTC(1899, 11, 30) + Math.floor(serie) * 86_400_000;
  return new Date(ms).toISOString().slice(0, 10);
}

/* ------------------------------------------------------------------ ZIP */

type ParteDoZip = { readonly nome: string; readonly ler: () => Uint8Array };

function lerZip(bytes: Uint8Array): ReadonlyMap<string, ParteDoZip> {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  // O registro de fim do diretório central: do fim para o início, até achar a assinatura.
  let fim = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 22 - 65_535); i--) {
    if (v.getUint32(i, true) === 0x06054b50) {
      fim = i;
      break;
    }
  }
  if (fim < 0) throw new Error("O arquivo não é um .xlsx (não há diretório ZIP).");
  const entradas = v.getUint16(fim + 10, true);
  let p = v.getUint32(fim + 16, true);
  const decodificador = new TextDecoder();
  const partes = new Map<string, ParteDoZip>();

  for (let n = 0; n < entradas; n++) {
    if (v.getUint32(p, true) !== 0x02014b50) throw new Error("Diretório ZIP corrompido.");
    const metodo = v.getUint16(p + 10, true);
    const crc = v.getUint32(p + 16, true);
    const comprimido = v.getUint32(p + 20, true);
    const original = v.getUint32(p + 24, true);
    const tamanhoDoNome = v.getUint16(p + 28, true);
    const tamanhoDoExtra = v.getUint16(p + 30, true);
    const tamanhoDoComentario = v.getUint16(p + 32, true);
    const deslocamentoLocal = v.getUint32(p + 42, true);
    const nome = decodificador.decode(bytes.subarray(p + 46, p + 46 + tamanhoDoNome));
    p += 46 + tamanhoDoNome + tamanhoDoExtra + tamanhoDoComentario;

    partes.set(nome, {
      nome,
      ler: () => {
        if (v.getUint32(deslocamentoLocal, true) !== 0x04034b50)
          throw new Error(`Entrada ZIP corrompida: ${nome}`);
        const nomeLocal = v.getUint16(deslocamentoLocal + 26, true);
        const extraLocal = v.getUint16(deslocamentoLocal + 28, true);
        const inicio = deslocamentoLocal + 30 + nomeLocal + extraLocal;
        const dados = bytes.subarray(inicio, inicio + comprimido);
        let saida: Uint8Array;
        if (metodo === 8) {
          try {
            saida = new Uint8Array(inflateRawSync(dados));
          } catch {
            // O zlib acusa com a frase dele («invalid distance…»); quem lê a prévia precisa da nossa.
            throw new Error(`Conteúdo corrompido em ${nome} (não foi possível descomprimir).`);
          }
        } else if (metodo === 0) saida = dados;
        else throw new Error(`Método de compressão não suportado (${metodo}) em ${nome}.`);
        if (saida.length !== original || crc32(saida) !== crc)
          throw new Error(`Conteúdo corrompido em ${nome} (tamanho ou CRC não conferem).`);
        return saida;
      },
    });
  }
  return partes;
}

/* ------------------------------------------------------------------ XML */

const ENTIDADES: Readonly<Record<string, string>> = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&apos;": "'",
};

export function desescaparXml(texto: string): string {
  return texto.replace(/&(?:amp|lt|gt|quot|apos|#x[0-9a-fA-F]+|#\d+);/g, (e) => {
    const fixa = ENTIDADES[e];
    if (fixa !== undefined) return fixa;
    const codigo = e.startsWith("&#x")
      ? parseInt(e.slice(3, -1), 16)
      : parseInt(e.slice(2, -1), 10);
    return Number.isFinite(codigo) ? String.fromCodePoint(codigo) : e;
  });
}

function atributos(trecho: string): Map<string, string> {
  const m = new Map<string, string>();
  for (const a of trecho.matchAll(/([\w:.-]+)\s*=\s*"([^"]*)"/g))
    m.set(a[1] as string, a[2] as string);
  return m;
}

/** Os textos de todos os `<t>` de um trecho, concatenados — cobre o texto simples e as corridas ricas (`<r><t>`). */
function textoDosT(trecho: string): string {
  let texto = "";
  for (const t of trecho.matchAll(/<t\b[^>]*?(?:\/>|>([\s\S]*?)<\/t>)/g))
    texto += desescaparXml(t[1] ?? "");
  return texto;
}

const texto = (bytes: Uint8Array) => new TextDecoder().decode(bytes);

function normalizarCaminho(base: string, alvo: string): string {
  if (alvo.startsWith("/")) return alvo.slice(1);
  const partes = base.split("/").slice(0, -1);
  for (const p of alvo.split("/")) {
    if (p === "..") partes.pop();
    else if (p !== ".") partes.push(p);
  }
  return partes.join("/");
}

function lerCadeias(partes: ReadonlyMap<string, ParteDoZip>): readonly string[] {
  const parte = partes.get("xl/sharedStrings.xml");
  if (!parte) return [];
  const xml = texto(parte.ler());
  const lista: string[] = [];
  for (const si of xml.matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>/g))
    lista.push(textoDosT(si[1] as string));
  return lista;
}

function lerAba(nome: string, xml: string, cadeias: readonly string[]): AbaLida {
  const celulas = new Map<string, ValorLido>();
  const dados = /<sheetData\b[^>]*>([\s\S]*?)<\/sheetData>/.exec(xml)?.[1] ?? "";
  for (const c of dados.matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
    const attrs = atributos(c[1] as string);
    const ref = attrs.get("r");
    const corpo = c[2];
    if (ref === undefined || corpo === undefined) continue;
    const tipo = attrs.get("t") ?? "n";
    if (tipo === "inlineStr") {
      const t = textoDosT(/<is\b[^>]*>([\s\S]*?)<\/is>/.exec(corpo)?.[1] ?? "");
      if (t !== "") celulas.set(ref, t);
      continue;
    }
    const v = /<v\b[^>]*>([\s\S]*?)<\/v>/.exec(corpo)?.[1];
    if (v === undefined) continue;
    if (tipo === "s") {
      const t = cadeias[Number(v)];
      if (t !== undefined && t !== "") celulas.set(ref, t);
    } else if (tipo === "str") {
      const t = desescaparXml(v);
      if (t !== "") celulas.set(ref, t);
    } else if (tipo === "b") {
      celulas.set(ref, v.trim() === "1" || v.trim().toLowerCase() === "true");
    } else if (tipo === "e") {
      // Erro de fórmula (`#REF!`, `#DIV/0!`): chega como texto, para quem lê a aba decidir.
      celulas.set(ref, desescaparXml(v));
    } else {
      const n = Number(v);
      if (Number.isFinite(n)) celulas.set(ref, n);
    }
  }
  const mesclas = [...xml.matchAll(/<mergeCell\b[^>]*\bref="([^"]+)"/g)].map((m) => m[1] as string);
  return { nome, celulas, mesclas };
}

/**
 * Lê a pasta inteira. Lança `Error` com frase em português quando o arquivo não é um `.xlsx` ou está corrompido — a Server
 * Action traduz para a tela.
 */
export function lerXlsx(bytes: Uint8Array): PastaLida {
  const partes = lerZip(bytes);
  const workbook = partes.get("xl/workbook.xml");
  if (!workbook) throw new Error("O arquivo não é um .xlsx (não há xl/workbook.xml).");
  const relsXml = texto(
    (partes.get("xl/_rels/workbook.xml.rels") ?? { ler: () => new Uint8Array() }).ler(),
  );
  const alvos = new Map<string, string>();
  for (const r of relsXml.matchAll(/<Relationship\b([^>]*)\/?>/g)) {
    const a = atributos(r[1] as string);
    const id = a.get("Id");
    const alvo = a.get("Target");
    if (id !== undefined && alvo !== undefined)
      alvos.set(id, normalizarCaminho("xl/workbook.xml", alvo));
  }
  const cadeias = lerCadeias(partes);
  const abas: AbaLida[] = [];
  for (const s of texto(workbook.ler()).matchAll(/<sheet\b([^>]*)\/?>/g)) {
    const a = atributos(s[1] as string);
    const nome = desescaparXml(a.get("name") ?? "");
    const rId = a.get("r:id") ?? a.get("id");
    const caminho = rId === undefined ? undefined : alvos.get(rId);
    const parte = caminho === undefined ? undefined : partes.get(caminho);
    if (!parte) throw new Error(`A aba «${nome}» não tem conteúdo no arquivo.`);
    abas.push(lerAba(nome, texto(parte.ler()), cadeias));
  }
  if (abas.length === 0) throw new Error("O arquivo não tem aba nenhuma.");
  return { abas };
}

/** A aba pelo nome exato, ou `undefined`. */
export function abaChamada(pasta: PastaLida, nome: string): AbaLida | undefined {
  return pasta.abas.find((a) => a.nome === nome);
}

/** O valor de uma célula por linha e coluna (1-based), ou `undefined`. */
export function valorEm(aba: AbaLida, linha: number, coluna: number): ValorLido | undefined {
  return aba.celulas.get(`${letras(coluna)}${linha}`);
}

/** 28 → `"AB"` (a mesma conta de `letrasDaColuna` em `formula.ts`, repetida aqui para o leitor não importar o avaliador). */
function letras(coluna: number): string {
  let n = coluna;
  let s = "";
  while (n > 0) {
    const r = (n - 1) % 26;
    s = String.fromCharCode(65 + r) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

/** A mescla horizontal que contém a célula, como `{ de, ate }` em colunas, ou `undefined` se a célula não está mesclada. */
export function mesclaDe(
  aba: AbaLida,
  linha: number,
  coluna: number,
): { readonly de: number; readonly ate: number } | undefined {
  for (const m of aba.mesclas) {
    const { de, ate } = cantosDoIntervalo(m);
    if (linha >= de.linha && linha <= ate.linha && coluna >= de.coluna && coluna <= ate.coluna)
      return { de: de.coluna, ate: ate.coluna };
  }
  return undefined;
}
