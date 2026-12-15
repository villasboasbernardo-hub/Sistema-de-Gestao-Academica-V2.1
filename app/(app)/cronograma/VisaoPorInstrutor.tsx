/**
 * A visão POR INSTRUTOR (spec 035, US3, FR-011) — Server Component: a visão geral (linha-mãe por instrutor, subitens
 * «↳ disciplina – curso», faixas, coletivos no fim, «sem instrutor») e, com `?instrutor=`, o cronograma de um instrutor.
 */
import { EstadoVazio } from "@/components/ciaara/EstadoVazio";
import {
  compararPorInstrutor,
  legendaDasFaixas,
  rotuloDoInstrutor,
  visaoPorInstrutor,
  type LinhaComparadaDoInstrutor,
  type LinhaDoInstrutor,
  type ParteComparada,
} from "@/lib/dominio/cronograma/por-instrutor";
import { TOKEN_DA_FAIXA } from "@/lib/dominio/cronograma/cores";

import { AlternanciaDeModo } from "./AlternanciaDeModo";
import { AvisosDoExecutado, NotaDoPrevisto } from "./AvisosDoExecutado";
import { rotuloDaTurma, type Modo, type TurmaDoCronograma } from "./consulta";
import { EscolhaDoInstrutor } from "./EscolhaDoInstrutor";
import { lerEscala, lerInstrutores, lerLimiteSemanal, type Cliente } from "./leitura";
import { montarTurmasDoAno, valorDoModo } from "./montagem-do-ano";
import { TabelaDoAno, type LinhaDaTabelaDoAno } from "./TabelaDoAno";

/** A causa da tabela vazia do instrutor escolhido, por modo (TC-007). */
const SEM_TEMPOS: Readonly<Record<Modo, string>> = {
  previsto: "nenhum tempo previsto neste ano",
  executado: "nenhum tempo lançado no DSA neste ano",
  comparacao: "nenhum tempo previsto nem lançado neste ano",
};

const CLASSE_DA_FAIXA: Readonly<Record<string, string>> = {
  planejado: "bg-planejado-fundo",
  executado: "bg-executado-fundo",
  adiantado: "bg-adiantado-fundo",
  atrasado: "bg-atrasado-fundo",
  conflito: "bg-conflito-fundo",
};

/** Uma linha da tabela — do modo simples (só o TA) ou da comparação («previsto/executado», com a faixa pelo executado). */
function linhasDaTabela(linhas: readonly LinhaDoInstrutor[]): LinhaDaTabelaDoAno[] {
  const celulas = (m: ReadonlyMap<string, number>) => ({
    porSemana: Object.fromEntries([...m].map(([s, ta]) => [s, String(ta)])),
    porSemanaTa: Object.fromEntries(m),
  });
  return linhas.flatMap((l) => [
    {
      chave: l.chave,
      rotulo: l.rotulo,
      nivel: 0 as const,
      chaveDaMae: null,
      ...celulas(l.porSemana),
      total: l.total,
      totalTexto: String(l.total),
      inativo: l.inativo,
    },
    ...l.subitens.map((s, i) => ({
      chave: `${l.chave}:${i}`,
      rotulo: s.rotulo,
      nivel: 1 as const,
      chaveDaMae: l.chave,
      ...celulas(s.porSemana),
      total: s.total,
      totalTexto: String(s.total),
    })),
  ]);
}

function linhasDaComparacao(linhas: readonly LinhaComparadaDoInstrutor[]): LinhaDaTabelaDoAno[] {
  const parte = (p: ParteComparada) => ({
    rotulo: p.rotulo,
    porSemana: Object.fromEntries([...p.celulas].map(([s, c]) => [s, c.texto])),
    porSemanaTa: Object.fromEntries([...p.celulas].map(([s, c]) => [s, c.executado ?? 0])),
    total: p.executado,
    totalTexto: p.totalTexto,
  });
  return linhas.flatMap((l) => [
    { chave: l.chave, nivel: 0 as const, chaveDaMae: null, ...parte(l), inativo: l.inativo },
    ...l.subitens.map((s, i) => ({
      chave: `${l.chave}:${i}`,
      nivel: 1 as const,
      chaveDaMae: l.chave,
      ...parte(s),
    })),
  ]);
}

export async function VisaoPorInstrutor({
  supabase,
  turmas,
  codigoDoInstrutor,
  modo,
  expandir,
  hoje,
  impressao = false,
}: {
  readonly supabase: Cliente;
  readonly turmas: readonly TurmaDoCronograma[];
  readonly codigoDoInstrutor: string;
  readonly modo: Modo;
  readonly expandir: string;
  readonly hoje: string;
  readonly impressao?: boolean;
}) {
  const [instrutores, escala, limite, ano] = await Promise.all([
    lerInstrutores(supabase),
    lerEscala(supabase),
    lerLimiteSemanal(supabase),
    montarTurmasDoAno({ supabase, turmas, modo, hoje }),
  ]);
  const paraVisao = (m: Modo) =>
    visaoPorInstrutor({
      semanas: ano.semanas,
      turmas: ano.montadas.map((t) => ({
        id: t.turma.id,
        codigo: rotuloDaTurma(t.turma),
        cursoCodigo: t.turma.arquivada ? `${t.turma.cursoCodigo} (arquivada)` : t.turma.cursoCodigo,
        linhas: t.linhas,
        valor: valorDoModo(t, m),
        ...(m === "previsto" ? {} : { ministrado: t.ministrado }),
      })),
      instrutores: instrutores.dados,
      escala,
      limite,
    });
  const visao = paraVisao(modo === "comparacao" ? "executado" : modo);
  const escolhido = codigoDoInstrutor
    ? (instrutores.dados.find((i) => i.codigo === codigoDoInstrutor) ?? null)
    : null;
  const doEscolhido = <L extends { readonly instrutorId: string | null }>(l: L) =>
    !escolhido || l.instrutorId === escolhido.id;
  const linhas =
    modo === "comparacao"
      ? linhasDaComparacao(
          compararPorInstrutor({ prevista: paraVisao("previsto"), executada: visao, hoje }).filter(
            doEscolhido,
          ),
        )
      : linhasDaTabela(visao.linhas.filter(doEscolhido));
  /* O escolhido fica no seletor mesmo sem tempo nenhum (TC-007): «não há» tem de dizer de quem. */
  const opcoes = instrutores.dados.filter(
    (i) => i.id === escolhido?.id || visao.linhas.some((l) => l.instrutorId === i.id),
  );
  const avisos = ano.montadas.flatMap((t) =>
    t.avisos(escolhido ? { instrutorId: escolhido.id } : undefined),
  );
  const vazio = linhas.length === 0 && !ano.erro;

  return (
    <div className="flex flex-col gap-4" data-slot="visao-por-instrutor">
      {!impressao ? (
        <div className="flex flex-wrap items-end justify-between gap-3">
          <EscolhaDoInstrutor
            instrutores={opcoes.map((i) => ({
              id: i.id,
              codigo: i.codigo,
              pg: i.pg,
              especialidade: i.especialidade ?? null,
              nomeCompleto: i.nomeCompleto,
              nomeDeGuerra: i.nomeDeGuerra,
              antiguidadeDeclarada: i.antiguidadeDeclarada ?? null,
            }))}
            escala={escala}
            valor={escolhido?.codigo ?? ""}
          />
          <AlternanciaDeModo modo={modo} semPrevisto={false} />
        </div>
      ) : null}
      {ano.erro ? (
        <p role="alert" className="text-conflito-tinta text-sm">
          {ano.erro}
        </p>
      ) : null}
      <NotaDoPrevisto modo={modo} />
      <AvisosDoExecutado avisos={avisos} />
      {visao.avisos.map((a) => (
        <p key={a} role="status" className="text-atrasado-tinta text-sm">
          {a}
        </p>
      ))}
      {vazio ? (
        <EstadoVazio
          motivo="sem-dado"
          titulo={
            escolhido
              ? `${rotuloDoInstrutor(escolhido)}: ${SEM_TEMPOS[modo]}`
              : modo === "previsto"
                ? "Nenhum cronograma previsto neste ano"
                : "Nenhum tempo previsto nem lançado neste ano"
          }
          detalhe={
            escolhido
              ? "Não é falta de acesso: ele não aparece em nenhuma turma que você vê neste ano. Troque o modo, o ano ou o instrutor."
              : "A visão por instrutor soma as turmas do ano. O previsto é criado em cada turma, na visão Por turma; o executado vem do DSA."
          }
        />
      ) : (
        <>
          <TabelaDoAno
            semanas={ano.semanas}
            linhas={linhas}
            limite={limite}
            rotulo={
              escolhido
                ? `${rotuloDoInstrutor(escolhido)} — todas as disciplinas, todas as turmas`
                : "INSTRUTOR · ↳ disciplina – curso"
            }
            expandirInicial={
              escolhido || impressao ? "todos" : expandir === "todos" ? "todos" : "nenhum"
            }
            comExpansao={!escolhido && !impressao}
          />
          <ul
            className="text-texto-suave flex flex-wrap gap-x-4 gap-y-1 text-[11px]"
            aria-label="Legenda das faixas"
            data-slot="legenda-das-faixas"
          >
            {legendaDasFaixas(limite).map((f) => (
              <li key={f.faixa} className="flex items-center gap-1">
                <span
                  aria-hidden
                  className={`border-borda inline-block h-3 w-5 rounded-sm border ${CLASSE_DA_FAIXA[TOKEN_DA_FAIXA[f.faixa]] ?? ""}`}
                />
                {f.texto}
              </li>
            ))}
            {modo === "comparacao" ? <li>Célula «previsto/executado».</li> : null}
          </ul>
        </>
      )}
      {!escolhido && visao.semInstrutor.length > 0 ? (
        <section className="flex flex-col gap-1" data-slot="sem-instrutor">
          <h2 className="text-texto text-sm font-semibold">
            Disciplinas sem instrutor ({visao.semInstrutor.length})
          </h2>
          <ul className="text-texto-suave columns-2 text-xs md:columns-3">
            {visao.semInstrutor.map((d, i) => (
              <li key={i}>
                {d.turmaCodigo} — {d.rotulo}
                {d.chPrevista !== null ? ` (${d.chPrevista} TA)` : ""}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
