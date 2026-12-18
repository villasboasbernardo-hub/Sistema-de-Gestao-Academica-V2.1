/**
 * Os cartões de indicadores da ficha da turma — **juntos, do mesmo tamanho e do mesmo desenho** (RT-7 do Bloco 10,
 * spec 025, D-5 a D-7; FR-001.3).
 *
 * > *"Cartões de andamento (CH prevista, CH executada, progresso, saldo/capacidade em TA), tempos reserva (AEC, TAD, TR)
 * > e avaliações todos juntos, mesmo padrão."* — Bernardo Villas Boas, 24/10/2026
 *
 * ⚠️ **AQUI NÃO SE CALCULA NADA.** O andamento chega de `andamentoDaTurma` (o único lugar que decide `emAtraso`,
 *    `SC-006` da spec 012), os tetos de `tetosDaTurma` (SC-003 da spec 014) e as avaliações de `contagemDeAvaliacoes`.
 *    Esta folha escolhe frases — as mesmas de `SecaoDeAndamento`, `CardsDeTetos` e `CardDeAvaliacoes`, que ela
 *    substitui.
 * ⚠️ **OITO CARTÕES, UMA GRADE SÓ**: os três grupos são `display: contents`, então os cartões participam da MESMA grade
 *    e a linha dá a mesma altura a todos — e cada grupo continua com o marcador que os testes leem
 *    (`andamento-da-turma`, `tetos-da-turma`, `card-de-avaliacoes`).
 * ⚠️ **O QUE NÃO É INDICADOR FICA FORA DOS CARTÕES** (D-6): dias parados, Estudo Individual e Apoio Individualizado numa
 *    linha logo abaixo.
 * ⚠️ **A TURMA EAD NÃO CONTA TA** (D-7; D-16 da spec 024): no lugar dos cartões, o aviso da Divisão de Ensino a
 *    Distância.
 * ⚠️ **NÚMERO E MINI GRÁFICO, SEM TEXTO À VISTA** (Bloco 30, spec 046, item 8, 16/12/2026): a explicação da conta foi para
 *    a dica e para o leitor de tela (`explicacao` do `CardKpi`). Fica escrito só o que pede providência.
 * ⚠️ **SEM MARCADOR DE CLIENTE.** O ícone de editar o previsto chega montado (`EdicaoDoPrevisto`).
 */
import type { ReactNode } from "react";

import { BadgeStatus } from "@/components/ciaara/badge-status";
import { CardKpi } from "@/components/ciaara/card-kpi";
import { BarraDeProgresso } from "@/components/ciaara/barra-de-progresso";
import { Medidor } from "@/components/ciaara/medidor";
import {
  FRASE_DA_SITUACAO_DO_SALDO,
  ROTULO_DA_SITUACAO_DO_SALDO,
  TOM_DA_SITUACAO_DO_SALDO,
  type Andamento,
} from "@/lib/dominio/andamento-da-turma";
import type { Tom } from "@/lib/design/vocabulario";
import type { ContagemDeAvaliacoes } from "@/lib/dominio/avaliacoes/contagem";
import { AVISO_DE_TURMA_EAD } from "@/lib/dominio/dsa/ead-puro";
import type { CardDeTeto, Categoria, TetosDaTurma } from "@/lib/dominio/tetos-da-turma";
import { dataParaLeitura, instanteComHoraParaLeitura } from "@/lib/formato/data";
import {
  enderecoDaAbaDaTurma,
  enderecoDasAvaliacoesDaTurma,
} from "@/lib/navegacao/endereco-de-turma";

import { emTa, NOME_DA_CATEGORIA, type AutoriaDoPrevisto } from "./CardsDeTetos";

/** `+32` · `-12` — o sinal do saldo é informação, e o positivo também precisa aparecer. */
function comSinal(valor: number): string {
  return valor > 0 ? `+${valor}` : String(valor);
}

/** `1 dia` · `4 dias` · `-3 dias` — o plural olha o módulo, senão `-1` sairia "dias". */
function emDias(valor: number): string {
  return `${valor} ${Math.abs(valor) === 1 ? "dia" : "dias"}`;
}

/** A frase de degradação, no lugar do número que não existe (`RN-DEG-01`). */
function Frase({ children, slot }: { readonly children: ReactNode; readonly slot: string }) {
  return <span data-andamento={slot}>{children}</span>;
}

/** O percentual inteiro de «feitas de previstas»; nulo sem previstas (RN-DEG-01: não é zero). */
function percentualDe(feitas: number, previstas: number): number | null {
  return previstas > 0 ? Math.round((feitas / previstas) * 100) : null;
}

/** Palestras e APOINST: «1 de 4» com o anel, levando à aba delas. */
function CartaoDeContagem({
  slot,
  rotulo,
  contagem,
  href,
  explicacao,
}: {
  readonly slot: string;
  readonly rotulo: string;
  readonly contagem: { readonly feitas: number; readonly previstas: number };
  readonly href: string;
  readonly explicacao: string;
}) {
  return (
    <div
      className="h-full"
      data-slot={slot}
      data-feitas={contagem.feitas}
      data-previstas={contagem.previstas}
    >
      <CardKpi
        compacto
        rotulo={rotulo}
        valor={contagem.previstas === 0 ? "—" : `${contagem.feitas} de ${contagem.previstas}`}
        href={href}
        dica={explicacao}
        explicacao={explicacao}
        grafico={
          <Medidor
            valor={percentualDe(contagem.feitas, contagem.previstas)}
            rotuloAcessivel={`${rotulo}: ${contagem.feitas} de ${contagem.previstas}`}
          />
        }
      />
    </div>
  );
}

/** O cartão de AEC, TAD ou TR — os dois percentuais, nesta ordem: do previsto e do máximo (D-TETO-3). */
function CartaoDeTeto({
  categoria,
  card,
  ano,
  autoria,
  edicao,
}: {
  readonly categoria: Categoria;
  readonly card: CardDeTeto;
  readonly ano: number;
  readonly autoria: AutoriaDoPrevisto;
  readonly edicao: ReactNode;
}) {
  const previsto =
    card.previsto === "nao_definido" ? (
      <span data-teto="previsto-nao-definido">previsto não definido</span>
    ) : (
      <span data-teto="do-previsto">
        {emTa(card.cumprido)} de {emTa(card.previsto)} previstos
        {card.percentualDoPrevisto === null ? "" : ` (${card.percentualDoPrevisto} %)`}
      </span>
    );

  let maximo: ReactNode;
  if (card.maximo === "sem_ch_curricular") {
    maximo = <span data-teto="sem-ch">sem CH curricular — máximo não calculável</span>;
  } else if (card.maximo === "parametro_nao_cadastrado") {
    maximo = <span data-teto="sem-parametro">parâmetro não cadastrado para {ano}</span>;
  } else {
    maximo = (
      <span data-teto="do-maximo">
        {emTa(card.cumprido)} de {emTa(card.maximo.valor)} máximos
        {card.percentualDoMaximo === null ? "" : ` (${card.percentualDoMaximo} %)`}
        <span data-teto="origem">
          {" "}
          · {card.maximo.origem === "curriculo" ? "currículo" : "norma"}
        </span>
      </span>
    );
  }

  const barra = card.barra;
  const marcador =
    barra === null || barra.marcadorDoPrevisto === null || barra.maximo <= 0
      ? null
      : Math.max(0, Math.min(100, (barra.marcadorDoPrevisto / barra.maximo) * 100));

  return (
    <div data-teto-card={categoria} className="h-full">
      <CardKpi
        compacto
        rotulo={NOME_DA_CATEGORIA[categoria]}
        valor={`${emTa(card.cumprido)} TA`}
        acao={edicao}
        grafico={
          barra ? (
            <div
              className="min-w-16 flex-1"
              data-teto="barra"
              data-maximo={barra.maximo}
              data-previsto={barra.marcadorDoPrevisto ?? ""}
            >
              {/*
               * Bloco 32 (DS-002; resposta 2 de Bernardo, 17/12/2026): barra, e não anel. O anel ficou só para «N de M»
               *    (avaliações, palestras, APOINST); aqui a barra mede o máximo, o risco marca o previsto, e qualquer alerta
               *    pinta a faixa — o «acima do previsto» não sai mais em verde.
               */}
              <BarraDeProgresso
                valor={card.percentualDoMaximo}
                rotuloAcessivel={`${NOME_DA_CATEGORIA[categoria]}: ${emTa(card.cumprido)} de ${emTa(barra.maximo)} TA no máximo${barra.marcadorDoPrevisto === null ? "" : `; previsto ${emTa(barra.marcadorDoPrevisto)} TA`}`}
                tom={card.alertas.length > 0 ? "atrasado" : "executado"}
                marcador={marcador}
                className="mt-3 h-3"
              />
            </div>
          ) : null
        }
        explicacao={
          <>
            <p data-teto="linha">
              {previsto} · {maximo}
            </p>
            {autoria ? (
              <p data-teto="autoria">
                previsto alterado por {autoria.nome} em {instanteComHoraParaLeitura(autoria.em)}
              </p>
            ) : null}
          </>
        }
        detalhe={
          card.maximo === "parametro_nao_cadastrado" || card.maximo === "sem_ch_curricular" ? (
            maximo
          ) : card.alertas.length > 0 ? (
            <p role="status" className="text-atrasado-tinta font-medium" data-teto="alertas">
              {card.alertas
                .map((a) => (a === "acima_do_previsto" ? "acima do previsto" : "acima do máximo"))
                .join(" · ")}
            </p>
          ) : null
        }
      />
    </div>
  );
}

export function IndicadoresDaTurma({
  andamento,
  dataTermino,
  comecaEm,
  execucaoSeparada,
  avisoDaContagem,
  tetos,
  ano,
  autoria,
  edicao,
  avaliacoes,
  palestras,
  apoinst,
  turmaCodigo,
  situacaoDaTurma,
  cargaNaoLida = false,
}: {
  readonly andamento: Andamento;
  /**
   * Bloco 21 (spec 037, TC-003): a carga (prevista ou executada até hoje) não foi lida — os cartões de CH, progresso e
   * saldo NÃO saem: eles diriam «0 TA» e «Dentro do previsto» sobre uma leitura que falhou. Fica a situação e a frase.
   */
  readonly cargaNaoLida?: boolean;
  /** Bloco 17 (item 1): a situação da turma — o cartão tingido na cor dela. */
  readonly situacaoDaTurma: {
    readonly valor: string;
    readonly rotulo: string;
    readonly tom: Tom;
    readonly arquivada: boolean;
  };
  /** O término **gravado na turma** — é ele que a frase de `sem_termino` manda informar. */
  readonly dataTermino: string | null;
  /** O primeiro dia da conta do saldo, quando ele ainda não chegou (`RN-SALDO-01`); nulo = conta de amanhã. */
  readonly comecaEm: string | null;
  /** *"45 TA executados · 40 no DSA · 5 fora do DSA"* (D-COR-3), quando há TA fora do DSA. */
  readonly execucaoSeparada: string | null;
  /** A semipresencial sem marca presencial (ou sem etapa) conta tudo — e diz o que falta (spec 024). */
  readonly avisoDaContagem: string | null;
  readonly tetos: TetosDaTurma;
  readonly ano: number;
  readonly autoria: Readonly<Record<Categoria, AutoriaDoPrevisto>>;
  /** O ícone de editar o previsto de cada categoria, para quem pode (montado na página). */
  readonly edicao?: Partial<Record<Categoria, ReactNode>>;
  /** A contagem do card de avaliações; `null` quando a turma não tem o quadro (EAD, ou sem leitura). */
  readonly avaliacoes: ContagemDeAvaliacoes | null;
  /** As AEC previstas no currículo; `null` quando a leitura falhou ou o perfil não lê atividades. */
  readonly palestras: { readonly feitas: number; readonly previstas: number } | null;
  /** As APOINST do PROENS e as planejadas da turma; `null` como acima. */
  readonly apoinst: { readonly feitas: number; readonly previstas: number } | null;
  readonly turmaCodigo: string;
}) {
  const cartaoDaSituacao = (
    <div className="h-full" data-slot="cartao-da-situacao" data-situacao={situacaoDaTurma.valor}>
      <CardKpi
        compacto
        tom={situacaoDaTurma.tom}
        rotulo="Situação"
        valor={situacaoDaTurma.rotulo}
        {...(situacaoDaTurma.arquivada ? { detalhe: <span>Arquivada</span> } : {})}
      />
    </div>
  );

  if (cargaNaoLida && andamento.situacaoDaCapacidade !== "controle_da_dead") {
    return (
      <section
        aria-labelledby="titulo-dos-indicadores"
        className="flex flex-col gap-2"
        data-slot="andamento-nao-lido"
      >
        <h2 id="titulo-dos-indicadores" className="text-texto text-base font-semibold">
          Andamento
        </h2>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
          {cartaoDaSituacao}
        </div>
        <p role="alert" className="text-conflito-tinta text-sm">
          Não consegui ler a carga horária desta turma agora: CH, progresso e saldo ficam sem número
          e sem veredito até a página ser recarregada.
        </p>
      </section>
    );
  }

  if (andamento.situacaoDaCapacidade === "controle_da_dead") {
    return (
      <section
        aria-labelledby="titulo-dos-indicadores"
        className="flex flex-col gap-2"
        data-slot="andamento-da-turma"
      >
        <h2 id="titulo-dos-indicadores" className="text-texto text-base font-semibold">
          Andamento
        </h2>
        {/* Bloco 17 (item 1): a situação da turma também na EAD — ela não conta TA, mas tem situação. */}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
          {cartaoDaSituacao}
        </div>
        {/* O mesmo aviso diz por que não há DSA nem planilha na barra (Q-13 da spec 013): um texto só na página. */}
        <div data-slot="andamento-ead">
          <p className="text-texto-suave max-w-prose text-sm" data-slot="dsa-turma-ead">
            {AVISO_DE_TURMA_EAD}
          </p>
        </div>
      </section>
    );
  }

  const {
    prevista,
    executada,
    restante,
    percentual,
    saldo,
    saldoEmDias,
    capacidade,
    capacidadeDiaria,
    diasUteis,
  } = andamento;
  const situacao = andamento.situacaoDoSaldo;
  const calculada = andamento.situacaoDaCapacidade === "calculada";
  const razaoCurta =
    andamento.situacaoDaCapacidade === "sem_termino" ? "sem término" : "sem regime vigente";
  const fraseDosDiasUteis = `${comecaEm === null ? "de amanhã" : `de ${dataParaLeitura(comecaEm)}`}${dataTermino === null ? "" : ` a ${dataParaLeitura(dataTermino)}`}, sem feriados, licenças e dias parados`;
  const tipos = tetos.ead ? [] : Object.entries(tetos.diasParados.porTipo);

  return (
    <section
      aria-labelledby="titulo-dos-indicadores"
      className="flex flex-col gap-3"
      data-slot="indicadores-da-turma"
    >
      <div className="flex flex-wrap items-center gap-3">
        <h2 id="titulo-dos-indicadores" className="text-texto text-base font-semibold">
          Andamento
        </h2>
        {/*
          ⚠️ A TARJA É O VEREDITO DO SALDO (`RN-SALDO-01`, Bloco 17), decidido pelo módulo puro: só na turma ativa com
             capacidade calculada. Alerta, nunca bloqueio (`RN-DEG-02`).
        */}
        {situacao !== null ? (
          <span
            className="flex items-center gap-2 text-sm"
            data-slot={situacao === "atrasada" ? "em-atraso" : "situacao-do-saldo"}
            data-situacao-do-saldo={situacao}
          >
            <BadgeStatus
              tom={TOM_DA_SITUACAO_DO_SALDO[situacao]}
              rotulo={ROTULO_DA_SITUACAO_DO_SALDO[situacao]}
            />
            <span className="text-texto-suave">{FRASE_DA_SITUACAO_DO_SALDO[situacao]}</span>
          </span>
        ) : null}
      </div>

      {avisoDaContagem ? (
        <p role="status" className="text-atrasado-tinta text-sm" data-slot="aviso-da-contagem">
          {avisoDaContagem}
        </p>
      ) : null}

      <div
        className="grid auto-rows-fr grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6"
        data-slot="grade-de-indicadores"
      >
        {/* Bloco 17 (item 1): a situação da turma é um cartão na cor dela, com o texto dentro. */}
        {cartaoDaSituacao}
        <div className="contents" data-slot="andamento-da-turma">
          <div data-andamento="prevista" className="h-full">
            <CardKpi compacto rotulo="CH prevista" valor={`${prevista} TA`} />
          </div>
          <div data-andamento="executada" className="h-full">
            <CardKpi
              compacto
              rotulo="CH executada"
              valor={`${executada} TA`}
              {...(execucaoSeparada
                ? {
                    dica: execucaoSeparada,
                    explicacao: <p data-slot="execucao-separada">{execucaoSeparada}</p>,
                  }
                : {})}
            />
          </div>
          <div data-andamento="restante" className="h-full">
            <CardKpi
              compacto
              rotulo="CH restante"
              valor={`${restante} TA`}
              dica="prevista − executada"
              explicacao="prevista − executada"
            />
          </div>
          <div data-andamento="percentual" className="h-full">
            <CardKpi
              compacto
              rotulo="Progresso"
              valor={percentual === null ? "—" : `${percentual} %`}
              grafico={
                percentual === null || andamento.semLancamentos ? null : (
                  <Medidor
                    valor={percentual}
                    tom={andamento.emAtraso ? "atrasado" : "executado"}
                    rotuloAcessivel={`Progresso da turma: ${percentual}% da carga prevista`}
                  />
                )
              }
              detalhe={
                percentual === null ? (
                  <Frase slot="sem-prevista">Sem carga curricular lançada.</Frase>
                ) : andamento.semLancamentos ? (
                  <Frase slot="sem-lancamentos">Nenhuma aula dada ainda.</Frase>
                ) : null
              }
            />
          </div>
          <div data-andamento="dias-uteis" className="h-full">
            <CardKpi
              compacto
              rotulo="Dias úteis até o término"
              valor={diasUteis === null ? "—" : diasUteis}
              {...(calculada ? {} : { unidade: razaoCurta })}
              dica={fraseDosDiasUteis}
              explicacao={fraseDosDiasUteis}
            />
          </div>
          <div data-andamento="disponivel" className="h-full">
            <CardKpi
              compacto
              rotulo="CH disponível até o término"
              valor={capacidade === null ? "—" : `${capacidade} TA`}
              {...(calculada ? {} : { unidade: razaoCurta })}
              explicacao={
                /*
                  ⚠️ SPEC 029 (`FR-005.4`, D-13): COM O TA/DIA VARIANDO DE SEMANA PARA SEMANA (o regime do relógio do
                     DSA), a capacidade diz a FAIXA — «8 a 9 TA/dia» —, e não o TA/dia do primeiro dia útil.
                */
                capacidadeDiaria !== null && diasUteis !== null ? (
                  <span data-andamento="capacidade">
                    {andamento.faixaDiaria === null
                      ? capacidadeDiaria
                      : `${andamento.faixaDiaria.minima} a ${andamento.faixaDiaria.maxima}`}{" "}
                    TA/dia · {diasUteis} dias úteis
                    {dataTermino === null ? "" : ` até ${dataParaLeitura(dataTermino)}`}
                  </span>
                ) : null
              }
            />
          </div>
          <div data-andamento="saldo" className="h-full">
            <CardKpi
              compacto
              rotulo="Saldo de CH"
              valor={saldo === null ? "—" : `${comSinal(saldo)} TA`}
              {...(situacao !== null ? { tom: TOM_DA_SITUACAO_DO_SALDO[situacao] } : {})}
              {...(calculada ? {} : { unidade: razaoCurta })}
              detalhe={
                andamento.situacaoDaCapacidade === "sem_termino" ? (
                  <Frase slot="sem-termino">Sem data de término: informe-a em Editar turma.</Frase>
                ) : andamento.situacaoDaCapacidade === "sem_regime" ? (
                  <Frase slot="sem-regime">Sem regime vigente para a modalidade.</Frase>
                ) : situacao !== null ? (
                  <span className="font-medium" data-andamento="situacao-do-saldo">
                    {ROTULO_DA_SITUACAO_DO_SALDO[situacao]}
                  </span>
                ) : null
              }
              explicacao={
                calculada ? (
                  <>
                    <span>
                      disponível − restante · em dias:{" "}
                      <span data-andamento="saldo-em-dias">{emDias(saldoEmDias ?? 0)}</span>
                    </span>
                    {andamento.semanaDeAula !== null ? (
                      <span data-andamento="semana-de-aula" className="block">
                        uma semana de aula = {andamento.semanaDeAula} TA
                      </span>
                    ) : null}
                  </>
                ) : null
              }
            />
          </div>
        </div>

        {tetos.ead ? null : (
          <div className="contents" data-slot="tetos-da-turma">
            {(["aec", "tad", "tr"] as const).map((c) => (
              <CartaoDeTeto
                key={c}
                categoria={c}
                card={tetos.cards[c]}
                ano={ano}
                autoria={autoria[c]}
                edicao={edicao?.[c] ?? null}
              />
            ))}
          </div>
        )}

        {avaliacoes ? (
          <div
            className="h-full"
            data-slot="card-de-avaliacoes"
            data-aplicadas={avaliacoes.aplicadas}
            data-previstas={avaliacoes.previstas}
          >
            <CardKpi
              compacto
              rotulo="Avaliações"
              valor={`${avaliacoes.aplicadas} de ${avaliacoes.previstas}`}
              href={enderecoDasAvaliacoesDaTurma(turmaCodigo)}
              grafico={
                <Medidor
                  valor={percentualDe(avaliacoes.aplicadas, avaliacoes.previstas)}
                  rotuloAcessivel={`Avaliações: ${avaliacoes.aplicadas} aplicadas de ${avaliacoes.previstas} previstas no currículo`}
                />
              }
              explicacao={
                <>
                  <p data-avaliacoes="n-de-m">
                    {avaliacoes.aplicadas} aplicadas de {avaliacoes.previstas} previstas no
                    currículo
                    {avaliacoes.previstas > 0
                      ? ` (${Math.round((avaliacoes.aplicadas / avaliacoes.previstas) * 100)} %)`
                      : ""}
                  </p>
                  {avaliacoes.od > 0 ? (
                    <p data-avaliacoes="od">
                      + {avaliacoes.od}{" "}
                      {avaliacoes.od === 1 ? "avaliação contínua" : "avaliações contínuas"} (OD)
                    </p>
                  ) : null}
                  <p data-avaliacoes="vistas">
                    vistas realizadas {avaliacoes.vistasRealizadas} de {avaliacoes.vistasPrevistas}
                  </p>
                  {avaliacoes.disciplinasArbitradas > 0 ? (
                    <p data-avaliacoes="arbitradas">
                      {avaliacoes.disciplinasArbitradas}{" "}
                      {avaliacoes.disciplinasArbitradas === 1 ? "disciplina" : "disciplinas"} com
                      quantidade arbitrada pela Divisão
                    </p>
                  ) : null}
                </>
              }
              detalhe={
                avaliacoes.disciplinasNaoDefinidas > 0 ? (
                  <p
                    role="status"
                    className="text-atrasado-tinta font-medium"
                    data-avaliacoes="nao-definido"
                  >
                    {avaliacoes.disciplinasNaoDefinidas}{" "}
                    {avaliacoes.disciplinasNaoDefinidas === 1 ? "disciplina" : "disciplinas"} sem
                    previsto definido
                  </p>
                ) : null
              }
            />
          </div>
        ) : null}

        {palestras ? (
          <CartaoDeContagem
            slot="card-de-palestras"
            rotulo="Palestras e visitas"
            contagem={palestras}
            href={enderecoDaAbaDaTurma(turmaCodigo, "palestras")}
            explicacao="cumpridas, das previstas no currículo"
          />
        ) : null}
        {apoinst ? (
          <CartaoDeContagem
            slot="card-de-apoinst"
            rotulo="APOINST"
            contagem={apoinst}
            href={enderecoDaAbaDaTurma(turmaCodigo, "apoinst")}
            explicacao="realizadas, das previstas no PROENS e planejadas para a turma"
          />
        ) : null}
      </div>

      {tetos.ead ? null : (
        <dl className="text-texto flex flex-wrap gap-x-6 gap-y-1 text-sm" data-slot="fora-da-cht">
          <div className="flex gap-2" data-teto="dias-parados">
            <dt className="text-texto-suave">Dias parados</dt>
            <dd>
              {tipos.length === 0
                ? "nenhum"
                : tipos.map(([tipo, v]) => `${tipo} ${emTa(v.tempos)}`).join(" · ")}
            </dd>
          </div>
          <div className="flex gap-2" data-teto="estudo-individual">
            <dt className="text-texto-suave">Estudo Individual</dt>
            <dd>
              {emTa(tetos.estudoIndividual.cumprido)} TA · referências:{" "}
              {tetos.estudoIndividual.referencias
                .map((r) => `${r.percentual === null ? "—" : `${r.percentual} %`} ${r.rotulo}`)
                .join("; ")}
            </dd>
          </div>
          <div className="flex gap-2" data-teto="apoio-individualizado">
            <dt className="text-texto-suave">Apoio Individualizado</dt>
            <dd>{emTa(tetos.apoioIndividualizado.cumprido)} TA</dd>
          </div>
        </dl>
      )}
    </section>
  );
}
