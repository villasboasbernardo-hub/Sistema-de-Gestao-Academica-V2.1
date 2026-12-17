/**
 * O CRONOGRAMA DE APOINST (spec 035, terceira emenda de 08/12/2026 — D-E20; FR-033) — Server Component: a grade anual
 * (mês mesclado, semanas) com uma linha por evento do catálogo do PROENS, a faixa PLANEJADA (a época, ou o dia exato) e a
 * REALIZADA (as datas dos lançamentos do DSA vinculados), a cor pela situação, o curso/turma e os meios; filtros por curso,
 * meio e situação na URL; a mesma impressão A4/A3 das outras grades. Eventos conjugados aparecem ligados (o nº do par).
 *
 * ⚠️ A situação é DERIVADA (`linhasDoCatalogo`); nada aqui decide regra. A edição do catálogo é em Atividades → APOINST.
 * ⚠️ As cores são tokens pelo nome do tom (`CLASSE_DA_CATEGORIA`); nenhuma cor literal.
 */
import Link from "next/link";

import { BadgeStatus } from "@/components/ciaara/badge-status";
import { EstadoVazio } from "@/components/ciaara/EstadoVazio";
import { lerCatalogoDoAno } from "@/lib/cronograma/ler-apoinst";
import {
  filtrarCatalogo,
  linhasDoCatalogo,
  opcoesDoCatalogo,
  ROTULO_DA_SITUACAO_DO_EVENTO,
  ROTULO_DO_TIPO,
  semanasDaFaixa,
  type FiltroDoCatalogo,
  type LinhaDoEvento,
  type SituacaoDoEvento,
} from "@/lib/dominio/apoinst/eventos";
import { faixasContiguas, gruposDeMes } from "@/lib/dominio/cronograma/cabecalho";
import { semanasDoAnoLetivo } from "@/lib/dominio/cronograma/semanas";
import type { Tom } from "@/lib/design/vocabulario";
import { dataParaLeitura, diaMes, intervaloDeDatas } from "@/lib/formato/data";

import { CLASSE_DA_CATEGORIA } from "./CalendarioProens";
import type { Cliente } from "./leitura";
import { FiltrosDeApoinstDoCronograma } from "./FiltrosDeApoinstDoCronograma";

export const TOM_DA_SITUACAO_DO_EVENTO: Readonly<Record<SituacaoDoEvento, Tom>> = {
  planejada: "planejado",
  realizada: "executado",
  nao_realizada: "atrasado",
  cancelada: "inativo",
};

const CLASSE_DA_FAIXA: Readonly<Record<"p" | "r" | "pr", string>> = {
  p: CLASSE_DA_CATEGORIA.planejado ?? "",
  r: CLASSE_DA_CATEGORIA.conformidade ?? "",
  pr: CLASSE_DA_CATEGORIA.conformidade ?? "",
};

export async function VisaoDeApoinst({
  supabase,
  ano,
  filtro,
  hoje,
  impressao = false,
}: {
  readonly supabase: Cliente;
  readonly ano: number;
  readonly filtro: FiltroDoCatalogo;
  readonly hoje: string;
  readonly impressao?: boolean;
}) {
  const catalogo = await lerCatalogoDoAno(supabase, ano);
  const todas = linhasDoCatalogo({
    eventos: catalogo.eventos.filter((e) => e.ativo),
    execucoes: catalogo.execucoes,
    hoje,
  });
  const linhas = filtrarCatalogo(todas, filtro);
  const opcoes = opcoesDoCatalogo(todas);
  const semanas = semanasDoAnoLetivo([{ dataInicio: `${ano}-01-01`, dataTermino: `${ano}-12-31` }]);
  const segundas = semanas.map((s) => s.segunda);
  const filtros = !impressao ? (
    <FiltrosDeApoinstDoCronograma
      cursos={opcoes.cursos.map((c) => ({
        valor: c,
        rotulo: c,
        contagem: filtrarCatalogo(todas, { ...filtro, curso: c }).length,
      }))}
      meios={opcoes.meios.map((m) => ({
        valor: m,
        rotulo: m,
        contagem: filtrarCatalogo(todas, { ...filtro, meio: m }).length,
      }))}
    />
  ) : null;

  if (catalogo.erro) {
    return (
      <p role="alert" className="text-conflito-tinta text-sm">
        Não foi possível ler o catálogo das APOINST: {catalogo.erro}
      </p>
    );
  }
  if (todas.length === 0) {
    return (
      <EstadoVazio
        motivo="sem-dado"
        titulo={`Nenhuma APOINST do PROENS em ${ano}`}
        detalhe="O catálogo anual vem do PROENS (item 6.4/6.5 ou Anexo C) e se edita em Atividades → APOINST."
      />
    );
  }

  const chavesDaLinha = (l: LinhaDoEvento): (string | null)[] => {
    const p = new Set(semanasDaFaixa(semanas, l.planejada));
    const r = new Set(l.realizada ? semanasDaFaixa(semanas, l.realizada) : []);
    return segundas.map((s) =>
      p.has(s) && r.has(s) ? "pr" : r.has(s) ? "r" : p.has(s) ? "p" : null,
    );
  };

  return (
    <div className="flex flex-col gap-4" data-slot="cronograma-de-apoinst">
      {filtros}
      <p className="text-texto-suave text-sm" data-slot="contagem-de-eventos">
        {linhas.length} de {todas.length} evento{todas.length === 1 ? "" : "s"} do PROENS {ano}
        {!impressao ? (
          <>
            {" "}
            · o catálogo se edita em{" "}
            <Link href="/atividades?aba=apoinst" className="text-marca underline">
              Atividades → APOINST
            </Link>
          </>
        ) : null}
        .
      </p>
      <div className="border-borda min-w-0 overflow-x-auto rounded-md border">
        <table
          className="w-full border-collapse text-xs"
          aria-label={`Cronograma de APOINST ${ano}`}
        >
          <thead>
            {(["mes", "faixa"] as const).map((linha, i) => (
              <tr key={linha} className="bg-superficie-2 text-texto-suave">
                {i === 0
                  ? ["Nº", "APOINST", "Curso / turma", "Situação"].map((c, k) => (
                      <th
                        key={c}
                        rowSpan={2}
                        scope="col"
                        className={`border-borda bg-superficie-2 sticky top-0 z-20 border-r border-b p-1 text-left align-bottom font-medium ${k === 0 ? "left-0 min-w-10" : k === 1 ? "left-10 min-w-56" : ""}`}
                      >
                        {c}
                      </th>
                    ))
                  : null}
                {linha === "mes"
                  ? gruposDeMes(semanas).map((g, k) => (
                      <th
                        key={`mes-${k}`}
                        scope="colgroup"
                        colSpan={g.semanas}
                        className="border-borda border-l border-b px-0.5 py-0.5 text-center font-medium"
                        data-slot="mes-mesclado"
                      >
                        {g.mes}
                      </th>
                    ))
                  : semanas.map((s) => (
                      <th
                        key={`faixa-${s.segunda}`}
                        scope="col"
                        className="border-borda min-w-7 border-l border-b px-0.5 py-0.5 text-center font-medium"
                      >
                        {s.faixa}
                      </th>
                    ))}
                {i === 0
                  ? ["Época / dia exato", "Realizada", "Meios"].map((c) => (
                      <th
                        key={c}
                        rowSpan={2}
                        scope="col"
                        className="border-borda border-l border-b p-1 text-left align-bottom font-medium"
                      >
                        {c}
                      </th>
                    ))
                  : null}
              </tr>
            ))}
          </thead>
          <tbody>
            {linhas.map((l) => (
              <tr
                key={l.id}
                data-evento={l.codigo}
                data-situacao={l.situacao}
                data-fora-da-epoca={l.foraDaEpoca ? "sim" : "nao"}
              >
                <th
                  scope="row"
                  className="border-borda bg-superficie sticky left-0 z-10 border-r border-b p-1 text-left font-medium tabular-nums"
                >
                  {l.tipo === "apoio_diverso" ? `AD ${l.numero}` : l.numero}
                  {l.conjugadaCom !== null ? (
                    <span className="text-texto-suave block text-[10px]" title="Evento conjugado">
                      ↔ {l.conjugadaCom}
                    </span>
                  ) : null}
                </th>
                <th
                  scope="row"
                  className="border-borda bg-superficie sticky left-10 z-10 border-r border-b p-1 text-left font-medium"
                >
                  <span className="block">{l.comissao}</span>
                  <span className="text-texto-suave block font-normal">{l.atividade}</span>
                  {/* veste: o rótulo do tipo (evento · apoio diverso), estático */}
                  <span className="text-texto-tenue block text-[10px]">
                    {ROTULO_DO_TIPO[l.tipo]}
                  </span>
                </th>
                <td className="border-borda border-r border-b p-1 whitespace-nowrap">
                  {l.turmas.length > 0
                    ? l.turmas.map((t) => t.codigo).join(" · ")
                    : (l.cursoProens ?? "—")}
                </td>
                <td className="border-borda border-r border-b p-1 whitespace-nowrap">
                  <BadgeStatus
                    tom={TOM_DA_SITUACAO_DO_EVENTO[l.situacao]}
                    rotulo={ROTULO_DA_SITUACAO_DO_EVENTO[l.situacao]}
                  />
                  {l.foraDaEpoca ? (
                    <span
                      className="text-conflito-tinta block text-[10px]"
                      data-slot="fora-da-epoca"
                    >
                      fora da época
                    </span>
                  ) : null}
                </td>
                {faixasContiguas(chavesDaLinha(l)).map((f) => {
                  const s = segundas[f.de]!;
                  const ate = segundas[f.de + f.semanas - 1]!;
                  const chave = f.chave as "p" | "r" | "pr" | null;
                  return (
                    <td
                      key={s}
                      colSpan={f.semanas}
                      data-faixa={chave ?? "nao"}
                      data-semanas={f.semanas}
                      aria-label={
                        chave
                          ? `${l.comissao}: ${chave === "p" ? "planejada" : chave === "r" ? "realizada" : "planejada e realizada"} ${f.semanas === 1 ? `na semana de ${diaMes(s)}` : `de ${diaMes(s)} a ${diaMes(ate)}`}`
                          : undefined
                      }
                      className={`border-borda border-l border-b text-center text-[10px] ${chave ? CLASSE_DA_FAIXA[chave] : ""}`}
                    >
                      {chave === "r" || chave === "pr" ? "R" : chave === "p" ? "P" : ""}
                    </td>
                  );
                })}
                <td className="border-borda border-l border-b p-1 whitespace-nowrap">
                  {l.epocaTexto}
                  {l.planejada.exata ? (
                    <span className="text-texto-suave block">
                      {intervaloDeDatas(l.planejada.inicio, l.planejada.fim)}
                    </span>
                  ) : null}
                </td>
                <td className="border-borda border-l border-b p-1 whitespace-nowrap tabular-nums">
                  {l.realizada
                    ? `${l.realizada.inicio === l.realizada.fim ? dataParaLeitura(l.realizada.inicio) : intervaloDeDatas(l.realizada.inicio, l.realizada.fim)} · ${l.ta} TA`
                    : l.programada
                      ? `no DSA em ${intervaloDeDatas(l.programada.inicio, l.programada.fim)}`
                      : "—"}
                </td>
                <td className="border-borda border-l border-b p-1">{l.meios ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul
        className="text-texto-suave flex flex-wrap gap-x-4 gap-y-1 text-[11px]"
        aria-label="Legenda"
      >
        <li className="flex items-center gap-1">
          <span
            aria-hidden
            className={`border-borda inline-block h-3 w-5 rounded-sm border ${CLASSE_DA_FAIXA.p}`}
          />{" "}
          P — faixa planejada (a época do PROENS, ou o dia exato)
        </li>
        <li className="flex items-center gap-1">
          <span
            aria-hidden
            className={`border-borda inline-block h-3 w-5 rounded-sm border ${CLASSE_DA_FAIXA.r}`}
          />{" "}
          R — realizada (as datas dos lançamentos de APOINST do DSA vinculados)
        </li>
        <li>
          «fora da época»: lançamento vinculado fora da faixa planejada (destaque, nunca recusa).
        </li>
        <li>↔ nº: eventos conjugados no PROENS.</li>
      </ul>
    </div>
  );
}
