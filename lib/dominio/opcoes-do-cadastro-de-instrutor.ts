/**
 * As listas fechadas do cadastro de instrutor: escolaridade, categoria e especialidade/habilitação (spec 043, FR-008).
 *
 * ⚠️ São as do pedido de Bernardo Villas Boas na v2.0 (spec herdada `016-ficha-formulario-
 *    instrutores`, `FR-018`, `FR-020` e `FR-023`), com o catálogo de siglas transcrito do código dela
 *    (`ViewInstrutores.html`, `CATALOGO_ESP_HAB_OBS`). Desde a spec 044 a lista da tela é a dos cadastros, e o catálogo dá o nome e a
 *    saída «Outra».
 *
 * > *"Um valor legado de `Esp_Hab_Obs` que não corresponda a nenhuma das 60 siglas do catálogo […] DEVE continuar visível
 * > na edição desse instrutor específico (nunca substituído silenciosamente), com aviso"* — `FR-024` da 016 herdada.
 *
 * ⚠️ **O TEXTO GRAVADO CONTINUA NO FORMATO DA BASE**, e não na sigla nua: praça `-HN`, oficial `(T)`, reserva `(RM2-T)`. O nome do instrutor
 *    é montado com o texto como está (`nome-instrutor.ts`); gravar `HN` criaria dois formatos na mesma lista.
 */
import type { CirculoHierarquico } from "./circulo-hierarquico";
import {
  circuloDaSigla,
  juntarSigla,
  partesDaSigla,
  type PartesDaSigla,
  type Reserva,
} from "./sigla-do-instrutor";

export type OpcaoDoCadastro = { readonly valor: string; readonly rotulo: string };

export const ESCOLARIDADES: readonly OpcaoDoCadastro[] = [
  "Nível médio",
  "Graduação",
  "Pós-Graduação",
  "Mestrado",
  "Doutorado",
].map((e) => ({ valor: e, rotulo: e }));

const NOME_DA_ESPECIALIDADE: Readonly<Record<string, string>> = {
  AM: "Armamento",
  AV: "Aviação/FN",
  CA: "Corpo da Armada (oficial) ou Caldeira (praça)",
  CN: "Comunicações Navais",
  DT: "Direção de Tiro",
  HN: "Hidrografia e Navegação",
  MG: "Mergulho",
  MR: "Manobras e Reparos",
  OR: "Operador de Radar",
  OS: "Operador de Sonar",
  SI: "Sinais",
  CE: "Sistemas de Controle e Eletricidade",
  EL: "Eletricidade",
  ET: "Eletrônica",
  MA: "Máquinas",
  MO: "Motores/Motorista",
  CI: "Comunicações Interiores",
  CP: "Carpintaria",
  IF: "Infantaria",
  AT: "Artilharia",
  EG: "Engenharia",
  CO: "Comunicações/Cozinheiro",
  CT: "Carros Lagarta Anfíbios",
  MU: "Música",
  EF: "Enfermagem",
  FA: "Farmácia",
  HD: "Higiene Dental",
  PA: "Patologia Clínica",
  PR: "Prótese Dentária",
  RM: "Radiologia Médica",
  AD: "Administração",
  AR: "Arrumador",
  BA: "Barbeiro",
  DA: "Desenho de Arquitetura",
  DM: "Desenho Mecânico",
  ED: "Edificações",
  FR: "Faroleiro",
  GC: "Geodésia e Cartografia",
  GR: "Gráfica",
  ME: "Meteorologia",
  NT: "Nutrição e Dietética",
  PD: "Processamento de Dados",
  SQ: "Segurança do Tráfego Aquaviário",
  TC: "Telecomunicações",
  EP: "Educação Física",
  IM: "Intendentes",
  EN: "Engenheiros",
  Md: "Médico",
  CD: "Cirurgião-Dentista",
  S: "Apoio à Saúde",
  AA: "Auxiliar da Armada",
  AFN: "Auxiliar de Fuzileiro Naval",
  /* Acrescentadas por Bernardo Villas Boas em 15/12/2026, para o servidor civil. A reserva e o Quadro Técnico saíram daqui para um
   * campo próprio (spec 044, item 15). */
  NS: "Nível Superior",
  EBTT: "Ensino Básico, Técnico e Tecnológico",
};

/** RM1, RM2, RM3 e T, sozinhos ou juntos. Em branco para a ativa. */
export const OPCOES_DE_RESERVA: readonly {
  readonly valor: Reserva;
  readonly rotulo: string;
}[] = [
  { valor: "RM1", rotulo: "RM1 - Reserva de 1ª Classe" },
  { valor: "RM2", rotulo: "RM2 - Reserva de 2ª Classe" },
  { valor: "RM3", rotulo: "RM3 - Reserva de 3ª Classe" },
  { valor: "T", rotulo: "T - Quadro Técnico" },
  { valor: "RM1-T", rotulo: "RM1-T - Reserva de 1ª Classe, Quadro Técnico" },
  { valor: "RM2-T", rotulo: "RM2-T - Reserva de 2ª Classe, Quadro Técnico" },
  { valor: "RM3-T", rotulo: "RM3-T - Reserva de 3ª Classe, Quadro Técnico" },
];

/**
 * A sigla que muda de sentido com o círculo (Bernardo Villas Boas, 15/12/2026): `CA` é Corpo da Armada para oficial e
 * Caldeira para praça.
 *
 * ⚠️ A v2.0 dizia *Controle Aéreo* para praça (spec herdada 018, `FR-004`). Vale a palavra mais recente; a relação
 *    oficial confirma (`PEND-043-6`).
 */
const NOME_POR_CIRCULO: Readonly<Record<string, Readonly<Record<CirculoHierarquico, string>>>> = {
  CA: { oficiais: "Corpo da Armada", pracas: "Caldeira" },
};

/** As siglas em ordem alfabética, `HN - Hidrografia e Navegação` (spec 018 herdada). */
export const ESPECIALIDADES: readonly OpcaoDoCadastro[] = Object.entries(NOME_DA_ESPECIALIDADE)
  .map(([sigla, nome]) => ({ valor: sigla, rotulo: `${sigla} - ${nome}` }))
  .sort((a, b) => a.valor.localeCompare(b.valor, "pt-BR"));

/** `HN - Hidrografia e Navegação`; a sigla sem nome no catálogo aparece sozinha. */
function rotuloDaEspecialidade(sigla: string, posto: string): string {
  const circulo = circuloDaSigla(posto);
  const nome =
    (circulo === null ? undefined : NOME_POR_CIRCULO[sigla]?.[circulo]) ??
    (Object.hasOwn(NOME_DA_ESPECIALIDADE, sigla) ? NOME_DA_ESPECIALIDADE[sigla] : undefined);
  return nome === undefined ? sigla : `${sigla} - ${nome}`;
}

/** As que sempre aparecem, ainda que nenhum cadastro as tenha: são as do servidor civil (spec 044, item 12). */
const SEMPRE_NA_LISTA = ["NS", "EBTT"];

/** As siglas em uso nos cadastros, sem repetição, em ordem alfabética. */
export function especialidadesEmUso(
  gravadas: readonly (string | null | undefined)[],
): readonly string[] {
  return [
    ...new Set([
      ...SEMPRE_NA_LISTA,
      ...gravadas.map((g) => partesDaSigla(g).especialidade).filter((e) => e !== ""),
    ]),
  ].sort((a, b) => a.localeCompare(b, "pt-BR"));
}

export function opcoesDeEspecialidade(
  siglas: readonly string[],
  posto: string,
): readonly OpcaoDoCadastro[] {
  return siglas.map((sigla) => ({ valor: sigla, rotulo: rotuloDaEspecialidade(sigla, posto) }));
}

/** O resto do catálogo, para a saída «Outra». */
export function outrasEspecialidades(
  emUso: readonly string[],
  posto: string,
): readonly OpcaoDoCadastro[] {
  return opcoesDeEspecialidade(
    ESPECIALIDADES.map((o) => o.valor).filter((sigla) => !emUso.includes(sigla)),
    posto,
  );
}

/** `true` para a sigla gravada que o catálogo não conhece. */
export function foraDoCatalogo(sigla: string): boolean {
  return sigla !== "" && !Object.hasOwn(NOME_DA_ESPECIALIDADE, sigla);
}

/** `true` quando há valor gravado e ele não está na lista. */
export function foraDaLista(valor: string, opcoes: readonly OpcaoDoCadastro[]): boolean {
  return valor !== "" && !opcoes.some((o) => o.valor === valor);
}

/** As opções, com o valor antigo acrescentado no fim quando a lista não o tem — ele não some nem salva em branco. */
export function comValorAntigo(
  opcoes: readonly OpcaoDoCadastro[],
  valor: string,
): readonly OpcaoDoCadastro[] {
  return foraDaLista(valor, opcoes)
    ? [...opcoes, { valor, rotulo: `${valor} (fora da lista)` }]
    : opcoes;
}

/**
 * O texto a gravar para as duas escolhas, a especialidade e a reserva.
 *
 * ⚠️ **QUEM NÃO MEXEU NÃO MUDA O DADO**: as mesmas escolhas e o mesmo círculo devolvem o texto gravado, letra por letra. Só a
 *    escolha nova, ou a praça que virou oficial, recebe o formato do posto.
 */
export function siglaParaGravar({
  escolhida,
  posto,
  gravada,
  postoGravado,
}: {
  readonly escolhida: PartesDaSigla;
  readonly posto: string;
  readonly gravada: string;
  readonly postoGravado: string;
}): string {
  const antes = partesDaSigla(gravada);
  const igual =
    escolhida.especialidade === antes.especialidade &&
    escolhida.reserva === antes.reserva &&
    circuloDaSigla(posto) === circuloDaSigla(postoGravado);
  return igual ? gravada : juntarSigla(escolhida, posto);
}

/** A OM digitada em «Outra», na grafia da que já existe quando é a mesma. */
export function omParaGravar(digitada: string, existentes: readonly string[]): string {
  const chave = (t: string) => t.trim().replace(/\s+/g, " ").toLocaleLowerCase("pt-BR");
  return existentes.find((e) => chave(e) === chave(digitada)) ?? digitada.trim();
}
