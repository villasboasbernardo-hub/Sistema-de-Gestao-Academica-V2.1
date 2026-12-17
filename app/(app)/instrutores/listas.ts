/**
 * As OM e as especialidades que os cadastros já usam, para as listas do formulário (spec 044, itens 12 e 13).
 *
 * ⚠️ Saem de TODOS os cadastros, inclusive os inativos. Se a leitura falhar, o formulário abre com o valor do próprio cadastro e com a
 *    saída «Outra» (RN-DEG-01).
 */
import { especialidadesEmUso } from "@/lib/dominio/opcoes-do-cadastro-de-instrutor";
import { bancoTem } from "@/lib/banco/capacidades";
import { lerGrade, type GradeSemanal } from "@/lib/dominio/disponibilidade-semanal";
import { BALDE_DE_FOTOS_DE_INSTRUTOR, enderecoDaFoto } from "@/lib/supabase/avatar";
import type { criarClienteDeServidor } from "@/lib/supabase/server";

type Cliente = Awaited<ReturnType<typeof criarClienteDeServidor>>;

export type ListasDoCadastro = {
  readonly oms: readonly string[];
  readonly especialidades: readonly string[];
};

export async function lerListasDoCadastro(supabase: Cliente): Promise<ListasDoCadastro> {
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

/**
 * A grade da semana do instrutor, ou `null` quando o banco ainda não a tem ou ela não pôde ser lida: sem ler, o formulário não a
 * mostra, e a gravação não passa por cima do que está lá.
 */
export async function lerDisponibilidade(
  supabase: Cliente,
  instrutorId: string | null,
): Promise<GradeSemanal | null> {
  if (instrutorId === null || !(await bancoTem("disponibilidade_semanal"))) return null;
  const { data, error } = await supabase
    .from("instrutores")
    .select("disponibilidade_semanal")
    .eq("id", instrutorId)
    .maybeSingle();
  if (error) console.error("disponibilidade semanal não lida:", error.message);
  return data ? lerGrade(data.disponibilidade_semanal) : null;
}

/**
 * A foto do instrutor, ou `null` quando o banco ainda não a tem (spec 046, item 4): sem onde guardá-la, a tela não a oferece.
 */
export async function lerFoto(
  supabase: Cliente,
  instrutorId: string | null,
): Promise<{ readonly tem: boolean; readonly url: string | null } | null> {
  if (instrutorId === null || !(await bancoTem("foto_do_instrutor"))) return null;
  const { data, error } = await supabase
    .from("instrutores")
    .select("foto_caminho")
    .eq("id", instrutorId)
    .maybeSingle();
  if (error) console.error("foto do instrutor não lida:", error.message);
  const caminho = data?.foto_caminho ?? null;
  return {
    tem: caminho !== null,
    url: await enderecoDaFoto(caminho, BALDE_DE_FOTOS_DE_INSTRUTOR),
  };
}
