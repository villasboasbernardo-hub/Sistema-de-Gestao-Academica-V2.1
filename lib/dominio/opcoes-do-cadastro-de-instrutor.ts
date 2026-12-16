/**
 * As listas fechadas do cadastro de instrutor: escolaridade, categoria e especialidade/habilitação (spec 043, FR-008).
 *
 * ⚠️ **NENHUMA OPÇÃO É NOVA.** São as do pedido de Bernardo Villas Boas na v2.0 (spec herdada `016-ficha-formulario-
 *    instrutores`, `FR-018`, `FR-020` e `FR-023`), com o catálogo de siglas transcrito do código dela
 *    (`ViewInstrutores.html`, `CATALOGO_ESP_HAB_OBS`). Aquela spec fala em 60 siglas «por aproximação»; são 57, e Bernardo acrescentou 2 em
 *    15/12/2026.
 *
 * > *"Um valor legado de `Esp_Hab_Obs` que não corresponda a nenhuma das 60 siglas do catálogo […] DEVE continuar visível
 * > na edição desse instrutor específico (nunca substituído silenciosamente), com aviso"* — `FR-024` da 016 herdada.
 *
 * ⚠️ **O TEXTO GRAVADO CONTINUA NO FORMATO DA BASE**, e não na sigla nua: praça `-HN`, oficial `(T)`, reserva `(RM2-T)`. O nome do instrutor
 *    é montado com o texto como está (`nome-instrutor.ts`); gravar `HN` criaria dois formatos na mesma lista.
 */
import { circuloDoPosto, type CirculoHierarquico } from "./circulo-hierarquico";
import { postoPorExtenso } from "./posto-por-extenso";

export type OpcaoDoCadastro = { readonly valor: string; readonly rotulo: string };

export const ESCOLARIDADES: readonly OpcaoDoCadastro[] = [
  "Nível médio",
  "Graduação",
  "Pós-Graduação",
  "Mestrado",
  "Doutorado",
].map((e) => ({ valor: e, rotulo: e }));

export const CATEGORIAS: readonly OpcaoDoCadastro[] = [
  { valor: "Militar da Ativa", rotulo: "Militar da Ativa" },
  { valor: "TTC", rotulo: "TTC" },
  { valor: "SCNS", rotulo: `SCNS - ${postoPorExtenso("SCNS")}` },
  { valor: "MMN", rotulo: "MMN - Magistério Militar Naval" },
];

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
  T: "Quadro Técnico",
  RM1: "Reserva 1ª Classe",
  RM2: "Reserva 2ª Classe",
  "RM2-T": "Reserva Quadro Técnico",
  RM3: "Reserva 3ª Classe",
  /* Acrescentadas por Bernardo Villas Boas em 15/12/2026: `NS` é nível superior, e a reserva é `RM1`, `RM1-T`, `RM2` e
   * `RM2-T`. ⚠️ `RM1-ME`, `RM1-MT`, `RM1-FR` e `RM1-HN`, de quatro cadastros, aguardam decisão (`PEND-043-4`). */
  NS: "Nível Superior",
  "RM1-T": "Reserva Quadro Técnico",
};

/**
 * Oficial ou praça, para o formato e o nome da especialidade. ⚠️ `CB` e `MN` são praças e ficam fora do mapa do FILTRO por
 * decisão da spec 015 (`circulo-hierarquico.ts`); aqui eles recebem o hífen como as outras.
 */
function circuloDaEspecialidade(posto: string): CirculoHierarquico | null {
  return circuloDoPosto(posto) ?? (/^(CB|MN)$/i.test(posto.trim()) ? "pracas" : null);
}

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

/** As mesmas siglas, com o nome que cada uma tem para o posto. Sem oficial nem praça, o rótulo traz os dois sentidos. */
export function especialidadesDoPosto(posto: string): readonly OpcaoDoCadastro[] {
  const circulo = circuloDaEspecialidade(posto);
  if (circulo === null) return ESPECIALIDADES;
  return ESPECIALIDADES.map((o) => {
    const nome = NOME_POR_CIRCULO[o.valor]?.[circulo];
    return nome === undefined ? o : { valor: o.valor, rotulo: `${o.valor} - ${nome}` };
  });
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

/** O que a seleção mostra para o texto gravado: a sigla do catálogo, ou o próprio texto quando ele não casa. */
export function especialidadeNaLista(gravada: string): string {
  const sigla = gravada.replace(/^[\s(-]+|[\s)-]+$/g, "");
  return Object.hasOwn(NOME_DA_ESPECIALIDADE, sigla) ? sigla : gravada;
}

/**
 * O texto a gravar para a opção escolhida.
 *
 * ⚠️ **QUEM NÃO MEXEU NÃO MUDA O DADO**: mesma opção e mesmo círculo devolvem o texto gravado, letra por letra. Só a
 *    escolha nova, ou a praça que virou oficial, recebe o formato do posto.
 */
export function especialidadeParaGravar({
  escolhida,
  posto,
  gravada,
  postoGravado,
}: {
  readonly escolhida: string;
  readonly posto: string;
  readonly gravada: string;
  readonly postoGravado: string;
}): string {
  const circulo = circuloDaEspecialidade(posto);
  if (
    escolhida === especialidadeNaLista(gravada) &&
    circulo === circuloDaEspecialidade(postoGravado)
  ) {
    return gravada;
  }
  if (!Object.hasOwn(NOME_DA_ESPECIALIDADE, escolhida)) return escolhida;
  /* A reserva vai entre parênteses em qualquer posto: `SO (RM1)`. `RM` sozinho é Radiologia Médica. */
  if (circulo === "oficiais" || /^RM\d/.test(escolhida)) return `(${escolhida})`;
  if (circulo === "pracas") return `-${escolhida}`;
  return escolhida;
}
