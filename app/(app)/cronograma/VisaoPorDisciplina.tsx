/**
 * A visão POR DISCIPLINA (spec 035, US4, FR-012) — Server Component: uma linha por turma em que a disciplina ocorre no ano,
 * com o cabeçalho do ano; o seletor agrupa as linhagens pelo nome.
 */
import { EstadoVazio } from "@/components/ciaara/EstadoVazio";
import { compararCelula } from "@/lib/dominio/cronograma/comparacao";
import { textoDosInstrutores } from "@/lib/dominio/cronograma/ministrado";
import { opcoesDeDisciplina, visaoPorDisciplina } from "@/lib/dominio/cronograma/por-disciplina";
import { rotuloDoInstrutor } from "@/lib/dominio/cronograma/por-instrutor";
import { segundaDe } from "@/lib/dominio/cronograma/semanas";
import { chaveDeDisciplina } from "@/lib/dominio/cronograma/texto";
import type { LinhaDoPrevisto } from "@/lib/dominio/cronograma/tipos";

import { AlternanciaDeModo } from "./AlternanciaDeModo";
import { AvisosDoExecutado, NotaDoPrevisto } from "./AvisosDoExecutado";
import { rotuloDaTurma, type Modo, type TurmaDoCronograma } from "./consulta";
import { EscolhaDaDisciplina } from "./EscolhaDaDisciplina";
import { lerInstrutores, lerLimiteSemanal, type Cliente } from "./leitura";
import { montarTurmasDoAno, valorDoModo } from "./montagem-do-ano";
import { TabelaDoAno, type LinhaDaTabelaDoAno } from "./TabelaDoAno";

export async function VisaoPorDisciplina({
  supabase,
  turmas,
  chave,
  modo,
  hoje,
  impressao = false,
}: {
  readonly supabase: Cliente;
  readonly turmas: readonly TurmaDoCronograma[];
  readonly chave: string;
  readonly modo: Modo;
  readonly hoje: string;
  readonly impressao?: boolean;
}) {
  const [instrutores, limite, ano] = await Promise.all([
    lerInstrutores(supabase),
    lerLimiteSemanal(supabase),
    montarTurmasDoAno({ supabase, turmas, modo, hoje }),
  ]);
  const opcoes = opcoesDeDisciplina(ano.montadas);
  if (opcoes.length === 0) {
    return (
      <EstadoVazio
        motivo="sem-dado"
        titulo="Nenhum cronograma previsto neste ano"
        detalhe="A visão por disciplina lê o previsto das turmas do ano. Crie o cronograma de cada turma na visão Por turma."
      />
    );
  }
  const porId = new Map(instrutores.dados.map((i) => [i.id, i]));
  /** D-E11: os designados na ficha da turma; `null` = «a definir». */
  const instrutorDaLinha = (l: LinhaDoPrevisto): string | null => {
    if (l.instrutores.length === 0) return null;
    return l.instrutores.map((d) => rotulo(d.instrutorId)).join(" · ");
  };
  const ordem = instrutores.dados.map((i) => i.id);
  const rotulo = (id: string) => {
    const i = porId.get(id);
    return i ? rotuloDoInstrutor(i) : "fora do cadastro";
  };
  const paraTurmas = (m: Modo) =>
    ano.montadas.map((t) => ({
      id: t.turma.id,
      codigo: rotuloDaTurma(t.turma),
      cursoCodigo: t.turma.cursoCodigo,
      linhas: t.linhas,
      valor: valorDoModo(t, m),
      instrutorDaLinha,
      /* TC-008: no Executado, quem ministrou no DSA; na Comparação, os dois. No Previsto, os designados (D-E11). */
      ...(modo === "previsto"
        ? {}
        : {
            instrutoresDaDisciplina: (mae: LinhaDoPrevisto) =>
              textoDosInstrutores({ modo, linha: mae, ministrado: t.ministrado, ordem, rotulo }),
          }),
    }));
  const escolhida = opcoes.find((o) => o.chave === chave) ?? null;
  const seletor = <EscolhaDaDisciplina opcoes={opcoes} valor={escolhida?.chave ?? ""} />;

  if (!escolhida) {
    return (
      <div className="flex flex-col gap-4">
        {!impressao ? seletor : null}
        <EstadoVazio
          motivo="sem-dado"
          titulo="Escolha a disciplina"
          detalhe="Uma linha por turma em que ela ocorre no ano — para Meteorologia, Oceanografia, TFM e as demais que aparecem em vários cursos."
        />
      </div>
    );
  }
  const linhasDoModo = visaoPorDisciplina({
    chave: escolhida.chave,
    semanas: ano.semanas,
    turmas: paraTurmas(modo === "comparacao" ? "executado" : modo),
  });
  const linhasPrevistas =
    modo === "comparacao"
      ? visaoPorDisciplina({
          chave: escolhida.chave,
          semanas: ano.semanas,
          turmas: paraTurmas("previsto"),
        })
      : null;
  const hojeSegunda = segundaDe(hoje);
  const avisos = ano.montadas.flatMap((t) =>
    t.avisos({
      disciplinaIds: new Set(
        t.linhas.flatMap((l) =>
          l.disciplinaId && chaveDeDisciplina(l.rotulo) === escolhida.chave ? [l.disciplinaId] : [],
        ),
      ),
    }),
  );
  const linhas: LinhaDaTabelaDoAno[] = linhasDoModo.map((l, i) => {
    const prevista = linhasPrevistas?.[i];
    const porSemana: Record<string, string> = {};
    const porSemanaTa: Record<string, number> = {};
    for (const s of ano.semanas) {
      const e = l.porSemana.get(s.segunda);
      const p = prevista?.porSemana.get(s.segunda);
      if (modo === "comparacao") {
        if (e !== undefined || p !== undefined)
          porSemana[s.segunda] = compararCelula({
            segunda: s.segunda,
            previsto: p ?? 0,
            executado: e ?? 0,
            hojeSegunda,
          }).texto;
      } else if (e !== undefined) porSemana[s.segunda] = String(e);
      if (e !== undefined) porSemanaTa[s.segunda] = e;
    }
    return {
      chave: `${l.turmaId}:${i}`,
      rotulo: `${l.cursoCodigo} — ${l.turmaCodigo}`,
      nivel: 0,
      chaveDaMae: null,
      porSemana,
      porSemanaTa,
      total: l.distribuida,
      totalTexto:
        modo === "comparacao"
          ? `${prevista?.distribuida ?? 0}/${l.distribuida}`
          : String(l.distribuida),
      extras: [
        l.instrutor ?? "a definir",
        l.chPrevista === null ? "" : String(l.chPrevista),
        String(l.distribuida),
      ],
    };
  });

  return (
    <div className="flex flex-col gap-4" data-slot="visao-por-disciplina">
      {!impressao ? (
        <div className="flex flex-wrap items-end justify-between gap-3">
          {seletor}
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
      <TabelaDoAno
        semanas={ano.semanas}
        linhas={linhas}
        limite={limite}
        rotulo={`${escolhida.rotulo} — turma/curso`}
        expandirInicial=""
        colunasExtras={["Instrutor", "CH prevista", "CH distribuída"]}
        comFaixas={false}
        comExpansao={false}
      />
    </div>
  );
}
