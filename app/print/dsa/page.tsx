/**
 * O Detalhe Semanal de Aula **impresso**, no **modelo v4** (grade de dias × tempos) — `/print/dsa?turma=&semana=&ano=&sabado=`
 * (e, quando a tela editou as assinaturas, `esq_nome`/`esq_posto`/`esq_funcao`/`dir_…`)
 * (`RF-PDF-01`, `RF-DSA-06`, `RF-INSTR-15`, `FR-036`, `FR-036.1`, `RNF-COMP-01` · spec 013, PR 3).
 *
 * ⚠️ **ELA VIVE FORA DE `(app)`, E ISSO É O DESENHO: SEM CASCA, SEM MENU, SEM BOTÃO.** O contrato
 * da impressão diz *"a rota é só o documento"*, e `window.print()` é de quem imprime — abrir a
 * caixa de impressão sozinha tiraria da pessoa a chance de **conferir o papel antes**, que é
 * exatamente o que o `D-2` da planilha ensina a fazer (`#REF!` e *"VERIFICAR Nº DE TA"* saíram
 * impressos em 10 das 15, porque ninguém olhava a aba IMPRESSÃO).
 *
 * ⚠️ **ELA LÊ A MESMA SEMANA QUE A TELA, PELA MESMA FUNÇÃO** (`leitura.ts`). Isso não é economia de
 * código: é a correção do `D-5` e do `D-6`. Na planilha o ESPELHO e a IMPRESSÃO liam linhas
 * diferentes do mesmo dado, e **ninguém via** — a inspeção da CAC contou **11.918** erros de
 * fórmula antes da correção, com *"um bloco inteiro da IMPRESSÃO lendo uma linha acima do
 * ESPELHO"*.
 *
 * ⚠️ **OS PARÂMETROS SÃO HERDADOS «SEM TRADUÇÃO»** (`T078`, documento 25 §1.3 item 2): a turma vem
 * na **consulta**, não no caminho, porque a rota está fora do segmento dinâmico `/turmas/[turma]`.
 * Quem monta o endereço é `enderecoDaImpressaoDoDsa`, no módulo **único** autorizado a escrever
 * `?turma=` (`FR-031.2`) — o código da turma contém espaços, e montá-lo à mão falha **em silêncio**
 * na primeira tela que esquecer de codificar (gotcha 12).
 *
 * ⚠️ **NENHUM AVISO CHEGA AO PAPEL** (`FR-039`, `SC-013`): dado faltante vira aviso **na tela da
 * grade**, ao lado do botão *Imprimir*, **antes** de abrir a impressão. Esta rota recebe o que a
 * tela já validou, e ausência sai como **célula vazia** — nunca `null`, `undefined`, `NaN` ou
 * identificador.
 *
 * ⚠️ **A PERMISSÃO É A MESMA DA TELA DE DESTINO** (`SC-003`): quem não lê `registros_aula` cai em
 * `notFound()`. Uma rota de impressão sem porteiro seria um vazamento de DSA alheio por URL.
 */
import { notFound } from "next/navigation";

import { permissoesDoPerfil, pode } from "@/lib/autorizacao/matriz";
import { usuarioDaSessao } from "@/lib/autorizacao/sessao";
import { datasDaSemanaIso } from "@/lib/dominio/carga-semanal";
import { etapaDaSemana, TEXTO_DA_ETAPA_A_DISTANCIA } from "@/lib/dominio/dsa/etapa-presencial";
import { hojeNaCiaara } from "@/lib/formato/ano-corrente";
import { edicaoDaImpressaoDoDsa } from "@/lib/navegacao/endereco-de-turma";
import { criarClienteDeServidor } from "@/lib/supabase/server";

import {
  COLUNAS_DA_TURMA_DO_DSA,
  ehEadPuro,
  semanaEscolhida,
} from "../../(app)/turmas/[turma]/dsa/consulta";
import { lerExtrasDaImpressao, lerSemanaDoDsa } from "../../(app)/turmas/[turma]/dsa/leitura";
import { leituraDaSemana } from "@/lib/dominio/dsa/leitura-incompleta";
import { rotuloDoAlt } from "@/lib/dominio/dsa/publicacao";

import { lerAssinaturasDaSemana } from "../../(app)/turmas/[turma]/dsa/assinantes";
import { lerPublicacaoDaSemana } from "../../(app)/turmas/[turma]/dsa/publicacao";
import { montarDocumentoDoDsa, type DadosDoDocumento } from "./documento";
import { DocumentoDoDsa } from "./DocumentoDoDsa";

import "./impressao.css";

export default async function ImpressaoDoDsa({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const busca = await searchParams;
  const umValor = (nome: string): string => {
    const valor = busca[nome];
    return Array.isArray(valor) ? (valor[0] ?? "") : (valor ?? "");
  };

  /* ⚠️ **SEM TURMA NÃO HÁ DOCUMENTO** (`T078`): `not-found`, e não uma folha em branco. */
  const codigo = umValor("turma").trim();
  if (codigo === "") notFound();

  const usuario = await usuarioDaSessao();
  const permissoes = await permissoesDoPerfil(usuario?.perfil ?? null);
  if (!pode(permissoes, "registros_aula", "ler")) notFound();

  const supabase = await criarClienteDeServidor();
  const { data: turma } = await supabase
    .from("turmas")
    .select(COLUNAS_DA_TURMA_DO_DSA)
    .eq("codigo", codigo)
    .maybeSingle();

  /*
   * ⚠️ **TURMA FORA DO ALCANCE E TURMA INEXISTENTE DÃO O MESMO `not-found`, e aqui isso é
   * DELIBERADO.** Num documento, distinguir seria dizer a quem não tem alcance que a turma existe.
   */
  if (!turma) notFound();
  if (ehEadPuro(turma.modalidade as string | null)) notFound();

  const hoje = hojeNaCiaara();
  const escolha = semanaEscolhida({
    semana: Number(umValor("semana")),
    ano: Number(umValor("ano")),
    hoje,
  });

  const turmaId = turma.id as string;
  const cursoId = turma.curso_id as string;

  /*
   * ⚠️ **`D-DSA-2` TAMBÉM NO PAPEL**: a semana da etapa a distância da turma semipresencial não tem
   * DSA, e imprimir uma grade vazia com assinaturas seria um documento falso. A tela não oferece o
   * botão nessa semana; quem chega pelo endereço lê a mesma frase da tela, pela mesma regra.
   */
  const etapa = etapaDaSemana(
    {
      modalidade: (turma.modalidade as string | null) ?? null,
      inicioEtapaPresencial: (turma.inicio_etapa_presencial as string | null) ?? null,
      terminoEtapaPresencial: (turma.termino_etapa_presencial as string | null) ?? null,
    },
    datasDaSemanaIso(escolha.ano, escolha.numero).slice(0, 6),
  );
  if (etapa.tipo === "fora") {
    return (
      <main className="dsa-impressao" data-slot="dsa-etapa-a-distancia">
        <p>{TEXTO_DA_ETAPA_A_DISTANCIA}</p>
      </main>
    );
  }

  /*
   * Spec 024 (RP-1, RP-3, FR-010, FR-014, FR-015): semana PUBLICADA imprime o RETRATO — o vigente, ou a versão pedida
   * em `?versao=` (o «Reimprimir» do histórico) —, idêntico, com o ALT dele; semana NÃO publicada imprime o salvo com a
   * marca PRÉVIA (a prévia não é versão). O rascunho nunca chega ao papel (RP-8).
   */
  const diasDaSemana = datasDaSemanaIso(escolha.ano, escolha.numero);
  const publicacao = await lerPublicacaoDaSemana(supabase, {
    turmaId,
    ano: escolha.ano,
    numero: escolha.numero,
    de: diasDaSemana[0] ?? hoje,
    /* Bloco 11 (FR-005.3): a lista tem seis datas, de segunda a sábado — o índice 6 caía no «?? hoje». */
    ate: diasDaSemana.at(-1) ?? hoje,
  });
  /*
   * Bloco 21 (spec 037, TC-004, `RN-DEG-01`): sem a trilha lida, não se sabe se a semana foi publicada — imprimir a
   * PRÉVIA ali poria no papel uma semana que talvez já tenha original. O papel diz que não conseguiu ler.
   */
  if (publicacao.erro)
    return <PapelNaoLido motivo="a publicação da semana não foi lida — recarregue a página" />;
  const publicadas = publicacao.eventos.filter(
    (e) => (e.tipo === "publicado" || e.tipo === "alteracao_publicada") && e.dados !== null,
  );
  if (publicadas.length > 0) {
    const pedida = umValor("versao").trim();
    const versao =
      pedida === "" ? publicadas.at(-1) : publicadas.find((e) => String(e.numero ?? 0) === pedida);
    if (versao === undefined) notFound();
    return (
      <main className="dsa-impressao">
        <DocumentoDoDsa
          dados={versao.dados as DadosDoDocumento}
          nomeDeQuemImprime={usuario?.nome ?? null}
          geradoEm={new Date().toISOString()}
          assinaturasEditadas={edicaoDaImpressaoDoDsa(busca)}
          alteracao={rotuloDoAlt(versao.numero)}
        />
      </main>
    );
  }

  /* ⚠️ As duas leituras são independentes: uma rodada só de banco por impressão. */
  const [lida, extras] = await Promise.all([
    lerSemanaDoDsa(supabase, {
      turmaId,
      cursoId,
      ano: escolha.ano,
      numero: escolha.numero,
      sabadoPedido: umValor("sabado") === "sim",
      hoje,
    }),
    lerExtrasDaImpressao(supabase, { turmaId, cursoId }),
  ]);

  /*
   * Bloco 21 (spec 037, TC-004): leitura incompleta NUNCA vira papel. Uma PRÉVIA com «0 aulas» seria um documento que
   * afirma que não há aula — é «não consegui ler», não «não há» (gotcha 4, `RN-DEG-01`).
   */
  const leitura = leituraDaSemana([...lida.errosDeLeitura, ...extras.erros]);
  if (leitura.incompleta) return <PapelNaoLido motivo={leitura.motivo ?? ""} />;

  const montado = montarDocumentoDoDsa({
    codigoDaTurma: codigo,
    turma,
    cursoId,
    escolha,
    lida,
    extras,
    hoje,
  });
  /* Spec 046 (item 7): a prévia mostra as mesmas assinaturas da tela — quem salvou e quem publica. */
  const dados = {
    ...montado,
    assinaturas: await lerAssinaturasDaSemana(supabase, {
      turmaId,
      ano: escolha.ano,
      numero: escolha.numero,
      responsaveis: extras.responsaveis,
      cadastradas: montado.assinaturas,
      publica:
        pode(permissoes, "registros_aula", "criar") &&
        pode(permissoes, "publicacao_do_dsa", "editar"),
      porSalvar: publicacao.rascunhos > 0,
    }),
  };

  return (
    <main className="dsa-impressao">
      <DocumentoDoDsa
        dados={dados}
        nomeDeQuemImprime={usuario?.nome ?? null}
        geradoEm={new Date().toISOString()}
        /*
         * ⚠️ **A ASSINATURA EDITADA NA TELA CHEGA PELA CONSULTA** (item 4 da conferência do PR #40,
         * 08/10/2026): texto livre, limpo e limitado por `edicaoDaImpressaoDoDsa`, escapado pelo
         * React. Vale só para este papel — nada é gravado.
         */
        assinaturasEditadas={edicaoDaImpressaoDoDsa(busca)}
        previa
      />
    </main>
  );
}

export const metadata = { title: "Detalhe Semanal de Aula — impressão" };

/** O papel que não sai: a leitura falhou, e o que se mostra é o motivo, com a saída (recarregar). */
function PapelNaoLido({ motivo }: { readonly motivo: string }) {
  return (
    <main className="dsa-impressao" data-slot="papel-nao-lido">
      <p role="alert">
        Não foi possível montar o papel desta semana agora: {motivo}. Nada foi impresso.
      </p>
    </main>
  );
}
