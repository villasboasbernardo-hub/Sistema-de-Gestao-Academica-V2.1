/**
 * As alocações de sala do Admin — nova alocação em diálogo (RT-3), a lista com Editar e Desativar (RT-2), e o ALERTA de sobreposição no
 * próprio diálogo, que grava mesmo assim (spec 035, US6, FR-014; `RN-CONF-01`, `RN-DEG-02`). Folha de cliente.
 */
"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

import { BotaoDeIcone } from "@/components/ciaara/botao-de-icone";
import { CampoObrigatorio, propsDoControle } from "@/components/ciaara/campo-obrigatorio";
import { DialogoDeFormulario } from "@/components/ciaara/dialogo-de-formulario";
import { SeletorTurma } from "@/components/ciaara/seletor-turma";
import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { gravarAlocacaoDeSala, mudarSituacaoDaAlocacao } from "@/lib/acoes/cronograma";
import {
  alertaDeSobreposicao,
  type AlocacaoDeSala,
} from "@/lib/dominio/cronograma/alocacao-de-salas";
import { dataParaLeitura } from "@/lib/formato/data";

import { EscolhaDaSala } from "./EscolhaDaSala";

type Turma = { readonly id: string; readonly codigo: string };
type Sala = { readonly id: string; readonly nome: string; readonly virtual: boolean };
type Alocacao = AlocacaoDeSala & { readonly origem: string; readonly observacao: string | null };

export function AlocacoesDoAdmin({
  turmas,
  salas,
  alocacoes,
}: {
  readonly turmas: readonly Turma[];
  readonly salas: readonly Sala[];
  readonly alocacoes: readonly Alocacao[];
}) {
  const router = useRouter();
  const [aviso, definirAviso] = React.useState<string | null>(null);
  const desativar = async (id: string) => {
    const r = await mudarSituacaoDaAlocacao({ id, status: "inativo" });
    definirAviso(r.ok ? r.mensagem : r.erro);
    if (r.ok) router.refresh();
  };
  return (
    <section className="flex flex-col gap-2" data-slot="alocacoes-do-admin">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-texto text-sm font-semibold">Alocações ({alocacoes.length})</h2>
        <DialogoDeFormulario
          titulo="Nova alocação de sala"
          slot="dialogo-da-alocacao"
          gatilho={
            <BotaoDeIcone
              acao="novo"
              rotulo="Nova alocação"
              variante="padrao"
              data-slot="nova-alocacao"
            />
          }
        >
          {(fechar) => (
            <FormularioDeAlocacao
              turmas={turmas}
              salas={salas}
              alocacoes={alocacoes}
              fechar={fechar}
            />
          )}
        </DialogoDeFormulario>
      </div>
      {aviso ? (
        <p role="status" className="text-texto-suave text-sm">
          {aviso}
        </p>
      ) : null}
      <table className="w-full border-collapse text-xs" aria-label="Alocações de sala">
        <thead>
          <tr className="bg-superficie-2 text-texto-suave">
            {["Turma", "Sala", "Início", "Fim", "Origem", "Ações"].map((c) => (
              <th key={c} scope="col" className="border-borda border-b p-1 text-left font-medium">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {alocacoes.map((a) => (
            <tr key={a.id} data-alocacao={a.id}>
              <td className="border-borda border-b p-1">{a.turmaCodigo}</td>
              <td className="border-borda border-b p-1">
                {salas.find((s) => s.id === a.salaId)?.nome ?? a.salaId}
              </td>
              <td className="border-borda border-b p-1 tabular-nums">
                {dataParaLeitura(a.inicio)}
              </td>
              <td className="border-borda border-b p-1 tabular-nums">{dataParaLeitura(a.fim)}</td>
              <td className="border-borda text-texto-suave border-b p-1">
                {a.origem === "proens" ? "PROENS" : "tela"}
              </td>
              <td className="border-borda border-b p-1">
                <span className="inline-flex gap-1">
                  <DialogoDeFormulario
                    titulo={`Editar alocação — ${a.turmaCodigo}`}
                    slot="dialogo-da-alocacao"
                    gatilho={
                      <BotaoDeIcone
                        acao="editar"
                        rotulo={`Editar a alocação de ${a.turmaCodigo}`}
                        data-slot="editar-alocacao"
                      />
                    }
                  >
                    {(fechar) => (
                      <FormularioDeAlocacao
                        turmas={turmas}
                        salas={salas}
                        alocacoes={alocacoes}
                        existente={a}
                        fechar={fechar}
                      />
                    )}
                  </DialogoDeFormulario>
                  <BotaoDeIcone
                    acao="desativar"
                    rotulo={`Desativar a alocação de ${a.turmaCodigo}`}
                    onClick={() => void desativar(a.id)}
                    data-slot="desativar-alocacao"
                  />
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

function FormularioDeAlocacao({
  turmas,
  salas,
  alocacoes,
  existente,
  fechar,
}: {
  readonly turmas: readonly Turma[];
  readonly salas: readonly Sala[];
  readonly alocacoes: readonly Alocacao[];
  readonly existente?: Alocacao;
  readonly fechar: () => void;
}) {
  const router = useRouter();
  const [turmaId, definirTurma] = React.useState(existente?.turmaId ?? "");
  const [salaId, definirSala] = React.useState(existente?.salaId ?? "");
  const [inicio, definirInicio] = React.useState(existente?.inicio ?? "");
  const [fim, definirFim] = React.useState(existente?.fim ?? "");
  const [observacao, definirObservacao] = React.useState(existente?.observacao ?? "");
  const [erro, definirErro] = React.useState<string | null>(null);
  const [gravando, definirGravando] = React.useState(false);
  const sala = salas.find((s) => s.id === salaId);
  const alerta =
    salaId && turmaId && inicio && fim && fim >= inicio
      ? alertaDeSobreposicao(
          { salaId, turmaId, inicio, fim },
          alocacoes.filter((a) => a.id !== existente?.id),
          sala?.virtual ?? false,
        )
      : null;

  async function gravar(e: React.FormEvent) {
    e.preventDefault();
    definirGravando(true);
    definirErro(null);
    const r = await gravarAlocacaoDeSala({
      ...(existente ? { id: existente.id } : {}),
      turmaId,
      salaId,
      inicio,
      fim,
      observacao,
    });
    definirGravando(false);
    if (!r.ok) {
      definirErro(r.erro);
      return;
    }
    fechar();
    router.refresh();
  }

  return (
    <form onSubmit={gravar} data-slot="formulario-de-alocacao" className="flex flex-col gap-3">
      {erro ? (
        <p role="alert" className="text-conflito-tinta text-sm" data-slot="erro-da-alocacao">
          {erro}
        </p>
      ) : null}
      <div className="flex flex-col gap-1">
        <CampoObrigatorio para="alocacao-turma" rotulo="Turma" obrigatorio />
        {/* O seletor de turma canônico (SC-004 da spec 009): a ordem e o rótulo são dele. */}
        <SeletorTurma
          id="alocacao-turma"
          turmas={turmas.map((t) => ({ id: t.id, rotulo: t.codigo }))}
          {...(turmaId ? { valor: turmaId } : {})}
          aoMudar={definirTurma}
        />
      </div>
      <EscolhaDaSala salas={salas} valor={salaId} aoMudar={definirSala} />
      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1">
          <CampoObrigatorio para="alocacao-inicio" rotulo="Início" obrigatorio />
          <Input
            {...propsDoControle("alocacao-inicio", true)}
            type="date"
            value={inicio}
            onChange={(e) => definirInicio(e.target.value)}
          />
        </div>
        <div className="flex flex-col gap-1">
          <CampoObrigatorio para="alocacao-fim" rotulo="Fim" obrigatorio />
          <Input
            {...propsDoControle("alocacao-fim", true)}
            type="date"
            value={fim}
            onChange={(e) => definirFim(e.target.value)}
          />
        </div>
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor="alocacao-observacao" className="text-texto-suave text-sm">
          Observação
        </label>
        <Input
          id="alocacao-observacao"
          value={observacao}
          onChange={(e) => definirObservacao(e.target.value)}
        />
      </div>
      {alerta ? (
        <p role="status" className="text-conflito-tinta text-sm" data-slot="alerta-no-dialogo">
          {alerta}
        </p>
      ) : null}
      <DialogFooter>
        <Button type="button" variant="outline" onClick={fechar}>
          Cancelar
        </Button>
        <Button type="submit" disabled={gravando} data-slot="gravar-alocacao">
          {gravando ? "Gravando…" : "Gravar"}
        </Button>
      </DialogFooter>
    </form>
  );
}
