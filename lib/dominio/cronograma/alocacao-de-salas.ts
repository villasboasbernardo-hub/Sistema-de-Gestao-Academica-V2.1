/**
 * A Alocação por sala — a grade anual por sala, a disponibilidade e a sobreposição como ALERTA (spec 035, US6, FR-014).
 *
 * > *"Grade anual: uma linha por sala, célula com o nome da turma colorida pela categoria; vazio = livre. Quadro
 * > "Disponibilidade das salas" com nº de semanas livres e faixas LIVRE. Duas turmas na mesma sala na mesma semana: alerta,
 * > não bloqueio."* — pedido de 08/12/2026
 *
 * `RF-CRONOS-10`: *"A visão de ocupação de salas é de planejamento e leitura, não um sistema de reserva de recursos."*
 * `RN-CONF-01`: conflito de sala é alerta secundário, calculado em memória — **nenhuma tabela de conflito, nenhuma `EXCLUDE`**.
 *
 * ⚠️ **AMBIENTE VIRTUAL NÃO OCUPA SALA FÍSICA** (`RF-CRONOS-09`): a sala virtual aparece na grade (a planilha tem a linha «EAD
 * (Moodle)»), mas duas turmas nela na mesma semana NÃO são sobreposição.
 */
import { segundasDaJanela, type SemanaDaGrade } from "./semanas";

export type SalaDaGrade = {
  readonly id: string;
  readonly nome: string;
  readonly virtual: boolean;
  readonly ativa: boolean;
};

export type AlocacaoDeSala = {
  readonly id: string;
  readonly salaId: string;
  readonly turmaId: string;
  readonly turmaCodigo: string;
  /** A sigla do curso — o que a célula escreve. */
  readonly cursoCodigo: string;
  readonly classificacao: string | null;
  readonly inicio: string;
  readonly fim: string;
};

/** Sala ocupada por turma que a pessoa não vê: só a sala e o período (Bloco 25, spec 041, D-6). */
export type OcupacaoAnonima = {
  readonly salaId: string;
  readonly inicio: string;
  readonly fim: string;
};

export type CelulaDeSala = {
  readonly segunda: string;
  readonly turmas: readonly {
    readonly alocacaoId: string;
    readonly turmaId: string;
    readonly rotulo: string;
    readonly classificacao: string | null;
  }[];
  /** Ocupada por turma fora do acesso de quem lê: não é livre, e a tela não diz por quem. */
  readonly ocupadaPorOutra: boolean;
  /** Duas ou mais turmas numa sala FÍSICA. */
  readonly sobreposta: boolean;
};

export type FaixaLivre = { readonly de: string; readonly ate: string; readonly semanas: number };

export type LinhaDeSala = {
  readonly sala: SalaDaGrade;
  readonly celulas: readonly CelulaDeSala[];
  readonly semanasLivres: number;
  readonly faixasLivres: readonly FaixaLivre[];
};

export type Sobreposicao = {
  readonly salaNome: string;
  readonly segunda: string;
  readonly turmas: readonly string[];
};

export type GradeDeSalas = {
  readonly semanas: readonly SemanaDaGrade[];
  readonly linhas: readonly LinhaDeSala[];
  readonly sobreposicoes: readonly Sobreposicao[];
};

/** Como a tela chama a turma que ocupa a sala e a pessoa não vê. */
export const TURMA_FORA_DO_ACESSO = "turma fora do seu acesso";

export function gradeDeSalas(entrada: {
  readonly semanas: readonly SemanaDaGrade[];
  readonly salas: readonly SalaDaGrade[];
  readonly alocacoes: readonly AlocacaoDeSala[];
  readonly foraDoAlcance?: readonly OcupacaoAnonima[];
}): GradeDeSalas {
  const sobreposicoes: Sobreposicao[] = [];
  const linhas = entrada.salas.map((sala) => {
    const daSala = entrada.alocacoes.filter((a) => a.salaId === sala.id);
    const deOutras = new Set(
      (entrada.foraDoAlcance ?? [])
        .filter((o) => o.salaId === sala.id)
        .flatMap((o) => segundasDaJanela(o.inicio, o.fim)),
    );
    const celulas: CelulaDeSala[] = entrada.semanas.map((s) => {
      const turmas = daSala
        .filter((a) => segundasDaJanela(a.inicio, a.fim).includes(s.segunda))
        .map((a) => ({
          alocacaoId: a.id,
          turmaId: a.turmaId,
          rotulo: a.cursoCodigo,
          classificacao: a.classificacao,
        }));
      const ocupadaPorOutra = deOutras.has(s.segunda);
      const sobreposta = !sala.virtual && turmas.length + (ocupadaPorOutra ? 1 : 0) > 1;
      if (sobreposta)
        sobreposicoes.push({
          salaNome: sala.nome,
          segunda: s.segunda,
          turmas: [
            ...turmas.map((t) => t.rotulo),
            ...(ocupadaPorOutra ? [TURMA_FORA_DO_ACESSO] : []),
          ],
        });
      return { segunda: s.segunda, turmas, ocupadaPorOutra, sobreposta };
    });
    const faixasLivres: FaixaLivre[] = [];
    let aberta: { de: string; ate: string; semanas: number } | null = null;
    for (const c of celulas) {
      if (c.turmas.length === 0 && !c.ocupadaPorOutra) {
        if (aberta === null) aberta = { de: c.segunda, ate: c.segunda, semanas: 1 };
        else {
          aberta.ate = c.segunda;
          aberta.semanas += 1;
        }
      } else if (aberta !== null) {
        faixasLivres.push(aberta);
        aberta = null;
      }
    }
    if (aberta !== null) faixasLivres.push(aberta);
    return {
      sala,
      celulas,
      semanasLivres: faixasLivres.reduce((n, f) => n + f.semanas, 0),
      faixasLivres,
    };
  });
  return { semanas: entrada.semanas, linhas, sobreposicoes };
}

/** «18 semanas», «Nenhuma». */
export function textoDasSemanasLivres(n: number): string {
  return n === 0 ? "Nenhuma" : n === 1 ? "1 semana" : `${n} semanas`;
}

/** As turmas do ano sem alocação nenhuma, com a sala da ficha como sugestão. */
export function turmasSemSala(
  turmas: readonly {
    readonly id: string;
    readonly codigo: string;
    readonly salaAlocada: string | null;
    readonly dataInicio: string | null;
  }[],
  alocacoes: readonly { readonly turmaId: string }[],
): readonly { readonly id: string; readonly codigo: string; readonly sugestao: string | null }[] {
  const comSala = new Set(alocacoes.map((a) => a.turmaId));
  return turmas
    .filter((t) => !comSala.has(t.id) && t.dataInicio !== null)
    .map((t) => ({ id: t.id, codigo: t.codigo, sugestao: t.salaAlocada }));
}

/** A frase do alerta do diálogo quando a alocação nova se sobrepõe a outra na mesma sala (alerta, nunca bloqueio). */
export function alertaDeSobreposicao(
  nova: {
    readonly salaId: string;
    readonly inicio: string;
    readonly fim: string;
    readonly turmaId: string;
  },
  existentes: readonly AlocacaoDeSala[],
  salaVirtual: boolean,
): string | null {
  if (salaVirtual) return null;
  const semanasNovas = new Set(segundasDaJanela(nova.inicio, nova.fim));
  const atingidas = existentes.filter(
    (a) =>
      a.salaId === nova.salaId &&
      a.turmaId !== nova.turmaId &&
      segundasDaJanela(a.inicio, a.fim).some((s) => semanasNovas.has(s)),
  );
  if (atingidas.length === 0) return null;
  const nomes = [...new Set(atingidas.map((a) => a.turmaCodigo))].join(", ");
  return `A sala já tem ${nomes} em semana(s) deste período. A alocação é gravada mesmo assim e a grade mostra a sobreposição.`;
}
