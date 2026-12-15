"use client";

/**
 * O formulário da parada e da licença no DSA — UM só, aberto por dois lugares (spec 040, item 4): o ícone *Parar dia* da
 * barra (Bloco 15, D-19) e o botão *Licença ou parada* do cartão de lançamento, com o dia e o tempo da célula.
 *
 * > *"no lançamento dos DSA não é possível fazer o lançamento de licença pagamento o que é uma atividade de rotina pros
 * > cursos"* — Bernardo Villas Boas, 15/12/2026
 *
 * ⚠️ **A GRAVAÇÃO É A DE SEMPRE** (`pararDia`, por propriedade): nenhuma segunda via. Ela vale na hora, sem esperar o
 *    *Salvar minuta* — e o formulário diz isso.
 * ⚠️ **ABRE LIMPO**: quem o mostra o monta de novo a cada abertura (`key`/conteúdo do diálogo); nenhum campo guarda o da
 *    gravação anterior (TC-013).
 * ⚠️ **SÓ OS TEMPOS DO REGIME DA SEMANA** são oferecidos, com o horário; a ação confere de novo (TC-012).
 * ⚠️ A OPÇÃO «TODAS AS TURMAS» só com `calendario.criar` (Q-8). «Consome Tempo Reserva» só com a parada NÃO prevista e no
 *    tipo que aceita TR. Com lançamento (salvo ou da minuta) ou outra parada no dia, pede confirmação.
 */
import { useRouter } from "next/navigation";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { perguntaDaParada } from "@/lib/dominio/dsa/dia-bloqueado";
import { dataComDiaDaSemana } from "@/lib/formato/data";

import { EscolhaSimples } from "./EscolhaSimples";

export type TipoDeParada = {
  readonly id: string;
  readonly valor: string;
  readonly rotulo: string;
  readonly podeGlobal: boolean;
  readonly aceitaTr: boolean;
};

export type RespostaDaParada =
  | { readonly ok: true }
  | {
      readonly ok: false;
      readonly erro: string;
      readonly lancamentosNoDia?: number;
      readonly paradasNoDia?: readonly string[];
    };

/** O que o *Parar dia* precisa da semana — o mesmo para a barra e para o cartão; a página monta uma vez. */
export type ParadasDoDsa = {
  readonly dias: readonly string[];
  readonly tipos: readonly TipoDeParada[];
  /** Os tempos de cada dia no regime da semana, com o horário (`temposParaEscolher`). */
  readonly temposPorDia: Readonly<
    Record<string, readonly { readonly ta: number; readonly rotulo: string }[]>
  >;
  readonly podeGlobal: boolean;
  readonly pararDia: (entrada: unknown) => Promise<RespostaDaParada>;
};

const CAIXA = "flex items-center gap-2";

export function FormularioDeParada({
  turmaId,
  paradas,
  inicial,
  aoGravar,
  aoFechar,
}: {
  readonly turmaId: string;
  readonly paradas: ParadasDoDsa;
  /** De onde a pessoa veio: o dia e, no cartão, o tempo da célula. */
  readonly inicial: { readonly data: string; readonly ta?: number };
  readonly aoGravar: (texto: string) => void;
  readonly aoFechar: () => void;
}) {
  const router = useRouter();
  const { dias, tipos, temposPorDia, podeGlobal, pararDia } = paradas;
  const [data, setData] = React.useState(inicial.data);
  /* A licença de pagamento é a parada de rotina do curso: ela vem escolhida. */
  const [tipoId, setTipoId] = React.useState(
    (tipos.find((t) => t.valor === "LP") ?? tipos[0])?.id ?? "",
  );
  const [motivo, setMotivo] = React.useState("");
  const [alcance, setAlcance] = React.useState<"turma" | "todas">("turma");
  const [diaInteiro, setDiaInteiro] = React.useState(true);
  const [taInicial, setTaInicial] = React.useState(inicial.ta ?? 1);
  const [quantos, setQuantos] = React.useState(1);
  const [prevista, setPrevista] = React.useState(true);
  const [consomeTr, setConsomeTr] = React.useState(false);
  const [recusa, setRecusa] = React.useState<string | null>(null);
  const [confirmar, setConfirmar] = React.useState<string | null>(null);
  const [gravando, iniciar] = React.useTransition();

  const tipo = tipos.find((t) => t.id === tipoId);
  const podeTodas = podeGlobal && (tipo?.podeGlobal ?? false);
  const temposDoDia = temposPorDia[data] ?? [];
  const ultimo = temposDoDia.at(-1)?.ta ?? 1;
  /* O dia trocado pode ter menos tempos que o anterior: o campo nunca guarda um tempo que ele não oferece. */
  const inicio = Math.min(taInicial, ultimo);
  const cabem = ultimo - inicio + 1;
  const tempos = Math.min(quantos, cabem);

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
      const r = await pararDia({
        turmaId,
        alcance: podeTodas ? alcance : "turma",
        data,
        diaInteiro,
        taInicial: diaInteiro ? null : inicio,
        tempos: diaInteiro ? null : tempos,
        tipoParadaId: tipoId,
        motivo,
        prevista,
        consomeTempoReserva: !prevista && consomeTr,
        confirmado,
      });
      if (!r.ok && r.erro === "confirmar") {
        setConfirmar(
          perguntaDaParada({
            lancamentos: r.lancamentosNoDia ?? 0,
            paradas: r.paradasNoDia ?? [],
          }),
        );
        return;
      }
      setConfirmar(null);
      if (!r.ok) {
        setRecusa(r.erro);
        return;
      }
      aoGravar("Dia parado registrado.");
      aoFechar();
      router.refresh();
    });

  return (
    <form
      data-slot="campos-da-parada"
      className="flex flex-col gap-3 text-sm"
      onSubmit={(e) => {
        e.preventDefault();
        enviar(false);
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <EscolhaSimples
          id="parada-dia"
          rotulo="Dia"
          opcoes={dias.map((d) => ({ valor: d, rotulo: dataComDiaDaSemana(d) }))}
          valor={data}
          aoMudar={mudar(setData)}
        />
        <EscolhaSimples
          id="parada-tipo"
          rotulo="Tipo de parada"
          opcoes={tipos.map((t) => ({ valor: t.id, rotulo: t.rotulo }))}
          valor={tipoId}
          aoMudar={mudar(setTipoId)}
        />
      </div>
      <div className="flex flex-col gap-1">
        <Label htmlFor="parada-motivo">Motivo</Label>
        <Input id="parada-motivo" value={motivo} onChange={(e) => setMotivo(e.target.value)} />
      </div>
      <label className={CAIXA}>
        <input
          type="checkbox"
          checked={diaInteiro}
          onChange={(e) => mudar(setDiaInteiro)(e.target.checked)}
        />
        Dia inteiro
      </label>
      {diaInteiro ? null : (
        <div className="grid gap-3 sm:grid-cols-2" data-slot="parte-do-dia">
          <EscolhaSimples
            id="parada-ta-inicial"
            rotulo="Do tempo"
            opcoes={temposDoDia.map((t) => ({ valor: String(t.ta), rotulo: t.rotulo }))}
            valor={String(inicio)}
            aoMudar={(v) => mudar(setTaInicial)(Number(v))}
          />
          <EscolhaSimples
            id="parada-tempos"
            rotulo="Quantos tempos"
            opcoes={Array.from({ length: cabem }, (_, i) => ({
              valor: String(i + 1),
              rotulo: i === 0 ? "1 tempo" : `${i + 1} tempos (até o ${inicio + i}º)`,
            }))}
            valor={String(tempos)}
            aoMudar={(v) => mudar(setQuantos)(Number(v))}
          />
        </div>
      )}
      <div className="flex flex-wrap gap-x-6 gap-y-2">
        <label className={CAIXA}>
          <input
            type="checkbox"
            checked={prevista}
            onChange={(e) => {
              setPrevista(e.target.checked);
              if (e.target.checked) setConsomeTr(false);
            }}
          />
          Prevista no calendário
        </label>
        {!prevista && (tipo?.aceitaTr ?? false) ? (
          <label className={CAIXA}>
            <input
              type="checkbox"
              checked={consomeTr}
              onChange={(e) => setConsomeTr(e.target.checked)}
              data-slot="consome-tempo-reserva"
            />
            Não prevista — consome Tempo Reserva
          </label>
        ) : null}
        {podeTodas ? (
          <label className={CAIXA}>
            <input
              type="checkbox"
              checked={alcance === "todas"}
              onChange={(e) => mudar(setAlcance)(e.target.checked ? "todas" : "turma")}
              data-slot="parada-de-todas"
            />
            Todas as turmas
          </label>
        ) : null}
      </div>
      <p className="text-texto-suave text-xs" data-slot="parada-vale-na-hora">
        Vale na hora, sem esperar o «Salvar minuta».
      </p>
      {recusa ? (
        <p role="alert" className="text-conflito-tinta text-sm" data-slot="recusa-da-parada">
          {recusa}
        </p>
      ) : null}
      {confirmar !== null ? (
        <p role="status" className="text-atrasado-tinta text-sm" data-slot="confirmar-parada">
          {confirmar}{" "}
          <button type="button" className="underline" onClick={() => enviar(true)}>
            Parar mesmo assim
          </button>
        </p>
      ) : null}
      <DialogFooter>
        <Button type="button" size="sm" variant="ghost" onClick={aoFechar}>
          Cancelar
        </Button>
        <Button type="submit" size="sm" disabled={gravando} data-slot="gravar-parada">
          {gravando ? "Gravando…" : "Registrar parada"}
        </Button>
      </DialogFooter>
    </form>
  );
}
