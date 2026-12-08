/**
 * **Excluir a turma COM registros** — o ícone do Admin na ficha da turma (spec 035, D-E21; FR-034).
 *
 * > *"Admin pode excluir qualquer turma. Antes, um diálogo mostra o que será apagado (contagem de semanas do DSA, aulas,
 * > avaliações, atividades, APOINST, designações, cronograma, alocações) e exige digitar o nome da turma para confirmar.
 * > Apaga tudo em cascata, numa transação. A exclusão fica registrada no histórico."* — Bernardo Villas Boas, 08/12/2026
 *
 * ⚠️ **AS CONTAGENS VÊM DO BANCO** (`contagens_da_turma`, lidas pela página) e a exclusão as confere de novo na mesma
 *    transação; o rastro (quem, quando, turma, contagens) vai ANTES do DELETE, numa trilha imutável.
 * ⚠️ **O CÓDIGO DIGITADO É O DA TURMA** (como as demais exclusões), conferido aqui e de novo pelo banco.
 * ⚠️ **A AÇÃO CHEGA POR PROPRIEDADE** (Princípio XI): componente não importa Server Action.
 */
"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

import { BotaoDeIcone } from "@/components/ciaara/botao-de-icone";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { codigoConfere } from "@/lib/dominio/exclusao-permanente";

/** O rótulo de cada contagem, na ordem em que o diálogo as mostra (só as que não são zero aparecem). */
export const ROTULO_DA_CONTAGEM: readonly (readonly [string, string])[] = [
  ["semanas_do_dsa", "semanas do DSA salvas ou publicadas"],
  ["aulas", "aulas"],
  ["avaliacoes", "avaliações"],
  ["sessoes", "sessões de aplicação"],
  ["vistas", "vistas de avaliação"],
  ["atividades", "atividades (AEC, TAD, TR, Estudo Individual, APOINST…)"],
  ["apoinst", "APOINST planejadas"],
  ["apoinst_eventos", "vínculos com eventos do PROENS"],
  ["marcacoes", "marcações à mão"],
  ["ta_fora_do_dsa", "TA fora do DSA"],
  ["designacoes", "designações de instrutor"],
  ["linhas_da_grade", "linhas da grade de disciplinas"],
  ["cronograma_linhas", "linhas do cronograma"],
  ["cronograma_celulas", "células do cronograma"],
  ["alocacoes", "alocações de sala"],
  ["dias_parados", "dias parados"],
  ["vigencias_de_regime", "vigências de regime"],
  ["trocas_de_situacao", "trocas de situação"],
  ["arquivamentos", "arquivamentos e desarquivamentos"],
];

export type RespostaDaExclusaoComRegistros =
  { readonly ok: true; readonly destino?: string } | { readonly ok: false; readonly erro: string };

export function ExclusaoComRegistros({
  id,
  codigo,
  contagens,
  excluir,
}: {
  readonly id: string;
  readonly codigo: string;
  /** As contagens lidas do banco; `null` = a leitura falhou (o ícone fica desabilitado — `RN-DEG-01`). */
  readonly contagens: Readonly<Record<string, number>> | null;
  readonly excluir: (entrada: {
    id: string;
    codigoConfirmacao: string;
  }) => Promise<RespostaDaExclusaoComRegistros>;
}) {
  const router = useRouter();
  const [aberto, definirAberto] = React.useState(false);
  const [digitado, definirDigitado] = React.useState("");
  const [erro, definirErro] = React.useState<string | null>(null);
  const [enviando, iniciar] = React.useTransition();
  const campo = React.useId();

  if (contagens === null) {
    return (
      <BotaoDeIcone
        acao="excluir"
        rotulo={`Excluir a turma ${codigo} com os registros dela`}
        variante="destrutivo"
        indisponivel="não foi possível conferir os registros"
        data-slot="excluir-turma-com-registros"
        data-bloqueado="true"
      />
    );
  }
  const itens = ROTULO_DA_CONTAGEM.filter(([chave]) => (contagens[chave] ?? 0) > 0);
  const confirmar = () =>
    iniciar(async () => {
      definirErro(null);
      const resposta = await excluir({ id, codigoConfirmacao: digitado.trim() });
      if (!resposta.ok) {
        definirErro(resposta.erro);
        return;
      }
      definirAberto(false);
      router.push(resposta.destino ?? "/turmas");
      router.refresh();
    });

  return (
    <AlertDialog open={aberto} onOpenChange={(v) => !enviando && definirAberto(v)}>
      <AlertDialogTrigger asChild>
        <BotaoDeIcone
          acao="excluir"
          rotulo={`Excluir a turma ${codigo} com os registros dela`}
          variante="destrutivo"
          data-slot="excluir-turma-com-registros"
        />
      </AlertDialogTrigger>
      <AlertDialogContent data-slot="dialogo-de-exclusao-com-registros">
        <AlertDialogHeader>
          <AlertDialogTitle>Excluir a turma {codigo} e tudo o que ela tem?</AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="flex flex-col gap-2 text-sm">
              <p>
                Isto apaga, de vez e numa transação só, a turma e os registros abaixo. A exclusão
                fica no histórico (quem, quando, a turma e estas contagens), e não se desfaz.
              </p>
              {itens.length === 0 ? (
                <p className="text-texto-suave">A turma não tem registro nenhum.</p>
              ) : (
                <ul className="list-disc pl-5" data-slot="contagens-da-exclusao">
                  {itens.map(([chave, rotulo]) => (
                    <li key={chave} data-contagem={chave}>
                      <strong>{contagens[chave]}</strong> {rotulo}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div className="flex flex-col gap-1">
          <Label htmlFor={campo}>Digite o código da turma para confirmar</Label>
          <Input
            id={campo}
            value={digitado}
            onChange={(e) => definirDigitado(e.target.value)}
            autoComplete="off"
            placeholder={codigo}
            data-slot="codigo-da-exclusao-com-registros"
          />
          {erro ? (
            <p role="alert" className="text-conflito-tinta text-sm">
              {erro}
            </p>
          ) : null}
        </div>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={enviando}>Cancelar</AlertDialogCancel>
          <AlertDialogAction
            className={buttonVariants({ variant: "destructive" })}
            disabled={enviando || !codigoConfere(digitado, codigo)}
            onClick={(e) => {
              e.preventDefault();
              confirmar();
            }}
            data-slot="confirmar-exclusao-com-registros"
          >
            {enviando ? "Excluindo…" : "Excluir permanentemente"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
