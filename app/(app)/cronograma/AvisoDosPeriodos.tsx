/**
 * As diferenças entre o período da página da turma e as semanas do cronograma (spec 042, FR-006) — parte do editor do
 * Previsto. A pessoa escolhe o que levar, disciplina a disciplina ou tudo.
 *
 * ⚠️ Nada aqui muda sozinho: a diferença pode ser uma data que outra pessoa digitou de propósito na página da turma.
 */
import { DialogoConfirmacao } from "@/components/ciaara/dialogo-confirmacao";
import { Button } from "@/components/ui/button";
import {
  levarPeriodosDoCronograma,
  realcarPeriodosDaFicha,
  type RespostaDoCronograma,
} from "@/lib/acoes/cronograma";
import type { MudancaDePeriodo } from "@/lib/dominio/cronograma/periodos";
import { dataParaLeitura } from "@/lib/formato/data";

const emTexto = (inicio: string | null, termino: string | null): string =>
  inicio === null
    ? "não informado"
    : `${dataParaLeitura(inicio)} a ${termino === null ? "—" : dataParaLeitura(termino)}`;

export function AvisoDosPeriodos({
  turmaId,
  turmaCodigo,
  divergentes,
  semSemanas,
  ocupado,
  executar,
}: {
  readonly turmaId: string;
  readonly turmaCodigo: string;
  readonly divergentes: readonly MudancaDePeriodo[];
  readonly semSemanas: readonly string[];
  readonly ocupado: boolean;
  readonly executar: (acao: () => Promise<RespostaDoCronograma>) => void;
}) {
  const quantas = (n: number) => (n === 1 ? "1 disciplina" : `${n} disciplinas`);
  const caixa =
    "border-borda bg-superficie-2 flex flex-wrap items-start justify-between gap-2 rounded-md border p-2 text-sm";
  return (
    <>
      {divergentes.length > 0 ? (
        <div className={caixa} data-slot="periodos-divergentes">
          <details className="min-w-0">
            <summary className="text-atrasado-tinta cursor-pointer">
              {quantas(divergentes.length)} com período diferente na página da turma.
            </summary>
            <p className="text-texto-suave mt-1 text-xs">
              Leve o período das semanas daqui para a página da turma. Se a página da turma é que
              está certa, abra-a e grave o período de novo: as semanas daqui mudam.
            </p>
            <ul className="text-texto-suave mt-1 flex flex-col gap-1 text-xs">
              {divergentes.map((d) => (
                <li key={d.turmaDisciplinaId} className="flex flex-wrap items-center gap-2">
                  <span>
                    {d.nome}: {emTexto(d.de.inicio, d.de.termino)} →{" "}
                    {emTexto(d.para.inicio, d.para.termino)}
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={ocupado}
                    aria-label={`Levar o período de ${d.nome}`}
                    onClick={() =>
                      executar(() =>
                        levarPeriodosDoCronograma({ turmaId, disciplinas: [d.disciplinaId] }),
                      )
                    }
                    data-slot="levar-periodo"
                  >
                    Levar
                  </Button>
                </li>
              ))}
            </ul>
          </details>
          <DialogoConfirmacao
            titulo="Levar todos os períodos para a página da turma?"
            consequencia={`O início e o término de ${quantas(divergentes.length)} da ${turmaCodigo} passam a ser os das semanas realçadas aqui, inclusive onde alguém digitou outra data. O cronograma não muda.`}
            rotuloConfirmar="Levar os períodos"
            aoConfirmar={() =>
              executar(() =>
                levarPeriodosDoCronograma({
                  turmaId,
                  disciplinas: divergentes.map((d) => d.disciplinaId),
                }),
              )
            }
          >
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={ocupado}
              data-slot="levar-periodos"
            >
              Levar todos
            </Button>
          </DialogoConfirmacao>
        </div>
      ) : null}
      {semSemanas.length > 0 ? (
        <div className={caixa} data-slot="periodos-sem-semanas">
          <details className="min-w-0">
            <summary className="text-atrasado-tinta cursor-pointer">
              {quantas(semSemanas.length)} com período na página da turma e nenhuma semana realçada
              aqui.
            </summary>
            <p className="text-texto-suave mt-1 text-xs">{semSemanas.join(" · ")}</p>
          </details>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={ocupado}
            onClick={() => executar(() => realcarPeriodosDaFicha({ turmaId }))}
            data-slot="realcar-periodos"
          >
            Realçar as semanas
          </Button>
        </div>
      ) : null}
    </>
  );
}
