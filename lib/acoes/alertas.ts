"use server";

/**
 * O interruptor do alerta de carga semanal acima da faixa (spec 044, item 1).
 *
 * ⚠️ **A PERMISSÃO É DO BANCO**: criar o parâmetro pede `parametros:criar`; mudá-lo, `parametros:editar`.
 * ⚠️ **SEM MIGRATION**: a linha nasce na primeira vez que alguém liga; até lá, ausente é desligado.
 */
import { revalidatePath } from "next/cache";

import { traduzirRecusa, type ErroDoBanco } from "@/lib/acoes/traducao-de-recusas";
import { CHAVE_DO_ALERTA_DE_FAIXA } from "@/lib/dominio/alerta-de-faixa";
import { criarClienteDeServidor } from "@/lib/supabase/server";
import { esquemaDoAlertaDeFaixa } from "@/lib/validacao/alertas";

export type RespostaDoAlerta =
  { readonly ok: true } | { readonly ok: false; readonly erro: string };

const SEM_PERMISSAO = "O seu perfil não muda os alertas do sistema.";

export async function mudarAlertaDeFaixa(entrada: unknown): Promise<RespostaDoAlerta> {
  const conferido = esquemaDoAlertaDeFaixa.safeParse(entrada);
  if (!conferido.success)
    return { ok: false, erro: conferido.error.issues[0]?.message ?? "Dados inválidos." };

  const valor = String(conferido.data.ligado);
  const supabase = await criarClienteDeServidor();
  const recusa = (erro: ErroDoBanco): RespostaDoAlerta => ({
    ok: false,
    erro: erro.code === "42501" ? SEM_PERMISSAO : traduzirRecusa(erro),
  });

  const { data: atual, error: erroDeLeitura } = await supabase
    .from("config_parametros")
    .select("id")
    .eq("chave", CHAVE_DO_ALERTA_DE_FAIXA)
    .eq("status", "ativo")
    .is("ano_vigencia", null)
    .maybeSingle();
  if (erroDeLeitura) return recusa(erroDeLeitura as ErroDoBanco);

  if (atual) {
    const { data, error } = await supabase
      .from("config_parametros")
      .update({ valor })
      .eq("id", atual.id)
      .select("id");
    if (error) return recusa(error as ErroDoBanco);
    // 0 linhas é a recusa silenciosa da RLS (gotcha 4).
    if (!data || data.length === 0) return { ok: false, erro: SEM_PERMISSAO };
  } else {
    const { error } = await supabase.from("config_parametros").insert({
      chave: CHAVE_DO_ALERTA_DE_FAIXA,
      valor,
      tipo: "booleano",
      natureza: "operacional",
      descricao:
        "Mostra o alerta de carga semanal prevista acima da faixa do regime, em Avisos e na ficha do instrutor. Ausente = desligado.",
    });
    if (error) return recusa(error as ErroDoBanco);
  }

  revalidatePath("/admin/alertas");
  revalidatePath("/avisos");
  revalidatePath("/instrutores/[codigo]", "page");
  return { ok: true };
}
