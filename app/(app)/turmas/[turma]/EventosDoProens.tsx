/**
 * Bloco 30 (spec 046, item 9) — as APOINST do PROENS ligadas à turma, na aba «APOINST»: o que o cartão da turma conta.
 * Só leitura; incluir, alterar e vincular continuam em Atividades → APOINST (o catálogo do ano).
 *
 * ⚠️ «NÃO HÁ» × «NÃO FOI POSSÍVEL LER» (gotcha 4): a falha é dita; sem evento ligado, a seção não sai.
 */
import { BadgeStatus } from "@/components/ciaara/badge-status";
import { pode } from "@/lib/autorizacao/matriz";
import { lerCatalogoDoAno } from "@/lib/cronograma/ler-apoinst";
import { eventosDaTurma } from "@/lib/dominio/apoinst/da-turma";
import { ROTULO_DA_SITUACAO_DO_EVENTO } from "@/lib/dominio/apoinst/eventos";
import { intervaloDeDatas } from "@/lib/formato/data";
import { criarClienteDeServidor } from "@/lib/supabase/server";

import { TOM_DA_SITUACAO_DO_EVENTO } from "../../cronograma/VisaoDeApoinst";
import type { ContextoDaTurmaNasAbas } from "./contexto-das-abas";

export async function EventosDoProens({ contexto }: { readonly contexto: ContextoDaTurmaNasAbas }) {
  if (contexto.ead || !pode(contexto.permissoes, "atividades_nao_letivas", "ler")) return null;
  const catalogo = await lerCatalogoDoAno(await criarClienteDeServidor(), contexto.anoLetivo);
  if (catalogo.erro !== null) {
    return (
      <p
        role="alert"
        className="text-conflito-tinta text-sm"
        data-slot="eventos-do-proens-sem-leitura"
      >
        Não foi possível ler as APOINST do PROENS agora. Recarregue a página.
      </p>
    );
  }
  const eventos = eventosDaTurma({
    turmaId: contexto.turmaId,
    eventos: catalogo.eventos,
    execucoes: catalogo.execucoes,
    hoje: contexto.hoje,
  });
  if (eventos.length === 0) return null;
  return (
    <section className="flex flex-col gap-2" data-slot="eventos-do-proens">
      <h2 className="text-texto text-sm font-semibold">Previstas no PROENS {contexto.anoLetivo}</h2>
      <div className="border-borda overflow-x-auto rounded-md border">
        <table className="w-full border-collapse text-sm" aria-label="APOINST do PROENS da turma">
          <thead>
            <tr className="bg-superficie-2 text-texto-suave">
              {["Atividade", "Época", "Situação", "Data no DSA"].map((c) => (
                <th key={c} scope="col" className="border-borda border-b p-2 text-left font-medium">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {eventos.map((e) => {
              const data = e.realizada ?? e.programada;
              return (
                <tr key={e.id} data-evento={e.codigo} data-situacao={e.situacao}>
                  <td className="border-borda border-b p-2">{e.atividade}</td>
                  <td className="border-borda border-b p-2 whitespace-nowrap">{e.epocaTexto}</td>
                  <td className="border-borda border-b p-2 whitespace-nowrap">
                    <BadgeStatus
                      tom={TOM_DA_SITUACAO_DO_EVENTO[e.situacao]}
                      rotulo={ROTULO_DA_SITUACAO_DO_EVENTO[e.situacao]}
                    />
                  </td>
                  <td className="border-borda border-b p-2 whitespace-nowrap tabular-nums">
                    {data ? intervaloDeDatas(data.inicio, data.fim) : "—"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
