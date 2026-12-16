"use server";

/**
 * A foto do instrutor (spec 046, item 4).
 *
 * ⚠️ Quem decide é o banco: a policy do bucket e a da tabela pedem `instrutores:editar`. Nada aqui usa a chave privilegiada.
 * ⚠️ O arquivo vai primeiro e a coluna depois: ao contrário, um envio que falhasse deixaria a ficha apontando para nada.
 * ⚠️ Remover esvazia a coluna e não apaga o arquivo (regra 4); o caminho é fixo, então sobra no máximo um por instrutor.
 */
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { traduzirRecusa, type ErroDoBanco } from "@/lib/acoes/traducao-de-recusas";
import { AVISO_SEM_CAPACIDADE, bancoTem } from "@/lib/banco/capacidades";
import { BALDE_DE_FOTOS_DE_INSTRUTOR } from "@/lib/supabase/avatar";
import { criarClienteDeServidor } from "@/lib/supabase/server";
import { esquemaDaFoto } from "@/lib/validacao/perfil";

type Resultado = { readonly ok: true } | { readonly ok: false; readonly erro: string };

const falha = (erro: string): Resultado => ({ ok: false, erro });
const esquemaDoId = z.guid("Instrutor inválido.");

async function gravarCaminho(id: string, caminho: string | null): Promise<Resultado> {
  const supabase = await criarClienteDeServidor();
  const { data, error } = await supabase
    .from("instrutores")
    .update({ foto_caminho: caminho })
    .eq("id", id)
    .select("codigo");
  if (error) return falha(traduzirRecusa(error as ErroDoBanco));
  /* A RLS nega filtrando: zero linhas não é sucesso. */
  const codigo = data?.[0]?.codigo;
  if (!codigo) return falha("O seu perfil não pode editar este instrutor.");
  revalidatePath(`/instrutores/${codigo}`, "layout");
  return { ok: true };
}

export async function enviarFotoDoInstrutor(
  instrutorId: string,
  dados: FormData,
): Promise<Resultado> {
  const id = esquemaDoId.safeParse(instrutorId);
  if (!id.success) return falha("Instrutor inválido.");
  const arquivo = dados.get("foto");
  if (!(arquivo instanceof File) || arquivo.size === 0)
    return falha("Escolha um arquivo de imagem.");
  const conferido = esquemaDaFoto.safeParse({ tipo: arquivo.type, tamanho: arquivo.size });
  if (!conferido.success) return falha(conferido.error.issues[0]?.message ?? "Arquivo inválido.");
  if (!(await bancoTem("foto_do_instrutor"))) return falha(AVISO_SEM_CAPACIDADE);

  const caminho = `${id.data}/foto`;
  const supabase = await criarClienteDeServidor();
  const { error } = await supabase.storage
    .from(BALDE_DE_FOTOS_DE_INSTRUTOR)
    .upload(caminho, arquivo, { contentType: arquivo.type, upsert: true });
  if (error) return falha(`Não foi possível enviar a foto: ${error.message}`);
  return gravarCaminho(id.data, caminho);
}

export async function removerFotoDoInstrutor(instrutorId: string): Promise<Resultado> {
  const id = esquemaDoId.safeParse(instrutorId);
  if (!id.success) return falha("Instrutor inválido.");
  if (!(await bancoTem("foto_do_instrutor"))) return falha(AVISO_SEM_CAPACIDADE);
  return gravarCaminho(id.data, null);
}
