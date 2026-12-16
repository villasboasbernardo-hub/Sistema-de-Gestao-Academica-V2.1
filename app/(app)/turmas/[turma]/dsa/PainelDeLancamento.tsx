/**
 * O painel que junta a grade ao formulário e às ações do bloco (`RF-DSA-04`, `RF-DSA-07`, `Q-7`,
 * `Q-12` · spec 013, PR 2 e PR 4).
 *
 * ⚠️ **FOLHA DE CLIENTE, DECLARADA.** Ele guarda **só** o que está escolhido — célula livre ou
 * fato — , estado efêmero de tela que o guia manda deixar fora da URL: a célula selecionada não é
 * recorte compartilhável, e pô-la no endereço faria um link abrir um formulário.
 *
 * ⚠️ **A GRADE CONTINUA RECEBENDO A `Semana` PRONTA.** Este painel não lê banco e não calcula nada:
 * a página montou a semana no servidor e passou por propriedade. O que ele acrescenta é o clique.
 *
 * ⚠️ **AS CINCO AÇÕES CHEGAM POR PROPRIEDADE**, nunca por `import` de `@/lib/acoes/` — é a
 * proibição do Princípio XI, que as guardas de fronteira impõem.
 *
 * ⚠️ **ARRASTAR E O TECLADO CHEGAM À MESMA `mover`** (`RF-DSA-07`): o arrastar passa pela grade e o
 * teclado pelo painel de ações, e os dois chamam a **mesma** Server Action. Dois caminhos de
 * gravação seriam duas conferências de calendário, de etapa e de teto, e uma delas esqueceria alguma
 * (até 27/10/2026 o exemplo era o teto de TFM, que recusava; a emenda da `RN-DIST-03` (a), spec 029,
 * o tirou — o argumento do caminho único não mudou).
 *
 * ⚠️ **O EDITOR E O FORMULÁRIO ABREM NUM DIÁLOGO, e é ESTA a correção do item 2 de 08/10/2026**
 * *(«não consigo editar o total de TA de uma disciplina no dia»)*. Medido pela tela: a edição GRAVAVA
 * — o banco ficava certo —, mas o painel era desenhado ABAIXO da grade inteira, e na grade do modelo
 * v4 (nove tempos, cartões de várias linhas) ele abria fora da área visível: quem clicava num cartão
 * do alto não via nada acontecer. ⚠️ **O teste não via porque o Playwright rola sozinho** até o
 * elemento antes de agir; o caso novo confere `toBeInViewport`. Num diálogo o painel aparece onde a
 * pessoa está, e ao fechar o cartão atualizado está no mesmo lugar em que ela clicou.
 */
"use client";

import type { HabilitacaoAtiva } from "@/lib/dominio/dsa/instrutores-da-aula";
import * as React from "react";

import type { TipoOferecido } from "./leitura";

import { GradeDsa } from "@/components/ciaara/grade-dsa";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { EscalaDeAntiguidade } from "@/lib/dominio/antiguidade";
import type { OpcoesDaAtividade } from "@/lib/dominio/atividades/lancamento-de-atividade";
import type { Semana } from "@/lib/dominio/dsa/grade";
import type { GradeDoPapel } from "@/lib/dominio/dsa/grade-do-papel";
import type { InstrumentoOferecido } from "@/lib/dominio/dsa/instrumento-da-prova";
import type {
  AtribuicaoPorDisciplina,
  AtribuicaoPorUnidade,
} from "@/lib/dominio/dsa/pre-preenchimento";
import { avisoDeDiaParado } from "@/lib/dominio/dsa/dia-bloqueado";
import { temposParaEscolher } from "@/lib/dominio/dsa/tempos-do-dia";
import type { InstrutorParaExibir } from "@/lib/dominio/nome-instrutor";
import { dataComDiaDaSemana } from "@/lib/formato/data";

import { AcoesDoBloco, type FatoEscolhido } from "./AcoesDoBloco";
import type { AutoriaDaSemana } from "./autoria";
import { AutoriaNoCartao } from "./AutoriaNoCartao";
import { FormularioDeParada, type ParadasDoDsa } from "./FormularioDeParada";
import { CLASSE_DO_CARTAO } from "./PecasDoCartao";
import {
  FormularioDeLancamento,
  type AvaliacaoOferecida,
  type ItemDoCurriculoOferecido,
  type DisciplinaOferecida,
  type ResultadoDaAcao,
  type UnidadeOferecida,
} from "./FormularioDeLancamento";

export type ResultadoDoEstudoIndividual =
  | {
      readonly ok: true;
      readonly criados: number;
      readonly pulados: readonly string[];
      readonly alertaDoPeriodo: string | null;
    }
  | { readonly ok: false; readonly mensagem: string };

export type PainelDeLancamentoProps = {
  readonly semana: Semana;
  /**
   * Bloco 22 (spec 038, TC-033): quem lançou e quem alterou cada lançamento — o cartão diz. Ausente, o cartão não fala de
   * autoria. ⚠️ É ela que abre o cartão também para quem só lê (Admin sem semana aberta, Chefe): ali ele só mostra.
   */
  readonly autoria?: AutoriaDaSemana;
  /** A grade do modelo v4 — a MESMA montagem do `/print/dsa` (`montarDocumentoDoDsa`). */
  readonly grade: GradeDoPapel | null;
  /** As disciplinas do quadro de CH, para o nome no título do cartão. */
  readonly disciplinasDaSemana: readonly { readonly codigo: string; readonly nome: string }[];
  /** O nome de cada disciplina no CARTÃO (spec 017, FR-007) — `documento.nomesNoCartao`. */
  readonly nomesNoCartao?: Readonly<Record<string, string>>;
  readonly turmaId: string;
  readonly cursoId: string;
  readonly salaDaTurma: string | null;
  readonly podeLancar: boolean;
  /** Spec 046: o marcador do cartão ainda fora do salvo (ou, na alteração, do publicado). */
  readonly rotuloDoRascunho: string;
  /**
   * Bloco 21 (spec 037, TC-005): a semana foi lida pela metade — o diálogo abre, diz por quê e manda recarregar, e
   * NÃO grava: as listas do formulário (disciplinas, unidades, tempos) podem estar vazias por falha, não por ausência.
   */
  readonly leituraIncompleta?: string | null;
  readonly unidades: readonly UnidadeOferecida[];
  /** As atribuições da turma, em antiguidade — a sugestão de instrutor do formulário (FR-012.2). */
  readonly atribuicoesPorUe?: readonly AtribuicaoPorUnidade[];
  readonly atribuicoesPorDisciplina?: readonly AtribuicaoPorDisciplina[];
  readonly disciplinas: readonly DisciplinaOferecida[];
  readonly avaliacoesParaVista: readonly AvaliacaoOferecida[];
  readonly avaliacoesDoCurriculo?: readonly ItemDoCurriculoOferecido[];
  readonly instrutores: readonly InstrutorParaExibir[];
  /** RD-1 (Bloco 11): as habilitações ativas — a lista de quem ministra a aula sai daqui, pela disciplina. */
  readonly habilitacoes?: readonly HabilitacaoAtiva[];
  /** O perfil tem `instrutores.ler`? Decidido no servidor: o «você não vê» das listas vazias (FR-006 da spec 029). */
  readonly podeLerInstrutores: boolean;
  readonly escala: EscalaDeAntiguidade;
  readonly tecnicas: readonly string[];
  readonly tiposDeAvaliacao: readonly string[];
  /** A2 (16/10/2026): os instrumentos da prova sem item do currículo — o formulário e o cartão. */
  readonly instrumentos?: readonly InstrumentoOferecido[];
  readonly subtipos: readonly TipoOferecido[];
  /** Bloco 16 (FR-004): os fatos que são Estudo Individual — o cartão deles não pergunta instrutor. */
  readonly idsDeEstudoIndividual?: readonly string[];
  /** Quem tem `atividades_globais.criar` vê a caixa «todas as turmas» (spec 014, FR-014). */
  readonly podeAtividadeGlobal?: boolean;
  /** RA-4 (Bloco 18): as salas do «Local» e o «Cumpre» da atividade — o formulário e o cartão. */
  readonly opcoesDaAtividade?: OpcoesDaAtividade;
  /** Spec 040 (TC-004): a *Licença* do cartão — o mesmo objeto do *Parar dia* da barra. `null` = sem o botão. */
  readonly paradas?: ParadasDoDsa | null;
  readonly lancar: (entrada: unknown) => Promise<ResultadoDaAcao>;
  /** As três do PR 4 — ausentes, a grade fica só de leitura. */
  readonly mover?: (entrada: unknown) => Promise<ResultadoDaAcao>;
  /** O cartão único (ajuste 1 do PR #40): tudo de um lançamento, numa gravação. */
  readonly atualizar?: (entrada: unknown) => Promise<ResultadoDaAcao>;
  readonly excluir?: (entrada: unknown) => Promise<ResultadoDaAcao>;
};

/**
 * Acha o fato na semana, pelo identificador — nas células **e** na faixa "Sem posição".
 *
 * ⚠️ **ELE PROCURA NOS DOIS LUGARES, e a faixa é metade do ponto** (`Q-12`): as 1.566 linhas do ETL
 * estão todas sem TA, então a faixa é onde o histórico mora. Procurar só nas células faria
 * *"posicionar"* não achar nada justamente no caso que a decisão criou.
 */
function fatoDaSemana(
  semana: Semana,
  fatoId: string,
  idsDeEstudoIndividual: ReadonlySet<string>,
): FatoEscolhido | null {
  const ei = idsDeEstudoIndividual.has(fatoId);
  for (const dia of semana.dias) {
    for (const celula of dia.celulas) {
      const bloco = celula.bloco;
      if (bloco && bloco.fatoId === fatoId) {
        return {
          fatoId: bloco.fatoId,
          origem: bloco.origem,
          data: bloco.data,
          taInicial: bloco.taInicial,
          tempos: bloco.tempos,
          disciplina: bloco.disciplina,
          conteudo: bloco.conteudo,
          local: bloco.local,
          tecnica: bloco.tecnica,
          instrutor: bloco.instrutor,
          herdado: bloco.herdado,
          gravado: bloco.gravado,
          semPosicao: false,
          estudoIndividual: ei,
        };
      }
    }
    for (const { fato } of dia.semPosicao) {
      if (fato.fatoId === fatoId) {
        return {
          fatoId: fato.fatoId,
          origem: fato.origem,
          data: fato.data,
          taInicial: fato.taInicial,
          tempos: fato.tempos,
          disciplina: fato.disciplina,
          conteudo: fato.conteudo,
          local: fato.local,
          tecnica: fato.tecnica,
          instrutor: fato.instrutor,
          herdado: fato.herdado,
          gravado: fato.gravado,
          semPosicao: true,
          estudoIndividual: ei,
        };
      }
    }
  }
  return null;
}

export function PainelDeLancamento({
  semana,
  autoria,
  grade,
  disciplinasDaSemana,
  nomesNoCartao,
  turmaId,
  cursoId,
  salaDaTurma,
  podeLancar,
  rotuloDoRascunho,
  leituraIncompleta = null,
  unidades,
  atribuicoesPorUe = [],
  atribuicoesPorDisciplina = [],
  disciplinas,
  avaliacoesParaVista,
  avaliacoesDoCurriculo = [],
  instrutores,
  habilitacoes = [],
  podeLerInstrutores,
  escala,
  tecnicas,
  tiposDeAvaliacao,
  instrumentos = [],
  subtipos,
  idsDeEstudoIndividual = [],
  podeAtividadeGlobal = false,
  opcoesDaAtividade,
  paradas = null,
  lancar,
  mover,
  atualizar,
  excluir,
}: PainelDeLancamentoProps) {
  const [celula, definirCelula] = React.useState<{
    dia: string;
    ta: number;
    /** Spec 040 (TC-004): o cartão mostra a *Licença* no lugar do lançamento. */
    parada?: boolean;
  } | null>(null);
  const [fatoId, definirFato] = React.useState<string | null>(null);
  const [respostaDoArraste, definirRespostaDoArraste] = React.useState<string | null>(null);

  const [respostaDaParada, definirRespostaDaParada] = React.useState<string | null>(null);
  const diaDaCelula = celula === null ? undefined : semana.dias.find((d) => d.data === celula.dia);

  const podeMexer =
    podeLancar && mover !== undefined && atualizar !== undefined && excluir !== undefined;
  const conjuntoDeEi = React.useMemo(() => new Set(idsDeEstudoIndividual), [idsDeEstudoIndividual]);
  const fato = fatoId === null ? null : fatoDaSemana(semana, fatoId, conjuntoDeEi);

  /*
   * ⚠️ **QUEM ABRIU O DIÁLOGO, PARA O FOCO VOLTAR A ELE AO FECHAR** — e a primeira redação dizia que
   * o Radix fazia isso sozinho, e não faz (medido em 08/10/2026 pelo caso de teclado de
   * `dsa-ver.spec.ts`). Sem `DialogTrigger`, o Radix devolve o foco a um gatilho que não existe e ele
   * cai no `body`: quem fechou com `Esc` perdia o lugar na grade, e a seta não andava mais. Os
   * diálogos daqui são abertos pela CÉLULA, então é ela que se lembra.
   */
  const quemAbriu = React.useRef<HTMLElement | null>(null);
  const lembrarQuemAbriu = (): void => {
    quemAbriu.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
  };
  const devolverOFoco = (evento: Event): void => {
    evento.preventDefault();
    const alvo = quemAbriu.current;
    quemAbriu.current = null;
    /* A grade pode ter sido redesenhada depois de gravar: célula que saiu da página não recebe foco. */
    if (alvo?.isConnected) alvo.focus();
  };

  /**
   * O arrastar-e-soltar — **o caminho secundário**, que chega à mesma `mover`.
   *
   * ⚠️ **A RESPOSTA É PUBLICADA ACIMA DA GRADE, e não dentro da célula.** O bloco que se move
   * **sai do lugar** onde a mensagem estaria: é o defeito da spec 011, em que *"a mensagem de
   * sucesso morria com a linha"* e duas conferências seguidas leram a falha como *"não aconteceu
   * nada"*.
   */
  async function moverArrastando(id: string, dia: string, ta: number): Promise<void> {
    if (mover === undefined) return;
    definirRespostaDoArraste(null);
    const resposta = await mover({
      fatoId: id,
      origem: fatoDaSemana(semana, id, conjuntoDeEi)?.origem,
      data: dia,
      taInicial: ta,
    });
    if (!resposta.ok) {
      definirRespostaDoArraste(resposta.mensagem);
      return;
    }
    definirRespostaDoArraste(
      resposta.avisos.length === 0
        ? "Lançamento movido."
        : `Lançamento movido, com aviso: ${resposta.avisos.map((a) => a.texto).join(" ")}`,
    );
  }

  return (
    <div className="flex min-w-0 flex-col gap-3">
      {/* Bloco 21 (TC-014): a frase «Clique num tempo vazio…» saiu — o tempo livre e o cartão dizem o que fazem. */}

      {respostaDoArraste ? (
        <p role="status" className="text-sm text-texto" data-slot="resposta-do-movimento">
          {respostaDoArraste}
        </p>
      ) : null}

      {/* ⚠️ Slot próprio: o da barra (`resposta-da-parada`) pode estar na tela ao mesmo tempo. */}
      {respostaDaParada ? (
        <p role="status" className="text-sm text-texto" data-slot="resposta-da-parada-do-cartao">
          {respostaDaParada}
        </p>
      ) : null}

      <GradeDsa
        semana={semana}
        grade={grade}
        nomesDasDisciplinas={new Map(disciplinasDaSemana.map((d) => [d.codigo, d.nome] as const))}
        {...(nomesNoCartao ? { nomesNoCartao: new Map(Object.entries(nomesNoCartao)) } : {})}
        salaDaTurma={salaDaTurma}
        rotuloDoRascunho={rotuloDoRascunho}
        {...(podeLancar
          ? {
              aoEscolherCelula: (dia: string, ta: number) => {
                lembrarQuemAbriu();
                definirFato(null);
                definirCelula({ dia, ta });
              },
            }
          : {})}
        {...(podeMexer
          ? {
              aoEscolherFato: (id: string) => {
                lembrarQuemAbriu();
                definirCelula(null);
                definirFato(id);
              },
              aoMoverBloco: (id: string, dia: string, ta: number) => {
                void moverArrastando(id, dia, ta);
              },
            }
          : autoria !== undefined
            ? {
                /* Bloco 22 (TC-033): quem só lê abre o cartão para ver quem lançou — sem mover nem editar. */
                aoEscolherFato: (id: string) => {
                  lembrarQuemAbriu();
                  definirCelula(null);
                  definirFato(id);
                },
              }
            : {})}
      />

      {/*
        ⚠️ **UM DIÁLOGO PARA CADA, E NUNCA OS DOIS ABERTOS**: escolher célula limpa o fato e vice-versa
           (ver `aoEscolherCelula` e `aoEscolherFato` acima). `Esc` e o clique fora fecham, e o foco
           volta à célula de onde a pessoa saiu — por `devolverOFoco`, e NÃO pelo padrão do Radix.
      */}
      {/*
        Bloco 22 (spec 038, TC-033): o cartão de LEITURA — quem não lança (ou a semana publicada) vê o que é o lançamento e
        quem o lançou e alterou, sem campo nenhum para gravar.
      */}
      <Dialog
        open={fato !== null && !podeMexer && autoria !== undefined}
        onOpenChange={(aberto) => {
          if (!aberto) definirFato(null);
        }}
      >
        <DialogContent className="sm:max-w-md" onCloseAutoFocus={devolverOFoco}>
          <DialogHeader>
            <DialogTitle>Lançamento</DialogTitle>
            <DialogDescription>
              {fato === null
                ? ""
                : [
                    dataComDiaDaSemana(fato.data),
                    fato.taInicial === null ? null : `${fato.taInicial}º TA`,
                    fato.tempos === null ? null : `${fato.tempos} TA`,
                  ]
                    .filter((x) => x !== null)
                    .join(" · ")}
            </DialogDescription>
          </DialogHeader>
          {fato !== null ? (
            <div className="flex flex-col gap-2 text-sm" data-slot="cartao-de-leitura">
              {fato.disciplina ? <p className="text-texto">{fato.disciplina}</p> : null}
              {fato.instrutor ? <p className="text-texto-suave">{fato.instrutor}</p> : null}
              <AutoriaNoCartao
                autoria={autoria?.porLancamento[fato.fatoId] ?? null}
                naoLida={autoria?.erro ?? false}
              />
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      {/*
        Reteste N1 (13/12/2026): o de edição só para quem MEXE — o mesmo `podeMexer` do de leitura, ao contrário. Sem ele, quem
        só lê (e o Operador na semana publicada) abria os dois diálogos juntos, e a árvore de acessibilidade ficava vazia.
      */}
      <Dialog
        open={fato !== null && podeMexer}
        onOpenChange={(aberto) => {
          if (!aberto) definirFato(null);
        }}
      >
        <DialogContent
          /*
           * Bloco 21 (TC-011, volta 1 do portão): a coluna do grid do diálogo é `minmax(0, 1fr)` — com o `auto` padrão, a
           * opção mais longa de um `<select>` alargava a coluna e o conteúdo passava da borda (`scrollWidth` 691 × 574).
           * Sem `overflow-x-hidden`: esconder o excesso fazia o foco deslizar e cortar os rótulos.
           */
          className={CLASSE_DO_CARTAO}
          onCloseAutoFocus={devolverOFoco}
        >
          <DialogHeader>
            <DialogTitle>Lançamento</DialogTitle>
            {/* Spec 040 (TC-016): a instrução só para o leitor de tela — os campos e os ícones já a dizem a quem vê. */}
            <DialogDescription className="sr-only">
              Os campos do lançamento, para gravar ou excluir.
            </DialogDescription>
          </DialogHeader>
          {leituraIncompleta !== null ? (
            <LeituraIncompletaNoDialogo motivo={leituraIncompleta} />
          ) : fato !== null && atualizar && excluir ? (
            <AcoesDoBloco
              autoria={autoria?.porLancamento[fato.fatoId] ?? null}
              autoriaNaoLida={autoria?.erro ?? false}
              fato={fato}
              diasDaSemana={semana.dias}
              linhas={semana.linhas}
              unidades={unidades}
              disciplinas={disciplinas}
              instrutores={instrutores}
              habilitacoes={habilitacoes}
              podeLerInstrutores={podeLerInstrutores}
              escala={escala}
              tecnicas={tecnicas}
              instrumentos={instrumentos}
              {...(opcoesDaAtividade ? { opcoesDaAtividade } : {})}
              atualizar={atualizar}
              excluir={excluir}
              aoFechar={() => definirFato(null)}
            />
          ) : null}
        </DialogContent>
      </Dialog>

      <Dialog
        open={celula !== null}
        onOpenChange={(aberto) => {
          if (!aberto) definirCelula(null);
        }}
      >
        <DialogContent
          /*
           * Bloco 21 (TC-011, volta 1 do portão): a coluna do grid do diálogo é `minmax(0, 1fr)` — com o `auto` padrão, a
           * opção mais longa de um `<select>` alargava a coluna e o conteúdo passava da borda (`scrollWidth` 691 × 574).
           * Sem `overflow-x-hidden`: esconder o excesso fazia o foco deslizar e cortar os rótulos.
           */
          className={CLASSE_DO_CARTAO}
          onCloseAutoFocus={devolverOFoco}
        >
          <DialogHeader>
            {/* Spec 040 (TC-016): o dia UMA vez, no título. */}
            <DialogTitle data-slot="alvo-do-lancamento">
              {celula
                ? `${celula.parada === true ? "Licença" : "Lançar"} em ${dataComDiaDaSemana(celula.dia)}`
                : ""}
            </DialogTitle>
            <DialogDescription className="sr-only">
              {celula?.parada === true
                ? "O dia ou os tempos em que a turma para, e o motivo."
                : "Escolha o que lançar e preencha os campos."}
            </DialogDescription>
          </DialogHeader>
          {leituraIncompleta !== null ? (
            <LeituraIncompletaNoDialogo motivo={leituraIncompleta} />
          ) : celula?.parada === true && paradas !== null ? (
            <FormularioDeParada
              turmaId={turmaId}
              paradas={paradas}
              inicial={{ data: celula.dia, ta: celula.ta }}
              aoGravar={definirRespostaDaParada}
              aoFechar={() => definirCelula(null)}
            />
          ) : celula ? (
            <FormularioDeLancamento
              turmaId={turmaId}
              cursoId={cursoId}
              salaDaTurma={salaDaTurma}
              dia={celula.dia}
              taInicial={celula.ta}
              temposDoDia={temposParaEscolher(diaDaCelula, semana.linhas)}
              unidades={unidades}
              atribuicoesPorUe={atribuicoesPorUe}
              atribuicoesPorDisciplina={atribuicoesPorDisciplina}
              disciplinas={disciplinas}
              avaliacoesParaVista={avaliacoesParaVista}
              avaliacoesDoCurriculo={avaliacoesDoCurriculo}
              instrutores={instrutores}
              habilitacoes={habilitacoes}
              podeLerInstrutores={podeLerInstrutores}
              escala={escala}
              tecnicas={tecnicas}
              tiposDeAvaliacao={tiposDeAvaliacao}
              instrumentos={instrumentos}
              subtipos={subtipos}
              podeAtividadeGlobal={podeAtividadeGlobal}
              {...(opcoesDaAtividade ? { opcoesDaAtividade } : {})}
              avisoDoDia={diaDaCelula === undefined ? null : avisoDeDiaParado(diaDaCelula)}
              {...(paradas !== null
                ? {
                    aoPararDia: (ta: number) =>
                      definirCelula({ dia: celula.dia, ta, parada: true }),
                  }
                : {})}
              lancar={lancar}
              aoFechar={() => definirCelula(null)}
            />
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}

/** Bloco 21 (TC-005): no lugar do formulário, o motivo e o Recarregar — nunca um formulário com listas que falharam. */
function LeituraIncompletaNoDialogo({ motivo }: { readonly motivo: string }) {
  return (
    <div role="alert" data-slot="lancamento-sem-leitura" className="flex flex-col gap-2 text-sm">
      <p className="text-conflito-tinta">Não dá para lançar agora: {motivo}.</p>
      <Button
        type="button"
        size="sm"
        className="self-start"
        onClick={() => window.location.reload()}
      >
        Recarregar
      </Button>
    </div>
  );
}
