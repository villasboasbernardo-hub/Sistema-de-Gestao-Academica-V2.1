/**
 * O Calendário PROENS (spec 035, US5, FR-013) — Server Component: a grade anual por semana com as turmas agrupadas por
 * classificação (barra na cor da categoria; «A definir» sem barra) e a lista «Datas dos cursos» com busca na URL.
 * ⚠️ As datas são as das TURMAS do sistema, nunca da planilha (as de 2027 foram alinhadas ao PROENS v10 no lançamento único).
 */
import { EstadoVazio } from "@/components/ciaara/EstadoVazio";
import {
  gruposDoCalendario,
  tituloComContagem,
  type TurmaDoCalendario,
} from "@/lib/dominio/cronograma/calendario-proens";
import { faixasContiguas, gruposDeMes } from "@/lib/dominio/cronograma/cabecalho";
import { tokenDaCategoria } from "@/lib/dominio/cronograma/cores";
import { semanasDoAnoLetivo } from "@/lib/dominio/cronograma/semanas";
import { normalizarTexto } from "@/lib/dominio/cronograma/texto";
import { dataParaLeitura, diaMes } from "@/lib/formato/data";

import { BuscaNaLista } from "./BuscaNaLista";
import type { TurmaDoCronograma } from "./consulta";

export const CLASSE_DA_CATEGORIA: Readonly<Record<string, string>> = {
  planejado: "bg-planejado-fundo text-planejado-tinta",
  atrasado: "bg-atrasado-fundo text-atrasado-tinta",
  conflito: "bg-conflito-fundo text-conflito-tinta",
  adiantado: "bg-adiantado-fundo text-adiantado-tinta",
  conformidade: "bg-conformidade-fundo text-conformidade-tinta",
  "nao-letivo": "bg-nao-letivo-fundo text-nao-letivo-tinta",
  inativo: "bg-inativo-fundo text-inativo-tinta",
};

export const ROTULO_DA_CLASSIFICACAO: Readonly<Record<string, string>> = {
  regular: "Regular",
  expedito: "Expedito",
  especial: "Especial",
  aperfeicoamento_avancado: "Aperfeiçoamento Avançado",
  estagio_qualificacao: "Estágio de Qualificação",
  ead_semipresencial: "EAD e semipresencial",
  geral: "Geral",
};

export function paraCalendario(t: TurmaDoCronograma): TurmaDoCalendario {
  return {
    id: t.id,
    codigo: t.codigo,
    cursoCodigo: t.cursoCodigo,
    nomeCurso: t.nomeCurso,
    classificacao: t.classificacao,
    ano: t.ano,
    dataInicio: t.dataInicio,
    dataTermino: t.dataTermino,
    turma: t.turma,
  };
}

export function CalendarioProens({
  turmas,
  ano,
  busca,
  impressao = false,
}: {
  readonly turmas: readonly TurmaDoCronograma[];
  readonly ano: number;
  readonly busca: string;
  readonly impressao?: boolean;
}) {
  if (turmas.length === 0) {
    return (
      <EstadoVazio
        motivo="sem-dado"
        titulo={`Nenhuma turma em ${ano}`}
        detalhe="O Calendário PROENS mostra as turmas cadastradas no ano escolhido no cabeçalho."
      />
    );
  }
  const semanas = semanasDoAnoLetivo(turmas);
  const grupos = gruposDoCalendario(turmas.map(paraCalendario), semanas);
  const chave = normalizarTexto(busca);
  const linhasDaLista = turmas
    .map((t) => ({
      ...t,
      classificacaoRotulo:
        ROTULO_DA_CLASSIFICACAO[t.classificacao ?? "geral"] ?? t.classificacao ?? "",
    }))
    .filter(
      (t) =>
        chave === "" ||
        normalizarTexto(
          `${t.classificacaoRotulo} ${t.cursoCodigo} ${t.codigo} ${t.turma ?? ""} ${dataParaLeitura(t.dataInicio)} ${dataParaLeitura(t.dataTermino)}`,
        ).includes(chave),
    )
    .sort(
      (a, b) =>
        grupos.findIndex((g) => g.classificacao === (a.classificacao ?? "geral")) -
          grupos.findIndex((g) => g.classificacao === (b.classificacao ?? "geral")) ||
        a.codigo.localeCompare(b.codigo, "pt-BR"),
    );
  const primeira = semanas[0]?.segunda ?? "";
  const ultima = semanas.at(-1)?.dias[4] ?? "";
  const arquivadas = new Set(turmas.filter((t) => t.arquivada).map((t) => t.id));

  return (
    <div className="flex flex-col gap-6" data-slot="calendario-proens">
      <section className="flex flex-col gap-2">
        <h2 className="text-texto text-sm font-semibold">
          CALENDÁRIO PROENS {ano}{" "}
          <span className="text-texto-suave font-normal">
            · semanas de {diaMes(primeira)} a {diaMes(ultima)}
          </span>
        </h2>
        <div className="border-borda min-w-0 overflow-x-auto rounded-md border">
          <table className="w-full border-collapse text-xs" aria-label={`Calendário PROENS ${ano}`}>
            <thead>
              {(["mes", "faixa"] as const).map((linha, i) => (
                <tr key={linha} className="bg-superficie-2 text-texto-suave">
                  {i === 0 ? (
                    <>
                      <th
                        rowSpan={2}
                        scope="col"
                        className="border-borda bg-superficie-2 sticky top-0 left-0 z-20 min-w-48 border-r border-b p-1 text-left align-bottom font-medium"
                      >
                        CURSO
                      </th>
                      <th
                        rowSpan={2}
                        scope="col"
                        className="border-borda bg-superficie-2 sticky top-0 left-48 z-20 min-w-28 border-r border-b p-1 text-left align-bottom font-medium"
                      >
                        PERÍODO
                      </th>
                    </>
                  ) : null}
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
                          className="border-borda min-w-8 border-l border-b px-0.5 py-0.5 text-center font-medium"
                        >
                          {s.faixa}
                        </th>
                      ))}
                </tr>
              ))}
            </thead>
            <tbody>
              {grupos.map((g) => (
                <GrupoDoCalendario
                  key={g.classificacao}
                  titulo={tituloComContagem(g)}
                  classificacao={g.classificacao}
                  linhas={g.linhas}
                  semanas={semanas.map((s) => s.segunda)}
                  arquivadas={arquivadas}
                />
              ))}
            </tbody>
          </table>
        </div>
        <ul
          className="text-texto-suave flex flex-wrap gap-x-4 gap-y-1 text-[11px]"
          aria-label="Legenda"
          data-slot="legenda-do-calendario"
        >
          {grupos.map((g) => (
            <li key={g.classificacao} className="flex items-center gap-1">
              <span
                aria-hidden
                className={`border-borda inline-block h-3 w-5 rounded-sm border ${CLASSE_DA_CATEGORIA[tokenDaCategoria(g.classificacao)] ?? ""}`}
              />
              {g.titulo}
            </li>
          ))}
          <li>Turma «A definir»: sem barra.</li>
        </ul>
      </section>

      <section className="flex flex-col gap-2" data-slot="datas-dos-cursos">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className="text-texto text-sm font-semibold">DATAS DOS CURSOS · PROENS {ano}</h2>
          {!impressao ? <BuscaNaLista valor={busca} /> : null}
        </div>
        <table className="w-full border-collapse text-xs" aria-label="Datas dos cursos">
          <thead>
            <tr className="bg-superficie-2 text-texto-suave">
              {["CLASSIFICAÇÃO", "CURSO", "TURMA", "INÍCIO", "FIM"].map((c) => (
                <th key={c} scope="col" className="border-borda border-b p-1 text-left font-medium">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {linhasDaLista.map((t) => (
              <tr key={t.id} data-turma={t.codigo} data-arquivada={t.arquivada ? "sim" : "nao"}>
                <td className="border-borda border-b p-1">
                  <span
                    className={`inline-block rounded-sm px-1 ${CLASSE_DA_CATEGORIA[tokenDaCategoria(t.classificacao)] ?? ""}`}
                  >
                    {t.classificacaoRotulo}
                  </span>
                </td>
                <td className="border-borda border-b p-1 font-medium">
                  {t.cursoCodigo}
                  {t.arquivada ? (
                    /* veste: o rótulo fixo «arquivada» (RT-8, D-E18) */
                    <span className="text-texto-tenue ml-1 text-[10px]">arquivada</span>
                  ) : null}
                </td>
                <td className="border-borda border-b p-1">{t.turma ?? "01"}</td>
                <td className="border-borda border-b p-1 tabular-nums">
                  {t.dataInicio ? dataParaLeitura(t.dataInicio) : "A definir"}
                </td>
                <td className="border-borda border-b p-1 tabular-nums">
                  {t.dataTermino ? dataParaLeitura(t.dataTermino) : "A definir"}
                </td>
              </tr>
            ))}
            {linhasDaLista.length === 0 ? (
              <tr>
                <td colSpan={5} className="text-texto-suave p-2 text-center">
                  Nenhuma turma casa com a busca.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </section>
    </div>
  );
}

function GrupoDoCalendario({
  titulo,
  classificacao,
  linhas,
  semanas,
  arquivadas,
}: {
  readonly titulo: string;
  readonly classificacao: string;
  readonly linhas: readonly {
    readonly turmaId: string;
    readonly turmaCodigo: string;
    readonly rotulo: string;
    readonly periodo: string;
    readonly semanas: readonly string[];
  }[];
  readonly semanas: readonly string[];
  readonly arquivadas: ReadonlySet<string>;
}) {
  const classe = CLASSE_DA_CATEGORIA[tokenDaCategoria(classificacao)] ?? "";
  return (
    <>
      <tr data-grupo={classificacao}>
        <th
          scope="rowgroup"
          colSpan={2}
          className={`border-borda sticky left-0 z-10 border-r border-b p-1 text-left font-semibold ${classe}`}
        >
          {titulo}
        </th>
        {semanas.map((s) => (
          <td key={s} className="border-borda bg-superficie-2 border-l border-b" />
        ))}
      </tr>
      {linhas.map((l) => {
        const barra = new Set(l.semanas);
        const arquivada = arquivadas.has(l.turmaId);
        return (
          <tr key={l.turmaId} data-turma={l.turmaCodigo} data-arquivada={arquivada ? "sim" : "nao"}>
            <th
              scope="row"
              className="border-borda bg-superficie sticky left-0 z-10 border-r border-b p-1 text-left font-medium whitespace-nowrap"
            >
              {l.rotulo}
              {arquivada ? (
                /* veste: o rótulo fixo «arquivada» (RT-8, D-E18) */
                <span className="text-texto-tenue ml-1 text-[10px]">arquivada</span>
              ) : null}
            </th>
            <td className="border-borda bg-superficie sticky left-48 z-10 border-r border-b p-1 whitespace-nowrap tabular-nums">
              {l.periodo}
            </td>
            {/* D-E19: a barra é UMA faixa mesclada da primeira à última semana contígua da turma. */}
            {faixasContiguas(semanas.map((s) => (barra.has(s) ? "barra" : null))).map((f) => {
              const s = semanas[f.de]!;
              const ate = semanas[f.de + f.semanas - 1]!;
              return (
                <td
                  key={s}
                  colSpan={f.semanas}
                  data-barra={f.chave ? "sim" : "nao"}
                  data-semanas={f.semanas}
                  aria-label={
                    f.chave
                      ? `${l.rotulo}: ${f.semanas === 1 ? `semana de ${diaMes(s)}` : `de ${diaMes(s)} a ${diaMes(ate)}`}`
                      : undefined
                  }
                  className={`border-borda border-l border-b text-center text-[10px] ${f.chave ? classe : ""}`}
                >
                  {f.chave && f.semanas > 1 ? l.rotulo : ""}
                </td>
              );
            })}
          </tr>
        );
      })}
    </>
  );
}
