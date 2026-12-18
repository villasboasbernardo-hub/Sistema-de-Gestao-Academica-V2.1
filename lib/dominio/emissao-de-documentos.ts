/**
 * Quem EMITE a LIQ e a OS de Instrutoria — spec 048, Q6 (recomendação adotada sem resposta de Bernardo):
 *
 * > *"Ler e ver as duas telas, todos os perfis que hoje leem. Emitir — o botão de imprimir e a rota /print —: LIQ por
 * > Encarregado e Ajudante da Divisão de Administração Acadêmica, pelo Operador e pelo Admin; OS só por Encarregado,
 * > Ajudante e Admin."*
 *
 * ⚠️ **POR PERFIL, NÃO PELA MATRIZ**: a `perfil_permissao` não tem as chaves `liq` nem `os_instrutoria`, e criá-las é
 *    migration. Enquanto ela não vier, a regra é esta lista, num ponto só — o botão, a frase e a rota `/print` leem daqui.
 * ⚠️ **SEM PERFIL, NÃO EMITE** (`null`, vazio, perfil desconhecido): o porteiro falha fechado.
 */

export type DocumentoEmitido = "liq" | "os";

const EMITEM: Readonly<Record<DocumentoEmitido, readonly string[]>> = {
  liq: [
    "encarregado_administracao_academica",
    "ajudante_administracao_academica",
    "operador",
    "admin",
  ],
  os: ["encarregado_administracao_academica", "ajudante_administracao_academica", "admin"],
};

const FRASE: Readonly<Record<DocumentoEmitido, string>> = {
  liq: "Quem emite a LIQ: o Encarregado e o Ajudante da Administração Acadêmica, o Operador e o Administrador.",
  os: "Quem emite a OS de Instrutoria: o Encarregado e o Ajudante da Administração Acadêmica e o Administrador.",
};

/** O perfil da sessão emite o documento? */
export function podeEmitir(
  documento: DocumentoEmitido,
  perfil: string | null | undefined,
): boolean {
  return perfil != null && EMITEM[documento].includes(perfil);
}

/** A frase para quem só lê: quem emite o documento. */
export function quemEmite(documento: DocumentoEmitido): string {
  return FRASE[documento];
}
