/**
 * Habilitar, a partir da turma, um instrutor já cadastrado (spec 044, item 16; pedido de Bernardo Villas Boas, 15/12/2026).
 *
 * ⚠️ **A HABILITAÇÃO E A TURMA SÃO UMA GRAVAÇÃO SÓ** (`habilitarNaTurma`): ou as duas ficam, ou nenhuma, com o motivo na tela.
 * ⚠️ **COM O CARTÃO MEXIDO, ESPERA**: habilitar grava na hora e o cartão renasce com a divisão gravada. O que a pessoa digitou
 *    e ainda não gravou se perderia em silêncio.
 */
import * as React from "react";

import { SeletorInstrutor } from "@/components/ciaara/seletor-instrutor";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { habilitarNaTurma } from "@/lib/acoes/atribuicao";
import type { EscalaDeAntiguidade } from "@/lib/dominio/antiguidade";
import { vazioDaListaDeInstrutores } from "@/lib/dominio/dsa/instrutores-da-aula";

import type { HabilitadoDaLinha } from "../consulta";

export function HabilitarNaTurma({
  turmaDisciplinaId,
  nomeDaDisciplina,
  candidatos,
  escala,
  podeLerInstrutores,
  cartaoMexido,
  aoHabilitar,
}: {
  readonly turmaDisciplinaId: string;
  readonly nomeDaDisciplina: string;
  /** Cadastrados e ativos, ainda sem habilitação nesta disciplina. */
  readonly candidatos: readonly HabilitadoDaLinha[];
  readonly escala: EscalaDeAntiguidade;
  readonly podeLerInstrutores: boolean;
  readonly cartaoMexido: boolean;
  readonly aoHabilitar: (nome: string) => void;
}) {
  const [escolhidoId, setEscolhido] = React.useState("");
  const [erro, setErro] = React.useState<string | null>(null);
  const [gravando, iniciarGravacao] = React.useTransition();
  const escolhido = candidatos.find((c) => c.instrutorId === escolhidoId);

  async function confirmar(instrutor: HabilitadoDaLinha) {
    const resultado = await habilitarNaTurma({
      turmaDisciplinaId,
      instrutorId: instrutor.instrutorId,
    });
    /* Depois de um `await`, a atualização só continua na transição se for posta nela de novo (React 19). */
    React.startTransition(() => {
      if (resultado.ok) aoHabilitar(instrutor.nome);
      else setErro(resultado.erro);
    });
  }

  return (
    <div className="border-borda flex flex-col gap-2 border-t pt-3" data-slot="habilitar-na-turma">
      <Label htmlFor={`habilitar-${turmaDisciplinaId}`}>
        Habilitar outro instrutor do cadastro
      </Label>
      {cartaoMexido ? (
        <p role="status" className="text-texto-suave text-sm">
          Grave ou cancele as mudanças acima antes de habilitar outro instrutor.
        </p>
      ) : (
        <SeletorInstrutor
          instrutores={candidatos.map((h) => ({
            id: h.instrutorId,
            pg: h.pg,
            especialidade: h.especialidade,
            nomeCompleto: h.nomeCompleto,
            nomeDeGuerra: h.nomeDeGuerra,
          }))}
          escala={escala}
          valor={escolhidoId}
          aoMudar={(id) => {
            setErro(null);
            setEscolhido(id);
          }}
          rotulo="Habilitar outro instrutor do cadastro"
          vazio={vazioDaListaDeInstrutores(podeLerInstrutores, "sem-cadastro")}
          className="w-80"
        />
      )}
      {escolhido && !cartaoMexido ? (
        <div
          role="group"
          aria-labelledby={`pergunta-${turmaDisciplinaId}`}
          className="flex flex-col gap-2"
          data-slot="confirmar-habilitacao"
        >
          <p id={`pergunta-${turmaDisciplinaId}`} className="text-texto text-sm" role="status">
            Deseja habilitar {escolhido.nome} para ministrar {nomeDaDisciplina} neste curso?
          </p>
          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              disabled={gravando}
              onClick={() => {
                setErro(null);
                iniciarGravacao(() => confirmar(escolhido));
              }}
            >
              {gravando ? "Habilitando…" : "Sim, habilitar"}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={gravando}
              onClick={() => setEscolhido("")}
            >
              Não
            </Button>
          </div>
        </div>
      ) : null}
      {erro ? (
        <p role="alert" className="text-conflito-tinta text-sm">
          Nada foi gravado. {erro}
        </p>
      ) : null}
    </div>
  );
}
