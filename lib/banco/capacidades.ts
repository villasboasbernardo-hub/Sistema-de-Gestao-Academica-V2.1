import "server-only";

/**
 * O que o banco DESTE ambiente já tem — o ponto único para a tela que depende de migration ainda não aplicada (`RN-DEG-01`;
 * spec 044).
 *
 * ⚠️ **O PREVIEW FALA COM O BANCO DE PRODUÇÃO**, que recebe a migration depois. Quem depende dela pergunta aqui e, sem ela,
 *    some ou mostra `AVISO_SEM_CAPACIDADE`; o resto da tela abre e grava como antes.
 * ⚠️ **FALTAR A FUNÇÃO É RESPOSTA, E NÃO ERRO**: o banco sem nenhuma migration do bloco não tem `capacidades_do_banco`. Outra
 *    falha de leitura também dá o conjunto vazio: esconder é seguro, oferecer o que vai falhar não é.
 * ⚠️ Não é permissão: quem decide se a pessoa PODE continua sendo a matriz (`lib/autorizacao/matriz.ts`) e o banco.
 */
import { cache } from "react";

import { criarClienteDeServidor } from "@/lib/supabase/server";

/** Cada nome é ligado pela migration que o acrescenta em `public.capacidades_do_banco()`. */
export type Capacidade =
  | "mesma_disciplina"
  | "habilitar_na_turma"
  | "disponibilidade_semanal"
  | "matriz_editavel"
  | "foto_do_instrutor"
  | "publicacao_pelo_encarregado"
  | "palestras_do_proens"
  | "posto_e_funcao_da_conta";

export const AVISO_SEM_CAPACIDADE = "Disponível depois da próxima atualização do banco de dados.";

/** Uma leitura por requisição. */
export const capacidadesDoBanco = cache(async (): Promise<ReadonlySet<string>> => {
  const supabase = await criarClienteDeServidor();
  const { data, error } = await supabase.rpc("capacidades_do_banco");
  /* `PGRST202`: a função não existe — o banco é anterior ao bloco. */
  if (error && error.code !== "PGRST202")
    console.error("capacidades do banco não lidas:", error.message);
  return new Set(data ?? []);
});

export async function bancoTem(capacidade: Capacidade): Promise<boolean> {
  return (await capacidadesDoBanco()).has(capacidade);
}
