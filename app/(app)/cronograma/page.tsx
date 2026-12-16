/**
 * `/cronograma` — os cronogramas no formato das planilhas da Divisão (spec 035, Épico 7; RF-CRONOS-01).
 *
 * ⚠️ **ESTA PÁGINA SÓ DESPACHA**: cada visão lê o que precisa. A visão, o modo, a turma, o instrutor e a disciplina vivem na
 *    URL (`contracts/telas-e-url.md`); o ano é o do cabeçalho do sistema (RT-6).
 * ⚠️ **TODOS LEEM** (`cronograma:ler`, os nove perfis — C-10); o alcance de curso recorta pelo banco. Criar, editar e
 *    apagar o previsto é de `cronograma:editar`: Admin, Encarregado e Ajudante (spec 044). Não há importação pela tela (D-E1, 08/12/2026).
 * ⚠️ «NÃO HÁ» × «VOCÊ NÃO VÊ» (gotcha 4): sem a permissão de ler, o estado vazio diz isso.
 * ⚠️ SEM MARCADOR DE CLIENTE: só as abas, a alternância, os seletores, a grade editável e os diálogos são folha.
 */
import { BarraDeAcoes } from "@/components/ciaara/barra-de-acoes";
import { BotaoDeIcone } from "@/components/ciaara/botao-de-icone";
import { EstadoVazio } from "@/components/ciaara/EstadoVazio";
import { permissoesDoPerfil, pode } from "@/lib/autorizacao/matriz";
import { restritoAEad } from "@/lib/dominio/exigencias-do-perfil";
import { usuarioDaSessao } from "@/lib/autorizacao/sessao";
import { hojeNaCiaara } from "@/lib/formato/ano-corrente";
import { anoEscolhido } from "@/lib/navegacao/ano-da-tela";
import { lerParametros } from "@/lib/navegacao/esquema";
import { criarClienteDeServidor } from "@/lib/supabase/server";

import { AtualizarAoHabilitar } from "../instrutores/AtualizarAoHabilitar";
import { AbasDoCronograma } from "./AbasDoCronograma";
import { CalendarioProens } from "./CalendarioProens";
import { modoValido, visaoValida } from "./consulta";
import { lerTurmasDoAno } from "./leitura";
import { Salas } from "./Salas";
import { VisaoDeApoinst } from "./VisaoDeApoinst";
import { VisaoPorDisciplina } from "./VisaoPorDisciplina";
import { VisaoPorInstrutor } from "./VisaoPorInstrutor";
import { VisaoPorTurma } from "./VisaoPorTurma";

export default async function Cronograma({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { valores } = lerParametros("/cronograma", await searchParams);
  const usuario = await usuarioDaSessao();
  const permissoes = await permissoesDoPerfil(usuario?.perfil ?? null);
  const podeLer = pode(permissoes, "cronograma", "ler");
  const podeEditar = pode(permissoes, "cronograma", "editar");
  const hoje = hojeNaCiaara();
  const { ano } = await anoEscolhido(String(valores.ano ?? ""), hoje);
  const visao = visaoValida(valores.visao);
  const modo = modoValido(valores.modo);

  const supabase = await criarClienteDeServidor();
  const turmas = podeLer ? await lerTurmasDoAno(supabase, ano) : { dados: [], erro: null };

  const impressao = new URLSearchParams({ visao, modo, ano: String(ano) });
  if (valores.turma) impressao.set("turma", String(valores.turma));
  if (valores.instrutor) impressao.set("instrutor", String(valores.instrutor));
  if (valores.disciplina) impressao.set("disciplina", String(valores.disciplina));
  for (const chave of ["curso", "meio", "situacao"] as const)
    if (valores[chave]) impressao.set(chave, String(valores[chave]));

  return (
    <section className="flex flex-col gap-4" data-slot="cronograma">
      <AtualizarAoHabilitar />
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="text-texto text-xl font-semibold">Cronograma</h1>
          <p className="text-texto-suave text-sm">
            Por turma, por instrutor e por disciplina — previsto, executado e comparação —, o
            Calendário PROENS e a alocação por sala, no formato das planilhas da Divisão. Ano:{" "}
            <strong className="text-texto">{ano}</strong>.
          </p>
        </div>
        <BarraDeAcoes rotulo="Ações do cronograma">
          <BotaoDeIcone
            acao="imprimir"
            rotulo="Imprimir (A4 paisagem)"
            href={`/print/cronograma?${impressao.toString()}&papel=A4`}
            nativo
            data-slot="imprimir-a4"
          />
          <BotaoDeIcone
            acao="imprimir"
            rotulo="Imprimir em A3"
            href={`/print/cronograma?${impressao.toString()}&papel=A3`}
            nativo
            data-slot="imprimir-a3"
          />
        </BarraDeAcoes>
      </header>

      {!podeLer ? (
        <EstadoVazio
          motivo="sem-permissao"
          titulo="Você não vê o cronograma"
          detalhe="O seu perfil não tem a permissão de leitura do cronograma."
        />
      ) : turmas.erro ? (
        <p role="alert" className="text-conflito-tinta text-sm">
          Não foi possível ler as turmas: {turmas.erro}
        </p>
      ) : (
        <AbasDoCronograma>
          {visao === "turma" ? (
            <VisaoPorTurma
              supabase={supabase}
              turmas={turmas.dados}
              codigoDaTurma={String(valores.turma ?? "")}
              modoPedido={modo}
              permissoes={permissoes}
              hoje={hoje}
            />
          ) : null}
          {visao === "instrutor" ? (
            <VisaoPorInstrutor
              supabase={supabase}
              turmas={turmas.dados}
              codigoDoInstrutor={String(valores.instrutor ?? "")}
              modo={modo}
              expandir={String(valores.expandir ?? "")}
              hoje={hoje}
            />
          ) : null}
          {visao === "disciplina" ? (
            <VisaoPorDisciplina
              supabase={supabase}
              turmas={turmas.dados}
              chave={String(valores.disciplina ?? "")}
              modo={modo}
              hoje={hoje}
            />
          ) : null}
          {visao === "calendario" ? (
            <CalendarioProens turmas={turmas.dados} ano={ano} busca={String(valores.busca ?? "")} />
          ) : null}
          {visao === "salas" ? (
            <Salas
              supabase={supabase}
              turmas={turmas.dados}
              ano={ano}
              restritoAEad={restritoAEad(usuario?.escopoCurso)}
              podeEditar={podeEditar}
            />
          ) : null}
          {visao === "apoinst" ? (
            <VisaoDeApoinst
              supabase={supabase}
              ano={ano}
              filtro={{
                curso: String(valores.curso ?? ""),
                meio: String(valores.meio ?? ""),
                situacao: String(valores.situacao ?? ""),
              }}
              hoje={hoje}
            />
          ) : null}
        </AbasDoCronograma>
      )}
    </section>
  );
}
