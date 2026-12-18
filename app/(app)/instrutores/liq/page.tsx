/**
 * A LIQ — a prévia em tela, com as pendências e o Imprimir (spec 048, US1 e US2; `RF-PDF-05`).
 *
 * ⚠️ **SÓ ANO E TRIMESTRE** (US1, cenário 1): o ano é o do cabeçalho (RT-6), o trimestre é um dos quatro links. O número do
 *    ofício é digitado aqui e vai só para o papel — nada é gravado (`FR-013`).
 * ⚠️ **TODAS AS PENDÊNCIAS DE UMA VEZ, CADA UMA COM O CAMINHO** (US2, `FR-007`): a ficha da turma, na seção de disciplinas,
 *    onde se acertam o período e o instrutor selecionado. **Pendência é alerta, não bloqueio** (Q3, recomendação adotada
 *    sem resposta de Bernardo): a LIQ imprime como MINUTA, com «a definir» em cada lugar vazio.
 * ⚠️ **A MESMA LEITURA DO PAPEL** (`lerDadosDaLiq`), e a prévia é a MESMA folha (`DocumentoDaLiq`).
 * ⚠️ **LER ≠ EMITIR** (Q6): a tela e a prévia são de quem lê instrutores (`instrutores:ler`, o mesmo do botão na lista);
 *    o Imprimir é só de quem EMITE (`podeEmitir("liq", perfil)`), e quem só lê vê a frase de quem emite. A matriz não tem a
 *    chave `liq`, e criá-la é migration.
 * Server Component: nenhum marcador de cliente.
 */
import Link from "next/link";

import { BarraDeAcoes } from "@/components/ciaara/barra-de-acoes";
import { BotaoDeIcone } from "@/components/ciaara/botao-de-icone";
import { EstadoVazio } from "@/components/ciaara/EstadoVazio";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { permissoesDoPerfil, pode } from "@/lib/autorizacao/matriz";
import { usuarioDaSessao } from "@/lib/autorizacao/sessao";
import { podeEmitir, quemEmite } from "@/lib/dominio/emissao-de-documentos";
import { saiComoMinuta, TRIMESTRES, trimestrePadrao, type Trimestre } from "@/lib/dominio/liq";
import { dataParaLeitura } from "@/lib/formato/data";
import { anoEscolhido } from "@/lib/navegacao/ano-da-tela";
import { enderecoDaSecaoDeDisciplinas } from "@/lib/navegacao/endereco-de-turma";
import { lerParametros } from "@/lib/navegacao/esquema";
import { criarClienteDeServidor } from "@/lib/supabase/server";

import { DocumentoDaLiq } from "../../../print/liq/DocumentoDaLiq";
import { lerDadosDaLiq } from "./leitura";

import "../../../print/liq/documento.css";

export default async function LiqDoTrimestre({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { valores } = lerParametros("/instrutores/liq", await searchParams);
  const escolha = await anoEscolhido(String(valores.ano));
  const ano = escolha.ano;
  const pedido = Number(valores.trimestre);
  const trimestre: Trimestre = (TRIMESTRES as readonly number[]).includes(pedido)
    ? (pedido as Trimestre)
    : trimestrePadrao(ano, escolha.hoje);

  const usuario = await usuarioDaSessao();
  const permissoes = await permissoesDoPerfil(usuario?.perfil ?? null);
  const cabecalho = (
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-col gap-1">
        <h1 className="text-texto text-lg font-semibold">
          LIQ — Lista de Instrutores Qualificados
        </h1>
        <p className="text-texto-suave text-xs">
          Ano {ano}, o do cabeçalho. Escolha o trimestre; a lista sai no modelo da NORMHIDRO nº
          30-23.
        </p>
      </div>
      <BarraDeAcoes rotulo="Ações da LIQ">
        <BotaoDeIcone
          acao="voltar"
          rotulo="Voltar a Instrutores"
          href={`/instrutores?ano=${ano}`}
          data-slot="voltar-a-instrutores"
        />
      </BarraDeAcoes>
    </header>
  );

  if (!pode(permissoes, "instrutores", "ler")) {
    return (
      <section className="flex flex-col gap-4">
        {cabecalho}
        <EstadoVazio
          motivo="sem-permissao"
          detalhe="O seu perfil não lê o cadastro de instrutores, de onde a LIQ sai."
        />
      </section>
    );
  }

  const dados = await lerDadosDaLiq(await criarClienteDeServidor(), ano, trimestre);
  const corrigiveis = dados.pendencias.filter((p) => !p.arquivada);
  const arquivadas = dados.pendencias.length - corrigiveis.length;
  const semPeriodo = corrigiveis.filter((p) => p.tipo === "sem_periodo");
  const semInstrutor = corrigiveis.filter((p) => p.tipo === "sem_instrutor");

  return (
    <section className="flex flex-col gap-5" data-slot="tela-da-liq">
      {cabecalho}

      <nav aria-label="Trimestre" className="flex flex-wrap gap-2" data-slot="trimestres-da-liq">
        {TRIMESTRES.map((t) => (
          <Link
            key={t}
            href={`/instrutores/liq?ano=${ano}&trimestre=${t}`}
            aria-current={t === trimestre ? "page" : undefined}
            className={
              t === trimestre
                ? "bg-marca text-marca-contraste rounded-ciaara px-3 py-1 text-sm font-medium"
                : "border-borda text-texto rounded-ciaara border px-3 py-1 text-sm"
            }
          >
            {t}º trimestre
          </Link>
        ))}
      </nav>

      <p className="text-texto-suave text-sm">
        {trimestre}º trimestre de {ano}: de {dataParaLeitura(dados.periodo.inicio)} a{" "}
        {dataParaLeitura(dados.periodo.termino)}.
      </p>

      {dados.erro ? (
        <EstadoVazio motivo="falha-de-leitura" detalhe={`A LIQ não foi montada: ${dados.erro}.`} />
      ) : (
        <>
          <p className="text-texto text-sm" data-slot="resumo-da-liq">
            {dados.habilitados.length} instrutor(es) habilitado(s) na seção 1 ·{" "}
            {dados.selecionados.length} curso(s) ou turma(s) na seção 2 · {dados.pendencias.length}{" "}
            pendência(s).
          </p>

          {arquivadas > 0 ? (
            <p className="text-texto-suave text-sm" data-slot="pendencias-de-turma-arquivada">
              {arquivadas} dessas pendência(s) são de turma já arquivada: contam para a minuta e não
              aparecem na lista para corrigir.
            </p>
          ) : null}

          {corrigiveis.length > 0 ? (
            <section
              className="border-borda rounded-ciaara flex flex-col gap-3 border p-4"
              data-slot="pendencias-da-liq"
              aria-labelledby="titulo-das-pendencias"
            >
              <h2 id="titulo-das-pendencias" className="text-texto font-semibold">
                Pendências — a LIQ sai como minuta enquanto houver alguma
              </h2>
              {[
                { titulo: "Disciplina sem período", lista: semPeriodo, slot: "sem-periodo" },
                {
                  titulo: "Disciplina sem instrutor selecionado na turma",
                  lista: semInstrutor,
                  slot: "sem-instrutor",
                },
              ].map((grupo) =>
                grupo.lista.length === 0 ? null : (
                  <div key={grupo.slot} className="flex flex-col gap-1">
                    <h3 className="text-texto text-sm font-medium">
                      {grupo.titulo} ({grupo.lista.length})
                    </h3>
                    <ul className="text-texto flex flex-col gap-1 text-sm">
                      {grupo.lista.map((p) => (
                        <li
                          key={`${p.turmaCodigo}|${p.disciplina}`}
                          data-slot={`pendencia-${grupo.slot}`}
                        >
                          {p.curso} · {p.turmaCodigo} · {p.disciplina} —{" "}
                          <Link
                            className="text-marca underline"
                            href={enderecoDaSecaoDeDisciplinas(p.turmaCodigo)}
                          >
                            corrigir na turma
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                ),
              )}
            </section>
          ) : null}

          {podeEmitir("liq", usuario?.perfil) ? (
            <form
              key={`${ano}-${trimestre}`}
              action="/print/liq"
              method="get"
              className="flex flex-wrap items-end gap-3"
              data-slot="formulario-da-liq"
            >
              <input type="hidden" name="ano" value={ano} />
              <input type="hidden" name="trimestre" value={trimestre} />
              <div className="flex flex-col gap-1">
                <Label htmlFor="oficio">Nº do ofício (só para o papel)</Label>
                <Input
                  id="oficio"
                  name="oficio"
                  placeholder={`66/${ano}`}
                  maxLength={20}
                  className="w-40"
                />
              </div>
              <BotaoDeIcone
                acao="imprimir"
                rotulo="Imprimir a LIQ"
                variante="padrao"
                type="submit"
                data-slot="imprimir-liq"
              />
              {dados.pendencias.length > 0 ? (
                <p className="text-texto-suave text-xs" data-slot="aviso-de-minuta">
                  Com {dados.pendencias.length} pendência(s), a LIQ sai como minuta, com «a definir»
                  em cada lugar vazio.
                </p>
              ) : null}
            </form>
          ) : (
            <p className="text-texto-suave text-sm" data-slot="quem-emite-a-liq">
              {quemEmite("liq")}
            </p>
          )}

          <div
            className="border-borda rounded-ciaara overflow-x-auto border"
            data-slot="previa-da-liq"
          >
            <DocumentoDaLiq
              trimestre={trimestre}
              periodo={dados.periodo}
              oficio={`____/${ano}`}
              habilitados={dados.habilitados}
              selecionados={dados.selecionados}
              comandante={dados.comandante}
              minuta={saiComoMinuta(dados.selecionados)}
            />
          </div>
        </>
      )}
    </section>
  );
}
