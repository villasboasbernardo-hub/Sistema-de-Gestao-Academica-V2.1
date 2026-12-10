/**
 * O rodapé do DSA **na tela** — as mesmas informações do papel (`RF-DSA-06`,
 * `RF-PDF-01`), no visual do sistema: tokens do tema, claro e escuro, sem faixa, logo nem cor
 * institucional, que ficam **só** no `/print/dsa`.
 *
 * ⚠️ **O DADO É O MESMO OBJETO DO PAPEL** (`montarDocumentoDoDsa`): quadro de CH acumulada, técnicas
 * usadas e as assinaturas pela data da semana. Aqui não se calcula nada — só se escreve.
 *
 * ⚠️ **O CABEÇALHO DA TELA SAIU NO BLOCO 15** (spec 030, `FR-009`): o quadro *Semana do curso · Período · Alunos* era a
 * terceira vez em que a semana aparecia; a semana e o período foram para a linha única sob o título, e os alunos ficam
 * no papel (`/print/dsa`), que não muda.
 *
 * ⚠️ **AS ASSINATURAS SÃO EDITÁVEIS, E SÓ PARA A IMPRESSÃO** (item 4 da conferência do PR #40,
 * 08/10/2026): a rubrica é a folha `RubricaEditavel`, e o que se edita vai para o `/print/dsa` pelo
 * endereço do botão *Imprimir* — nunca para o banco. Ver `AssinaturasEditaveis.tsx`.
 */
import { rubricaResolvida } from "@/lib/dominio/dsa/assinatura-editada";
import { NOTA_DO_ESTUDO_INDIVIDUAL } from "@/lib/dominio/dsa/impressao";

import type { DadosDoDocumento } from "../../../../print/dsa/documento";
import { RubricaEditavel } from "./AssinaturasEditaveis";

export function RodapeDaSemana({
  dados,
  nomeDeQuemImprime,
  quadroNaoLido = false,
}: {
  readonly dados: DadosDoDocumento;
  readonly nomeDeQuemImprime: string | null;
  /** Bloco 21 (TC-002): a leitura do acumulado falhou — «não consegui ler», nunca «nenhuma disciplina lançada». */
  readonly quadroNaoLido?: boolean;
}) {
  return (
    <section
      aria-label="Carga horária, técnicas e assinaturas"
      className="rounded-ciaara border-borda bg-superficie flex flex-col gap-3 border p-3"
      data-slot="rodape-da-semana"
    >
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
        <div className="flex min-w-0 flex-col gap-2">
          <h2 className="text-sm font-semibold text-texto">Carga horária</h2>
          {quadroNaoLido ? (
            <p role="alert" className="text-sm text-conflito-tinta" data-slot="quadro-nao-lido">
              Não consegui ler a carga horária acumulada agora — recarregue a página.
            </p>
          ) : dados.quadroDeCh.length === 0 ? (
            <p className="text-sm text-texto-suave">Nenhuma disciplina lançada nesta semana.</p>
          ) : (
            <table className="w-full text-sm" data-slot="tela-quadro-de-ch">
              <thead>
                <tr className="border-b border-borda text-left text-xs text-texto-suave">
                  <th scope="col" className="py-1 pr-2 font-medium">
                    Cód.
                  </th>
                  <th scope="col" className="py-1 pr-2 font-medium">
                    Disciplina
                  </th>
                  <th scope="col" className="py-1 pr-2 text-right font-medium">
                    CH prevista
                  </th>
                  <th scope="col" className="py-1 text-right font-medium">
                    CH cumprida
                  </th>
                </tr>
              </thead>
              <tbody>
                {dados.quadroDeCh.map((d) => (
                  <tr key={d.codigo} className="border-b border-borda last:border-0">
                    <td className="py-1 pr-2 font-semibold whitespace-nowrap">{d.codigo}</td>
                    <td className="py-1 pr-2">{d.nome}</td>
                    <td className="py-1 pr-2 text-right tabular-nums">{d.prevista}</td>
                    <td className="py-1 text-right font-semibold tabular-nums">{d.cumprida}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {dados.legenda.length > 0 ? (
            <p className="text-xs text-texto-suave" data-slot="tela-legenda">
              <span className="font-medium text-texto">Técnicas de ensino: </span>
              {dados.legenda.map((i) => `${i.sigla} — ${i.nome}`).join("; ")}
            </p>
          ) : null}
          <p className="text-xs text-texto-suave">{NOTA_DO_ESTUDO_INDIVIDUAL}</p>
          {/*
            ⚠️ **O «LANÇADO À FRENTE» SAIU DO RODAPÉ DA TELA** (item 3 da conferência do PR #40,
               decisão de Bernardo Villas Boas, 08/10/2026). O cálculo (`taLancadoAFrente`) não mudou
               e o papel (`/print/dsa`) continua dizendo a frase; só a tela deixou de repeti-la aqui.
          */}
        </div>
        <div className="flex min-w-0 flex-col gap-2" data-slot="tela-assinaturas">
          <h2 className="text-sm font-semibold text-texto">Assinaturas</h2>
          <RubricaEditavel
            lado="esquerda"
            titulo="assinatura à esquerda"
            resolvida={rubricaResolvida(dados.assinaturas.esquerda, nomeDeQuemImprime)}
          />
          <RubricaEditavel
            lado="direita"
            titulo="assinatura à direita"
            resolvida={rubricaResolvida(dados.assinaturas.direita, nomeDeQuemImprime)}
          />
        </div>
      </div>
    </section>
  );
}
