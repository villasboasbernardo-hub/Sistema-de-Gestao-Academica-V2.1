/**
 * A aba Importar (spec 035, US7) — Server Component, só para quem tem `cronograma:editar`: o formulário de envio com a prévia
 * (folha `Importar`), as pendências abertas de todas as importações (folha `Pendencias`) e as últimas importações.
 */
import { dataParaLeitura } from "@/lib/formato/data";

import type { TurmaDoCronograma } from "./consulta";
import { Importar } from "./Importar";
import { lerEscala, lerImportacoes, lerInstrutores, lerPendencias, type Cliente } from "./leitura";
import { Pendencias } from "./Pendencias";

export async function Importacao({
  supabase,
  ano,
  turmas,
}: {
  readonly supabase: Cliente;
  readonly ano: number;
  readonly turmas: readonly TurmaDoCronograma[];
}) {
  const [pendencias, importacoes, instrutores, escala] = await Promise.all([
    lerPendencias(supabase),
    lerImportacoes(supabase),
    lerInstrutores(supabase),
    lerEscala(supabase),
  ]);
  const abertas = pendencias.dados.filter((p) => p.situacao === "aberta");
  const turmaPorId = new Map(turmas.map((t) => [t.id, t.codigo]));
  return (
    <div className="flex flex-col gap-6" data-slot="importacao-do-cronograma">
      <Importar ano={ano} />
      <Pendencias
        pendencias={abertas.map((p) => ({
          ...p,
          turmaCodigo: p.turmaId ? (turmaPorId.get(p.turmaId) ?? null) : null,
        }))}
        instrutores={instrutores.dados
          .filter((i) => i.ativo)
          .map((i) => ({
            id: i.id,
            pg: i.pg,
            especialidade: i.especialidade ?? null,
            nomeCompleto: i.nomeCompleto,
            nomeDeGuerra: i.nomeDeGuerra,
            antiguidadeDeclarada: i.antiguidadeDeclarada ?? null,
          }))}
        escala={escala}
      />
      {pendencias.erro ? (
        <p role="alert" className="text-conflito-tinta text-sm">
          {pendencias.erro}
        </p>
      ) : null}
      <section className="flex flex-col gap-1" data-slot="importacoes">
        <h2 className="text-texto text-sm font-semibold">Importações ({importacoes.length})</h2>
        {importacoes.length === 0 ? (
          <p className="text-texto-suave text-sm">Nenhuma importação gravada ainda.</p>
        ) : (
          <table className="w-full border-collapse text-xs" aria-label="Importações">
            <thead>
              <tr className="bg-superficie-2 text-texto-suave">
                {["Quando", "Tipo", "Arquivo", "Versão", "Resumo"].map((c) => (
                  <th
                    key={c}
                    scope="col"
                    className="border-borda border-b p-1 text-left font-medium"
                  >
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {importacoes.map((i) => (
                <tr key={i.id} data-importacao={i.codigo}>
                  <td className="border-borda border-b p-1 tabular-nums">
                    {dataParaLeitura(i.criadoEm.slice(0, 10))}
                  </td>
                  <td className="border-borda border-b p-1 uppercase">{i.tipo}</td>
                  <td className="border-borda border-b p-1">{i.nomeArquivo}</td>
                  <td className="border-borda border-b p-1">{i.versao ?? "—"}</td>
                  <td className="border-borda text-texto-suave border-b p-1">
                    {JSON.stringify(i.resumo).slice(0, 160)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
