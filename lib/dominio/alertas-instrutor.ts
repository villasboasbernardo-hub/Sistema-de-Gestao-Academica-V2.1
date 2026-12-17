/**
 * Os alertas normativos da ficha do instrutor (`FR-016`, `FR-017` e `FR-018` da spec 006).
 *
 * > *"Regra normativa vira alerta, nunca bloqueio."* — `RN-DEG-02`, regra 6 do contrato do projeto
 *
 * > *"O alerta do FR-016 dispara quando ALGUMA semana coberta sai da faixa do regime — limites
 * > inclusivos — e a mensagem nomeia a semana."* — decisão de Bernardo Villas Boas, 15/09/2026
 *
 * > *"Instrutores: aviso de carga horária SÓ quando a carga semanal está ACIMA da faixa (abaixo da faixa deixa de
 * > avisar)."* — Bernardo Villas Boas, 22/10/2026 (spec 022, item 11: emenda o `FR-016`, autorizada nominalmente)
 *
 * > *"MUST ser sinalizado o instrutor em docência há mais de um ano sem capacitação didática"*
 * > — `FR-017` · *"com `data_inicio_docencia_ciaara` vazia, o alerta do FR-017 NÃO dispara — sem data
 * > não há como contar o ano"* — decisão de Bernardo Villas Boas, 15/09/2026
 *
 * ⚠️ O RESULTADO É SÓ AVISO. Não há campo que uma tela possa usar para desabilitar gravação, e nenhum
 * alerta daqui vira `CHECK`, policy que nega ou botão desabilitado — transformá-los em impedimento
 * mudaria a regra de negócio.
 *
 * ⚠️ A DATA VAZIA NÃO É SILÊNCIO: ela vira aviso no quadro de qualidade de cadastro
 * (`lib/dominio/avisos-cadastro-instrutor.ts`, "Data de início de docência não informada").
 *
 * ⚠️ "MAIS DE UM ANO" É ESTRITO. Quem começou em 15/09/2025 completa um ano em 15/09/2026 e ainda não
 * alerta; alerta a partir de 16/09/2026. As datas são texto `AAAA-MM-DD`, comparadas sem fuso.
 */

import type { SemanaAcimaDaFaixa } from "./carga-semanal";
import { temCapacitacao, type CapacitacaoDoInstrutor } from "./capacitacao-didatica";
import type { FaixaDoRegime } from "./carga-horaria";

export type AlertaDoInstrutor = {
  readonly chave:
    "acima-da-faixa" | "sem-capacitacao" | "disciplinas-a-frente" | "disciplinas-atrasadas";
  readonly titulo: string;
  readonly detalhes: readonly string[];
};

import { dataParaLeitura } from "@/lib/formato/data";

/*
 * ⚠️ **ESTE MÓDULO TINHA DOIS FORMATADORES PRÓPRIOS ATÉ 05/10/2026** — `diaMes` (`DD/MM`, sem ano) e
 *    `diaMesAno` —, e eles eram o TERCEIRO dono do formato de data no repositório. A decisão de
 *    Bernardo daquele dia é explícita: **toda exibição** sai com quatro dígitos de ano. Os dois
 *    saíram, e quem formata agora é `dataParaLeitura`, o ponto único.
 * ⚠️ **O INTERVALO DA SEMANA FICOU MAIS LONGO, e isso é consequência aceita da regra, não descuido:**
 *    *"Semana 10/2026 (02/03/2026 a 08/03/2026)"* repete o ano que já está no número da semana. A
 *    alternativa era abrir exceção para um caso, e exceção de formato é o que faz o formato voltar a
 *    divergir. Dois testes afirmavam o texto antigo e foram emendados junto.
 */
const horas = (n: number) => `${n.toLocaleString("pt-BR", { maximumFractionDigits: 2 })} h`;

/** `FR-016` emendado (spec 022, item 11) · uma linha por semana ACIMA da faixa, com a semana nomeada. */
export function alertaAcimaDaFaixa(
  semanas: readonly SemanaAcimaDaFaixa[],
  faixa: FaixaDoRegime | null,
): AlertaDoInstrutor | null {
  if (faixa === null || semanas.length === 0) return null;
  const limites = `${horas(faixa.minimo).replace(" h", "")} a ${horas(faixa.maximo)}`;
  return {
    chave: "acima-da-faixa",
    titulo: "Carga semanal prevista acima da faixa do regime",
    detalhes: semanas.map(
      (s) =>
        `Semana ${s.semana.numero}/${s.semana.ano} (${dataParaLeitura(s.semana.segunda)} a ` +
        `${dataParaLeitura(s.semana.domingo)}): ` +
        `${horas(s.carga)}, acima da faixa de ${limites}.`,
    ),
  };
}

export type DadosDeCapacitacao = {
  readonly dataInicioDocenciaCiaara: string | null;
  /** Spec 020 (Bloco 5): a lista fechada e o texto que não casou — os dois contam (C-12). */
  readonly capacitacao: CapacitacaoDoInstrutor;
};

/** `FR-017` · docência no CIAARA há **mais** de um ano e capacitação vazia; data vazia não alerta. */
export function alertaSemCapacitacao(
  dados: DadosDeCapacitacao,
  hoje: string,
): AlertaDoInstrutor | null {
  if (temCapacitacao(dados.capacitacao)) return null;
  const inicio = dados.dataInicioDocenciaCiaara?.trim() ?? "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(inicio)) return null;
  const aniversario = `${Number(inicio.slice(0, 4)) + 1}${inicio.slice(4)}`;
  if (!(hoje > aniversario)) return null;
  return {
    chave: "sem-capacitacao",
    titulo: "Docência há mais de um ano sem capacitação didática",
    detalhes: [
      `Em docência no CIAARA desde ${dataParaLeitura(inicio)}, sem capacitação didática registrada.`,
    ],
  };
}
