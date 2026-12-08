/**
 * As pendências abertas das importações (spec 035, FR-018, FR-021) — folha de cliente: resolver (escolher o instrutor ou o
 * coletivo; a escolha vira de-para para as próximas importações) ou marcar «sem objeto».
 */
"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { resolverPendencia } from "@/lib/acoes/cronograma";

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

export function Pendencias({ pendencias, instrutores }: { readonly pendencias: readonly Pendencia[]; readonly instrutores: readonly { readonly id: string; readonly rotulo: string }[] }) {
  const router = useRouter();
  const [aviso, definirAviso] = React.useState<string | null>(null);
  const [escolha, definirEscolha] = React.useState<Record<string, string>>({});
  const [ocupado, iniciar] = React.useTransition();

  const resolver = (p: Pendencia, situacao: "resolvida" | "sem_objeto") => {
    const valor = escolha[p.id] ?? "";
    const coletivo = valor.startsWith("coletivo:") ? valor.slice(9) : null;
    const instrutorId = valor && !valor.startsWith("coletivo:") ? valor : null;
    iniciar(async () => {
      const r = await resolverPendencia({ pendenciaId: p.id, situacao, instrutorId, coletivo });
      definirAviso(r.ok ? r.mensagem : r.erro);
      if (r.ok) router.refresh();
    });
  };

  return (
    <section className="flex flex-col gap-2" data-slot="pendencias-da-importacao">
      <h2 className="text-texto text-sm font-semibold">Pendências abertas ({pendencias.length})</h2>
      {aviso ? <p role="status" className="text-texto-suave text-sm" data-slot="aviso-das-pendencias">{aviso}</p> : null}
      {pendencias.length === 0 ? (
        <p className="text-texto-suave text-sm">Nenhuma pendência aberta.</p>
      ) : (
        <table className="w-full border-collapse text-xs" aria-label="Pendências da importação">
          <thead>
            <tr className="bg-superficie-2 text-texto-suave">
              {["Turma", "Aba", "Tipo", "O que não casou", "Resolver"].map((c) => (
                <th key={c} scope="col" className="border-borda border-b p-1 text-left font-medium">{c}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {pendencias.map((p) => {
              const deInstrutor = p.tipo === "instrutor_ambiguo" || p.tipo === "instrutor_sem_par";
              const candidatos = (p.dados.candidatos as { id: string; codigo?: string; pg?: string }[] | undefined) ?? [];
              return (
                <tr key={p.id} data-pendencia={p.codigo} data-tipo={p.tipo}>
                  <td className="border-borda border-b p-1 whitespace-nowrap">{p.turmaCodigo ?? "—"}</td>
                  <td className="border-borda text-texto-suave border-b p-1 whitespace-nowrap">{p.aba ?? "—"}</td>
                  <td className="border-borda border-b p-1 whitespace-nowrap">{ROTULO_DO_TIPO[p.tipo] ?? p.tipo}</td>
                  <td className="border-borda border-b p-1">{p.descricao}</td>
                  <td className="border-borda border-b p-1">
                    <div className="flex flex-wrap items-center gap-1">
                      {deInstrutor ? (
                        <select
                          aria-label={`Instrutor para ${String(p.dados.texto ?? "")}`}
                          value={escolha[p.id] ?? ""}
                          onChange={(e) => definirEscolha({ ...escolha, [p.id]: e.target.value })}
                          className="border-borda bg-superficie text-texto rounded-ciaara h-8 max-w-64 border px-1 text-xs"
                          data-slot="escolha-do-instrutor-da-pendencia"
                        >
                          <option value="">Escolha…</option>
                          {candidatos.length > 0 ? (
                            <optgroup label="Candidatos">
                              {candidatos.map((c) => {
                                const i = instrutores.find((x) => x.id === c.id);
                                return (
                                  <option key={c.id} value={c.id}>{i?.rotulo ?? `${c.pg ?? ""} (${c.codigo ?? c.id})`}</option>
                                );
                              })}
                            </optgroup>
                          ) : null}
                          <optgroup label="Coletivo">
                            <option value="coletivo:LHFC – todos os instrutores">LHFC – todos os instrutores</option>
                            <option value="coletivo:Orientadores">Orientadores</option>
                            <option value="coletivo:Oficiais-monitores do CHM">Oficiais-monitores do CHM</option>
                          </optgroup>
                          <optgroup label="Todos">
                            {instrutores.map((i) => (
                              <option key={i.id} value={i.id}>{i.rotulo}</option>
                            ))}
                          </optgroup>
                        </select>
                      ) : null}
                      {deInstrutor ? (
                        <Button type="button" size="sm" disabled={ocupado || !(escolha[p.id] ?? "")} onClick={() => resolver(p, "resolvida")} data-slot="resolver-pendencia">
                          Resolver
                        </Button>
                      ) : null}
                      <Button type="button" size="sm" variant="outline" disabled={ocupado} onClick={() => resolver(p, "sem_objeto")} data-slot="sem-objeto">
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
