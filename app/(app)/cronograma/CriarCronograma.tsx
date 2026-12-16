/**
 * «Criar cronograma» para a turma sem previsto (emenda de 08/12/2026, spec 035, US9) — folha de cliente, só para quem tem
 * `cronograma:editar`: a partir do currículo (as disciplinas com a CH prevista, as linhas especiais vazias) ou copiando
 * outra turma do MESMO curso, semana a semana pela posição.
 *
 * ⚠️ O resultado («Confira») mora AQUI, e não no diálogo: criar revalida a página, a turma passa a ter previsto, e o diálogo
 * some com o botão que o abria. Por isso a tela mantém este componente montado também depois (`semPrevisto` falso).
 */
"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

import { BotaoDeIcone } from "@/components/ciaara/botao-de-icone";
import { DialogoDeFormulario } from "@/components/ciaara/dialogo-de-formulario";
import { SeletorTurma } from "@/components/ciaara/seletor-turma";
import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import { criarCronograma } from "@/lib/acoes/cronograma";

export function CriarCronograma({
  turmaId,
  turmaCodigo,
  candidatas,
  semPrevisto,
}: {
  readonly turmaId: string;
  readonly turmaCodigo: string;
  /** Só a turma sem previsto tem o botão de criar. */
  readonly semPrevisto: boolean;
  /** As turmas do mesmo curso que já têm cronograma (qualquer ano). */
  readonly candidatas: readonly { readonly id: string; readonly rotulo: string }[];
}) {
  const [feito, definirFeito] = React.useState<Resultado | null>(null);
  if (feito) return <Confira feito={feito} aoFechar={() => definirFeito(null)} />;
  if (!semPrevisto) return null;
  return (
    <DialogoDeFormulario
      titulo={`Criar o cronograma da ${turmaCodigo}`}
      largo
      slot="dialogo-criar-cronograma"
      gatilho={
        <BotaoDeIcone
          acao="novo"
          rotulo="Criar cronograma"
          variante="padrao"
          data-slot="criar-cronograma"
        />
      }
    >
      {(fechar) => (
        <Formulario
          turmaId={turmaId}
          candidatas={candidatas}
          fechar={fechar}
          aoCriar={definirFeito}
        />
      )}
    </DialogoDeFormulario>
  );
}

type Resultado = { readonly mensagem: string; readonly avisos: readonly string[] };

function Confira({
  feito,
  aoFechar,
}: {
  readonly feito: Resultado;
  readonly aoFechar: () => void;
}) {
  return (
    <div
      className="border-borda bg-superficie-2 flex flex-col items-start gap-2 rounded-md border p-3"
      data-slot="avisos-da-criacao"
    >
      <p role="status" className="text-executado-tinta text-sm">
        {feito.mensagem}
      </p>
      <h3 className="text-texto text-sm font-semibold">Confira ({feito.avisos.length})</h3>
      <ul className="text-texto-suave flex max-h-72 flex-col gap-1 overflow-y-auto text-sm">
        {feito.avisos.map((a, i) => (
          <li key={i}>· {a}</li>
        ))}
      </ul>
      <Button type="button" size="sm" onClick={aoFechar} data-slot="fechar-avisos-da-criacao">
        Conferido
      </Button>
    </div>
  );
}

function Formulario({
  turmaId,
  candidatas,
  fechar,
  aoCriar,
}: {
  readonly aoCriar: (feito: Resultado) => void;
  readonly turmaId: string;
  readonly candidatas: readonly { readonly id: string; readonly rotulo: string }[];
  readonly fechar: () => void;
}) {
  const router = useRouter();
  const [origem, definirOrigem] = React.useState<"curriculo" | "copia">("curriculo");
  const [deOnde, definirDeOnde] = React.useState("");
  const [erro, definirErro] = React.useState<string | null>(null);
  const [ocupado, iniciar] = React.useTransition();

  const criar = (e: React.FormEvent) => {
    e.preventDefault();
    iniciar(async () => {
      const r = await criarCronograma({
        turmaId,
        origem,
        turmaDeOrigemId: origem === "copia" ? deOnde || null : null,
      });
      if (!r.ok) {
        definirErro(r.erro);
        return;
      }
      fechar();
      if ((r.avisos ?? []).length > 0) aoCriar({ mensagem: r.mensagem, avisos: r.avisos ?? [] });
      router.refresh();
    });
  };

  return (
    <form onSubmit={criar} className="flex flex-col gap-3" data-slot="formulario-criar-cronograma">
      {erro ? (
        <p role="alert" className="text-conflito-tinta text-sm">
          {erro}
        </p>
      ) : null}
      <fieldset className="flex flex-col gap-2 text-sm">
        <legend className="text-texto-suave mb-1">De onde o cronograma nasce</legend>
        <label className="flex items-start gap-2">
          <input
            type="radio"
            name="origem"
            value="curriculo"
            checked={origem === "curriculo"}
            onChange={() => definirOrigem("curriculo")}
            data-slot="origem-curriculo"
          />
          <span>
            <strong>A partir do currículo</strong> — as semanas do período da turma, as disciplinas
            do currículo com a CH prevista e as linhas LP, FE, TR, AD e extraclasse vazias. A META
            sai do calendário e do regime.
          </span>
        </label>
        <label className="flex items-start gap-2">
          <input
            type="radio"
            name="origem"
            value="copia"
            checked={origem === "copia"}
            disabled={candidatas.length === 0}
            onChange={() => definirOrigem("copia")}
            data-slot="origem-copia"
          />
          <span>
            <strong>Copiar de outra turma do mesmo curso</strong> — semana a semana pela posição
            (semana 1 → semana 1), com instrutores e linhas especiais. Os períodos das disciplinas
            na página da turma passam a ser os das semanas copiadas.
            {candidatas.length === 0 ? " Nenhuma turma deste curso tem cronograma ainda." : ""}
          </span>
        </label>
      </fieldset>
      {origem === "copia" ? (
        <SeletorTurma
          id="criar-de-onde"
          rotulo="Turma de origem"
          turmas={candidatas}
          {...(deOnde ? { valor: deOnde } : {})}
          aoMudar={definirDeOnde}
        />
      ) : null}
      <DialogFooter>
        <Button type="button" variant="outline" onClick={fechar}>
          Cancelar
        </Button>
        <Button
          type="submit"
          disabled={ocupado || (origem === "copia" && !deOnde)}
          data-slot="confirmar-criacao"
        >
          {ocupado ? "Criando…" : "Criar"}
        </Button>
      </DialogFooter>
    </form>
  );
}
