/**
 * Os formulários de uma linha do previsto (emenda de 08/12/2026, spec 035, US10; RT-3: em diálogo) — folha de cliente:
 * EDITAR (rótulo, sigla, CH prevista e quem ministra) e DIVIDIR a disciplina em subitens (por instrutor ou por parte).
 *
 * ⚠️ **QUEM MINISTRA É A DESIGNAÇÃO DA FICHA DA TURMA** (D-E11): escolher aqui grava na ficha, pela ação da ficha, e a lista é
 *    a da ficha — só os HABILITADOS na disciplina. O cronograma não guarda instrutor nem coletivo (D-E14: a ficha não aceita
 *    responsável coletivo; sem designado, a linha é «a definir»).
 * ⚠️ O instrutor sai do seletor CANÔNICO (`RN-ANT-01`, gotcha 12): este arquivo não desenha lista de escolha nenhuma.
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
import {
  ehSubitemPorInstrutor,
  instrutorDoSubitem,
  type LinhaDoPrevisto,
} from "@/lib/dominio/cronograma/tipos";

import type { InstrutorParaEscolher } from "./EscolhaDoInstrutor";

export type InstrutorDoEditor = Omit<InstrutorParaEscolher, "codigo">;

type Comum = {
  readonly turmaId: string;
  readonly instrutores: readonly InstrutorDoEditor[];
  /** `disciplinaId` → os instrutores habilitados nela (a lista que a ficha oferece). */
  readonly habilitados: Readonly<Record<string, readonly string[]>>;
  readonly escala: EscalaDeAntiguidade;
  readonly fechar: () => void;
  readonly aoGravar: (r: RespostaDoCronograma) => void;
};

function QuemMinistra({
  instrutores,
  escala,
  instrutorId,
  aoMudar,
}: {
  readonly instrutores: readonly InstrutorDoEditor[];
  readonly escala: EscalaDeAntiguidade;
  readonly instrutorId: string;
  readonly aoMudar: (instrutorId: string) => void;
}) {
  return (
    <div className="flex flex-wrap items-end gap-2">
      <SeletorInstrutor
        rotulo="Instrutor (designado na ficha da turma)"
        instrutores={instrutores}
        escala={escala}
        {...(instrutorId ? { valor: instrutorId } : {})}
        aoMudar={aoMudar}
        vazio={{
          motivo: "sem-dado",
          detalhe:
            "Nenhum instrutor habilitado nesta disciplina. Habilite no cadastro do instrutor.",
        }}
        className="min-w-64"
      />
      {instrutorId ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => aoMudar("")}
          data-slot="a-definir"
        >
          Deixar «a definir»
        </Button>
      ) : null}
    </div>
  );
}

const habilitadosDe = (comum: Comum, disciplinaId: string | null) => {
  const ids = new Set(disciplinaId ? (comum.habilitados[disciplinaId] ?? []) : []);
  return comum.instrutores.filter((i) => ids.has(i.id));
};

/** Editar a linha: rótulo, sigla, CH prevista e — na disciplina e no subitem por instrutor — quem ministra. */
export function FormularioDaLinha({
  linha,
  disciplinaId,
  temSubitens,
  ...comum
}: Comum & {
  readonly linha: LinhaDoPrevisto;
  /** A disciplina da linha (a da mãe, no subitem). */
  readonly disciplinaId: string | null;
  readonly temSubitens: boolean;
}) {
  const [rotulo, definirRotulo] = React.useState(linha.rotulo);
  const [sigla, definirSigla] = React.useState(linha.sigla ?? "");
  const [ch, definirCh] = React.useState(linha.chPrevista === null ? "" : String(linha.chPrevista));
  const atual =
    linha.tipo === "subitem"
      ? (instrutorDoSubitem(linha) ?? "")
      : linha.instrutores.length === 1
        ? (linha.instrutores[0]?.instrutorId ?? "")
        : "";
  const [instrutorId, definirInstrutorId] = React.useState(atual);
  const [erro, definirErro] = React.useState<string | null>(null);
  const [ocupado, iniciar] = React.useTransition();
  /** Onde a escolha vale: o subitem por instrutor, ou a disciplina não dividida com no máximo um designado. */
  const escolhe =
    (linha.tipo === "subitem" && ehSubitemPorInstrutor(linha)) ||
    (linha.tipo === "disciplina" && !temSubitens && linha.instrutores.length <= 1);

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
        ...(escolhe && instrutorId !== atual ? { instrutorId: instrutorId || null } : {}),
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
      {escolhe ? (
        <QuemMinistra
          instrutores={habilitadosDe(comum, disciplinaId)}
          escala={comum.escala}
          instrutorId={instrutorId}
          aoMudar={definirInstrutorId}
        />
      ) : linha.tipo === "disciplina" || linha.tipo === "subitem" ? (
        <p className="text-texto-suave text-sm" data-slot="instrutor-pela-ficha">
          {linha.tipo === "subitem"
            ? "A parte segue os designados da disciplina na ficha da turma."
            : temSubitens
              ? "A disciplina está dividida: escolha o instrutor em cada subitem."
              : "A disciplina tem mais de um designado: altere a designação na ficha da turma."}
        </p>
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

type Parte = { rotulo: string; instrutorId: string; ehParte: boolean };

/**
 * Dividir a disciplina em 2 a 6 subitens. O subitem POR INSTRUTOR vira designação na ficha da turma; a PARTE («em sala»,
 * «Prática», «RECON») fica só no cronograma e segue os designados da disciplina.
 */
export function FormularioDaDivisao({
  linha,
  ...comum
}: Comum & { readonly linha: LinhaDoPrevisto }) {
  const atual = linha.instrutores.length === 1 ? (linha.instrutores[0]?.instrutorId ?? "") : "";
  const [partes, definirPartes] = React.useState<Parte[]>([
    { rotulo: "", instrutorId: atual, ehParte: false },
    { rotulo: "", instrutorId: "", ehParte: false },
  ]);
  const [erro, definirErro] = React.useState<string | null>(null);
  const [ocupado, iniciar] = React.useTransition();
  const mudar = (i: number, p: Partial<Parte>) =>
    definirPartes((lista) => lista.map((x, j) => (j === i ? { ...x, ...p } : x)));
  const aptos = habilitadosDe(comum, linha.disciplinaId);

  const gravar = (e: React.FormEvent) => {
    e.preventDefault();
    iniciar(async () => {
      const r = await dividirDisciplina({
        turmaId: comum.turmaId,
        linhaId: linha.id,
        partes: partes.map((p) => ({
          rotulo: p.rotulo,
          ehParte: p.ehParte,
          instrutorId: p.ehParte ? null : p.instrutorId || null,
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
        Cada parte vira um subitem «↳» de <strong className="text-texto">{linha.rotulo}</strong>. O
        instrutor escolhido é designado na ficha da turma. A carga que a disciplina já tem vai para
        a primeira parte; redistribua na grade.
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
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={p.ehParte}
              onChange={(e) => mudar(i, { ehParte: e.target.checked, instrutorId: "" })}
              data-slot="eh-parte"
            />
            <span>É uma parte (em sala, Prática, RECON) — segue os designados da disciplina</span>
          </label>
          {p.ehParte ? null : (
            <QuemMinistra
              instrutores={aptos}
              escala={comum.escala}
              instrutorId={p.instrutorId}
              aoMudar={(id) => mudar(i, { instrutorId: id })}
            />
          )}
        </fieldset>
      ))}
      <div className="flex gap-2">
        {partes.length < 6 ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              definirPartes([...partes, { rotulo: "", instrutorId: "", ehParte: false }])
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
