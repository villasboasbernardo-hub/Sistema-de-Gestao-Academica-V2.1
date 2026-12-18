/**
 * Para onde vai a edição do cronograma depois de gravar uma célula (Bloco 32, «Cliques a menos» de 17/12/2026; tarefa «preencher o cronograma»
 * da rodada de fluxo): `Tab` grava e abre a célula seguinte da linha, `Shift+Tab` a anterior, `Enter` a de baixo na mesma
 * semana e `Shift+Enter` a de cima — preencher a linha inteira deixa de custar um clique por célula.
 *
 * ⚠️ **SÓ PARA LINHA EDITÁVEL**: total, meta e linha com subitens são calculados, e o caminho os pula — como o clique, que
 *    nelas não abre edição nenhuma.
 * ⚠️ **NO FIM DA LINHA, `Tab` VAI PARA A PRIMEIRA SEMANA DA PRÓXIMA LINHA EDITÁVEL** (e `Shift+Tab` volta para a última da
 *    anterior); no fim da grade a edição fecha (`null`).
 * ⚠️ Não é regra de negócio — é navegação de tela —, por isso mora ao lado da grade, sem marcador de cliente, para o teste
 *    de unidade a importar.
 */

export type DirecaoDaEdicao = "direita" | "esquerda" | "baixo" | "cima";

export type PosicaoDaCelula = { readonly linha: number; readonly semana: number };

/** A direção pela tecla: `Tab`/`Enter`, com ou sem `Shift`. Outra tecla não move (`null`). */
export function direcaoDaTecla(tecla: string, comShift: boolean): DirecaoDaEdicao | null {
  if (tecla === "Tab") return comShift ? "esquerda" : "direita";
  if (tecla === "Enter") return comShift ? "cima" : "baixo";
  return null;
}

/**
 * A próxima célula editável a partir de `atual`, ou `null` quando não há (fim da grade).
 *
 * @param editaveis — uma entrada por linha da grade, na ordem da tela: a linha aceita edição?
 * @param semanas — quantas semanas (colunas de TA) a grade tem.
 */
export function proximaCelula(
  editaveis: readonly boolean[],
  semanas: number,
  atual: PosicaoDaCelula,
  direcao: DirecaoDaEdicao,
): PosicaoDaCelula | null {
  if (semanas <= 0) return null;
  const linhaEditavelDepois = (de: number, passo: 1 | -1): number | null => {
    for (let i = de + passo; i >= 0 && i < editaveis.length; i += passo) {
      if (editaveis[i]) return i;
    }
    return null;
  };

  switch (direcao) {
    case "direita": {
      if (atual.semana + 1 < semanas) return { linha: atual.linha, semana: atual.semana + 1 };
      const linha = linhaEditavelDepois(atual.linha, 1);
      return linha === null ? null : { linha, semana: 0 };
    }
    case "esquerda": {
      if (atual.semana - 1 >= 0) return { linha: atual.linha, semana: atual.semana - 1 };
      const linha = linhaEditavelDepois(atual.linha, -1);
      return linha === null ? null : { linha, semana: semanas - 1 };
    }
    case "baixo": {
      const linha = linhaEditavelDepois(atual.linha, 1);
      return linha === null ? null : { linha, semana: atual.semana };
    }
    case "cima": {
      const linha = linhaEditavelDepois(atual.linha, -1);
      return linha === null ? null : { linha, semana: atual.semana };
    }
  }
}
