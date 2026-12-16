/**
 * A Alocação por sala (spec 035, US6, FR-014) — Server Component: a grade anual por sala (célula = turma na cor da
 * categoria; vazio = livre; sobreposição em tom de conflito), o quadro «Disponibilidade das salas», as «Turmas sem sala» e,
 * para o Admin, as alocações com Editar/Inativar e a nova alocação em diálogo (RT-3).
 *
 * `RF-CRONOS-10`: leitura e planejamento — a sobreposição é alerta, nunca bloqueio.
 */
import { EstadoVazio } from "@/components/ciaara/EstadoVazio";
import {
  gradeDeSalas,
  textoDasSemanasLivres,
  TURMA_FORA_DO_ACESSO,
  turmasSemSala,
} from "@/lib/dominio/cronograma/alocacao-de-salas";
import { faixasContiguas, gruposDeMes } from "@/lib/dominio/cronograma/cabecalho";
import { tokenDaCategoria, TOKEN_DA_SOBREPOSICAO } from "@/lib/dominio/cronograma/cores";
import { semanasDoAnoLetivo } from "@/lib/dominio/cronograma/semanas";
import { diaMes } from "@/lib/formato/data";

import { CLASSE_DA_CATEGORIA } from "./CalendarioProens";
import type { TurmaDoCronograma } from "./consulta";
import { AlocacoesDoAdmin } from "./DialogoDeAlocacao";
import { lerAlocacoes, lerOcupacaoForaDoAlcance, lerSalas, type Cliente } from "./leitura";

export async function Salas({
  supabase,
  turmas,
  ano,
  restritoAEad,
  podeEditar,
  impressao = false,
}: {
  readonly supabase: Cliente;
  readonly turmas: readonly TurmaDoCronograma[];
  readonly ano: number;
  /** A conta só alcança EAD e semipresencial: há sala ocupada que ela não vê (Bloco 25). */
  readonly restritoAEad: boolean;
  readonly podeEditar: boolean;
  readonly impressao?: boolean;
}) {
  const [salas, alocacoes, deOutras] = await Promise.all([
    lerSalas(supabase),
    lerAlocacoes(supabase, turmas),
    restritoAEad ? lerOcupacaoForaDoAlcance(supabase, ano) : { dados: [], erro: null },
  ]);
  const semanas = semanasDoAnoLetivo(turmas);
  if (semanas.length === 0) {
    return (
      <EstadoVazio
        motivo="sem-dado"
        titulo="Nenhuma turma com período neste ano"
        detalhe="A alocação por sala segue as semanas das turmas do ano escolhido no cabeçalho."
      />
    );
  }
  const usadas = new Set([...alocacoes.dados, ...deOutras.dados].map((a) => a.salaId));
  const salasDaGrade = salas.filter((s) => s.ativa || usadas.has(s.id));
  const grade = gradeDeSalas({
    semanas,
    salas: salasDaGrade,
    alocacoes: alocacoes.dados,
    foraDoAlcance: deOutras.dados,
  });
  const semSala = turmasSemSala(
    turmas.filter((t) => !t.arquivada),
    alocacoes.dados,
  );
  const classeDaSobreposicao = CLASSE_DA_CATEGORIA[TOKEN_DA_SOBREPOSICAO] ?? "";
  const arquivadas = new Set(turmas.filter((t) => t.arquivada).map((t) => t.id));
  const rotuloDasTurmas = (c: (typeof grade.linhas)[number]["celulas"][number]) =>
    [
      ...c.turmas.map((t) => (arquivadas.has(t.turmaId) ? `${t.rotulo} (arquivada)` : t.rotulo)),
      ...(c.ocupadaPorOutra ? [TURMA_FORA_DO_ACESSO] : []),
    ].join(" / ");
  const ocupada = (c: (typeof grade.linhas)[number]["celulas"][number]) =>
    c.turmas.length > 0 || c.ocupadaPorOutra;

  return (
    <div className="flex flex-col gap-6" data-slot="alocacao-por-sala">
      {alocacoes.erro ? (
        <p role="alert" className="text-conflito-tinta text-sm">
          {alocacoes.erro}
        </p>
      ) : null}
      {deOutras.erro ? (
        <p role="alert" className="text-conflito-tinta text-sm" data-slot="ocupacao-nao-lida">
          Não foi possível ler as salas ocupadas pelas turmas fora do seu acesso: uma semana em
          branco pode estar ocupada.
        </p>
      ) : null}
      {grade.sobreposicoes.length > 0 ? (
        <p role="status" className="text-conflito-tinta text-sm" data-slot="alerta-de-sobreposicao">
          {grade.sobreposicoes.length} semana(s) com duas turmas na mesma sala — alerta, não
          bloqueio:{" "}
          {grade.sobreposicoes
            .slice(0, 6)
            .map((s) => `${s.salaNome} em ${diaMes(s.segunda)} (${s.turmas.join(" / ")})`)
            .join("; ")}
          {grade.sobreposicoes.length > 6 ? "; …" : ""}
        </p>
      ) : null}
      <section className="flex flex-col gap-2">
        <h2 className="text-texto text-sm font-semibold">DETALHE DA OCUPAÇÃO</h2>
        <div className="border-borda min-w-0 overflow-x-auto rounded-md border">
          <table className="w-full border-collapse text-xs" aria-label="Alocação por sala">
            <thead>
              {(["mes", "faixa"] as const).map((linha, i) => (
                <tr key={linha} className="bg-superficie-2 text-texto-suave">
                  {i === 0 ? (
                    <th
                      rowSpan={2}
                      scope="col"
                      className="border-borda bg-superficie-2 sticky top-0 left-0 z-20 min-w-40 border-r border-b p-1 text-left align-bottom font-medium"
                    >
                      SALA
                    </th>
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
              {grade.linhas.map((l) => (
                <tr key={l.sala.id} data-sala={l.sala.nome}>
                  <th
                    scope="row"
                    className="border-borda bg-superficie sticky left-0 z-10 border-r border-b p-1 text-left font-medium whitespace-nowrap"
                  >
                    {l.sala.nome}
                    {/* veste: a dica «virtual» ao lado do nome da sala — texto fixo, nunca valor */}
                    {l.sala.virtual ? (
                      <span className="text-texto-tenue ml-1 text-[10px]">virtual</span>
                    ) : null}
                  </th>
                  {/* D-E19: a turma ocupa UMA faixa mesclada da primeira à última semana contígua; a sobreposição quebra. */}
                  {faixasContiguas(
                    l.celulas.map((c) =>
                      !ocupada(c)
                        ? null
                        : c.sobreposta
                          ? `sobreposta:${c.segunda}`
                          : (c.turmas[0]?.alocacaoId ?? TURMA_FORA_DO_ACESSO),
                    ),
                  ).map((f) => {
                    const c = l.celulas[f.de]!;
                    const classe = c.sobreposta
                      ? classeDaSobreposicao
                      : c.turmas[0]
                        ? (CLASSE_DA_CATEGORIA[tokenDaCategoria(c.turmas[0].classificacao)] ?? "")
                        : c.ocupadaPorOutra
                          ? "bg-superficie-2 text-texto-suave"
                          : "";
                    const ate = l.celulas[f.de + f.semanas - 1]!;
                    return (
                      <td
                        key={c.segunda}
                        colSpan={f.semanas}
                        data-ocupada={ocupada(c) ? "sim" : "nao"}
                        data-sobreposta={c.sobreposta ? "sim" : "nao"}
                        data-semanas={f.semanas}
                        title={rotuloDasTurmas(c)}
                        aria-label={
                          ocupada(c)
                            ? `${l.sala.nome}, ${f.semanas === 1 ? `semana de ${diaMes(c.segunda)}` : `de ${diaMes(c.segunda)} a ${diaMes(ate.segunda)}`}: ${rotuloDasTurmas(c)}${c.sobreposta ? " — sobreposição" : ""}`
                            : undefined
                        }
                        className={`border-borda border-l border-b px-0.5 text-center text-[10px] leading-tight ${classe}`}
                      >
                        {c.turmas.length === 0 && c.ocupadaPorOutra
                          ? "ocupada"
                          : rotuloDasTurmas(c)}
                      </td>
                    );
                  })}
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
              className="border-borda bg-superficie inline-block h-3 w-5 rounded-sm border"
            />{" "}
            LIVRE (em branco)
          </li>
          {deOutras.dados.length > 0 ? (
            <li className="flex items-center gap-1">
              <span
                aria-hidden
                className="border-borda bg-superficie-2 inline-block h-3 w-5 rounded-sm border"
              />{" "}
              OCUPADA por turma fora do seu acesso
            </li>
          ) : null}
          {Object.entries({
            regular: "REGULARES",
            expedito: "EXPEDITOS",
            especial: "ESPECIAIS",
            aperfeicoamento_avancado: "APERFEIÇOAMENTO AVANÇADO",
            estagio_qualificacao: "ESTÁGIOS DE QUALIFICAÇÃO",
          }).map(([c, t]) => (
            <li key={c} className="flex items-center gap-1">
              <span
                aria-hidden
                className={`border-borda inline-block h-3 w-5 rounded-sm border ${CLASSE_DA_CATEGORIA[tokenDaCategoria(c)] ?? ""}`}
              />{" "}
              {t}
            </li>
          ))}
          <li className="flex items-center gap-1">
            <span
              aria-hidden
              className={`border-borda inline-block h-3 w-5 rounded-sm border ${classeDaSobreposicao}`}
            />{" "}
            Duas turmas na mesma semana (alerta)
          </li>
        </ul>
      </section>

      <section className="flex flex-col gap-2" data-slot="disponibilidade-das-salas">
        <h2 className="text-texto text-sm font-semibold">DISPONIBILIDADE DAS SALAS</h2>
        <table className="w-auto border-collapse text-xs" aria-label="Disponibilidade das salas">
          <thead>
            <tr className="bg-superficie-2 text-texto-suave">
              <th scope="col" className="border-borda border-b p-1 text-left font-medium">
                SALA
              </th>
              <th scope="col" className="border-borda border-b p-1 text-left font-medium">
                SEMANAS LIVRES
              </th>
              <th scope="col" className="border-borda border-b p-1 text-left font-medium">
                FAIXAS LIVRES
              </th>
            </tr>
          </thead>
          <tbody>
            {grade.linhas.map((l) => (
              <tr key={l.sala.id} data-sala={l.sala.nome}>
                <td className="border-borda border-b p-1 font-medium">{l.sala.nome}</td>
                <td className="border-borda border-b p-1" data-slot="semanas-livres">
                  {textoDasSemanasLivres(l.semanasLivres)}
                </td>
                <td className="border-borda text-texto-suave border-b p-1">
                  {l.faixasLivres
                    .map((f) => `${diaMes(f.de)}–${diaMes(f.ate)} (${f.semanas})`)
                    .join(" · ")}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {semSala.length > 0 ? (
        <section className="flex flex-col gap-1" data-slot="turmas-sem-sala">
          <h2 className="text-texto text-sm font-semibold">
            Turmas sem sala alocada ({semSala.length})
          </h2>
          <ul className="text-texto-suave text-xs">
            {semSala.map((t) => (
              <li key={t.id}>
                {t.codigo}
                {t.sugestao ? ` — sugestão: ${t.sugestao} (a sala da ficha)` : ""}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {podeEditar && !impressao ? (
        <AlocacoesDoAdmin
          turmas={turmas.filter((t) => !t.arquivada).map((t) => ({ id: t.id, codigo: t.codigo }))}
          salas={salas
            .filter((s) => s.ativa)
            .map((s) => ({ id: s.id, nome: s.nome, virtual: s.virtual }))}
          alocacoes={alocacoes.dados.map((a) => ({
            id: a.id,
            salaId: a.salaId,
            turmaId: a.turmaId,
            turmaCodigo: a.turmaCodigo,
            cursoCodigo: a.cursoCodigo,
            classificacao: a.classificacao,
            inicio: a.inicio,
            fim: a.fim,
            origem: a.origem,
            observacao: a.observacao,
          }))}
        />
      ) : null}
    </div>
  );
}
