/**
 * `GradeAlocacao` — a matriz densa `linha × coluna`, genérica (documento 23 §3.2 e §3.3).
 *
 * ⚠️ **ELA NÃO SABE O QUE É UM TEMPO DE AULA, E ISSO É O REQUISITO, não minimalismo.** Nenhuma
 * regra `RN-` mora aqui: ela recebe linhas, colunas e células prontas e desenha. Quem sabe o que é
 * TA, bloco, feriado e conflito é `GradeDsa`, que compõe sobre esta — e antes dele, as funções
 * puras de `lib/dominio/dsa/`. Uma grade que soubesse montar a semana seria um **segundo** lugar
 * onde a montagem vive, e a `RF-DSA-03` passaria a ter duas implementações.
 *
 * ⚠️ **ELA É FOLHA DE CLIENTE, E A PRIMEIRA VERSÃO NÃO ERA — o `next build` provou que não podia
 * ser.** Eu a escrevi como Server Component, porque o plano pedia *"sem `use client`"* e porque o
 * marcador contamina a subárvore de importação (gotcha 1). **O resultado foi um defeito que só
 * aparece em produção:** a tela do DSA caía no `error.tsx` com *"Minified React error #130"*
 * (*element type is invalid: got undefined*), enquanto `next dev` servia a mesma rota com **200** e
 * a vitrine `/estilo` renderizava a grade sem queixa.
 *
 * ⚠️ **A CAUSA É O `cloneElement` DE `CelulaNavegavel`.** Ela clona o filho para lhe pôr `ref` e
 * `tabIndex` — e faz isso **no cliente**. Com a grade no servidor, o `<td>` que ela recebe chega
 * como nó **serializado** do RSC, cujo tipo o cliente não consegue clonar: `cloneElement` devolve um
 * elemento de tipo `undefined`, e é esse `undefined` que o React #130 nomeia. A vitrine passava
 * porque `app/estilo/amostras.tsx` é `"use client"` — lá a grade já estava no grafo de cliente, e o
 * `<td>` era um elemento de verdade.
 *
 * ⚠️ **E O PRECEDENTE JÁ ESTAVA NO REPOSITÓRIO:** `tabela-densa.tsx` usa as MESMAS duas primitivas
 * e **é** `"use client"` desde a fatia (b) do Épico 4. A exigência do plano era incompatível com o
 * teclado que ele mesmo mandava reaproveitar; o custo real é o markup da grade no bundle — **não** o
 * dado, que continua sendo lido e montado no servidor e chega por propriedade.
 *
 * ⚠️ **O TECLADO É O `proximaPosicao` QUE JÁ EXISTE, e não uma segunda navegação.** A `TabelaDensa`
 * e o `SeletorInstrutor` usam a mesma função; escrever setas aqui faria **três** navegações por
 * teclado divergirem, que é exatamente o defeito que a fatia (b) do Épico 4 veio fechar. A grade
 * entra e sai da tabulação em **um** passo, por *roving tabindex*.
 *
 * ⚠️ **A ROLAGEM HORIZONTAL É DELA, NÃO DA PÁGINA** (`RNF-COMP-01`). Numa tela de 1280×600 a
 * semana com sábado não cabe, e deixar a página rolar lateralmente arrasta o cabeçalho e o menu
 * junto — o operador perde a referência de qual dia está olhando. O contêiner rola; a página, não.
 * Os cabeçalhos da esquerda e do topo ficam **presos** (`sticky`), senão rolar perde justamente o
 * rótulo que diz onde se está.
 *
 * ⚠️ **O NÚMERO VAI NO ATRIBUTO, NUNCA SÓ NA COR** (`RNF-USA-05`, e a lição da barra de progresso
 * do Épico 5.5): `data-tom` e `aria-label` carregam o estado de cada célula, para que a diferença
 * entre *livre*, *ocupada* e *bloqueada* não dependa de quem distingue as cores.
 */
"use client";

import * as React from "react";
import { cn } from "cn";

import { CelulaNavegavel, ListaNavegavel } from "@/components/ciaara/lista-navegavel";

/**
 * O tom visual de uma célula.
 *
 * ⚠️ **SÃO NOMES DO VOCABULÁRIO DO TEMA, não do domínio.** Cada um resolve para um trio
 * `--color-<papel>-fundo/tinta/borda` declarado em `app/globals.css` — os mesmos trios que a
 * `BadgeStatus` usa. Inventar um nome aqui faria `bg-<nome>-fundo` **não compilar para cor
 * nenhuma** e a célula sair sem fundo, sem erro: é o defeito que a invariante `I-4c` passou a
 * guardar depois dos cinco tokens inexistentes de 05/10/2026.
 */
export type TomDaCelula =
  "livre" | "ocupada" | "nao_letivo" | "avaliacao" | "bloqueada" | "sem_relogio" | "conflito";

/*
 * ⚠️ **AS CORES DOS CARTÕES DO DSA** (spec 022, FR-006, D-13; pedido de Bernardo Villas Boas, 22/10/2026: *"aula,
 *    atividade e Estudo Individual em azul claro; avaliação em verde; alerta/conflito em amarelo; feriado e dia parado
 *    em roxo/lilás"*). São trios que já existem — `planejado`, `executado`, `atrasado`, `conformidade` —, nos dois temas
 *    e auditados no contraste. O texto de cada cartão continua (a cor nunca é a única via, `RNF-USA-05`), e o
 *    `data-tom` não mudou: muda só a classe. ⚠️ O PAPEL NÃO MUDA — a impressão tem o seu CSS (`app/print/dsa`).
 */
const TINTA_DO_TOM: Readonly<Record<TomDaCelula, string>> = {
  livre: "bg-superficie",
  ocupada: "bg-planejado-fundo text-planejado-tinta",
  nao_letivo: "bg-planejado-fundo text-planejado-tinta",
  avaliacao: "bg-executado-fundo text-executado-tinta",
  bloqueada: "bg-conformidade-fundo text-conformidade-tinta",
  // veste: o ESTADO VAZIO da célula sem relógio — não há valor nela, só a ausência.
  sem_relogio: "bg-superficie-2 text-texto-tenue",
  conflito: "bg-atrasado-fundo text-atrasado-tinta",
};

/** Como cada tom se chama para quem não vê a cor. */
const NOME_DO_TOM: Readonly<Record<TomDaCelula, string>> = {
  livre: "livre",
  ocupada: "ocupado",
  nao_letivo: "atividade não letiva",
  avaliacao: "avaliação",
  bloqueada: "bloqueado",
  sem_relogio: "sem relógio",
  conflito: "em conflito",
};

export type ColunaDaGrade = {
  readonly chave: string;
  readonly rotulo: React.ReactNode;
  /** Realça a coluna — a tela do DSA usa para o dia de hoje. */
  readonly destacada?: boolean;
  /** Texto curto sob o rótulo: aviso que **não** bloqueia. */
  readonly nota?: string;
  /** Quando presente, a coluna inteira está impedida, e este é o motivo escrito. */
  readonly bloqueio?: string;
};

export type LinhaDaGrade = {
  readonly chave: string;
  readonly rotulo: React.ReactNode;
  /**
   * Linha de separação, sem células próprias — a grade do DSA usa para intervalo e almoço.
   *
   * ⚠️ Ela **não** entra na contagem de linhas navegáveis: dar foco a um intervalo faria o
   * teclado parar onde não há nada para fazer.
   */
  readonly separadora?: boolean;
};

export type CelulaDaGrade = {
  readonly conteudo?: React.ReactNode;
  readonly tom?: TomDaCelula;
  /** `rowSpan` — o bloco de vários tempos ocupa uma célula alta. */
  readonly alturaEmLinhas?: number;
  /** A célula foi coberta pelo `rowSpan` de uma acima: não se desenha `<td>`. */
  readonly coberta?: boolean;
  /** O que quem usa leitor de tela ouve antes do tom. */
  readonly rotuloAcessivel?: string;
  /**
   * A célula pode ser **arrastada** (`RF-DSA-07`).
   *
   * ⚠️ **ARRASTAR É O CAMINHO SECUNDÁRIO, NUNCA O ÚNICO.** O primário é o teclado: `Enter` na
   * célula ativa o bloco e abre *Mover para…*. Uma grade que só se reorganizasse por arrastar
   * deixaria de fora quem navega por teclado — e o `RF-DSA-07` pede **as duas** formas.
   */
  readonly arrastavel?: boolean;
  /**
   * A marca de conflito, **em texto** — vai para `data-conflito` e para o rótulo acessível.
   *
   * ⚠️ **O ESTADO VAI NO ATRIBUTO, NUNCA SÓ NA COR** (`RNF-USA-05`, e a lição da barra de progresso
   * do Épico 5.5): a célula em conflito é tingida **e** nomeada. Quem não distingue as cores lê a
   * mesma informação.
   *
   * ⚠️ **ELA NÃO TRAZ CONTAGEM, e isso é deliberado:** `detectarConflitos` devolve **qual** é o
   * conflito (instrutor ou fiscal) e se há disputa de sala — **não** quantos. Inventar um número
   * aqui seria uma segunda fonte de verdade sobre a `RN-CONF-01`, e o número apareceria na tela
   * sem nada no domínio que o sustentasse.
   */
  readonly marcaDeConflito?: string;
};

export type GradeAlocacaoProps = {
  readonly rotulo: string;
  readonly colunas: readonly ColunaDaGrade[];
  readonly linhas: readonly LinhaDaGrade[];
  /** `celulas[linha][coluna]`, na mesma ordem de `linhas` e `colunas`. */
  readonly celulas: readonly (readonly CelulaDaGrade[])[];
  /** O canto de cima à esquerda — o DSA põe o rótulo da coluna de horários. */
  readonly cantoSuperior?: React.ReactNode;
  /** Abaixo de cada coluna, fora da matriz — o DSA põe a faixa "Sem posição" do dia. */
  readonly rodapeDasColunas?: readonly React.ReactNode[];
  /**
   * A célula foi ativada — por **clique** ou por `Enter`/`Espaço`.
   *
   * ⚠️ **OS DOIS CAMINHOS, e não só o clique**: `ListaNavegavel` já ativa por teclado, e uma grade
   * que só respondesse ao mouse deixaria quem navega por teclado sem como lançar. É a mesma lição
   * da `ListaNavegavel`, que ganhou o clique depois de nascer só com teclado.
   */
  readonly aoAtivarCelula?: (linha: number, coluna: number) => void;
  /**
   * Começou a arrastar a célula de `linha`/`coluna`.
   *
   * ⚠️ **A GRADE NÃO SABE O QUE ESTÁ SENDO ARRASTADO — ela diz DE ONDE.** Quem traduz posição em
   * `fatoId` é `GradeDsa`, e quem grava é a Server Action. Guardar o bloco aqui faria a grade
   * genérica conhecer o domínio, que é o que o requisito dela proíbe.
   */
  readonly aoArrastar?: (linha: number, coluna: number) => void;
  /** Soltou sobre a célula de `linha`/`coluna`. */
  readonly aoSoltar?: (linha: number, coluna: number) => void;
  readonly className?: string;
};

/**
 * Quantas linhas o teclado percorre — as separadoras ficam fora.
 *
 * ⚠️ Exportada porque `GradeDsa` precisa do **mesmo** número para não discordar da grade sobre
 * onde o foco pode parar.
 */
export function linhasNavegaveis(linhas: readonly LinhaDaGrade[]): number {
  return linhas.filter((l) => !l.separadora).length;
}

export function GradeAlocacao({
  rotulo,
  colunas,
  linhas,
  celulas,
  cantoSuperior,
  rodapeDasColunas,
  aoAtivarCelula,
  aoArrastar,
  aoSoltar,
  className,
}: GradeAlocacaoProps) {
  const navegaveis = linhasNavegaveis(linhas);

  /*
   * ⚠️ O ÍNDICE NAVEGÁVEL NÃO É O ÍNDICE DA LINHA, e confundir os dois põe o foco na linha errada
   * assim que existe um intervalo. A posição do teclado conta só as linhas que recebem foco.
   */
  let proximoNavegavel = -1;
  const indiceNavegavelDaLinha = linhas.map((l) => (l.separadora ? null : ++proximoNavegavel));

  return (
    <ListaNavegavel
      linhas={navegaveis}
      colunas={colunas.length}
      rotulo={rotulo}
      papel="nenhum"
      {...(aoAtivarCelula
        ? { aoAtivar: (p: { linha: number; coluna: number }) => aoAtivarCelula(p.linha, p.coluna) }
        : {})}
      className={cn("w-full", className)}
    >
      {/*
       * ⚠️ `papel="nenhum"` acima e `role="grid"` na tabela: o papel tem de estar no elemento que
       * CONTÉM as linhas, e um `<div role="grid">` em volta de uma `<table>` daria DOIS grids
       * encaixados — leitor de tela anuncia os dois e a contagem de linhas sai dobrada.
       */}
      <div
        data-slot="grade-alocacao"
        /* A rolagem é DAQUI. `min-w-0` é o que permite o contêiner encolher dentro de um flex. */
        className="min-w-0 overflow-x-auto rounded-md border border-borda"
      >
        <table role="grid" aria-label={rotulo} className="w-full border-collapse text-xs">
          <thead>
            <tr>
              <th
                scope="col"
                /* O canto fica preso nos DOIS eixos: ele é a origem das duas réguas. */
                className="sticky left-0 top-0 z-20 min-w-14 border-b border-r border-borda bg-superficie-2 p-1 text-left align-bottom font-medium text-texto-suave"
              >
                {cantoSuperior}
              </th>
              {colunas.map((c) => (
                <th
                  key={c.chave}
                  scope="col"
                  aria-describedby={c.bloqueio ? `bloqueio-${c.chave}` : undefined}
                  className={cn(
                    "sticky top-0 z-10 min-w-36 border-b border-l border-borda p-1 text-left align-bottom font-medium",
                    c.destacada ? "bg-marca-suave text-texto" : "bg-superficie-2 text-texto-suave",
                  )}
                >
                  <span className="block">{c.rotulo}</span>
                  {c.bloqueio ? (
                    <span
                      id={`bloqueio-${c.chave}`}
                      className="mt-0.5 block truncate text-[11px] font-normal text-conformidade-tinta"
                      title={c.bloqueio}
                    >
                      {c.bloqueio}
                    </span>
                  ) : null}
                  {c.nota ? (
                    <span
                      /*
                       * ⚠️ `--texto-suave` e NAO `--texto-tenue`: a nota e **valor vindo de
                       * propriedade** (a descrição do feriado), e o tênue é para rótulo e dica.
                       * A guarda de `texto-tenue.test.ts` diz isso com essas palavras.
                       */
                      className="mt-0.5 block truncate text-[11px] font-normal text-texto-suave"
                      title={c.nota}
                    >
                      {c.nota}
                    </span>
                  ) : null}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {linhas.map((linha, iLinha) => {
              const navegavel = indiceNavegavelDaLinha[iLinha];
              return (
                <tr key={linha.chave} data-separadora={linha.separadora ? "sim" : undefined}>
                  <th
                    scope="row"
                    className={cn(
                      "sticky left-0 z-10 whitespace-nowrap border-r border-borda bg-superficie-2 p-1 text-left font-normal text-texto-suave",
                      // A separadora (intervalo, almoço) em 12 px e `--texto-suave`: o `--texto-tenue` em 10 px
                      // reprovava o contraste do axe (Bloco 21, TC-013).
                      linha.separadora && "py-0 text-xs",
                    )}
                  >
                    {linha.rotulo}
                  </th>
                  {linha.separadora ? (
                    /* A separadora é uma faixa só: ela não tem célula por dia. */
                    <td
                      colSpan={colunas.length}
                      className="border-l border-borda bg-superficie-2 py-0"
                    />
                  ) : (
                    colunas.map((coluna, iColuna) => {
                      const celula = celulas[iLinha]?.[iColuna];
                      if (celula?.coberta) return null;
                      const tom: TomDaCelula = celula?.tom ?? "livre";
                      const rotuloDaCelula = [
                        celula?.rotuloAcessivel,
                        NOME_DO_TOM[tom],
                        celula?.marcaDeConflito,
                        typeof linha.chave === "string" ? linha.chave : undefined,
                        /*
                         * ⚠️ O RÓTULO DA COLUNA, quando é texto, e não a chave (spec 016, FR-005.1): no DSA a
                         *    chave é a data ISO, e o leitor de tela lia "2026-04-06" no fim de cada célula.
                         */
                        typeof coluna.rotulo === "string" ? coluna.rotulo : coluna.chave,
                      ]
                        .filter(Boolean)
                        .join(" · ");
                      const iNavegavel = navegavel ?? 0;
                      return (
                        <CelulaNavegavel key={coluna.chave} linha={navegavel ?? 0} coluna={iColuna}>
                          <td
                            rowSpan={celula?.alturaEmLinhas ?? 1}
                            data-tom={tom}
                            data-conflito={celula?.marcaDeConflito}
                            aria-label={rotuloDaCelula}
                            onClick={
                              aoAtivarCelula ? () => aoAtivarCelula(iNavegavel, iColuna) : undefined
                            }
                            draggable={celula?.arrastavel === true && aoArrastar ? true : undefined}
                            onDragStart={
                              aoArrastar ? () => aoArrastar(iNavegavel, iColuna) : undefined
                            }
                            /*
                             * ⚠️ **`preventDefault` NO `dragover` É O QUE PERMITE SOLTAR.** Sem ele
                             * o navegador **recusa o alvo em silêncio**: o cursor mostra o ícone de
                             * "não pode", `drop` nunca dispara, e o sintoma é *"arrastar não faz
                             * nada"* — que se lê como defeito da ação, não do alvo.
                             */
                            onDragOver={
                              aoSoltar
                                ? (evento: React.DragEvent<HTMLTableCellElement>) =>
                                    evento.preventDefault()
                                : undefined
                            }
                            onDrop={
                              aoSoltar
                                ? (evento: React.DragEvent<HTMLTableCellElement>) => {
                                    evento.preventDefault();
                                    aoSoltar(iNavegavel, iColuna);
                                  }
                                : undefined
                            }
                            /*
                             * Bloco 16 (ajuste C): `h-px` é o que deixa o conteúdo da célula ocupar a altura dela
                             * (`h-full` no filho) — célula de tabela sem altura não dá referência ao `100%`, e o cartão
                             * do DSA não conseguia distribuir o conteúdo pelos tempos dele. A linha continua crescendo
                             * com o conteúdo.
                             */
                            className={cn(
                              "h-px border-l border-t border-borda p-1 align-top outline-none focus-visible:ring-2 focus-visible:ring-foco",
                              TINTA_DO_TOM[tom],
                              aoAtivarCelula && "cursor-pointer hover:bg-marca-suave",
                              celula?.arrastavel === true && aoArrastar && "cursor-grab",
                            )}
                          >
                            {celula?.conteudo}
                          </td>
                        </CelulaNavegavel>
                      );
                    })
                  )}
                </tr>
              );
            })}
          </tbody>
          {rodapeDasColunas ? (
            <tfoot>
              <tr>
                <th
                  scope="row"
                  // veste: o cabeçalho da faixa do rodapé — rótulo fixo, não valor.
                  className="sticky left-0 z-10 border-r border-t border-borda bg-superficie-2 p-1 text-left align-top font-normal text-texto-tenue"
                >
                  Sem posição
                </th>
                {colunas.map((c, i) => (
                  <td
                    key={c.chave}
                    className="border-l border-t border-borda bg-superficie p-1 align-top"
                  >
                    {rodapeDasColunas[i]}
                  </td>
                ))}
              </tr>
            </tfoot>
          ) : null}
        </table>
      </div>
    </ListaNavegavel>
  );
}
