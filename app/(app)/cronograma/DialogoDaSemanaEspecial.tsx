/**
 * Marcar e desmarcar a semana especial (TREINAMENTO CIAA, RECON, LHFC, ENCERRAMENTO E FORMATURA) — emenda de 08/12/2026,
 * spec 035, US10; folha de cliente, em diálogo (RT-3). Cada rótulo é uma linha `semana_especial` com uma célula por semana
 * (`gravarSemanaEspecial`); desmarcar a última semana de um rótulo retira a linha (nada é apagado).
 *
 * ⚠️ Arquivo próprio, que não fala de quem ministra (gotcha 12): a lista das semanas é a única escolha daqui.
 */
"use client";

import * as React from "react";

import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  gravarSemanaEspecial,
  mudarSituacaoDaLinha,
  type RespostaDoCronograma,
} from "@/lib/acoes/cronograma";
import { diaMes } from "@/lib/formato/data";

export type SemanaEspecialMarcada = {
  readonly linhaId: string;
  readonly rotulo: string;
  readonly contaNaNumeracao: boolean;
  readonly semanas: readonly string[];
};

export function FormularioDaSemanaEspecial({
  cronogramaDe,
  semanas,
  marcadas,
  fechar,
  aoGravar,
}: {
  readonly cronogramaDe: string;
  readonly semanas: readonly {
    readonly segunda: string;
    readonly faixa: string;
    readonly mes: string;
  }[];
  readonly marcadas: readonly SemanaEspecialMarcada[];
  readonly fechar: () => void;
  readonly aoGravar: (r: RespostaDoCronograma) => void;
}) {
  const [semana, definirSemana] = React.useState(semanas[0]?.segunda ?? "");
  const [rotulo, definirRotulo] = React.useState("");
  const [conta, definirConta] = React.useState(true);
  const [erro, definirErro] = React.useState<string | null>(null);
  const [ocupado, iniciar] = React.useTransition();

  const marcar = (e: React.FormEvent) => {
    e.preventDefault();
    const existente = marcadas.find(
      (m) => m.rotulo.trim().toUpperCase() === rotulo.trim().toUpperCase(),
    );
    iniciar(async () => {
      const r = await gravarSemanaEspecial({
        turmaId: cronogramaDe,
        ...(existente ? { id: existente.linhaId } : {}),
        rotulo: rotulo.trim().toUpperCase(),
        semanas: [...new Set([...(existente?.semanas ?? []), semana])],
        contaNaNumeracao: existente?.contaNaNumeracao ?? conta,
      });
      if (!r.ok) {
        definirErro(r.erro);
        return;
      }
      fechar();
      aoGravar(r);
    });
  };

  const desmarcar = (m: SemanaEspecialMarcada, s: string) => {
    iniciar(async () => {
      const resto = m.semanas.filter((x) => x !== s);
      const r =
        resto.length === 0
          ? await mudarSituacaoDaLinha({
              turmaId: cronogramaDe,
              linhaId: m.linhaId,
              status: "inativo",
            })
          : await gravarSemanaEspecial({
              turmaId: cronogramaDe,
              id: m.linhaId,
              rotulo: m.rotulo,
              semanas: resto,
              contaNaNumeracao: m.contaNaNumeracao,
            });
      if (!r.ok) {
        definirErro(r.erro);
        return;
      }
      fechar();
      aoGravar(r);
    });
  };

  return (
    <form
      onSubmit={marcar}
      className="flex flex-col gap-3"
      data-slot="formulario-da-semana-especial"
    >
      {erro ? (
        <p role="alert" className="text-conflito-tinta text-sm">
          {erro}
        </p>
      ) : null}
      {marcadas.length > 0 ? (
        <section className="flex flex-col gap-1">
          <h3 className="text-texto text-sm font-semibold">Marcadas</h3>
          <ul className="flex flex-col gap-1 text-sm">
            {marcadas.flatMap((m) =>
              [...m.semanas].sort().map((s) => (
                <li key={`${m.linhaId}-${s}`} className="flex items-center justify-between gap-2">
                  <span>
                    {diaMes(s)} — {m.rotulo}
                    {m.contaNaNumeracao ? "" : " («---», não conta na numeração)"}
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={ocupado}
                    onClick={() => desmarcar(m, s)}
                    data-slot="desmarcar-semana-especial"
                  >
                    Desmarcar
                  </Button>
                </li>
              )),
            )}
          </ul>
        </section>
      ) : null}
      <h3 className="text-texto text-sm font-semibold">Marcar uma semana</h3>
      <label className="flex flex-col gap-1 text-sm">
        <span className="text-texto-suave">Semana</span>
        <select
          id="semana-especial-semana"
          value={semana}
          onChange={(e) => definirSemana(e.target.value)}
          className="border-borda bg-superficie text-texto rounded-ciaara h-9 border px-2 text-sm"
        >
          {semanas.map((s) => (
            <option key={s.segunda} value={s.segunda}>
              {s.mes} {s.faixa}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-sm">
        <span className="text-texto-suave">Rótulo</span>
        <Input
          id="semana-especial-rotulo"
          placeholder="LHFC · RECON · TREINAMENTO CIAA · ENCERRAMENTO E FORMATURA"
          value={rotulo}
          onChange={(e) => definirRotulo(e.target.value)}
        />
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={conta}
          onChange={(e) => definirConta(e.target.checked)}
          aria-label="A semana conta na numeração"
        />
        A semana conta na numeração (desmarque para «---», como Treinamento CIAA e Encerramento)
      </label>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={fechar}>
          Cancelar
        </Button>
        <Button
          type="submit"
          disabled={ocupado || rotulo.trim().length < 2}
          data-slot="marcar-semana-especial"
        >
          {ocupado ? "Gravando…" : "Marcar"}
        </Button>
      </DialogFooter>
    </form>
  );
}
