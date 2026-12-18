/**
 * Datas para leitura — o PONTO ÚNICO do formato brasileiro (`DD/MM/AAAA`), documento 24,
 * `lib/formato/`.
 *
 * ⚠️ DATA DE CALENDÁRIO NÃO PASSA POR `Date`. `new Date("2021-03-01")` é meia-noite **em UTC**, e em
 * `America/Sao_Paulo` isso é 28/02 às 21h: a ficha mostraria o dia anterior ao gravado, sem erro. A
 * coluna é `date`, sem hora; a conversão é de texto para texto.
 *
 * ⚠️ **ESTAS FUNÇÕES SÃO AS ÚNICAS AUTORIZADAS A ESCREVER DATA NA TELA** *(decisão de Bernardo Villas
 * Boas, 05/10/2026: toda exibição em `DD/MM/AAAA`, dois dígitos de dia e mês, quatro de ano, barra)*.
 * A guarda `tests/unidade/formato-de-data.test.ts` reprova quem montar o formato por conta própria.
 * ⚠️ **E A DECISÃO É SÓ DE EXIBIÇÃO:** banco, URL, valor de `<input type="date">`, chave de ordenação
 * e aritmética de calendário continuam em **ISO** (`AAAA-MM-DD`). Formatar um desses é defeito, e o
 * caro é o do formulário: um `<input type="date">` que receba `05/10/2026` abre **vazio**, e gravar
 * em seguida escreve nulo sobre a janela que existia, sem erro na tela.
 */

/** O fuso da apresentação. O banco guarda UTC; a CIAARA-11 lê em `America/Sao_Paulo`. */
const FUSO_DA_CIAARA = "America/Sao_Paulo";

/** `AAAA-MM-DD` → `DD/MM/AAAA`. Vazio ou fora do formato devolve "—", nunca "Invalid Date". */
export function dataParaLeitura(valor: string | null | undefined): string {
  const casamento = /^(\d{4})-(\d{2})-(\d{2})$/.exec(valor?.trim() ?? "");
  if (!casamento) return "—";
  const [, ano, mes, dia] = casamento;
  return `${dia}/${mes}/${ano}`;
}

/**
 * O intervalo de uma semana, para ler: *"26/10 a 31/10/2026"* — o primeiro dia **sem** o ano quando os dois são do mesmo
 * ano (Bloco 15, spec 030, D-18: *"código da turma · Semana 30 de 37 · 26/10 a 31/10/2026"*).
 *
 * ⚠️ **A SEMANA QUE ATRAVESSA O ANO LEVA OS DOIS ANOS** (*"29/12/2025 a 03/01/2026"*): o curto diria que o primeiro dia é
 *    de 2026. Um dia só sai inteiro, uma vez; o que não é data devolve vazio — quem chama não escreve meia frase.
 */
export function intervaloDeDatas(
  de: string | null | undefined,
  ate: string | null | undefined,
): string {
  const inicio = dataParaLeitura(de);
  const fim = dataParaLeitura(ate);
  if (dataIlegivel(inicio) || dataIlegivel(fim)) return "";
  if (inicio === fim) return fim;
  const mesmoAno = inicio.slice(6) === fim.slice(6);
  return `${mesmoAno ? inicio.slice(0, 5) : inicio} a ${fim}`;
}

/**
 * `AAAA-MM-DD` → `DD/MM` — a data SEM o ano, para o cabeçalho de semana do cronograma e as faixas do Calendário PROENS
 * (spec 035), que repetem o ano no título. Vazio ou fora do formato devolve "—".
 *
 * ⚠️ **ELA MORA AQUI, E NÃO NUMA TELA**, porque `dataParaLeitura(x).slice(0, 5)` era o terceiro dono do formato sem ano
 *    (spec 016, FR-005.4) — a guarda `formato-de-data.test.ts` proíbe o recorte fora deste arquivo.
 */
export function diaMes(valor: string | null | undefined): string {
  const inteira = dataParaLeitura(valor);
  return dataIlegivel(inteira) ? inteira : inteira.slice(0, 5);
}

/** `AAAA-MM-DD` → `DD` — só o dia, para a faixa «dd–dd» do cabeçalho da aba CRONOS (spec 035). Vazio quando não se lê. */
export function diaDoMes(valor: string | null | undefined): string {
  const inteira = dataParaLeitura(valor);
  return dataIlegivel(inteira) ? "" : inteira.slice(0, 2);
}

/** `true` quando `dataParaLeitura` não conseguiu ler o valor — serve de porteiro a quem interpola. */
export function dataIlegivel(formatada: string): boolean {
  return formatada === "—";
}

/**
 * `timestamptz` → `DD/MM/AAAA`, no fuso da CIAARA-11.
 *
 * ⚠️ **ELA É IRMÃ DE `dataParaLeitura`, E NÃO SUBSTITUTA: O TIPO DO DADO É OUTRO.** `ultimo_acesso`
 * chega como `2026-10-03T14:11:09.123Z` e **não casa** a regex da irmã — passá-lo para lá devolveria
 * `"—"` em silêncio, onde havia uma data. Aqui o `Date` é legítimo, porque o valor **é** um instante.
 *
 * ⚠️ **O FUSO É DECLARADO, E ISSO CONSERTA UM DEFEITO QUE EXISTIA** (medido em 05/10/2026): as duas
 * telas de conta chamavam `new Date(…).toLocaleDateString("pt-BR")` **sem** `timeZone`, e o fuso que
 * valia era o do PROCESSO — `America/Sao_Paulo` nesta máquina e **UTC na Vercel**. Um acesso às 22h
 * de Brasília aparecia com a data do dia seguinte no preview e com a data certa no local: verde na
 * máquina de quem programa, errado para quem usa.
 */
export function instanteParaLeitura(valor: string | null | undefined): string {
  const instante = emInstante(valor);
  if (instante === null) return "—";
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: FUSO_DA_CIAARA,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(instante);
}

/**
 * `timestamptz` → `DD/MM/AAAA, HH:MM`, no fuso da CIAARA-11.
 *
 * ⚠️ **O SEGUNDO FICA FORA.** Quem lê *"último acesso"* decide com o dia e a hora; o segundo só
 * alarga a coluna. Se algum dia um rastro de auditoria precisar dele, a função nasce ao lado — não
 * se acrescenta um parâmetro aqui, porque seria o mesmo nome com dois contratos.
 */
export function instanteComHoraParaLeitura(valor: string | null | undefined): string {
  const instante = emInstante(valor);
  if (instante === null) return "—";
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: FUSO_DA_CIAARA,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(instante);
}

/** O instante, ou `null` — nunca `Invalid Date` adiante (`RN-DEG-01`). */
function emInstante(valor: string | null | undefined): Date | null {
  const texto = valor?.trim() ?? "";
  if (texto === "") return null;
  const instante = new Date(texto);
  return Number.isNaN(instante.getTime()) ? null : instante;
}

/**
 * O dia da semana abreviado, em maiúsculas, como o documento impresso o escreve.
 *
 * ⚠️ **A LISTA COMEÇA NO DOMINGO porque é o índice de `getUTCDay()`** — reordená-la para começar na
 * segunda exigiria aritmética a mais para ganhar nada.
 */
export const DIA_DA_SEMANA = ["DOM", "SEG", "TER", "QUA", "QUI", "SEX", "SÁB"] as const;

/**
 * `AAAA-MM-DD` → `SEG` — a sigla do dia da semana, a mesma de `dataComDiaDaSemana`. Vazio quando a
 * data não se lê. ⚠️ **ELA EXISTE PARA O PAPEL E A PLANILHA, que escrevem a sigla e a data em
 * linhas separadas** (spec 016, FR-005.1): até 18/10/2026 cada um tinha a sua lista de dias.
 */
export function siglaDoDiaDaSemana(iso: string): string {
  if (dataIlegivel(dataParaLeitura(iso))) return "";
  const [ano, mes, dia] = iso.split("-").map(Number);
  const indice = new Date(Date.UTC(ano ?? 1970, (mes ?? 1) - 1, dia ?? 1)).getUTCDay();
  return DIA_DA_SEMANA[indice] ?? "";
}

/**
 * `AAAA-MM-DD` → `SEG 06/04/2026` — a coluna **DIA** do DSA, na tela e no papel.
 *
 * ⚠️ **ELA SUBIU PARA CÁ NO PR 3 DA SPEC 013, e a razão é a de sempre: o SEGUNDO DONO.** Ela nasceu
 * privada em `components/ciaara/grade-dsa.tsx`, e a rota de impressão precisava do **mesmo** rótulo
 * — `praticas-da-planilha.md` §1.2 mede *"DIA (data e dia da semana, uma vez por dia)"* nos PDFs
 * assinados. Copiá-la para o papel criaria o quinto dono do formato de data que a spec 012 reduziu a
 * um, e a divergência apareceria no dia em que alguém mudasse a abreviação num dos dois.
 *
 * ⚠️ **`Date.UTC` E NÃO `new Date(iso)`, e a diferença não é estilo:** o segundo interpreta
 * `aaaa-mm-dd` como UTC em alguns navegadores e como local em outros, e o dia da semana **saía
 * errado na fronteira do fuso** — sem erro nenhum, só com a letra trocada.
 *
 * ⚠️ **A DATA SAI INTEIRA DE `dataParaLeitura`.** A primeira escrita fazia `.slice(0, 5)` para
 * mostrar só `DD/MM`, e `formato-de-data.test.ts` reprovou, com razão. O dia completo é mais largo
 * e não tem segundo dono.
 */
export function dataComDiaDaSemana(iso: string): string {
  const legivel = dataParaLeitura(iso);
  if (dataIlegivel(legivel)) return legivel;
  return `${siglaDoDiaDaSemana(iso)} ${legivel}`;
}

/** A hora de agora no fuso da CIAARA-11, `HH:MM` — para comparar com o fim de um tempo de aula (é um INSTANTE, não horário de TA). */
export function horaNaCiaara(agora: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: FUSO_DA_CIAARA,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(agora);
}

/** Os meses como a Marinha os escreve na data naval (`01JUL`), na ordem do calendário. */
const MES_NAVAL = [
  "JAN",
  "FEV",
  "MAR",
  "ABR",
  "MAI",
  "JUN",
  "JUL",
  "AGO",
  "SET",
  "OUT",
  "NOV",
  "DEZ",
] as const;

function partesDaData(iso: string | null | undefined) {
  const casamento = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso?.trim() ?? "");
  if (!casamento) return null;
  const [, ano = "", mes = "", dia = ""] = casamento;
  const sigla = MES_NAVAL[Number(mes) - 1];
  return sigla ? { ano, sigla, dia } : null;
}

/**
 * `AAAA-MM-DD` → `01JUL` — a data naval da LIQ, sem o ano (spec 048: *"Datas no formato naval `DDMMM` (01JUL)"*, lido no
 * Anexo do Of nº 66/2026). Vazio quando a data não se lê — o papel nunca leva "Invalid Date".
 */
export function dataNaval(iso: string | null | undefined): string {
  const partes = partesDaData(iso);
  return partes ? `${partes.dia}${partes.sigla}` : "";
}

/** `AAAA-MM-DD` → `30JAN20` — a data naval com o ano em dois dígitos, a da coluna de assunção da LIQ. */
export function dataNavalComAno(iso: string | null | undefined): string {
  const partes = partesDaData(iso);
  return partes ? `${partes.dia}${partes.sigla}${partes.ano.slice(2)}` : "";
}

/** O período naval da seção 2 da LIQ: `01JUL a 17JUL`. Um dia só sai uma vez. */
export function periodoNaval(periodo: {
  readonly inicio: string;
  readonly termino: string;
}): string {
  const inicio = dataNaval(periodo.inicio);
  const termino = dataNaval(periodo.termino);
  if (inicio === "" || termino === "") return "";
  return inicio === termino ? inicio : `${inicio} a ${termino}`;
}
