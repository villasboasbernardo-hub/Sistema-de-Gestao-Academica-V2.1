/**
 * `FR-040.1` · o que cada perfil **exige** além do nome e do e-mail, para a conta nascer funcionando.
 *
 * ⚠️ **ESTA REGRA FOI MEDIDA EM `app.cursos_do_usuario()`, NÃO SUPOSTA** (banco local, 03/10/2026).
 * É aquela função que decide o alcance de cada perfil, e ela trata os onze em **quatro** grupos:
 *
 * | Grupo | Perfis | De onde vem o alcance |
 * |---|---|---|
 * | Todos os cursos | `admin`, `chefe_departamento_ensino`, `visualizacao`, os dois de administração acadêmica e os dois de orientação pedagógica | nada a informar |
 * | Por **vínculo** | `encarregado_curso` | `usuario_curso`, as linhas ativas |
 * | Por **escopo** | `operador` | `usuarios.escopo_curso` comparado com `cursos.classificacao` |
 * | Só **EAD/semipresencial** | os dois da Divisão de Ensino a Distância | a modalidade da TURMA; o escopo é fixo |
 *
 * ⚠️ **O ESCOPO «EAD / SEMIPRESENCIAL» VALE PARA QUALQUER PERFIL** (Bloco 25, spec 041), somado à regra do grupo: até
 * 15/12/2026 ele era ignorado fora do `operador`, e a conta marcada como só EAD via todas as turmas. Os **outros**
 * escopos continuam valendo só para o `operador`.
 *
 * ⚠️ **O `encarregado_curso` SEM VÍNCULO ABRE A APLICAÇÃO VAZIA, SEM ERRO NENHUM** — é o gotcha 4 na
 * forma mais cara, porque a pessoa conclui *"não tem curso cadastrado"* e quem cadastrou conclui que
 * o sistema está quebrado. Por isso o vínculo é **exigido na criação**, e não lembrado depois.
 *
 * ⚠️ **O `operador` SEM ESCOPO NÃO FICA VAZIO: ELE FICA COM TUDO.** `geral` (e nulo) devolve todos os
 * cursos. Isso torna o escopo uma escolha **de restrição**, nunca de habilitação — e é por isso que
 * ele não é "exigido": deixá-lo em `geral` é uma decisão válida, não um esquecimento. A tela diz isso.
 *
 * ⚠️ **O VÍNCULO DE INSTRUTOR NÃO É EXIGIDO POR PERFIL NENHUM, e isto também foi medido:** nenhuma
 * policy e nenhuma função de autorização lê `usuarios.instrutor_id` — a única que o nomeia é
 * `app.impedimentos_de_exclusao_do_instrutor`, e para o efeito inverso (uma conta ligada **impede**
 * apagar o instrutor). Ele é associação opcional para todos, e a tela o oferece sempre sem nunca
 * cobrá-lo. Dizer que um perfil "exige instrutor" seria inventar regra.
 */
import type { Database } from "@/lib/tipos/database";

import type { Perfil } from "./perfis";

export type EscopoDeCurso = Database["public"]["Enums"]["escopo_curso"];

/** O perfil cujo alcance vem de `usuario_curso` — medido, e é exatamente um. */
export const PERFIL_QUE_EXIGE_VINCULO_DE_CURSO: Perfil = "encarregado_curso";

/** O perfil para quem a **classificação** de curso em `escopo_curso` restringe — medido, e é exatamente um. */
export const PERFIL_COM_ESCOPO_EFETIVO: Perfil = "operador";

/** O escopo das turmas EAD e semipresenciais — o único que vale para todos os perfis (Bloco 25). */
export const ESCOPO_SO_EAD = "ead_semipresencial" satisfies EscopoDeCurso;

/** A conta só alcança as turmas EAD e semipresenciais? É o `app.so_ead()` do banco, lido do escopo dela. */
export function restritoAEad(escopo: string | null | undefined): boolean {
  return escopo === ESCOPO_SO_EAD;
}

/**
 * O escopo que o formulário passa a mostrar quando o perfil muda. Ao SAIR de um perfil da Divisão de EAD, o escopo fixo
 * dele não fica por inércia nem vira «Geral» sozinho: volta vazio, e quem administra escolhe (TC-003 do Bloco 25).
 */
export function escopoAoTrocarDePerfil(de: string, para: string, escopo: string): string {
  return perfilSoEad(de) && !perfilSoEad(para) && escopo === ESCOPO_SO_EAD ? "" : escopo;
}

/** Os perfis da Divisão de Ensino a Distância: o escopo deles é fixo, e o banco o exige por `CHECK`. */
const PERFIS_SO_EAD: readonly Perfil[] = [
  "encarregado_ensino_a_distancia",
  "operador_ensino_a_distancia",
];

export function perfilSoEad(perfil: string | null | undefined): boolean {
  return PERFIS_SO_EAD.some((p) => p === perfil);
}

/** O escopo com que a conta é gravada: o escolhido, salvo nos perfis em que ele é fixo. */
export function escopoDaConta(perfil: Perfil, escolhido: EscopoDeCurso): EscopoDeCurso {
  return perfilSoEad(perfil) ? ESCOPO_SO_EAD : escolhido;
}

export type Exigencia =
  { readonly atendida: true } | { readonly atendida: false; readonly motivo: string };

const ATENDIDA: Exigencia = { atendida: true };

/**
 * O escopo escolhido restringe o que a pessoa vê? «EAD / semipresencial» restringe sempre; a classificação de curso,
 * só o `operador`.
 */
export function escopoRestringe(perfil: Perfil, escopo?: string): boolean {
  return perfil === PERFIL_COM_ESCOPO_EFETIVO || perfilSoEad(perfil) || escopo === ESCOPO_SO_EAD;
}

/** O perfil precisa de ao menos um curso vinculado para ver qualquer coisa? */
export function exigeVinculoDeCurso(perfil: Perfil): boolean {
  return perfil === PERFIL_QUE_EXIGE_VINCULO_DE_CURSO;
}

/**
 * A conta nasce (ou é editada) funcionando com estes dados?
 *
 * ⚠️ **ELA RECEBE A QUANTIDADE DE VÍNCULOS, NÃO OS IDS**, porque a regra não tem nada a dizer sobre
 * *quais* cursos — só sobre haver algum. Receber a lista convidaria a pôr aqui uma validação de
 * existência, que é do banco (regra 9: `lib/dominio/` não conhece banco).
 */
export function conferirExigenciasDoPerfil(
  perfil: Perfil,
  quantidadeDeVinculos: number,
): Exigencia {
  if (exigeVinculoDeCurso(perfil) && quantidadeDeVinculos < 1) {
    return {
      atendida: false,
      motivo:
        "Encarregado de Curso precisa de pelo menos um curso vinculado: o alcance deste perfil " +
        "vem dos vínculos, e sem nenhum a pessoa entra e não vê curso algum — sem mensagem de " +
        "erro, o que se lê como sistema vazio.",
    };
  }
  return ATENDIDA;
}

/**
 * A frase que a tela mostra **ao lado do campo**, antes de alguém errar.
 *
 * ⚠️ **UMA FRASE POR GRUPO — e a do vínculo é a que evita a conta inútil.** Deixar o campo sem
 * explicação faria quem cadastra escolher `encarregado_curso` e não entender por que a lista de
 * cursos apareceu.
 */
export function dicaDoPerfil(perfil: Perfil): string {
  if (exigeVinculoDeCurso(perfil)) {
    return "Este perfil vê apenas os cursos vinculados abaixo — escolha ao menos um.";
  }
  if (perfilSoEad(perfil)) {
    return "Este perfil vê e altera somente as turmas EAD e semipresenciais.";
  }
  if (escopoRestringe(perfil)) {
    return "O escopo restringe este perfil a uma classificação de curso. «Geral» dá acesso a todos.";
  }
  return "Este perfil alcança todos os cursos, salvo com o escopo «EAD / semipresencial».";
}

/** O que a tela diz embaixo do escopo escolhido; `null` quando a escolha já se explica. */
export function notaDoEscopo(perfil: Perfil, escopo: string): string | null {
  if (perfilSoEad(perfil)) return "Fixo neste perfil.";
  if (escopo === ESCOPO_SO_EAD) {
    return "A pessoa vê e altera somente as turmas EAD e semipresenciais.";
  }
  return escopoRestringe(perfil, escopo)
    ? null
    : "Para este perfil, só o escopo «EAD / semipresencial» altera o que a pessoa vê.";
}
