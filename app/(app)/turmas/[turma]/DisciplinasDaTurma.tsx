/**
 * A seção de disciplinas da ficha da turma — **folha de cliente** (`FR-018`, `FR-030` da spec 012).
 *
 * ⚠️ **ESTE BLOCO MUDOU DE TELA EM 04/10/2026, E NÃO DE CÓDIGO.** Ele vinha de
 * `/disciplinas?curso=X&turma=Y`, onde era ligado por um `porTurma` que acendia três colunas e dois
 * painéis dentro de uma tela que, no resto do tempo, fala de **catálogo do curso**. A turma passou a
 * ter lugar próprio, e o recorte por turma foi para onde ele pertence — o endereço antigo
 * **redireciona** para cá.
 *
 * ⚠️ **OS PAINÉIS SÃO OS MESMOS ARQUIVOS, IMPORTADOS DE `app/(app)/disciplinas/paineis/`, e isso é
 * decisão, não preguiça.** Eles chamam Server Actions (`@/lib/acoes/disciplina`,
 * `@/lib/acoes/atribuicao`), e `components/` **não pode** importar ação — a guarda de fronteira
 * reprova. Copiá-los para cá daria o segundo lugar a divergir numa regra de rateio que já é delicada;
 * deixá-los onde estão e importá-los mantém **um** lugar.
 *
 * ⚠️ **O DADO VEM DE `lerGradeDeDisciplinas`, A MESMA FUNÇÃO DA OUTRA TELA**, e reaproveitá-la não é
 * economia: ela já lê os instrutores com `.order("ordem_antiguidade")`, que é o que a guarda da
 * `RN-ANT-01` cobra de **toda** leitura de lista de instrutor. Uma consulta nova aqui teria de
 * reescrever essa garantia — e é exatamente assim que uma regra de *Risco: Alto* ganha um segundo
 * lugar onde ser esquecida.
 *
 * ⚠️ **SÓ O QUE É POR TURMA ENTRA NO DETALHE.** Cadastro, exclusão e unidades de ensino são do
 * **curso** e seguem em `/disciplinas`: trazê-los para a ficha da turma faria editar o currículo de
 * dentro de uma tela que fala de uma turma só.
 */
"use client";

import * as React from "react";

import { BarraDeProgresso } from "@/components/ciaara/barra-de-progresso";
import { TabelaDensa, type Coluna } from "@/components/ciaara/tabela-densa";
import { percentualExecutado } from "@/lib/dominio/andamento-da-turma";
import { dataParaLeitura } from "@/lib/formato/data";
import type { EscalaDeAntiguidade } from "@/lib/dominio/antiguidade";
import {
  indicadoresDaGrade,
  ROTULO_DA_SITUACAO,
  situacaoDaExecucao,
} from "@/lib/dominio/indicadores-da-grade";
import { severidadeDaLinha, sinaisDaDisciplina } from "@/lib/dominio/sinalizacao-de-disciplina";
import { foraDoDsaAte } from "@/lib/dominio/ta-fora-do-dsa";
import { ROTA_DA_FICHA_DA_TURMA } from "@/lib/navegacao/endereco-de-turma";
import { useParametro } from "@/lib/navegacao/usar-parametro";

import type { HabilitadoDaLinha, LinhaDaGradeDeDisciplinas } from "../../disciplinas/consulta";
import { PainelDeInstrutores } from "../../disciplinas/paineis/PainelDeInstrutores";
import { PainelDePeriodo } from "../../disciplinas/paineis/PainelDePeriodo";
import type { RegistroForaDoDsaDaTela } from "./consulta";
import { TaForaDoDsa } from "./TaForaDoDsa";

/**
 * O TA fora do DSA da turma (D-COR-3): os registros por linha da turma e quem vê e grava. Ausente = quem não lê
 * lançamento da turma, e o painel não aparece (a RLS devolveria vazio, e vazio leria como "não há").
 */
export type ForaDoDsaDaTurma = {
  readonly porLinha: Readonly<Record<string, readonly RegistroForaDoDsaDaTela[]>>;
  readonly podeGravar: boolean;
};

/*
 * ⚠️ **A CHAVE DA ROTA VEM DO MÓDULO DE ENDEREÇO, e não escrita aqui.** A guarda da `T070` reprova
 *    qualquer `"/turmas/…"` fora dele — e reprovou este arquivo em 04/10/2026, com razão: é o mesmo
 *    texto que o resto do sistema usa para chegar à ficha.
 */

/** O destaque da linha por severidade — só tokens do tema, nenhuma cor literal. */
const CLASSE_DA_SEVERIDADE: Readonly<Record<string, string>> = {
  alerta: "text-conflito-tinta",
  atencao: "text-atrasado-tinta",
  // veste: dica de estado — "sem previsão de início" é observação sobre a linha, não dado dela
  informativo: "text-texto-tenue",
};

function colunas(
  hoje: string,
  avisoInicioDias: number,
  foraDaLinha: (l: LinhaDaGradeDeDisciplinas) => number,
  trocarInstrutores: ((l: LinhaDaGradeDeDisciplinas) => void) | null,
): readonly Coluna<LinhaDaGradeDeDisciplinas>[] {
  return [
    {
      chave: "disciplina",
      titulo: "Disciplina",
      ordenavel: true,
      valor: (l) => l.ordemSugerida ?? Number.MAX_SAFE_INTEGER,
      /*
       * ⚠️ **OS SINAIS VIERAM DE `/disciplinas` JUNTO COM O RESTO DO BLOCO.** Eles só acendiam com
       *    turma escolhida — é por turma que se atribui instrutor e se marca período —, e por isso o
       *    lugar deles é aqui. Deixá-los para trás teria sido **remover** função, não mover o bloco.
       */
      celula: (l) => {
        const sinais = sinaisDaDisciplina(
          { instrutoresAtribuidos: l.instrutores.length, previsaoInicio: l.previsaoInicio },
          avisoInicioDias,
          hoje,
        );
        const severidade = severidadeDaLinha(sinais);
        return (
          <span className="flex flex-col whitespace-normal">
            <span>
              {/* veste: o código da disciplina acompanha o nome, em tom secundário */}
              <span className="text-texto-suave">{l.codDisciplina}</span> {l.nomeDisciplina}
            </span>
            {severidade !== null ? (
              <span className={`text-2xs ${CLASSE_DA_SEVERIDADE[severidade] ?? ""}`}>
                {sinais.map((s) => s.texto).join(" ")}
              </span>
            ) : null}
          </span>
        );
      },
    },
    {
      chave: "ch",
      titulo: "CH prevista (TA)",
      numerica: true,
      ordenavel: true,
      valor: (l) => l.cargaHorariaTempos,
      celula: (l) => l.cargaHorariaTempos,
    },
    /*
     * ⚠️ **AS DUAS COLUNAS NOVAS SÃO DO PR 3, E ELAS RESPONDEM A PERGUNTA QUE A GRADE NÃO RESPONDIA:**
     *    *"quanto desta disciplina já foi dado nesta turma?"*. O número vem de `temposExecutados`,
     *    que `execucao_por_disciplina_ate` soma dos **lançamentos** até hoje (`RN-CRONOS-01`; D-COR-2) — nada aqui planeja.
     */
    {
      chave: "executada",
      titulo: "CH executada (TA)",
      numerica: true,
      ordenavel: true,
      valor: (l) => l.temposExecutados,
      /*
       * ⚠️ **OS EXECUTADOS JÁ SOMAM O FORA DO DSA** (a base da CHD, M1 da spec 017): o *"· Y fora do DSA"* só diz
       *    quanto deles não está no DSA (D-COR-3: *"a tela mostra separado"*).
       */
      celula: (l) => {
        const fora = foraDaLinha(l);
        return fora > 0 ? (
          <span className="flex flex-col items-end">
            <span>{l.temposExecutados}</span>
            <span className="text-texto-suave text-2xs" data-slot="fora-do-dsa-da-linha">
              · {fora} fora do DSA
            </span>
          </span>
        ) : (
          l.temposExecutados
        );
      },
    },
    {
      chave: "percentual",
      titulo: "%",
      numerica: true,
      ordenavel: true,
      /*
       * ⚠️ **SEM DENOMINADOR A ORDENAÇÃO PRECISA DE UM NÚMERO, E ELE É `-1` DE PROPÓSITO:** o
       *    percentual **não existe** quando a CH prevista é zero, e `0` o faria ordenar junto com a
       *    disciplina que tem previsão e não começou. `-1` o manda para o extremo, onde a ausência
       *    fica visível em vez de se misturar com o zero.
       */
      valor: (l) => percentualExecutado(l.cargaHorariaTempos, l.temposExecutados) ?? -1,
      celula: (l) => {
        const pct = percentualExecutado(l.cargaHorariaTempos, l.temposExecutados);
        /* veste: dica de ausência — a disciplina sem CH prevista não tem percentual, e não tem 0 % */
        return pct === null ? (
          <span className="text-texto-tenue">—</span>
        ) : (
          <span className="flex items-center justify-end gap-2" data-slot="progresso-da-disciplina">
            <BarraDeProgresso
              valor={pct}
              className="w-20"
              rotuloAcessivel={`${l.nomeDisciplina}: ${l.temposExecutados} de ${l.cargaHorariaTempos} TA`}
            />
            <span className="w-12 text-right tabular-nums">{pct} %</span>
          </span>
        );
      },
    },
    {
      chave: "periodo",
      titulo: "Período previsto",
      ordenavel: true,
      valor: (l) => l.previsaoInicio ?? "",
      /*
       * ⚠️ **O `valor` ACIMA É CHAVE DE ORDENAÇÃO E FICA EM ISO; a `celula` é EXIBIÇÃO e vira
       *    `DD/MM/AAAA`.** Os dois leem o mesmo campo, a três linhas de distância: trocar o de cima
       *    faria a tabela ordenar por DIA, sem erro nenhum e sem teste que acuse.
       */
      celula: (l) =>
        l.previsaoInicio === null ? (
          /* veste: dica de ausência — "—" sozinho não distingue vazio de zero */
          <span className="text-texto-tenue">não informado</span>
        ) : (
          <span>
            {dataParaLeitura(l.previsaoInicio)}
            {l.previsaoTermino ? ` a ${dataParaLeitura(l.previsaoTermino)}` : ""}
          </span>
        ),
    },
    {
      chave: "instrutores",
      titulo: "Instrutores",
      ordenavel: true,
      valor: (l) => l.instrutores.length,
      celula: (l) => {
        const nomes =
          l.instrutores.length === 0 ? (
            <span className="text-conflito-tinta text-xs">nenhum</span>
          ) : (
            <span className="text-xs whitespace-normal">
              {l.instrutores
                .map((i) =>
                  i.temposPrevistos === null ? i.nome : `${i.nome} (${i.temposPrevistos})`,
                )
                .join(" · ")}
            </span>
          );
        if (trocarInstrutores === null || l.turmaDisciplinaId === null) return nomes;
        /*
         * Bloco 32 («Cliques a menos» de 17/12/2026; achado FX-007 da rodada de fluxo): o nome na coluna abre a troca de
         * instrutores DAQUELA disciplina — a linha abre e o diálogo do detalhe já vem aberto, sem o clique na linha e no
         * lápis. ⚠️ Sem parada de Tab nova (`tabIndex={-1}`): pelo teclado o caminho continua o da linha (Enter) e o do
         * lápis do detalhe, como em toda tabela densa.
         */
        return (
          <button
            type="button"
            tabIndex={-1}
            className="hover:text-marca cursor-pointer text-left underline-offset-2 hover:underline"
            title="Trocar os instrutores desta disciplina"
            data-slot="trocar-instrutores-da-linha"
            onClick={(evento) => {
              evento.stopPropagation();
              trocarInstrutores(l);
            }}
          >
            {nomes}
          </button>
        );
      },
    },
    {
      chave: "situacao",
      titulo: "Situação",
      ordenavel: true,
      valor: (l) =>
        ROTULO_DA_SITUACAO[
          situacaoDaExecucao(
            {
              previstos: l.cargaHorariaTempos,
              executados: l.temposExecutados,
              previsaoTermino: l.previsaoTermino,
            },
            hoje,
          )
        ],
      celula: (l) =>
        ROTULO_DA_SITUACAO[
          situacaoDaExecucao(
            {
              previstos: l.cargaHorariaTempos,
              executados: l.temposExecutados,
              previsaoTermino: l.previsaoTermino,
            },
            hoje,
          )
        ],
    },
  ];
}

export function DisciplinasDaTurma({
  linhas,
  turmaCodigo,
  escala,
  podeEditar,
  cadastrados,
  avisoInicioDias,
  hoje,
  executadaDaTurma,
  foraDoDsa,
  podeLerInstrutores,
  habilitadosLidos,
}: {
  readonly linhas: readonly LinhaDaGradeDeDisciplinas[];
  readonly turmaCodigo: string;
  readonly escala: EscalaDeAntiguidade;
  readonly podeEditar: boolean;
  /** Os instrutores ativos, para habilitar pela turma; `null` quando a opção não se oferece (spec 044, item 16). */
  readonly cadastrados: readonly HabilitadoDaLinha[] | null;
  /**
   * O perfil tem `instrutores.ler`? Decidido no servidor (`pode`), e é o que separa o «você não vê» do «não há» nas
   * listas de instrutor do detalhe — a RLS de `instrutores` e `instrutor_disciplina` é tudo ou nada (FR-006 da spec 029).
   */
  readonly podeLerInstrutores: boolean;
  /** A leitura dos habilitados deu certo? `false` = falhou, e a lista vazia NÃO é «nenhum habilitado» (D-16). */
  readonly habilitadosLidos: boolean;
  /** Quantos dias antes do início a disciplina sem instrutor passa a avisar — de `config_parametros`. */
  readonly avisoInicioDias: number;
  readonly hoje: string;
  /**
   * A CH executada da **turma inteira**, de `vw_carga_horaria_turma` — a mesma que a seção Andamento
   * mostra. Ela entra aqui para o rodapé poder dizer **quanto não aparece** por disciplina.
   */
  readonly executadaDaTurma: number;
  readonly foraDoDsa?: ForaDoDsaDaTurma;
}) {
  const registrosDaLinha = (l: LinhaDaGradeDeDisciplinas) =>
    (l.turmaDisciplinaId === null ? undefined : foraDoDsa?.porLinha[l.turmaDisciplinaId]) ?? [];
  const foraDaLinha = (l: LinhaDaGradeDeDisciplinas) => foraDoDsaAte(registrosDaLinha(l), hoje);
  /*
   * ⚠️ **`aberta` VEM DO GANCHO, NUNCA DA PROPRIEDADE DO SERVIDOR, e isso foi medido na fatia (b):**
   *    é parâmetro **visual** (`avisaServidor: false`), e lido do servidor o detalhe **nunca abria**,
   *    com a URL certa.
   * ⚠️ **E O RECUO PARA O VALOR DO SERVIDOR SAIU EM 17/10/2026** (conferência do PR #67). Ele existia
   *    "para o primeiro desenho", mas reaplicava a cópia velha sempre que a URL ficava sem `aberta`:
   *    chegando com `?aberta=X` — ou depois de gravar no detalhe, que revalida a ficha —, fechar zerava
   *    a URL e o recuo reabria X. O gancho já traz o valor do endereço no primeiro desenho, como em
   *    `/disciplinas`.
   */
  const [aberta, definirAberta] = useParametro(ROTA_DA_FICHA_DA_TURMA, "aberta");
  const abertas = aberta === "" ? [] : [aberta];
  /*
   * O pedido de trocar instrutores pelo nome na coluna (Bloco 32): o painel da linha renasce com o diálogo aberto. É estado
   * efêmero de interface — o diálogo aberto não é endereço —, por isso fica fora da URL.
   */
  const [pedido, definirPedido] = React.useState<{ codigo: string; vez: number } | null>(null);
  const trocarInstrutores = podeEditar
    ? (l: LinhaDaGradeDeDisciplinas) => {
        definirPedido((antes) => ({ codigo: l.codigo, vez: (antes?.vez ?? 0) + 1 }));
        if (aberta !== l.codigo) void definirAberta(l.codigo);
      }
    : null;

  /*
   * ⚠️ **OS DOIS INDICADORES TAMBÉM VIERAM DE `/disciplinas`**, onde eram os únicos que dependiam de
   *    turma escolhida. "Sem instrutor" é a pergunta que quem olha a grade de uma turma faz primeiro,
   *    e no catálogo do curso ela não tinha resposta — era um aviso no lugar de um número.
   */
  const indicadores = indicadoresDaGrade(
    linhas.map((l) => ({
      previstos: l.cargaHorariaTempos,
      executados: l.temposExecutados,
      previsaoTermino: l.previsaoTermino,
      instrutoresAtribuidos: l.instrutores.length,
    })),
    hoje,
  );

  /*
   * ⚠️ **A DIFERENÇA É SUBTRAÇÃO DE DUAS LEITURAS, E NÃO UMA REGRA**: o total da turma menos o que
   *    as disciplinas conseguem explicar. Ela não mora em `lib/dominio/` porque não há regra a
   *    preservar aqui — há duas views com grãos diferentes, e a tela diz qual é o resto.
   */
  const semUnidadeDeEnsino = Math.max(executadaDaTurma - indicadores.chCumpridaTempos, 0);

  return (
    <div className="flex flex-col gap-2">
      {/*
        Bloco 22 (spec 038, TC-013): os rótulos saíram de `--texto-tenue` (4,17:1, abaixo dos 4,5:1 do texto comum) para
        `--texto-suave`, como o resto da linha.
      */}
      <p className="text-texto-suave text-sm" data-slot="indicadores-da-turma">
        <span className="text-texto-suave">Disciplinas na grade:</span> {indicadores.disciplinas}
        {" · "}
        <span className="text-texto-suave">sem instrutor:</span>{" "}
        <span className={indicadores.semInstrutor > 0 ? "text-conflito-tinta" : undefined}>
          {indicadores.semInstrutor}
        </span>
        {" · "}
        <span className="text-texto-suave">CH prevista (TA):</span> {indicadores.chPrevistaTempos}
      </p>

      <TabelaDensa
        rotulo={`Disciplinas de ${turmaCodigo}`}
        linhas={linhas}
        colunas={colunas(hoje, avisoInicioDias, foraDaLinha, trocarInstrutores)}
        chaveLinha={(l) => l.codigo}
        densidade="compacta"
        motivoDoVazio="sem-dado"
        // ⚠️ Quem decide abrir ou fechar é a tabela, pelo mesmo `abertas` (conferência do PR #67).
        aoAlternarLinha={(l, abrir) => void definirAberta(abrir ? l.codigo : null)}
        abertas={abertas}
        detalhe={(l) =>
          l.turmaDisciplinaId === null ? (
            <p className="text-texto-suave text-sm" data-slot="sem-linha-de-turma">
              Esta disciplina não está na grade desta turma.
            </p>
          ) : (
            /*
             * ⚠️ **O INVÓLUCRO EXISTE PARA O TESTE PODER ESPERAR POR ELE, e isso não é enfeite.** Os
             *    percursos de ponta a ponta precisam de um sinal de que o detalhe **terminou de
             *    desenhar** antes de clicar dentro dele; sem um alvo estável, o jeito seria esperar
             *    por tempo — e teste que decide por tempo não prova nada (achado 9 do Épico 3). É o
             *    mesmo papel do `detalhe-da-disciplina` na tela de disciplinas, com nome próprio
             *    porque o conteúdo aqui é só o que é por turma.
             */
            <div className="flex flex-col gap-4" data-slot="detalhe-da-disciplina-da-turma">
              <PainelDePeriodo
                turmaDisciplinaId={l.turmaDisciplinaId}
                previsaoInicio={l.previsaoInicio}
                previsaoTermino={l.previsaoTermino}
                podeEditar={podeEditar}
              />

              <PainelDeInstrutores
                key={pedido?.codigo === l.codigo ? `pedido-${pedido.vez}` : "painel"}
                abrirEdicaoAoMontar={pedido?.codigo === l.codigo}
                turmaDisciplinaId={l.turmaDisciplinaId}
                nomeDaDisciplina={l.nomeDisciplina}
                cadastrados={cadastrados}
                cargaHorariaTempos={l.cargaHorariaTempos}
                modoDaDisciplina={l.modoAtribuicaoPadrao}
                atribuidos={l.instrutores}
                habilitados={l.habilitados}
                doCartao={l.doCartao}
                divisaoLida={l.divisaoLida}
                unidades={l.unidades}
                escala={escala}
                podeEditar={podeEditar}
                podeLerInstrutores={podeLerInstrutores}
                habilitadosLidos={habilitadosLidos}
              />

              {foraDoDsa ? (
                <TaForaDoDsa
                  turmaCodigo={turmaCodigo}
                  turmaDisciplinaId={l.turmaDisciplinaId}
                  registros={registrosDaLinha(l)}
                  instrutores={l.habilitados}
                  podeLerInstrutores={podeLerInstrutores}
                  habilitadosLidos={habilitadosLidos}
                  escala={escala}
                  podeGravar={foraDoDsa.podeGravar}
                  hoje={hoje}
                />
              ) : null}
            </div>
          )
        }
      />

      {/*
        ⚠️ **O RODAPÉ EXISTE PARA SER CONFERIDO CONTRA A SEÇÃO ANDAMENTO** (`SC-005`, cenário 7): as
           duas partes da tela somam execução por caminhos diferentes, e quem olha tem direito de
           comparar uma com a outra sem abrir o banco.
        ⚠️ **ELAS PODEM NÃO FECHAR POR DOIS MOTIVOS DE DESENHO, E OS DOIS ESTÃO MEDIDOS** — nenhum
           deles é defeito, e é por isso que o rótulo diz **«nesta grade»**:

           | Diferença | Por quê |
           |---|---|
           | a **prevista** do Andamento é maior | `vw_carga_horaria_turma.chr_curricular` soma a CH de **todas as disciplinas ativas do CURSO** (medido na definição da view, 04/10/2026), e a grade desta turma pode não ter todas — a base real tem 210 linhas de `turma_disciplina` para 175 disciplinas em 28 turmas |
           | a **executada** por disciplina é menor | `vw_disciplinas_execucao` soma por **unidade de ensino**, e lançamento com `unidade_ensino_id` nula entra no total da turma e **não** entra em disciplina nenhuma. As 1.566 linhas do ETL estão nesse estado, ratificado por Bernardo em 08/09/2026 (*"o ETL deve ser o retrato fiel da origem, sem preenchimentos inventados"*) |

        ⚠️ **A SEGUNDA É DITA NA TELA, COM O NÚMERO; A PRIMEIRA, NO RÓTULO.** Preencher a UE é a
           aplicação do cruzamento, pendência do Épico 2 — não desta fatia —, e inventar uma regra
           para a primeira seria criar regra de negócio nova, que este épico não faz.
        ⚠️ **A FRASE SÓ APARECE COM DIFERENÇA POSITIVA.** Diferença negativa seria soma por
           disciplina maior que a da turma, que não é o caso conhecido; afirmar sobre ela aqui seria
           inventar explicação para o que não foi medido.
        ⚠️ **E O CASO POSITIVO DELA NÃO É SEMEÁVEL EM TESTE:** a catraca `reg_aula_ue_so_nula_no_historico`
           **recusa** lançamento novo sem unidade de ensino, de propósito, e só as linhas migradas a
           têm nula. Ele se observa no banco **local**, com a carga do ETL — está no roteiro de
           conferência do PR 3.
      */}
      <p className="text-texto-suave text-sm" data-slot="rodape-das-disciplinas">
        <span className="text-texto-suave">Σ nesta grade — CH prevista:</span>{" "}
        <span data-rodape="prevista">{indicadores.chPrevistaTempos}</span> TA
        {" · "}
        <span className="text-texto-suave">CH executada:</span>{" "}
        <span data-rodape="executada">{indicadores.chCumpridaTempos}</span> TA
      </p>

      {semUnidadeDeEnsino > 0 ? (
        <p className="text-atrasado-tinta text-sm" data-slot="lancamentos-sem-unidade">
          {semUnidadeDeEnsino} TA lançados sem unidade de ensino não aparecem por disciplina.
        </p>
      ) : null}
    </div>
  );
}
