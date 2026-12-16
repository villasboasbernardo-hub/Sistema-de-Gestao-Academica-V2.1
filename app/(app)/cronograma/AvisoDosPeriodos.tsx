/**
 * As diferenças entre o período da página da turma e as semanas do cronograma — parte do editor do Previsto.
 *
 * ⚠️ **SÓ INFORMA** (spec 044, item 3; substitui o FR-006 da spec 042): toda escrita no cronograma leva o período sozinha, e
 *    aqui só sobra a diferença de antes dessa regra, ou a data gravada direto na página da turma. Não há botão de levar.
 */
import { Button } from "@/components/ui/button";
import { realcarPeriodosDaFicha, type RespostaDoCronograma } from "@/lib/acoes/cronograma";
import type { MudancaDePeriodo } from "@/lib/dominio/cronograma/periodos";
import { dataParaLeitura } from "@/lib/formato/data";

const emTexto = (inicio: string | null, termino: string | null): string =>
  inicio === null
    ? "não informado"
    : `${dataParaLeitura(inicio)} a ${termino === null ? "—" : dataParaLeitura(termino)}`;

export function AvisoDosPeriodos({
  turmaId,
  divergentes,
  semSemanas,
  ocupado,
  executar,
}: {
  readonly turmaId: string;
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
              Gravar qualquer tempo da disciplina aqui leva o período das semanas dela para a página
              da turma. Se a página da turma é que está certa, grave o período lá: as semanas daqui
              mudam.
            </p>
            <ul className="text-texto-suave mt-1 flex flex-col gap-1 text-xs">
              {divergentes.map((d) => (
                <li key={d.turmaDisciplinaId} className="flex flex-wrap items-center gap-2">
                  <span>
                    {d.nome}: {emTexto(d.de.inicio, d.de.termino)} →{" "}
                    {emTexto(d.para.inicio, d.para.termino)}
                  </span>
                </li>
              ))}
            </ul>
          </details>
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
