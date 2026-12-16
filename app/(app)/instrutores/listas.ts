/**
 * As OM e as especialidades que os cadastros já usam, para as listas do formulário (spec 044, itens 12 e 13).
 *
 * ⚠️ Saem de TODOS os cadastros, inclusive os inativos. Se a leitura falhar, o formulário abre com o valor do próprio cadastro e com a
 *    saída «Outra» (RN-DEG-01).
 */
import { especialidadesEmUso } from "@/lib/dominio/opcoes-do-cadastro-de-instrutor";
import type { criarClienteDeServidor } from "@/lib/supabase/server";

export type ListasDoCadastro = {
  readonly oms: readonly string[];
  readonly especialidades: readonly string[];
};

export async function lerListasDoCadastro(
  supabase: Awaited<ReturnType<typeof criarClienteDeServidor>>,
): Promise<ListasDoCadastro> {
  const { data, error } = await supabase
    .from("vw_instrutores")
    .select("om, esp_hab_obs")
    .order("ordem_antiguidade");
  if (error) console.error("listas do cadastro de instrutor não lidas:", error.message);
  const linhas = data ?? [];
  return {
    oms: [...new Set(linhas.map((l) => (l.om ?? "").trim()).filter((om) => om !== ""))].sort(
      (a, b) => a.localeCompare(b, "pt-BR"),
    ),
    especialidades: especialidadesEmUso(linhas.map((l) => l.esp_hab_obs)),
  };
}
