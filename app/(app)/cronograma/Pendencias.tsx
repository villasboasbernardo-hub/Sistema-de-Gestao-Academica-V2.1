/**
 * As pendências abertas das importações (spec 035, FR-018, FR-021) — folha de cliente: resolver (escolher o instrutor pelo
 * seletor CANÔNICO, ou um coletivo; a escolha vira de-para para as próximas importações) ou marcar «sem objeto».
 */
"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

import { SeletorInstrutor } from "@/components/ciaara/seletor-instrutor";
import { Button } from "@/components/ui/button";
import { resolverPendencia } from "@/lib/acoes/cronograma";
import type { EscalaDeAntiguidade } from "@/lib/dominio/antiguidade";

import { EscolhaDoColetivo } from "./EscolhaDoColetivo";
import type { InstrutorParaEscolher } from "./EscolhaDoInstrutor";

type Pendencia = {
  readonly id: string;
  readonly codigo: string;
  readonly turmaCodigo: string | null;
  readonly aba: string | null;
  readonly tipo: string;
  readonly descricao: string;
  readonly dados: Record<string, unknown>;
};

const ROTULO_DO_TIPO: Readonly<Record<string, string>> = {
  turma_sem_par: "turma sem par",
  disciplina_sem_par: "disciplina sem par",
  instrutor_sem_par: "instrutor sem par",
  instrutor_ambiguo: "instrutor ambíguo",
  ch_diferente: "CH ≠ currículo",
  celula_com_texto: "texto na célula",
  celula_nao_inteira: "valor não inteiro",
  total_diverge: "total diverge",
  meta_diverge: "META diverge",
  aba_duplicada: "aba duplicada",
  data_diverge: "data ≠ PROENS",
  sala_sem_turma: "sala sem turma",
  sala_sem_cadastro: "sala sem cadastro",
  cabecalho_de_semana: "cabeçalho de semana",
};

/** Os responsáveis coletivos da planilha (linhas sem pessoa): o texto é o que o papel escreve. */
const COLETIVOS = [
  "LHFC – todos os instrutores",
  "Orientadores",
  "Oficiais-monitores do CHM",
] as const;

export function Pendencias({
  pendencias,
  instrutores,
  escala,
}: {
  readonly pendencias: readonly Pendencia[];
  readonly instrutores: readonly Omit<InstrutorParaEscolher, "codigo">[];
  readonly escala: EscalaDeAntiguidade;
}) {
  const router = useRouter();
  const [aviso, definirAviso] = React.useState<string | null>(null);
  const [escolha, definirEscolha] = React.useState<
    Record<string, { instrutorId: string; coletivo: string }>
  >({});
  const [ocupado, iniciar] = React.useTransition();

  const escolhaDe = (id: string) => escolha[id] ?? { instrutorId: "", coletivo: "" };
  const resolver = (p: Pendencia, situacao: "resolvida" | "sem_objeto") => {
    const e = escolhaDe(p.id);
    iniciar(async () => {
      const r = await resolverPendencia({
        pendenciaId: p.id,
        situacao,
        instrutorId: e.instrutorId || null,
        coletivo: e.coletivo || null,
      });
      definirAviso(r.ok ? r.mensagem : r.erro);
      if (r.ok) router.refresh();
    });
  };

  return (
    <section className="flex flex-col gap-2" data-slot="pendencias-da-importacao">
      <h2 className="text-texto text-sm font-semibold">Pendências abertas ({pendencias.length})</h2>
      {aviso ? (
        <p role="status" className="text-texto-suave text-sm" data-slot="aviso-das-pendencias">
          {aviso}
        </p>
      ) : null}
      {pendencias.length === 0 ? (
        <p className="text-texto-suave text-sm">Nenhuma pendência aberta.</p>
      ) : (
        <table className="w-full border-collapse text-xs" aria-label="Pendências da importação">
          <thead>
            <tr className="bg-superficie-2 text-texto-suave">
              {["Turma", "Aba", "Tipo", "O que não casou", "Resolver"].map((c) => (
                <th key={c} scope="col" className="border-borda border-b p-1 text-left font-medium">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {pendencias.map((p) => {
              const deInstrutor = p.tipo === "instrutor_ambiguo" || p.tipo === "instrutor_sem_par";
              const candidatos = new Set(
                ((p.dados.candidatos as { id: string }[] | undefined) ?? []).map((c) => c.id),
              );
              /* Ambíguo: só os candidatos; sem par: o cadastro inteiro. */
              const lista =
                candidatos.size > 0 ? instrutores.filter((i) => candidatos.has(i.id)) : instrutores;
              const e = escolhaDe(p.id);
              return (
                <tr key={p.id} data-pendencia={p.codigo} data-tipo={p.tipo}>
                  <td className="border-borda border-b p-1 whitespace-nowrap">
                    {p.turmaCodigo ?? "—"}
                  </td>
                  <td className="border-borda text-texto-suave border-b p-1 whitespace-nowrap">
                    {p.aba ?? "—"}
                  </td>
                  <td className="border-borda border-b p-1 whitespace-nowrap">
                    {ROTULO_DO_TIPO[p.tipo] ?? p.tipo}
                  </td>
                  <td className="border-borda border-b p-1">{p.descricao}</td>
                  <td className="border-borda border-b p-1">
                    <div className="flex flex-wrap items-end gap-2">
                      {deInstrutor ? (
                        <>
                          <SeletorInstrutor
                            rotulo={`Instrutor para ${String(p.dados.texto ?? "")}`}
                            instrutores={lista}
                            escala={escala}
                            {...(e.instrutorId ? { valor: e.instrutorId } : {})}
                            aoMudar={(id) =>
                              definirEscolha({
                                ...escolha,
                                [p.id]: { instrutorId: id, coletivo: "" },
                              })
                            }
                            vazio={{
                              motivo: "sem-dado",
                              detalhe: "Nenhum instrutor ativo no cadastro.",
                            }}
                            className="min-w-56"
                          />
                          <EscolhaDoColetivo
                            id={`coletivo-${p.codigo}`}
                            opcoes={COLETIVOS}
                            valor={e.coletivo}
                            aoMudar={(c) =>
                              definirEscolha({
                                ...escolha,
                                [p.id]: { instrutorId: "", coletivo: c },
                              })
                            }
                          />
                          <Button
                            type="button"
                            size="sm"
                            disabled={ocupado || !(e.instrutorId || e.coletivo)}
                            onClick={() => resolver(p, "resolvida")}
                            data-slot="resolver-pendencia"
                          >
                            Resolver
                          </Button>
                        </>
                      ) : null}
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={ocupado}
                        onClick={() => resolver(p, "sem_objeto")}
                        data-slot="sem-objeto"
                      >
                        Sem objeto
                      </Button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </section>
  );
}
