/**
 * Bloco 30 (spec 046), item 7 — as assinaturas do DSA são de quem agiu: à esquerda, quem salvou; à direita, quem publica.
 *
 * ⚠️ O CADASTRO SÓ COMPLETA: quando a pessoa é um responsável cadastrado (mesmo nome), o posto e a função vêm de lá; sem
 *    cadastro, a função é o perfil e o posto sai vazio, para escrever no diálogo de publicar. Nunca se empresta o nome de outro.
 *
 * Função pura: nada de `supabase`, `next` nem `react`.
 */
import type { RubricaDoDsa } from "@/lib/dominio/dsa/assinatura-editada";
import type {
  Assinatura,
  PapelDeAssinatura,
  ResponsavelDoCurso,
} from "@/lib/dominio/dsa/assinaturas";
import { postoParaAssinatura } from "@/lib/dominio/posto-por-extenso";

export type PessoaQueAssina = {
  readonly nome: string;
  readonly rotuloDoPerfil: string;
  /** Do instrutor ligado à conta, quando há. */
  readonly posto: string | null;
  readonly especialidade: string | null;
  /**
   * A função do cadastro da conta (Bloco 32; Bernardo, 17/12/2026), como sai na assinatura. Quando há, vale sobre a função
   * cadastrada do curso; ausente (`undefined`) ou vazia, a assinatura segue como antes.
   */
  readonly funcao?: string | null;
};

const comparavel = (nome: string): string =>
  nome.normalize("NFD").replace(/\p{M}/gu, "").replace(/\s+/g, " ").trim().toLowerCase();

export function assinaturaDaPessoa(
  pessoa: PessoaQueAssina,
  papel: PapelDeAssinatura,
  responsaveis: readonly ResponsavelDoCurso[],
): Assinatura {
  const cadastros = responsaveis
    .filter(
      (r) => r.nomeCompleto !== null && comparavel(r.nomeCompleto) === comparavel(pessoa.nome),
    )
    .sort((a, b) => b.vigenteDe.localeCompare(a.vigenteDe));
  const cadastro = cadastros.find((r) => r.papel === papel) ?? cadastros[0];
  const postoGraduacao = pessoa.posto ?? cadastro?.postoGraduacao ?? null;
  const especialidade =
    pessoa.posto !== null ? pessoa.especialidade : (cadastro?.especialidade ?? null);
  return {
    papel,
    funcaoDescricao: pessoa.funcao || cadastro?.funcaoDescricao || pessoa.rotuloDoPerfil,
    nomeCompleto: pessoa.nome,
    postoGraduacao,
    especialidade,
    postoPorExtenso: postoParaAssinatura(postoGraduacao, especialidade),
    resolvePeloUsuarioLogado: false,
  };
}

/** A rubrica conferida no diálogo, como o retrato a guarda. Toda vazia é linha em branco. */
export function assinaturaPublicada(
  papel: PapelDeAssinatura,
  rubrica: RubricaDoDsa | null,
): Assinatura | null {
  if (rubrica === null || [rubrica.nome, rubrica.posto, rubrica.funcao].every((c) => c === ""))
    return null;
  return {
    papel,
    funcaoDescricao: rubrica.funcao,
    nomeCompleto: rubrica.nome,
    postoGraduacao: null,
    especialidade: null,
    postoPorExtenso: rubrica.posto,
    resolvePeloUsuarioLogado: false,
  };
}
