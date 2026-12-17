/**
 * *Editar instrutor* — **página própria** (RT-3 do Bloco 10, spec 025, D-35).
 *
 * > *"Edição só em janela ou página própria; um único Editar edita tudo da entidade."* — Bernardo Villas Boas,
 * > 24/10/2026 (`docs/correcoes/padroes-de-tela.md`)
 *
 * ⚠️ **O MESMO FORMULÁRIO QUE FICAVA RECOLHIDO NO FIM DA FICHA** (spec 016, FR-010.2): o cadastro funcional, as
 *    disciplinas habilitadas e a foto (spec 046, item 4).
 * ⚠️ **SEM IDENTIFICAÇÃO CIVIL NEM RESIDÊNCIA** (spec 046, item 3): o sistema não as lê nem as pede.
 * ⚠️ **SEM PERMISSÃO, A TELA DIZ ISSO** — e não mostra um formulário que o banco vai recusar.
 * ⚠️ **SEM MARCADOR DE CLIENTE.** Só o formulário é folha.
 */
import Link from "next/link";

import { EstadoVazio } from "@/components/ciaara/EstadoVazio";
import { EnvioDeFoto } from "@/app/(app)/EnvioDeFoto";
import { NomeInstrutor } from "@/components/ciaara/nome-instrutor";
import { enviarFotoDoInstrutor, removerFotoDoInstrutor } from "@/lib/acoes/foto-do-instrutor";
import { permissoesDoPerfil, pode } from "@/lib/autorizacao/matriz";
import { usuarioDaSessao } from "@/lib/autorizacao/sessao";
import { criarClienteDeServidor } from "@/lib/supabase/server";

import { valoresFuncionaisDe } from "../../campos";
import { comSigla } from "../../catalogo";
import { FormularioDeInstrutor } from "../../FormularioDeInstrutor";
import { lerDisponibilidade, lerFoto, lerListasDoCadastro } from "../../listas";

const COLUNAS_DA_EDICAO =
  "id, codigo, status, posto_graduacao, esp_hab_obs, nome_completo, categoria, om, nome_guerra, nip, data_nascimento, dep_divisao, data_assuncao_setor, email, regime_trabalho, nivel_escolaridade, formacao_principal_secundaria, capacitacoes_didaticas, capacitacao_didatica_a_corrigir, data_inicio_docencia_mb, data_inicio_docencia_ciaara, ultima_avaliacao_desempenho, data_avaliacao_desempenho, preferencia, antiguidade_declarada, area_conhecimento";

export default async function EditarInstrutor({ params }: { params: Promise<{ codigo: string }> }) {
  const { codigo } = await params;
  const usuario = await usuarioDaSessao();
  const permissoes = await permissoesDoPerfil(usuario?.perfil ?? null);
  const voltar = (
    <Link
      href={`/instrutores/${encodeURIComponent(codigo)}`}
      className="text-marca text-sm underline-offset-2 hover:underline"
      data-slot="voltar-a-ficha"
    >
      Voltar à ficha do instrutor
    </Link>
  );

  if (!pode(permissoes, "instrutores", "editar")) {
    return (
      <section className="flex flex-col gap-4">
        <h1 className="text-texto text-lg font-semibold">Editar instrutor</h1>
        <EstadoVazio
          motivo="sem-permissao"
          titulo="O seu perfil não edita instrutor"
          detalhe="Fale com o Admin se precisar deste acesso."
        />
        {voltar}
      </section>
    );
  }

  const supabase = await criarClienteDeServidor();
  const [instrutorRes, disciplinasRes, cursosRes, escalaRes, curriculosRes, listas] =
    await Promise.all([
      supabase.from("vw_instrutores").select(COLUNAS_DA_EDICAO).eq("codigo", codigo).maybeSingle(),
      supabase
        .from("disciplinas")
        .select("id, nome_disciplina, curso_id, curriculo_id, status")
        .order("nome_disciplina"),
      supabase.from("cursos").select("id, codigo, status"),
      supabase
        .from("config_listas")
        .select("valor, ordem")
        .eq("lista", "escala_antiguidade")
        .eq("ativo", true)
        .order("ordem"),
      supabase.from("curriculos").select("id, curso_id, versao, vigente_de").eq("status", "ativo"),
      lerListasDoCadastro(supabase),
    ]);

  const instrutor = instrutorRes.data;
  if (instrutorRes.error || !instrutor) {
    return (
      <section className="flex flex-col gap-4">
        <h1 className="text-texto text-lg font-semibold">Editar instrutor</h1>
        {instrutorRes.error ? (
          <EstadoVazio motivo="sem-permissao" />
        ) : (
          <EstadoVazio
            motivo="sem-dado"
            titulo="Instrutor não encontrado"
            detalhe={`Não há instrutor com o código ${codigo}.`}
          />
        )}
        {voltar}
      </section>
    );
  }

  const [vinculosRes, disponibilidade, foto] = await Promise.all([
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
  const habilitadas = (vinculosRes.data ?? []).flatMap((v) =>
    v.disciplina_id ? [v.disciplina_id] : [],
  );

  return (
    <section className="flex flex-col gap-4">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="text-texto text-lg font-semibold">
            Editar{" "}
            <NomeInstrutor
              instrutor={{
                id: instrutor.id,
                pg: instrutor.posto_graduacao,
                especialidade: instrutor.esp_hab_obs,
                nomeCompleto: instrutor.nome_completo,
                nomeDeGuerra: instrutor.nome_guerra,
              }}
            />
          </h1>
          <p className="text-texto-suave text-sm" data-slot="codigo-do-instrutor">
            Código {instrutor.codigo}
          </p>
        </div>
        {voltar}
      </header>

      {foto !== null && instrutor.id !== null ? (
        <section className="border-borda rounded-ciaara flex flex-col gap-3 border p-4">
          <h2 className="text-texto text-sm font-medium">Foto</h2>
          <EnvioDeFoto
            nome={instrutor.nome_completo ?? ""}
            fotoUrl={foto.url}
            temFoto={foto.tem}
            enviar={enviarFotoDoInstrutor.bind(null, instrutor.id)}
            remover={removerFotoDoInstrutor.bind(null, instrutor.id)}
          />
        </section>
      ) : null}

      {/*
       * ⚠️ SEM AS HABILITAÇÕES LIDAS, NÃO HÁ FORMULÁRIO (RN-DEG-01; revisão do PR #90): ele abriria com todas as disciplinas
       *    desmarcadas, e o *Salvar* sincroniza a lista — desativaria todo vínculo ativo do instrutor sem ninguém ter
       *    mexido no painel.
       */}
      {vinculosRes.error ? (
        <p role="alert" className="text-atrasado-tinta text-sm" data-slot="habilitacoes-ilegiveis">
          Não foi possível ler as disciplinas habilitadas deste instrutor. Recarregue a página antes
          de editar: gravar sem elas desmarcaria todas.
        </p>
      ) : (
        <FormularioDeInstrutor
          modo="edicao"
          instrutorId={instrutor.id}
          iniciais={valoresFuncionaisDe(instrutor)}
          postos={(escalaRes.data ?? []).map((e) => e.valor)}
          disciplinas={catalogo.filter((d) => d.ativa)}
          habilitadas={habilitadas}
          listas={listas}
          disponibilidade={disponibilidade}
        />
      )}
    </section>
  );
}
