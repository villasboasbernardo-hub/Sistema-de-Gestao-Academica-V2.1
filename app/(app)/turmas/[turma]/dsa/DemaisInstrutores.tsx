/**
 * Bloco 22 (spec 038, TC-036) — os **demais instrutores** da avaliação e da atividade: o seletor do cadastro (o
 * canônico, `RN-ANT-01`) **e** o «outro (nome livre)», no lugar do texto livre sozinho.
 *
 * > *"TC-036: seletor com instrutores cadastrados + opção 'outro (nome livre)'."* — Bernardo Villas Boas, 13/12/2026
 *
 * ⚠️ **FOLHA DE CLIENTE, DECLARADA.** Escolher, escrever e retirar é interação.
 * ⚠️ **O SELETOR É O CANÔNICO** (`SeletorInstrutor`): nenhum elemento de escolha nativo aqui — a guarda `SC-002`
 *    reprovaria. O escolhido entra pelo nome como sai no papel (`nomeParaDsa`); a regra da lista é de
 *    `lib/dominio/dsa/demais-instrutores.ts`.
 * ⚠️ **O CAMPO LIVRE MANTÉM O `id` DE SEMPRE** (`dsa-outros-instrutores`): o que ficou escrito nele vai junto na
 *    gravação, então quem escreve e lança direto não perde o nome.
 */
"use client";

import * as React from "react";

import { BotaoDeIcone } from "@/components/ciaara/botao-de-icone";
import { SeletorInstrutor } from "@/components/ciaara/seletor-instrutor";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { EscalaDeAntiguidade } from "@/lib/dominio/antiguidade";
import { MAXIMO_DE_DEMAIS, acrescentarDemais } from "@/lib/dominio/dsa/demais-instrutores";
import { vazioDaListaDeInstrutores } from "@/lib/dominio/dsa/instrutores-da-aula";
import { nomeParaDsa, type InstrutorParaExibir } from "@/lib/dominio/nome-instrutor";

export function DemaisInstrutores({
  instrutores,
  escala,
  podeLerInstrutores,
  escolhidos,
  aoMudarEscolhidos,
  livre,
  aoMudarLivre,
}: {
  /** O cadastro ativo (o mesmo do «Responsável»). */
  readonly instrutores: readonly InstrutorParaExibir[];
  readonly escala: EscalaDeAntiguidade;
  readonly podeLerInstrutores: boolean;
  readonly escolhidos: readonly string[];
  readonly aoMudarEscolhidos: (nomes: string[]) => void;
  readonly livre: string;
  readonly aoMudarLivre: (texto: string) => void;
}) {
  const cheio = escolhidos.length >= MAXIMO_DE_DEMAIS;
  const oferecidos = instrutores.filter((i) => !escolhidos.includes(nomeParaDsa(i)));

  function acrescentarDoCadastro(id: string): void {
    const i = instrutores.find((x) => x.id === id);
    if (i !== undefined) aoMudarEscolhidos(acrescentarDemais(escolhidos, nomeParaDsa(i)));
  }

  function acrescentarLivre(): void {
    const juntos = livre
      .split("/")
      .reduce((lista, nome) => acrescentarDemais(lista, nome), [...escolhidos]);
    aoMudarEscolhidos(juntos);
    aoMudarLivre("");
  }

  return (
    <div className="flex flex-col gap-1" data-slot="demais-instrutores">
      <span className="text-texto text-sm font-medium" id="dsa-demais-rotulo">
        Demais instrutores (opcional)
      </span>
      {escolhidos.length > 0 ? (
        <ul className="flex flex-wrap gap-1" aria-labelledby="dsa-demais-rotulo">
          {escolhidos.map((nome) => (
            <li
              key={nome}
              data-slot="demais-instrutor"
              className="border-borda bg-superficie-2 flex items-center gap-1 rounded border py-0.5 pr-0.5 pl-2 text-xs"
            >
              {nome}
              <BotaoDeIcone
                acao="retirar"
                rotulo={`Retirar ${nome}`}
                variante="fantasma"
                onClick={() => aoMudarEscolhidos(escolhidos.filter((e) => e !== nome))}
              />
            </li>
          ))}
        </ul>
      ) : null}
      {cheio ? (
        <p className="text-texto-suave text-xs">No máximo {MAXIMO_DE_DEMAIS} nomes.</p>
      ) : (
        <>
          <SeletorInstrutor
            instrutores={oferecidos}
            escala={escala}
            valor=""
            aoMudar={acrescentarDoCadastro}
            rotulo="Acrescentar instrutor do cadastro"
            vazio={vazioDaListaDeInstrutores(podeLerInstrutores, "sem-cadastro")}
          />
          <Label htmlFor="dsa-outros-instrutores" className="text-texto-suave text-xs font-normal">
            Outro (nome livre)
          </Label>
          <div className="flex gap-2">
            <Input
              id="dsa-outros-instrutores"
              value={livre}
              onChange={(e) => aoMudarLivre(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  acrescentarLivre();
                }
              }}
              placeholder="1ºTen B. / SO C."
              maxLength={120}
            />
            <BotaoDeIcone
              type="button"
              acao="acrescentar"
              rotulo="Acrescentar o nome livre"
              indisponivel={livre.trim() === "" ? "Digite o nome para acrescentar" : null}
              onClick={acrescentarLivre}
              data-slot="acrescentar-nome-livre"
            />
          </div>
        </>
      )}
    </div>
  );
}
