/**
 * «Parar dia» na aba Calendário — PREVISTA no calendário, de TODAS as turmas (spec 023, FR-012, D-8) ou de UMA (spec 040).
 *
 * ⚠️ **A AÇÃO É A MESMA DO DSA** (`pararDia`). Sem turma: dia inteiro vira linha do calendário; parte do dia, parada
 *    global. Com turma: a parada dela.
 * ⚠️ **`podeTodas`** é de quem grava no calendário e, desde a spec 044 (item 2), de Operador e Ajudante, que não veem o tipo
 *    feriado. Sem ela (perfis de EAD), a pessoa escolhe a turma, e só vê as que alcança. O banco recusa o resto (`42501`).
 * ⚠️ **ABRE LIMPO**: o formulário é montado de novo a cada abertura. ⚠️ **SEM «CONSOME TEMPO RESERVA»**: o TR é decisão do DSA da turma, para a parada não prevista.
 * ⚠️ **COM LANÇAMENTO NO DIA, PEDE CONFIRMAÇÃO** — a mesma do DSA: os lançamentos ficam; a parada impede aula nova.
 */
"use client";

import { useRouter } from "next/navigation";
import * as React from "react";

import { BotaoDeIcone } from "@/components/ciaara/botao-de-icone";
import { DialogoDeFormulario } from "@/components/ciaara/dialogo-de-formulario";
import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import { SeletorTurma } from "@/components/ciaara/seletor-turma";
import { perguntaDaParada } from "@/lib/dominio/dsa/dia-bloqueado";

import type { TipoDoCalendario, TurmaParaEscolher } from "./calendario";

type Resposta =
  | { readonly ok: true }
  | {
      readonly ok: false;
      readonly erro: string;
      readonly lancamentosNoDia?: number;
      readonly paradasNoDia?: readonly string[];
    };

const CAMPO = "border-borda-forte bg-superficie rounded-ciaara border px-2 py-1";

type PararDiaDoCalendarioProps = {
  readonly ano: number;
  readonly hoje: string;
  /** Os tipos que alcançam todas as turmas. */
  readonly tipos: readonly TipoDoCalendario[];
  /** Todos os tipos, para a parada de uma turma. */
  readonly tiposDaTurma: readonly TipoDoCalendario[];
  /** As turmas que a pessoa alcança (vazio = só «todas as turmas»). */
  readonly turmas: readonly TurmaParaEscolher[];
  readonly podeTodas: boolean;
  /** Abre com «Todas as turmas» marcado: só para quem edita o calendário. Os outros marcam de propósito. */
  readonly todasPorPadrao: boolean;
  readonly pararDia: (entrada: unknown) => Promise<Resposta>;
  readonly aoGravar: (mensagem: string) => void;
};

export function PararDiaDoCalendario(props: PararDiaDoCalendarioProps) {
  const titulo = props.podeTodas ? "Parar dia" : "Parar dia de uma turma";
  return (
    <DialogoDeFormulario
      titulo={titulo}
      largo
      slot="parar-dia-do-calendario"
      gatilho={<BotaoDeIcone acao="parar-dia" rotulo={titulo} data-slot="parar-dia-calendario" />}
    >
      {(fechar) => <FormularioDaParada {...props} aoFechar={fechar} />}
    </DialogoDeFormulario>
  );
}

function FormularioDaParada({
  ano,
  hoje,
  tipos,
  tiposDaTurma,
  turmas,
  podeTodas,
  todasPorPadrao,
  pararDia,
  aoGravar,
  aoFechar,
}: PararDiaDoCalendarioProps & { readonly aoFechar: () => void }) {
  const router = useRouter();
  const [data, setData] = React.useState(hoje.startsWith(`${ano}-`) ? hoje : `${ano}-01-01`);
  const [todas, setTodas] = React.useState(podeTodas && (todasPorPadrao || turmas.length === 0));
  const [turmaId, setTurmaId] = React.useState("");
  const tiposOferecidos = todas ? tipos : tiposDaTurma;
  const [tipoEscolhido, setTipoId] = React.useState(
    (tipos.find((t) => t.sigla === "LP") ?? tipos[0])?.id ?? "",
  );
  /* Trocar para «todas as turmas» com um tipo que é só de turma volta ao primeiro que a lista oferece. */
  const tipoId = tiposOferecidos.some((t) => t.id === tipoEscolhido)
    ? tipoEscolhido
    : (tiposOferecidos[0]?.id ?? "");
  const [motivo, setMotivo] = React.useState("");
  const [diaInteiro, setDiaInteiro] = React.useState(true);
  const [taInicial, setTaInicial] = React.useState("1");
  const [tempos, setTempos] = React.useState("1");
  const [recusa, setRecusa] = React.useState<string | null>(null);
  const [confirmar, setConfirmar] = React.useState<string | null>(null);
  const [gravando, iniciar] = React.useTransition();

  /* Mudar o que se quer parar invalida a confirmação pedida para o alvo anterior. */
  const mudar =
    <T,>(definir: (v: T) => void) =>
    (v: T) => {
      definir(v);
      setConfirmar(null);
    };

  const enviar = (confirmado: boolean) =>
    iniciar(async () => {
      setRecusa(null);
      if (!todas && turmaId === "") {
        setRecusa("Escolha a turma da licença.");
        return;
      }
      const r = await pararDia({
        turmaId: todas ? null : turmaId,
        alcance: todas ? "todas" : "turma",
        data,
        diaInteiro,
        taInicial: diaInteiro ? null : Number(taInicial),
        tempos: diaInteiro ? null : Number(tempos),
        tipoParadaId: tipoId,
        motivo,
        prevista: true,
        consomeTempoReserva: false,
        confirmado,
      });
      if (!r.ok && r.erro === "confirmar") {
        setConfirmar(
          perguntaDaParada({ lancamentos: r.lancamentosNoDia ?? 0, paradas: r.paradasNoDia ?? [] }),
        );
        return;
      }
      setConfirmar(null);
      if (!r.ok) {
        setRecusa(r.erro);
        return;
      }
      aoGravar(
        todas
          ? "Dia parado em todas as turmas."
          : `Dia parado na turma ${turmas.find((t) => t.id === turmaId)?.codigo ?? ""}.`,
      );
      aoFechar();
      router.refresh();
    });

  return (
    <form
      className="grid gap-3 text-sm md:grid-cols-3"
      onSubmit={(e) => {
        e.preventDefault();
        enviar(false);
      }}
    >
      {podeTodas && turmas.length > 0 ? (
        <label className="flex items-center gap-2 md:col-span-3">
          <input
            type="checkbox"
            checked={todas}
            onChange={(e) => mudar(setTodas)(e.target.checked)}
            data-slot="calendario-parada-todas"
          />
          Todas as turmas
        </label>
      ) : null}
      {todas ? null : (
        <div className="flex flex-col gap-1 md:col-span-3">
          <span className="text-texto-suave text-xs">Turma</span>
          <SeletorTurma
            id="calendario-parada-turma"
            turmas={turmas.map((t) => ({ id: t.id, rotulo: t.codigo }))}
            valor={turmaId}
            aoMudar={mudar(setTurmaId)}
          />
        </div>
      )}
      <label className="flex flex-col gap-1">
        <span className="text-texto-suave text-xs">Dia</span>
        <input
          id="calendario-parada-dia"
          type="date"
          value={data}
          onChange={(e) => mudar(setData)(e.target.value)}
          className={CAMPO}
        />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-texto-suave text-xs">Tipo de licença</span>
        <select
          id="calendario-parada-tipo"
          value={tipoId}
          onChange={(e) => mudar(setTipoId)(e.target.value)}
          className={CAMPO}
        >
          {tiposOferecidos.map((t) => (
            <option key={t.id} value={t.id}>
              {t.rotulo}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-texto-suave text-xs">Motivo</span>
        <input
          id="calendario-parada-motivo"
          value={motivo}
          onChange={(e) => setMotivo(e.target.value)}
          className={CAMPO}
        />
      </label>
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          checked={diaInteiro}
          onChange={(e) => mudar(setDiaInteiro)(e.target.checked)}
        />
        Dia inteiro
      </label>
      {diaInteiro ? null : (
        <span className="flex items-center gap-2 md:col-span-2">
          <label className="flex items-center gap-1">
            Do tempo
            <input
              type="number"
              min={1}
              max={12}
              value={taInicial}
              onChange={(e) => mudar(setTaInicial)(e.target.value)}
              className={`${CAMPO} w-14`}
            />
          </label>
          <label className="flex items-center gap-1">
            quantos
            <input
              type="number"
              min={1}
              max={12}
              value={tempos}
              onChange={(e) => mudar(setTempos)(e.target.value)}
              className={`${CAMPO} w-14`}
            />
          </label>
        </span>
      )}
      {recusa ? (
        <p role="alert" className="text-conflito-tinta text-sm md:col-span-3">
          {recusa}
        </p>
      ) : null}
      {confirmar !== null ? (
        <p
          role="status"
          className="text-atrasado-tinta text-xs md:col-span-3"
          data-slot="confirmar-parada"
        >
          {confirmar}{" "}
          <button type="button" className="underline" onClick={() => enviar(true)}>
            Parar mesmo assim
          </button>
        </p>
      ) : null}
      <DialogFooter className="md:col-span-3">
        <Button type="button" size="sm" variant="ghost" onClick={aoFechar}>
          Cancelar
        </Button>
        <Button type="submit" size="sm" disabled={gravando} data-slot="gravar-parada-calendario">
          {gravando ? "Gravando…" : "Registrar licença"}
        </Button>
      </DialogFooter>
    </form>
  );
}
