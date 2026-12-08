/**
 * Incluir uma linha no previsto (emenda de 08/12/2026, spec 035, US10): extraclasse (palestra, visita, monitoria, DOEP),
 * administração, TR, LP ou feriados — folha de cliente, em diálogo (RT-3). A linha entra no fim do bloco dela; quem
 * ministra se escolhe depois, no Editar da linha.
 *
 * ⚠️ Arquivo próprio, que não fala de quem ministra (gotcha 12): a lista de tipos é a única escolha daqui.
 */
"use client";

import * as React from "react";

import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { gravarLinhaDoPrevisto, type RespostaDoCronograma } from "@/lib/acoes/cronograma";
import type { TipoDeLinha } from "@/lib/dominio/cronograma/tipos";

const TIPOS: readonly { tipo: TipoDeLinha; rotulo: string; sigla: string }[] = [
  { tipo: "extraclasse", rotulo: "Extraclasse (palestra, visita, monitoria, DOEP…)", sigla: "" },
  { tipo: "administracao", rotulo: "Administração (AD)", sigla: "AD" },
  { tipo: "tr", rotulo: "Tempo reserva (TR)", sigla: "TR" },
  { tipo: "lp", rotulo: "Licença de pagamento (LP)", sigla: "LP" },
  { tipo: "feriados", rotulo: "Feriados (FE)", sigla: "FE" },
];

export function FormularioDaNovaLinha({
  cronogramaDe,
  fechar,
  aoGravar,
}: {
  /** O `id` da turma dona do previsto. */
  readonly cronogramaDe: string;
  readonly fechar: () => void;
  readonly aoGravar: (r: RespostaDoCronograma) => void;
}) {
  const [tipo, definirTipo] = React.useState<TipoDeLinha>("extraclasse");
  const [rotulo, definirRotulo] = React.useState("");
  const [sigla, definirSigla] = React.useState("");
  const [ch, definirCh] = React.useState("");
  const [erro, definirErro] = React.useState<string | null>(null);
  const [ocupado, iniciar] = React.useTransition();

  const gravar = (e: React.FormEvent) => {
    e.preventDefault();
    iniciar(async () => {
      const r = await gravarLinhaDoPrevisto({
        turmaId: cronogramaDe,
        tipo,
        rotulo,
        sigla: sigla || (TIPOS.find((t) => t.tipo === tipo)?.sigla ?? ""),
        chPrevista: ch.trim() === "" ? null : ch,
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
    <form onSubmit={gravar} className="flex flex-col gap-3" data-slot="formulario-da-nova-linha">
      {erro ? (
        <p role="alert" className="text-conflito-tinta text-sm">
          {erro}
        </p>
      ) : null}
      <label className="flex flex-col gap-1 text-sm">
        <span className="text-texto-suave">Tipo</span>
        <select
          id="nova-linha-tipo"
          value={tipo}
          onChange={(e) => definirTipo(e.target.value as TipoDeLinha)}
          className="border-borda bg-superficie text-texto rounded-ciaara h-9 border px-2 text-sm"
        >
          {TIPOS.map((t) => (
            <option key={t.tipo} value={t.tipo}>
              {t.rotulo}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-sm">
        <span className="text-texto-suave">Rótulo (como no CRONOS)</span>
        <Input
          id="nova-linha-rotulo"
          placeholder="SEGURANÇA ORGÂNICA · VISITA AO CHM · MONITORIA"
          value={rotulo}
          onChange={(e) => definirRotulo(e.target.value)}
        />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-texto-suave">CÓD. (sigla)</span>
          <Input
            id="nova-linha-sigla"
            placeholder="SEGORG"
            value={sigla}
            onChange={(e) => definirSigla(e.target.value)}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-texto-suave">CH prevista (TA)</span>
          <Input
            id="nova-linha-ch"
            inputMode="numeric"
            value={ch}
            onChange={(e) => definirCh(e.target.value)}
          />
        </label>
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={fechar}>
          Cancelar
        </Button>
        <Button type="submit" disabled={ocupado} data-slot="gravar-nova-linha">
          {ocupado ? "Gravando…" : "Incluir"}
        </Button>
      </DialogFooter>
    </form>
  );
}
