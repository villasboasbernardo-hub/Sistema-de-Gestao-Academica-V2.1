/**
 * O leitor do `.xlsx` (spec 035, T001) — provado de ida e volta com o escritor que já existe, com um ZIP montado à mão
 * (mesclas, texto em linha, entrada guardada sem compressão) e, quando as fontes estão na máquina, com o arquivo real.
 *
 * ⚠️ O arquivo real fica FORA do git (`docs/fontes/`, nome de instrutor): no CI o caso é PULADO, nomeado.
 */
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { escreverXlsx } from "@/lib/planilha/ooxml";
import { definir, novaAba, type Pasta } from "@/lib/planilha/pasta";
import { fn, num } from "@/lib/planilha/formula";
import {
  abaChamada,
  cantosDoIntervalo,
  dataDaSerie,
  desescaparXml,
  desmontarEndereco,
  indiceDaColuna,
  lerXlsx,
  mesclaDe,
  valorEm,
} from "@/scripts/manutencao/lancar_cronograma_2027/leitura/planilha";
import { crc32 } from "@/lib/planilha/zip";

const FONTES = resolve(process.cwd(), "docs/fontes/2027");
const CRONOS = resolve(FONTES, "CRONOS_2027_v13_todos_os_cursos.xlsx");
const PROENS = resolve(FONTES, "Calendario_PROENS_2027_v10.xlsx");

describe("endereços e datas", () => {
  it("coluna, endereço e intervalo", () => {
    expect(indiceDaColuna("A")).toBe(1);
    expect(indiceDaColuna("Z")).toBe(26);
    expect(indiceDaColuna("AA")).toBe(27);
    expect(indiceDaColuna("AZ")).toBe(52);
    expect(indiceDaColuna("BB")).toBe(54);
    expect(desmontarEndereco("C7")).toEqual({ linha: 7, coluna: 3 });
    expect(desmontarEndereco("$AC$7")).toEqual({ linha: 7, coluna: 29 });
    expect(cantosDoIntervalo("AC7:AF7")).toEqual({
      de: { linha: 7, coluna: 29 },
      ate: { linha: 7, coluna: 32 },
    });
    expect(cantosDoIntervalo("B9")).toEqual({
      de: { linha: 9, coluna: 2 },
      ate: { linha: 9, coluna: 2 },
    });
    expect(() => desmontarEndereco("7C")).toThrow();
  });

  it("`dataDaSerie` é a inversa de `serieDaData` (10/05/2027 = 46517; a virada do ano; fração descartada)", () => {
    expect(dataDaSerie(46517)).toBe("2027-05-10");
    expect(dataDaSerie(46388)).toBe("2027-01-01");
    expect(dataDaSerie(46387)).toBe("2026-12-31");
    expect(dataDaSerie(46517.75)).toBe("2027-05-10");
  });

  it("desescapa as cinco entidades e as numéricas", () => {
    expect(desescaparXml("a &amp; b &lt;c&gt; &quot;d&quot; &apos;e&apos; &#231; &#x2013;")).toBe(
      "a & b <c> \"d\" 'e' ç –",
    );
  });
});

describe("ida e volta com o escritor", () => {
  function pastaDeProva(): Pasta {
    const a = novaAba("Primeira");
    definir(a, 1, 1, { valor: 'Título & <mescla> "aspas"' });
    definir(a, 2, 1, { valor: 45 });
    definir(a, 2, 2, { valor: 1.5 });
    definir(a, 3, 1, { data: "2027-05-10" });
    definir(a, 3, 2, { valor: true });
    definir(a, 3, 3, { valor: false });
    definir(a, 4, 1, { valor: "" }); // texto vazio não entra
    // O cache da fórmula é o que o leitor devolve (o programa que abre o arquivo pode não recalcular).
    definir(a, 5, 1, { formula: fn("SUM", num(40), num(6.5)) });
    definir(a, 5, 2, { formula: fn("IF", num(1), num(1), num(0)) });
    const b = novaAba("Exp-OBS-ME 1");
    definir(b, 7, 3, { valor: 9 });
    const c = novaAba("CARGA POR INSTRUTOR");
    definir(c, 1, 1, { valor: "Carga" });
    return {
      abas: [a, b, c],
      nomes: [],
      abaAtiva: 0,
      propriedades: { titulo: "prova", autor: "suíte", criadaEm: "2026-12-08T00:00:00Z" },
    };
  }

  it("lê de volta nomes, texto, número, data (como série), lógico e o cache da fórmula", () => {
    const pasta = lerXlsx(escreverXlsx(pastaDeProva()));
    expect(pasta.abas.map((x) => x.nome)).toEqual([
      "Primeira",
      "Exp-OBS-ME 1",
      "CARGA POR INSTRUTOR",
    ]);
    const a = abaChamada(pasta, "Primeira")!;
    expect(valorEm(a, 1, 1)).toBe('Título & <mescla> "aspas"');
    expect(valorEm(a, 2, 1)).toBe(45);
    expect(valorEm(a, 2, 2)).toBe(1.5);
    expect(dataDaSerie(valorEm(a, 3, 1) as number)).toBe("2027-05-10");
    expect(valorEm(a, 3, 2)).toBe(true);
    expect(valorEm(a, 3, 3)).toBe(false);
    expect(valorEm(a, 4, 1)).toBeUndefined();
    expect(valorEm(a, 5, 1)).toBe(46.5);
    expect(valorEm(a, 5, 2)).toBe(1);
    expect(a.mesclas).toEqual([]);
    expect(valorEm(abaChamada(pasta, "Exp-OBS-ME 1")!, 7, 3)).toBe(9);
  });

  it("recusa o que não é .xlsx, com frase", () => {
    expect(() => lerXlsx(new TextEncoder().encode("isto é um CSV;não;um zip"))).toThrow(
      /não é um \.xlsx/,
    );
  });

  it("acusa conteúdo corrompido pelo CRC, em vez de devolver aba vazia", () => {
    const bytes = escreverXlsx(pastaDeProva());
    // Estraga um byte dentro do conteúdo comprimido de `xl/workbook.xml` — uma parte que o leitor abre de verdade (as que
    // ele não lê, como `[Content_Types].xml`, não acusariam nada).
    const nome = new TextEncoder().encode("xl/workbook.xml");
    const indice = bytes.findIndex((_, i) => nome.every((b, k) => bytes[i + k] === b));
    expect(indice).toBeGreaterThan(0);
    const estragado = new Uint8Array(bytes);
    const alvo = indice + nome.length + 5;
    estragado[alvo] = (estragado[alvo] as number) ^ 0xff;
    expect(() => lerXlsx(estragado)).toThrow(/corrompid/);
  });
});

/** Um ZIP montado à mão, com uma entrada GUARDADA (método 0) e outra deflatada, para o que o escritor não produz. */
function zipGuardado(entradas: readonly { nome: string; xml: string }[]): Uint8Array {
  const enc = new TextEncoder();
  const locais: Uint8Array[] = [];
  const centrais: Uint8Array[] = [];
  let deslocamento = 0;
  for (const { nome, xml } of entradas) {
    const n = enc.encode(nome);
    const d = enc.encode(xml);
    const crc = crc32(d);
    const local = new Uint8Array(30 + n.length);
    const l = new DataView(local.buffer);
    l.setUint32(0, 0x04034b50, true);
    l.setUint16(4, 20, true);
    l.setUint16(6, 0x0800, true);
    l.setUint16(8, 0, true);
    l.setUint32(14, crc, true);
    l.setUint32(18, d.length, true);
    l.setUint32(22, d.length, true);
    l.setUint16(26, n.length, true);
    local.set(n, 30);
    const central = new Uint8Array(46 + n.length);
    const c = new DataView(central.buffer);
    c.setUint32(0, 0x02014b50, true);
    c.setUint16(4, 20, true);
    c.setUint16(6, 20, true);
    c.setUint16(8, 0x0800, true);
    c.setUint16(10, 0, true);
    c.setUint32(16, crc, true);
    c.setUint32(20, d.length, true);
    c.setUint32(24, d.length, true);
    c.setUint16(28, n.length, true);
    c.setUint32(42, deslocamento, true);
    central.set(n, 46);
    locais.push(local, d);
    centrais.push(central);
    deslocamento += local.length + d.length;
  }
  const tamanhoDoCentral = centrais.reduce((s, c) => s + c.length, 0);
  const fim = new Uint8Array(22);
  const f = new DataView(fim.buffer);
  f.setUint32(0, 0x06054b50, true);
  f.setUint16(8, entradas.length, true);
  f.setUint16(10, entradas.length, true);
  f.setUint32(12, tamanhoDoCentral, true);
  f.setUint32(16, deslocamento, true);
  const partes = [...locais, ...centrais, fim];
  const saida = new Uint8Array(partes.reduce((s, p) => s + p.length, 0));
  let p = 0;
  for (const parte of partes) {
    saida.set(parte, p);
    p += parte.length;
  }
  return saida;
}

describe("o que o escritor não produz: mesclas, texto em linha, corridas ricas, caminho absoluto, entrada guardada", () => {
  const pasta = lerXlsx(
    zipGuardado([
      {
        nome: "xl/workbook.xml",
        xml: '<workbook xmlns:r="x"><sheets><sheet name="CRONOS Ap-HN &amp; Cia" sheetId="1" r:id="rId9"/></sheets></workbook>',
      },
      {
        nome: "xl/_rels/workbook.xml.rels",
        xml: '<Relationships><Relationship Id="rId9" Type="t" Target="/xl/worksheets/sheet7.xml"/></Relationships>',
      },
      {
        nome: "xl/sharedStrings.xml",
        xml: '<sst><si><t>LHFC</t></si><si><r><rPr/><t xml:space="preserve">↳ Matemática – </t></r><r><t>2ºTen Fulana</t></r></si></sst>',
      },
      {
        nome: "xl/worksheets/sheet7.xml",
        xml:
          '<worksheet><sheetData><row r="7"><c r="A7" t="s"><v>0</v></c><c r="B7" t="s"><v>1</v></c>' +
          '<c r="C7" s="3"><v>12</v></c><c r="D7" t="inlineStr"><is><t>q</t></is></c><c r="E7" t="e"><v>#REF!</v></c>' +
          '<c r="F7"/><c r="G7" t="b"><v>1</v></c></row></sheetData>' +
          '<mergeCells count="1"><mergeCell ref="AC7:AF7"/></mergeCells></worksheet>',
      },
    ]),
  );
  const aba = pasta.abas[0]!;

  it("nome da aba desescapado e o alvo absoluto da relação", () => {
    expect(aba.nome).toBe("CRONOS Ap-HN & Cia");
  });

  it("as células", () => {
    expect(valorEm(aba, 7, 1)).toBe("LHFC");
    expect(valorEm(aba, 7, 2)).toBe("↳ Matemática – 2ºTen Fulana");
    expect(valorEm(aba, 7, 3)).toBe(12);
    expect(valorEm(aba, 7, 4)).toBe("q");
    expect(valorEm(aba, 7, 5)).toBe("#REF!");
    expect(valorEm(aba, 7, 6)).toBeUndefined();
    expect(valorEm(aba, 7, 7)).toBe(true);
  });

  it("as mesclas, e a mescla horizontal que contém uma célula", () => {
    expect(aba.mesclas).toEqual(["AC7:AF7"]);
    expect(mesclaDe(aba, 7, 30)).toEqual({ de: 29, ate: 32 });
    expect(mesclaDe(aba, 7, 3)).toBeUndefined();
    expect(mesclaDe(aba, 8, 30)).toBeUndefined();
  });
});

describe.skipIf(!existsSync(CRONOS) || !existsSync(PROENS))(
  "as fontes reais de 2027 (só nesta máquina — `docs/fontes/2027/` fica fora do git)",
  () => {
    it("o CRONOS v13: 23 abas, a geometria da aba CRONOS Ap-HN", () => {
      const pasta = lerXlsx(new Uint8Array(readFileSync(CRONOS)));
      expect(pasta.abas).toHaveLength(23);
      expect(pasta.abas[0]!.nome).toBe("PREMISSAS");
      expect(pasta.abas.at(-1)!.nome).toBe("CARGA POR INSTRUTOR");
      const ap = abaChamada(pasta, "CRONOS Ap-HN")!;
      expect(String(valorEm(ap, 1, 1))).toMatch(/^C-Ap-HN 2027 — CRONOS \(10\/05 a 16\/12\/2027\)/);
      expect(valorEm(ap, 4, 1)).toBe("CÓD.");
      expect(valorEm(ap, 4, 2)).toBe("DISCIPLINAS");
      expect(dataDaSerie(valorEm(ap, 5, 3) as number)).toBe("2027-05-10");
      expect(valorEm(ap, 6, 6)).toBe("---");
      expect(valorEm(ap, 7, 1)).toBe("I");
      expect(valorEm(ap, 7, 6)).toBe("TREINAMENTO CIAA");
      expect(valorEm(ap, 7, 29)).toBe("LHFC");
      expect(mesclaDe(ap, 7, 29)).toEqual({ de: 29, ate: 32 });
      expect(valorEm(ap, 7, 35)).toBe(114); // CARGA HORÁRIA PREVISTA de I
      expect(valorEm(ap, 7, 36)).toBe(114); // o cache da fórmula SUM
      expect(valorEm(ap, 29, 35)).toBe(1145); // TOTAL DAS DISCIPLINAS
      expect(valorEm(ap, 42, 35)).toBe(1348); // TOTAL GERAL
      expect(ap.mesclas).toHaveLength(17);
    });

    it("o PROENS v10: 4 abas, as salas e as datas", () => {
      const pasta = lerXlsx(new Uint8Array(readFileSync(PROENS)));
      expect(pasta.abas.map((a) => a.nome)).toEqual([
        "Calendário",
        "Calendário escolar",
        "Datas dos cursos",
        "Alocação por sala",
      ]);
      const salas = abaChamada(pasta, "Alocação por sala")!;
      expect(valorEm(salas, 9, 2)).toBe("Sala CAHO");
      expect(valorEm(salas, 23, 2)).toBe("EAD (Moodle)");
      expect(valorEm(salas, 21, 22)).toBe("C-ESP-GAN / IALA");
      const datas = abaChamada(pasta, "Datas dos cursos")!;
      expect(valorEm(datas, 6, 3)).toBe("CAHO");
      expect(dataDaSerie(valorEm(datas, 6, 5) as number)).toBe("2027-01-05");
      expect(valorEm(datas, 17, 5)).toBe("A definir");
    });
  },
);
