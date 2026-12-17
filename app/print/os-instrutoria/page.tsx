/**
 * A OS de Instrutoria impressa — `/print/os-instrutoria?ano=&trimestre=` (US3) ou `?turma=` (US4) — spec 048, `FR-012`.
 *
 * ⚠️ **FORA DE `(app)`, SEM CASCA, SEM BOTÃO**: a rota é só o documento.
 * ⚠️ **A MESMA LEITURA DA TELA** (`leitura.ts` da OS).
 * ⚠️ **QUEM ABRE O PAPEL É QUEM EMITE** (Q6): ler o DSA (`registros_aula:ler`) e o perfil de `podeEmitir("os", …)` —
 *    Encarregado, Ajudante e Admin —, o mesmo porteiro do botão. Senão `notFound()`;
 *    turma fora do alcance e turma inexistente dão o mesmo `notFound()`, de propósito (como no DSA).
 */
import { notFound } from "next/navigation";

import { permissoesDoPerfil, pode } from "@/lib/autorizacao/matriz";
import { usuarioDaSessao } from "@/lib/autorizacao/sessao";
import { podeEmitir } from "@/lib/dominio/emissao-de-documentos";
import { ehTrimestre } from "@/lib/dominio/liq";
import { hojeNaCiaara } from "@/lib/formato/ano-corrente";
import { criarClienteDeServidor } from "@/lib/supabase/server";

import { lerOsDaTurma, lerOsDoTrimestre } from "../../(app)/instrutores/os-instrutoria/leitura";
import { TemaClaroNaImpressao } from "../cronograma/TemaClaroNaImpressao";
import { DocumentoDaOs } from "./DocumentoDaOs";

import "./documento.css";
import "./impressao.css";

export const metadata = { title: "OS de Instrutoria — impressão" };

export default async function ImpressaoDaOs({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const busca = await searchParams;
  const umValor = (nome: string): string => {
    const valor = busca[nome];
    return Array.isArray(valor) ? (valor[0] ?? "") : (valor ?? "");
  };

  const usuario = await usuarioDaSessao();
  const permissoes = await permissoesDoPerfil(usuario?.perfil ?? null);
  if (!pode(permissoes, "registros_aula", "ler") || !podeEmitir("os", usuario?.perfil)) notFound();

  const supabase = await criarClienteDeServidor();
  const hoje = hojeNaCiaara();
  const turma = umValor("turma").trim();
  let dados;
  if (turma !== "") {
    dados = await lerOsDaTurma(supabase, turma, hoje);
    if (dados === null) notFound();
  } else {
    const ano = Number(umValor("ano"));
    const trimestre = Number(umValor("trimestre"));
    if (!Number.isInteger(ano) || ano < 2000 || ano > 2100 || !ehTrimestre(trimestre)) notFound();
    dados = await lerOsDoTrimestre(supabase, ano, trimestre, hoje);
  }

  if (dados.erro || dados.os === null) {
    return (
      <main className="os-documento" data-slot="papel-nao-lido">
        <p role="alert">
          Não foi possível montar a OS de Instrutoria agora: {dados.erro ?? "leitura incompleta"}.
          Nada foi impresso.
        </p>
      </main>
    );
  }

  return (
    <main>
      <TemaClaroNaImpressao />
      <DocumentoDaOs recorte={dados.recorte} parcial={dados.parcial} os={dados.os} />
    </main>
  );
}
