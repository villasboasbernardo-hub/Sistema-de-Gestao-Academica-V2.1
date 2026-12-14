/**
 * Bloco 22 (spec 038, achado TC-034; `PEND-037-1`) — **os avisos do DSA no sininho**.
 *
 * > *"TC-034: avisos do DSA no sininho (semana encerrada sem publicar; semana devolvida)."* — Bernardo Villas Boas,
 * > ordem de 13/12/2026.
 *
 * ⚠️ **«ENCERRADA» É O SÁBADO DA SEMANA TER PASSADO** (o DSA vai de segunda a sábado, `datasDaSemanaIso`): no domingo a
 *    semana que acabou já avisa; a semana em curso nunca.
 * ⚠️ **NÃO É O HISTÓRICO INTEIRO** (D-4 da spec 038, adotada por padrão): a trilha de publicação nasceu em 10/2026, e
 *    todas as semanas anteriores de toda turma estão «sem publicar» — avisar todas seria o sininho com centenas de itens
 *    que ninguém vai publicar. Avisa a **última semana encerrada** da turma e, **desde a primeira publicação dela**, toda
 *    semana encerrada que ficou sem publicar (quem já publica tem o hábito; a lacuna é o que importa).
 * ⚠️ **SÓ DENTRO DO PERÍODO DA TURMA** — e, na semipresencial com etapa cadastrada, da etapa presencial (D-DSA-2 da
 *    spec 013): semana sem dia de DSA não tem o que publicar. Sem início ou término, nada a dizer (o aviso da janela
 *    incompleta já é de outro módulo).
 * ⚠️ **«SEMANA DEVOLVIDA» É A ALTERAÇÃO INICIADA E NÃO PUBLICADA** (D-5 da spec 038, adotada por padrão): o sistema não
 *    tem o verbo «devolver»; o estado em que a semana publicada volta a ser mexida é o *Em alteração* (RP-5), e quem
 *    decide é `situacaoDaSemana` — aqui ela é chamada, não reescrita.
 *
 * Função pura: nada de `supabase`, `next` nem `react`.
 */
import { datasDaSemanaIso, semanaIsoDe } from "@/lib/dominio/carga-semanal";
import { semanaDoCurso, valorDaSemanaDoCurso } from "@/lib/dominio/dsa/semana-do-curso";

import { situacaoDaSemana, type TipoDeEvento } from "./publicacao";

export type TurmaComDsa = {
  readonly codigo: string;
  readonly inicio: string | null;
  readonly termino: string | null;
  readonly inicioEtapaPresencial: string | null;
  readonly terminoEtapaPresencial: string | null;
  /** `curriculos.duracao_semanas` do currículo da turma — o T de «Semana N de T», como no DSA. */
  readonly duracaoSemanasDoCurso?: number | null;
};

export type EventoDaTurma = {
  readonly turmaCodigo: string;
  readonly ano: number;
  readonly semana: number;
  readonly tipo: TipoDeEvento;
  readonly ocorridoEm: string;
};

export type SemanaSemPublicar = {
  readonly turmaCodigo: string;
  readonly ano: number;
  readonly semana: number;
  /**
   * Reteste N4 (13/12/2026): o número que a TELA do DSA mostra («N de T», a semana do curso), e não a semana ISO, que é a
   * chave do endereço. `null` quando a semana não é do curso.
   */
  readonly semanaDoCurso: string | null;
  /** Segunda e sexta da semana, `AAAA-MM-DD` — o período que o DSA da semana mostra. */
  readonly de: string;
  readonly ate: string;
};

export type SemanaEmAlteracao = {
  readonly turmaCodigo: string;
  readonly ano: number;
  readonly semana: number;
  readonly semanaDoCurso: string | null;
  /** Quando a alteração foi iniciada (ISO, com hora). */
  readonly desde: string;
};

export type AvisosDoDsa = {
  readonly encerradasSemPublicar: readonly SemanaSemPublicar[];
  readonly emAlteracao: readonly SemanaEmAlteracao[];
};

/** «N de T» como no cabeçalho do DSA; `null` quando a semana não é do curso. */
function rotuloDoCurso(t: TurmaComDsa, ano: number, numero: number): string | null {
  const s = semanaDoCurso({
    dataInicio: t.inicio,
    dataTermino: t.termino,
    duracaoSemanasDoCurso: t.duracaoSemanasDoCurso ?? null,
    semana: { ano, numero },
  });
  return s.numero === null ? null : valorDaSemanaDoCurso(s);
}

const DIA_MS = 86_400_000;
const somarDias = (data: string, dias: number): string =>
  new Date(Date.parse(`${data}T00:00:00Z`) + dias * DIA_MS).toISOString().slice(0, 10);

const chave = (ano: number, semana: number) => `${ano}-${String(semana).padStart(2, "0")}`;

/** As semanas ISO com algum dia (segunda a sábado) entre `de` e `ate`, em ordem. */
function semanasEntre(
  de: string,
  ate: string,
): { ano: number; semana: number; dias: readonly string[] }[] {
  const primeira = semanaIsoDe(de);
  if (primeira === null || ate < de) return [];
  const resultado: { ano: number; semana: number; dias: readonly string[] }[] = [];
  let segunda = primeira.segunda;
  /* Teto de segurança: um período absurdo (anos) não trava a central. */
  for (let i = 0; i < 160 && segunda <= ate; i += 1) {
    const s = semanaIsoDe(segunda);
    if (s === null) break;
    resultado.push({ ano: s.ano, semana: s.numero, dias: datasDaSemanaIso(s.ano, s.numero) });
    segunda = somarDias(segunda, 7);
  }
  return resultado;
}

export function avisosDoDsa(
  turmas: readonly TurmaComDsa[],
  eventos: readonly EventoDaTurma[],
  hoje: string,
): AvisosDoDsa {
  const encerradasSemPublicar: SemanaSemPublicar[] = [];
  const emAlteracao: SemanaEmAlteracao[] = [];

  for (const t of turmas) {
    const daTurma = eventos.filter((e) => e.turmaCodigo === t.codigo);

    /* «Semana devolvida»: a situação de cada semana com evento, pela regra de sempre. */
    const porSemana = new Map<string, EventoDaTurma[]>();
    for (const e of daTurma) {
      const k = chave(e.ano, e.semana);
      porSemana.set(k, [...(porSemana.get(k) ?? []), e]);
    }
    for (const lista of porSemana.values()) {
      const s = situacaoDaSemana(
        lista.map((e) => ({
          tipo: e.tipo,
          ocorridoEm: e.ocorridoEm,
          numero: null,
          justificativa: null,
          autor: null,
          hoje: null,
        })),
        0,
        false,
      );
      if (s.situacao !== "alteracao_em_andamento") continue;
      const inicio = [...lista]
        .filter((e) => e.tipo === "alteracao_iniciada")
        .sort((a, b) => a.ocorridoEm.localeCompare(b.ocorridoEm))
        .at(-1);
      const primeiro = lista[0];
      if (inicio === undefined || primeiro === undefined) continue;
      emAlteracao.push({
        turmaCodigo: t.codigo,
        ano: primeiro.ano,
        semana: primeiro.semana,
        semanaDoCurso: rotuloDoCurso(t, primeiro.ano, primeiro.semana),
        desde: inicio.ocorridoEm,
      });
    }

    /* «Encerrada sem publicar»: o período em que a turma tem DSA. */
    if (t.inicio === null || t.termino === null) continue;
    const comEtapa = t.inicioEtapaPresencial !== null && t.terminoEtapaPresencial !== null;
    const de =
      comEtapa && t.inicioEtapaPresencial! > t.inicio ? t.inicioEtapaPresencial! : t.inicio;
    const ate =
      comEtapa && t.terminoEtapaPresencial! < t.termino ? t.terminoEtapaPresencial! : t.termino;
    const encerradas = semanasEntre(de, ate).filter((s) => (s.dias.at(-1) ?? hoje) < hoje);
    if (encerradas.length === 0) continue;

    const publicadas = new Set(
      daTurma
        .filter((e) => e.tipo === "publicado" || e.tipo === "alteracao_publicada")
        .map((e) => chave(e.ano, e.semana)),
    );
    const primeiraPublicada = [...publicadas].sort()[0] ?? null;
    const ultima = encerradas.at(-1)!;
    for (const s of encerradas) {
      const k = chave(s.ano, s.semana);
      if (publicadas.has(k)) continue;
      const desdeAPrimeira = primeiraPublicada !== null && k > primeiraPublicada;
      if (s !== ultima && !desdeAPrimeira) continue;
      encerradasSemPublicar.push({
        turmaCodigo: t.codigo,
        ano: s.ano,
        semana: s.semana,
        semanaDoCurso: rotuloDoCurso(t, s.ano, s.semana),
        de: s.dias[0] ?? "",
        ate: s.dias[4] ?? s.dias.at(-1) ?? "",
      });
    }
  }
  return { encerradasSemPublicar, emAlteracao };
}
