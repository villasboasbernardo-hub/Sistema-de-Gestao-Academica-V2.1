/**
 * O CASAMENTO do que a planilha escreve com o que o sistema cadastra — turma, disciplina, instrutor (spec 035, FR-017; C-8, C-9).
 *
 * > *"Casar turma (aba CRONOS ↔ turma 2027 do sistema), disciplina (currículo vigente da turma) e instrutor (texto da coluna
 * > INSTRUTOR, ex.: "CC <sobrenome>", "Prof <primeiro nome>", "CMG (RM1) <sobrenome>" ↔ cadastro de instrutores). Instrutor coletivo (LHFC,
 * > Orientadores) vira responsável coletivo, sem cadastro. O que não casar […] vai para uma lista de pendências, sem travar a
 * > importação."* — pedido de 08/12/2026
 *
 * ⚠️ **AMBÍGUO É PENDÊNCIA, NUNCA PALPITE**: «CC Alves» casa dois CC no cadastro (medido em 08/12/2026); escolher um deles em
 * silêncio poria TA na carga da pessoa errada. O Admin decide uma vez e o de-para fica no banco (`casarInstrutor` recebe os
 * apelidos já decididos).
 *
 * ⚠️ **NOME É DADO PESSOAL**: nada aqui escreve nome em lugar nenhum — compara e devolve `id`.
 */
import { valorRomano } from "@/lib/dominio/ordem-natural";

import { chaveDeDisciplina, chavesCasam, normalizarTexto } from "@/lib/dominio/cronograma/texto";

/* ------------------------------------------------------------------ turma */

export type TurmaCandidata = {
  readonly id: string;
  readonly codigo: string;
  readonly cursoCodigo: string;
  /** «T1», «T2» ou nulo. */
  readonly turma: string | null;
  readonly ano: number;
};

export type CasamentoDeTurma =
  | { readonly tipo: "casada"; readonly turma: TurmaCandidata }
  | { readonly tipo: "sem_par"; readonly candidatos: readonly TurmaCandidata[] };

/** A chave de comparação de uma sigla de curso: só letras e números, minúsculas, sem o «c» inicial e sem «qf». */
export function chaveDeCurso(sigla: string): string {
  let k = sigla
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]/g, "");
  k = k.replace(/^c(?=(ap|apa|esp|espc|exp)\b|(ap|apa|esp|espc|exp))/, "");
  return k.replace(/qf/g, "");
}

/** O nome da turma da planilha («C-Exp-OBS-ME 01/2027», «Exp-OBS-ME 1», «C-ESP-GAN / IALA») → sigla e número da turma. */
export function separarNomeDaTurma(nome: string): {
  readonly sigla: string;
  readonly numero: number | null;
  readonly ano: number | null;
} {
  const limpo = nome
    .replace(/\(.*?\)/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const m = /^(.*?)(?:\s+T?(\d{1,2})(?:\/(\d{4}))?|\s+(\d{4}))?$/.exec(limpo);
  const sigla = (m?.[1] ?? limpo).trim();
  const numero = m?.[2] !== undefined ? Number(m[2]) : null;
  const ano = m?.[3] !== undefined ? Number(m[3]) : m?.[4] !== undefined ? Number(m[4]) : null;
  return { sigla: sigla.replace(/^CRONOS\s+/i, ""), numero, ano };
}

export function casarTurma(entrada: {
  readonly nomeDaAba: string;
  readonly nomeDaTurma: string;
  readonly turmasDoAno: readonly TurmaCandidata[];
}): CasamentoDeTurma {
  const tentativas = [entrada.nomeDaTurma, entrada.nomeDaAba].filter((n) => n.trim() !== "");
  let candidatosVistos: TurmaCandidata[] = [];
  for (const nome of tentativas) {
    const { sigla, numero } = separarNomeDaTurma(nome);
    const chave = chaveDeCurso(sigla);
    if (chave === "") continue;
    const exatos = entrada.turmasDoAno.filter((t) => chaveDeCurso(t.cursoCodigo) === chave);
    const candidatos =
      exatos.length > 0
        ? exatos
        : entrada.turmasDoAno.filter(
            (t) =>
              chaveDeCurso(t.cursoCodigo).includes(chave) ||
              (chave.includes(chaveDeCurso(t.cursoCodigo)) &&
                // A aba com sufixo de MODALIDADE («EXP-METOC-OF-SP») é outro curso, não o presencial de mesma raiz
                // (medido no ensaio de 08/12/2026: ela casava a C-Exp-Metoc-Of 2027).
                !/^(sp|ead)$/.test(chave.replace(chaveDeCurso(t.cursoCodigo), ""))),
          );
    if (candidatos.length === 0) continue;
    candidatosVistos = candidatos;
    if (numero !== null) {
      const porNumero = candidatos.filter(
        (t) => t.turma !== null && Number(t.turma.replace(/\D/g, "")) === numero,
      );
      if (porNumero.length === 1) return { tipo: "casada", turma: porNumero[0] as TurmaCandidata };
      if (porNumero.length === 0 && candidatos.length === 1 && candidatos[0]?.turma === null)
        return { tipo: "casada", turma: candidatos[0] as TurmaCandidata };
      continue;
    }
    if (candidatos.length === 1) return { tipo: "casada", turma: candidatos[0] as TurmaCandidata };
  }
  return { tipo: "sem_par", candidatos: candidatosVistos };
}

/* ------------------------------------------------------------------ disciplina */

export type DisciplinaCandidata = {
  readonly id: string;
  readonly codigo: string;
  readonly nome: string;
  readonly nomeNoDsa: string | null;
  readonly chPrevista: number | null;
};

export type CasamentoDeDisciplina =
  | {
      readonly tipo: "casada";
      readonly disciplina: DisciplinaCandidata;
      readonly por: "codigo" | "nome" | "prefixo";
    }
  | { readonly tipo: "sem_par"; readonly candidatos: readonly DisciplinaCandidata[] };

export function casarDisciplina(entrada: {
  readonly sigla: string | null;
  readonly rotulo: string;
  readonly disciplinasDaTurma: readonly DisciplinaCandidata[];
}): CasamentoDeDisciplina {
  const { disciplinasDaTurma: lista } = entrada;
  if (entrada.sigla !== null) {
    const s = normalizarTexto(entrada.sigla);
    const porCodigo = lista.filter((d) => normalizarTexto(d.codigo) === s);
    if (porCodigo.length === 1)
      return { tipo: "casada", disciplina: porCodigo[0] as DisciplinaCandidata, por: "codigo" };
    // O romano da planilha contra o romano no início do nome do cadastro («IV – Meteorologia»).
    const romano = valorRomano(entrada.sigla);
    if (romano !== null) {
      const porRomano = lista.filter((d) => valorRomano(d.codigo) === romano);
      if (porRomano.length === 1)
        return { tipo: "casada", disciplina: porRomano[0] as DisciplinaCandidata, por: "codigo" };
    }
  }
  // O código entre parênteses no fim do nome («CONCEITOS BÁSICOS… (OPAP I)») é o código do currículo — medido no ensaio de
  // 08/12/2026: as quatro disciplinas da C-Esp-OpAP ficavam sem par, porque o parêntese mudava a contagem de palavras.
  const parentese = /\(([^()]+)\)\s*$/.exec(entrada.rotulo);
  if (parentese) {
    const doParentese = normalizarTexto(parentese[1] as string);
    const porCodigo = lista.filter((d) => normalizarTexto(d.codigo) === doParentese);
    if (porCodigo.length === 1)
      return { tipo: "casada", disciplina: porCodigo[0] as DisciplinaCandidata, por: "codigo" };
  }
  const chave = chaveDeDisciplina(entrada.rotulo.replace(/\s*\([^()]*\)\s*$/, ""));
  if (chave === "") return { tipo: "sem_par", candidatos: [] };
  const exatos = lista.filter(
    (d) =>
      chaveDeDisciplina(d.nome) === chave ||
      (d.nomeNoDsa !== null && chaveDeDisciplina(d.nomeNoDsa) === chave),
  );
  if (exatos.length === 1)
    return { tipo: "casada", disciplina: exatos[0] as DisciplinaCandidata, por: "nome" };
  if (exatos.length > 1) return { tipo: "sem_par", candidatos: exatos };
  const porPrefixo = lista.filter(
    (d) =>
      chavesCasam(chave, chaveDeDisciplina(d.nome)) ||
      (d.nomeNoDsa !== null && chavesCasam(chave, chaveDeDisciplina(d.nomeNoDsa))),
  );
  if (porPrefixo.length === 1)
    return { tipo: "casada", disciplina: porPrefixo[0] as DisciplinaCandidata, por: "prefixo" };
  return { tipo: "sem_par", candidatos: porPrefixo };
}

/* ------------------------------------------------------------------ instrutor */

export type InstrutorCandidato = {
  readonly id: string;
  readonly codigo: string;
  readonly pg: string;
  readonly nomeCompleto: string;
  readonly nomeDeGuerra: string | null;
  /** `Militar` | `Civil` — o cadastro distingue. */
  readonly categoria: string | null;
};

/** Um de-para já decidido pelo Admin (`cronograma_apelidos_de_instrutor`). */
export type Apelido = { readonly instrutorId: string | null; readonly coletivo: string | null };

export type CasamentoDeInstrutor =
  | {
      readonly tipo: "casado";
      readonly instrutorId: string;
      readonly por: "apelido" | "guerra" | "sobrenome" | "nome";
    }
  | { readonly tipo: "coletivo"; readonly texto: string }
  | { readonly tipo: "a_definir" }
  | { readonly tipo: "sem_par" }
  | { readonly tipo: "ambiguo"; readonly candidatos: readonly InstrutorCandidato[] };

const POSTOS =
  /^(CMG|CF|CC|CT|1[ºo°]\s?Ten|2[ºo°]\s?Ten|GM|SO|1[ºo°]\s?SG|2[ºo°]\s?SG|3[ºo°]\s?SG|CB|MN|SC\s?NS|SC|Professora?|Prof[ªa]?\.?)(?=[\s(-]|$)/i;
const COLETIVO = /lhfc|todos os instrutores|orientador|monitor|a definir|xxx/i;

export function ehColetivo(texto: string): boolean {
  return COLETIVO.test(texto);
}

/** «2ºTen (RM2-T) Fulana Sintética» → posto «2ºTen», qualificador «RM2-T», nome «Fulana Sintética». */
export function separarInstrutor(texto: string): {
  readonly posto: string | null;
  readonly nome: string;
} {
  const t = texto.replace(/\s+/g, " ").trim();
  const m = POSTOS.exec(t);
  if (!m) return { posto: null, nome: t };
  let resto = t.slice(m[0].length).trim();
  resto = resto
    .replace(/^\(([^)]*)\)\s*/, "")
    .replace(/^-[A-Z]{1,3}\b\s*/, "")
    .trim();
  return { posto: m[1] as string, nome: resto };
}

const chavePosto = (p: string) =>
  normalizarTexto(p)
    .replace(/\s/g, "")
    .replace(/^(\d)o/, "$1");
/**
 * «Prof»/«Profª» é o servidor civil — no cadastro, posto «SC» e categoria «SCNS» (emenda de 08/12/2026, D-E12: *"Prof/Profª
 * equivale a SC NS (servidor civil)"*). «SC NS» escrito por extenso também.
 */
const ehProf = (p: string | null) => p !== null && /^(prof|sc)/i.test(p);
const ehServidorCivil = (i: InstrutorCandidato) =>
  normalizarTexto(i.pg).replace(/\s/g, "") === "sc" ||
  normalizarTexto(i.categoria ?? "").replace(/\s/g, "") === "scns" ||
  normalizarTexto(i.categoria ?? "") === "civil" ||
  /^prof/i.test(i.pg);

export function casarInstrutor(entrada: {
  readonly texto: string | null;
  readonly instrutores: readonly InstrutorCandidato[];
  readonly apelidos: ReadonlyMap<string, Apelido>;
}): CasamentoDeInstrutor {
  const texto = entrada.texto?.trim() ?? "";
  if (texto === "") return { tipo: "a_definir" };
  const chave = normalizarTexto(texto);
  const apelido = entrada.apelidos.get(chave);
  if (apelido) {
    if (apelido.instrutorId !== null)
      return { tipo: "casado", instrutorId: apelido.instrutorId, por: "apelido" };
    if (apelido.coletivo !== null) return { tipo: "coletivo", texto: apelido.coletivo };
  }
  if (ehColetivo(texto))
    return /a definir|xxx/i.test(texto) ? { tipo: "a_definir" } : { tipo: "coletivo", texto };

  const { posto, nome } = separarInstrutor(texto);
  const tokens = normalizarTexto(nome).split(" ").filter(Boolean);
  if (tokens.length === 0) return { tipo: "sem_par" };
  const ultimo = tokens[tokens.length - 1] as string;
  const primeiro = tokens[0] as string;

  const doPosto =
    posto === null
      ? entrada.instrutores
      : ehProf(posto)
        ? entrada.instrutores.filter(ehServidorCivil)
        : entrada.instrutores.filter((i) => chavePosto(i.pg) === chavePosto(posto));

  // ⚠️ TODOS os caminhos são olhados, e o resultado só é «casado» quando UM instrutor é o único candidato por qualquer deles.
  //    Parar no nome de guerra casaria «CC Alves» com quem tem a guerra ALVES e esconderia o outro CC Alves do cadastro — a
  //    pessoa certa pode ser a segunda, e a decisão é do Admin (C-8).
  const tokensDoNome = (i: InstrutorCandidato) =>
    normalizarTexto(i.nomeCompleto).split(" ").filter(Boolean);
  const porGuerra = doPosto.filter(
    (i) => i.nomeDeGuerra !== null && normalizarTexto(i.nomeDeGuerra) === tokens.join(" "),
  );
  const porNomeInteiro = doPosto.filter((i) => tokens.every((t) => tokensDoNome(i).includes(t)));
  const porSobrenome = doPosto.filter((i) => {
    const n = tokensDoNome(i);
    return ehProf(posto) ? n[0] === primeiro : n.includes(ultimo);
  });
  const candidatos = [
    ...new Map([...porGuerra, ...porNomeInteiro, ...porSobrenome].map((i) => [i.id, i])).values(),
  ];
  if (candidatos.length === 0) return { tipo: "sem_par" };
  if (candidatos.length > 1) return { tipo: "ambiguo", candidatos };
  const unico = candidatos[0] as InstrutorCandidato;
  const por = porGuerra.includes(unico)
    ? "guerra"
    : porNomeInteiro.includes(unico)
      ? "nome"
      : "sobrenome";
  return { tipo: "casado", instrutorId: unico.id, por };
}
