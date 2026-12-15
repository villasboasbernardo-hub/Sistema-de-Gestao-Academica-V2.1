/**
 * O que a tela diz quando não há tempo nenhum para mostrar, por modo (spec 039 §2.1, TC-021 e TC-024).
 *
 * `RN-CRONOS-01`: *"A execução real de uma turma é sempre calculada a partir da soma dos registros de aula efetivamente
 * lançados — nunca da atribuição/planejamento de instrutor à matéria."* — logo quem não tem previsto pode ter dado aula, e a
 * frase do Previsto não pode negar isso.
 */
import { entreSegundaESabado, segundaDe } from "./semanas";

type Modo = "previsto" | "executado" | "comparacao";
export type TextoDoVazio = { readonly titulo: string; readonly detalhe: string };

/** Os TA de CHD que o Executado mostraria: até a semana corrente, de segunda a sábado. */
export function lancadoAteAgora(
  fatos: readonly { readonly data: string; readonly tempos: number; readonly categoria: string }[],
  hoje: string,
): number {
  const hojeSegunda = segundaDe(hoje);
  return fatos.reduce((soma, f) => {
    const segunda = segundaDe(f.data);
    const mostra =
      f.categoria === "CHD" &&
      entreSegundaESabado(f.data) &&
      segunda !== null &&
      (hojeSegunda === null || segunda <= hojeSegunda);
    return mostra ? soma + f.tempos : soma;
  }, 0);
}

/** O instrutor escolhido, sem tempo no modo. `lancado`: os TA dele no DSA; `null` quando não se leu (ou não se precisou). */
export function textoSemTempos(entrada: {
  readonly modo: Modo;
  readonly nome: string;
  readonly lancado: number | null;
}): TextoDoVazio {
  const { modo, nome, lancado } = entrada;
  if (modo === "executado")
    return {
      titulo: `${nome}: nenhum tempo lançado no DSA neste ano`,
      detalhe: "Nenhuma aula dele foi lançada no DSA das turmas que você vê neste ano.",
    };
  if (modo === "comparacao")
    return {
      titulo: `${nome}: nenhum tempo previsto nem lançado neste ano`,
      detalhe:
        "Nas turmas que você vê neste ano, ele não está no planejado nem em aula lançada no DSA.",
    };
  const titulo = `${nome}: nenhum tempo previsto neste ano`;
  if (lancado === null)
    return {
      titulo,
      detalhe: "Não foi possível conferir se ele tem aula lançada no DSA: veja em Executado.",
    };
  if (lancado > 0)
    return {
      titulo,
      detalhe: `Mas ele deu aula: ${lancado === 1 ? "1 TA lançado" : `${lancado} TA lançados`} neste ano, no DSA ou fora dele. Veja em Executado.`,
    };
  return {
    titulo,
    detalhe: "Nas turmas que você vê neste ano, também não há tempo lançado no DSA para ele.",
  };
}

/** O ano sem nada a mostrar, nas visões por instrutor e por disciplina. */
export function textoDoAnoVazio(modo: Modo): TextoDoVazio {
  return modo === "previsto"
    ? {
        titulo: "Nenhum cronograma previsto neste ano",
        detalhe:
          "Esta visão lê o previsto das turmas do ano. Crie o cronograma de cada turma na visão Por turma.",
      }
    : {
        titulo:
          modo === "executado"
            ? "Nenhum tempo lançado no DSA neste ano"
            : "Nenhum tempo previsto nem lançado neste ano",
        detalhe:
          "O executado vem das aulas lançadas no DSA; o previsto, do cronograma de cada turma, na visão Por turma.",
      };
}
