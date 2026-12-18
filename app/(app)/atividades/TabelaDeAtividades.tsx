/**
 * A tabela da lista de atividades — do módulo e da aba Atividades da turma (Bloco 18, spec 033, `FR-006.2`,
 * `FR-006.4` e `FR-007.1`).
 *
 * > *"A tabela mostra Data · TA · Turma · Classificação · Tipo · Descrição · Responsável/Palestrante · Local · Vínculo"*
 * > — pedido da frente D do Bloco 18, sobre o `FR-006` da spec 033
 *
 * ⚠️ **A CLASSIFICAÇÃO É COMO A LINHA CONTA** (`rotuloDeComoConta(comoConta(…))`): o «TA da disciplina» (RA-4) aparece
 *    como tal, e não como a categoria do tipo — e o `data-categoria` da célula também (os percursos o leem).
 * ⚠️ **O TIPO PELO RÓTULO** (decisão 4): «Atividade Extraclasse», nunca o valor da chave.
 * ⚠️ **AS AÇÕES SÓ PARA QUEM LANÇA** (`atividades_nao_letivas.editar`), e indisponíveis na turma arquivada (D-COR-5).
 * ⚠️ **E INDISPONÍVEIS NA ATIVIDADE DE TODAS AS TURMAS** (achados da revisão do Bloco 18): a global não passa pelo
 *    rascunho da semana — o DSA a muda NA HORA, para todas as turmas, inclusive em semana publicada (D-14 da spec 024).
 *    O *Desativar* daqui prometeria um rascunho que não existe; o caminho é o DSA de uma turma ou o Calendário, que dizem
 *    o efeito imediato.
 * ⚠️ **O ENDEREÇO DO DSA SAI DE `enderecoDoDsa`** (gotcha 12): o código da turma tem espaços.
 * ⚠️ SEM MARCADOR DE CLIENTE: só as ações são folha — a da tabela (a exclusão e o diálogo, uma vez) e a da linha, que
 *    recebe só o mínimo (TD-009, Bloco 32).
 */
import type { ComponentProps } from "react";

import { BadgeStatus } from "@/components/ciaara/badge-status";
import { ROTULO_DO_ANDAMENTO_NO_DSA } from "@/lib/dominio/atividades/ja-ocorreu";
import { rotuloDeComoConta } from "@/lib/dominio/categoria-pelo-tipo";
import { chaveDaSemanaDaData } from "@/lib/dominio/dsa/semanas-travadas";
import {
  classificacaoDaLinha,
  semanaParaEditar,
  vinculoDaLinha,
  type AtividadeDaLista,
} from "@/lib/dominio/atividades/lista";
import { dataParaLeitura } from "@/lib/formato/data";
import { enderecoDoDsa } from "@/lib/navegacao/endereco-de-turma";

import {
  AcoesDaAtividade,
  AcoesDaListaDeAtividades,
  type MotivoDaLinha,
} from "./AcoesDaListaDeAtividades";
import { TOM_DO_ANDAMENTO_NO_DSA } from "./tom-do-planejado";

export type AcoesDaTabela = {
  readonly excluir: (
    entrada: unknown,
  ) => Promise<{ readonly ok: true } | { readonly ok: false; readonly mensagem: string }>;
  /** As turmas arquivadas: somente leitura (D-COR-5). */
  readonly arquivadas: ReadonlySet<string>;
  readonly desativacaoPendente: ReadonlySet<string>;
  /** Bloco 22 (TC-032): as semanas publicadas (`<turma_id>:<ano>-<semana>`); ausente, nenhuma. */
  readonly semanasTravadas?: ReadonlySet<string>;
};

/**
 * O motivo de as ações da linha estarem indisponíveis, ou nulo quando valem. Só o CÓDIGO viaja para o cliente (TD-009):
 * a frase, que se repetia em cada linha, é montada lá. A global muda na hora, para todas as turmas: a lista não oferece
 * o rascunho que ela não tem.
 */
function motivoDaLinhaIndisponivel(
  turmaId: string | null,
  arquivadas: ReadonlySet<string>,
): MotivoDaLinha | null {
  if (turmaId === null) return "global";
  return arquivadas.has(turmaId) ? "arquivada" : null;
}

function resumoDaLinha(l: AtividadeDaLista): string {
  const tipo = l.tipoRotulo ?? l.tipoValor ?? "Atividade";
  return `${tipo} de ${dataParaLeitura(l.data)}${l.turmaCodigo ? ` (${l.turmaCodigo})` : ""}`;
}

function enderecoParaEditar(l: AtividadeDaLista): string | null {
  if (l.turmaCodigo === null) return null;
  const semana = semanaParaEditar(l.data);
  return enderecoDoDsa(l.turmaCodigo, semana ?? undefined);
}

/**
 * As propriedades das ações de UMA linha — só o mínimo (TD-009): o que é falso ou nulo nem viaja, e os textos repetidos
 * (motivo, dica, confirmação) são montados no cliente.
 */
function propsDasAcoes(
  l: AtividadeDaLista,
  acoes: AcoesDaTabela,
  pendente: boolean,
): ComponentProps<typeof AcoesDaAtividade> {
  const href = enderecoParaEditar(l);
  const motivo = motivoDaLinhaIndisponivel(l.turmaId, acoes.arquivadas);
  const semanaPublicada =
    l.turmaId !== null &&
    (acoes.semanasTravadas?.has(chaveDaSemanaDaData(l.turmaId, l.data) ?? "") ?? false);
  return {
    id: l.id,
    resumo: resumoDaLinha(l),
    data: dataParaLeitura(l.data),
    ...(href === null ? {} : { href }),
    ...(motivo === null ? {} : { motivo }),
    ...(pendente ? { pendente } : {}),
    ...(semanaPublicada ? { semanaPublicada } : {}),
  };
}

export function TabelaDeAtividades({
  linhas,
  mostrarTurma,
  acoes,
}: {
  readonly linhas: readonly AtividadeDaLista[];
  /** Na aba da turma a coluna é redundante. */
  readonly mostrarTurma: boolean;
  /** Nulo para quem não lança o DSA: a coluna de ações não existe. */
  readonly acoes: AcoesDaTabela | null;
}) {
  const tabela = (
    <div className="overflow-x-auto">
      <table className="text-texto w-full text-sm" data-slot="tabela-de-atividades">
        <thead className="text-texto-suave text-left text-xs">
          <tr className="border-borda border-b">
            <th className="py-1 pr-3 font-medium">Data</th>
            <th className="py-1 pr-3 font-medium">TA</th>
            <th className="py-1 pr-3 font-medium">Situação</th>
            {mostrarTurma ? <th className="py-1 pr-3 font-medium">Turma</th> : null}
            <th className="py-1 pr-3 font-medium">Classificação</th>
            <th className="py-1 pr-3 font-medium">Tipo</th>
            <th className="py-1 pr-3 font-medium">Descrição</th>
            <th className="py-1 pr-3 font-medium">Responsável/Palestrante</th>
            <th className="py-1 pr-3 font-medium">Local</th>
            <th className="py-1 pr-3 font-medium">Vínculo</th>
            {acoes ? (
              <th className="py-1 pr-3 font-medium">
                <span className="sr-only">Ações</span>
              </th>
            ) : null}
          </tr>
        </thead>
        <tbody>
          {linhas.map((l) => {
            const como = classificacaoDaLinha(l);
            const vinculo = vinculoDaLinha(l);
            const pendente = acoes?.desativacaoPendente.has(l.id) ?? false;
            return (
              <tr
                key={l.id}
                className="border-borda border-b"
                data-atividade={l.codigo}
                data-vinculo={vinculo}
                data-desativacao-pendente={pendente ? "sim" : undefined}
              >
                <td className="py-1 pr-3 tabular-nums">{dataParaLeitura(l.data)}</td>
                <td className="py-1 pr-3 tabular-nums">
                  {l.taInicial === null ? "—" : `${l.taInicial}º`}
                  {l.tempos === null ? "" : ` · ${l.tempos} TA`}
                </td>
                <td className="py-1 pr-3" data-andamento={l.andamento}>
                  <BadgeStatus
                    tom={TOM_DO_ANDAMENTO_NO_DSA[l.andamento]}
                    rotulo={ROTULO_DO_ANDAMENTO_NO_DSA[l.andamento]}
                  />
                </td>
                {mostrarTurma ? (
                  <td className="py-1 pr-3">{l.turmaCodigo ?? "Todas as turmas com DSA"}</td>
                ) : null}
                <td className="py-1 pr-3" data-categoria={como}>
                  {rotuloDeComoConta(como)}
                  {como === "CHD" && l.disciplinaRotulo ? (
                    <span className="text-texto-suave block text-xs">{l.disciplinaRotulo}</span>
                  ) : null}
                </td>
                <td className="py-1 pr-3">{l.tipoRotulo ?? l.tipoValor ?? "—"}</td>
                <td className="py-1 pr-3">
                  {/* Spec 029, D-6: a descrição ausente mostra «—», nunca a célula vazia. */}
                  {l.descricao ?? "—"}
                  {l.alunos === null ? "" : ` (${l.alunos} aluno${l.alunos === 1 ? "" : "s"})`}
                  {pendente ? (
                    <span
                      className="text-atrasado-tinta block text-xs font-medium"
                      data-slot="desativacao-pendente"
                    >
                      Desativação pedida — conta ao salvar a semana no DSA
                    </span>
                  ) : null}
                </td>
                <td className="py-1 pr-3">{l.responsavel ?? "—"}</td>
                <td className="py-1 pr-3">{l.local ?? "—"}</td>
                <td className="py-1 pr-3" data-slot="vinculo-da-atividade">
                  {vinculo === "avulsa" ? "Avulsa" : (l.vinculoNome ?? "Do currículo")}
                </td>
                {acoes ? (
                  <td className="py-1 pr-3">
                    <AcoesDaAtividade {...propsDasAcoes(l, acoes, pendente)} />
                  </td>
                ) : null}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
  /* TD-009: a exclusão e o diálogo de confirmação, UMA vez para a tabela inteira. */
  return acoes ? (
    <AcoesDaListaDeAtividades excluir={acoes.excluir}>{tabela}</AcoesDaListaDeAtividades>
  ) : (
    tabela
  );
}
