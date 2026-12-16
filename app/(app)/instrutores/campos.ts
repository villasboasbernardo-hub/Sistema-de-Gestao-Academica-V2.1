/**
 * Os campos do formulário de instrutor — **módulo comum, sem marcador de cliente**.
 *
 * ⚠️ ELES VIVEM FORA DE `FormularioDeInstrutor.tsx` DE PROPÓSITO. Tudo o que um arquivo com
 * `"use client"` exporta vira referência de cliente, e a página de servidor que importasse esta lista
 * de lá receberia um marcador, e não a lista. As páginas e a folha leem daqui.
 *
 * ⚠️ NENHUM CAMPO DE CARGA HORÁRIA (`FR-015`), e nenhuma identificação civil (spec 046, item 3).
 */

export const CAMPOS_FUNCIONAIS = [
  "posto_graduacao",
  "esp_hab_obs",
  "nome_completo",
  "categoria",
  "om",
  "nome_guerra",
  "nip",
  "data_nascimento",
  "dep_divisao",
  "data_assuncao_setor",
  "email",
  "regime_trabalho",
  "nivel_escolaridade",
  "formacao_principal_secundaria",
  /*
   * Spec 020 (Bloco 5), C-9 e C-10: a lista fechada (que vira texto separado por vírgula no formulário) e o texto
   * antigo que não casou com ela. A coluna `capacitacao_didatica` é aposentada: nenhuma tela a lê nem a grava.
   */
  "capacitacoes_didaticas",
  "capacitacao_didatica_a_corrigir",
  "data_inicio_docencia_mb",
  "data_inicio_docencia_ciaara",
  "ultima_avaliacao_desempenho",
  "data_avaliacao_desempenho",
  "preferencia",
  "antiguidade_declarada",
  "area_conhecimento",
] as const;

export type CampoFuncional = (typeof CAMPOS_FUNCIONAIS)[number];
export type ValoresFuncionais = Readonly<Record<CampoFuncional, string>>;

/** O que a lista de colunas da ficha pede ao banco, sem PII. */
export const COLUNAS_FUNCIONAIS = CAMPOS_FUNCIONAIS.join(", ");

/** O que a ficha lê, na tela e no papel. Literal, porque o tipo da leitura sai do texto. */
export const COLUNAS_DA_FICHA =
  "id, codigo, status, posto_graduacao, esp_hab_obs, nome_completo, categoria, om, nome_guerra, nip, data_nascimento, dep_divisao, data_assuncao_setor, email, regime_trabalho, nivel_escolaridade, formacao_principal_secundaria, capacitacoes_didaticas, capacitacao_didatica_a_corrigir, data_inicio_docencia_mb, data_inicio_docencia_ciaara, ultima_avaliacao_desempenho, data_avaliacao_desempenho, preferencia, antiguidade_declarada, area_conhecimento";

/** Converte uma linha do banco em valores de formulário: `null` vira texto vazio, nunca "null". */
function paraTexto<C extends string>(
  campos: readonly C[],
  linha: Readonly<Record<string, unknown>> | null,
): Readonly<Record<C, string>> {
  return Object.fromEntries(
    campos.map((c) => {
      const bruto = linha?.[c];
      return [c, bruto === null || bruto === undefined ? "" : String(bruto)];
    }),
  ) as Readonly<Record<C, string>>;
}

export const valoresFuncionaisDe = (linha: Readonly<Record<string, unknown>> | null) =>
  paraTexto(CAMPOS_FUNCIONAIS, linha);
