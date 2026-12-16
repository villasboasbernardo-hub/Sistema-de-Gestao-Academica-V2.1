/**
 * Escolha entre os valores que o cadastro já usa, com a saída «Outra» (spec 044, itens 12 e 13): outra lista, ou um texto.
 *
 * ⚠️ O segundo controle só existe com «Outra» escolhida, e o nome dele é `<id>_outra`. Quem envia lê os dois por
 *    `valorComOutra`.
 */
import { useState } from "react";

import { CampoObrigatorio, propsDoControle } from "@/components/ciaara/campo-obrigatorio";

import { CampoDeEscolha, CLASSE_DO_CAMPO, type OpcaoDeEscolha } from "./CampoDeEscolha";

export const OUTRA = "__outra__";

/** O valor final do par. «Outra» sem nada escolhido é vazio. */
export function valorComOutra(dados: FormData, id: string): string {
  const escolhido = String(dados.get(id) ?? "");
  return escolhido === OUTRA ? String(dados.get(`${id}_outra`) ?? "").trim() : escolhido;
}

export function EscolhaComOutra({
  id,
  rotulo,
  valor,
  opcoes,
  vazio,
  rotuloDaOutra,
  outras,
  obrigatorio = false,
  aviso,
}: {
  readonly id: string;
  readonly rotulo: string;
  readonly valor: string;
  readonly opcoes: readonly OpcaoDeEscolha[];
  readonly vazio: string;
  readonly rotuloDaOutra: string;
  /** A segunda lista. Sem ela, «Outra» abre um campo de texto. */
  readonly outras?: readonly OpcaoDeEscolha[];
  readonly obrigatorio?: boolean;
  readonly aviso?: (escolhido: string) => string | undefined;
}) {
  const [escolhido, setEscolhido] = useState(valor);
  const idDaOutra = `${id}_outra`;
  return (
    <div className="flex flex-col gap-2">
      <CampoDeEscolha
        id={id}
        rotulo={rotulo}
        valor={valor}
        aoMudar={setEscolhido}
        opcoes={[...opcoes, { valor: OUTRA, rotulo: "Outra" }]}
        vazio={vazio}
        obrigatorio={obrigatorio}
        aviso={aviso?.(escolhido)}
      />
      {escolhido !== OUTRA ? null : outras ? (
        <CampoDeEscolha
          id={idDaOutra}
          rotulo={rotuloDaOutra}
          valor=""
          opcoes={outras}
          vazio="Selecione"
          obrigatorio
        />
      ) : (
        <div className="flex flex-col gap-1">
          <CampoObrigatorio para={idDaOutra} rotulo={rotuloDaOutra} obrigatorio />
          <input
            {...propsDoControle(idDaOutra, true)}
            name={idDaOutra}
            maxLength={200}
            className={CLASSE_DO_CAMPO}
          />
        </div>
      )}
    </div>
  );
}
