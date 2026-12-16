/**
 * Administração → Permissões: escolhe-se o perfil e vê-se, por módulo, o que ele faz (spec 044, item 11; FR-024, FR-025.7).
 *
 * ⚠️ SÓ O ADMIN EDITA, e quem garante é o banco: as policies de `perfil_permissao` são presas a `app.eh_admin()`, e não à matriz, que
 *    não pode ser a autoridade sobre quem a edita (doc 22 §6.4). Os demais veem a mesma tabela, travada.
 * ⚠️ A LEITURA É ABERTA A QUALQUER SESSÃO, por decisão do mesmo documento: a matriz é a definição pública das regras.
 * ⚠️ Sem a migration da trava e da trilha a tabela é só leitura, com aviso (RN-DEG-01).
 */
import { EstadoVazio } from "@/components/ciaara/EstadoVazio";
import { usuarioDaSessao } from "@/lib/autorizacao/sessao";
import { AVISO_SEM_CAPACIDADE, bancoTem } from "@/lib/banco/capacidades";
import { ehPerfilAdmin } from "@/lib/dominio/perfis";
import { criarClienteDeServidor } from "@/lib/supabase/server";

import { TabelaDePermissoes } from "./TabelaDePermissoes";

type Trava = { perfil: string; recurso: string; acao: string; motivo: string };

export default async function Permissoes() {
  const supabase = await criarClienteDeServidor();
  const [usuario, editavel, { data, error }, travas] = await Promise.all([
    usuarioDaSessao(),
    bancoTem("matriz_editavel"),
    supabase.from("perfil_permissao").select("perfil, recurso, acao").eq("permitido", true),
    supabase.rpc("travas_da_matriz"),
  ]);

  if (error || !data || data.length === 0) {
    return (
      <EstadoVazio
        motivo="sem-dado"
        detalhe="As permissões não puderam ser lidas agora. Recarregue a página."
      />
    );
  }

  const ehAdmin = ehPerfilAdmin(usuario?.perfil);
  return (
    <section className="flex flex-col gap-3" data-slot="pagina-de-permissoes">
      <header className="flex flex-col gap-1">
        <h1 className="text-texto text-lg font-semibold">Permissões</h1>
        <p className="text-texto-suave text-sm">
          O que cada perfil vê e faz. A mudança vale para todos os usuários do perfil, a partir da
          próxima página que abrirem.
        </p>
      </header>
      {ehAdmin && !editavel ? (
        <p className="text-texto-suave text-sm" data-slot="permissoes-so-leitura">
          Mudar as permissões: {AVISO_SEM_CAPACIDADE.toLowerCase()}
        </p>
      ) : null}
      <TabelaDePermissoes
        concedidas={data.map((l) => [l.perfil, `${l.recurso}:${l.acao}`] as const)}
        travas={((travas.data ?? []) as Trava[]).map((t) => [
          t.perfil,
          `${t.recurso}:${t.acao}`,
          t.motivo,
        ])}
        /* Sem as travas lidas, editar ofereceria o que o banco recusa. */
        podeEditar={ehAdmin && editavel && !travas.error}
      />
    </section>
  );
}
