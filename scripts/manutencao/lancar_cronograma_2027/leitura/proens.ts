/**
 * A leitura do Calendário PROENS: as abas *Datas dos cursos* e *Alocação por sala* (spec 035, US5/US6, FR-016).
 *
 * Geometria medida no `Calendario_PROENS_2027_v10` em 08/12/2026 (research R-3): *Datas dos cursos* L5 títulos (B CLASSIFICAÇÃO,
 * C CURSO, D TURMA, E INÍCIO, F FIM) e as linhas 6+; *Alocação por sala* B2 «ALOCAÇÃO POR SALA · PROENS 2027», L4 meses mesclados,
 * L5 «dd–dd» por semana (E…), uma linha de sala a cada duas (L9, 11, …) com o nome em B e o texto da turma nas células, mesclado
 * pelas semanas; a seção «DISPONIBILIDADE DAS SALAS» abaixo não é lida (é derivada).
 *
 * ⚠️ **NÃO HÁ DATA NA ALOCAÇÃO**: a coluna só diz «04–08» e o mês. A segunda-feira de cada coluna é a da primeira coluna (o dia e o
 * mês do cabeçalho, no ano do título) mais 7 dias por coluna — e o «dd» de cada coluna é CONFERIDO; divergência é pendência.
 */
import { diaDoMes } from "@/lib/formato/data";
import { dataDaSerie, mesclaDe, valorEm, type AbaLida, type ValorLido } from "./planilha";

import { MESES } from "@/lib/dominio/cronograma/semanas";
import { normalizarTexto } from "@/lib/dominio/cronograma/texto";
import type { DataLidaDoProens } from "@/lib/dominio/cronograma/calendario-proens";

export type AlocacaoLida = {
  readonly salaTexto: string;
  readonly turmaTexto: string;
  readonly inicio: string;
  readonly fim: string;
  readonly linhaDaPlanilha: number;
};

export type PendenciaDoProens = {
  readonly tipo: "cabecalho_de_semana" | "sem_ano" | "celula_estranha";
  readonly descricao: string;
  readonly dados: Readonly<Record<string, unknown>>;
};

const texto = (v: ValorLido | undefined): string | null =>
  typeof v === "string" && v.trim() !== "" ? v.trim() : null;

function dataOuTexto(v: ValorLido | undefined): string | null {
  if (typeof v === "number") return dataDaSerie(v);
  const t = texto(v);
  if (t === null) return null;
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(t);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : null;
}

/** As linhas da aba *Datas dos cursos*. «A definir» vira data nula. */
export function lerDatasDosCursos(aba: AbaLida): readonly DataLidaDoProens[] {
  const saida: DataLidaDoProens[] = [];
  let vazias = 0;
  for (let r = 6; r <= 200; r++) {
    const classificacao = texto(valorEm(aba, r, 2));
    const curso = texto(valorEm(aba, r, 3));
    if (curso === null) {
      vazias += 1;
      if (vazias >= 3) break;
      continue;
    }
    vazias = 0;
    const turma = valorEm(aba, r, 4);
    saida.push({
      classificacao: classificacao ?? "",
      curso,
      turma: turma === undefined ? "" : String(turma),
      inicio: dataOuTexto(valorEm(aba, r, 5)),
      fim: dataOuTexto(valorEm(aba, r, 6)),
    });
  }
  return saida;
}

const DIA_MS = 86_400_000;
const somarDias = (data: string, n: number) => {
  const [a, m, d] = data.split("-").map(Number);
  return new Date(Date.UTC(a ?? 1970, (m ?? 1) - 1, d ?? 1) + n * DIA_MS)
    .toISOString()
    .slice(0, 10);
};

/** O ano do título «… PROENS 2027», ou `null`. */
export function anoDoTitulo(aba: AbaLida): number | null {
  for (const linha of [2, 1, 3]) {
    const t = texto(valorEm(aba, linha, 2)) ?? texto(valorEm(aba, linha, 1));
    const m = t === null ? null : /(20\d{2})/.exec(t);
    if (m) return Number(m[1]);
  }
  return null;
}

/** As segundas-feiras das colunas de semana (E…), pelo cabeçalho «dd–dd» e pelo mês mesclado da linha 4. */
export function segundasDasColunas(
  aba: AbaLida,
  ano: number,
  pendencias: PendenciaDoProens[],
): ReadonlyMap<number, string> {
  const colunas = new Map<number, string>();
  let mesAtual: number | null = null;
  let segunda: string | null = null;
  for (let c = 5; c <= 120; c++) {
    const mes = texto(valorEm(aba, 4, c));
    if (mes !== null) {
      const i = (MESES as readonly string[]).indexOf(mes.toUpperCase());
      if (i >= 0) mesAtual = i;
    }
    const faixa = texto(valorEm(aba, 5, c));
    if (faixa === null) {
      if (segunda !== null) break;
      continue;
    }
    const dd = /^(\d{2})/.exec(faixa)?.[1];
    if (dd === undefined) continue;
    if (segunda === null) {
      if (mesAtual === null) {
        pendencias.push({
          tipo: "cabecalho_de_semana",
          descricao: "A primeira coluna de semana não tem mês na linha 4.",
          dados: { coluna: c },
        });
        break;
      }
      segunda = `${ano}-${String(mesAtual + 1).padStart(2, "0")}-${dd}`;
    } else {
      segunda = somarDias(segunda, 7);
      if (diaDoMes(segunda) !== dd)
        pendencias.push({
          tipo: "cabecalho_de_semana",
          descricao: `A coluna ${c} diz «${faixa}», e a semana calculada começa em ${segunda}.`,
          dados: { coluna: c, faixa, segunda },
        });
    }
    colunas.set(c, segunda);
  }
  return colunas;
}

/** A aba *Alocação por sala*: um período contínuo por célula com texto (as semanas da mescla). */
export function lerAlocacaoPorSala(aba: AbaLida): {
  readonly alocacoes: readonly AlocacaoLida[];
  readonly pendencias: readonly PendenciaDoProens[];
} {
  const pendencias: PendenciaDoProens[] = [];
  const ano = anoDoTitulo(aba);
  if (ano === null) {
    pendencias.push({
      tipo: "sem_ano",
      descricao: "A aba não tem o ano no título («… PROENS 2027»).",
      dados: {},
    });
    return { alocacoes: [], pendencias };
  }
  const colunas = segundasDasColunas(aba, ano, pendencias);
  const alocacoes: AlocacaoLida[] = [];
  for (let r = 6; r <= 120; r++) {
    const sala = texto(valorEm(aba, r, 2));
    if (sala === null) continue;
    const n = normalizarTexto(sala);
    if (n.startsWith("legenda") || n.startsWith("disponibilidade")) break;
    if (n === "sala" || n.startsWith("detalhe")) continue;
    for (const [c, segunda] of colunas) {
      const t = texto(valorEm(aba, r, c));
      if (t === null) continue;
      const mescla = mesclaDe(aba, r, c);
      const ultima = mescla ? (colunas.get(mescla.ate) ?? segunda) : segunda;
      for (const turmaTexto of t
        .split("/")
        .map((x) => x.trim())
        .filter(Boolean)) {
        alocacoes.push({
          salaTexto: sala,
          turmaTexto,
          inicio: segunda,
          fim: somarDias(ultima, 6),
          linhaDaPlanilha: r,
        });
      }
    }
  }
  return { alocacoes, pendencias };
}

/** O de-para fixo dos nomes de sala da planilha para os do cadastro (C-2). */
export const SALAS_DA_PLANILHA: Readonly<Record<string, string>> = {
  "lab informatica": "Laboratório de Informática",
  "lab de informatica": "Laboratório de Informática",
  "laboratorio de informatica": "Laboratório de Informática",
  "ead moodle": "Moodle",
  moodle: "Moodle",
};

export function nomeDaSalaNoCadastro(salaTexto: string): string {
  return SALAS_DA_PLANILHA[normalizarTexto(salaTexto)] ?? salaTexto.trim();
}
