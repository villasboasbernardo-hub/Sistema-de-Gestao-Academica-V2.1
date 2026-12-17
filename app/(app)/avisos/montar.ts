/**
 * A central de avisos — **a montagem**: o que cada quadro de hoje decidia, numa forma só (spec 022, Bloco 7, FR-004.3 e
 * FR-004.4).
 *
 * > *"Os quadros de aviso das páginas saem (sem perder nenhum aviso: liste os que existem hoje e onde passam a
 * > aparecer)."* — Bernardo Villas Boas, 22/10/2026
 *
 * ⚠️ **AQUI NÃO SE DECIDE AVISO NENHUM.** Quem decide são os predicados de sempre — `avisosDoCurso`, `tetosExcedidos`,
 *    `andamentoDaTurma` (pelo panorama), `alertasDeVista`, `painelDeTurmas`, `avisosDaTurma`, `avisosDoCadastro`,
 *    `alertaAcimaDaFaixa`, `alertaSemCapacitacao` e, desde o Bloco 18, `avisosDeAtividades` —, chamados por
 *    `leitura.ts` com as mesmas leituras dos quadros. Esta
 *    função só dá a cada resultado o módulo, o sujeito (pelo CÓDIGO), a frase e o endereço onde ele se resolve. A tabela
 *    da §6 da spec é esta função, linha a linha.
 * ⚠️ **O MESMO FATO, UM AVISO SÓ**: a janela incompleta era dita pelo painel de `/turmas` e pelo quadro da ficha da
 *    turma; aqui as duas viram a mesma chave (`turmas:sem_janela:<turma>`), e a segunda sai.
 * ⚠️ **SEM I/O** (nada de `supabase`): a prova de que nenhum aviso se perde é de unidade, sobre a saída dos predicados.
 */
import { datasDaSemanaIso } from "@/lib/dominio/carga-semanal";
import type { AvisoAntecipado } from "@/lib/dominio/avisos/antecipados";
import { chaveDoAviso, type Aviso } from "@/lib/dominio/avisos/central";
import type { AecPendente, ApoinstAtrasada } from "@/lib/dominio/atividades/avisos";
import { SIGLA_APOINST } from "@/lib/dominio/atividades/grupos";
import type { AlertaDeVista } from "@/lib/dominio/avaliacoes/alertas-de-vista";
import type { AvisoDeCadastro } from "@/lib/dominio/avisos-cadastro-instrutor";
import type { AvisoDaTurma } from "@/lib/dominio/avisos-da-turma";
import type { AvisoDoCurso } from "@/lib/dominio/avisos-do-curso";
import type { AlertaDoInstrutor } from "@/lib/dominio/alertas-instrutor";
import type { SemanaAPublicar } from "@/lib/dominio/dsa/a-publicar";
import type { AvisosDoDsa } from "@/lib/dominio/dsa/avisos-do-dsa";
import { TITULO_DO_AVISO, type AvisoDeTurma } from "@/lib/dominio/painel-de-turmas";
import { dataParaLeitura, instanteComHoraParaLeitura } from "@/lib/formato/data";
import {
  enderecoDaAbaDaTurma,
  enderecoDaAbaDoCurso,
  enderecoDaEdicaoDoCurso,
  enderecoDaSecaoDeDisciplinas,
  enderecoDasAvaliacoesDaTurma,
  enderecoDaTurma,
  enderecoDoDsa,
} from "@/lib/navegacao/endereco-de-turma";

import { fraseDoExcedido, type TetoExcedido } from "../turmas/tetos-excedidos";

export type InstrutorNaCentral = {
  readonly codigo: string;
  /** O nome como a tela o mostra (`nomeEmTexto`). */
  readonly nome: string;
};

export type EntradaDaCentral = {
  /** Os avisos de cada curso em oferta (o quadro da página do curso). */
  readonly cursos: readonly { readonly sigla: string; readonly avisos: readonly AvisoDoCurso[] }[];
  /** As turmas com teto de AEC, TAD ou TR excedido (o curso e o Início). */
  readonly tetos: readonly TetoExcedido[];
  /** As turmas em andamento com saldo de capacidade negativo (o Início) — o veredito é de `andamentoDaTurma`. */
  readonly atrasadas: readonly string[];
  /** As vistas de prova atrasadas ou que vencem em breve (o Início e a ficha da turma). */
  readonly vistas: readonly AlertaDeVista[];
  /** O que falta nas turmas: janela, instrutor e conflito na semana (o painel de `/turmas`). */
  readonly doPainel: readonly AvisoDeTurma[];
  /** Os avisos de cadastro de cada turma (o quadro da ficha da turma). */
  readonly daFicha: readonly {
    readonly turmaCodigo: string;
    readonly avisos: readonly AvisoDaTurma[];
  }[];
  /** Os avisos de qualidade de cadastro dos instrutores (o quadro de `/instrutores`). */
  readonly doCadastro: readonly AvisoDeCadastro<InstrutorNaCentral>[];
  /** Os alertas da ficha de cada instrutor ativo, e a capacitação a corrigir. */
  readonly doInstrutor: readonly (InstrutorNaCentral & {
    readonly alertas: readonly AlertaDoInstrutor[];
    readonly capacitacaoACorrigir: string | null;
  })[];
  /**
   * Spec 023 (FR-013, D-15): as linhas do calendário de dia inteiro com lançamento no dia (`diasBloqueadosComLancamento`)
   * — só para quem cuida do calendário; ausente para os demais.
   */
  readonly calendario?: readonly {
    readonly codigo: string;
    readonly data: string;
    readonly descricao: string;
    readonly lancamentos: number;
  }[];
  /**
   * Bloco 18 (spec 033, RA-8, FR-009.1): a AEC obrigatória do currículo ainda não cumprida perto do fim da turma ativa, e
   * a APOINST atrasada — o veredito é de `avisosDeAtividades` (`lib/dominio/atividades/avisos.ts`). Opcional, como o
   * calendário: ausente, nenhum aviso de atividades.
   */
  readonly atividades?: {
    readonly aecPendentes: readonly AecPendente[];
    readonly apoinstAtrasadas: readonly ApoinstAtrasada[];
  };
  /**
   * Bloco 22 (spec 038, TC-034): a semana do DSA encerrada sem publicar e a semana em alteração — o veredito é de
   * `avisosDoDsa` (`lib/dominio/dsa/avisos-do-dsa.ts`). Ausente, nenhum aviso de DSA.
   */
  readonly dsa?: AvisosDoDsa;
  /** Spec 046 (item 7): as semanas salvas que esperam publicação — só para quem publica. */
  readonly aPublicar?: readonly SemanaAPublicar[];
  /** Spec 046 (item 10): o que começa nos próximos dias — vai ao quadro do topo. */
  readonly antecipados?: readonly AvisoAntecipado[];
};

/** Quanto falta para o término, na frase do aviso da AEC: o número, «hoje», ou que já passou. */
function prazoDoTermino(dias: number): string {
  if (dias > 1) return `faltam ${dias} dias`;
  if (dias === 1) return "falta 1 dia";
  if (dias === 0) return "termina hoje";
  return "o término já passou";
}

/** «começa em 20 dias», «começa amanhã», «começa hoje». */
function quandoComeca(dias: number): string {
  if (dias === 0) return "hoje";
  return dias === 1 ? "amanhã" : `em ${dias} dias`;
}

/** Os avisos do curso que se resolvem nos dados do currículo; o do limite, na lista de turmas do curso. */
const DO_CURRICULO = new Set(["sem_duracao_semanas", "sem_proposito"]);

const enderecoDoInstrutor = (codigo: string) => `/instrutores/${encodeURIComponent(codigo)}`;

export function montarAvisos(entrada: EntradaDaCentral): readonly Aviso[] {
  const avisos: Aviso[] = [];

  for (const a of entrada.antecipados ?? []) {
    if (a.tipo === "turma_comeca") {
      const faltam = a.semInstrutor ?? 0;
      avisos.push({
        chave: chaveDoAviso("turmas", "comeca_em_breve", a.turmaCodigo),
        modulo: "turmas",
        prioritario: true,
        titulo: `${a.turmaCodigo}: começa ${quandoComeca(a.dias)}`,
        detalhe: `Início em ${dataParaLeitura(a.inicio)}.${
          faltam === 0
            ? ""
            : ` ${faltam} ${faltam === 1 ? "disciplina ainda sem" : "disciplinas ainda sem"} instrutor.`
        }`,
        destino:
          faltam > 0 ? enderecoDaSecaoDeDisciplinas(a.turmaCodigo) : enderecoDaTurma(a.turmaCodigo),
      });
      continue;
    }
    const n = a.disciplinas.length;
    avisos.push({
      chave: chaveDoAviso("turmas", "disciplinas_comecam", a.turmaCodigo),
      modulo: "turmas",
      prioritario: true,
      titulo: `${a.turmaCodigo}: ${n} ${n === 1 ? "disciplina começa" : "disciplinas começam"} em breve`,
      detalhe: `${a.disciplinas
        .map(
          (d) =>
            `${d.codigo} em ${dataParaLeitura(d.inicio)}${d.temInstrutor ? "" : " (sem instrutor)"}`,
        )
        .join(" · ")}.`,
      destino: enderecoDaSecaoDeDisciplinas(a.turmaCodigo),
    });
  }

  for (const { sigla, avisos: doCurso } of entrada.cursos) {
    for (const a of doCurso) {
      avisos.push({
        chave: chaveDoAviso("cursos", a.chave, `${sigla}${a.detalhe ? `:${a.detalhe}` : ""}`),
        modulo: "cursos",
        titulo: `${sigla}: ${a.titulo}`,
        detalhe: a.detalhe ?? null,
        destino: DO_CURRICULO.has(a.chave)
          ? enderecoDaEdicaoDoCurso(sigla)
          : enderecoDaAbaDoCurso(sigla, "turmas"),
      });
    }
  }

  for (const e of entrada.tetos) {
    avisos.push({
      chave: chaveDoAviso("turmas", `teto_${e.categoria}_${e.alerta}`, e.turmaCodigo),
      modulo: "turmas",
      titulo: `${e.turmaCodigo}: teto de ${e.categoria.toUpperCase()} excedido`,
      detalhe: fraseDoExcedido(e),
      destino: enderecoDaTurma(e.turmaCodigo),
    });
  }

  for (const codigo of entrada.atrasadas) {
    avisos.push({
      chave: chaveDoAviso("turmas", "em_atraso", codigo),
      modulo: "turmas",
      titulo: `${codigo}: em atraso`,
      detalhe:
        "Em andamento com saldo de capacidade negativo: o que falta da carga horária não cabe nos dias úteis até o término.",
      destino: enderecoDaTurma(codigo),
    });
  }

  for (const v of entrada.vistas) {
    avisos.push({
      chave: chaveDoAviso("avaliacoes", `vista_${v.tipoDoAlerta}`, v.id),
      modulo: "avaliacoes",
      titulo: `${v.turma}: vista de prova ${v.tipoDoAlerta === "atrasada" ? "atrasada" : "vence em breve"}`,
      detalhe: `${v.disciplina} · ${v.tipo}, aplicada em ${dataParaLeitura(v.aplicacao)} — a vista vence em ${dataParaLeitura(v.venceEm)}.`,
      destino: enderecoDasAvaliacoesDaTurma(v.turma),
    });
  }

  for (const a of entrada.doPainel) {
    avisos.push({
      chave: chaveDoAviso("turmas", a.tipo, a.turmaCodigo),
      modulo: "turmas",
      titulo: `${a.turmaCodigo}: ${TITULO_DO_AVISO[a.tipo]}`,
      detalhe: a.detalhe,
      destino:
        a.tipo === "sem_instrutor"
          ? enderecoDaSecaoDeDisciplinas(a.turmaCodigo)
          : a.tipo === "conflito"
            ? /* O DSA abre na semana de hoje, que é a do conflito. */ enderecoDoDsa(a.turmaCodigo)
            : enderecoDaTurma(a.turmaCodigo),
    });
  }

  for (const { turmaCodigo, avisos: daTurma } of entrada.daFicha) {
    for (const a of daTurma) {
      avisos.push({
        chave: chaveDoAviso("turmas", a.chave, turmaCodigo),
        modulo: "turmas",
        titulo: `${turmaCodigo}: ${a.titulo}`,
        detalhe: null,
        destino: enderecoDaTurma(turmaCodigo),
      });
    }
  }

  for (const i of entrada.doInstrutor) {
    for (const a of i.alertas) {
      avisos.push({
        chave: chaveDoAviso("instrutores", a.chave, i.codigo),
        modulo: "instrutores",
        titulo: `${i.nome}: ${a.titulo}`,
        detalhe: a.detalhes.join(" "),
        destino: enderecoDoInstrutor(i.codigo),
      });
    }
  }

  /* As pendências de cadastro vêm depois do que tem prazo. */
  for (const i of entrada.doInstrutor) {
    if (i.capacitacaoACorrigir !== null) {
      avisos.push({
        chave: chaveDoAviso("instrutores", "capacitacao_a_corrigir", i.codigo),
        modulo: "instrutores",
        titulo: `${i.nome}: Capacitação didática a corrigir`,
        detalhe: `«${i.capacitacaoACorrigir}» não está na lista de capacitações; escolha na lista.`,
        destino: enderecoDoInstrutor(i.codigo),
      });
    }
  }

  for (const regra of entrada.doCadastro) {
    for (const i of regra.instrutores) {
      avisos.push({
        chave: chaveDoAviso("instrutores", regra.chave, i.codigo),
        modulo: "instrutores",
        titulo: `${i.nome}: ${regra.titulo}`,
        detalhe: null,
        destino: enderecoDoInstrutor(i.codigo),
      });
    }
  }

  /*
   * Bloco 18 (RA-8): o sujeito é o CÓDIGO — a turma e o código da AEC prevista (o mesmo `AEP-` vale para todas as turmas
   * do currículo, por isso a turma entra na chave), e o código da APOINST, que já é de uma turma só.
   */
  for (const a of entrada.atividades?.aecPendentes ?? []) {
    avisos.push({
      chave: chaveDoAviso("atividades", "aec_obrigatoria_pendente", `${a.turmaCodigo}:${a.codigo}`),
      modulo: "atividades",
      titulo: `${a.turmaCodigo}: AEC obrigatória não cumprida`,
      detalhe: `«${a.nome}» é obrigatória no currículo e ainda não foi cumprida; a turma termina em ${dataParaLeitura(a.termino)} (${prazoDoTermino(a.dias)}).`,
      destino: enderecoDaAbaDaTurma(a.turmaCodigo, "palestras"),
    });
  }

  for (const a of entrada.atividades?.apoinstAtrasadas ?? []) {
    avisos.push({
      chave: chaveDoAviso("atividades", "apoinst_atrasada", a.codigo),
      modulo: "atividades",
      titulo: `${a.turmaCodigo}: ${SIGLA_APOINST} atrasada`,
      detalhe: `«${a.nome}» passou do fim previsto (${dataParaLeitura(a.fimPrevisto)}) sem concluir.`,
      destino: enderecoDaAbaDaTurma(a.turmaCodigo, "apoinst"),
    });
  }

  /*
   * Reteste N4 (13/12/2026): o número é o da TELA do DSA («semana N de T», a semana do curso); a ISO fica só na chave e no
   * endereço. Fora do curso, a semana é dita pela segunda-feira dela.
   */
  const semanaDoAviso = (s: {
    readonly semanaDoCurso: string | null;
    readonly ano: number;
    readonly semana: number;
  }): string =>
    s.semanaDoCurso !== null ? `semana ${s.semanaDoCurso}` : `semana ${s.semana} de ${s.ano} (ISO)`;

  /* Bloco 22 (TC-034): o sujeito é a turma e a semana (`<turma>:<ano>-<semana>`) — publicar a semana apaga o aviso. */
  for (const s of entrada.dsa?.encerradasSemPublicar ?? []) {
    avisos.push({
      chave: chaveDoAviso("dsa", "semana_sem_publicar", `${s.turmaCodigo}:${s.ano}-${s.semana}`),
      modulo: "dsa",
      titulo: `${s.turmaCodigo}: DSA da ${semanaDoAviso(s)} não publicado`,
      detalhe: `A semana de ${dataParaLeitura(s.de)} a ${dataParaLeitura(s.ate)} terminou e o DSA dela não foi publicado.`,
      destino: enderecoDoDsa(s.turmaCodigo, { ano: s.ano, semana: s.semana }),
    });
  }

  const semanaDe = (s: {
    readonly turmaCodigo: string;
    readonly ano: number;
    readonly semana: number;
  }) => `${s.turmaCodigo}:${s.ano}-${s.semana}`;
  /* ⚠️ O instante entra na chave: a mesma semana salva de novo é aviso novo, e o sininho volta a pulsar. */
  const esperando = new Set((entrada.aPublicar ?? []).map(semanaDe));
  for (const s of entrada.aPublicar ?? []) {
    const dias = datasDaSemanaIso(s.ano, s.semana);
    avisos.push({
      chave: chaveDoAviso("dsa", "precisa_publicar", `${semanaDe(s)}:${s.salvaEm}`),
      modulo: "dsa",
      titulo: `${s.turmaCodigo}: ${s.alteracao ? "alteração do DSA" : "DSA"} precisa publicar`,
      detalhe: `Semana de ${dataParaLeitura(dias[0] ?? "")} a ${dataParaLeitura(dias.at(-1) ?? "")}, salva em ${instanteComHoraParaLeitura(s.salvaEm)}.`,
      destino: enderecoDoDsa(s.turmaCodigo, { ano: s.ano, semana: s.semana }),
    });
  }

  for (const s of entrada.dsa?.emAlteracao ?? []) {
    if (esperando.has(semanaDe(s))) continue;
    avisos.push({
      chave: chaveDoAviso("dsa", "semana_em_alteracao", `${s.turmaCodigo}:${s.ano}-${s.semana}`),
      modulo: "dsa",
      titulo: `${s.turmaCodigo}: DSA da ${semanaDoAviso(s)} em alteração`,
      detalhe: `A semana publicada voltou para alteração em ${instanteComHoraParaLeitura(s.desde)} e a alteração ainda não foi publicada.`,
      destino: enderecoDoDsa(s.turmaCodigo, { ano: s.ano, semana: s.semana }),
    });
  }

  for (const d of entrada.calendario ?? []) {
    avisos.push({
      chave: chaveDoAviso("calendario", "dia_bloqueado_com_lancamento", d.codigo),
      modulo: "calendario",
      titulo: `${dataParaLeitura(d.data)}: dia bloqueado com ${d.lancamentos} lançamento${d.lancamentos === 1 ? "" : "s"}`,
      detalhe: `«${d.descricao}» bloqueia aula nova nesse dia; o que já foi lançado fica. Confira se o dia devia mesmo estar bloqueado.`,
      destino: `/atividades?aba=calendario&ano=${d.data.slice(0, 4)}`,
    });
  }

  /* O mesmo fato dito por dois quadros (a janela incompleta): a primeira ocorrência fica. */
  const vistas = new Set<string>();
  return avisos.filter((a) => (vistas.has(a.chave) ? false : (vistas.add(a.chave), true)));
}
