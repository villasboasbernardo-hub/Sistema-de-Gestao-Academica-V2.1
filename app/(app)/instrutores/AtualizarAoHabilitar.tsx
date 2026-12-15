"use client";

/**
 * A tela que mostra a lista de habilitados se atualiza sozinha quando uma habilitação é gravada em OUTRA aba
 * (spec 043, pedido de Bernardo Villas Boas, 15/12/2026: *"tenho que recarregar, ai parece que não deu certo"*).
 *
 * ⚠️ **A LISTA VEM PRONTA DO SERVIDOR, COM A PÁGINA.** Fechar e abrir o cartão não a relê. Na mesma aba, o
 *    `revalidatePath` da Server Action resolve: a próxima navegação busca de novo. A outra aba, com a turma aberta, não
 *    navega e não sabe de nada — é o `BroadcastChannel` do navegador que avisa, e ela pede a página ao servidor.
 *
 * ⚠️ **O AVISO NÃO LEVA DADO, SÓ O FATO.** Quem lê é o servidor, com a RLS de sempre. E `router.refresh()` preserva o
 *    estado da tela: o cartão aberto e o que já foi digitado ficam.
 */
import { useRouter } from "next/navigation";
import * as React from "react";

const CANAL = "ciaara-habilitacoes";

/** Avisa as outras abas. Chamado depois de a habilitação estar gravada. Sem suporte no navegador, não faz nada. */
export function anunciarHabilitacao(): void {
  if (typeof BroadcastChannel === "undefined") return;
  const canal = new BroadcastChannel(CANAL);
  canal.postMessage("gravada");
  canal.close();
}

/** Não desenha nada: fica nas páginas que oferecem a lista de habilitados. */
export function AtualizarAoHabilitar(): null {
  const router = useRouter();
  React.useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return;
    const canal = new BroadcastChannel(CANAL);
    canal.onmessage = () => router.refresh();
    return () => canal.close();
  }, [router]);
  return null;
}
