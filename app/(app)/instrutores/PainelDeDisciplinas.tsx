/**
 * O painel de disciplinas marcáveis — **folha de cliente** (`FR-022` da spec 006; spec 019 da v2.0).
 *
 * > *"O sistema DEVE exibir, ao final do formulário de cadastro e do formulário de edição de
 * > instrutor, um painel de atribuição de disciplinas contendo um campo de busca e uma lista rolável
 * > de todas as disciplinas ativas do catálogo, cada uma como um item marcável (checkbox)."*
 * > — spec 019 da v2.0, `FR-001`
 *
 * ⚠️ O RÓTULO É "DISCIPLINA (SIGLA)", E A SIGLA É O `codigo` DO CURSO (spec 019, `FR-002`; spec 021:
 * *"`cursos.ID_Curso` já É a sigla"*). O nome do curso por extenso nunca aparece aqui.
 *
 * ⚠️ UMA LINHA POR CURSO E NOME, E NÃO POR CURRÍCULO (spec 043, pedido de Bernardo Villas Boas, 15/12/2026): a disciplina
 * que existe em dois currículos aparece uma vez, e marcar a linha marca todas as versões. O que o painel devolve continua
 * sendo o conjunto de disciplinas (uma por currículo), que é o que o banco grava.
 * ⚠️ AGRUPADAS POR CURSO, SEM CURRÍCULO NEM VIGÊNCIA AO LADO (spec 044, item 7).
 *
 * ⚠️ A BUSCA COMPARA NOME E SIGLA, SEM DIFERENCIAR MAIÚSCULA (spec 019, `FR-003`), e é estado efêmero:
 * o texto digitado antes de marcar não faz sentido num link.
 *
 * ⚠️ ESTE PAINEL NÃO GRAVA. Ele devolve o conjunto marcado ao formulário, que grava tudo depois da
 * confirmação do `FR-011` — o instrutor primeiro, e só então os vínculos (spec 019, `FR-007`).
 *
 * ⚠️ SÓ DISCIPLINA ATIVA É LISTADA (spec 019, `FR-013`). Vínculo ativo com disciplina descontinuada
 * não aparece nem é desfeito por aqui: a função do banco só inativa vínculo de disciplina ativa.
 */
"use client";

import { useState } from "react";

import {
  agruparPorCursoENome,
  alternarGrupo,
  emBlocosPorCurso,
  marcaDoGrupo,
  type VersaoDaDisciplina,
} from "@/lib/dominio/habilitacao-por-curso";

export type DisciplinaDoPainel = VersaoDaDisciplina;

const CAMPO =
  "border-borda-forte bg-superficie text-texto rounded-ciaara focus-visible:ring-marca w-full border px-2 py-1 text-sm focus-visible:ring-2 focus-visible:outline-none";

export function PainelDeDisciplinas({
  disciplinas,
  marcadas,
  aoMudar,
}: {
  readonly disciplinas: readonly DisciplinaDoPainel[];
  readonly marcadas: ReadonlySet<string>;
  readonly aoMudar: (proximas: ReadonlySet<string>) => void;
}) {
  const [busca, setBusca] = useState("");
  const alvo = busca.trim().toLocaleLowerCase("pt-BR");
  const grupos = agruparPorCursoENome(disciplinas);
  const visiveis =
    alvo === ""
      ? grupos
      : grupos.filter(
          (d) =>
            d.nome.toLocaleLowerCase("pt-BR").includes(alvo) ||
            d.sigla.toLocaleLowerCase("pt-BR").includes(alvo),
        );

  return (
    <fieldset
      className="border-borda rounded-ciaara flex flex-col gap-3 border p-4"
      data-slot="painel-de-disciplinas"
    >
      <legend className="text-texto px-1 text-sm font-medium">Disciplinas habilitadas</legend>
      <div className="flex flex-col gap-1">
        <label htmlFor="busca-de-disciplina" className="text-texto text-sm">
          Buscar disciplina ou sigla do curso
        </label>
        <input
          id="busca-de-disciplina"
          type="search"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          className={CAMPO}
        />
      </div>
      <p className="text-texto-suave text-xs" data-slot="contagem-de-marcadas">
        {grupos.filter((g) => marcaDoGrupo(g, marcadas) !== "nenhuma").length} marcada(s)
      </p>
      {visiveis.length === 0 ? (
        <p className="text-texto-suave text-sm" role="status">
          Nenhuma disciplina corresponde a “{busca}”.
        </p>
      ) : (
        <div className="flex max-h-72 flex-col gap-3 overflow-y-auto">
          {emBlocosPorCurso(visiveis).map(({ sigla, linhas }) => (
            <section key={sigla} aria-label={sigla} data-slot="disciplinas-do-curso">
              <h3 className="text-texto-suave text-xs font-semibold">{sigla}</h3>
              <ul className="flex flex-col gap-1">
                {linhas.map((d) => {
                  const id = `disciplina-${d.versoes[0]?.id}`;
                  const marca = marcaDoGrupo(d, marcadas);
                  return (
                    <li key={d.chave} className="flex items-start gap-2 text-sm">
                      <input
                        id={id}
                        type="checkbox"
                        checked={marca === "todas"}
                        /* O estado "em parte" não tem atributo no HTML: só a propriedade do elemento. */
                        ref={(caixa) => {
                          if (caixa) caixa.indeterminate = marca === "parte";
                        }}
                        onChange={() => aoMudar(alternarGrupo(d, marcadas))}
                        aria-describedby={marca === "parte" ? `${id}-parte` : undefined}
                        className="accent-marca mt-0.5 size-4 shrink-0"
                      />
                      <div className="flex flex-col">
                        <label htmlFor={id} className="text-texto">
                          {d.nome} ({d.sigla})
                        </label>
                        {marca === "parte" ? (
                          <span
                            id={`${id}-parte`}
                            className="text-texto-suave text-xs"
                            data-slot="habilitado-em-parte"
                          >
                            Habilitado só em parte das turmas do curso. Marque para completar.
                          </span>
                        ) : null}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </fieldset>
  );
}
