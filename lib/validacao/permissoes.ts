/** A mudança de permissões de um perfil (spec 044, item 11). */
import { z } from "zod";

import { CHAVES_DA_TELA } from "@/lib/dominio/matriz-de-permissoes";
import { ehPerfilAdmin, perfisDeclarados } from "@/lib/dominio/perfis";

export const esquemaDaMudancaDePermissoes = z.object({
  /* O Admin fica de fora: as permissões dele não mudam, e o banco também recusa. */
  perfil: z.enum(
    perfisDeclarados().filter((p) => !ehPerfilAdmin(p)),
    { error: "Escolha um perfil que possa ser alterado." },
  ),
  /** O que a tela mostrava ligado ao abrir: o banco recusa se já mudou. */
  vistas: z.array(z.string()),
  mudancas: z
    .array(
      z.object({
        chave: z.enum(CHAVES_DA_TELA, { error: "Permissão desconhecida." }),
        permitido: z.boolean(),
      }),
    )
    .min(1, "Nada mudou."),
});
