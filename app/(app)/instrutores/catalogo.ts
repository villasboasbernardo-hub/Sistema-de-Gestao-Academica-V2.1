/**
 * O catálogo de disciplinas do painel e da ficha — **módulo comum, sem marcador de cliente** (`FR-022`).
 *
 * ⚠️ DUAS LEITURAS SIMPLES E UM CASAMENTO EM MEMÓRIA, E NÃO JUNÇÃO DA INTERFACE DE DADOS. `disciplinas`
 * e `cursos` se relacionam com várias views, e o tipo gerado da junção não decide entre elas (o mesmo
 * achado da tela de usuários). São 175 disciplinas e 24 cursos: casar aqui é claro e bem tipado.
 *
 * ⚠️ A SIGLA É O `codigo` DO CURSO (spec 021 da v2.0). Curso que não veio na leitura degrada para "—",
 * em vez de derrubar o painel (`RN-DEG-01`).
 */
import { rotuloDoCurriculo } from "@/lib/dominio/curriculos";
import { agruparPorCursoENome, type VersaoDaDisciplina } from "@/lib/dominio/habilitacao-por-curso";

export type LinhaDeDisciplina = {
  readonly id: string;
  readonly nome_disciplina: string;
  readonly curso_id: string;
  /** Spec 021 (Bloco 6): o currículo da disciplina — para o rótulo, quando o curso tem mais de um. */
  readonly curriculo_id?: string | null;
  readonly status: string;
};

/** Spec 021 (RC-12): o currículo, para dizer "Currículo N (vigência AAAA)" quando o curso tem mais de um. */
export type LinhaDeCurriculo = {
  readonly id: string;
  readonly curso_id: string;
  readonly versao: number;
  readonly vigente_de: string;
};

export type LinhaDeCurso = {
  readonly id: string;
  readonly codigo: string;
  /**
   * ⚠️ **A SITUAÇÃO DO CURSO ENTRA AQUI, e é opcional de propósito** (`FR-017.6` da spec 009). Quem
   * não a informa continua com o comportamento de antes — disciplina ativa é oferecível —, que é o
   * que as telas que não lidam com habilitação precisam.
   */
  readonly status?: string | null;
};

/**
 * Todas as disciplinas com a sigla do curso, na ordem em que chegaram.
 *
 * ⚠️ **`ativa` PASSOU A SIGNIFICAR "OFERECÍVEL", E NÃO SÓ "`disciplinas.status = ativo`"**
 * (`FR-017.6` da spec 009, 18/09/2026). Desativar um curso **não** muda a situação das disciplinas
 * dele: elas seguem `ativo`. Até a migration 7 isso não aparecia, porque o ALCANCE escondia o curso
 * inativo e as disciplinas dele nunca chegavam aqui. Agora chegam, e sem esta conta o painel
 * ofereceria uma disciplina que o banco vai **recusar** na gravação (`instrutor_disciplina` com
 * `disciplina_em_oferta`) — a pessoa marcaria, confirmaria, e receberia um erro no fim.
 *
 * ⚠️ **E QUEM JÁ ESTÁ HABILITADO CONTINUA NO CATÁLOGO**, com `ativa: false`: a ficha lê daqui para
 * EXIBIR a habilitação existente em curso inativo, só leitura (`FR-017.6`). Tirar a linha do
 * catálogo apagaria o histórico da tela, que é o oposto do requisito.
 */
export function comSigla(
  disciplinas: readonly LinhaDeDisciplina[],
  cursos: readonly LinhaDeCurso[],
  /**
   * ⚠️ SPEC 021 (RC-12): com dois currículos, a mesma disciplina existe uma vez em cada, e `curriculo` diz de qual é. Com
   *    um só (ou sem a lista), ele é `null`. Desde a spec 043 o rótulo não vai mais dentro da sigla: a tela mostra uma
   *    linha por curso e nome (`agruparPorCursoENome`) e os currículos ao lado.
   */
  curriculos: readonly LinhaDeCurriculo[] = [],
): (VersaoDaDisciplina & { readonly ativa: boolean })[] {
  const sigla = new Map(cursos.map((c) => [c.id, c.codigo]));
  const cursoInativo = new Map(cursos.map((c) => [c.id, c.status === "inativo"]));
  const curriculo = new Map(curriculos.map((c) => [c.id, c]));
  /* Os currículos de cada curso: os lidos (só os ativos) e os que as disciplinas apontam (o desativado entra por aqui). */
  const doCurso = new Map<string, Set<string>>();
  const anotar = (cursoId: string, id: string) =>
    doCurso.set(cursoId, (doCurso.get(cursoId) ?? new Set<string>()).add(id));
  if (curriculos.length > 0) {
    for (const c of curriculos) anotar(c.curso_id, c.id);
    for (const d of disciplinas) if (d.curriculo_id) anotar(d.curso_id, d.curriculo_id);
  }
  return disciplinas.map((d) => {
    const seu = d.curriculo_id ? curriculo.get(d.curriculo_id) : undefined;
    return {
      id: d.id,
      nome: d.nome_disciplina,
      cursoId: d.curso_id,
      sigla: sigla.get(d.curso_id) ?? "—",
      curriculo:
        (doCurso.get(d.curso_id)?.size ?? 0) <= 1 || !d.curriculo_id
          ? null
          : seu
            ? { versao: seu.versao, rotulo: rotuloDoCurriculo(seu) }
            : { versao: 0, rotulo: "currículo desativado" },
      ativa: d.status === "ativo" && cursoInativo.get(d.curso_id) !== true,
    };
  });
}

/**
 * As habilitações do instrutor, uma linha por curso e nome, como no painel da edição (spec 043).
 *
 * ⚠️ A marca «só habilitado» só vale quando NENHUMA das versões habilitadas tem atribuição no ano — a da turma de 2026 é do
 *    currículo de 2026. `soHabilitadas` nulo é "não sei" (RN-DEG-01): nenhuma marca.
 * ⚠️ O catálogo inteiro entra, e não só as dele: dois nomes parecidos se separam quando estão juntos num currículo.
 */
export function gruposHabilitados(
  catalogo: readonly VersaoDaDisciplina[],
  habilitadas: readonly string[],
  soHabilitadas: ReadonlySet<string> | null,
) {
  return agruparPorCursoENome(catalogo).flatMap((g) => {
    const dele = g.versoes.filter((v) => habilitadas.includes(v.id));
    return dele.length === 0
      ? []
      : [
          {
            chave: g.chave,
            nome: g.nome,
            sigla: g.sigla,
            soHabilitado: soHabilitadas !== null && dele.every((v) => soHabilitadas.has(v.id)),
          },
        ];
  });
}
