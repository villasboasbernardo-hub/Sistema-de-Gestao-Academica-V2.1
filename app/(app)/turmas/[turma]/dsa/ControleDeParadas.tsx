"use client";

/**
 * «Parar dia» e «Desfazer» no DSA — `FR-023` a `FR-028.1` da spec 014.
 *
 * ⚠️ **AS AÇÕES CHEGAM POR PROPRIEDADE** (Princípio XI). ⚠️ **A OPÇÃO «TODAS AS TURMAS» SÓ APARECE PARA
 *    QUEM TEM `calendario.criar` ou `licenca_de_todas_as_turmas.criar`** (spec 044) — e a ação recusa mesmo assim (Q-8). ⚠️ **Desfazer inativa** (regra 4). ⚠️ Os campos
 *    são de `FormularioDeParada` (spec 040), o mesmo que o cartão de lançamento abre.
 * ⚠️ **O FERIADO DA SEMANA TAMBÉM ESTÁ NA FAIXA** (spec 023, FR-001 a FR-004): parar o dia de todas as turmas grava
 *    no calendário, e só daqui (ou da aba Calendário) ele se desfaz. O *Desfazer* do feriado e o das paradas GLOBAIS
 *    aparecem para quem tem `calendario.editar` (`podeDesfazerGlobal`) ou, só na licença, para quem tem
 *    `licenca_de_todas_as_turmas.editar` (`podeDesfazerLicenca`) — o banco recusaria os outros —, e o do
 *    feriado pede confirmação: ele libera o dia em todas as turmas que alcança.
 * ⚠️ **O FORMULÁRIO ABRE NUM DIÁLOGO** (spec 022, Bloco 7, FR-002): até o Bloco 7 ele abria abaixo do botão. A recusa e
 *    o pedido de confirmação ficam no diálogo; a resposta da gravação, abaixo da barra.
 * ⚠️ **DUAS PEÇAS DESDE O BLOCO 15** (spec 030, `FR-010`, D-19): o ícone *Parar dia* com o diálogo (`PararDia`) mora na
 *    **barra** do DSA, no grupo de lançamento — *"mover para a barra de ícones do canto superior direito (…) o Parar
 *    dia"*, Bernardo Villas Boas, 29/10/2026 —, e as paradas e os feriados da semana com o *Desfazer*
 *    (`ParadasDaSemana`) ficam abaixo do cabeçalho, onde estavam.
 */
import { useRouter } from "next/navigation";
import * as React from "react";

import { BotaoDeIcone } from "@/components/ciaara/botao-de-icone";
import { DialogoConfirmacao } from "@/components/ciaara/dialogo-confirmacao";
import { DialogoDeFormulario } from "@/components/ciaara/dialogo-de-formulario";
import { ehLicencaDeTodas } from "@/lib/dominio/calendario";
import { dataParaLeitura } from "@/lib/formato/data";

import { FormularioDeParada, type ParadasDoDsa, type RespostaDaParada } from "./FormularioDeParada";

export type ParadaNaSemana = {
  readonly data: string;
  readonly tipo: string;
  readonly motivo: string;
  readonly global: boolean;
  readonly taInicial: number | null;
  readonly tempos: number | null;
  readonly destino: "feriado" | "dia_parado" | "atividade";
  readonly codigo: string;
};

/** Spec 023: a linha do calendário de dia inteiro da semana (`FeriadoNaFaixa` da leitura). */
export type FeriadoDaFaixa = {
  readonly codigo: string;
  readonly data: string;
  readonly descricao: string;
  readonly tipo: string | null;
  /** O tipo está na coluna (e não só no prefixo do nome): é o que o banco lê para saber se é licença. */
  readonly tipoGravado: boolean;
  readonly restrito: boolean;
  readonly turmasEscolhidas: number;
};

/** O nome sem o prefixo «<sigla> — » que o «Parar dia» escreve, para a sigla não sair duas vezes. */
function nomeSemPrefixo(f: FeriadoDaFaixa): string {
  return f.tipo !== null && f.descricao.startsWith(`${f.tipo} — `)
    ? f.descricao.slice(f.tipo.length + 3)
    : f.descricao;
}

/** A licença de todas as turmas também é linha do calendário: o nome que a pessoa lê é o da licença (spec 044, item 2). */
const ehLicenca = (f: FeriadoDaFaixa) => ehLicencaDeTodas({ tipo: f.tipo, turmasEscolhidas: 0 });
const desfazerComNome = (f: FeriadoDaFaixa) =>
  `Desfazer ${ehLicenca(f) ? "a licença" : "o feriado"} de ${dataParaLeitura(f.data)}`;

/** A frase da confirmação (FR-003). */
export function consequenciaDeDesfazerFeriado(f: FeriadoDaFaixa): string {
  return f.restrito
    ? `Isso libera o dia nas ${f.turmasEscolhidas} turma${f.turmasEscolhidas === 1 ? "" : "s"} escolhida${f.turmasEscolhidas === 1 ? "" : "s"}. A linha fica inativa no calendário — nada é apagado.`
    : "Isso libera o dia em todas as turmas. A linha fica inativa no calendário — nada é apagado.";
}

/** O ícone *Parar dia* e o diálogo do formulário — na barra do DSA (Bloco 15, D-19). */
export function PararDia({
  turmaId,
  paradas,
  diaInicial,
  aoResponder,
}: {
  readonly turmaId: string;
  readonly paradas: ParadasDoDsa;
  /** O dia em que o diálogo abre: hoje, se a semana o tem; senão o primeiro dela. */
  readonly diaInicial: string;
  /** A resposta da gravação, que a barra publica abaixo dela, em largura total. */
  readonly aoResponder: (texto: string) => void;
}) {
  return (
    <DialogoDeFormulario
      titulo="Parar dia"
      slot="formulario-de-parada"
      gatilho={<BotaoDeIcone acao="parar-dia" rotulo="Parar dia" data-slot="parar-dia" />}
    >
      {(fechar) => (
        <FormularioDeParada
          turmaId={turmaId}
          paradas={paradas}
          inicial={{ data: diaInicial }}
          aoGravar={aoResponder}
          aoFechar={fechar}
        />
      )}
    </DialogoDeFormulario>
  );
}

/**
 * As paradas e os feriados de dia inteiro da semana, com o *Desfazer* — abaixo do cabeçalho (Bloco 15, D-19). Sem
 * nenhum, nada é desenhado.
 */
export function ParadasDaSemana({
  turmaId,
  podeDesfazerGlobal = false,
  podeDesfazerLicenca = false,
  paradas,
  feriados = [],
  desfazerParada,
}: {
  readonly turmaId: string;
  /** Spec 023 (FR-002, FR-004): `calendario.editar` — o *Desfazer* do feriado e das paradas globais. */
  readonly podeDesfazerGlobal?: boolean;
  /** Spec 044 (item 2): desfaz a LICENÇA de todas as turmas, e não o feriado. */
  readonly podeDesfazerLicenca?: boolean;
  readonly paradas: readonly ParadaNaSemana[];
  /** Spec 023 (FR-001): os feriados de dia inteiro da semana que alcançam a turma. */
  readonly feriados?: readonly FeriadoDaFaixa[];
  readonly desfazerParada: (entrada: unknown) => Promise<RespostaDaParada>;
}) {
  const router = useRouter();
  const [resposta, setResposta] = React.useState<string | null>(null);
  const [gravando, iniciar] = React.useTransition();

  const desfazer = (
    p: Pick<ParadaNaSemana, "destino" | "codigo">,
    respostaCerta = "Licença desfeita.",
  ) =>
    iniciar(async () => {
      const r = await desfazerParada({ turmaId, destino: p.destino, codigo: p.codigo });
      setResposta(r.ok ? respostaCerta : r.erro);
      if (r.ok) router.refresh();
    });

  if (paradas.length === 0 && feriados.length === 0 && resposta === null) return null;
  return (
    <div className="flex flex-col gap-2" data-slot="controle-de-paradas">
      <div className="flex flex-wrap items-center gap-2">
        {paradas.map((p) => (
          <span
            key={p.codigo}
            className="border-borda bg-conformidade-fundo text-conformidade-tinta rounded-ciaara inline-flex items-center gap-2 border px-2 py-0.5 text-xs"
            data-parada={p.codigo}
          >
            {dataParaLeitura(p.data)} · {p.tipo}: {p.motivo}
            {p.taInicial === null
              ? " (dia inteiro)"
              : ` (tempos ${p.taInicial} a ${p.taInicial + (p.tempos ?? 1) - 1})`}
            {p.global ? " · todas as turmas" : ""}
            {p.global &&
            !podeDesfazerGlobal &&
            !(
              podeDesfazerLicenca && ehLicencaDeTodas({ tipo: p.tipo, turmasEscolhidas: 0 })
            ) ? null : (
              <BotaoDeIcone
                acao="desfazer"
                rotulo={`Desfazer a licença de ${dataParaLeitura(p.data)}`}
                variante="fantasma"
                className="size-6"
                onClick={() => desfazer(p)}
                disabled={gravando}
                data-slot="desfazer-parada"
              />
            )}
          </span>
        ))}
        {feriados.map((f) => (
          <span
            key={f.codigo}
            className="border-borda bg-conformidade-fundo text-conformidade-tinta rounded-ciaara inline-flex items-center gap-2 border px-2 py-0.5 text-xs"
            data-feriado={f.codigo}
          >
            {dataParaLeitura(f.data)} · {f.tipo ?? "Calendário"}: {nomeSemPrefixo(f)} (dia inteiro)
            {f.restrito ? " · turmas escolhidas" : " · todas as turmas"}
            {podeDesfazerGlobal ||
            (podeDesfazerLicenca &&
              f.tipoGravado &&
              ehLicencaDeTodas({ tipo: f.tipo, turmasEscolhidas: f.turmasEscolhidas })) ? (
              <DialogoConfirmacao
                titulo={`${desfazerComNome(f)}?`}
                consequencia={consequenciaDeDesfazerFeriado(f)}
                rotuloConfirmar="Desfazer"
                aoConfirmar={() =>
                  desfazer(
                    { destino: "feriado", codigo: f.codigo },
                    `${ehLicenca(f) ? "Licença desfeita" : "Feriado desfeito"}: o dia está liberado.`,
                  )
                }
              >
                <BotaoDeIcone
                  acao="desfazer"
                  rotulo={desfazerComNome(f)}
                  variante="fantasma"
                  className="size-6"
                  disabled={gravando}
                  data-slot="desfazer-feriado"
                />
              </DialogoConfirmacao>
            ) : null}
          </span>
        ))}
      </div>

      {resposta ? (
        /*
          ⚠️ Slot PRÓPRIO (Bloco 15): a resposta do *Parar dia* agora sai da barra (`resposta-da-parada`), e as duas podem
             estar na tela ao mesmo tempo — parar e, em seguida, desfazer.
        */
        <p role="status" className="text-texto text-sm" data-slot="resposta-do-desfazer">
          {resposta}
        </p>
      ) : null}
    </div>
  );
}
