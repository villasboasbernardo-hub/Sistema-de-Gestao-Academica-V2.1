/**
 * O catálogo das APOINST do PROENS (spec 035, D-E20) — os esquemas das Server Actions de incluir, alterar (com a situação
 * manual e o dia exato), cancelar e vincular o lançamento do DSA. As mesmas regras do banco (`apoinst_eventos`).
 */
import { z } from "zod";

const DATA_ISO = /^\d{4}-\d{2}-\d{2}$/;
const opcional = (maximo: number, campo: string) =>
  z
    .union([z.string(), z.null(), z.undefined()])
    .transform((v) => (v === undefined || v === null ? "" : v.trim()))
    .pipe(z.string().max(maximo, `${campo} tem no máximo ${maximo} caracteres.`))
    .transform((v) => (v === "" ? null : v));
const numeroOpcional = (minimo: number, maximo: number, campo: string) =>
  z
    .union([z.number(), z.string(), z.null(), z.undefined()])
    .transform((v) =>
      v === undefined || v === null || v === "" ? null : Number(String(v).replace(",", ".")),
    )
    .pipe(
      z
        .number({ message: `${campo} inválido.` })
        .min(minimo)
        .max(maximo)
        .nullable(),
    );

const camposDoEvento = {
  tipo: z.enum(["evento", "apoio_diverso"], { message: "Escolha o tipo." }),
  numero: z.coerce
    .number({ message: "Informe o nº." })
    .int("O nº é inteiro.")
    .min(1, "O nº é pelo menos 1.")
    .max(999, "O nº é no máximo 999."),
  comissao: z
    .string({ message: "Informe a comissão ou operação." })
    .trim()
    .min(1, "Informe a comissão ou operação.")
    .max(200, "A comissão tem no máximo 200 caracteres."),
  atividade: z
    .string({ message: "Informe a atividade ou propósito." })
    .trim()
    .min(1, "Informe a atividade ou propósito.")
    .max(1000, "A atividade tem no máximo 1000 caracteres."),
  cursoProens: opcional(400, "O curso"),
  epocaTexto: z
    .string({ message: "Informe a época (ex.: NOV, NOV a DEZ)." })
    .trim()
    .min(1, "Informe a época (ex.: NOV, NOV a DEZ).")
    .max(40, "A época tem no máximo 40 caracteres."),
  dias: numeroOpcional(0, 999, "Os dias"),
  diasDeMar: numeroOpcional(0, 999, "Os dias de mar"),
  pernoite: z.union([z.boolean(), z.null(), z.undefined()]).transform((v) => v ?? null),
  meios: opcional(400, "Os meios"),
  diretiva: opcional(40, "A diretiva"),
  prioridade: numeroOpcional(1, 9, "A prioridade"),
  conjugadaCom: numeroOpcional(1, 999, "O nº conjugado"),
  observacoes: opcional(2000, "As observações"),
  inicioPlanejado: z
    .union([z.string().regex(DATA_ISO), z.literal(""), z.null(), z.undefined()])
    .transform((v) => v || null),
  fimPlanejado: z
    .union([z.string().regex(DATA_ISO), z.literal(""), z.null(), z.undefined()])
    .transform((v) => v || null),
  /** Os ids das turmas vinculadas (a lista final). */
  turmas: z.array(z.string().uuid()).default([]),
};

function diaExatoValido(
  v: { readonly inicioPlanejado: string | null; readonly fimPlanejado: string | null },
  ctx: z.RefinementCtx,
): void {
  if ((v.inicioPlanejado === null) !== (v.fimPlanejado === null)) {
    ctx.addIssue({
      code: "custom",
      message: "Informe o início e o fim do dia exato, ou nenhum dos dois.",
      path: ["fimPlanejado"],
    });
  }
  if (v.inicioPlanejado && v.fimPlanejado && v.fimPlanejado < v.inicioPlanejado) {
    ctx.addIssue({
      code: "custom",
      message: "O fim tem de ser no início ou depois.",
      path: ["fimPlanejado"],
    });
  }
}

export const esquemaDoNovoEvento = z
  .object({ ano: z.coerce.number().int().min(2020).max(2100), ...camposDoEvento })
  .superRefine(diaExatoValido);

export const esquemaDaEdicaoDoEvento = z
  .object({
    id: z.string().uuid(),
    ...camposDoEvento,
    situacaoManual: z
      .union([z.enum(["cancelada", "nao_realizada"]), z.literal(""), z.null(), z.undefined()])
      .transform((v) => v || null),
    justificativa: opcional(1000, "A justificativa"),
  })
  .superRefine(diaExatoValido)
  .superRefine((v, ctx) => {
    if (v.situacaoManual !== null && (v.justificativa ?? "").length < 5) {
      ctx.addIssue({
        code: "custom",
        message:
          "Cancelar ou marcar como não realizada pede uma justificativa (ao menos 5 letras).",
        path: ["justificativa"],
      });
    }
  });

export const esquemaDoVinculoDoLancamento = z.object({
  atividadeId: z.string().uuid(),
  /** O evento a apontar, ou `null` para desvincular. */
  eventoId: z.string().uuid().nullable(),
});

export type NovoEvento = z.infer<typeof esquemaDoNovoEvento>;
export type EdicaoDoEvento = z.infer<typeof esquemaDaEdicaoDoEvento>;
