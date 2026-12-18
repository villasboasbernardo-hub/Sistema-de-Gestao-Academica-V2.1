/**
 * Validação de entrada das Server Actions de usuário.
 *
 * ⚠️ OS DOMÍNIOS VÊM DO CONTRATO DE TIPOS, NÃO DE LISTA ESCRITA À MÃO. `Constants` é gerado por
 * `pnpm db:tipos` a partir do banco; uma lista literal aqui seria a segunda fonte de verdade que o
 * FR-021 proíbe, e ela divergiria no dia em que alguém acrescentasse um perfil — a tela recusaria
 * um valor que o banco aceita, ou aceitaria um que ele recusa. O CI reprova se o contrato divergir
 * do schema, então esta lista não tem como envelhecer sem alguém saber.
 */
import { z } from "zod";

import { Constants } from "@/lib/tipos/database";

const PERFIS = Constants.public.Enums.perfil_usuario;
const ESCOPOS = Constants.public.Enums.escopo_curso;

/** E-mail normalizado: minúsculo e sem espaço. Duas contas que só diferem na caixa são uma só. */
const email = z
  .string()
  .trim()
  .toLowerCase()
  .email("Informe um e-mail válido.")
  .max(254, "E-mail longo demais.");

/**
 * Cadastrar conta **direto**, sem convite por e-mail *(decisão de Bernardo Villas Boas, 03/10/2026,
 * reprovando a conferência do PR 2)*.
 *
 * ⚠️ **ELE SUBSTITUI `esquemaDeConvite`, que saiu junto com o fluxo de convite.** A diferença de
 * conteúdo é **uma**: o vínculo de instrutor, que a tela de cadastro passou a oferecer. A diferença de
 * comportamento é toda: o servidor **gera a senha** e a devolve uma vez, em vez de mandar e-mail.
 *
 * ⚠️ **ELE NÃO TEM `instrutorId`, E A AUSÊNCIA É DELIBERADA** *(decisão de Bernardo Villas Boas,
 * 03/10/2026)*: o vínculo de docente saiu da tela, porque nenhuma policy e nenhuma função de
 * autorização leem `usuarios.instrutor_id`. ⚠️ **E tirá-lo do ESQUEMA é o que impede uma perda de
 * dado silenciosa:** com o campo aqui e sem o campo na tela, a ação receberia `undefined`, o
 * `transform` o viraria `null`, e **toda gravação de perfil apagaria o vínculo existente** da conta.
 * A coluna continua no banco, com o que já tem.
 */
export const esquemaDeCadastro = z.object({
  nome: z.string().trim().min(3, "Informe o nome completo.").max(200),
  email,
  perfil: z.enum(PERFIS, { message: "Perfil fora do domínio." }),
  escopoCurso: z.enum(ESCOPOS, { message: "Escolha o escopo da conta." }),
  // Vínculos de curso: a exigência por perfil é de `lib/dominio/exigencias-do-perfil.ts`; aqui só se
  // garante que são identificadores.
  cursos: z.array(z.string().uuid()).default([]),
});

export const esquemaDeDesativacao = z.object({ usuarioId: z.string().uuid() });

export const esquemaDeEdicao = z.object({
  usuarioId: z.string().uuid(),
  perfil: z.enum(PERFIS, { message: "Perfil fora do domínio." }),
  escopoCurso: z.enum(ESCOPOS, { message: "Escolha o escopo da conta." }),
  cursos: z.array(z.string().uuid()).default([]),
});

/**
 * O NOME de outra conta (`FR-040`), em esquema próprio.
 *
 * ⚠️ **SEPARADO DE `esquemaDeEdicao` DE PROPÓSITO, porque são duas ações de auditoria distintas** —
 * `editar_nome` e `editar_perfil` (`FR-047`). Um esquema só mandaria sempre os dois campos, e a
 * trilha passaria a registrar troca de perfil em toda correção de grafia de nome.
 *
 * ⚠️ **É `nome_exibicao`, NÃO `nome`** — a mesma distinção do próprio cadastro: `nome` é o que o
 * convite gravou e costuma ser o nome de registro; `nome_exibicao` é como a pessoa aparece na tela.
 */
/**
 * Posto ou graduação e função da conta, como saem na assinatura do DSA (Bloco 32; Bernardo, 17/12/2026). Os dois podem ficar
 * vazios: a assinatura então segue o instrutor ligado à conta e o responsável cadastrado do curso, como antes.
 */
export const esquemaDaAssinaturaDaConta = z.object({
  usuarioId: z.string().uuid(),
  postoGraduacao: z.string().trim().max(60, "O posto ou graduação passou de 60 caracteres."),
  funcao: z.string().trim().max(120, "A função passou de 120 caracteres."),
});

export const esquemaDeEdicaoDeNome = z.object({
  usuarioId: z.string().uuid(),
  nomeExibicao: z
    .string({ error: "Informe o nome de exibição." })
    .trim()
    .min(2, "O nome de exibição precisa ter pelo menos 2 caracteres.")
    .max(120, "O nome de exibição passou de 120 caracteres."),
});

/** Excluir conta, permanentemente. Só o alvo: o caminho (apagar ou anonimizar) é do banco. */
export const esquemaDeExclusao = z.object({ usuarioId: z.string().uuid() });

/** Redefinir a senha de outra conta (`FR-033`). Só o alvo — a senha é gerada no servidor. */
export const esquemaDeRedefinicao = z.object({ usuarioId: z.string().uuid() });

export type DadosDeCadastro = z.infer<typeof esquemaDeCadastro>;
export type DadosDeEdicao = z.infer<typeof esquemaDeEdicao>;
export type DadosDeEdicaoDeNome = z.infer<typeof esquemaDeEdicaoDeNome>;
