/**
 * A sigla do instrutor: posto, especialidade e reserva — o lugar único que a lê, monta e mostra (spec 044, item 15).
 *
 * > *"Praça da ativa sem espaço antes do traço (SO-HN). RM1, RM2, RM3 e T num campo separado, opcional, em branco para a ativa
 * > […]. Na sigla, entre parênteses: SO (RM1-FR), 1ºTen (RM2-T), CF (T). Oficial da Armada sem nada; IM, FN e EN entre
 * > parênteses."* — Bernardo Villas Boas, 15/12/2026
 *
 * ⚠️ **O BANCO GUARDA UM TEXTO SÓ** (`esp_hab_obs`: `-HN`, `(EN)`, `(RM1-FR)`), e os dois campos da tela saem dele. Medido nos 183
 *    cadastros de 16/12/2026: todos os textos se separam sem dúvida, porque nenhuma especialidade começa por `RM1`, `RM2` ou
 *    `RM3`. Uma coluna a mais daria dois lugares para a mesma coisa, e as dez leituras que montam o nome teriam de ler as duas.
 */
import { circuloDoPosto, type CirculoHierarquico } from "./circulo-hierarquico";

export const RESERVAS = ["RM1", "RM2", "RM3", "T", "RM1-T", "RM2-T", "RM3-T"] as const;
export type Reserva = (typeof RESERVAS)[number];

export type PartesDaSigla = {
  /** A sigla nua (`HN`), ou o texto como veio quando não é sigla. Vazio quando não há. */
  readonly especialidade: string;
  readonly reserva: Reserva | "";
};

const COM_RESERVA = /^(RM[123]-T|RM[123]|T)(?:-(.+))?$/u;

/**
 * Oficial ou praça, para a forma da sigla. ⚠️ `CB` e `MN` são praças e ficam fora do mapa do FILTRO por decisão da spec 015
 * (`circulo-hierarquico.ts`); aqui eles recebem o hífen como as outras.
 */
export function circuloDaSigla(posto: string): CirculoHierarquico | null {
  return circuloDoPosto(posto) ?? (/^(CB|MN)$/i.test(posto.trim()) ? "pracas" : null);
}

/** O texto do banco, separado nos dois campos da tela. */
export function partesDaSigla(gravada: string | null | undefined): PartesDaSigla {
  const miolo = (gravada ?? "").replace(/^[\s(-]+|[\s)-]+$/gu, "").replace(/\s*-\s*/gu, "-");
  const partes = COM_RESERVA.exec(miolo);
  if (partes === null) return { especialidade: miolo, reserva: "" };
  return { especialidade: partes[2] ?? "", reserva: partes[1] as Reserva };
}

/** As duas escolhas num texto, no formato do posto: praça `-HN`, oficial `(EN)`, reserva `(RM1-FR)`, civil `NS`. */
export function juntarSigla(partes: PartesDaSigla, posto: string): string {
  const especialidade = partes.especialidade.trim();
  if (partes.reserva !== "") {
    return `(${[partes.reserva, especialidade].filter((p) => p !== "").join("-")})`;
  }
  if (especialidade === "") return "";
  const circulo = circuloDaSigla(posto);
  if (circulo === "oficiais") return `(${especialidade})`;
  if (circulo === "pracas") return `-${especialidade}`;
  return especialidade;
}

/**
 * O posto com a sigla, como o nome a mostra: `SO-HN`, `CT (EN)`, `SO (RM1-FR)`, `CC`.
 *
 * ⚠️ O oficial da Armada não leva nada: `CA` gravado é informação do cadastro, e não aparece. Para praça, `CA` é Caldeira.
 */
export function postoComSigla(posto: string, gravada: string | null | undefined): string {
  const pg = posto.trim();
  const { especialidade, reserva } = partesDaSigla(gravada);
  const daArmada = especialidade === "CA" && circuloDaSigla(pg) === "oficiais";
  const sigla = juntarSigla({ especialidade: daArmada ? "" : especialidade, reserva }, pg);
  if (pg === "" || sigla === "") return pg || sigla;
  return sigla.startsWith("-") ? `${pg}${sigla}` : `${pg} ${sigla}`;
}
