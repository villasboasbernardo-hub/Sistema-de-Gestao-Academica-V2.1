/**
 * A importação inteira, PURA: a pasta lida + o que o banco já tem → o lote de cada turma, a prévia e as pendências (spec 035,
 * FR-016 a FR-019). As Server Actions só leem o banco, chamam isto e gravam o que a confirmação pedir.
 *
 * ⚠️ **NADA AQUI GRAVA**: a prévia é o resultado desta função, e a confirmação a recomputa no servidor com os mesmos insumos
 * (o cliente não decide o que grava).
 */
import type { AbaLida, PastaLida } from "./planilha";

import {
  divergenciasDeDatas,
  type DivergenciaDeData,
  type TurmaDoCalendario,
} from "@/lib/dominio/cronograma/calendario-proens";
import { normalizarTexto } from "@/lib/dominio/cronograma/texto";
import type { CelulaDoPrevisto, LinhaDoPrevisto } from "@/lib/dominio/cronograma/tipos";
import {
  casarDisciplina,
  casarInstrutor,
  casarTurma,
  type Apelido,
  type CasamentoDeTurma,
  type DisciplinaCandidata,
  type InstrutorCandidato,
  type TurmaCandidata,
} from "./casamento";
import { ehAbaDeTurma, lerAbaCronos, type AbaCronosLida, type LinhaLida } from "./cronos";
import {
  chaveNatural,
  previaDaTurma,
  type LinhaParaGravar,
  type PreviaDaTurma,
  type QuemDaPlanilha,
} from "./previa";
import {
  lerAlocacaoPorSala,
  lerDatasDosCursos,
  nomeDaSalaNoCadastro,
  type AlocacaoLida,
} from "./proens";

export type TipoDeArquivo = "cronos" | "proens";

export type PendenciaDaImportacao = {
  readonly aba: string | null;
  readonly turmaId: string | null;
  readonly tipo: string;
  readonly descricao: string;
  readonly dados: Readonly<Record<string, unknown>>;
};

export type TurmaParaImportar = TurmaCandidata & {
  readonly disciplinas: readonly DisciplinaCandidata[];
  readonly linhasAtuais: readonly LinhaDoPrevisto[];
  readonly celulasAtuais: readonly CelulaDoPrevisto[];
};

export type AbaImportada = {
  readonly nomeDaAba: string;
  readonly nomeDaTurma: string;
  readonly turma: TurmaCandidata | null;
  readonly lida: AbaCronosLida;
  /** O lote pronto para a RPC (vazio quando a turma não casou). */
  readonly lote: readonly LinhaParaGravar[];
  readonly previa: PreviaDaTurma | null;
  readonly pendencias: readonly PendenciaDaImportacao[];
  /** Os apelidos que o casamento criaria ao gravar (texto → instrutor), para a confirmação persistir. */
  readonly apelidosNovos: readonly {
    readonly texto: string;
    readonly textoOriginal: string;
    readonly instrutorId: string;
  }[];
};

export type ImportacaoCronos = {
  readonly tipo: "cronos";
  readonly abas: readonly AbaImportada[];
  readonly pendencias: readonly PendenciaDaImportacao[];
};

export type AlocacaoParaGravar = {
  readonly turmaId: string;
  readonly salaNome: string;
  readonly inicio: string;
  readonly fim: string;
};

export type ImportacaoProens = {
  readonly tipo: "proens";
  readonly divergencias: readonly DivergenciaDeData[];
  readonly alocacoes: readonly AlocacaoParaGravar[];
  readonly alocacoesLidas: readonly AlocacaoLida[];
  readonly pendencias: readonly PendenciaDaImportacao[];
};

/** Reconhece o arquivo pelas abas (contracts/importacao.md). */
export function tipoDoArquivo(pasta: PastaLida): TipoDeArquivo | null {
  const nomes = pasta.abas.map((a) => normalizarTexto(a.nome));
  if (nomes.includes("carga por instrutor") || nomes.some((n) => n.startsWith("cronos ")))
    return "cronos";
  if (nomes.includes("datas dos cursos") && nomes.includes("alocacao por sala")) return "proens";
  return null;
}

/** A versão no nome do arquivo («…_v13_…» → «v13»). */
export function versaoDoNome(nome: string): string | null {
  return /\b(v\d{1,3})\b/i.exec(nome)?.[1]?.toLowerCase() ?? null;
}

function pendencia(
  aba: string | null,
  turmaId: string | null,
  tipo: string,
  descricao: string,
  dados: Record<string, unknown> = {},
): PendenciaDaImportacao {
  return { aba, turmaId, tipo, descricao, dados };
}

/** Converte uma linha lida (e os subitens) nas linhas para gravar, casando disciplina e instrutor; acumula pendências. */
function linhasParaGravar(
  aba: AbaCronosLida,
  turma: TurmaParaImportar,
  instrutores: readonly InstrutorCandidato[],
  apelidos: ReadonlyMap<string, Apelido>,
  pendencias: PendenciaDaImportacao[],
  apelidosNovos: { texto: string; textoOriginal: string; instrutorId: string }[],
): LinhaParaGravar[] {
  const saida: LinhaParaGravar[] = [];
  let ordem = 0;

  const instrutor = (
    texto: string | null,
    rotulo: string,
  ): Pick<LinhaParaGravar, "instrutorId" | "quem"> => {
    const r = casarInstrutor({ texto, instrutores, apelidos });
    const quem = (tipo: QuemDaPlanilha["tipo"], candidatos: readonly string[] = []) => ({
      texto,
      tipo,
      candidatos,
    });
    switch (r.tipo) {
      case "casado":
        if (r.por !== "apelido" && texto)
          apelidosNovos.push({
            texto: normalizarTexto(texto),
            textoOriginal: texto,
            instrutorId: r.instrutorId,
          });
        return { instrutorId: r.instrutorId, quem: quem("casado") };
      case "coletivo":
        return { instrutorId: null, quem: quem("coletivo") };
      case "ambiguo":
        pendencias.push(
          pendencia(
            aba.nomeDaAba,
            turma.id,
            "instrutor_ambiguo",
            `«${texto}» (${rotulo}) casa ${r.candidatos.length} instrutores — escolha um.`,
            {
              texto,
              candidatos: r.candidatos.map((c) => ({ id: c.id, codigo: c.codigo, pg: c.pg })),
            },
          ),
        );
        return {
          instrutorId: null,
          quem: quem(
            "ambiguo",
            r.candidatos.map((c) => c.codigo),
          ),
        };
      case "sem_par":
        pendencias.push(
          pendencia(
            aba.nomeDaAba,
            turma.id,
            "instrutor_sem_par",
            `«${texto}» (${rotulo}) não casa nenhum instrutor do cadastro.`,
            { texto },
          ),
        );
        return { instrutorId: null, quem: quem("sem_par") };
      default:
        return { instrutorId: null, quem: quem("a_definir") };
    }
  };

  const converter = (
    l: LinhaLida,
    chaveDaMae: string | null,
    disciplinaId: string | null,
  ): LinhaParaGravar => {
    ordem += 1;
    const base = {
      tipo: l.tipo,
      chaveDaMae,
      disciplinaId: l.tipo === "disciplina" || l.tipo === "subitem" ? disciplinaId : null,
      rotulo: l.rotulo,
      sigla: l.sigla,
      parte: l.parte,
      chPrevista: l.chPrevista,
      contaNaNumeracao: true,
      ordem,
      celulas: l.celulas,
    };
    const quem =
      l.tipo === "disciplina" || l.tipo === "subitem"
        ? instrutor(l.instrutorTexto, l.rotulo)
        : { instrutorId: null, quem: { texto: null, tipo: "a_definir" as const, candidatos: [] } };
    return { ...base, ...quem };
  };

  for (const l of aba.linhas) {
    let disciplinaId: string | null = null;
    if (l.tipo === "disciplina") {
      const r = casarDisciplina({
        sigla: l.sigla,
        rotulo: l.rotulo,
        disciplinasDaTurma: turma.disciplinas,
      });
      if (r.tipo === "casada") {
        disciplinaId = r.disciplina.id;
        if (
          l.chPrevista !== null &&
          r.disciplina.chPrevista !== null &&
          l.chPrevista !== r.disciplina.chPrevista
        ) {
          pendencias.push(
            pendencia(
              aba.nomeDaAba,
              turma.id,
              "ch_diferente",
              `${l.rotulo}: CH do CRONOS ${l.chPrevista} ≠ CH do currículo ${r.disciplina.chPrevista}. A linha entra com a do CRONOS.`,
              {
                rotulo: l.rotulo,
                cronos: l.chPrevista,
                curriculo: r.disciplina.chPrevista,
                disciplinaId,
              },
            ),
          );
        }
      } else {
        pendencias.push(
          pendencia(
            aba.nomeDaAba,
            turma.id,
            "disciplina_sem_par",
            `«${l.rotulo}»${l.sigla ? ` (${l.sigla})` : ""} não casa disciplina do currículo da turma${r.candidatos.length ? ` — candidatas: ${r.candidatos.map((c) => c.nome).join(", ")}` : ""}.`,
            {
              rotulo: l.rotulo,
              sigla: l.sigla,
              candidatos: r.candidatos.map((c) => ({ id: c.id, nome: c.nome })),
            },
          ),
        );
      }
    }
    const mae = converter(l, null, disciplinaId);
    saida.push(mae);
    const chaveDaMae = chaveNatural(mae, null);
    for (const s of l.subitens) saida.push(converter(s, chaveDaMae, disciplinaId));
  }
  // As semanas especiais: uma linha por rótulo, com uma célula (TA 0) em cada semana.
  const porRotulo = new Map<
    string,
    { rotulo: string; contaNaNumeracao: boolean; semanas: string[] }
  >();
  for (const e of aba.especiais) {
    const chave = `${normalizarTexto(e.rotulo)}|${e.contaNaNumeracao}`;
    const atual = porRotulo.get(chave) ?? {
      rotulo: e.rotulo,
      contaNaNumeracao: e.contaNaNumeracao,
      semanas: [],
    };
    atual.semanas.push(e.segunda);
    porRotulo.set(chave, atual);
  }
  for (const e of porRotulo.values()) {
    ordem += 1;
    saida.push({
      tipo: "semana_especial",
      chaveDaMae: null,
      disciplinaId: null,
      rotulo: e.rotulo,
      sigla: null,
      parte: null,
      instrutorId: null,
      quem: { texto: null, tipo: "a_definir", candidatos: [] },
      chPrevista: null,
      contaNaNumeracao: e.contaNaNumeracao,
      ordem,
      celulas: new Map(e.semanas.map((s) => [s, 0])),
    });
  }
  return saida;
}

export function montarImportacaoCronos(entrada: {
  readonly pasta: PastaLida;
  readonly turmasDoAno: readonly TurmaParaImportar[];
  readonly instrutores: readonly InstrutorCandidato[];
  readonly apelidos: ReadonlyMap<string, Apelido>;
}): ImportacaoCronos {
  const gerais: PendenciaDaImportacao[] = [];
  const turmasVistas = new Map<string, string>();
  const abas: AbaImportada[] = [];
  for (const aba of entrada.pasta.abas.filter((a) => ehAbaDeTurma(a.nome))) {
    const lida = lerAbaCronos(aba);
    const pendencias: PendenciaDaImportacao[] = lida.pendencias.map((p) =>
      pendencia(aba.nome, null, p.tipo, p.descricao, p.dados),
    );
    const casamento = casarTurma({
      nomeDaAba: aba.nome,
      nomeDaTurma: lida.nomeDaTurma,
      turmasDoAno: entrada.turmasDoAno,
    });
    if (casamento.tipo === "sem_par") {
      pendencias.push(
        pendencia(
          aba.nome,
          null,
          "turma_sem_par",
          `A aba «${aba.nome}» (${lida.nomeDaTurma || "sem título"}) não casa turma do ano no sistema${casamento.candidatos.length ? ` — candidatas: ${casamento.candidatos.map((c) => c.codigo).join(", ")}` : ""}. A aba não foi importada.`,
          { candidatos: casamento.candidatos.map((c) => c.codigo) },
        ),
      );
      abas.push({
        nomeDaAba: aba.nome,
        nomeDaTurma: lida.nomeDaTurma,
        turma: null,
        lida,
        lote: [],
        previa: null,
        pendencias,
        apelidosNovos: [],
      });
      continue;
    }
    const turma = entrada.turmasDoAno.find((t) => t.id === casamento.turma.id) as TurmaParaImportar;
    const abaAnterior = turmasVistas.get(turma.id);
    if (abaAnterior !== undefined) {
      pendencias.push(
        pendencia(
          aba.nome,
          turma.id,
          "aba_duplicada",
          `A aba «${aba.nome}» repete a turma ${turma.codigo}, já importada pela aba «${abaAnterior}». Esta não foi importada.`,
          {},
        ),
      );
      abas.push({
        nomeDaAba: aba.nome,
        nomeDaTurma: lida.nomeDaTurma,
        turma: casamento.turma,
        lida,
        lote: [],
        previa: null,
        pendencias,
        apelidosNovos: [],
      });
      continue;
    }
    turmasVistas.set(turma.id, aba.nome);
    for (const p of pendencias)
      if (p.turmaId === null) (p as { turmaId: string | null }).turmaId = turma.id;
    const apelidosNovos: { texto: string; textoOriginal: string; instrutorId: string }[] = [];
    const lote = linhasParaGravar(
      lida,
      turma,
      entrada.instrutores,
      entrada.apelidos,
      pendencias,
      apelidosNovos,
    );
    const previa = previaDaTurma({
      linhasAtuais: turma.linhasAtuais,
      celulasAtuais: turma.celulasAtuais,
      lidas: lote,
    });
    abas.push({
      nomeDaAba: aba.nome,
      nomeDaTurma: lida.nomeDaTurma,
      turma: casamento.turma,
      lida,
      lote,
      previa,
      pendencias,
      apelidosNovos,
    });
  }
  return { tipo: "cronos", abas, pendencias: gerais };
}

export function montarImportacaoProens(entrada: {
  readonly pasta: PastaLida;
  readonly turmasDoAno: readonly (TurmaCandidata & TurmaDoCalendario)[];
  readonly salas: readonly { readonly id: string; readonly nome: string }[];
}): ImportacaoProens {
  const pendencias: PendenciaDaImportacao[] = [];
  const achar = (nome: string): AbaLida | undefined =>
    entrada.pasta.abas.find((a) => normalizarTexto(a.nome) === normalizarTexto(nome));
  const datas = achar("Datas dos cursos");
  const salas = achar("Alocação por sala");

  const casar = (nome: string) =>
    casarTurma({ nomeDaAba: "", nomeDaTurma: nome, turmasDoAno: entrada.turmasDoAno });

  const divergencias = datas
    ? divergenciasDeDatas(
        lerDatasDosCursos(datas).map((lida) => {
          const r = casar(`${lida.curso} ${lida.turma}`);
          return {
            lida,
            turma:
              r.tipo === "casada"
                ? (entrada.turmasDoAno.find((t) => t.id === r.turma.id) ?? null)
                : null,
          };
        }),
      )
    : [];
  for (const d of divergencias) {
    pendencias.push(
      pendencia(
        "Datas dos cursos",
        d.turmaCodigo === null
          ? null
          : (entrada.turmasDoAno.find((t) => t.codigo === d.turmaCodigo)?.id ?? null),
        d.campo === "turma" ? "turma_sem_par" : "data_diverge",
        d.campo === "turma"
          ? `${d.proens} está no PROENS e não tem turma no sistema.`
          : `${d.turmaCodigo}: ${d.campo === "inicio" ? "início" : "fim"} no PROENS ${d.proens ?? "a definir"}, no sistema ${d.sistema ?? "sem data"}. Só listado — nada muda na turma.`,
        { ...d },
      ),
    );
  }

  const alocacoes: AlocacaoParaGravar[] = [];
  let alocacoesLidas: readonly AlocacaoLida[] = [];
  if (salas) {
    const lidas = lerAlocacaoPorSala(salas);
    alocacoesLidas = lidas.alocacoes;
    for (const p of lidas.pendencias)
      pendencias.push(pendencia("Alocação por sala", null, p.tipo, p.descricao, p.dados));
    const salasPorNome = new Map(entrada.salas.map((s) => [normalizarTexto(s.nome), s]));
    for (const a of lidas.alocacoes) {
      const sala = salasPorNome.get(normalizarTexto(nomeDaSalaNoCadastro(a.salaTexto)));
      if (!sala) {
        pendencias.push(
          pendencia(
            "Alocação por sala",
            null,
            "sala_sem_cadastro",
            `A sala «${a.salaTexto}» não está no cadastro de salas.`,
            { sala: a.salaTexto },
          ),
        );
        continue;
      }
      // «C-ESP-GAN / IALA» já veio dividido; o IALA sem turma vira pendência, o C-ESP-GAN casa a turma do curso.
      const pelaSigla = casar(a.turmaTexto.replace(/-PR$/i, ""));
      // T1 × T2 sem número na planilha («C-EXP-OBS-ME-PR»): desempata pela turma cujo período toca o da alocação (medido no v10:
      // 9 das 17 alocações ficavam sem turma por isso). Mais de uma, ou nenhuma, continua pendência.
      const r =
        pelaSigla.tipo === "casada"
          ? pelaSigla
          : desempatarPeloPeriodo(pelaSigla.candidatos, a, entrada.turmasDoAno);
      if (r.tipo !== "casada") {
        pendencias.push(
          pendencia(
            "Alocação por sala",
            null,
            "sala_sem_turma",
            `«${a.turmaTexto}» (${a.salaTexto}, ${a.inicio} a ${a.fim}) não casa turma do ano.`,
            { turma: a.turmaTexto, sala: a.salaTexto, inicio: a.inicio, fim: a.fim },
          ),
        );
        continue;
      }
      alocacoes.push({ turmaId: r.turma.id, salaNome: sala.nome, inicio: a.inicio, fim: a.fim });
    }
  }
  return { tipo: "proens", divergencias, alocacoes, alocacoesLidas, pendencias };
}

/** Entre as turmas candidatas, a ÚNICA cujo período toca o da alocação; senão, segue sem par (com as candidatas). */
function desempatarPeloPeriodo(
  candidatos: readonly TurmaCandidata[],
  alocacao: { readonly inicio: string; readonly fim: string },
  turmasDoAno: readonly (TurmaCandidata & TurmaDoCalendario)[],
): CasamentoDeTurma {
  const noPeriodo = candidatos.filter((c) => {
    const t = turmasDoAno.find((x) => x.id === c.id);
    return (
      t !== undefined &&
      t.dataInicio !== null &&
      t.dataTermino !== null &&
      t.dataInicio <= alocacao.fim &&
      t.dataTermino >= alocacao.inicio
    );
  });
  return noPeriodo.length === 1
    ? { tipo: "casada", turma: noPeriodo[0] as TurmaCandidata }
    : { tipo: "sem_par", candidatos };
}

/** O lote de uma turma no formato que a RPC `gravar_previsto_da_turma` recebe. */
export function loteParaRpc(previa: PreviaDaTurma, lote: readonly LinhaParaGravar[]): unknown[] {
  return lote.map((l) => {
    const chave = chaveNatural(l, l.chaveDaMae);
    return {
      chave,
      chave_da_mae: l.chaveDaMae,
      id_existente: previa.idExistente.get(chave) ?? null,
      tipo: l.tipo,
      disciplina_id: l.disciplinaId,
      rotulo: l.rotulo,
      sigla: l.sigla,
      parte: l.parte,
      ch_prevista: l.chPrevista,
      conta_na_numeracao: l.contaNaNumeracao,
      ordem: l.ordem,
      celulas: Object.fromEntries(l.celulas),
    };
  });
}
