/**
 * A aba Calendário — a lista do ano, as ações por linha e as do topo (spec 023, Bloco 8: FR-006 a FR-014).
 *
 * ⚠️ **AS AÇÕES CHEGAM POR PROPRIEDADE** (Princípio XI) e **AS PERMISSÕES TAMBÉM** (`podeCriar`, `podeEditar`): sem
 *    a permissão, o botão não é desenhado — e o banco recusaria de qualquer forma.
 * ⚠️ **A PARADA DE UMA TURMA É DE QUEM LANÇA ATIVIDADE** (spec 040, item 3): `podePararTurma` e `podeDesfazerDaTurma`. Com
 *    elas e sem as do calendário (Operador e Ajudante), a pessoa vê tudo e grava só nas turmas que alcança.
 * ⚠️ **A LICENÇA DE TODAS AS TURMAS** (spec 044, item 2) é também de Operador e Ajudante: `podePararTodas` e
 *    `podeDesfazerDeTodas`. O feriado e a linha de turmas escolhidas continuam de quem edita o calendário.
 * ⚠️ **SEM *DESFAZER* ONDE O SERVIDOR RECUSARIA** (TC-020, TC-021): turma arquivada e semana do DSA publicada.
 * ⚠️ **A RESPOSTA DE TODA AÇÃO FICA ACIMA DA LISTA** (FR-014): a linha que muda de situação não leva a mensagem com
 *    ela (a lição do `AvisoDaLista`, spec 011).
 * ⚠️ **DESATIVAR, REATIVAR E DESFAZER PEDEM CONFIRMAÇÃO; NADA É APAGADO** (regra 4). O reativar de dia inteiro diz
 *    quantos lançamentos já há no dia (D-11).
 * ⚠️ **"INATIVAR" VIROU "DESATIVAR"** (RT-2 do Bloco 10, spec 025, D-17): o verbo é o do resto do sistema; a situação
 *    gravada continua `inativo`, e a coluna diz *Inativo*.
 * ⚠️ **O EXCLUIR DA LINHA É LÓGICO E NUNCA BLOQUEADO** (D-COR-7, spec 027 — substitui aqui a D-COR-6): só o Admin o
 *    vê; ele abre o alerta com o impacto calculado na hora (`ExcluirDoCalendario`) e marca a linha inativa e excluída,
 *    que some da lista. O Encarregado continua com *Editar* e *Desativar/Reativar*. A parada de parte do dia não tem
 *    *Excluir*: ela se desfaz (D-14 da spec 025; D-10 da spec 027).
 */
"use client";

import { useRouter } from "next/navigation";
import * as React from "react";

import { BotaoDeIcone } from "@/components/ciaara/botao-de-icone";
import { DialogoConfirmacao } from "@/components/ciaara/dialogo-confirmacao";
import { EstadoVazio } from "@/components/ciaara/EstadoVazio";
import {
  ehLicencaDeTodas,
  ofereceDesfazerParada,
  rotuloDeDesfazerParada,
} from "@/lib/dominio/calendario";
import type { ResumoDoImpacto } from "@/lib/dominio/exclusao-no-calendario";
import { dataParaLeitura } from "@/lib/formato/data";

import type { DadosDoCalendario, LinhaDoCalendario } from "./calendario";
import { DialogoDaLinha, ROTULO_DO_IMPACTO } from "./DialogoDaLinha";
import { ExcluirDoCalendario } from "./ExcluirDoCalendario";
import { PararDiaDoCalendario } from "./PararDiaDoCalendario";

type RespostaDoCalendario =
  { readonly ok: true; readonly mensagem: string } | { readonly ok: false; readonly erro: string };
type RespostaSimples =
  | { readonly ok: true }
  | {
      readonly ok: false;
      readonly erro: string;
      readonly lancamentosNoDia?: number;
      readonly paradasNoDia?: readonly string[];
    };

function consequenciaDeReativar(l: LinhaDoCalendario): string {
  const base =
    l.impacto === "dia_inteiro"
      ? l.turmas.length > 0
        ? "O dia volta a recusar aula nova nas turmas escolhidas."
        : "O dia volta a recusar aula nova em todas as turmas."
      : "A linha volta a valer no calendário.";
  return l.impacto === "dia_inteiro" && l.lancamentosNoDia > 0
    ? `${base} Há ${l.lancamentosNoDia} lançamento${l.lancamentosNoDia === 1 ? "" : "s"} neste dia; ele${l.lancamentosNoDia === 1 ? " fica" : "s ficam"}.`
    : base;
}

function consequenciaDeDesativar(l: LinhaDoCalendario): string {
  return l.impacto === "dia_inteiro"
    ? l.turmas.length > 0
      ? "Isso libera o dia nas turmas escolhidas. A linha fica desativada — nada é apagado."
      : "Isso libera o dia em todas as turmas. A linha fica desativada — nada é apagado."
    : "A linha deixa de valer no calendário. Ela fica desativada — nada é apagado.";
}

function consequenciaDeDesfazer(l: LinhaDoCalendario): string {
  const oQue = l.impacto === "dia_inteiro" ? "o dia" : "esses tempos";
  const onde = l.turmaId === null ? "em todas as turmas" : `na turma ${l.abrangencia}`;
  return `Isso libera ${oQue} ${onde}. A licença fica inativa — nada é apagado.`;
}

export function PainelDoCalendario({
  ano,
  hoje,
  dados,
  podeCriar,
  podeEditar,
  podePararTurma = false,
  podeDesfazerDaTurma = false,
  podePararTodas = podeCriar,
  podeDesfazerDeTodas = false,
  gravar,
  mudarSituacao,
  pararDia,
  desfazerParada,
  podeExcluir = false,
  lerImpacto,
  excluir,
}: {
  readonly ano: number;
  /** AAAA-MM-DD — o dia em que o *Parar dia* abre, quando é do ano mostrado. */
  readonly hoje: string;
  readonly dados: DadosDoCalendario;
  readonly podeCriar: boolean;
  readonly podeEditar: boolean;
  readonly podePararTurma?: boolean;
  readonly podeDesfazerDaTurma?: boolean;
  readonly podePararTodas?: boolean;
  readonly podeDesfazerDeTodas?: boolean;
  readonly gravar: (entrada: unknown) => Promise<RespostaDoCalendario>;
  readonly mudarSituacao: (entrada: unknown) => Promise<RespostaDoCalendario>;
  readonly pararDia: (entrada: unknown) => Promise<RespostaSimples>;
  readonly desfazerParada: (entrada: unknown) => Promise<RespostaSimples>;
  /** Só o Admin exclui (D-COR-7, FR-004). */
  readonly podeExcluir?: boolean;
  readonly lerImpacto?: (
    entrada: unknown,
  ) => Promise<
    | { readonly ok: true; readonly resumo: ResumoDoImpacto }
    | { readonly ok: false; readonly erro: string }
  >;
  readonly excluir?: (entrada: unknown) => Promise<RespostaDoCalendario>;
}) {
  const router = useRouter();
  const [resposta, setResposta] = React.useState<{ texto: string; falha: boolean } | null>(null);
  const [gravando, iniciar] = React.useTransition();

  const ativasPorData = React.useMemo(() => {
    const conta: Record<string, number> = {};
    for (const l of dados.linhas) {
      if (l.origem === "feriado" && l.situacao === "ativo" && l.impacto === "dia_inteiro") {
        conta[l.data] = (conta[l.data] ?? 0) + 1;
      }
    }
    return conta;
  }, [dados.linhas]);

  /** Quem não edita o calendário desfaz só a licença ativa de todas as turmas, com o tipo gravado. */
  const desfazDeTodas = (l: LinhaDoCalendario) =>
    podeDesfazerDeTodas &&
    l.situacao === "ativo" &&
    l.impacto !== "informativo" &&
    (l.origem === "parada" || (l.tipoId !== null && l.impacto === "dia_inteiro")) &&
    ehLicencaDeTodas({ tipo: l.tipoSigla, turmasEscolhidas: l.turmas.length });

  const responder = (texto: string, falha = false) => setResposta({ texto, falha });

  const situacao = (l: LinhaDoCalendario, nova: "ativo" | "inativo") =>
    iniciar(async () => {
      const r = await mudarSituacao({ id: l.id, situacao: nova });
      responder(r.ok ? r.mensagem : r.erro, !r.ok);
      if (r.ok) router.refresh();
    });

  const desfazer = (l: LinhaDoCalendario) =>
    iniciar(async () => {
      const r = await desfazerParada({
        turmaId: l.turmaId,
        destino: l.destino,
        codigo: l.codigo,
      });
      responder(
        r.ok
          ? l.impacto === "dia_inteiro"
            ? "Licença desfeita: o dia está liberado."
            : "Licença desfeita: os tempos estão liberados."
          : r.erro,
        !r.ok,
      );
      if (r.ok) router.refresh();
    });

  return (
    <section className="flex flex-col gap-3" data-slot="calendario">
      <div className="flex flex-wrap items-center justify-end gap-2">
        {podeCriar ? (
          <DialogoDaLinha
            ano={ano}
            tipos={dados.tipos}
            turmas={dados.turmas}
            ativasPorData={ativasPorData}
            gravar={gravar}
            aoGravar={(m) => responder(m)}
          />
        ) : null}
        {podePararTodas || podePararTurma ? (
          <PararDiaDoCalendario
            ano={ano}
            hoje={hoje}
            tipos={podeCriar ? dados.tipos : dados.tipos.filter((t) => t.sigla !== "FR")}
            tiposDaTurma={dados.tiposDaTurma}
            turmas={podePararTurma ? dados.turmas : []}
            podeTodas={podePararTodas}
            todasPorPadrao={podeCriar}
            pararDia={pararDia}
            aoGravar={(m) => responder(m)}
          />
        ) : null}
      </div>

      {resposta ? (
        <p
          role={resposta.falha ? "alert" : "status"}
          className={resposta.falha ? "text-conflito-tinta text-sm" : "text-texto text-sm"}
          data-slot="resposta-do-calendario"
        >
          {resposta.texto}
        </p>
      ) : null}
      {dados.erro ? (
        <p role="alert" className="text-conflito-tinta text-sm">
          {dados.erro}
        </p>
      ) : null}

      {dados.linhas.length === 0 ? (
        <EstadoVazio
          motivo="sem-dado"
          titulo={`Nada no calendário de ${ano}`}
          detalhe={
            podeCriar
              ? "Cadastre os feriados e as licenças do ano pelo botão acima."
              : "Nenhum feriado ou licença neste ano."
          }
        />
      ) : (
        /* ⚠️ `relative` (TC-024): o «Ações» só do leitor de tela é `absolute`; sem âncora aqui, ele alargava a PÁGINA. */
        <div className="relative overflow-x-auto">
          <table className="text-texto w-full text-sm" data-slot="tabela-do-calendario">
            <thead className="text-texto-suave text-left text-xs">
              <tr className="border-borda border-b">
                <th className="py-1 pr-3 font-medium">Data</th>
                <th className="py-1 pr-3 font-medium">Nome</th>
                <th className="py-1 pr-3 font-medium">Tipo</th>
                <th className="py-1 pr-3 font-medium">Abrangência</th>
                <th className="py-1 pr-3 font-medium">Impacto</th>
                <th className="py-1 pr-3 font-medium">Situação</th>
                <th className="py-1 font-medium">
                  <span className="sr-only">Ações</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {dados.linhas.map((l) => (
                <tr
                  key={`${l.origem}-${l.codigo}`}
                  className={
                    l.situacao === "ativo"
                      ? "border-borda border-b"
                      : "border-borda text-texto-suave border-b"
                  }
                  data-linha={l.codigo}
                  data-situacao={l.situacao}
                >
                  <td className="py-1 pr-3 tabular-nums">{dataParaLeitura(l.data)}</td>
                  <td className="py-1 pr-3">{l.nome}</td>
                  <td className="py-1 pr-3">{l.tipoRotulo}</td>
                  <td className="py-1 pr-3" data-slot="abrangencia">
                    {l.abrangencia}
                  </td>
                  <td className="py-1 pr-3">
                    {l.origem === "parada" && l.tempos
                      ? `Licença de parte do dia (${l.tempos.inicio === l.tempos.fim ? `tempo ${l.tempos.inicio}` : `tempos ${l.tempos.inicio} a ${l.tempos.fim}`})`
                      : ROTULO_DO_IMPACTO[l.impacto]}
                  </td>
                  <td className="py-1 pr-3">{l.situacao === "ativo" ? "Ativo" : "Inativo"}</td>
                  <td className="py-1">
                    {podeEditar || podeExcluir || podeDesfazerDaTurma || podeDesfazerDeTodas ? (
                      <span className="flex justify-end gap-1">
                        {l.origem === "feriado" && podeEditar ? (
                          <>
                            <DialogoDaLinha
                              linha={l}
                              ano={ano}
                              tipos={dados.tipos}
                              turmas={dados.turmas}
                              ativasPorData={ativasPorData}
                              gravar={gravar}
                              aoGravar={(m) => responder(m)}
                            />
                            {l.situacao === "ativo" ? (
                              <DialogoConfirmacao
                                titulo={`Desativar «${l.nome}» (${dataParaLeitura(l.data)})?`}
                                consequencia={consequenciaDeDesativar(l)}
                                rotuloConfirmar="Desativar"
                                aoConfirmar={() => situacao(l, "inativo")}
                              >
                                <BotaoDeIcone
                                  acao="desativar"
                                  rotulo={`Desativar ${l.nome}`}
                                  variante="fantasma"
                                  className="size-7"
                                  disabled={gravando}
                                  data-slot="desativar-linha"
                                />
                              </DialogoConfirmacao>
                            ) : (
                              <DialogoConfirmacao
                                titulo={`Reativar «${l.nome}» (${dataParaLeitura(l.data)})?`}
                                consequencia={consequenciaDeReativar(l)}
                                rotuloConfirmar="Reativar"
                                aoConfirmar={() => situacao(l, "ativo")}
                              >
                                <BotaoDeIcone
                                  acao="reativar"
                                  rotulo={`Reativar ${l.nome}`}
                                  variante="fantasma"
                                  className="size-7"
                                  disabled={gravando}
                                  data-slot="reativar-linha"
                                />
                              </DialogoConfirmacao>
                            )}
                          </>
                        ) : (
                            l.origem === "feriado"
                              ? !desfazDeTodas(l)
                              : !ofereceDesfazerParada(l, {
                                  deTodas: podeEditar || desfazDeTodas(l),
                                  daTurma: podeDesfazerDaTurma,
                                })
                          ) ? null : (
                          <DialogoConfirmacao
                            titulo={`Desfazer a licença de ${dataParaLeitura(l.data)}?`}
                            consequencia={consequenciaDeDesfazer(l)}
                            rotuloConfirmar="Desfazer"
                            aoConfirmar={() => desfazer(l)}
                          >
                            <BotaoDeIcone
                              acao="desfazer"
                              rotulo={rotuloDeDesfazerParada({
                                data: dataParaLeitura(l.data),
                                tempos: l.tempos,
                                turma: l.turmaId === null ? null : l.abrangencia,
                              })}
                              variante="fantasma"
                              className="size-7"
                              disabled={gravando}
                              data-slot={
                                l.turmaId === null
                                  ? "desfazer-parada-global"
                                  : "desfazer-parada-da-turma"
                              }
                            />
                          </DialogoConfirmacao>
                        )}
                        {l.origem === "feriado" && podeExcluir && lerImpacto && excluir ? (
                          <ExcluirDoCalendario
                            id={l.id}
                            rotulo={`Excluir ${l.nome} (${dataParaLeitura(l.data)})`}
                            titulo={`Excluir «${l.nome}» (${dataParaLeitura(l.data)})?`}
                            lerImpacto={lerImpacto}
                            excluir={excluir}
                            aoRecusar={(e) => responder(e, true)}
                            aoConcluir={(m) => responder(m)}
                          />
                        ) : null}
                      </span>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
