/**
 * As assinaturas do DSA da semana — spec 046 (item 7): à esquerda, quem salvou por último; à direita, quem publica.
 *
 * ⚠️ O PONTO ÚNICO DA TELA E DA PRÉVIA: as duas mostram as mesmas pessoas. O papel publicado não passa por aqui, porque guarda
 *    as assinaturas no retrato.
 * ⚠️ SEM SALVAR AINDA, E PARA QUEM NÃO PUBLICA, fica o responsável cadastrado do lado correspondente. Sem a capacidade do banco
 *    ou sem a leitura, ficam os dois cadastrados (`RN-DEG-01`).
 */
import "server-only";

import { bancoTem } from "@/lib/banco/capacidades";
import { assinaturaDaPessoa } from "@/lib/dominio/dsa/assinantes";
import {
  PAPEL_DA_DIREITA,
  PAPEL_DA_ESQUERDA,
  type AssinaturasDoDsa,
  type ResponsavelDoCurso,
} from "@/lib/dominio/dsa/assinaturas";
import { rotuloDoPerfil } from "@/lib/dominio/perfis";
import type { criarClienteDeServidor } from "@/lib/supabase/server";

export async function lerAssinaturasDaSemana(
  supabase: Awaited<ReturnType<typeof criarClienteDeServidor>>,
  entrada: {
    readonly turmaId: string;
    readonly ano: number;
    readonly numero: number;
    readonly responsaveis: readonly ResponsavelDoCurso[];
    readonly cadastradas: AssinaturasDoDsa;
    /** A pessoa da sessão publica o DSA desta turma. */
    readonly publica: boolean;
    /** Há mudança por salvar: publicar salva antes, e quem salva passa a ser quem publica. */
    readonly porSalvar: boolean;
  },
): Promise<AssinaturasDoDsa> {
  if (!(await bancoTem("publicacao_pelo_encarregado"))) return entrada.cadastradas;
  const { data, error } = await supabase.rpc("assinantes_do_dsa", {
    p_turma: entrada.turmaId,
    p_ano: entrada.ano,
    p_semana: entrada.numero,
  });
  if (error) {
    console.error("assinantes do DSA não lidos:", error.message);
    return entrada.cadastradas;
  }
  const de = (papel: "salvou" | "sessao") => {
    const linha = (data ?? []).find((l: { readonly papel: string }) => l.papel === papel);
    return linha === undefined
      ? null
      : {
          nome: linha.nome,
          rotuloDoPerfil: rotuloDoPerfil(linha.perfil),
          posto: linha.posto,
          especialidade: linha.especialidade,
          funcao: linha.funcao ?? null,
        };
  };
  const publicador = entrada.publica ? de("sessao") : null;
  const salvou = entrada.porSalvar && publicador !== null ? publicador : de("salvou");
  return {
    esquerda:
      salvou === null
        ? entrada.cadastradas.esquerda
        : assinaturaDaPessoa(salvou, PAPEL_DA_ESQUERDA, entrada.responsaveis),
    direita:
      publicador === null
        ? entrada.cadastradas.direita
        : assinaturaDaPessoa(publicador, PAPEL_DA_DIREITA, entrada.responsaveis),
  };
}
