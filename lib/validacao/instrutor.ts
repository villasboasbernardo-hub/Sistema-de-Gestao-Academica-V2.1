/**
 * Validação de entrada das Server Actions de instrutor (`RN-INST-03`, `FR-005`, `FR-015` e `FR-032` da
 * spec 006).
 *
 * ⚠️ ESTE ESQUEMA NÃO É A GARANTIA. O `CHECK` do banco é: o `FR-006` exige que a recusa valha por
 * qualquer caminho, e uma Server Action é só um deles. O esquema recusa cedo, na primeira linha, e diz
 * **qual** campo falta — o que o erro do banco não diz a quem está na tela.
 *
 * ⚠️ BRANCO É AUSÊNCIA. `trim` antes de `min(1)`: texto só com espaços é recusado igual ao vazio.
 *
 * ⚠️ NENHUM CAMPO DE CARGA HORÁRIA (`FR-015`). `z.object` descarta chave desconhecida, então uma
 * carga horária mandada no corpo nem chega à escrita. A grandeza é view; não há onde gravá-la.
 *
 * ⚠️ CAMPO COM MÁSCARA É VALIDADO PELOS DÍGITOS E GRAVADO NO FORMATO MASCARADO (`FR-024`). A contagem
 * de dígitos é o que o documento 25 manda validar; a gravação, porém, **não** é só dos dígitos, ao
 * contrário do exemplo daquele documento. Medido em 15/09/2026: o NIP chega da v2.0 mascarado em 157
 * das 157 linhas preenchidas (`00.0000.00`), e o ETL preserva a formatação do CPF. Gravar só dígitos
 * dali para frente deixaria o mesmo campo com dois formatos no banco — divergência anotada, não
 * corrigida no documento 25.
 *
 * ⚠️ DADO PESSOAL VIAJA EM ESQUEMA PRÓPRIO (`FR-032`). O bloco funcional descarta CPF, RG, telefone e
 * endereço: eles só são gravados pela função com porteiro, e só por quem os lê.
 */
import { z } from "zod";

import { UFS } from "@/lib/constantes/instrutor";
import { ehCapacitacaoDidatica, emOrdemDaLista } from "@/lib/dominio/capacitacao-didatica";
import { CELULAS_DA_GRADE, DISPOSICOES } from "@/lib/dominio/disponibilidade-semanal";
import { ehMilitar } from "@/lib/dominio/militar-ou-civil";
import {
  limparMascara,
  mascararCep,
  mascararCpf,
  mascararNip,
  mascararRetelma,
  mascararTelefone,
} from "@/lib/formato/mascaras";
import { Constants } from "@/lib/tipos/database";

const REGIMES = Constants.public.Enums.regime_trabalho_docente;

/**
 * Os obrigatórios de **todo** instrutor, com a mensagem que diz qual falta. A ordem é a do `RN-INST-03`.
 *
 * ⚠️ O `RN-INST-03` TEM CINCO, E O QUINTO É DELIMITADO (decisão de Bernardo Villas Boas, 15/09/2026,
 * CHK008 e CHK012). Especialidade/habilitação se aplica a **militar** — `ehMilitar`, pelo `FR-002` — e é
 * recusada ausente só em **cadastro novo** (`esquemaDeCriacaoDeInstrutor`). Ficha já existente sem
 * especialidade continua salvando: o Épico 2 mediu 15 militares da base real sem sufixo, e travar a
 * ficha deles foi o defeito corrigido na rodada anterior. Por isso a lista abaixo tem os quatro que
 * valem para todos, e a especialidade vive numa regra à parte.
 */
export const OBRIGATORIOS_DO_INSTRUTOR = [
  { campo: "posto_graduacao", rotulo: "Posto/Graduação", mensagem: "Informe o posto/graduação." },
  { campo: "nome_completo", rotulo: "Nome completo", mensagem: "Informe o nome completo." },
  { campo: "categoria", rotulo: "Categoria", mensagem: "Informe a categoria." },
  { campo: "om", rotulo: "Organização militar", mensagem: "Informe a organização militar." },
] as const;

/** A mensagem de militar novo sem especialidade — recusado no Zod e no gatilho do banco. */
export const ESPECIALIDADE_DE_MILITAR =
  "Informe a especialidade/habilitação: ela é obrigatória no cadastro de militar.";

/** A mensagem de especialidade preenchida só com espaços — recusada no Zod e no `CHECK` do banco. */
export const ESPECIALIDADE_EM_BRANCO =
  "A especialidade/habilitação não pode ter só espaços: preencha ou deixe vazia.";

/**
 * Especialidade/habilitação: opcional, mas **texto em branco é recusado**, e não convertido em vazio.
 *
 * ⚠️ VAZIO É "NÃO TEM"; SÓ ESPAÇOS É ERRO. O `CHECK` `instrutores_esp_hab_obs_preenchido` aceita nulo e
 * recusa branco — o Zod diz o mesmo antes, com a mensagem que o banco não diz.
 */
const especialidadeOpcional = z
  .string()
  .optional()
  .refine((v) => v === undefined || v === "" || v.trim() !== "", ESPECIALIDADE_EM_BRANCO)
  .transform((v) => (v === undefined || v === "" ? null : v.trim()))
  .refine((v) => v === null || v.length <= 200, "Texto longo demais.");

const obrigatorio = (mensagem: string) =>
  z.string({ error: mensagem }).trim().min(1, mensagem).max(200, "Texto longo demais.");

/** Texto opcional: vazio ou só com espaços vira `null`, e nunca string em branco no banco. */
const textoOpcional = (maximo = 500) =>
  z
    .string()
    .trim()
    .max(maximo, "Texto longo demais.")
    .optional()
    .transform((v) => (v === undefined || v === "" ? null : v));

/** Data no formato do campo de data do navegador, `AAAA-MM-DD`, ou `null`. */
const dataOpcional = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v === undefined || v === "" ? null : v))
  .refine((v) => v === null || /^\d{4}-\d{2}-\d{2}$/.test(v), "Data inválida — use AAAA-MM-DD.");

const emailOpcional = z
  .string()
  .trim()
  .toLowerCase()
  .optional()
  .transform((v) => (v === undefined || v === "" ? null : v))
  .refine((v) => v === null || z.email().safeParse(v).success, "Informe um e-mail válido.");

/**
 * Campo com máscara: aceita qualquer pontuação, confere a quantidade de dígitos e devolve o formato
 * canônico — ou `null`, quando vazio. Nunca obrigatório: a spec 016 da v2.0 salva sem NIP.
 */
const comMascara = (
  mensagem: string,
  tamanhos: readonly number[],
  mascarar: (valor: string) => string,
) =>
  z
    .string()
    .optional()
    .transform((v) => limparMascara(v ?? ""))
    .refine((d) => d.length === 0 || tamanhos.includes(d.length), mensagem)
    .transform((d) => (d === "" ? null : mascarar(d)));

const ufOpcional = z
  .union([z.enum(UFS, { error: "Estado fora da lista de UFs." }), z.literal("")])
  .optional()
  .transform((v) => (v === undefined || v === "" ? null : v));

const regimeOpcional = z
  .union([z.enum(REGIMES, { error: "Regime fora do domínio." }), z.literal("")])
  .optional()
  .transform((v) => (v === undefined || v === "" ? null : v));

/**
 * Spec 020 (Bloco 5), C-9: a capacitação didática em lista fechada. O formulário manda as caixas marcadas como texto
 * separado por vírgula (o formato de todo valor da ficha); aqui ela vira lista, na ordem fechada e sem repetição.
 * Valor fora da lista é recusado, nomeado — o tipo do banco recusaria de novo, com `22P02`.
 */
const capacitacoesDidaticas = z
  .string()
  .optional()
  .transform((v, ctx) => {
    const partes = (v ?? "")
      .split(",")
      .map((p) => p.trim())
      .filter((p) => p !== "");
    const fora = partes.filter((p) => !ehCapacitacaoDidatica(p));
    if (fora.length > 0) {
      ctx.addIssue({
        code: "custom",
        message: `Capacitação didática fora da lista: ${fora.join(", ")}.`,
      });
      return z.NEVER;
    }
    return emOrdemDaLista(partes);
  });

/**
 * As colunas funcionais que a tela grava.
 *
 * ⚠️ FICAM DE FORA, DE PROPÓSITO: `codigo` (gerado pelo banco, `FR-007`), `status` (ações próprias de
 * desativar e reativar, `FR-008`), `disciplinas_ministradas_legado_v1` e `origem_migracao_v1` (rastro
 * da v2.0, não se edita) e o quarteto de auditoria (carimbo do motor, `FR-029`).
 */
export const esquemaFuncionalDeInstrutor = z.object({
  posto_graduacao: obrigatorio(OBRIGATORIOS_DO_INSTRUTOR[0].mensagem),
  esp_hab_obs: especialidadeOpcional,
  nome_completo: obrigatorio(OBRIGATORIOS_DO_INSTRUTOR[1].mensagem),
  categoria: obrigatorio(OBRIGATORIOS_DO_INSTRUTOR[2].mensagem),
  om: obrigatorio(OBRIGATORIOS_DO_INSTRUTOR[3].mensagem),
  nome_guerra: textoOpcional(120),
  nip: comMascara("O NIP deve ter 8 dígitos.", [8], mascararNip),
  data_nascimento: dataOpcional,
  dep_divisao: textoOpcional(120),
  data_assuncao_setor: dataOpcional,
  email: emailOpcional,
  regime_trabalho: regimeOpcional,
  nivel_escolaridade: textoOpcional(120),
  formacao_principal_secundaria: textoOpcional(),
  /* Spec 020 (C-9, C-10): a lista e o texto antigo que não casou; a coluna `capacitacao_didatica` é aposentada. */
  capacitacoes_didaticas: capacitacoesDidaticas,
  capacitacao_didatica_a_corrigir: textoOpcional(),
  data_inicio_docencia_mb: dataOpcional,
  data_inicio_docencia_ciaara: dataOpcional,
  ultima_avaliacao_desempenho: textoOpcional(120),
  data_avaliacao_desempenho: dataOpcional,
  preferencia: textoOpcional(2000),
  antiguidade_declarada: textoOpcional(20),
  area_conhecimento: textoOpcional(200),
});

/**
 * As 12 colunas de identificação civil e residência (`FR-032`).
 *
 * ⚠️ A GRAVAÇÃO PASSA POR `gravar_dados_pessoais_instrutor`, com o porteiro do banco. Este esquema só
 * confere a forma; quem decide se a pessoa pode gravar é o banco.
 */
export const esquemaDeDadosPessoais = z.object({
  cpf: comMascara("O CPF deve ter 11 dígitos.", [11], mascararCpf),
  rg: textoOpcional(30),
  orgao_emissor: textoOpcional(30),
  telefone: comMascara("O telefone deve ter 10 ou 11 dígitos.", [10, 11], mascararTelefone),
  retelma: comMascara("O RETELMA deve ter 8 ou 10 dígitos.", [8, 10], mascararRetelma),
  endereco_logradouro: textoOpcional(200),
  endereco_numero: textoOpcional(20),
  endereco_complemento: textoOpcional(120),
  endereco_bairro: textoOpcional(120),
  endereco_cidade: textoOpcional(120),
  endereco_estado: ufOpcional,
  endereco_cep: comMascara("O CEP deve ter 8 dígitos.", [8], mascararCep),
});

/** A grade da semana (spec 044, item 14). Fora do bloco funcional: a tela só a manda quando o banco tem a coluna. */
const gradeSemanal = z
  .partialRecord(z.enum(CELULAS_DA_GRADE), z.enum(DISPOSICOES), {
    error: "Grade de preferências inválida.",
  })
  .optional();

/**
 * Cadastro novo: os quatro de todo instrutor **e** a especialidade de militar (`RN-INST-03` delimitado).
 *
 * ⚠️ SÓ NA CRIAÇÃO. A edição usa o esquema funcional puro — ficha existente sem especialidade continua
 * salvando (decisão de Bernardo Villas Boas, 15/09/2026).
 */
export const esquemaDeCriacaoDeInstrutor = z.object({
  disponibilidade_semanal: gradeSemanal,
  funcional: esquemaFuncionalDeInstrutor.superRefine((f, ctx) => {
    if (ehMilitar(f.posto_graduacao) && f.esp_hab_obs === null) {
      ctx.addIssue({ code: "custom", path: ["esp_hab_obs"], message: ESPECIALIDADE_DE_MILITAR });
    }
  }),
});

export const esquemaDeEdicaoDeInstrutor = z.object({
  id: z.guid("Instrutor inválido."),
  disponibilidade_semanal: gradeSemanal,
  funcional: esquemaFuncionalDeInstrutor,
});

export const esquemaDeGravacaoDePessoais = z.object({
  id: z.guid("Instrutor inválido."),
  pessoal: esquemaDeDadosPessoais,
});

export const esquemaDeSituacao = z.object({ id: z.guid("Instrutor inválido.") });

/**
 * A exclusão permanente de instrutor sem histórico (autorização de Bernardo Villas Boas, 15/09/2026).
 *
 * ⚠️ O CÓDIGO DIGITADO VIAJA ATÉ O BANCO, que o confere de novo: a confirmação por digitação é parte
 * da regra de "permanente e irreversível", e não enfeite da tela.
 */
export const esquemaDeExclusaoDeInstrutor = z.object({
  id: z.guid("Instrutor inválido."),
  codigoConfirmacao: z
    .string({ error: "Digite o código do instrutor para confirmar." })
    .trim()
    .min(1, "Digite o código do instrutor para confirmar."),
});

/**
 * O painel de disciplinas (`FR-022`, spec 019 da v2.0): o instrutor e o conjunto marcado.
 *
 * ⚠️ O CONJUNTO É O ESTADO FINAL, NÃO A DIFERENÇA. Quem decide o que criar, reativar ou inativar é a
 * função do banco, numa transação — a tela manda o que está marcado, e só.
 */
export const esquemaDeHabilitacoes = z.object({
  instrutorId: z.guid("Instrutor inválido."),
  disciplinas: z.array(z.guid("Disciplina inválida.")).max(1000, "Disciplinas demais."),
});

export type DadosFuncionaisDeInstrutor = z.infer<typeof esquemaFuncionalDeInstrutor>;
export type DadosPessoaisDeInstrutor = z.infer<typeof esquemaDeDadosPessoais>;
