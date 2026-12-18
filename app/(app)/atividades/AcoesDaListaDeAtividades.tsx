/**
 * As ações por linha da lista de atividades — **Editar · Desativar · Excluir** (Bloco 18, spec 033, `FR-006.4`, D-10).
 * Folha de cliente.
 *
 * > *"A lista de atividades tem, por linha, Editar (abre o DSA da turma na semana do lançamento — a edição é do DSA,
 * > RP-0/RP-9), Desativar (pede a exclusão do lançamento como rascunho da semana, que conta ao Salvar) e Excluir
 * > desabilitado («lançamento é registro: use Desativar», regra 4, D-COR-6). Só para quem lança o DSA."* — `FR-006.4`
 *
 * ⚠️ **A AÇÃO CHEGA POR PROPRIEDADE** (Princípio XI): é a MESMA exclusão do cartão do DSA (`excluir` de
 *    `lib/acoes/dsa.ts`), com a mesma entrada — ela pede a exclusão como RASCUNHO da semana (RP-0), recusa a turma
 *    arquivada e, na semana publicada, quem recusa é o banco até *Fazer alteração* (RP-5). Nada é gravado fora do DSA.
 * ⚠️ **A RESPOSTA FICA ACIMA DA LISTA**, no `AvisoDaLista` que já existe (spec 011): a linha não muda de lugar, e uma
 *    mensagem dentro dela passaria despercebida. ⚠️ **NÃO HÁ CONTÊINER DE CONTEXTO NOVO PARA A RESPOSTA** (`SC-022`): o
 *    canônico é o da lista de usuários. Depois do pedido, a página relê, e a linha ganha a marca «desativação pendente».
 * ⚠️ **O EXCLUIR É SEMPRE INDISPONÍVEL**: lançamento é registro (regra 4); a dica diz o caminho.
 * ⚠️ **NA ATIVIDADE DE TODAS AS TURMAS, EDITAR E DESATIVAR TAMBÉM** (achados da revisão do Bloco 18): a global não tem
 *    rascunho — o DSA a muda na hora, para todas as turmas (D-14 da spec 024) —, e a confirmação daqui prometeria o
 *    contrário. Quem decide é a tabela (`motivo`); esta folha só não oferece o diálogo.
 *
 * ⚠️ **UM DIÁLOGO SÓ PARA A TABELA INTEIRA, E A DICA SÓ QUANDO PRECISA** (TD-009, Bloco 32). Eram, por linha, três
 *    dicas do Radix e um `AlertDialog`, com a frase da consequência montada no servidor: 291 linhas davam 748 dicas, 2 MB
 *    de HTML e ~630 ms de tarefa no navegador. Agora `AcoesDaListaDeAtividades` envolve a tabela, guarda a exclusão
 *    (uma vez, não por linha) e o único diálogo, aberto com a linha clicada; cada linha (`AcoesDaAtividade`) recebe só o
 *    mínimo — id, resumo, data, endereço do DSA, o CÓDIGO do motivo e as duas marcas — e monta aqui os textos que se
 *    repetiam. Os botões são `BotaoDeIconeDeLinha`: o mesmo nome acessível e a mesma dica (RT-1), montada no primeiro
 *    apontar ou foco.
 */
"use client";

import { useRouter } from "next/navigation";
import * as React from "react";

import { BotaoDeIconeDeLinha } from "@/components/ciaara/botao-de-icone";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

import { useAvisoDaLista } from "../admin/usuarios/AvisoDaLista";

type ResultadoDaExclusao =
  { readonly ok: true } | { readonly ok: false; readonly mensagem: string };

/** Por que as ações da linha não valem — o código vem do servidor; a frase, daqui. */
export type MotivoDaLinha = "arquivada" | "global";

const FRASE_DO_MOTIVO: Readonly<Record<MotivoDaLinha, string>> = {
  arquivada: "turma arquivada: somente leitura",
  /* A global muda na hora, para todas as turmas: a lista não oferece o rascunho que ela não tem. */
  global:
    "atividade de todas as turmas: muda na hora para todas — edite ou desfaça pelo DSA de uma turma ou pelo Calendário",
};

const EXCLUIR_INDISPONIVEL = "lançamento é registro: use Desativar";
const JA_PEDIDA = "desativação já pedida: salve a semana no DSA";
/** Bloco 22 (TC-032): o caminho, em vez da confirmação que terminaria em recusa. */
const SEMANA_PUBLICADA =
  "semana publicada no DSA: para desativar, abra a semana (Editar) e use «Fazer alteração»";

type LinhaAlvo = { readonly id: string; readonly resumo: string; readonly data: string };

type Contexto = {
  readonly pedirDesativacao: (alvo: LinhaAlvo, gatilho: HTMLElement) => void;
  /** A linha cujo pedido está em curso (o ícone gira), ou nulo. */
  readonly emCurso: string | null;
};

const ContextoDasAcoes = React.createContext<Contexto | null>(null);

/**
 * Envolve a tabela: a exclusão chega aqui UMA vez, e o diálogo de confirmação é um só, aberto com a linha clicada.
 */
export function AcoesDaListaDeAtividades({
  excluir,
  children,
}: {
  readonly excluir: (entrada: unknown) => Promise<ResultadoDaExclusao>;
  readonly children: React.ReactNode;
}) {
  const { avisar } = useAvisoDaLista();
  const router = useRouter();
  const [ocupado, iniciar] = React.useTransition();
  const [alvo, definirAlvo] = React.useState<LinhaAlvo | null>(null);
  const [emCurso, definirEmCurso] = React.useState<string | null>(null);
  /* Sem `AlertDialogTrigger`, o Radix não sabe a quem devolver o foco ao fechar: guardamos o botão clicado. */
  const gatilho = React.useRef<HTMLElement | null>(null);

  const pedirDesativacao = React.useCallback((linha: LinhaAlvo, botao: HTMLElement) => {
    gatilho.current = botao;
    definirAlvo(linha);
  }, []);

  const confirmar = () => {
    if (alvo === null) return;
    const { id, resumo } = alvo;
    definirEmCurso(id);
    iniciar(async () => {
      const r = await excluir({ fatoId: id, origem: "atividade_nao_letiva" });
      if (r.ok) {
        avisar({
          tom: "ok",
          texto: `Desativação de «${resumo}» pedida como rascunho da semana no DSA. Ela só conta depois de «Salvar a semana» (o ícone Editar da linha abre o DSA); até lá, a atividade continua na lista e nas contas.`,
        });
        router.refresh();
      } else {
        avisar({ tom: "erro", texto: r.mensagem });
      }
    });
  };

  const valor = React.useMemo<Contexto>(
    () => ({ pedirDesativacao, emCurso: ocupado ? emCurso : null }),
    [pedirDesativacao, ocupado, emCurso],
  );

  return (
    <ContextoDasAcoes.Provider value={valor}>
      {children}
      <AlertDialog
        open={alvo !== null}
        onOpenChange={(aberto) => {
          if (!aberto) definirAlvo(null);
        }}
      >
        <AlertDialogContent
          data-slot="dialogo-confirmacao"
          onCloseAutoFocus={(e) => {
            e.preventDefault();
            gatilho.current?.focus();
          }}
        >
          <AlertDialogHeader>
            <AlertDialogTitle>Desativar a atividade?</AlertDialogTitle>
            <AlertDialogDescription>
              {alvo === null
                ? ""
                : `A exclusão de «${alvo.resumo}» entra como rascunho da semana de ${alvo.data} no DSA da turma, e só conta depois de «Salvar a semana». Até lá a atividade continua na lista e nas contas. Nada é apagado: o lançamento fica no histórico.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={confirmar}>Desativar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </ContextoDasAcoes.Provider>
  );
}

/** As três ações de UMA linha. Precisa estar dentro de `AcoesDaListaDeAtividades`. */
export function AcoesDaAtividade({
  id,
  resumo,
  data,
  href,
  motivo,
  pendente = false,
  semanaPublicada = false,
}: {
  readonly id: string;
  /** *«Palestra de 12/05/2026»* — o nome acessível de cada botão termina nele. */
  readonly resumo: string;
  /** A data do lançamento, já legível (*12/05/2026*): entra na frase da confirmação. */
  readonly data: string;
  /** O DSA da turma na semana do lançamento; ausente na atividade de todas as turmas. */
  readonly href?: string;
  /** Por que nada está disponível (a turma arquivada, a atividade de todas as turmas); ausente, as ações valem. */
  readonly motivo?: MotivoDaLinha;
  /** A desativação já foi pedida como rascunho e espera o *Salvar a semana*. */
  readonly pendente?: boolean;
  /**
   * Bloco 22 (spec 038, TC-032): a semana do lançamento está publicada e fora de alteração — o servidor recusaria o
   * pedido; o *Desativar* fica indisponível com o caminho (o *Editar* da linha abre o DSA da semana).
   */
  readonly semanaPublicada?: boolean;
}) {
  const contexto = React.useContext(ContextoDasAcoes);
  /*
   * A global (sem DSA de turma) nunca ganha o diálogo de rascunho, mesmo se quem chama não mandar o motivo: a exclusão
   * dela vale NA HORA, para todas as turmas (D-14 da spec 024), e a confirmação daqui diria o contrário.
   */
  const fraseDoMotivo =
    motivo !== undefined
      ? FRASE_DO_MOTIVO[motivo]
      : href === undefined
        ? FRASE_DO_MOTIVO.global
        : null;
  const motivoDoDesativar =
    fraseDoMotivo ?? (pendente ? JA_PEDIDA : semanaPublicada ? SEMANA_PUBLICADA : null);

  return (
    <div className="flex items-center gap-1" data-slot="acoes-da-atividade">
      <BotaoDeIconeDeLinha
        acao="editar"
        rotulo={`Editar no DSA: ${resumo}`}
        variante="fantasma"
        indisponivel={fraseDoMotivo}
        {...(fraseDoMotivo === null && href !== undefined ? { href } : {})}
      />
      <BotaoDeIconeDeLinha
        acao="desativar"
        rotulo={`Desativar: ${resumo}`}
        variante="fantasma"
        indisponivel={motivoDoDesativar}
        ocupado={contexto?.emCurso === id}
        rotuloOcupado="Pedindo…"
        onClick={(e) => contexto?.pedirDesativacao({ id, resumo, data }, e.currentTarget)}
      />
      <BotaoDeIconeDeLinha
        acao="excluir"
        rotulo={`Excluir: ${resumo}`}
        variante="fantasma"
        indisponivel={EXCLUIR_INDISPONIVEL}
      />
    </div>
  );
}
