/**
 * A ficha do instrutor em papel — `/print/instrutor?codigo=` (spec 046, itens 3 e 5).
 *
 * ⚠️ **FORA DE `(app)`, SEM CASCA, SEM BOTÃO**: a rota é só o documento, no contrato do DSA e do cronograma.
 * ⚠️ **A MESMA FOLHA DA TELA** (`FichaEmLeitura`): papel e tela não divergem.
 * ⚠️ **IDENTIFICAÇÃO CIVIL E RESIDÊNCIA SAEM EM BRANCO**, para preencher à mão, com a assinatura do instrutor. O sistema não as lê,
 *    nem para quem teria permissão.
 * ⚠️ **A PERMISSÃO É A DA FICHA** (`instrutores:ler`), senão `notFound()`.
 */
import { notFound } from "next/navigation";

import { Avatar, AvatarImagem, AvatarRecuo } from "@/components/ui/avatar";
import { permissoesDoPerfil, pode } from "@/lib/autorizacao/matriz";
import { usuarioDaSessao } from "@/lib/autorizacao/sessao";
import { CAMPOS_EM_BRANCO } from "@/lib/dominio/ficha-impressa";
import { iniciaisDoNome } from "@/lib/dominio/iniciais-do-nome";
import { hojeNaCiaara } from "@/lib/formato/ano-corrente";
import { dataParaLeitura } from "@/lib/formato/data";
import { criarClienteDeServidor } from "@/lib/supabase/server";

import { COLUNAS_DA_FICHA, valoresFuncionaisDe } from "../../(app)/instrutores/campos";
import { comSigla, gruposHabilitados } from "../../(app)/instrutores/catalogo";
import { FichaEmLeitura } from "../../(app)/instrutores/[codigo]/FichaEmLeitura";
import { lerDisponibilidade, lerFoto } from "../../(app)/instrutores/listas";
import { TemaClaroNaImpressao } from "../cronograma/TemaClaroNaImpressao";

import "./impressao.css";

export default async function ImpressaoDaFichaDoInstrutor({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { codigo } = await searchParams;
  const usuario = await usuarioDaSessao();
  const permissoes = await permissoesDoPerfil(usuario?.perfil ?? null);
  if (typeof codigo !== "string" || !pode(permissoes, "instrutores", "ler")) notFound();

  const supabase = await criarClienteDeServidor();
  const { data: instrutor } = await supabase
    .from("vw_instrutores")
    .select(COLUNAS_DA_FICHA)
    .eq("codigo", codigo)
    .maybeSingle();
  if (!instrutor?.id) notFound();

  const [disciplinasRes, cursosRes, curriculosRes, vinculosRes, disponibilidade, foto] =
    await Promise.all([
      supabase
        .from("disciplinas")
        .select("id, nome_disciplina, curso_id, curriculo_id, status")
        .order("nome_disciplina"),
      supabase.from("cursos").select("id, codigo, status"),
      supabase.from("curriculos").select("id, curso_id, versao, vigente_de").eq("status", "ativo"),
      supabase
        .from("instrutor_disciplina")
        .select("disciplina_id")
        .eq("instrutor_id", instrutor.id)
        .eq("status", "ativo"),
      lerDisponibilidade(supabase, instrutor.id),
      lerFoto(supabase, instrutor.id),
    ]);
  const catalogo = comSigla(
    disciplinasRes.data ?? [],
    cursosRes.data ?? [],
    curriculosRes.data ?? [],
  );

  const iniciais = iniciaisDoNome(instrutor.nome_completo ?? "");
  return (
    <main
      className="ficha-impressa bg-superficie text-texto flex flex-col gap-3 text-sm"
      data-slot="ficha-impressa"
    >
      <TemaClaroNaImpressao />
      <header className="border-borda flex items-start justify-between gap-4 border-b pb-3">
        <div className="flex flex-col gap-1">
          <p className="text-texto-suave text-xs uppercase">
            CIAARA-11 · Divisão de Administração Acadêmica
          </p>
          <h1 className="text-lg font-semibold">Ficha do instrutor</h1>
          <p className="text-texto-suave text-xs">
            Código {instrutor.codigo} · impressa em {dataParaLeitura(hojeNaCiaara())}
          </p>
        </div>
        {foto?.url ? (
          <Avatar className="size-24">
            <AvatarImagem src={foto.url} alt="Foto do instrutor" />
            <AvatarRecuo>{iniciais}</AvatarRecuo>
          </Avatar>
        ) : null}
      </header>

      <FichaEmLeitura
        id={instrutor.id}
        valores={valoresFuncionaisDe(instrutor)}
        disponibilidade={disponibilidade}
        habilitadas={
          vinculosRes.error
            ? null
            : gruposHabilitados(
                catalogo,
                (vinculosRes.data ?? []).flatMap((v) => (v.disciplina_id ? [v.disciplina_id] : [])),
                null,
              )
        }
      />

      <section
        className="border-borda rounded-ciaara flex flex-col gap-3 border p-4"
        data-slot="campos-em-branco"
      >
        <h2 className="font-semibold">Identificação civil e residência</h2>
        <dl className="grid grid-cols-3 gap-x-6 gap-y-4">
          {CAMPOS_EM_BRANCO.map((campo) => (
            <div key={campo.rotulo} className={campo.largo ? "col-span-2" : undefined}>
              <dt className="text-texto-suave text-xs">{campo.rotulo}</dt>
              <dd className="border-borda-forte h-6 border-b" />
            </div>
          ))}
        </dl>
      </section>

      <section className="grid grid-cols-2 gap-10 pt-12" data-slot="assinatura-do-instrutor">
        <p className="border-borda-forte border-t pt-1 text-center text-xs">
          Assinatura do instrutor
        </p>
        <p className="border-borda-forte border-t pt-1 text-center text-xs">Local e data</p>
      </section>
    </main>
  );
}
