/**
 * As notas da situação da semana, acima das abas de versão (spec 024, RP-3 e RP-4; Bloco 11, D-24; Bloco 15, D-16).
 *
 * ⚠️ **SEM MARCADOR DE CLIENTE**: é leitura. As ações estão na barra do cabeçalho (`BarraDoDsa`); aqui fica o que a
 *    situação diz — *alterado desde a publicação*, o lembrete da trava e do rascunho, a alteração salva e não publicada
 *    (RP-9, D-25 da spec 029; ela continua com rascunho novo).
 * ⚠️ **O HISTÓRICO SAIU DAQUI NO BLOCO 15** (spec 030, `FR-007`): a lista *Versões publicadas*, com o *Reimprimir* de cada
 *    uma, virou as **abas** *Original · ALT N* (`AbasDeVersao`), cada uma com o papel publicado (`PapelDaVersao`).
 */
import type { SituacaoDaSemana } from "@/lib/dominio/dsa/publicacao";

export function NotasDaPublicacao({
  situacao,
  podeOperar,
  podePublicar,
  esperaPublicacao,
  contaSoPublicada,
}: {
  readonly situacao: SituacaoDaSemana;
  /** Bloco 21 (TC-024): quem pode operar a publicação — só para ele a nota aponta o «Fazer alteração». */
  readonly podeOperar: boolean;
  readonly podePublicar: boolean;
  /** Spec 046 (item 7): a semana está salva e falta publicar. */
  readonly esperaPublicacao: boolean;
  /** Spec 046: a alteração só conta publicada (banco com `publicacao_pelo_encarregado`). */
  readonly contaSoPublicada: boolean;
}) {
  return (
    <>
      {situacao.alteradoDesdeAPublicacao ? (
        <p
          role="alert"
          className="text-atrasado-tinta text-sm font-medium"
          data-slot="alterado-desde-a-publicacao"
        >
          Alterado desde a publicação: o papel de hoje não é mais o publicado (calendário, licença
          ou sincronização). Faça uma alteração para republicar.
        </p>
      ) : null}
      {situacao.travada ? (
        /* Bloco 21 (TC-024): a frase aponta um botão; sem o botão (perfil que só lê), ela some. */
        podeOperar && situacao.podeFazerAlteracao ? (
          <p className="text-texto-suave text-xs" data-slot="nota-da-semana-travada">
            Semana publicada: para lançar, editar ou excluir, use «Fazer alteração».
          </p>
        ) : null
      ) : situacao.naoSalvos > 0 ? (
        /*
          ⚠️ RP-9, D-25 (spec 029): NA ALTERAÇÃO, o «Salvar alteração» leva à CH e ao andamento, NUNCA ao papel — o papel
             só muda em «Publicar alteração» (achado 14 da revisão do Bloco 14). Fora dela, o «Salvar minuta» leva aos três.
        */
        /* Bloco 21 (TC-014): o fato, curto — sem a instrução de qual botão apertar (a barra já diz). */
        <p className="text-texto-suave text-xs" data-slot="nota-do-rascunho">
          {situacao.podeSalvarAlteracao
            ? "Não salvo: fora da CH e do andamento; o papel publicado continua valendo."
            : "Não salvo: fora da CH, do andamento e do papel."}
        </p>
      ) : null}
      {/*
        RP-9, D-25 (spec 029): a alteração SALVA já conta, e o papel oficial continua o publicado — o aviso da RP-4 só vale
        com a semana travada, então é esta linha que diz o descompasso entre a CH e o papel.
        ⚠️ Pelo `houveSalvoNestaAlteracao`, não pelo `alteracaoSalva` do selo: com rascunho novo o selo perde o «· salva»
           (D-8), mas o que foi salvo continua contando e fora do papel — a linha fica (achado 5 da revisão do Bloco 14).
      */}
      {situacao.houveSalvoNestaAlteracao && !contaSoPublicada ? (
        <p role="status" className="text-atrasado-tinta text-sm" data-slot="alteracao-salva">
          Alteração salva: já conta na CH e no andamento; o papel publicado continua valendo até
          «Publicar alteração».
        </p>
      ) : null}
      {esperaPublicacao ? (
        <p role="status" className="text-atrasado-tinta text-sm" data-slot="espera-publicacao">
          {situacao.podePublicarAlteracao
            ? "Alteração salva: só conta depois de publicada."
            : "Semana salva: falta publicar."}
          {podePublicar ? "" : " O Encarregado e o Ajudante já veem o aviso."}
        </p>
      ) : null}
    </>
  );
}
