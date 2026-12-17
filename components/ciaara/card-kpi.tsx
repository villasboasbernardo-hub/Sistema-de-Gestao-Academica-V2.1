/**
 * Indicador — número grande, rótulo, unidade e variação (`RF-DS-02`, `FR-004`).
 *
 * ⚠️ SEM MARCADOR DE CLIENTE. Ele não tem interação nenhuma, e o documento 23 §3.1 o marca como
 * *não*. Um `"use client"` por precaução aqui contaminaria toda a subárvore de quem o importasse.
 *
 * ⚠️ ELE NÃO CALCULA NADA. Quem divide, soma ou compara é quem chama — `FR-020` e documento 24.
 * Um indicador que soubesse somar seria um indicador que precisa saber o que está somando.
 *
 * ⚠️ A VARIAÇÃO DECLARA O SENTIDO, NÃO O SINAL. Uma queda de 5% pode ser boa ou ruim conforme o
 * indicador — carga horária ociosa que cai é boa; instrutor habilitado que cai é ruim — e o
 * componente não tem como saber qual. Quem chama diz se a variação é favorável.
 *
 * ⚠️ **É O ÚNICO DESENHO DE CARTÃO DE INDICADOR** (RT-7 do Bloco 10, spec 025: *"cartões de indicadores juntos, mesmo
 * tamanho e padrão"*). O que não cabe no valor vai em `detalhe` (a barra, a frase de degradação, o previsto e o
 * máximo), DENTRO do cartão — nunca numa linha solta abaixo dele, que deixava um cartão mais alto que o vizinho. Numa
 * grade, todos têm a altura da linha (`h-full`). A ação do cartão (o ícone *Editar* do previsto) vai em `acao`, no
 * canto, e o cartão que leva a outro lugar recebe `href`.
 *
 * ⚠️ **NÚMERO E DESENHO À VISTA, EXPLICAÇÃO NA DICA** (Bloco 30, spec 046, item 8): o mini gráfico vai em `grafico`, ao
 * lado do número; a frase que explica a conta vai em `explicacao`, lida pelo leitor de tela e fora da vista. O que pede
 * providência (acima do máximo, sem previsto) continua em `detalhe`, escrito.
 */
import type * as React from "react";
import Link from "next/link";
import { cn } from "cn";
import { TrendingDownIcon, TrendingUpIcon } from "lucide-react";

import { TONS } from "@/components/ciaara/badge-status";
import { Card, CardContent } from "@/components/ui/card";
import type { Tom } from "@/lib/design/vocabulario";

export type Variacao = {
  /** O número já formatado por quem chama — o componente não formata nada. */
  readonly texto: string;
  /** Se esta variação é boa para ESTE indicador. Não é o sinal do número. */
  readonly favoravel: boolean;
};

export type CardKpiProps = {
  readonly rotulo: string;
  readonly valor: string | number;
  readonly unidade?: string;
  readonly variacao?: Variacao;
  /** O que vai abaixo do valor, dentro do cartão (RT-7). */
  readonly detalhe?: React.ReactNode;
  /** O mini gráfico, ao lado do número. */
  readonly grafico?: React.ReactNode;
  /** A explicação da conta: fora da vista, para o leitor de tela (a dica do cartão é `dica`). */
  readonly explicacao?: React.ReactNode;
  /** A dica ao passar o ponteiro, em texto puro. */
  readonly dica?: string;
  /** Um ícone de ação no canto do cartão (ex.: *Editar* do previsto). */
  readonly acao?: React.ReactNode;
  /** O cartão inteiro leva a este endereço (ex.: a aba Avaliações da turma). */
  readonly href?: string;
  /** Bloco 17 (RT-7): o cartão no mínimo necessário — menos respiro e o número menor. */
  readonly compacto?: boolean;
  /** Bloco 17: o cartão tingido na cor de um tom (ex.: a situação da turma), com o texto dentro. */
  readonly tom?: Tom;
  readonly className?: string;
};

export function CardKpi({
  rotulo,
  valor,
  unidade,
  variacao,
  detalhe,
  grafico,
  explicacao,
  dica,
  acao,
  href,
  compacto = false,
  tom,
  className,
}: CardKpiProps) {
  const Seta = variacao?.favoravel ? TrendingUpIcon : TrendingDownIcon;

  const cartao = (
    <Card
      data-slot="card-kpi"
      data-compacto={compacto ? "" : undefined}
      data-tom={tom}
      title={dica}
      className={cn(
        "h-full gap-0",
        compacto ? "py-2" : "py-4",
        tom ? TONS[tom] : undefined,
        href ? "hover:bg-marca-suave" : undefined,
        className,
      )}
    >
      <CardContent className={cn("flex h-full flex-col gap-1", compacto ? "px-3" : "px-4")}>
        <div className="flex items-start justify-between gap-2">
          <p className={cn("text-sm font-medium", tom ? undefined : "text-texto-suave")}>
            {rotulo}
          </p>
          {acao ?? null}
        </div>
        <div className="flex flex-1 items-center justify-between gap-2">
          <p className="flex flex-wrap items-baseline gap-1">
            <span
              className={cn(
                "leading-none font-semibold tabular-nums",
                compacto ? "text-xl" : "text-kpi",
              )}
            >
              {valor}
            </span>
            {unidade ? (
              /* veste: a unidade do indicador — texto estático, nunca o valor (FR-031) */
              <span className="text-texto-tenue text-2xs font-medium">{unidade}</span>
            ) : null}
          </p>
          {grafico ?? null}
        </div>
        {explicacao ? (
          <div className="sr-only" data-slot="explicacao-do-kpi">
            {explicacao}
          </div>
        ) : null}
        {variacao ? (
          <p
            className={cn(
              "flex items-center gap-1 text-xs font-medium",
              variacao.favoravel ? "text-executado-tinta" : "text-atrasado-tinta",
            )}
          >
            {/* ⚠️ A COR NÃO É A ÚNICA CODIFICAÇÃO (`FR-025`): a seta e o texto dizem o mesmo, e
                os dois sobrevivem à impressão em preto e branco. */}
            <Seta aria-hidden="true" className="size-3.5" />
            <span>{variacao.texto}</span>
            <span className="sr-only">
              {variacao.favoravel ? "variação favorável" : "variação desfavorável"}
            </span>
          </p>
        ) : null}
        {detalhe ? (
          <div className="text-texto-suave flex flex-col gap-1 text-xs" data-slot="detalhe-do-kpi">
            {detalhe}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );

  return href ? (
    <Link href={href} className="rounded-ciaara block h-full" data-slot="card-kpi-link">
      {cartao}
    </Link>
  ) : (
    cartao
  );
}
