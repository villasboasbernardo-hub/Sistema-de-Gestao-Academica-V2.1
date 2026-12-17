/**
 * A edição completa do previsto (emenda de 08/12/2026, spec 035, US10) — folha de cliente que envolve a grade: a barra da
 * grade (incluir linha, semana especial, excluir o cronograma) e a barra da LINHA escolhida (clique no rótulo): editar
 * (instrutor — que é a designação da ficha da turma —, rótulo, CH), dividir em subitens / juntar de volta, retirar. A célula da semana continua editável direto na
 * grade, inclusive TR, AD, LP e FE.
 *
 * ⚠️ TOTAIS, SITUAÇÃO E META SEGUEM CALCULADOS (C-14) — esta folha só grava linhas e células; tudo passa pela trilha imutável.
 * ⚠️ «EXCLUIR O CRONOGRAMA» É EXCLUSÃO LÓGICA (regra 4): as linhas e as células ficam inativas, com a trilha.
 */
"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

import { BarraDeAcoes } from "@/components/ciaara/barra-de-acoes";
import { BotaoDeIcone } from "@/components/ciaara/botao-de-icone";
import { DialogoConfirmacao } from "@/components/ciaara/dialogo-confirmacao";
import { DialogoDeFormulario } from "@/components/ciaara/dialogo-de-formulario";
import {
  excluirCronograma,
  juntarSubitens,
  mudarSituacaoDaLinha,
  type RespostaDoCronograma,
} from "@/lib/acoes/cronograma";
import type { EscalaDeAntiguidade } from "@/lib/dominio/antiguidade";
import type { MudancaDePeriodo } from "@/lib/dominio/cronograma/periodos";
import type { CelulaDoPrevisto, LinhaDoPrevisto } from "@/lib/dominio/cronograma/tipos";

import { AvisoDosPeriodos } from "./AvisoDosPeriodos";
import type { Modo } from "./consulta";
import { FormularioDaDivisao, FormularioDaLinha, type InstrutorDoEditor } from "./DialogoDaLinha";
import { FormularioDaNovaLinha } from "./DialogoDaNovaLinha";
import { FormularioDaSemanaEspecial, type SemanaEspecialMarcada } from "./DialogoDaSemanaEspecial";
import { GradeDoCronograma } from "./GradeDoCronograma";
import type { GradeParaTela } from "./grade-para-tela";

type Props = {
  readonly turmaId: string;
  readonly turmaCodigo: string;
  readonly grade: GradeParaTela;
  readonly modo: Modo;
  readonly rotulo: string;
  readonly linhas: readonly LinhaDoPrevisto[];
  readonly celulas: readonly CelulaDoPrevisto[];
  readonly meta: Readonly<Record<string, number | null>>;
  readonly instrutorDaLinha: Readonly<Record<string, string | null>>;
  readonly gravarCelula: (entrada: {
    turmaId: string;
    linhaId: string;
    semana: string;
    ta: number | null;
  }) => Promise<RespostaDoCronograma>;
  readonly instrutores: readonly InstrutorDoEditor[];
  /** `disciplinaId` → os habilitados nela — a lista que a ficha da turma oferece (D-E11). */
  readonly habilitados: Readonly<Record<string, readonly string[]>>;
  readonly escala: EscalaDeAntiguidade;
  /** Spec 042: as disciplinas cujo período na página da turma não bate com as semanas daqui. */
  readonly divergentes: readonly MudancaDePeriodo[];
  /** E as que têm período lá e nenhuma semana realçada aqui. */
  readonly semSemanas: readonly string[];
};

export function EditorDoPrevisto(props: Props) {
  const router = useRouter();
  const [escolhida, definirEscolhida] = React.useState<string | null>(null);
  const [aviso, definirAviso] = React.useState<{ tipo: "ok" | "erro"; texto: string } | null>(null);
  const [ocupado, iniciar] = React.useTransition();

  const linha = props.linhas.find((l) => l.id === escolhida) ?? null;
  const temSubitens = linha !== null && props.linhas.some((l) => l.linhaMaeId === linha.id);
  const disciplinaDaLinha =
    linha === null
      ? null
      : (linha.disciplinaId ??
        props.linhas.find((l) => l.id === linha.linhaMaeId)?.disciplinaId ??
        null);
  const marcadas: SemanaEspecialMarcada[] = props.linhas
    .filter((l) => l.tipo === "semana_especial")
    .map((l) => ({
      linhaId: l.id,
      rotulo: l.rotulo,
      contaNaNumeracao: l.contaNaNumeracao,
      semanas: props.celulas.filter((c) => c.linhaId === l.id).map((c) => c.semana),
    }));

  const depois = (r: RespostaDoCronograma) => {
    definirAviso(r.ok ? { tipo: "ok", texto: r.mensagem } : { tipo: "erro", texto: r.erro });
    if (r.ok) router.refresh();
  };
  const executar = (acao: () => Promise<RespostaDoCronograma>, limpar = false) =>
    iniciar(async () => {
      const r = await acao();
      if (r.ok && limpar) definirEscolhida(null);
      depois(r);
    });
  const comum = {
    turmaId: props.turmaId,
    instrutores: props.instrutores,
    habilitados: props.habilitados,
    escala: props.escala,
    aoGravar: depois,
  };

  return (
    <div className="flex flex-col gap-2" data-slot="editor-do-previsto">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-texto-suave text-xs">
          Clique numa célula para mudar o TA — Tab grava e vai à seguinte, Enter à de baixo, Esc
          fecha; clique no nome de uma linha para editá-la.
        </p>
        <BarraDeAcoes rotulo="Edição do cronograma">
          <DialogoDeFormulario
            titulo="Incluir linha no cronograma"
            slot="dialogo-da-nova-linha"
            gatilho={
              <BotaoDeIcone acao="acrescentar" rotulo="Incluir linha" data-slot="incluir-linha" />
            }
          >
            {(fechar) => (
              <FormularioDaNovaLinha
                cronogramaDe={props.turmaId}
                fechar={fechar}
                aoGravar={depois}
              />
            )}
          </DialogoDeFormulario>
          <DialogoDeFormulario
            titulo="Semanas especiais"
            slot="dialogo-da-semana-especial"
            gatilho={
              <BotaoDeIcone
                acao="semana-especial"
                rotulo="Marcar ou desmarcar semana especial"
                data-slot="semana-especial"
              />
            }
          >
            {(fechar) => (
              <FormularioDaSemanaEspecial
                cronogramaDe={props.turmaId}
                semanas={props.grade.semanas}
                marcadas={marcadas}
                fechar={fechar}
                aoGravar={depois}
              />
            )}
          </DialogoDeFormulario>
          <DialogoConfirmacao
            titulo={`Excluir o cronograma da ${props.turmaCodigo}?`}
            consequencia="Todas as linhas e células do previsto saem da tela (ficam inativas no histórico). O executado do DSA não muda. Depois, o cronograma pode ser criado de novo."
            rotuloConfirmar="Excluir o cronograma"
            aoConfirmar={() => executar(() => excluirCronograma({ turmaId: props.turmaId }), true)}
          >
            <BotaoDeIcone
              acao="excluir"
              rotulo="Excluir o cronograma"
              variante="destrutivo"
              data-slot="excluir-cronograma"
            />
          </DialogoConfirmacao>
        </BarraDeAcoes>
      </div>

      <AvisoDosPeriodos
        turmaId={props.turmaId}
        divergentes={props.divergentes}
        semSemanas={props.semSemanas}
        ocupado={ocupado}
        executar={executar}
      />

      {linha ? (
        <div
          className="border-borda bg-superficie-2 flex flex-wrap items-center gap-2 rounded-md border p-2 text-sm"
          data-slot="barra-da-linha"
        >
          <span className="text-texto font-medium">{linha.rotulo}</span>
          <span className="text-texto-suave">
            {props.instrutorDaLinha[linha.id] ??
              (linha.tipo === "disciplina" || linha.tipo === "subitem" ? "a definir" : "")}
          </span>
          <span className="ml-auto inline-flex gap-1">
            <DialogoDeFormulario
              titulo={`Editar «${linha.rotulo}»`}
              slot="dialogo-da-linha"
              gatilho={
                <BotaoDeIcone acao="editar" rotulo="Editar a linha" data-slot="editar-linha" />
              }
            >
              {(fechar) => (
                <FormularioDaLinha
                  linha={linha}
                  disciplinaId={disciplinaDaLinha}
                  temSubitens={temSubitens}
                  fechar={fechar}
                  {...comum}
                />
              )}
            </DialogoDeFormulario>
            {linha.tipo === "disciplina" && !temSubitens ? (
              <DialogoDeFormulario
                titulo={`Dividir «${linha.rotulo}» em subitens`}
                largo
                slot="dialogo-da-divisao"
                gatilho={
                  <BotaoDeIcone
                    acao="dividir"
                    rotulo="Dividir em subitens"
                    data-slot="dividir-linha"
                  />
                }
              >
                {(fechar) => <FormularioDaDivisao linha={linha} fechar={fechar} {...comum} />}
              </DialogoDeFormulario>
            ) : null}
            {linha.tipo === "disciplina" && temSubitens ? (
              <DialogoConfirmacao
                titulo={`Juntar os subitens de «${linha.rotulo}»?`}
                consequencia="A carga de cada semana dos subitens volta somada para a disciplina, e os subitens saem (ficam inativos no histórico)."
                rotuloConfirmar="Juntar"
                aoConfirmar={() =>
                  executar(() => juntarSubitens({ turmaId: props.turmaId, linhaId: linha.id }))
                }
              >
                <BotaoDeIcone
                  acao="juntar"
                  rotulo="Juntar os subitens"
                  data-slot="juntar-subitens"
                />
              </DialogoConfirmacao>
            ) : null}
            <DialogoConfirmacao
              titulo={`Retirar «${linha.rotulo}» do cronograma?`}
              consequencia="A linha, a carga dela e os subitens saem da grade (ficam inativos no histórico)."
              rotuloConfirmar="Retirar"
              aoConfirmar={() =>
                executar(
                  () =>
                    mudarSituacaoDaLinha({
                      turmaId: props.turmaId,
                      linhaId: linha.id,
                      status: "inativo",
                    }),
                  true,
                )
              }
            >
              <BotaoDeIcone
                acao="retirar"
                rotulo="Retirar a linha"
                ocupado={ocupado}
                data-slot="retirar-linha"
              />
            </DialogoConfirmacao>
            <BotaoDeIcone
              acao="fechar"
              rotulo="Fechar a barra da linha"
              variante="fantasma"
              onClick={() => definirEscolhida(null)}
            />
          </span>
        </div>
      ) : null}

      {aviso ? (
        <p
          role={aviso.tipo === "erro" ? "alert" : "status"}
          className={
            aviso.tipo === "erro" ? "text-conflito-tinta text-sm" : "text-executado-tinta text-sm"
          }
          data-slot="aviso-do-editor"
        >
          {aviso.texto}
        </p>
      ) : null}

      <GradeDoCronograma
        grade={props.grade}
        modo={props.modo}
        rotulo={props.rotulo}
        linhaEscolhida={escolhida}
        aoEscolherLinha={(chave) => definirEscolhida(chave === escolhida ? null : chave)}
        edicao={{
          turmaId: props.turmaId,
          linhas: props.linhas,
          celulas: props.celulas,
          meta: props.meta,
          instrutorDaLinha: props.instrutorDaLinha,
          gravar: props.gravarCelula,
        }}
      />
    </div>
  );
}
