/**
 * *Incluir* e *Alterar* um evento do catálogo das APOINST do PROENS, e *Vincular* o lançamento do DSA — **folha de
 * cliente** (spec 035, D-E20; FR-033), em diálogo (RT-3), para Admin e Encarregado (`apoinst_eventos:editar`).
 *
 * ⚠️ **A ÉPOCA É TEXTO como o PROENS escreve** («NOV», «NOV a DEZ», «AGO ou SET»); o dia exato é opcional. Cancelar ou
 *    marcar «não realizada» pede justificativa. As turmas vinculadas são caixas de seleção (as do ano).
 * ⚠️ **SEM `<select` DE TURMA NEM DE INSTRUTOR** (gotcha 12): o vínculo com a turma é por caixa de seleção; o lançamento,
 *    por lista de botões.
 * ⚠️ **A AÇÃO É DO SERVIDOR** (`lib/acoes/apoinst-eventos.ts`), importada aqui porque este é o formulário da ação, como os
 *    irmãos de Atividades.
 */
"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

import { BotaoDeIcone } from "@/components/ciaara/botao-de-icone";
import { DialogoDeFormulario } from "@/components/ciaara/dialogo-de-formulario";
import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { criarEvento, editarEvento, vincularLancamento } from "@/lib/acoes/apoinst-eventos";
import type { EventoDoCatalogo } from "@/lib/dominio/apoinst/eventos";
import { dataParaLeitura } from "@/lib/formato/data";

const CAMPO =
  "border-borda-forte bg-superficie text-texto rounded-ciaara focus-visible:ring-marca w-full border px-2 py-1 text-sm focus-visible:ring-2 focus-visible:outline-none";

export type TurmaDoAnoParaVinculo = { readonly id: string; readonly codigo: string };

export type LancamentoParaVincular = {
  readonly id: string;
  readonly codigo: string;
  readonly turmaCodigo: string;
  readonly data: string;
  readonly ta: number;
  readonly descricao: string;
  readonly eventoId: string | null;
};

function Formulario({
  ano,
  editando,
  turmas,
  fechar,
  aoGravar,
}: {
  readonly ano: number;
  readonly editando: EventoDoCatalogo | null;
  readonly turmas: readonly TurmaDoAnoParaVinculo[];
  readonly fechar: () => void;
  readonly aoGravar: (mensagem: string) => void;
}) {
  const [erro, definirErro] = React.useState<string | null>(null);
  const [enviando, iniciar] = React.useTransition();
  const [vinculadas, definirVinculadas] = React.useState<ReadonlySet<string>>(
    () => new Set(editando?.turmas.map((t) => t.id) ?? []),
  );
  const [situacao, definirSituacao] = React.useState<string>(editando?.situacaoManual ?? "");
  const id = React.useId();
  const enviar = (form: HTMLFormElement) =>
    iniciar(async () => {
      definirErro(null);
      const f = new FormData(form);
      const texto = (k: string) => String(f.get(k) ?? "");
      const comum = {
        tipo: texto("tipo"),
        numero: texto("numero"),
        comissao: texto("comissao"),
        atividade: texto("atividade"),
        cursoProens: texto("cursoProens"),
        epocaTexto: texto("epocaTexto"),
        dias: texto("dias"),
        diasDeMar: texto("diasDeMar"),
        pernoite: texto("pernoite") === "" ? null : texto("pernoite") === "sim",
        meios: texto("meios"),
        diretiva: texto("diretiva"),
        prioridade: texto("prioridade"),
        conjugadaCom: texto("conjugadaCom"),
        observacoes: texto("observacoes"),
        inicioPlanejado: texto("inicioPlanejado"),
        fimPlanejado: texto("fimPlanejado"),
        turmas: [...vinculadas],
      };
      const r = editando
        ? await editarEvento({
            id: editando.id,
            ...comum,
            situacaoManual: situacao,
            justificativa: texto("justificativa"),
          })
        : await criarEvento({ ano, ...comum });
      if (!r.ok) {
        definirErro(r.erro);
        return;
      }
      fechar();
      aoGravar(editando ? "Evento alterado." : "Evento incluído no catálogo.");
    });
  const campo = (
    nome: string,
    rotulo: string,
    valor: string | number | null,
    extra: React.ComponentProps<"input"> = {},
  ) => (
    <div className="flex flex-col gap-1">
      <Label htmlFor={`${id}-${nome}`}>{rotulo}</Label>
      <Input id={`${id}-${nome}`} name={nome} defaultValue={valor ?? ""} {...extra} />
    </div>
  );
  return (
    <form
      className="flex flex-col gap-3"
      data-slot="formulario-do-evento"
      onSubmit={(e) => {
        e.preventDefault();
        enviar(e.currentTarget);
      }}
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="flex flex-col gap-1">
          <Label htmlFor={`${id}-tipo`}>Tipo</Label>
          <select
            id={`${id}-tipo`}
            name="tipo"
            defaultValue={editando?.tipo ?? "evento"}
            className={CAMPO}
          >
            <option value="evento">Evento operativo</option>
            <option value="apoio_diverso">Apoio diverso</option>
          </select>
        </div>
        {campo("numero", "Nº", editando?.numero ?? null, {
          type: "number",
          min: 1,
          max: 999,
          required: true,
        })}
        {campo("epocaTexto", "Época (ex.: NOV a DEZ)", editando?.epocaTexto ?? null, {
          required: true,
        })}
      </div>
      {campo("comissao", "Comissão / operação", editando?.comissao ?? null, {
        required: true,
        maxLength: 200,
      })}
      <div className="flex flex-col gap-1">
        <Label htmlFor={`${id}-atividade`}>Atividade / propósito</Label>
        <textarea
          id={`${id}-atividade`}
          name="atividade"
          defaultValue={editando?.atividade ?? ""}
          rows={2}
          required
          maxLength={1000}
          className={CAMPO}
        />
      </div>
      {campo(
        "cursoProens",
        "Curso / estágio (como o PROENS escreve)",
        editando?.cursoProens ?? null,
        { maxLength: 400 },
      )}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {campo("dias", "Dias", editando?.dias ?? null, { type: "number", step: "0.5", min: 0 })}
        {campo("diasDeMar", "Dias de mar (DM)", editando?.diasDeMar ?? null, {
          type: "number",
          step: "0.5",
          min: 0,
        })}
        <div className="flex flex-col gap-1">
          <Label htmlFor={`${id}-pernoite`}>Pernoite</Label>
          <select
            id={`${id}-pernoite`}
            name="pernoite"
            defaultValue={
              editando?.pernoite === null || editando === null
                ? ""
                : editando.pernoite
                  ? "sim"
                  : "nao"
            }
            className={CAMPO}
          >
            <option value="">—</option>
            <option value="sim">Sim</option>
            <option value="nao">Não</option>
          </select>
        </div>
        {campo("prioridade", "Prioridade", editando?.prioridade ?? null, {
          type: "number",
          min: 1,
          max: 9,
        })}
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {campo("meios", "Meios", editando?.meios ?? null, { maxLength: 400 })}
        {campo("diretiva", "Diretiva", editando?.diretiva ?? null, { maxLength: 40 })}
        {campo("conjugadaCom", "Conjugada com o nº", editando?.conjugadaCom ?? null, {
          type: "number",
          min: 1,
          max: 999,
        })}
      </div>
      <div className="grid grid-cols-2 gap-3">
        {campo(
          "inicioPlanejado",
          "Dia exato — início (opcional)",
          editando?.inicioPlanejado ?? null,
          { type: "date" },
        )}
        {campo("fimPlanejado", "Dia exato — fim (opcional)", editando?.fimPlanejado ?? null, {
          type: "date",
        })}
      </div>
      <div className="flex flex-col gap-1">
        <Label htmlFor={`${id}-observacoes`}>Observações</Label>
        <textarea
          id={`${id}-observacoes`}
          name="observacoes"
          defaultValue={editando?.observacoes ?? ""}
          rows={2}
          maxLength={2000}
          className={CAMPO}
        />
      </div>
      <fieldset className="flex flex-col gap-1">
        <legend className="text-sm font-medium">Turmas vinculadas em {ano}</legend>
        <div className="flex flex-wrap gap-x-4 gap-y-1" data-slot="turmas-do-evento">
          {turmas.map((t) => (
            <label key={t.id} className="flex items-center gap-1 text-sm">
              <input
                type="checkbox"
                checked={vinculadas.has(t.id)}
                onChange={(e) =>
                  definirVinculadas((atual) => {
                    const proximo = new Set(atual);
                    if (e.target.checked) proximo.add(t.id);
                    else proximo.delete(t.id);
                    return proximo;
                  })
                }
              />
              {t.codigo}
            </label>
          ))}
          {turmas.length === 0 ? (
            <span className="text-texto-suave text-sm">Nenhuma turma no ano.</span>
          ) : null}
        </div>
      </fieldset>
      {editando ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-1">
            <Label htmlFor={`${id}-situacao`}>Situação marcada à mão</Label>
            <select
              id={`${id}-situacao`}
              value={situacao}
              onChange={(e) => definirSituacao(e.target.value)}
              className={CAMPO}
              data-slot="situacao-manual"
            >
              <option value="">— (derivada dos lançamentos)</option>
              <option value="cancelada">Cancelada</option>
              <option value="nao_realizada">Não realizada</option>
            </select>
          </div>
          {campo(
            "justificativa",
            "Justificativa (ao cancelar ou marcar não realizada)",
            editando.justificativa,
            {
              maxLength: 1000,
              required: situacao !== "",
            },
          )}
        </div>
      ) : null}
      {erro ? (
        <p role="alert" className="text-conflito-tinta text-sm" data-slot="erro-do-evento">
          {erro}
        </p>
      ) : null}
      <DialogFooter>
        <Button type="button" variant="outline" onClick={fechar} disabled={enviando}>
          Cancelar
        </Button>
        <Button type="submit" disabled={enviando} data-slot="gravar-evento">
          {enviando ? "Gravando…" : editando ? "Gravar alteração" : "Incluir"}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function IncluirEvento({
  ano,
  turmas,
}: {
  readonly ano: number;
  readonly turmas: readonly TurmaDoAnoParaVinculo[];
}) {
  const router = useRouter();
  const [resposta, definirResposta] = React.useState<string | null>(null);
  return (
    <span className="inline-flex items-center gap-2" data-slot="incluir-evento">
      {resposta ? (
        <span role="status" className="text-executado-tinta text-sm">
          {resposta}
        </span>
      ) : null}
      <DialogoDeFormulario
        titulo={`Incluir evento no catálogo das APOINST de ${ano}`}
        descricao="Como o PROENS escreve: nº, comissão, atividade, época, meios. O dia exato é opcional."
        largo
        slot="dialogo-do-evento"
        gatilho={
          <BotaoDeIcone
            acao="novo"
            rotulo="Incluir evento do PROENS"
            data-slot="abrir-incluir-evento"
          />
        }
      >
        {(fechar) => (
          <Formulario
            ano={ano}
            editando={null}
            turmas={turmas}
            fechar={fechar}
            aoGravar={(m) => {
              definirResposta(m);
              router.refresh();
            }}
          />
        )}
      </DialogoDeFormulario>
    </span>
  );
}

export function AlterarEvento({
  evento,
  turmas,
  aoGravar,
}: {
  readonly evento: EventoDoCatalogo;
  readonly turmas: readonly TurmaDoAnoParaVinculo[];
  readonly aoGravar: (mensagem: string) => void;
}) {
  return (
    <DialogoDeFormulario
      titulo={`Alterar o evento ${evento.numero} — ${evento.comissao}`}
      descricao="Dados, dia exato, turmas vinculadas e a situação marcada à mão (cancelar pede justificativa)."
      largo
      slot="dialogo-do-evento"
      gatilho={
        <BotaoDeIcone
          acao="editar"
          rotulo={`Alterar o evento ${evento.numero}`}
          variante="fantasma"
          className="size-7"
          data-slot="alterar-evento"
        />
      }
    >
      {(fechar) => (
        <Formulario
          ano={evento.ano}
          editando={evento}
          turmas={turmas}
          fechar={fechar}
          aoGravar={aoGravar}
        />
      )}
    </DialogoDeFormulario>
  );
}

/** Os lançamentos de APOINST do DSA das turmas do evento: cada um com *Vincular* ou *Desvincular*. */
export function VincularLancamentos({
  evento,
  lancamentos,
  aoGravar,
}: {
  readonly evento: EventoDoCatalogo;
  readonly lancamentos: readonly LancamentoParaVincular[];
  readonly aoGravar: (mensagem: string) => void;
}) {
  const [erro, definirErro] = React.useState<string | null>(null);
  const [enviando, iniciar] = React.useTransition();
  const vincular = (atividadeId: string, eventoId: string | null) =>
    iniciar(async () => {
      definirErro(null);
      const r = await vincularLancamento({ atividadeId, eventoId });
      if (!r.ok) {
        definirErro(r.erro);
        return;
      }
      aoGravar(eventoId ? "Lançamento vinculado ao evento." : "Lançamento desvinculado.");
    });
  return (
    <DialogoDeFormulario
      titulo={`Lançamentos do DSA — evento ${evento.numero}`}
      descricao="Os lançamentos de APOINST («Apoio à Instrução») salvos nas turmas vinculadas. O vinculado conta como a realização do evento."
      slot="dialogo-do-vinculo"
      gatilho={
        <BotaoDeIcone
          acao="registrar"
          rotulo={`Vincular lançamento ao evento ${evento.numero}`}
          variante="fantasma"
          className="size-7"
          data-slot="abrir-vincular-lancamento"
        />
      }
    >
      {(fechar) => (
        <div className="flex flex-col gap-2" data-slot="lista-de-lancamentos">
          {lancamentos.length === 0 ? (
            <p className="text-texto-suave text-sm">
              Nenhum lançamento de APOINST salvo nas turmas deste evento.
            </p>
          ) : (
            <ul className="flex flex-col gap-1 text-sm">
              {lancamentos.map((l) => {
                const deste = l.eventoId === evento.id;
                const deOutro = l.eventoId !== null && !deste;
                return (
                  <li
                    key={l.id}
                    className="flex items-center justify-between gap-2"
                    data-lancamento={l.codigo}
                  >
                    <span>
                      {dataParaLeitura(l.data)} · {l.turmaCodigo} · {l.ta} TA
                      {l.descricao ? ` · ${l.descricao}` : ""}
                      {deOutro ? (
                        /* veste: a dica estática de que o lançamento já está em outro evento */
                        <span className="text-texto-tenue"> (vinculado a outro evento)</span>
                      ) : null}
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      variant={deste ? "outline" : "default"}
                      disabled={enviando}
                      onClick={() => vincular(l.id, deste ? null : evento.id)}
                      data-slot={deste ? "desvincular-lancamento" : "vincular-lancamento"}
                    >
                      {deste ? "Desvincular" : "Vincular"}
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}
          {erro ? (
            <p role="alert" className="text-conflito-tinta text-sm">
              {erro}
            </p>
          ) : null}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={fechar}>
              Fechar
            </Button>
          </DialogFooter>
        </div>
      )}
    </DialogoDeFormulario>
  );
}
