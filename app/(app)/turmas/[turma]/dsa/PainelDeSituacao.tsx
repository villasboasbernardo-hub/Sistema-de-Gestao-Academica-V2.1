/**
 * O painel de **situação e carga horária** da turma, **abaixo da grade e em largura total**
 * (`RF-DSA-05`, `RN-CRONOS-03`, `Q-2`, `FR-018`, `FR-028.1` · spec 013, PR 5 e item 3 do comando de
 * correções de 08/10/2026).
 *
 * *(decisão de Bernardo Villas Boas, 08/10/2026: "Cada disciplina vira uma linha que, ao clicar, abre
 * em CASCATA as suas UEs (prevista, lançada, restante, situação da UE). O quadro «Por unidade de
 * ensino» separado deixa de existir: ele vive dentro da cascata.")*
 *
 * ⚠️ **A TABELA É A ÚNICA DO SISTEMA, `components/ciaara/tabela-densa.tsx`, COM A LINHA EXPANSÍVEL QUE
 * ELA JÁ TEM** (`detalhe`/`abertas`, o mesmo mecanismo de `/disciplinas` e da ficha da turma). Uma
 * tabela com cascata escrita aqui herdaria por cópia o teclado, o foco e o estado vazio — a terceira
 * cópia de um componente é o terceiro a divergir.
 *
 * ⚠️ **AGORA É FOLHA DE CLIENTE, e até 08/10/2026 não era.** Ele era só desenho sobre quadros prontos,
 * e um marcador de cliente teria levado duas tabelas ao pacote do navegador para ganhar nada (gotcha
 * 1). A cascata mudou a conta: abrir e fechar a linha é interação, a tabela única já é de cliente, e as
 * colunas dela são **funções** — que não atravessam a fronteira servidor → cliente. Declarado em
 * `tests/unidade/fronteira-das-telas.test.ts`.
 *
 * ⚠️ **QUAIS LINHAS ESTÃO ABERTAS FICA NO COMPONENTE, E NÃO NA URL.** É a pergunta do guia de estado
 * na URL: *"este estado faz sentido num link que eu mando para outra pessoa?"* — e a semana do DSA faz
 * (ela já está lá), a cascata aberta não: é seção recolhida ou aberta, o contraexemplo nomeado do
 * documento 25 §3.3 e do `FR-013` da spec 008. Na grade de disciplinas a linha aberta vai para a URL
 * porque um requisito daquela tela (`FR-002` da spec 010) põe a *"linha expandida"* no recorte; aqui
 * não há requisito nenhum, e um `?aberta=` mudaria o contrato da rota do DSA — cuja guarda, em
 * `contrato-de-parametros.test.ts`, exige hoje que **todo** parâmetro dela avise o servidor.
 *
 * ⚠️ **ELE NÃO CALCULA NADA.** A situação, o acumulado, o restante e o percentual da disciplina chegam
 * prontos de `quadroDaDisciplina`; os da UE saem de `quadroDaUnidade` — as duas em
 * `lib/dominio/dsa/situacao.ts`, com teste ao lado. Aqui só se ordena, se agrupa a UE pela disciplina
 * e se desenha.
 *
 * ⚠️ **AJUSTES DA CONFERÊNCIA DO PR #40, 08/10/2026** *(decisões de Bernardo Villas Boas)*:
 *   · **o «lançado à frente» SAIU desta tela** (item 3) — o cálculo continua em `quadroDaDisciplina`,
 *     e a grade e o papel continuam a dizê-lo; aqui a marca não aparece mais;
 *   · **as disciplinas saem em ORDEM NATURAL DO CÓDIGO** (item 5), pelo comparador único de
 *     `lib/dominio/ordem-natural.ts`. A ordem é aplicada AQUI e não em `quadrosDaSemana`, porque o
 *     rodapé do papel também passa por lá e não muda;
 *   · **as cores da situação** (item 6): Concluída verde, Em andamento azul, Aguardando início amarelo,
 *     Atrasada vermelho — ver `APARENCIA`;
 *   · **a barra de progresso, sempre verde, com o percentual ao lado** (item 7), pelo componente único;
 *   · **a situação `atrasada`** (item 8), decidida no domínio.
 *
 * ⚠️ **A DISCIPLINA E A UE TÊM O MESMO CORTE: o fim da semana selecionada** (`RN-CRONOS-03`, `Q-2`).
 * A primeira versão da cascata usava o lançado de `vw_unidades_ensino_execucao`, que soma a turma
 * **sem data** — e a semana 10 mostraria a disciplina *Aguardando início* com uma UE dela *Em
 * andamento*. Quem calcula os dois lançados da UE é `unidadesDaTurma`, em `consulta.ts`; a página
 * entrega aqui o da semana.
 */
"use client";

import * as React from "react";
import { cn } from "cn";
import { ChevronRightIcon } from "lucide-react";

import { BadgeStatus } from "@/components/ciaara/badge-status";
import { BarraDeProgresso } from "@/components/ciaara/barra-de-progresso";
import { TabelaDensa, type Coluna } from "@/components/ciaara/tabela-densa";
import type { Tom } from "@/lib/design/vocabulario";
import {
  quadroDaUnidade,
  quadroDaUnidadeComPartes,
  type QuadroDaDisciplina,
  type SituacaoDaUnidade,
} from "@/lib/dominio/dsa/situacao";
import { emOrdemNaturalDoCodigo } from "@/lib/dominio/ordem-natural";

/** O quadro de uma disciplina, com o que a tela precisa para nomeá-la. */
export type QuadroParaExibir = QuadroDaDisciplina & {
  readonly codigo: string;
  readonly nome: string;
};

/**
 * Uma unidade de ensino na cascata — o mínimo que ela precisa (`P-3` da planilha).
 *
 * ⚠️ **`disciplinaId` É O QUE PENDURA A UE NA LINHA CERTA**, e não o código: o código é único só entre
 * as disciplinas ativas do curso, e o `id` é o mesmo que o quadro da disciplina carrega.
 * ⚠️ **NÃO HÁ `restante` AQUI, DE PROPÓSITO:** o `ta_saldo` da view fica **negativo** quando a UE
 * passa da prevista, e o da cascata sai de `quadroDaUnidade`, que nunca é negativo — como o da
 * disciplina, na linha de cima. O excesso é dito pela situação *Passou da prevista*.
 */
export type UnidadeNoQuadro = {
  readonly id: string;
  readonly disciplinaId: string;
  readonly numero: number;
  readonly topico: string;
  readonly prevista: number;
  readonly lancada: number;
  /** Spec 014, FR-034: a prova e a vista DENTRO da CH da UE — o conteúdo é o que sobra delas. */
  readonly prova?: { readonly prevista: number; readonly lancada: number };
  readonly vista?: { readonly prevista: number; readonly lancada: number };
};

type Aparencia = { readonly rotulo: string; readonly tom: Tom };

/**
 * O rótulo e o tom de cada situação da disciplina.
 *
 * ⚠️ **AS CORES SÃO AS QUE BERNARDO PEDIU EM 08/10/2026** (item 6 da conferência do PR #40), e saem dos
 * nove tons que JÁ EXISTEM (`lib/design/vocabulario.ts`, `app/globals.css`) — nenhum token novo:
 *   · **Concluída → `executado`**, o verde do tema (`--executado-*`);
 *   · **Em andamento → `planejado`**, o azul (`--planejado-*`);
 *   · **Aguardando início → `atrasado`**, o amarelo (`--atrasado-*`);
 *   · **Atrasada → `conflito`**, o vermelho (`--conflito-*`) — o único vermelho do tema.
 * Os valores de cada um, nos dois temas, estão em `app/globals.css`; repeti-los aqui seria a segunda
 * fonte, e ela envelheceria.
 * ⚠️ **O NOME DO TOM NÃO É O NOME DA SITUAÇÃO, e isso fica dito:** *Aguardando início* sai no tom
 * `atrasado` e *Atrasada* no tom `conflito`, porque o pedido é por COR e o tema só tem um amarelo e um
 * vermelho. O texto do status continua, e é ele que distingue — cor nunca sozinha (`FR-025`).
 *
 * ⚠️ **`conflitou` CONTINUA NO TOM DE CONFLITO — o mesmo que a grade usa na célula**, e por isso divide o
 * vermelho com `atrasada`. As duas pedem ação; a palavra diz qual.
 *
 * ⚠️ **NENHUM TOM INVENTADO:** um nome fora dos nove **não compilaria para cor nenhuma** — é o defeito
 * dos cinco tokens inexistentes de 05/10/2026, que a invariante `I-4c` passou a guardar.
 */
const APARENCIA: Readonly<Record<QuadroDaDisciplina["situacao"], Aparencia>> = {
  aguardando_inicio: { rotulo: "Aguardando início", tom: "atrasado" },
  em_andamento: { rotulo: "Em andamento", tom: "planejado" },
  concluida: { rotulo: "Concluída", tom: "executado" },
  atrasada: { rotulo: "Atrasada", tom: "conflito" },
  conflitou: { rotulo: "Conflitou", tom: "conflito" },
};

/**
 * O rótulo e o tom de cada situação da UE.
 *
 * ⚠️ **OS TRÊS DEGRAUS QUE A UE DIVIDE COM A DISCIPLINA TÊM A MESMA PALAVRA E O MESMO TOM** — a UE
 * fica logo embaixo da linha dela, e *"Em andamento"* lá e *"Falta"* aqui pareceriam duas coisas. Por
 * isso as cores de 08/10/2026 (item 6) vieram para cá também: verde, azul e amarelo, como na linha de
 * cima. Não há `atrasada` na UE (item 8: *"só na disciplina"*).
 *
 * ⚠️ **`passou` É `adiantado`, PELO NOME DO DOMÍNIO, NUNCA PELA COR** (`FR-003` da spec 005): o
 * documento 23 define o tom como *"executado acima do previsto"*, que é exatamente o `PASSOU` do
 * `P-3`. O rótulo diz *da prevista* porque *"Passou"* sozinho, num sistema de ensino, se lê como
 * aprovação.
 */
const APARENCIA_DA_UNIDADE: Readonly<Record<SituacaoDaUnidade, Aparencia>> = {
  aguardando_inicio: { rotulo: "Aguardando início", tom: "atrasado" },
  em_andamento: { rotulo: "Em andamento", tom: "planejado" },
  concluida: { rotulo: "Concluída", tom: "executado" },
  passou: { rotulo: "Passou da prevista", tom: "adiantado" },
};

/** As UEs de cada disciplina, pelo `id` dela. A ordem é a de chegada; quem ordena é a cascata. */
function agruparPorDisciplina(
  unidades: readonly UnidadeNoQuadro[],
): ReadonlyMap<string, readonly UnidadeNoQuadro[]> {
  const grupos = new Map<string, UnidadeNoQuadro[]>();
  for (const u of unidades) {
    const lista = grupos.get(u.disciplinaId) ?? [];
    lista.push(u);
    grupos.set(u.disciplinaId, lista);
  }
  return grupos;
}

export function PainelDeSituacao({
  quadros,
  unidades,
  rotuloDaSemana,
  naoLida = false,
  avaliacoesPorDisciplina = [],
}: {
  readonly quadros: readonly QuadroParaExibir[];
  readonly unidades: readonly UnidadeNoQuadro[];
  readonly rotuloDaSemana: string;
  /** Bloco 21 (TC-002): a leitura da situação falhou — diz «não consegui ler», nunca «não tem disciplina». */
  readonly naoLida?: boolean;
  /** Spec 014, FR-057: *"X de Y avaliações aplicadas"*, por disciplina — contado pela oferta, não aqui. */
  readonly avaliacoesPorDisciplina?: readonly {
    readonly disciplinaId: string;
    readonly aplicadas: number;
    readonly previstas: number;
    readonly semItem: number;
  }[];
}) {
  /*
   * ⚠️ **MAIS DE UMA PODE FICAR ABERTA**, ao contrário da grade de disciplinas: lá a linha aberta é
   *    um parâmetro de URL de valor único; aqui comparar as UEs de duas disciplinas lado a lado é o
   *    uso natural, e não há endereço a preservar.
   */
  const [abertas, definirAbertas] = React.useState<readonly string[]>([]);
  const unidadesPorDisciplina = React.useMemo(() => agruparPorDisciplina(unidades), [unidades]);
  /* ⚠️ Ordem natural do código (item 5, 08/10/2026): `D2` antes de `D10`, pelo comparador único. */
  const emOrdem = React.useMemo(() => emOrdemNaturalDoCodigo(quadros, (q) => q.codigo), [quadros]);

  /* A tabela decide abrir ou fechar (conferência do PR #67); aqui só se obedece, sem repetir a chave. */
  function alternar(q: QuadroParaExibir, abrir: boolean): void {
    definirAbertas((atuais) => {
      const sem = atuais.filter((id) => id !== q.disciplinaId);
      return abrir ? [...sem, q.disciplinaId] : sem;
    });
  }

  const colunas: readonly Coluna<QuadroParaExibir>[] = [
    {
      chave: "disciplina",
      titulo: "Disciplina",
      celula: (q) => (
        <span className="flex items-start gap-1.5 whitespace-normal" data-disciplina={q.codigo}>
          {/*
            ⚠️ A SETA NÃO É O ESTADO: quem anuncia aberto/fechado é o `aria-expanded` que a tabela
               única põe na linha. A seta só o repete para quem vê.
          */}
          <ChevronRightIcon
            aria-hidden="true"
            className={cn(
              "text-texto-suave mt-0.5 size-3.5 shrink-0 transition-transform motion-reduce:transition-none",
              abertas.includes(q.disciplinaId) && "rotate-90",
            )}
          />
          {/*
            ⚠️ **O «LANÇADO À FRENTE» SAIU DAQUI em 08/10/2026** (item 3 da conferência do PR #40,
               decisão de Bernardo Villas Boas). Ele continua **contando** no acumulado (`Q-2`) e
               continua dito na grade e no papel; nesta tela, a marca deixou de aparecer.
          */}
          <span>
            <span className="text-texto font-medium">{q.codigo}</span>{" "}
            <span className="text-texto-suave">{q.nome}</span>
          </span>
        </span>
      ),
    },
    {
      chave: "prevista",
      titulo: "Prevista (TA)",
      numerica: true,
      celula: (q) => (q.chPrevista === 0 ? "—" : q.chPrevista),
    },
    {
      chave: "acumulada",
      titulo: "Acumulada (TA)",
      numerica: true,
      celula: (q) => q.chAcumulada,
    },
    {
      chave: "percentual",
      titulo: "Progresso",
      /*
       * ⚠️ **PERCENTUAL `null` NÃO É `0 %`** (`RN-DEG-01`): os dois cursos por competências têm
       *    `chPrevista` **zero**, e `0 %` ali seria uma afirmação sobre execução em vez da ausência de
       *    denominador. Sem percentual, a barra também não se desenha — `BarraDeProgresso` devolve
       *    nada para `null`.
       * ⚠️ **A BARRA É SEMPRE VERDE** (item 7, 08/10/2026): `tom="executado"` é o verde do tema, e o
       *    tom NÃO acompanha a situação — quem diz atraso ou conflito é a coluna ao lado, em texto. A
       *    barra é o componente único de `components/ciaara/`, e o número vai ao lado, em texto
       *    (`FR-025`: cor nunca sozinha), e no atributo.
       */
      celula: (q) =>
        q.percentual === null ? (
          "—"
        ) : (
          <span
            className="flex items-center justify-end gap-2"
            data-slot="progresso-da-disciplina"
            data-percentual={q.percentual}
          >
            <BarraDeProgresso
              valor={q.percentual}
              tom="executado"
              rotuloAcessivel={`Progresso de ${q.codigo}: ${q.percentual}% da carga prevista`}
              className="w-24"
            />
            <span className="w-12 text-right tabular-nums">{q.percentual} %</span>
          </span>
        ),
    },
    {
      chave: "resta",
      titulo: "Resta (TA)",
      numerica: true,
      celula: (q) => (q.chPrevista === 0 ? "—" : q.chRestante),
    },
    {
      chave: "situacao",
      titulo: "Situação",
      /* ⚠️ A situação vai também no ATRIBUTO (`RNF-USA-05`), como na linha da UE. */
      celula: (q) => (
        <span data-slot="situacao-da-disciplina" data-situacao={q.situacao}>
          <BadgeStatus tom={APARENCIA[q.situacao].tom} rotulo={APARENCIA[q.situacao].rotulo} />
        </span>
      ),
    },
  ];

  return (
    <section
      data-slot="painel-de-situacao"
      aria-label="Situação das disciplinas e carga horária"
      className="rounded-ciaara border-borda bg-superficie flex min-w-0 flex-col gap-3 border p-3"
    >
      <header className="flex flex-col">
        <h2 className="text-texto text-sm font-semibold">Situação por disciplina</h2>
        {/*
          ⚠️ **O CORTE É DITO NA TELA, e não presumido.** Sem esta linha, o acumulado de uma semana
             passada se leria como o acumulado de hoje — e a diferença é justamente o que a
             `RN-CRONOS-03` existe para preservar.
        */}
        <p className="text-texto-suave text-xs">
          Carga horária acumulada até a semana de {rotuloDaSemana}.
        </p>
      </header>

      {naoLida ? (
        <p role="alert" className="text-conflito-tinta text-sm" data-slot="situacao-nao-lida">
          Não consegui ler a situação das disciplinas agora — recarregue a página.
        </p>
      ) : quadros.length === 0 ? (
        /* ⚠️ Vazio é VAZIO, e é dito: *"não há"* é diferente de *"você não vê"* (gotcha 4). */
        <p role="status" className="text-texto-suave text-sm" data-slot="sem-disciplinas">
          Esta turma não tem disciplina com carga horária prevista na grade.
        </p>
      ) : (
        <div data-slot="quadro-por-disciplina" className="min-w-0">
          <TabelaDensa
            linhas={emOrdem}
            colunas={colunas}
            chaveLinha={(q) => q.disciplinaId}
            rotulo="Situação por disciplina"
            densidade="compacta"
            aoAlternarLinha={alternar}
            abertas={abertas}
            detalhe={(q) => (
              <UnidadesDaDisciplina
                codigo={q.codigo}
                unidades={unidadesPorDisciplina.get(q.disciplinaId) ?? []}
                avaliacoes={avaliacoesPorDisciplina.find((a) => a.disciplinaId === q.disciplinaId)}
              />
            )}
          />
        </div>
      )}
    </section>
  );
}

/**
 * A cascata de uma disciplina: as UEs dela, com prevista, lançada, restante e situação.
 *
 * ⚠️ **EXPORTADA PARA SER DESENHADA NO TESTE DE UNIDADE**: dentro do painel ela só existe com a linha
 * aberta, e abrir é clique — que se prova no navegador (`tests/e2e/dsa-situacao.spec.ts`).
 *
 * ⚠️ **A TABELA DE DENTRO É SÓ LEITURA, SEM CÉLULA NAVEGÁVEL**, e é por isso que ela não é uma
 * segunda `TabelaDensa`: a linha de detalhe fica **fora** da grade de teclado da tabela única, e
 * conteúdo navegável ali dentro quebraria o *"`Tab` entra na grade e sai dela em um passo"*.
 */
export function UnidadesDaDisciplina({
  codigo,
  unidades,
  avaliacoes,
}: {
  readonly codigo: string;
  readonly unidades: readonly UnidadeNoQuadro[];
  readonly avaliacoes?:
    | { readonly aplicadas: number; readonly previstas: number; readonly semItem: number }
    | undefined;
}) {
  /* A ordem do currículo: UE 1, 2, 3… A view não garante ordem nenhuma. */
  const emOrdem = [...unidades].sort((a, b) => a.numero - b.numero);

  return (
    <div data-slot="ues-da-disciplina" data-unidades-de={codigo} className="flex flex-col gap-2">
      {avaliacoes && (avaliacoes.previstas > 0 || avaliacoes.semItem > 0) ? (
        <p
          className="text-texto text-xs"
          data-slot="avaliacoes-aplicadas"
          data-aplicadas={avaliacoes.aplicadas}
          data-previstas={avaliacoes.previstas}
          data-sem-item={avaliacoes.semItem}
        >
          {/*
            ⚠️ A AVALIAÇÃO SEM ITEM NÃO SOME DA CONTA (14/10/2026): ela não cumpre item nenhum, então fica fora
               do «X de Y» e é contada ao lado — inclusive quando o currículo carregado não tem avaliação.
          */}
          {avaliacoes.previstas > 0
            ? `${avaliacoes.aplicadas} de ${avaliacoes.previstas} avaliações do currículo aplicadas`
            : "Sem avaliação do currículo carregada"}
          {avaliacoes.semItem > 0
            ? ` · ${avaliacoes.semItem} ${avaliacoes.semItem === 1 ? "lançada" : "lançadas"} sem item do currículo`
            : ""}
        </p>
      ) : null}
      {emOrdem.length === 0 ? (
        <p role="status" className="text-texto-suave text-xs" data-slot="sem-unidades">
          {codigo} não tem unidades de ensino cadastradas.
        </p>
      ) : (
        <>
          {/*
            ⚠️ **O LIMITE DA UE, DITO ONDE ELA APARECE.** A soma das UEs não fecha com a disciplina
               por desenho: a avaliação não aponta UE e a aula sem UE da `D-DSA-1` não tem onde cair —
               a `PEND-E8-1` registra o primeiro.
          */}
          <p className="text-texto-suave text-xs">
            Unidades de ensino de {codigo}, acumuladas até a mesma semana. Avaliação e aula sem
            unidade de ensino contam só na disciplina.
          </p>
          <table data-slot="quadro-por-unidade" className="w-full border-collapse text-xs">
            <thead>
              <tr className="text-texto-suave">
                <th scope="col" className="border-borda border-b p-1 text-left font-medium">
                  Unidade de ensino
                </th>
                <th scope="col" className="border-borda border-b p-1 text-right font-medium">
                  Prevista (TA)
                </th>
                <th scope="col" className="border-borda border-b p-1 text-right font-medium">
                  Lançada (TA)
                </th>
                <th scope="col" className="border-borda border-b p-1 text-right font-medium">
                  Resta (TA)
                </th>
                <th scope="col" className="border-borda border-b p-1 text-left font-medium">
                  Situação
                </th>
              </tr>
            </thead>
            <tbody>
              {emOrdem.map((u) => {
                /*
                 * ⚠️ Spec 014 (PEND-E8-1): com a avaliação da UE, o quadro é de conteúdo · prova · vista, e a situação é
                 *    sobre o total — a UE com tudo lançado conclui. Sem item na UE, é o quadro de sempre.
                 */
                const prova = u.prova ?? { prevista: 0, lancada: 0 };
                const vista = u.vista ?? { prevista: 0, lancada: 0 };
                const comAvaliacao = prova.prevista + vista.prevista > 0;
                const partes = comAvaliacao
                  ? quadroDaUnidadeComPartes({
                      conteudo: {
                        prevista: Math.max(u.prevista - prova.prevista - vista.prevista, 0),
                        lancada: u.lancada,
                      },
                      prova,
                      vista,
                    })
                  : null;
                const q =
                  partes ?? quadroDaUnidade({ chPrevista: u.prevista, chLancada: u.lancada });
                const aparencia = APARENCIA_DA_UNIDADE[q.situacao];
                return (
                  /* ⚠️ Os números vão também no ATRIBUTO, não só no texto (`RNF-USA-05`). */
                  <tr
                    key={u.id}
                    data-unidade={u.numero}
                    data-prevista={q.chPrevista}
                    data-lancada={q.chLancada}
                    data-restante={q.chRestante}
                    data-situacao={q.situacao}
                  >
                    <th
                      scope="row"
                      className="border-borda border-b p-1 text-left font-normal whitespace-normal"
                    >
                      <span className="text-texto font-medium">UE {u.numero}</span>
                      <span className="text-texto-suave block">{u.topico}</span>
                      {partes ? (
                        <span
                          className="text-texto-suave block"
                          data-slot="partes-da-unidade"
                          data-conteudo={`${partes.conteudo.lancada}/${partes.conteudo.prevista}`}
                          data-prova={`${partes.prova.lancada}/${partes.prova.prevista}`}
                          data-vista={`${partes.vista.lancada}/${partes.vista.prevista}`}
                        >
                          conteúdo {partes.conteudo.lancada} de {partes.conteudo.prevista} · prova{" "}
                          {partes.prova.lancada} de {partes.prova.prevista} · vista{" "}
                          {partes.vista.lancada} de {partes.vista.prevista}
                        </span>
                      ) : null}
                    </th>
                    <td className="border-borda border-b p-1 text-right align-top tabular-nums">
                      {q.chPrevista}
                    </td>
                    <td className="border-borda border-b p-1 text-right align-top tabular-nums">
                      {q.chLancada}
                    </td>
                    <td className="border-borda border-b p-1 text-right align-top tabular-nums">
                      {q.chRestante}
                    </td>
                    <td className="border-borda border-b p-1 align-top">
                      <BadgeStatus tom={aparencia.tom} rotulo={aparencia.rotulo} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </>
      )}
    </div>
  );
}
