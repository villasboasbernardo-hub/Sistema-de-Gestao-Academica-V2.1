"use server";

/**
 * Grava as permissões de um perfil (spec 044, item 11).
 *
 * ⚠️ QUEM DECIDE É O BANCO: a policy de `perfil_permissao` só aceita o Admin (`app.eh_admin()`, doc 22 §6.4), e o gatilho recusa o
 *    que está travado e registra cada mudança em `permissoes_alteracoes`.
 * ⚠️ UMA ESCRITA SÓ, com tudo ou nada, e só sobre o que a pessoa viu: a segunda de duas gravações ao mesmo tempo é recusada, com aviso.
 */
import { revalidatePath } from "next/cache";

import { traduzirRecusa, type ErroDoBanco } from "@/lib/acoes/traducao-de-recusas";
import { AVISO_SEM_CAPACIDADE, bancoTem } from "@/lib/banco/capacidades";
import { criarClienteDeServidor } from "@/lib/supabase/server";
import { esquemaDaMudancaDePermissoes } from "@/lib/validacao/permissoes";

export type RespostaDasPermissoes =
  | { readonly ok: true }
  | {
      readonly ok: false;
      readonly erro: string;
      /** Outra pessoa mudou o perfil depois que a tela o leu: ela se atualiza e descarta o rascunho. */
      readonly desatualizada?: true;
    };

const SO_O_ADMIN = "Só o Admin muda as permissões dos perfis.";

export async function gravarPermissoes(entrada: unknown): Promise<RespostaDasPermissoes> {
  const conferido = esquemaDaMudancaDePermissoes.safeParse(entrada);
  if (!conferido.success)
    return { ok: false, erro: conferido.error.issues[0]?.message ?? "Dados inválidos." };
  // Sem a trava e a trilha no banco, a matriz não se edita pela tela.
  if (!(await bancoTem("matriz_editavel"))) return { ok: false, erro: AVISO_SEM_CAPACIDADE };

  const { perfil, vistas, mudancas } = conferido.data;
  const supabase = await criarClienteDeServidor();
  const { data, error } = await supabase.rpc("gravar_permissoes", {
    p_perfil: perfil,
    p_vistas: vistas,
    p_mudancas: mudancas,
  });
  if (error) {
    const erro = error as ErroDoBanco;
    return {
      ok: false,
      erro: erro.code === "42501" && !erro.hint ? SO_O_ADMIN : traduzirRecusa(erro),
      ...(erro.hint === "permissoes_mudaram" ? { desatualizada: true as const } : {}),
    };
  }
  // Menos linhas que o pedido é a recusa silenciosa da RLS (gotcha 4).
  if (data !== mudancas.length) return { ok: false, erro: SO_O_ADMIN };

  revalidatePath("/", "layout");
  return { ok: true };
}
