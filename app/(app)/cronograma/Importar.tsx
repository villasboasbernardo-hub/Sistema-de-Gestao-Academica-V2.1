/**
 * O envio do CRONOS ou do PROENS com a PRÉVIA das diferenças antes de gravar (spec 035, US7, FR-019) — folha de cliente. O
 * arquivo fica no estado da folha e é reenviado na confirmação; o servidor recomputa tudo (o cliente não decide o que grava).
 */
"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import {
  confirmarImportacao,
  preverImportacao,
  type PreviaSerializavel,
} from "@/lib/acoes/cronograma-importacao";
import { diaMes } from "@/lib/formato/data";

export function Importar({ ano }: { readonly ano: number }) {
  const router = useRouter();
  const [arquivo, definirArquivo] = React.useState<File | null>(null);
  const [previa, definirPrevia] = React.useState<PreviaSerializavel | null>(null);
  const [escolhidas, definirEscolhidas] = React.useState<ReadonlySet<string>>(new Set());
  const [erro, definirErro] = React.useState<string | null>(null);
  const [mensagem, definirMensagem] = React.useState<string | null>(null);
  const [ocupado, iniciar] = React.useTransition();

  const dados = (): FormData | null => {
    if (!arquivo) return null;
    const f = new FormData();
    f.set("arquivo", arquivo);
    f.set("ano", String(ano));
    return f;
  };

  const prever = () => {
    const f = dados();
    if (!f) {
      definirErro("Escolha o arquivo .xlsx.");
      return;
    }
    definirErro(null);
    definirMensagem(null);
    iniciar(async () => {
      const r = await preverImportacao(f);
      if (!r.ok) {
        definirErro(r.erro);
        definirPrevia(null);
        return;
      }
      definirPrevia(r.previa);
      definirEscolhidas(
        new Set(r.previa.abas.filter((a) => a.turma && !a.semMudanca).map((a) => a.turma!.id)),
      );
    });
  };

  const confirmar = () => {
    const f = dados();
    if (!f || !previa) return;
    f.set("md5", previa.md5);
    f.set("turmas", [...escolhidas].join(","));
    definirErro(null);
    iniciar(async () => {
      const r = await confirmarImportacao(f);
      if (!r.ok) {
        definirErro(r.erro);
        return;
      }
      definirMensagem(r.mensagem);
      definirPrevia(null);
      definirArquivo(null);
      router.refresh();
    });
  };

  return (
    <section className="flex flex-col gap-3" data-slot="importar-cronograma">
      <h2 className="text-texto text-sm font-semibold">
        Importar o CRONOS ou o Calendário PROENS ({ano})
      </h2>
      <p className="text-texto-suave text-sm">
        Envie o arquivo <code>.xlsx</code>. A prévia mostra o que entra, o que muda e o que sai, por
        turma, e as pendências — nada é gravado até você confirmar. A importação não toca em DSA,
        turmas, disciplinas nem currículos.
      </p>
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          prever();
        }}
      >
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-texto-suave">Arquivo (.xlsx, até 3 MB)</span>
          <input
            type="file"
            accept=".xlsx"
            name="arquivo"
            aria-label="Arquivo do CRONOS ou do PROENS"
            onChange={(e) => {
              definirArquivo(e.target.files?.[0] ?? null);
              definirPrevia(null);
              definirErro(null);
            }}
            className="text-texto text-sm"
            data-slot="arquivo-da-importacao"
          />
        </label>
        <Button type="submit" disabled={ocupado || !arquivo} data-slot="pre-visualizar">
          {ocupado && !previa ? "Lendo…" : "Pré-visualizar"}
        </Button>
      </form>
      {erro ? (
        <p role="alert" className="text-conflito-tinta text-sm" data-slot="erro-da-importacao">
          {erro}
        </p>
      ) : null}
      {mensagem ? (
        <p
          role="status"
          className="text-executado-tinta text-sm"
          data-slot="mensagem-da-importacao"
        >
          {mensagem}
        </p>
      ) : null}

      {previa ? (
        <div
          className="border-borda flex flex-col gap-3 rounded-md border p-3"
          data-slot="previa-da-importacao"
          data-tipo={previa.tipo}
        >
          <p className="text-texto text-sm">
            <strong>{previa.tipo === "cronos" ? "CRONOS" : "Calendário PROENS"}</strong> ·{" "}
            {previa.nomeArquivo}
            {previa.versao ? ` · ${previa.versao}` : ""} · md5{" "}
            <code className="text-xs">{previa.md5.slice(0, 8)}</code>
          </p>
          {previa.tipo === "cronos" ? (
            <table className="w-full border-collapse text-xs" aria-label="Prévia por turma">
              <thead>
                <tr className="bg-superficie-2 text-texto-suave">
                  {[
                    "Gravar",
                    "Aba",
                    "Turma no sistema",
                    "Linhas",
                    "TA",
                    "Diferença",
                    "Pendências",
                  ].map((c) => (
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
                {previa.abas.map((a) => (
                  <tr
                    key={a.nomeDaAba}
                    data-aba={a.nomeDaAba}
                    data-casada={a.turma ? "sim" : "nao"}
                  >
                    <td className="border-borda border-b p-1 text-center">
                      {a.turma && !a.semMudanca ? (
                        <input
                          type="checkbox"
                          aria-label={`Gravar ${a.turma.codigo}`}
                          checked={escolhidas.has(a.turma.id)}
                          onChange={(e) => {
                            const proximo = new Set(escolhidas);
                            if (e.target.checked) proximo.add(a.turma!.id);
                            else proximo.delete(a.turma!.id);
                            definirEscolhidas(proximo);
                          }}
                        />
                      ) : null}
                    </td>
                    <td className="border-borda border-b p-1">{a.nomeDaAba}</td>
                    <td className="border-borda border-b p-1">
                      {a.turma ? (
                        a.turma.codigo
                      ) : (
                        <span className="text-conflito-tinta">sem par</span>
                      )}
                    </td>
                    <td className="border-borda border-b p-1 tabular-nums">{a.linhas}</td>
                    <td className="border-borda border-b p-1 tabular-nums">{a.ta}</td>
                    <td className="border-borda border-b p-1">
                      {a.resumo}
                      {a.celulas.length > 0 ? (
                        <details className="mt-1">
                          <summary className="text-marca cursor-pointer">
                            célula a célula ({a.celulas.length})
                          </summary>
                          <ul className="mt-1 max-h-40 overflow-y-auto">
                            {a.celulas.slice(0, 400).map((c, i) => (
                              <li key={i}>
                                {c.rotulo} · {diaMes(c.semana)}: {c.antes ?? "—"} →{" "}
                                {c.depois ?? "—"}
                              </li>
                            ))}
                          </ul>
                        </details>
                      ) : null}
                      {a.sai.length > 0 ? (
                        <p className="text-conflito-tinta mt-1">Sai: {a.sai.join(", ")}</p>
                      ) : null}
                    </td>
                    <td className="border-borda border-b p-1">
                      {a.pendencias.length === 0 ? (
                        "—"
                      ) : (
                        <details>
                          <summary className="text-atrasado-tinta cursor-pointer">
                            {a.pendencias.length}
                          </summary>
                          <ul className="mt-1">
                            {a.pendencias.map((p, i) => (
                              <li key={i}>
                                <span className="text-texto-suave">{p.tipo}</span> {p.descricao}
                              </li>
                            ))}
                          </ul>
                        </details>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <div className="flex flex-col gap-2 text-xs">
              <p>
                <strong>{previa.alocacoes.length}</strong> alocação(ões) de sala a gravar ·{" "}
                <strong>{previa.divergencias.length}</strong> divergência(s) de data (só listadas).
              </p>
              {previa.divergencias.length > 0 ? (
                <ul className="max-h-48 overflow-y-auto" data-slot="divergencias-da-previa">
                  {previa.divergencias.map((d, i) => (
                    <li key={i}>
                      {d.turmaCodigo ?? `${d.cursoDoProens} ${d.turmaDoProens}`} · {d.campo}: PROENS{" "}
                      {d.proens ?? "a definir"} × sistema {d.sistema ?? "sem data"}
                    </li>
                  ))}
                </ul>
              ) : null}
              <ul className="max-h-48 overflow-y-auto">
                {previa.alocacoes.map((a, i) => (
                  <li key={i}>
                    {a.salaNome}: {a.turmaCodigo} de {a.inicio} a {a.fim}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {previa.pendencias.length > 0 ? (
            <ul className="text-atrasado-tinta text-xs" data-slot="pendencias-gerais">
              {previa.pendencias.map((p, i) => (
                <li key={i}>{p.descricao}</li>
              ))}
            </ul>
          ) : null}
          <div className="flex gap-2">
            <Button
              type="button"
              onClick={confirmar}
              disabled={ocupado || (previa.tipo === "cronos" && escolhidas.size === 0)}
              data-slot="confirmar-importacao"
            >
              {ocupado ? "Gravando…" : "Confirmar e gravar"}
            </Button>
            <Button type="button" variant="outline" onClick={() => definirPrevia(null)}>
              Cancelar
            </Button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
