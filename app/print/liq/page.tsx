/**
 * A LIQ impressa — `/print/liq?ano=&trimestre=&oficio=` (spec 048, US1; `RF-PDF-05`).
 *
 * ⚠️ **FORA DE `(app)`, SEM CASCA, SEM BOTÃO**: a rota é só o documento, no contrato do DSA, do cronograma e da ficha. Quem
 *    chama `window.print()` é a pessoa, depois de conferir o papel.
 * ⚠️ **A MESMA LEITURA DA PRÉVIA** (`lerDadosDaLiq`): tela e papel não divergem.
 * ⚠️ **COM PENDÊNCIA, SAI COMO MINUTA** (Q3, recomendação adotada sem resposta de Bernardo — alerta, não bloqueio,
 *    `RN-DEG-02`): o aviso "MINUTA — há pendências" no topo e «a definir» em cada lugar vazio da seção 2.
 * ⚠️ **QUEM ABRE O PAPEL É QUEM EMITE** (Q6): ler a prévia (`instrutores:ler`) não basta — a rota exige também o perfil
 *    de `podeEmitir("liq", …)`, o mesmo porteiro do botão; senão `notFound()`.
 */
import { notFound } from "next/navigation";

import { permissoesDoPerfil, pode } from "@/lib/autorizacao/matriz";
import { usuarioDaSessao } from "@/lib/autorizacao/sessao";
import { podeEmitir } from "@/lib/dominio/emissao-de-documentos";
import { ehTrimestre, numeroDoOficio, saiComoMinuta } from "@/lib/dominio/liq";
import { criarClienteDeServidor } from "@/lib/supabase/server";

import { lerDadosDaLiq } from "../../(app)/instrutores/liq/leitura";
import { TemaClaroNaImpressao } from "../cronograma/TemaClaroNaImpressao";
import { DocumentoDaLiq } from "./DocumentoDaLiq";

import "./documento.css";
import "./impressao.css";

export const metadata = { title: "LIQ — impressão" };

export default async function ImpressaoDaLiq({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const busca = await searchParams;
  const umValor = (nome: string): string => {
    const valor = busca[nome];
    return Array.isArray(valor) ? (valor[0] ?? "") : (valor ?? "");
  };
  const ano = Number(umValor("ano"));
  const trimestre = Number(umValor("trimestre"));
  if (!Number.isInteger(ano) || ano < 2000 || ano > 2100 || !ehTrimestre(trimestre)) notFound();

  const usuario = await usuarioDaSessao();
  const permissoes = await permissoesDoPerfil(usuario?.perfil ?? null);
  if (!pode(permissoes, "instrutores", "ler") || !podeEmitir("liq", usuario?.perfil)) notFound();

  const dados = await lerDadosDaLiq(await criarClienteDeServidor(), ano, trimestre);
  if (dados.erro) {
    return (
      <main className="liq-documento" data-slot="papel-nao-lido">
        <p role="alert">Não foi possível montar a LIQ agora: {dados.erro}. Nada foi impresso.</p>
      </main>
    );
  }
  return (
    <main>
      <TemaClaroNaImpressao />
      <DocumentoDaLiq
        trimestre={trimestre}
        periodo={dados.periodo}
        oficio={numeroDoOficio(umValor("oficio"), ano)}
        habilitados={dados.habilitados}
        selecionados={dados.selecionados}
        comandante={dados.comandante}
        minuta={saiComoMinuta(dados.selecionados)}
      />
    </main>
  );
}
