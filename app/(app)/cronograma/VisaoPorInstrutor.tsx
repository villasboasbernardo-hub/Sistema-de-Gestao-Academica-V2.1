/**
 * A visão POR INSTRUTOR (spec 035, US3, FR-011) — Server Component: a visão geral (linha-mãe por instrutor, subitens
 * «↳ disciplina – curso», faixas, coletivos no fim, «sem instrutor») e, com `?instrutor=`, o cronograma de um instrutor.
 */
import { EstadoVazio } from "@/components/ciaara/EstadoVazio";
import {
  legendaDasFaixas,
  rotuloDoInstrutor,
  visaoPorInstrutor,
  type LinhaDoInstrutor,
} from "@/lib/dominio/cronograma/por-instrutor";
import { TOKEN_DA_FAIXA } from "@/lib/dominio/cronograma/cores";

import { AlternanciaDeModo } from "./AlternanciaDeModo";
import { rotuloDaTurma, type Modo, type TurmaDoCronograma } from "./consulta";
import { EscolhaDoInstrutor } from "./EscolhaDoInstrutor";
import { lerEscala, lerInstrutores, lerLimiteSemanal, type Cliente } from "./leitura";
import { montarTurmasDoAno, valorDoModo } from "./montagem-do-ano";
import { TabelaDoAno, type LinhaDaTabelaDoAno } from "./TabelaDoAno";

const CLASSE_DA_FAIXA: Readonly<Record<string, string>> = {
  planejado: "bg-planejado-fundo",
  executado: "bg-executado-fundo",
  adiantado: "bg-adiantado-fundo",
  atrasado: "bg-atrasado-fundo",
  conflito: "bg-conflito-fundo",
};

function linhasDaTabela(
  linhas: readonly LinhaDoInstrutor[],
  texto: (chave: string, segunda: string, ta: number) => string,
): LinhaDaTabelaDoAno[] {
  const saida: LinhaDaTabelaDoAno[] = [];
  for (const l of linhas) {
    saida.push({
      chave: l.chave,
      rotulo: l.rotulo,
      nivel: 0,
      chaveDaMae: null,
      porSemana: Object.fromEntries([...l.porSemana].map(([s, ta]) => [s, texto(l.chave, s, ta)])),
      porSemanaTa: Object.fromEntries(l.porSemana),
      total: l.total,
      totalTexto: String(l.total),
      inativo: l.inativo,
    });
    l.subitens.forEach((s, i) => {
      const chave = `${l.chave}:${i}`;
      saida.push({
        chave,
        rotulo: s.rotulo,
        nivel: 1,
        chaveDaMae: l.chave,
        porSemana: Object.fromEntries(
          [...s.porSemana].map(([seg, ta]) => [seg, texto(chave, seg, ta)]),
        ),
        porSemanaTa: Object.fromEntries(s.porSemana),
        total: s.total,
        totalTexto: String(s.total),
      });
    });
  }
  return saida;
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
  if (ano.montadas.length === 0) {
    return (
      <EstadoVazio
        motivo="sem-dado"
        titulo="Nenhum cronograma previsto neste ano"
        detalhe="A visão por instrutor soma o previsto das turmas do ano. Crie o cronograma de cada turma na visão Por turma."
      />
    );
  }
  const paraVisao = (m: Modo) =>
    visaoPorInstrutor({
      semanas: ano.semanas,
      turmas: ano.montadas.map((t) => ({
        id: t.turma.id,
        codigo: rotuloDaTurma(t.turma),
        cursoCodigo: t.turma.arquivada ? `${t.turma.cursoCodigo} (arquivada)` : t.turma.cursoCodigo,
        linhas: t.linhas,
        valor: valorDoModo(t, m),
        ...(m === "previsto" ? {} : { valorDoInstrutor: t.executadoDoInstrutor }),
      })),
      instrutores: instrutores.dados,
      escala,
      limite,
    });
  const visao = paraVisao(modo === "comparacao" ? "executado" : modo);
  const prevista = modo === "comparacao" ? paraVisao("previsto") : null;
  const previstoDe = new Map<string, Map<string, number>>();
  if (prevista) {
    for (const l of prevista.linhas) {
      previstoDe.set(l.chave, new Map(l.porSemana));
      l.subitens.forEach((s, i) => previstoDe.set(`${l.chave}:${i}`, new Map(s.porSemana)));
    }
  }
  const texto = (chave: string, segunda: string, ta: number): string => {
    if (modo !== "comparacao") return String(ta);
    const p = previstoDe.get(chave)?.get(segunda) ?? 0;
    return `${p}/${ta}`;
  };

  const escolhido = codigoDoInstrutor
    ? (instrutores.dados.find((i) => i.codigo === codigoDoInstrutor) ?? null)
    : null;
  const linhasDaVisao = escolhido
    ? visao.linhas.filter((l) => l.instrutorId === escolhido.id)
    : visao.linhas;
  const linhas = linhasDaTabela(linhasDaVisao, texto);
  const opcoes = instrutores.dados.filter((i) => visao.linhas.some((l) => l.instrutorId === i.id));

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
      {visao.avisos.map((a) => (
        <p key={a} role="status" className="text-atrasado-tinta text-sm">
          {a}
        </p>
      ))}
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
