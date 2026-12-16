/**
 * A visão POR TURMA (spec 035, US1 e US2) — Server Component: lê o previsto, os fatos e a META, monta a grade por modo e a
 * entrega à folha de cliente `GradeDoCronograma` (com a edição só para quem tem `cronograma:editar`).
 */
import { EstadoVazio } from "@/components/ciaara/EstadoVazio";
import { gravarCelulaDoPrevisto } from "@/lib/acoes/cronograma";
import type { Permissoes } from "@/lib/autorizacao/matriz";
import { pode } from "@/lib/autorizacao/matriz";
import { lerFeriadosDaTurma, lerPeriodosDaFicha } from "@/lib/cronograma/periodos-da-turma";
import { divergenciasDeSemana, periodosSemSemanas } from "@/lib/dominio/cronograma/periodos";
import { compararTurmas } from "@/lib/dominio/ordem-de-cursos";

import { AlternanciaDeModo } from "./AlternanciaDeModo";
import { AvisosDoExecutado, NotaDoPrevisto } from "./AvisosDoExecutado";
import { AVISO_DE_TURMA_EAD } from "@/lib/dominio/dsa/ead-puro";

import {
  AVISO_SEM_PERIODO,
  AVISO_SEM_PREVISTO,
  rotuloDaTurma,
  type Modo,
  type TurmaDoCronograma,
} from "./consulta";
import { CriarCronograma } from "./CriarCronograma";
import { EditorDoPrevisto } from "./EditorDoPrevisto";
import { EscolhaDaTurma } from "./EscolhaDaTurma";
import { GradeDoCronograma } from "./GradeDoCronograma";
import { paraTela } from "./grade-para-tela";
import {
  disciplinasDosFatos,
  lerDisciplinasDasTurmas,
  lerEscala,
  lerFatos,
  lerInstrutores,
  lerTurmasComPrevistoDoCurso,
  lerMeta,
  lerNomesDasDisciplinas,
  lerHabilitados,
  lerPrevisto,
  linhasDaGrade,
  semanasDaGrade,
  type Cliente,
} from "./leitura";
import { montarGradeDaTurma } from "./montagem-da-turma";

export async function VisaoPorTurma({
  supabase,
  turmas,
  codigoDaTurma,
  modoPedido,
  permissoes,
  hoje,
}: {
  readonly supabase: Cliente;
  readonly turmas: readonly TurmaDoCronograma[];
  readonly codigoDaTurma: string;
  readonly modoPedido: Modo;
  readonly permissoes: Permissoes;
  readonly hoje: string;
}) {
  /* D-E18: a arquivada e a concluída ENTRAM, marcadas — para consulta; a edição segue barrada nela (`podeEditar`). */
  const visiveis = [...turmas].sort((a, b) =>
    compararTurmas(
      {
        codigo: a.codigo,
        cursoCodigo: a.cursoCodigo,
        cursoClassificacao: a.classificacao,
        ano: a.ano,
      },
      {
        codigo: b.codigo,
        cursoCodigo: b.cursoCodigo,
        cursoClassificacao: b.classificacao,
        ano: b.ano,
      },
    ),
  );
  const turma = visiveis.find((t) => t.codigo === codigoDaTurma) ?? null;
  const seletor = (
    <EscolhaDaTurma
      turmas={visiveis.map((t) => ({ id: t.codigo, rotulo: rotuloDaTurma(t) }))}
      valor={turma?.codigo ?? ""}
    />
  );

  if (visiveis.length === 0) {
    return (
      <EstadoVazio
        motivo="sem-dado"
        titulo="Nenhuma turma neste ano"
        detalhe="Não há turmas cadastradas no ano escolhido no cabeçalho."
      />
    );
  }
  if (turma === null) {
    return (
      <div className="flex flex-col gap-4">
        {seletor}
        <EstadoVazio
          motivo="sem-dado"
          titulo="Escolha a turma"
          detalhe="O cronograma por turma mostra a grade semanal da turma escolhida, como na aba CRONOS."
        />
      </div>
    );
  }

  const [previstos, disciplinas, instrutores] = await Promise.all([
    lerPrevisto(supabase, [turma.id]),
    lerDisciplinasDasTurmas(supabase, [turma.id]),
    lerInstrutores(supabase),
  ]);
  const previsto = previstos.dados.get(turma.id);
  const semPrevisto = !previsto?.temPrevisto;
  const modo: Modo = semPrevisto ? "executado" : modoPedido;
  const semanas = semanasDaGrade(turma, previsto);
  const podeEditar = pode(permissoes, "cronograma", "editar") && !turma.arquivada;
  const editavel = modo === "previsto" && podeEditar;
  const [escala, candidatas, habilitados, ficha, feriados] = await Promise.all([
    editavel ? lerEscala(supabase) : Promise.resolve({}),
    semPrevisto && podeEditar
      ? lerTurmasComPrevistoDoCurso(supabase, turma.cursoId, turma.id)
      : Promise.resolve([]),
    editavel
      ? lerHabilitados(
          supabase,
          (previsto?.linhas ?? []).flatMap((l) => (l.disciplinaId ? [l.disciplinaId] : [])),
        )
      : Promise.resolve({}),
    editavel ? lerPeriodosDaFicha(supabase, turma.id) : Promise.resolve(null),
    editavel ? lerFeriadosDaTurma(supabase, turma.id) : Promise.resolve(new Set<string>()),
  ]);
  const ligacao = {
    linhas: previsto?.linhas ?? [],
    celulas: previsto?.celulas ?? [],
    turma: { inicio: turma.dataInicio, termino: turma.dataTermino },
    ficha: ficha ?? [],
    feriados,
  };
  const divergentes = divergenciasDeSemana(ligacao);
  const semSemanas = periodosSemSemanas(ligacao);
  const criar = podeEditar ? (
    <CriarCronograma
      key={turma.id}
      turmaId={turma.id}
      turmaCodigo={turma.codigo}
      candidatas={candidatas}
      semPrevisto={semPrevisto}
    />
  ) : null;

  if (semanas.length === 0) {
    return (
      <div className="flex flex-col gap-4">
        {seletor}
        <EstadoVazio motivo="sem-dado" titulo={turma.codigo} detalhe={AVISO_SEM_PERIODO} />
        {criar}
      </div>
    );
  }

  const linhas = linhasDaGrade(previsto, disciplinas.get(turma.id) ?? []);
  const [meta, fatos] = await Promise.all([
    lerMeta(supabase, turma, semanas),
    modo === "previsto" ? Promise.resolve(null) : lerFatos(supabase, [turma.id]),
  ]);
  const fatosDaTurma = fatos?.get(turma.id) ?? {
    daTurma: [],
    porInstrutor: [],
    foraDoDsa: [],
    erro: null,
  };
  const nomes = await lerNomesDasDisciplinas(supabase, disciplinasDosFatos(fatosDaTurma));
  const porId = new Map(instrutores.dados.map((i) => [i.id, i]));
  const montada = montarGradeDaTurma({
    modo,
    semanas,
    linhas,
    celulas: previsto?.celulas ?? [],
    fatos: fatosDaTurma,
    meta,
    instrutores: porId,
    disciplinas: nomes,
    hoje,
    editavel,
  });
  const grade = paraTela(montada.grade, montada.instrutorDaLinha, montada.comparacao);
  const metaPorSemana = Object.fromEntries(semanas.map((s) => [s.segunda, meta.meta(s.segunda)]));
  const instrutorPorLinha = Object.fromEntries(
    linhas.map((l) => [l.id, montada.instrutorDaLinha(l.id)]),
  );
  const ei = [...montada.estudoIndividual.values()].reduce((a, b) => a + b, 0);

  return (
    <div className="flex flex-col gap-4" data-slot="visao-por-turma">
      <div className="flex flex-wrap items-end justify-between gap-3">
        {seletor}
        <AlternanciaDeModo modo={modo} semPrevisto={semPrevisto} />
      </div>
      <div
        className="text-texto-suave flex flex-wrap gap-x-4 gap-y-1 text-sm"
        data-slot="cabecalho-da-grade"
      >
        <span>
          <strong className="text-texto">{turma.codigo}</strong> · {turma.nomeCurso}
        </span>
        {turma.arquivada ? (
          <span className="text-texto-suave" data-slot="turma-arquivada">
            Turma arquivada: só consulta, nada é editável.
          </span>
        ) : null}
        <span>{semanas.length} semanas</span>
        {montada.grade.semanas.some((s) => s.foraDoPeriodo) ? (
          <span className="text-conflito-tinta" data-slot="aviso-fora-do-periodo">
            Há carga fora do período da turma (colunas «fora»): o período mudou no cadastro.
          </span>
        ) : null}
        {turma.modalidade === "ead" ? (
          <span className="text-atrasado-tinta">{AVISO_DE_TURMA_EAD}</span>
        ) : null}
        {turma.modalidade === "semipresencial" ? (
          <span>Semipresencial: as semanas em itálico são da etapa a distância.</span>
        ) : null}
      </div>
      {semPrevisto ? (
        <p role="status" className="text-atrasado-tinta text-sm" data-slot="aviso-sem-previsto">
          {AVISO_SEM_PREVISTO}
        </p>
      ) : null}
      {criar ? <div className="empty:hidden">{criar}</div> : null}
      {fatosDaTurma.erro ? (
        <p role="alert" className="text-conflito-tinta text-sm">
          Não foi possível ler o executado: {fatosDaTurma.erro}
        </p>
      ) : null}
      <NotaDoPrevisto modo={modo} />
      <AvisosDoExecutado avisos={montada.avisos} />
      {editavel ? (
        <EditorDoPrevisto
          turmaId={turma.id}
          turmaCodigo={turma.codigo}
          grade={grade}
          modo={modo}
          rotulo={`Cronograma da ${turma.codigo} — ${modo}`}
          linhas={previsto?.linhas ?? linhas}
          celulas={previsto?.celulas ?? []}
          meta={metaPorSemana}
          instrutorDaLinha={instrutorPorLinha}
          gravarCelula={gravarCelulaDoPrevisto}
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
          habilitados={habilitados}
          escala={escala}
          divergentes={divergentes}
          semSemanas={semSemanas.map((d) => d.nome)}
        />
      ) : (
        <GradeDoCronograma
          grade={grade}
          modo={modo}
          rotulo={`Cronograma da ${turma.codigo} — ${modo}`}
        />
      )}
      {modo !== "previsto" ? (
        <p className="text-texto-suave text-xs" data-slot="estudo-individual">
          Estudo Individual no período: <strong className="text-texto">{ei} TA</strong> — fora da
          soma, como manda o RF-CRONOS-04.
        </p>
      ) : null}
    </div>
  );
}
