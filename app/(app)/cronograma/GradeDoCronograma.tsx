/**
 * A grade por turma — o espelho da aba CRONOS na tela (spec 035, US1, FR-010; RT-5): cabeçalho de quatro linhas preso no
 * topo, CÓD. e DISCIPLINAS presos à esquerda, as colunas da direita (prevista · distribuída · SITUAÇÃO · restante · instrutor),
 * a legenda abaixo. Folha de cliente por causa da EDIÇÃO da célula (FR-004): o Admin clica, digita, `Enter` grava, `Esc`
 * cancela; os totais recalculam na hora pela MESMA `montarGrade` do servidor.
 *
 * ⚠️ **O NÚMERO VAI NO TEXTO E NO ATRIBUTO, NUNCA SÓ NA COR** (`RNF-USA-05`): `data-tom` e o rótulo acessível carregam o papel.
 * ⚠️ **A ROLAGEM HORIZONTAL É DA GRADE, NÃO DA PÁGINA** (como a `GradeAlocacao`).
 * ⚠️ As cores são TOKENS do tema, pelo nome do papel (`cores.ts`); nenhuma cor literal.
 */
"use client";

import * as React from "react";

import { cn } from "cn";

import type { RespostaDoCronograma } from "@/lib/acoes/cronograma";
import { TOKEN_DO_PAPEL } from "@/lib/dominio/cronograma/cores";
import { aplicarEdicao, interpretarTa } from "@/lib/dominio/cronograma/edicao";
import { montarGrade, valorDasCelulas, type GradePorTurma } from "@/lib/dominio/cronograma/grade";
import type { SemanaDaGrade } from "@/lib/dominio/cronograma/semanas";
import type {
  CelulaDoPrevisto,
  LinhaDoPrevisto,
  PapelDaCelula,
} from "@/lib/dominio/cronograma/tipos";
import type { CelulaComparada } from "@/lib/dominio/cronograma/comparacao";
import { diaMes } from "@/lib/formato/data";

import { NOME_DO_PAPEL, type Modo } from "./consulta";

export type CelulaDaTela = {
  readonly texto: string;
  readonly papel: PapelDaCelula;
  readonly rotuloEspecial: string | null;
  /** Só na comparação. */
  readonly comparada?: CelulaComparada;
};

export type LinhaDaTela = {
  readonly chave: string;
  readonly tipo: string;
  readonly nivel: 0 | 1;
  readonly sigla: string | null;
  readonly rotulo: string;
  readonly instrutor: string | null;
  readonly aDefinir: boolean;
  readonly celulas: readonly CelulaDaTela[];
  readonly chPrevista: number | null;
  readonly distribuida: number | null;
  readonly situacao: string | null;
  readonly restante: number | null;
  /** A CH executada até hoje e o saldo (só na comparação). */
  readonly executadaAteHoje?: number;
  readonly saldo?: number | null;
  readonly editavel: boolean;
  readonly ehTotal: boolean;
};

export type GradeParaTela = {
  readonly semanas: readonly SemanaDaGrade[];
  readonly linhas: readonly LinhaDaTela[];
  readonly legenda: readonly { readonly papel: PapelDaCelula; readonly texto: string }[];
};

function classeDoPapel(papel: PapelDaCelula): string {
  const token = TOKEN_DO_PAPEL[papel];
  if (token === null) return "bg-superficie text-texto";
  // Classes escritas por extenso: o Tailwind só compila o que lê como texto inteiro.
  const CLASSES: Readonly<Record<string, string>> = {
    "cronos-disciplina": "bg-cronos-disciplina-fundo text-cronos-disciplina-tinta",
    "cronos-especial": "bg-cronos-especial-fundo text-cronos-especial-tinta",
    executado: "bg-executado-fundo text-executado-tinta",
    reserva: "bg-reserva-fundo text-reserva-tinta",
    planejado: "bg-planejado-fundo text-planejado-tinta",
    conformidade: "bg-conformidade-fundo text-conformidade-tinta",
    "nao-letivo": "bg-nao-letivo-fundo text-nao-letivo-tinta",
    inativo: "bg-inativo-fundo text-inativo-tinta",
    atrasado: "bg-atrasado-fundo text-atrasado-tinta",
    conflito: "bg-conflito-fundo text-conflito-tinta",
  };
  return CLASSES[token] ?? "bg-superficie text-texto";
}

/** O que a grade do servidor vira para a tela — por modo. Exportada para a impressão usar a mesma conversão. */
export function paraTela(
  grade: GradePorTurma,
  instrutorDaLinha: (chave: string) => string | null,
  comparacao?: ReadonlyMap<
    string,
    {
      readonly celulas: readonly CelulaComparada[];
      readonly executadaAteHoje: number;
      readonly saldo: number | null;
    }
  >,
): GradeParaTela {
  return {
    semanas: grade.semanas,
    legenda: grade.legenda,
    linhas: grade.linhas.map((l) => {
      const comparada = comparacao?.get(l.chave);
      return {
        chave: l.chave,
        tipo: l.tipo,
        nivel: l.nivel,
        sigla: l.sigla,
        rotulo: l.rotulo,
        instrutor: instrutorDaLinha(l.chave),
        aDefinir: l.aDefinir,
        celulas: l.celulas.map((c, i) => {
          const comp = comparada?.celulas[i];
          return {
            texto: comp ? comp.texto : c.ta === null ? "" : String(c.ta),
            papel: comp
              ? comp.tom === "atencao"
                ? "total_nao_fecha"
                : c.papel === "vazia" && comp.texto === ""
                  ? "vazia"
                  : c.papel
              : c.papel,
            rotuloEspecial: c.texto,
            ...(comp ? { comparada: comp } : {}),
          };
        }),
        chPrevista: l.chPrevista,
        distribuida: l.tipo === "meta" ? null : l.distribuida,
        situacao: l.situacao,
        restante: l.restante,
        ...(comparada
          ? { executadaAteHoje: comparada.executadaAteHoje, saldo: comparada.saldo }
          : {}),
        editavel: l.editavel,
        ehTotal: l.tipo === "total" || l.tipo === "meta",
      };
    }),
  };
}

type Props = {
  readonly grade: GradeParaTela;
  readonly modo: Modo;
  readonly rotulo: string;
  /** Só no previsto, para o Admin: o que a edição precisa para remontar a grade localmente e gravar. */
  readonly edicao?: {
    readonly turmaId: string;
    readonly linhas: readonly LinhaDoPrevisto[];
    readonly celulas: readonly CelulaDoPrevisto[];
    readonly meta: Readonly<Record<string, number | null>>;
    readonly instrutorDaLinha: Readonly<Record<string, string | null>>;
    readonly gravar: (entrada: {
      turmaId: string;
      linhaId: string;
      semana: string;
      ta: number | null;
    }) => Promise<RespostaDoCronograma>;
  };
  readonly className?: string;
};

export function GradeDoCronograma({ grade: inicial, modo, rotulo, edicao, className }: Props) {
  const [celulas, definirCelulas] = React.useState<readonly CelulaDoPrevisto[]>(
    edicao?.celulas ?? [],
  );
  const [grade, definirGrade] = React.useState(inicial);
  const [editando, definirEditando] = React.useState<{
    chave: string;
    semana: string;
    texto: string;
  } | null>(null);
  const [aviso, definirAviso] = React.useState<{ tipo: "erro" | "ok"; texto: string } | null>(null);
  const [ocupado, iniciar] = React.useTransition();
  /*
   * A grade e as células seguem o que o servidor mandou da última vez (depois de um `router.refresh`, outra pessoa pode ter
   * gravado): o estado é ajustado DURANTE a renderização quando a propriedade muda — não num efeito, que renderizaria duas
   * vezes (`react-hooks/set-state-in-effect`).
   */
  const [vista, definirVista] = React.useState(inicial);
  if (vista !== inicial) {
    definirVista(inicial);
    definirGrade(inicial);
    definirCelulas(edicao?.celulas ?? []);
  }

  const remontar = React.useCallback(
    (novas: readonly CelulaDoPrevisto[]) => {
      if (!edicao) return;
      const g = montarGrade({
        semanas: inicial.semanas,
        linhas: edicao.linhas,
        valor: valorDasCelulas(novas),
        meta: (s) => edicao.meta[s] ?? null,
        editavel: true,
      });
      definirGrade(paraTela(g, (chave) => edicao.instrutorDaLinha[chave] ?? null));
    },
    [edicao, inicial.semanas],
  );

  const gravar = (chave: string, semana: string, digitado: string) => {
    if (!edicao) return;
    const lido = interpretarTa(digitado);
    if ("erro" in lido) {
      definirAviso({ tipo: "erro", texto: lido.erro });
      return;
    }
    const novas = aplicarEdicao(celulas, { linhaId: chave, semana, ta: lido.ta });
    definirCelulas(novas);
    remontar(novas);
    definirEditando(null);
    iniciar(async () => {
      const r = await edicao.gravar({
        turmaId: edicao.turmaId,
        linhaId: chave,
        semana,
        ta: lido.ta,
      });
      definirAviso(r.ok ? { tipo: "ok", texto: r.mensagem } : { tipo: "erro", texto: r.erro });
      if (!r.ok) {
        definirCelulas(edicao.celulas);
        remontar(edicao.celulas);
      }
    });
  };

  const colunasFixas = 2;
  const colunasDaDireita =
    modo === "comparacao"
      ? ["CH prevista", "CH executada até hoje", "Saldo", "Instrutor"]
      : ["CH prevista", "CH distribuída", "Situação", "CH restante", "Instrutor"];

  return (
    <div
      className={cn("flex flex-col gap-2", className)}
      data-slot="grade-do-cronograma"
      data-modo={modo}
    >
      {aviso ? (
        <p
          role={aviso.tipo === "erro" ? "alert" : "status"}
          className={cn(
            "text-sm",
            aviso.tipo === "erro" ? "text-conflito-tinta" : "text-executado-tinta",
          )}
          data-slot="aviso-da-grade"
        >
          {aviso.texto}
        </p>
      ) : null}
      <div className="border-borda min-w-0 overflow-x-auto rounded-md border">
        <table
          className="w-full border-collapse text-xs"
          aria-label={rotulo}
          data-ocupado={ocupado ? "sim" : "nao"}
        >
          <thead>
            {/* As quatro linhas do cabeçalho da planilha: MÊS · dd–dd · segunda · nº */}
            {(["mes", "faixa", "segunda", "numero"] as const).map((linha, i) => (
              <tr key={linha} className="bg-superficie-2 text-texto-suave">
                {i === 0 ? (
                  <>
                    <th
                      rowSpan={4}
                      scope="col"
                      className="border-borda sticky top-0 left-0 z-20 min-w-12 border-r border-b p-1 text-left align-bottom font-medium bg-superficie-2"
                    >
                      CÓD.
                    </th>
                    <th
                      rowSpan={4}
                      scope="col"
                      className="border-borda sticky top-0 left-12 z-20 min-w-56 border-r border-b p-1 text-left align-bottom font-medium bg-superficie-2"
                    >
                      DISCIPLINAS
                    </th>
                  </>
                ) : null}
                {grade.semanas.map((s) => (
                  <th
                    key={`${linha}-${s.segunda}`}
                    scope="col"
                    className={cn(
                      "border-borda sticky z-10 min-w-10 border-l border-b px-1 py-0.5 text-center font-medium",
                      s.fase === "a_distancia" && "italic",
                    )}
                    style={{ top: `${i * 1.5}rem` }}
                  >
                    {linha === "mes"
                      ? s.mes
                      : linha === "faixa"
                        ? s.faixa
                        : linha === "segunda"
                          ? diaMes(s.segunda)
                          : (s.numero ?? "---")}
                  </th>
                ))}
                {i === 0
                  ? colunasDaDireita.map((c) => (
                      <th
                        key={c}
                        rowSpan={4}
                        scope="col"
                        className="border-borda sticky top-0 z-10 min-w-16 border-l border-b p-1 text-center align-bottom font-medium"
                      >
                        {c}
                      </th>
                    ))
                  : null}
              </tr>
            ))}
          </thead>
          <tbody>
            {grade.linhas.map((l) => (
              <tr
                key={l.chave}
                data-linha={l.chave}
                data-tipo={l.tipo}
                className={cn(l.ehTotal && "font-semibold bg-superficie-2")}
              >
                <th
                  scope="row"
                  className="border-borda bg-superficie sticky left-0 z-10 border-r border-b p-1 text-left font-medium"
                >
                  {l.sigla ?? ""}
                </th>
                <th
                  scope="row"
                  className={cn(
                    "border-borda bg-superficie sticky left-12 z-10 border-r border-b p-1 text-left font-medium whitespace-nowrap",
                    l.nivel === 1 && "pl-4 font-normal",
                  )}
                >
                  {l.rotulo}
                  {l.aDefinir ? (
                    <span className="text-atrasado-tinta ml-1 text-[10px]" data-slot="a-definir">
                      a definir
                    </span>
                  ) : null}
                </th>
                {l.celulas.map((c, i) => {
                  const semana = grade.semanas[i]!;
                  const estaEditando =
                    editando?.chave === l.chave && editando.semana === semana.segunda;
                  const podeEditar = !!edicao && l.editavel && modo === "previsto";
                  return (
                    <td
                      key={semana.segunda}
                      data-tom={c.papel}
                      data-semana={semana.segunda}
                      aria-label={`${l.rotulo}, semana de ${semana.faixa}: ${c.texto || "vazia"} — ${NOME_DO_PAPEL[c.papel]}`}
                      title={
                        c.rotuloEspecial ??
                        (c.comparada
                          ? `previsto ${c.comparada.previsto ?? 0} · executado ${c.comparada.executado ?? "—"}`
                          : undefined)
                      }
                      className={cn(
                        "border-borda border-l border-b p-0 text-center tabular-nums",
                        classeDoPapel(c.papel),
                        podeEditar && "cursor-text",
                      )}
                      onClick={
                        podeEditar
                          ? () =>
                              definirEditando({
                                chave: l.chave,
                                semana: semana.segunda,
                                texto: c.texto,
                              })
                          : undefined
                      }
                    >
                      {estaEditando ? (
                        <input
                          autoFocus
                          aria-label={`TA de ${l.rotulo} na semana de ${semana.faixa}`}
                          className="bg-superficie text-texto w-full border-0 p-1 text-center outline-none"
                          defaultValue={editando.texto}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === "Tab") {
                              e.preventDefault();
                              gravar(l.chave, semana.segunda, (e.target as HTMLInputElement).value);
                            }
                            if (e.key === "Escape") definirEditando(null);
                          }}
                          onBlur={(e) => gravar(l.chave, semana.segunda, e.target.value)}
                          data-slot="edicao-da-celula"
                        />
                      ) : (
                        <span className="block px-1 py-1">{c.texto}</span>
                      )}
                    </td>
                  );
                })}
                <td className="border-borda border-l border-b p-1 text-center tabular-nums">
                  {l.chPrevista ?? ""}
                </td>
                {modo === "comparacao" ? (
                  <>
                    <td className="border-borda border-l border-b p-1 text-center tabular-nums">
                      {l.executadaAteHoje ?? ""}
                    </td>
                    <td
                      className={cn(
                        "border-borda border-l border-b p-1 text-center tabular-nums",
                        (l.saldo ?? 0) < 0 && "text-conflito-tinta",
                      )}
                    >
                      {l.saldo ?? ""}
                    </td>
                  </>
                ) : (
                  <>
                    <td className="border-borda border-l border-b p-1 text-center tabular-nums">
                      {l.distribuida ?? ""}
                    </td>
                    <td
                      className={cn(
                        "border-borda border-l border-b p-1 text-center",
                        l.situacao === "ATENÇÃO"
                          ? "text-conflito-tinta font-semibold"
                          : "text-executado-tinta",
                      )}
                      data-situacao={l.situacao ?? ""}
                    >
                      {l.situacao ?? ""}
                    </td>
                    <td
                      className={cn(
                        "border-borda border-l border-b p-1 text-center tabular-nums",
                        (l.restante ?? 0) !== 0 && l.restante !== null && "text-conflito-tinta",
                      )}
                    >
                      {l.restante ?? ""}
                    </td>
                  </>
                )}
                <td className="border-borda text-texto-suave border-l border-b p-1 whitespace-nowrap">
                  {l.instrutor ?? ""}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul
        className="text-texto-suave flex flex-wrap gap-x-4 gap-y-1 text-[11px]"
        aria-label="Legenda"
        data-slot="legenda-da-grade"
      >
        {grade.legenda.map((item) => (
          <li key={item.papel} className="flex items-center gap-1">
            <span
              aria-hidden
              className={cn(
                "border-borda inline-block h-3 w-5 rounded-sm border",
                classeDoPapel(item.papel),
              )}
            />
            {item.texto}
          </li>
        ))}
        {modo === "comparacao" ? (
          <li>
            Célula «previsto/executado»; destaque quando divergem na semana (RN-CRONOS-03); «—» =
            semana futura.
          </li>
        ) : null}
      </ul>
      <span className="sr-only">{colunasFixas} colunas fixas</span>
    </div>
  );
}
