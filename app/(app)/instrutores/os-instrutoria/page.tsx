/**
 * A OS de Instrutoria — a tela de conferência e o caminho para o papel (spec 048, US3 e US4; `RF-PDF-06`).
 *
 * ⚠️ **DOIS RECORTES** (`FR-009`): *Por trimestre* (o ano do cabeçalho + um dos quatro trimestres) e *Por curso* (as turmas
 *    do ano, cada uma levando à OS dela, do início ao fim). O semestre da v2.0 saiu.
 * ⚠️ **A TELA MOSTRA A MESMA FOLHA DO PAPEL** (`DocumentoDaOs`), lida pela mesma função.
 * ⚠️ **LER ≠ EMITIR** (Q6, recomendação adotada sem resposta de Bernardo): a tela é de quem lê o DSA
 *    (`registros_aula:ler`, o mesmo do botão na lista); o Imprimir e os links para o papel são só de quem EMITE
 *    (`podeEmitir("os", perfil)`: Encarregado, Ajudante e Admin), e quem só lê vê a frase de quem emite. (Q6, adotada
 *    por padrão: a matriz não tem a chave `os_instrutoria`, e criá-la é migration).
 * Server Component: nenhum marcador de cliente.
 */
import Link from "next/link";

import { BarraDeAcoes } from "@/components/ciaara/barra-de-acoes";
import { BotaoDeIcone } from "@/components/ciaara/botao-de-icone";
import { EstadoVazio } from "@/components/ciaara/EstadoVazio";
import { permissoesDoPerfil, pode } from "@/lib/autorizacao/matriz";
import { usuarioDaSessao } from "@/lib/autorizacao/sessao";
import { podeEmitir, quemEmite } from "@/lib/dominio/emissao-de-documentos";
import { TRIMESTRES, trimestrePadrao, type Trimestre } from "@/lib/dominio/liq";
import { emOrdemDeTurma } from "@/lib/dominio/ordem-de-cursos";
import { anoEscolhido } from "@/lib/navegacao/ano-da-tela";
import { enderecoDaOsDaTurma } from "@/lib/navegacao/endereco-de-turma";
import { lerParametros } from "@/lib/navegacao/esquema";
import { criarClienteDeServidor } from "@/lib/supabase/server";

import { DocumentoDaOs } from "../../../print/os-instrutoria/DocumentoDaOs";
import { lerOsDoTrimestre } from "./leitura";

import "../../../print/os-instrutoria/documento.css";

const ABA_ATIVA = "bg-marca text-marca-contraste rounded-ciaara px-3 py-1 text-sm font-medium";
const ABA = "border-borda text-texto rounded-ciaara border px-3 py-1 text-sm";

export default async function OsDeInstrutoria({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { valores } = lerParametros("/instrutores/os-instrutoria", await searchParams);
  const escolha = await anoEscolhido(String(valores.ano));
  const ano = escolha.ano;
  const recorte = valores.recorte === "curso" ? "curso" : "trimestre";
  const pedido = Number(valores.trimestre);
  const trimestre: Trimestre = (TRIMESTRES as readonly number[]).includes(pedido)
    ? (pedido as Trimestre)
    : trimestrePadrao(ano, escolha.hoje);

  const usuario = await usuarioDaSessao();
  const permissoes = await permissoesDoPerfil(usuario?.perfil ?? null);
  const emite = pode(permissoes, "registros_aula", "ler") && podeEmitir("os", usuario?.perfil);
  const daTela = (extra: string) => `/instrutores/os-instrutoria?ano=${ano}&${extra}`;
  const enderecoDoPapel = `/print/os-instrutoria?ano=${ano}&trimestre=${trimestre}`;

  const cabecalho = (
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-col gap-1">
        <h1 className="text-texto text-lg font-semibold">OS de Instrutoria</h1>
        <p className="text-texto-suave text-xs">
          Quem deu aula, em que curso e disciplina, e quantos tempos — o executado do DSA. Ano {ano}
          , o do cabeçalho.
        </p>
      </div>
      <BarraDeAcoes rotulo="Ações da OS de Instrutoria">
        <BotaoDeIcone
          acao="voltar"
          rotulo="Voltar a Instrutores"
          href={`/instrutores?ano=${ano}`}
          data-slot="voltar-a-instrutores"
        />
        {recorte === "trimestre" && emite ? (
          <BotaoDeIcone
            acao="imprimir"
            rotulo={`Imprimir a OS do ${trimestre}º trimestre`}
            variante="padrao"
            href={enderecoDoPapel}
            data-slot="imprimir-os"
          />
        ) : null}
      </BarraDeAcoes>
    </header>
  );

  if (!pode(permissoes, "registros_aula", "ler")) {
    return (
      <section className="flex flex-col gap-4">
        {cabecalho}
        <EstadoVazio
          motivo="sem-permissao"
          detalhe="O seu perfil não lê os lançamentos do DSA, de onde a OS sai."
        />
      </section>
    );
  }

  const supabase = await criarClienteDeServidor();
  return (
    <section className="flex flex-col gap-5" data-slot="tela-da-os">
      {cabecalho}

      <nav aria-label="Recorte da OS" className="flex flex-wrap gap-2">
        <Link
          href={daTela(`recorte=trimestre&trimestre=${trimestre}`)}
          aria-current={recorte === "trimestre" ? "page" : undefined}
          className={recorte === "trimestre" ? ABA_ATIVA : ABA}
        >
          Por trimestre
        </Link>
        <Link
          href={daTela("recorte=curso")}
          aria-current={recorte === "curso" ? "page" : undefined}
          className={recorte === "curso" ? ABA_ATIVA : ABA}
          data-slot="os-por-curso"
        >
          Por curso
        </Link>
      </nav>

      {emite ? null : (
        <p className="text-texto-suave text-sm" data-slot="quem-emite-a-os">
          {quemEmite("os")}
        </p>
      )}

      {recorte === "trimestre" ? (
        <PorTrimestre
          supabase={supabase}
          ano={ano}
          trimestre={trimestre}
          hoje={escolha.hoje}
          daTela={daTela}
          emite={emite}
        />
      ) : (
        <PorCurso supabase={supabase} ano={ano} emite={emite} />
      )}
    </section>
  );
}

type Cliente = Awaited<ReturnType<typeof criarClienteDeServidor>>;

async function PorTrimestre({
  supabase,
  ano,
  trimestre,
  hoje,
  daTela,
  emite,
}: {
  readonly supabase: Cliente;
  readonly ano: number;
  readonly trimestre: Trimestre;
  readonly hoje: string;
  readonly daTela: (extra: string) => string;
  /** O NIP só para quem emite (SG-03). */
  readonly emite: boolean;
}) {
  const dados = await lerOsDoTrimestre(supabase, ano, trimestre, hoje);
  return (
    <>
      <nav aria-label="Trimestre" className="flex flex-wrap gap-2" data-slot="trimestres-da-os">
        {TRIMESTRES.map((t) => (
          <Link
            key={t}
            href={daTela(`recorte=trimestre&trimestre=${t}`)}
            aria-current={t === trimestre ? "page" : undefined}
            className={t === trimestre ? ABA_ATIVA : ABA}
          >
            {t}º trimestre
          </Link>
        ))}
      </nav>
      {dados.erro || dados.os === null ? (
        <EstadoVazio
          motivo="falha-de-leitura"
          detalhe={`A OS não foi montada: ${dados.erro ?? "leitura incompleta"}.`}
        />
      ) : (
        <>
          {dados.os.totalGeral !== dados.os.temposDosRegistros ? (
            <p className="text-texto-suave text-sm" data-slot="os-conferencia-com-o-dsa">
              {dados.os.temposDosRegistros} tempos de aula no DSA e {dados.os.totalGeral} na OS: a
              aula com mais de um instrutor conta para cada um, e a aula sem instrutor não entra.
            </p>
          ) : null}
          <div
            className="border-borda rounded-ciaara overflow-x-auto border"
            data-slot="previa-da-os"
          >
            <DocumentoDaOs
              recorte={dados.recorte}
              parcial={dados.parcial}
              os={dados.os}
              comNip={emite}
            />
          </div>
        </>
      )}
    </>
  );
}

async function PorCurso({
  supabase,
  ano,
  emite,
}: {
  readonly supabase: Cliente;
  readonly ano: number;
  /** Quem só lê vê as turmas sem link: o papel é de quem emite (Q6). */
  readonly emite: boolean;
}) {
  const [turmasRes, cursosRes] = await Promise.all([
    supabase
      .from("turmas")
      .select("id, codigo, curso_id, ano_letivo, status")
      .eq("ano_letivo", ano),
    supabase.from("cursos").select("id, codigo, classificacao"),
  ]);
  if (turmasRes.error || cursosRes.error) {
    return <EstadoVazio motivo="falha-de-leitura" detalhe="As turmas do ano não foram lidas." />;
  }
  const cursos = new Map((cursosRes.data ?? []).map((c) => [c.id, c]));
  const turmas = emOrdemDeTurma(
    (turmasRes.data ?? [])
      /* A arquivada fica: é no fim do curso que a OS dele se emite (crítico, 18/12/2026, TC-002). */
      .filter((t) => t.status !== "cancelada")
      .map((t) => ({
        codigo: t.codigo,
        cursoCodigo: cursos.get(t.curso_id)?.codigo ?? t.codigo,
        cursoClassificacao: cursos.get(t.curso_id)?.classificacao ?? null,
        ano: t.ano_letivo,
        status: t.status,
      })),
  );
  if (turmas.length === 0) {
    return (
      <EstadoVazio
        motivo="sem-dado"
        titulo={`Nenhuma turma em ${ano}`}
        detalhe="Troque o ano no cabeçalho para ver as turmas de outro ano."
      />
    );
  }
  const porCurso = new Map<string, typeof turmas>();
  for (const t of turmas) porCurso.set(t.cursoCodigo, [...(porCurso.get(t.cursoCodigo) ?? []), t]);
  return (
    <section className="flex flex-col gap-3" data-slot="os-turmas-do-ano">
      <p className="text-texto-suave text-sm">
        {emite ? "Cada turma leva à OS dela" : "A OS de cada turma sai"}, com todas as aulas, do
        início ao fim. Turma em andamento sai parcial, até hoje.
      </p>
      <ul className="flex flex-col gap-2">
        {[...porCurso].map(([curso, doCurso]) => (
          <li key={curso} className="flex flex-wrap items-baseline gap-2">
            <span className="text-texto w-40 text-sm font-medium">{curso}</span>
            {doCurso.map((t) => {
              const rotulo = `${t.codigo}${
                t.status === "ativa"
                  ? " (em andamento)"
                  : t.status === "planejada"
                    ? " (planejada)"
                    : ""
              }`;
              return emite ? (
                <Link
                  key={t.codigo}
                  href={enderecoDaOsDaTurma(t.codigo)}
                  className="text-marca text-sm underline"
                  data-slot="os-da-turma"
                >
                  {rotulo}
                </Link>
              ) : (
                <span key={t.codigo} className="text-texto text-sm" data-slot="os-da-turma">
                  {rotulo}
                </span>
              );
            })}
          </li>
        ))}
      </ul>
    </section>
  );
}
