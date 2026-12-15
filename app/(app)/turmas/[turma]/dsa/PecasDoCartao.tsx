/**
 * As duas peças comuns aos cartões do DSA — lançar e editar (spec 040, item 5; TC-015 e TC-017).
 *
 * > *"aproveita pra simplificar e melhorar o layout um pouco os cartões de lançamento do DSA."* — Bernardo Villas Boas,
 * > 15/12/2026
 *
 * ⚠️ **NENHUM CAMPO SUMIU**: o que quase nenhum lançamento usa fica recolhido, e o recolhido **abre sozinho** quando tem
 *    valor (o gravado, ao editar) ou quando a recusa do servidor é dele. Recolhido por escolha, o rótulo diz que há valor.
 * ⚠️ **AS AÇÕES FICAM À VISTA NO PÉ**, em ícones no canto inferior esquerdo (RT-1, Blocos 15 e 16): é o conteúdo que rola.
 *    A recusa e os avisos moram no pé, para a resposta nunca ficar fora da vista.
 */
"use client";

import * as React from "react";
import { ChevronDown } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";

/**
 * O conteúdo do diálogo dos cartões: rola por dentro, e o campo em foco nunca para atrás do pé.
 *
 * ⚠️ **COM O PÉ, O DIÁLOGO NÃO TEM RESPIRO EMBAIXO** (TC-019): o respiro é o do pé. A margem negativa que o compensava
 *    encolhia o formulário, e o pé grudado subia por cima do último campo, com uma faixa vazia abaixo dele. Sem o pé
 *    (a *Licença ou parada*, a leitura incompleta), o respiro é o de sempre.
 */
export const CLASSE_DO_CARTAO =
  "max-h-[90vh] min-w-0 grid-cols-[minmax(0,1fr)] gap-2 overflow-y-auto scroll-pb-20 p-5 has-[[data-slot=pe-do-cartao]]:pb-0 sm:max-w-2xl";

export function Recolhivel({
  rotulo,
  temValor,
  temErro = false,
  slot,
  children,
}: {
  readonly rotulo: string;
  readonly temValor: boolean;
  readonly temErro?: boolean;
  readonly slot: string;
  readonly children: React.ReactNode;
}) {
  const [escolha, definirEscolha] = React.useState<boolean | null>(null);
  /* Aberto por ter valor, FICA aberto: apagar o último caractere do campo não pode fechá-lo debaixo de quem digita. */
  if (temValor && escolha === null) definirEscolha(true);
  const aberto = temErro || (escolha ?? temValor);
  return (
    <Collapsible
      open={aberto}
      onOpenChange={definirEscolha}
      data-slot={slot}
      className="flex min-w-0 flex-col gap-2"
    >
      <CollapsibleTrigger asChild>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="h-auto max-w-full justify-start gap-1 self-start px-1 py-1 text-left whitespace-normal"
        >
          <ChevronDown aria-hidden="true" className={aberto ? "rotate-180" : undefined} />
          {rotulo}
          {!aberto && temValor ? " — preenchido" : ""}
        </Button>
      </CollapsibleTrigger>
      <CollapsibleContent className="flex min-w-0 flex-col gap-2">{children}</CollapsibleContent>
    </Collapsible>
  );
}

export function PeDoCartao({
  rotulo,
  slot,
  mensagens,
  children,
}: {
  readonly rotulo: string;
  readonly slot: string;
  /** A recusa e os avisos da gravação, acima dos ícones. */
  readonly mensagens: React.ReactNode;
  readonly children: React.ReactNode;
}) {
  return (
    <div
      className="bg-superficie border-borda sticky bottom-0 z-10 -mx-5 flex flex-col gap-2 border-t px-5 py-2"
      data-slot="pe-do-cartao"
    >
      <div className="flex max-h-40 flex-col gap-1 overflow-y-auto empty:hidden">{mensagens}</div>
      <div
        role="group"
        aria-label={rotulo}
        className="flex flex-wrap items-center justify-start gap-2"
        data-slot={slot}
      >
        {children}
      </div>
    </div>
  );
}
