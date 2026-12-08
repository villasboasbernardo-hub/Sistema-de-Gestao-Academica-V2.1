/**
 * Os formulários de uma linha do previsto (emenda de 08/12/2026, spec 035, US10; RT-3: em diálogo) — folha de cliente:
 * EDITAR (rótulo, sigla, CH prevista, instrutor OU responsável coletivo; os dois vazios = «a definir») e DIVIDIR a
 * disciplina em subitens (por instrutor ou parte).
 *
 * ⚠️ O instrutor sai do seletor CANÔNICO (`RN-ANT-01`, gotcha 12) e o coletivo de arquivo próprio: este arquivo não desenha
 *    lista de escolha nenhuma.
 */
"use client";

import * as React from "react";

import { SeletorInstrutor } from "@/components/ciaara/seletor-instrutor";
import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  dividirDisciplina,
  gravarLinhaDoPrevisto,
  type RespostaDoCronograma,
} from "@/lib/acoes/cronograma";
import type { EscalaDeAntiguidade } from "@/lib/dominio/antiguidade";
import type { LinhaDoPrevisto } from "@/lib/dominio/cronograma/tipos";

import { EscolhaDoColetivo } from "./EscolhaDoColetivo";
import type { InstrutorParaEscolher } from "./EscolhaDoInstrutor";

export type InstrutorDoEditor = Omit<InstrutorParaEscolher, "codigo">;

/** Os responsáveis coletivos da planilha (linhas sem pessoa): o texto é o que o papel escreve. */
export const COLETIVOS = [
  "LHFC – todos os instrutores",
  "Orientadores",
  "Oficiais-monitores do CHM",
] as const;

type Comum = {
  readonly turmaId: string;
  readonly instrutores: readonly InstrutorDoEditor[];
  readonly escala: EscalaDeAntiguidade;
  readonly fechar: () => void;
  readonly aoGravar: (r: RespostaDoCronograma) => void;
};

function QuemMinistra({
  id,
  instrutores,
  escala,
  instrutorId,
  coletivo,
  aoMudar,
}: {
  readonly id: string;
  readonly instrutores: readonly InstrutorDoEditor[];
  readonly escala: EscalaDeAntiguidade;
  readonly instrutorId: string;
  readonly coletivo: string;
  readonly aoMudar: (v: { instrutorId: string; coletivo: string }) => void;
}) {
  return (
    <div className="flex flex-wrap items-end gap-2">
      <SeletorInstrutor
        rotulo="Instrutor"
        instrutores={instrutores}
        escala={escala}
        {...(instrutorId ? { valor: instrutorId } : {})}
        aoMudar={(novo) => aoMudar({ instrutorId: novo, coletivo: "" })}
        vazio={{ motivo: "sem-dado", detalhe: "Nenhum instrutor ativo no cadastro." }}
        className="min-w-64"
      />
      <EscolhaDoColetivo
        id={`${id}-coletivo`}
        opcoes={COLETIVOS}
        valor={coletivo}
        aoMudar={(c) => aoMudar({ instrutorId: "", coletivo: c })}
      />
      {instrutorId || coletivo ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => aoMudar({ instrutorId: "", coletivo: "" })}
          data-slot="a-definir"
        >
          Deixar «a definir»
        </Button>
      ) : null}
    </div>
  );
}

/** Editar a linha: rótulo, sigla, CH prevista e quem ministra. */
export function FormularioDaLinha({
  linha,
  ...comum
}: Comum & { readonly linha: LinhaDoPrevisto }) {
  const [rotulo, definirRotulo] = React.useState(linha.rotulo);
  const [sigla, definirSigla] = React.useState(linha.sigla ?? "");
  const [ch, definirCh] = React.useState(linha.chPrevista === null ? "" : String(linha.chPrevista));
  const [quem, definirQuem] = React.useState({
    instrutorId: linha.instrutorId ?? "",
    coletivo: linha.responsavelColetivo ?? "",
  });
  const [erro, definirErro] = React.useState<string | null>(null);
  const [ocupado, iniciar] = React.useTransition();
  const comInstrutor = linha.tipo === "disciplina" || linha.tipo === "subitem";

  const gravar = (e: React.FormEvent) => {
    e.preventDefault();
    iniciar(async () => {
      const r = await gravarLinhaDoPrevisto({
        id: linha.id,
        turmaId: comum.turmaId,
        tipo: linha.tipo,
        linhaMaeId: linha.linhaMaeId,
        disciplinaId: linha.disciplinaId,
        rotulo,
        sigla,
        parte: linha.parte,
        instrutorId: comInstrutor && quem.instrutorId ? quem.instrutorId : null,
        responsavelColetivo: comInstrutor && quem.coletivo ? quem.coletivo : null,
        chPrevista: ch.trim() === "" ? null : ch,
        contaNaNumeracao: linha.contaNaNumeracao,
        ordem: linha.ordem,
      });
      if (!r.ok) {
        definirErro(r.erro);
        return;
      }
      comum.fechar();
      comum.aoGravar(r);
    });
  };

  return (
    <form onSubmit={gravar} className="flex flex-col gap-3" data-slot="formulario-da-linha">
      {erro ? (
        <p role="alert" className="text-conflito-tinta text-sm">
          {erro}
        </p>
      ) : null}
      <label className="flex flex-col gap-1 text-sm">
        <span className="text-texto-suave">Rótulo</span>
        <Input id="linha-rotulo" value={rotulo} onChange={(e) => definirRotulo(e.target.value)} />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-texto-suave">CÓD. (sigla)</span>
          <Input id="linha-sigla" value={sigla} onChange={(e) => definirSigla(e.target.value)} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-texto-suave">CH prevista (TA)</span>
          <Input
            id="linha-ch"
            inputMode="numeric"
            value={ch}
            onChange={(e) => definirCh(e.target.value)}
          />
        </label>
      </div>
      {comInstrutor ? (
        <QuemMinistra
          id="linha"
          instrutores={comum.instrutores}
          escala={comum.escala}
          instrutorId={quem.instrutorId}
          coletivo={quem.coletivo}
          aoMudar={definirQuem}
        />
      ) : null}
      <DialogFooter>
        <Button type="button" variant="outline" onClick={comum.fechar}>
          Cancelar
        </Button>
        <Button type="submit" disabled={ocupado} data-slot="gravar-linha">
          {ocupado ? "Gravando…" : "Gravar"}
        </Button>
      </DialogFooter>
    </form>
  );
}

type Parte = { rotulo: string; instrutorId: string; coletivo: string };

/** Dividir a disciplina em 2 a 6 subitens — cada um com nome (a parte) e quem ministra. */
export function FormularioDaDivisao({
  linha,
  ...comum
}: Comum & { readonly linha: LinhaDoPrevisto }) {
  const [partes, definirPartes] = React.useState<Parte[]>([
    { rotulo: "", instrutorId: linha.instrutorId ?? "", coletivo: "" },
    { rotulo: "", instrutorId: "", coletivo: "" },
  ]);
  const [erro, definirErro] = React.useState<string | null>(null);
  const [ocupado, iniciar] = React.useTransition();
  const mudar = (i: number, p: Partial<Parte>) =>
    definirPartes((atual) => atual.map((x, j) => (j === i ? { ...x, ...p } : x)));

  const gravar = (e: React.FormEvent) => {
    e.preventDefault();
    iniciar(async () => {
      const r = await dividirDisciplina({
        turmaId: comum.turmaId,
        linhaId: linha.id,
        partes: partes.map((p) => ({
          rotulo: p.rotulo,
          instrutorId: p.instrutorId || null,
          responsavelColetivo: p.coletivo || null,
        })),
      });
      if (!r.ok) {
        definirErro(r.erro);
        return;
      }
      comum.fechar();
      comum.aoGravar(r);
    });
  };

  return (
    <form onSubmit={gravar} className="flex flex-col gap-3" data-slot="formulario-da-divisao">
      <p className="text-texto-suave text-sm">
        Cada parte vira um subitem «↳» de <strong className="text-texto">{linha.rotulo}</strong>. A
        carga que a disciplina já tem vai para a primeira parte; redistribua na grade.
      </p>
      {erro ? (
        <p role="alert" className="text-conflito-tinta text-sm">
          {erro}
        </p>
      ) : null}
      {partes.map((p, i) => (
        <fieldset key={i} className="border-borda flex flex-col gap-2 rounded-md border p-2">
          <legend className="text-texto-suave px-1 text-xs">Parte {i + 1}</legend>
          <Input
            aria-label={`Nome da parte ${i + 1}`}
            placeholder="Matemática · em sala · Prática · RECON"
            value={p.rotulo}
            onChange={(e) => mudar(i, { rotulo: e.target.value })}
            data-slot="nome-da-parte"
          />
          <QuemMinistra
            id={`parte-${i}`}
            instrutores={comum.instrutores}
            escala={comum.escala}
            instrutorId={p.instrutorId}
            coletivo={p.coletivo}
            aoMudar={(v) => mudar(i, v)}
          />
        </fieldset>
      ))}
      <div className="flex gap-2">
        {partes.length < 6 ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              definirPartes([...partes, { rotulo: "", instrutorId: "", coletivo: "" }])
            }
          >
            Mais uma parte
          </Button>
        ) : null}
        {partes.length > 2 ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => definirPartes(partes.slice(0, -1))}
          >
            Uma parte a menos
          </Button>
        ) : null}
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={comum.fechar}>
          Cancelar
        </Button>
        <Button type="submit" disabled={ocupado} data-slot="gravar-divisao">
          {ocupado ? "Gravando…" : "Dividir"}
        </Button>
      </DialogFooter>
    </form>
  );
}
