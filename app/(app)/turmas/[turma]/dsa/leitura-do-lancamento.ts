/**
 * RA-4 (Bloco 18, spec 033) — o que SÓ o formulário de atividade do DSA usa: a lista de salas (o «Local»), as AEC
 * previstas do currículo da turma e as APOINST planejadas dela (o «Cumpre»).
 *
 * > *"Local (sala cadastrada OU texto livre)"* e *"vínculo opcional com uma AEC prevista ou uma APOINST planejada"* —
 * > `RA-4`, Bernardo Villas Boas, 03/11/2026
 *
 * ⚠️ **FORA DE `lerPeriodoDoDsa`, DE PROPÓSITO**: aquela leitura também alimenta a planilha de contingência, e uma lista
 *    que falhasse ali entraria nos erros que RECUSAM a planilha (FR-006 da spec 015). Aqui a falha vira aviso no campo,
 *    e o lançamento continua possível — com o local em texto livre, e sem vínculo.
 * ⚠️ **O VEREDITO «JÁ CUMPRIDA» É O DO MÓDULO** (`lerPalestrasDasTurmas` → `quadroDasPrevistas`, só o salvo conta): o
 *    formulário não refaz a conta.
 * ⚠️ **«NÃO LI», «VOCÊ NÃO VÊ» E «NÃO HÁ» SÃO TRÊS** (gotcha 4): sem a permissão, a lista chega vazia pela RLS — e a tela
 *    diz que é o perfil, não que a turma não tem.
 */
import "server-only";

import type { OpcoesDaAtividade } from "@/lib/dominio/atividades/lancamento-de-atividade";
import { ehCumprida } from "@/lib/dominio/atividades/previstas";
import { naturezaDaSala, salasParaEscolher, type Sala } from "@/lib/dominio/salas";
import { intervaloDeDatas } from "@/lib/formato/data";
import type { criarClienteDeServidor } from "@/lib/supabase/server";

import {
  lerApoinstDasTurmas,
  lerPalestrasDasTurmas,
} from "../../../atividades/leitura-do-planejado";

type ClienteDeServidor = Awaited<ReturnType<typeof criarClienteDeServidor>>;

const FRASE_DAS_SALAS =
  "Não foi possível ler a lista de salas agora: escreva o local. Se persistir, procure o suporte.";
const FRASE_DOS_EVENTOS =
  "Não foi possível ler as APOINST do PROENS desta turma: a lista do «Cumpre» pode estar incompleta.";
const FRASE_DO_PERFIL_SEM_PREVISTAS =
  "O seu perfil não lê as AEC previstas do currículo: a lista do «Cumpre» pode estar incompleta.";

export async function lerOpcoesDaAtividade(
  supabase: ClienteDeServidor,
  entrada: {
    readonly turmaId: string;
    readonly turmaCodigo: string;
    readonly curriculoId: string | null;
    readonly salaDaTurma: string | null;
    readonly hoje: string;
    /** `cursos.ler` — quem lê as AEC previstas (a RLS de `aec_previstas_curriculo`). */
    readonly podeLerPrevistas: boolean;
  },
): Promise<OpcoesDaAtividade> {
  const turma = {
    id: entrada.turmaId,
    codigo: entrada.turmaCodigo,
    curriculoId: entrada.curriculoId,
  };
  const [salasRes, palestras, apoinst, eventosRes, execucaoRes] = await Promise.all([
    supabase
      .from("config_listas")
      .select("valor, ativo, metadados")
      .eq("lista", "salas")
      .order("valor"),
    lerPalestrasDasTurmas([turma], supabase),
    lerApoinstDasTurmas([turma], entrada.hoje, supabase),
    /*
     * Bloco 22 (spec 038, TC-031): os eventos do catálogo das APOINST vinculados à turma — o «Cumpre» os oferece, e o
     * lançamento grava `apoinst_evento_id` (o Operador registra a APOINST realizada pelo DSA; o catálogo segue com Admin
     * e Encarregado). Só os ATIVOS, do vínculo ativo, e sem «cancelada»/«não realizada» à mão.
     */
    supabase
      .from("apoinst_eventos_turmas")
      .select(
        "evento:apoinst_eventos!inner(id, codigo, atividade, epoca_inicio, epoca_fim, status, situacao_manual)",
      )
      .eq("turma_id", entrada.turmaId)
      .eq("status", "ativo"),
    supabase
      .from("vw_apoinst_eventos_execucao")
      .select("evento_id")
      .eq("turma_id", entrada.turmaId),
  ]);
  const realizados = new Set(
    ((execucaoRes.data ?? []) as { evento_id: string }[]).map((e) => e.evento_id),
  );
  const eventos = (
    (eventosRes.data ?? []) as unknown as {
      evento: {
        id: string;
        codigo: string;
        atividade: string;
        epoca_inicio: string;
        epoca_fim: string;
        status: string;
        situacao_manual: string | null;
      } | null;
    }[]
  )
    .map((v) => v.evento)
    .filter((e) => e !== null && e.status === "ativo" && e.situacao_manual === null)
    .map((e) => e!)
    .sort(
      (a, b) => a.epoca_inicio.localeCompare(b.epoca_inicio) || a.codigo.localeCompare(b.codigo),
    )
    .map((e) => ({
      id: e.id,
      nome: e.atividade,
      epoca: intervaloDeDatas(e.epoca_inicio, e.epoca_fim),
      realizado: realizados.has(e.id),
    }));

  const salas = salasRes.error
    ? []
    : salasParaEscolher((salasRes.data ?? []) as Sala[], entrada.salaDaTurma).map((s) => ({
        valor: s.valor,
        rotulo: naturezaDaSala(s) === "virtual" ? `${s.valor} (ambiente virtual)` : s.valor,
      }));

  const quadro = palestras.quadros.get(entrada.turmaId);
  const previstas = (quadro?.linhas ?? []).map((p) => ({
    id: p.id,
    nome: p.nome,
    tipoRotulo: p.tipoRotulo,
    taPrevistos: p.taPrevistos,
    taLancados: p.taLancados,
    cumprida: ehCumprida(p.situacao),
    disciplinaId: p.disciplina?.id ?? null,
  }));
  const planejadas = apoinst.quadro.linhas
    .filter((a) => a.ativa && a.turmaId === entrada.turmaId)
    .map((a) => ({
      id: a.id,
      nome: a.nome,
      disciplinaCodigo: a.disciplina.codigo,
      taPrevistos: a.taPrevistos,
      taLancados: a.taLancados,
    }));

  const falhas = [
    palestras.erro,
    apoinst.erro,
    eventosRes.error || execucaoRes.error ? FRASE_DOS_EVENTOS : null,
  ].filter((e): e is string => e !== null);
  return {
    salas,
    avisoDasSalas: salasRes.error ? FRASE_DAS_SALAS : null,
    previstas,
    apoinst: planejadas,
    eventos,
    avisoDoVinculo: falhas[0] ?? (entrada.podeLerPrevistas ? null : FRASE_DO_PERFIL_SEM_PREVISTAS),
  };
}
