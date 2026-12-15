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
    /**
     * Quem ministra — NÃO é gravado no cronograma: vira a designação da ficha da turma (D-E11). `undefined` = não mexer;
     * `null` = «a definir» (sai da designação, se ninguém mais o usa); um id = designar (precisa estar habilitado).
     */
    instrutorId: z.uuid({ error: "Instrutor inválido." }).nullable().optional(),
    chPrevista: z
      .union([z.null(), z.coerce.number().int("A CH prevista é um número inteiro.").min(0)])
      .default(null),
    contaNaNumeracao: z.boolean().default(true),
    /* Sem ordem na linha nova: vai para o fim (a ordem só vale dentro do bloco da grade). */
    ordem: z.coerce.number().int().min(1, "A ordem começa em 1.").optional(),
  })
  .refine((l) => (l.tipo === "subitem") === (l.linhaMaeId !== null), {
    message: "O subitem precisa da linha-mãe; as outras linhas não a têm.",
  })
  .refine((l) => l.instrutorId === undefined || l.tipo === "disciplina" || l.tipo === "subitem", {
    message: "Só a disciplina e o subitem têm instrutor.",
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

/** Criar o cronograma de uma turma sem previsto (emenda de 08/12/2026, US9): do currículo, ou copiando outra turma do curso. */
export const esquemaDaCriacao = z
  .object({
    turmaId: z.uuid({ error: "Turma inválida." }),
    origem: z.enum(["curriculo", "copia"], { error: "Escolha de onde o cronograma nasce." }),
    turmaDeOrigemId: z.uuid().nullable().default(null),
  })
  .refine((c) => c.origem === "curriculo" || c.turmaDeOrigemId !== null, {
    message: "Escolha a turma de onde copiar.",
  })
  .refine((c) => c.turmaDeOrigemId !== c.turmaId, {
    message: "Escolha outra turma para copiar.",
  });

export const esquemaDaTurmaDoCronograma = z.object({
  turmaId: z.uuid({ error: "Turma inválida." }),
});

/** Spec 042: as disciplinas que a pessoa viu na tela; nenhuma outra muda, mesmo que tenha passado a divergir depois. */
export const esquemaDeLevarPeriodos = esquemaDaTurmaDoCronograma.extend({
  disciplinas: z
    .array(z.uuid({ error: "Disciplina inválida." }))
    .min(1, "Escolha ao menos uma disciplina."),
});

/**
 * Dividir uma disciplina em subitens — de 2 a 6. O subitem POR INSTRUTOR vira (ou reaproveita) a designação da ficha da
 * turma (D-E11); o subitem POR PARTE («em sala», «Prática», «RECON») fica só no cronograma e não tem instrutor próprio.
 */
export const esquemaDaDivisao = z.object({
  turmaId: z.uuid({ error: "Turma inválida." }),
  linhaId: z.uuid({ error: "Linha inválida." }),
  partes: z
    .array(
      z
        .object({
          rotulo: z.string().trim().min(1, "Dê um nome a cada parte.").max(60),
          ehParte: z.boolean().default(false),
          instrutorId: z.uuid({ error: "Instrutor inválido." }).nullable().default(null),
        })
        .refine((p) => !(p.ehParte && p.instrutorId !== null), {
          message:
            "A parte (em sala, Prática, RECON) não tem instrutor próprio: ela segue os designados da disciplina.",
        }),
    )
    .min(2, "Divida em ao menos duas partes.")
    .max(6, "No máximo seis partes."),
});

export const esquemaDaJuncao = z.object({
  turmaId: z.uuid({ error: "Turma inválida." }),
  linhaId: z.uuid({ error: "Linha inválida." }),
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
