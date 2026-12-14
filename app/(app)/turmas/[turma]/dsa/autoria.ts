/**
 * Bloco 22 (spec 038, TC-033) — a leitura de **quem lançou e quem alterou** cada lançamento da semana, para o cartão.
 *
 * ⚠️ **SÓ LEITURA, E FORA DE `lerSemanaDoDsa`**: aquela leitura alimenta também o papel e a planilha, e uma falha aqui
 *    não pode recusar nenhum dos dois — sem a autoria, o cartão diz que não a leu, e o resto da tela segue.
 * ⚠️ **AS CINCO ORIGENS** (aula, avaliação, atividade, sessão de aplicação, vista), salvas e em rascunho — a regra de
 *    quem é quem é de `autoriaDosLancamentos`. As sessões não têm turma: chegam pela avaliação (`!inner`).
 * ⚠️ **O NOME PODE NÃO VIR** (a RLS de `usuarios` recorta por perfil): sem ele, *«outra conta»*, nunca o id.
 */
import "server-only";

import {
  autoriaDosLancamentos,
  type AutoriaDoLancamento,
  type LinhaDeAutoria,
} from "@/lib/dominio/dsa/autoria";
import type { criarClienteDeServidor } from "@/lib/supabase/server";

type Cliente = Awaited<ReturnType<typeof criarClienteDeServidor>>;

const COLUNAS = "id, rascunho_de, criado_por, criado_em, editado_por, editado_em, status";

type Bruta = {
  id: string;
  rascunho_de: string | null;
  status: string;
  criado_por: string | null;
  criado_em: string;
  editado_por: string | null;
  editado_em: string | null;
};

export type AutoriaDaSemana = {
  /** Por id do lançamento (salvo ou rascunho), como a grade o conhece. */
  readonly porLancamento: Readonly<Record<string, AutoriaDoLancamento>>;
  /** Alguma das leituras falhou: o cartão diz que não leu, em vez de calar. */
  readonly erro: boolean;
};

export async function lerAutoriaDaSemana(
  supabase: Cliente,
  entrada: { readonly turmaId: string; readonly de: string; readonly ate: string },
): Promise<AutoriaDaSemana> {
  const { turmaId, de, ate } = entrada;
  const [aulas, avaliacoes, atividades, sessoes, vistas] = await Promise.all([
    supabase
      .from("registros_aula")
      .select(COLUNAS)
      .eq("turma_id", turmaId)
      .gte("data", de)
      .lte("data", ate),
    supabase
      .from("avaliacoes")
      .select(COLUNAS)
      .eq("turma_id", turmaId)
      .gte("data_avaliacao", de)
      .lte("data_avaliacao", ate),
    supabase
      .from("atividades_nao_letivas")
      .select(COLUNAS)
      .or(`turma_id.eq.${turmaId},turma_id.is.null`)
      .gte("data", de)
      .lte("data", ate),
    supabase
      .from("sessoes_de_aplicacao")
      .select(`${COLUNAS}, avaliacoes!inner(turma_id)`)
      .eq("avaliacoes.turma_id", turmaId)
      .gte("data", de)
      .lte("data", ate),
    supabase
      .from("vistas_de_avaliacao")
      .select(`${COLUNAS}, avaliacoes!inner(turma_id)`)
      .eq("avaliacoes.turma_id", turmaId)
      .gte("data", de)
      .lte("data", ate),
  ]);
  const respostas = [aulas, avaliacoes, atividades, sessoes, vistas];
  const brutas = respostas.flatMap((r) => (r.data ?? []) as unknown as Bruta[]);
  const linhas: LinhaDeAutoria[] = brutas.map((b) => ({
    id: b.id,
    rascunhoDe: b.rascunho_de,
    criadoPor: b.criado_por,
    criadoEm: b.criado_em,
    editadoPor: b.editado_por,
    editadoEm: b.editado_em,
    ativa: b.status !== "inativo" && b.status !== "cancelada",
  }));
  const autores = [
    ...new Set(
      linhas.flatMap((l) => [l.criadoPor, l.editadoPor]).filter((x): x is string => x !== null),
    ),
  ];
  const nomes = new Map<string, string>();
  if (autores.length > 0) {
    const { data } = await supabase
      .from("usuarios")
      .select("auth_user_id, nome_exibicao, nome")
      .in("auth_user_id", autores);
    for (const u of (data ?? []) as {
      auth_user_id: string | null;
      nome_exibicao: string | null;
      nome: string;
    }[]) {
      if (u.auth_user_id !== null) nomes.set(u.auth_user_id, u.nome_exibicao || u.nome);
    }
  }
  return {
    porLancamento: Object.fromEntries(autoriaDosLancamentos(linhas, nomes)),
    erro: respostas.some((r) => r.error !== null),
  };
}
