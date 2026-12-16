/**
 * A impressão do cronograma — `/print/cronograma?visao=&modo=&turma=&instrutor=&disciplina=&ano=&papel=A4|A3` (spec 035,
 * FR-022; RF-PDF-03, RNF-COMP-01).
 *
 * ⚠️ **FORA DE `(app)`, SEM CASCA, SEM BOTÃO**: a rota é só o documento; `window.print()` é de quem imprime (o mesmo contrato
 *    do DSA). Cabeçalho (sistema, visão, recorte, ano, data), a grade e a legenda.
 * ⚠️ **A MESMA LEITURA DA TELA, PELAS MESMAS FUNÇÕES** (`leitura.ts`, `montagem-*.ts`): papel e tela não divergem.
 * ⚠️ **A PERMISSÃO É A DA TELA DE DESTINO** (`cronograma:ler`), senão `notFound()`.
 */
import { notFound } from "next/navigation";

import { permissoesDoPerfil, pode } from "@/lib/autorizacao/matriz";
import { restritoAEad } from "@/lib/dominio/exigencias-do-perfil";
import { usuarioDaSessao } from "@/lib/autorizacao/sessao";
import { dataParaLeitura } from "@/lib/formato/data";
import { hojeNaCiaara } from "@/lib/formato/ano-corrente";
import { anoEscolhido } from "@/lib/navegacao/ano-da-tela";
import { lerParametros } from "@/lib/navegacao/esquema";
import { criarClienteDeServidor } from "@/lib/supabase/server";

import { AvisosDoExecutado, NotaDoPrevisto } from "../../(app)/cronograma/AvisosDoExecutado";
import { CalendarioProens } from "../../(app)/cronograma/CalendarioProens";
import {
  modoValido,
  ROTULO_DA_VISAO,
  ROTULO_DO_MODO,
  visaoValida,
} from "../../(app)/cronograma/consulta";
import { GradeDoCronograma } from "../../(app)/cronograma/GradeDoCronograma";
import { paraTela } from "../../(app)/cronograma/grade-para-tela";
import {
  disciplinasDosFatos,
  lerDisciplinasDasTurmas,
  lerFatos,
  lerInstrutores,
  lerMeta,
  lerNomesDasDisciplinas,
  lerPrevisto,
  lerTurmasDoAno,
  linhasDaGrade,
  semanasDaGrade,
} from "../../(app)/cronograma/leitura";
import { montarGradeDaTurma } from "../../(app)/cronograma/montagem-da-turma";
import { Salas } from "../../(app)/cronograma/Salas";
import { VisaoDeApoinst } from "../../(app)/cronograma/VisaoDeApoinst";
import { VisaoPorDisciplina } from "../../(app)/cronograma/VisaoPorDisciplina";
import { VisaoPorInstrutor } from "../../(app)/cronograma/VisaoPorInstrutor";
import { TemaClaroNaImpressao } from "./TemaClaroNaImpressao";

import "./impressao.css";

export default async function ImpressaoDoCronograma({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  /* `FR-035`: a impressão HERDA os parâmetros da tela de origem — não há rota de impressão no contrato. */
  const { valores } = lerParametros("/cronograma", await searchParams);
  const usuario = await usuarioDaSessao();
  const permissoes = await permissoesDoPerfil(usuario?.perfil ?? null);
  if (!pode(permissoes, "cronograma", "ler")) notFound();

  const hoje = hojeNaCiaara();
  const { ano } = await anoEscolhido(String(valores.ano ?? ""), hoje);
  const visao = visaoValida(valores.visao);
  const modo = modoValido(valores.modo);
  const papel = String(valores.papel) === "A3" ? "A3" : "A4";
  const supabase = await criarClienteDeServidor();
  const turmas = await lerTurmasDoAno(supabase, ano);

  let recorte = "";
  let corpo: React.ReactNode = null;

  if (visao === "turma") {
    const codigo = String(valores.turma ?? "");
    const turma = turmas.dados.find((t) => t.codigo === codigo);
    if (!turma) notFound();
    recorte = `${turma.codigo} · ${turma.nomeCurso}`;
    const [previstos, disciplinas, instrutores] = await Promise.all([
      lerPrevisto(supabase, [turma.id]),
      lerDisciplinasDasTurmas(supabase, [turma.id]),
      lerInstrutores(supabase),
    ]);
    const previsto = previstos.dados.get(turma.id);
    const modoReal = previsto?.temPrevisto ? modo : "executado";
    const semanas = semanasDaGrade(turma, previsto);
    if (semanas.length === 0) notFound();
    const linhas = linhasDaGrade(previsto, disciplinas.get(turma.id) ?? []);
    const [meta, fatos] = await Promise.all([
      lerMeta(supabase, turma, semanas),
      modoReal === "previsto" ? Promise.resolve(null) : lerFatos(supabase, [turma.id]),
    ]);
    const fatosDaTurma = fatos?.get(turma.id) ?? {
      daTurma: [],
      porInstrutor: [],
      foraDoDsa: [],
      erro: null,
    };
    const montada = montarGradeDaTurma({
      modo: modoReal,
      semanas,
      linhas,
      celulas: previsto?.celulas ?? [],
      fatos: fatosDaTurma,
      disciplinas: await lerNomesDasDisciplinas(supabase, disciplinasDosFatos(fatosDaTurma)),
      meta,
      instrutores: new Map(instrutores.dados.map((i) => [i.id, i])),
      hoje,
      editavel: false,
    });
    recorte += ` · ${ROTULO_DO_MODO[modoReal]}`;
    corpo = (
      <div className="flex flex-col gap-2">
        <NotaDoPrevisto modo={modoReal} />
        {fatosDaTurma.erro ? (
          <p role="alert" className="text-conflito-tinta text-sm">
            Não foi possível ler o executado: {fatosDaTurma.erro}
          </p>
        ) : null}
        <AvisosDoExecutado avisos={montada.avisos} />
        <GradeDoCronograma
          grade={paraTela(montada.grade, montada.instrutorDaLinha, montada.comparacao)}
          modo={modoReal}
          rotulo={`Cronograma da ${turma.codigo}`}
        />
      </div>
    );
  } else if (visao === "instrutor") {
    recorte = String(valores.instrutor ?? "")
      ? `Instrutor ${String(valores.instrutor)} · ${ROTULO_DO_MODO[modo]}`
      : `Todos os instrutores · ${ROTULO_DO_MODO[modo]}`;
    corpo = (
      <VisaoPorInstrutor
        supabase={supabase}
        turmas={turmas.dados}
        codigoDoInstrutor={String(valores.instrutor ?? "")}
        modo={modo}
        expandir="todos"
        hoje={hoje}
        impressao
      />
    );
  } else if (visao === "disciplina") {
    recorte = `${String(valores.disciplina ?? "")} · ${ROTULO_DO_MODO[modo]}`;
    corpo = (
      <VisaoPorDisciplina
        supabase={supabase}
        turmas={turmas.dados}
        chave={String(valores.disciplina ?? "")}
        modo={modo}
        hoje={hoje}
        impressao
      />
    );
  } else if (visao === "calendario") {
    recorte = `Calendário PROENS ${ano}`;
    corpo = <CalendarioProens turmas={turmas.dados} ano={ano} busca="" impressao />;
  } else if (visao === "apoinst") {
    recorte = `Cronograma de APOINST ${ano}`;
    corpo = (
      <VisaoDeApoinst
        supabase={supabase}
        ano={ano}
        filtro={{
          curso: String(valores.curso ?? ""),
          meio: String(valores.meio ?? ""),
          situacao: String(valores.situacao ?? ""),
        }}
        hoje={hoje}
        impressao
      />
    );
  } else {
    recorte = `Alocação por sala ${ano}`;
    corpo = (
      <Salas
        supabase={supabase}
        turmas={turmas.dados}
        ano={ano}
        restritoAEad={restritoAEad(usuario?.escopoCurso)}
        podeEditar={false}
        impressao
      />
    );
  }

  return (
    <main
      className="cronograma-impressao bg-superficie text-texto"
      data-slot="cronograma-impressao"
      data-papel={papel}
      data-visao={visao}
    >
      <TemaClaroNaImpressao />
      <header className="border-borda mb-3 flex flex-wrap items-baseline justify-between gap-2 border-b pb-2">
        <div>
          <p className="text-texto-suave text-[10px] uppercase">
            CIAARA-11 · Sistema de Gestão Acadêmica · Cronograma
          </p>
          <h1 className="text-sm font-semibold">
            {ROTULO_DA_VISAO[visao]} — {recorte}
          </h1>
        </div>
        <p className="text-texto-suave text-[10px]">
          Ano {ano} · impresso em {dataParaLeitura(hoje)} · {papel} paisagem
        </p>
      </header>
      {corpo}
    </main>
  );
}
