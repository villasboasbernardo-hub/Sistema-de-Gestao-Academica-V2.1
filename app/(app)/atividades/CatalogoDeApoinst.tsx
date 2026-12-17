/**
 * O CATÁLOGO ANUAL DAS APOINST DO PROENS em Atividades → APOINST (spec 035, D-E20; FR-033) — Server Component: a lista do
 * ano (nº, comissão, atividade, turmas, época/dia exato, situação derivada, lançamentos) e, para Admin e Encarregado
 * (`apoinst_eventos:editar`), *Incluir*, *Alterar* (com cancelar) e *Vincular lançamento*. A grade anual é a visão
 * «APOINST» do cronograma, que esta seção aponta.
 *
 * ⚠️ Difere da APOINST PLANEJADA da RA-6 (por turma, do ano inicial em diante): o catálogo existe em QUALQUER ano que
 *    o PROENS cobre — 2026 inclusive.
 */
import Link from "next/link";

import { BadgeStatus } from "@/components/ciaara/badge-status";
import { pode, type Permissoes } from "@/lib/autorizacao/matriz";
import { lerCatalogoDoAno, lerLancamentosDeApoinst } from "@/lib/cronograma/ler-apoinst";
import {
  linhasDoCatalogo,
  ROTULO_DA_SITUACAO_DO_EVENTO,
  ROTULO_DO_TIPO,
} from "@/lib/dominio/apoinst/eventos";
import { dataParaLeitura, intervaloDeDatas } from "@/lib/formato/data";
import { criarClienteDeServidor } from "@/lib/supabase/server";

import { TOM_DA_SITUACAO_DO_EVENTO } from "../cronograma/VisaoDeApoinst";
import { AcoesDoCatalogo } from "./AcoesDoCatalogo";
import { IncluirEvento } from "./EdicaoDoEvento";

export async function CatalogoDeApoinst({
  ano,
  hoje,
  permissoes,
  turmasDoAno,
}: {
  readonly ano: number;
  readonly hoje: string;
  readonly permissoes: Permissoes;
  readonly turmasDoAno: readonly { readonly id: string; readonly codigo: string }[];
}) {
  const supabase = await criarClienteDeServidor();
  const podeEditar = pode(permissoes, "apoinst_eventos", "editar");
  const catalogo = await lerCatalogoDoAno(supabase, ano);
  const linhas = linhasDoCatalogo({
    eventos: catalogo.eventos,
    execucoes: catalogo.execucoes,
    hoje,
  });
  const turmasVinculadas = [
    ...new Map(linhas.flatMap((l) => l.turmas).map((t) => [t.id, t])).values(),
  ];
  const lancamentos = podeEditar ? await lerLancamentosDeApoinst(supabase, turmasVinculadas) : [];

  return (
    <section className="flex flex-col gap-3" data-slot="catalogo-de-apoinst">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h2 className="text-texto text-base font-semibold">
            Catálogo das APOINST do PROENS {ano}
          </h2>
          <p className="text-texto-suave text-sm">
            {linhas.filter((l) => l.ativo).length} evento{linhas.length === 1 ? "" : "s"} do PROENS,
            com as turmas vinculadas e a situação pelos lançamentos do DSA. A grade anual está em{" "}
            <Link href={`/cronograma?visao=apoinst&ano=${ano}`} className="text-marca underline">
              Cronograma → APOINST
            </Link>
            .
          </p>
        </div>
        {podeEditar ? <IncluirEvento ano={ano} turmas={turmasDoAno} /> : null}
      </header>
      {catalogo.erro ? (
        <p role="alert" className="text-conflito-tinta text-sm">
          Não foi possível ler o catálogo: {catalogo.erro}
        </p>
      ) : linhas.length === 0 ? (
        <p className="text-texto-suave text-sm" data-slot="catalogo-vazio">
          Nenhum evento do PROENS em {ano}.
        </p>
      ) : (
        <div className="border-borda overflow-x-auto rounded-md border">
          <table
            className="w-full border-collapse text-xs"
            aria-label={`Catálogo das APOINST ${ano}`}
          >
            <thead>
              <tr className="bg-superficie-2 text-texto-suave">
                {[
                  "Nº",
                  "Comissão / atividade",
                  "Turmas",
                  "Época · dia exato",
                  "Situação",
                  "Realizada",
                  "Meios",
                  "",
                ].map((c) => (
                  <th
                    key={c}
                    scope="col"
                    className="border-borda border-b p-1 text-left font-medium"
                  >
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {linhas.map((l) => (
                <tr
                  key={l.id}
                  data-evento={l.codigo}
                  data-situacao={l.situacao}
                  className={l.ativo ? "" : "opacity-60"}
                >
                  <td className="border-borda border-b p-1 tabular-nums">
                    {l.tipo === "apoio_diverso" ? `AD ${l.numero}` : l.numero}
                    {l.conjugadaCom !== null ? (
                      <span className="text-texto-suave block text-[10px]">↔ {l.conjugadaCom}</span>
                    ) : null}
                  </td>
                  <td className="border-borda border-b p-1">
                    <span className="block font-medium">{l.comissao}</span>
                    <span className="text-texto-suave block">{l.atividade}</span>
                    <span className="text-texto-suave block text-[10px]">
                      {ROTULO_DO_TIPO[l.tipo]}
                      {l.cursoProens ? ` · ${l.cursoProens}` : ""}
                    </span>
                  </td>
                  <td className="border-borda border-b p-1 whitespace-nowrap">
                    {l.turmas.length > 0 ? (
                      l.turmas.map((t) => t.codigo).join(" · ")
                    ) : (
                      <span className="text-atrasado-tinta">sem turma</span>
                    )}
                  </td>
                  <td className="border-borda border-b p-1 whitespace-nowrap">
                    {l.epocaTexto}
                    {l.planejada.exata ? (
                      <span className="text-texto-suave block">
                        {intervaloDeDatas(l.planejada.inicio, l.planejada.fim)}
                      </span>
                    ) : null}
                  </td>
                  <td className="border-borda border-b p-1 whitespace-nowrap">
                    <BadgeStatus
                      tom={TOM_DA_SITUACAO_DO_EVENTO[l.situacao]}
                      rotulo={ROTULO_DA_SITUACAO_DO_EVENTO[l.situacao]}
                    />
                    {l.foraDaEpoca ? (
                      <span className="text-conflito-tinta block text-[10px]">fora da época</span>
                    ) : null}
                    {l.situacaoManual !== null && l.justificativa ? (
                      <span className="text-texto-suave block text-[10px]">{l.justificativa}</span>
                    ) : null}
                  </td>
                  <td className="border-borda border-b p-1 whitespace-nowrap tabular-nums">
                    {l.realizada
                      ? `${l.realizada.inicio === l.realizada.fim ? dataParaLeitura(l.realizada.inicio) : intervaloDeDatas(l.realizada.inicio, l.realizada.fim)} · ${l.lancamentos} lanç. · ${l.ta} TA`
                      : l.programada
                        ? `no DSA em ${intervaloDeDatas(l.programada.inicio, l.programada.fim)}`
                        : "—"}
                  </td>
                  <td className="border-borda border-b p-1">{l.meios ?? "—"}</td>
                  <td className="border-borda border-b p-1 whitespace-nowrap">
                    {podeEditar ? (
                      <AcoesDoCatalogo
                        evento={l}
                        turmas={turmasDoAno}
                        lancamentos={lancamentos.filter((x) =>
                          l.turmas.some((t) => t.id === x.turmaId),
                        )}
                      />
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
