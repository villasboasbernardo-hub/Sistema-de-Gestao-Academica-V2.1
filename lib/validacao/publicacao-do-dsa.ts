/**
 * Validação das ações da publicação do DSA (spec 024, Bloco 9: FR-006 a FR-013). Só a FORMA; a situação da semana, a
 * trava e a permissão são do banco.
 */
import { z } from "zod";

import { LIMITE_DO_CAMPO } from "@/lib/dominio/dsa/assinatura-editada";

export const esquemaDaSemanaDoDsa = z.object({
  turmaId: z.string().uuid("Identificador inválido."),
  ano: z.coerce.number().int().min(2020).max(2099),
  semana: z.coerce.number().int().min(1).max(53),
});

/**
 * RD-3 (Bloco 11): o regime de tempos da semana — nulo = o regime do curso; o alcance é *"só esta semana"* ou *"desta
 * semana em diante"*. Se o regime é do curso da turma e se a semana pode mudar, quem decide é o banco.
 */
export const esquemaDoRegimeDaSemana = esquemaDaSemanaDoDsa.extend({
  regimeId: z.string().uuid("Identificador inválido.").nullable(),
  alcance: z.enum(["so_esta_semana", "desde"], {
    message: "Escolha só esta semana ou desta semana em diante.",
  }),
});

/** D-7: a justificativa da alteração tem ao menos 10 caracteres (o banco confere o mesmo). */
export const MINIMO_DA_JUSTIFICATIVA = 10;

const campoDaRubrica = z
  .string()
  .trim()
  .max(LIMITE_DO_CAMPO, `Cada campo da assinatura tem no máximo ${LIMITE_DO_CAMPO} caracteres.`);
const rubrica = z
  .object({ nome: campoDaRubrica, posto: campoDaRubrica, funcao: campoDaRubrica })
  .nullable();

export const esquemaDaPublicacao = esquemaDaSemanaDoDsa.extend({
  /** Ausente: a publicação ORIGINAL. Presente: a alteração (RP-1). */
  justificativa: z
    .string()
    .trim()
    .min(
      MINIMO_DA_JUSTIFICATIVA,
      `Escreva a justificativa da alteração (ao menos ${MINIMO_DA_JUSTIFICATIVA} caracteres).`,
    )
    .max(500, "A justificativa tem no máximo 500 caracteres.")
    .optional(),
  /** Spec 046 (item 7): as duas assinaturas conferidas no diálogo, que ficam no papel publicado. */
  assinaturas: z.object({ esquerda: rubrica, direita: rubrica }).optional(),
});
