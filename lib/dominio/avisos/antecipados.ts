/**
 * Bloco 30 (spec 046, item 10) — os avisos ANTECIPADOS: o que começa nos próximos dias e ainda dá tempo de resolver. Vão no
 * topo da página Avisos.
 *
 * ⚠️ **O PRAZO VEM DE FORA** (regra 8): `avisos.antecedencia_dias`, em `config_parametros`.
 * ⚠️ **A TURMA DO ANO QUE VEM ENTRA AQUI**, e só aqui: em dezembro, o curso de janeiro já está a menos de vinte dias.
 * ⚠️ **UM AVISO POR TURMA, E NÃO UM POR DISCIPLINA**: as disciplinas que começam na janela vão juntas. Turma que ainda vai
 *    começar não repete as disciplinas dela: o aviso do início já diz quantas estão sem instrutor.
 *
 * Função pura: nada de `supabase`, `next` nem `react` (imposto por ESLint).
 */
import { diasAte } from "@/lib/dominio/sinalizacao-de-disciplina";

import { turmaEmOferta, type TurmaQueAvisa } from "./vigencia";

export type TurmaAntecipada = TurmaQueAvisa & {
  readonly id: string;
  readonly codigo: string;
  readonly dataInicio: string | null;
};

export type DisciplinaDaTurma = {
  readonly turmaId: string;
  readonly codigo: string;
  readonly inicio: string | null;
  readonly temInstrutor: boolean;
};

export type AvisoAntecipado =
  | {
      readonly tipo: "turma_comeca";
      readonly turmaCodigo: string;
      readonly inicio: string;
      readonly dias: number;
      /** `null` = a leitura das disciplinas falhou: não se afirma que todas têm instrutor. */
      readonly semInstrutor: number | null;
    }
  | {
      readonly tipo: "disciplinas_comecam";
      readonly turmaCodigo: string;
      readonly dias: number;
      readonly disciplinas: readonly {
        readonly codigo: string;
        readonly inicio: string;
        readonly temInstrutor: boolean;
      }[];
    };

export function avisosAntecipados(entrada: {
  readonly turmas: readonly TurmaAntecipada[];
  readonly disciplinas: readonly DisciplinaDaTurma[] | null;
  readonly hoje: string;
  readonly dias: number;
}): readonly AvisoAntecipado[] {
  const { hoje, dias } = entrada;
  const naJanela = (data: string | null): data is string => {
    if (data === null) return false;
    const faltam = diasAte(data, hoje);
    return faltam >= 0 && faltam <= dias;
  };
  const porTurma = new Map<string, DisciplinaDaTurma[]>();
  for (const d of entrada.disciplinas ?? []) {
    const lista = porTurma.get(d.turmaId);
    if (lista) lista.push(d);
    else porTurma.set(d.turmaId, [d]);
  }

  const avisos = entrada.turmas.filter(turmaEmOferta).flatMap((t): AvisoAntecipado[] => {
    const doSeu = porTurma.get(t.id) ?? [];
    if (naJanela(t.dataInicio)) {
      return [
        {
          tipo: "turma_comeca",
          turmaCodigo: t.codigo,
          inicio: t.dataInicio,
          dias: diasAte(t.dataInicio, hoje),
          semInstrutor:
            entrada.disciplinas === null ? null : doSeu.filter((d) => !d.temInstrutor).length,
        },
      ];
    }
    const naOrdem = [...doSeu].sort(
      (a, b) =>
        (a.inicio ?? "").localeCompare(b.inicio ?? "") || a.codigo.localeCompare(b.codigo, "pt-BR"),
    );
    const disciplinas = naOrdem.flatMap((d) =>
      naJanela(d.inicio)
        ? [{ codigo: d.codigo, inicio: d.inicio, temInstrutor: d.temInstrutor }]
        : [],
    );
    const primeira = disciplinas[0];
    return primeira === undefined
      ? []
      : [
          {
            tipo: "disciplinas_comecam",
            turmaCodigo: t.codigo,
            dias: diasAte(primeira.inicio, hoje),
            disciplinas,
          },
        ];
  });
  return avisos.sort(
    (a, b) => a.dias - b.dias || a.turmaCodigo.localeCompare(b.turmaCodigo, "pt-BR"),
  );
}
