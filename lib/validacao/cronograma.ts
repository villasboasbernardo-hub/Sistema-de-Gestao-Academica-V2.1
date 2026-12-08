/**
 * Validação de entrada das Server Actions do cronograma (spec 035, Épico 7) — só a FORMA. A permissão (`cronograma:editar`)
 * e o alcance são do banco.
 */
import { z } from "zod";

const SEGUNDA = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "A semana é uma data aaaa-mm-dd.")
  .refine(
    (d) => new Date(`${d}T12:00:00Z`).getUTCDay() === 1,
    "A semana é identificada pela segunda-feira.",
  );

const DATA = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida.");

export const TIPOS_DE_LINHA = [
  "disciplina",
  "subitem",
  "lp",
  "feriados",
  "tr",
  "administracao",
  "extraclasse",
  "semana_especial",
] as const;

/** Uma célula editada na grade: vazio (`null`) apaga a célula. */
export const esquemaDaCelula = z.object({
  turmaId: z.uuid({ error: "Turma inválida." }),
  linhaId: z.uuid({ error: "Linha inválida." }),
  semana: SEGUNDA,
  ta: z.union([
    z.null(),
    z.coerce
      .number()
      .int("O TA é um número inteiro.")
      .min(0, "O TA não pode ser negativo.")
      .max(999, "No máximo 999 TA."),
  ]),
});
export type CelulaParaGravar = z.infer<typeof esquemaDaCelula>;

/** Uma linha criada ou editada na grade (sem `id` = nova). */
export const esquemaDaLinha = z
  .object({
    id: z.uuid().optional(),
    turmaId: z.uuid({ error: "Turma inválida." }),
    tipo: z.enum(TIPOS_DE_LINHA, { error: "Tipo de linha inválido." }),
    linhaMaeId: z.uuid().nullable().default(null),
    disciplinaId: z.uuid().nullable().default(null),
    rotulo: z
      .string()
      .trim()
      .min(1, "Informe o rótulo.")
      .max(200, "O rótulo tem no máximo 200 caracteres."),
    sigla: z
      .string()
      .trim()
      .max(20, "A sigla tem no máximo 20 caracteres.")
      .nullable()
      .default(null)
      .transform((v) => (v ? v : null)),
    parte: z
      .string()
      .trim()
      .max(60)
      .nullable()
      .default(null)
      .transform((v) => (v ? v : null)),
    instrutorId: z.uuid().nullable().default(null),
    responsavelColetivo: z
      .string()
      .trim()
      .max(120)
      .nullable()
      .default(null)
      .transform((v) => (v ? v : null)),
    chPrevista: z
      .union([z.null(), z.coerce.number().int("A CH prevista é um número inteiro.").min(0)])
      .default(null),
    contaNaNumeracao: z.boolean().default(true),
    ordem: z.coerce.number().int().min(1, "A ordem começa em 1."),
  })
  .refine((l) => (l.tipo === "subitem") === (l.linhaMaeId !== null), {
    message: "O subitem precisa da linha-mãe; as outras linhas não a têm.",
  })
  .refine((l) => l.instrutorId === null || l.responsavelColetivo === null, {
    message: "A linha tem instrutor OU responsável coletivo, não os dois.",
  });
export type LinhaParaGravarNaGrade = z.infer<typeof esquemaDaLinha>;

export const esquemaDaSituacaoDaLinha = z.object({
  turmaId: z.uuid(),
  linhaId: z.uuid(),
  status: z.enum(["ativo", "inativo"]),
});

/** A semana especial da turma: rótulo e as segundas-feiras que ela cobre. */
export const esquemaDaSemanaEspecial = z.object({
  turmaId: z.uuid({ error: "Turma inválida." }),
  id: z.uuid().optional(),
  rotulo: z.string().trim().min(2, "Informe o rótulo (LHFC, RECON, TREINAMENTO CIAA…).").max(80),
  semanas: z.array(SEGUNDA).min(1, "Escolha ao menos uma semana."),
  contaNaNumeracao: z.boolean().default(true),
});

/** A confirmação da importação: a prévia é recomputada no servidor; o cliente só diz qual arquivo e quais turmas confirmar. */
export const esquemaDaConfirmacao = z.object({
  md5: z.string().regex(/^[0-9a-f]{32}$/, "Arquivo não reconhecido."),
  turmas: z.array(z.uuid()).default([]),
});

export const esquemaDaResolucaoDePendencia = z
  .object({
    pendenciaId: z.uuid(),
    situacao: z.enum(["resolvida", "sem_objeto"]),
    instrutorId: z.uuid().nullable().default(null),
    coletivo: z
      .string()
      .trim()
      .max(120)
      .nullable()
      .default(null)
      .transform((v) => (v ? v : null)),
    disciplinaId: z.uuid().nullable().default(null),
    turmaId: z.uuid().nullable().default(null),
  })
  .refine((r) => r.instrutorId === null || r.coletivo === null, {
    message: "Escolha o instrutor OU o coletivo.",
  });

export const esquemaDaAlocacao = z
  .object({
    id: z.uuid().optional(),
    turmaId: z.uuid({ error: "Escolha a turma." }),
    salaId: z.uuid({ error: "Escolha a sala." }),
    inicio: DATA,
    fim: DATA,
    observacao: z
      .string()
      .trim()
      .max(500)
      .optional()
      .transform((v) => (v ? v : undefined)),
  })
  .refine((a) => a.fim >= a.inicio, { message: "O fim do período vem depois do início." });
export type AlocacaoParaGravar = z.infer<typeof esquemaDaAlocacao>;

export const esquemaDaSituacaoDaAlocacao = z.object({
  id: z.uuid(),
  status: z.enum(["ativo", "inativo"]),
});

/** O arquivo enviado: `.xlsx` até 3 MB (o limite da Server Action é 3 MB — gotcha 14). */
export const TAMANHO_MAXIMO_DO_ARQUIVO = 3 * 1024 * 1024;
export function conferirArquivo(
  arquivo: unknown,
): { readonly ok: true; readonly arquivo: File } | { readonly ok: false; readonly erro: string } {
  if (!(arquivo instanceof File))
    return { ok: false, erro: "Escolha o arquivo .xlsx do CRONOS ou do Calendário PROENS." };
  if (!/\.xlsx$/i.test(arquivo.name))
    return { ok: false, erro: "O arquivo precisa ser .xlsx (Excel 2007 ou posterior)." };
  if (arquivo.size === 0) return { ok: false, erro: "O arquivo está vazio." };
  if (arquivo.size > TAMANHO_MAXIMO_DO_ARQUIVO)
    return { ok: false, erro: "O arquivo passa de 3 MB." };
  return { ok: true, arquivo };
}
