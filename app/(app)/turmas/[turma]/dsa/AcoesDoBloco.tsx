/**
 * O CARTÃO ÚNICO de um lançamento já na grade — editar tudo de uma vez, e excluir (`RF-DSA-07`,
 * `FR-029` a `FR-032`, `RNF-USA-03`, `Q-1`, `Q-12` · spec 013; ajustes 1 e 2 do PR #40).
 *
 * > *"UM CARTÃO SÓ. Clicar no cartão de um lançamento abre UM diálogo onde se edita tudo de uma vez:
 * > dia, tempo inicial, quantos tempos, disciplina/UE, tópico, quem ministra, técnica, local. (…) Um
 * > só botão Gravar, uma só Server Action. Excluir continua no mesmo diálogo, com confirmação."*
 * > — Bernardo Villas Boas, 08/10/2026
 *
 * ⚠️ **TODO CAMPO NASCE COM O VALOR GRAVADO NAQUELE LANÇAMENTO, NUNCA COM O DO CADASTRO** (ajuste 2).
 * O pré-preenchimento é só do lançamento NOVO (`FormularioDeLancamento`). Os valores vêm de
 * `fato.gravado`, cru — e não dos campos de exibição, que na avaliação mostram o tipo no lugar do
 * tópico vazio e o fiscal antes do responsável: reabrir com eles e gravar reescrevia o lançamento.
 *
 * ⚠️ **O GRAVAR MANDA SÓ O QUE MUDOU.** Campo que a pessoa não tocou não viaja, e por isso não pode
 * ser reescrito por engano — é a mesma distinção `undefined`/`null` da Server Action.
 *
 * ⚠️ **NA ATIVIDADE, O INSTRUTOR DO CADASTRO OU O «OUTRO RESPONSÁVEL (NOME LIVRE)»** (`RN-RESP-1`, emenda de
 * 15/10/2026): os dois são exclusivos (`ativ_responsavel_exclusivo`), e trocar um pelo outro manda os dois campos —
 * o novo e o antigo apagado. A Server Action zera o outro lado de qualquer jeito.
 *
 * ⚠️ **A SESSÃO DE APLICAÇÃO (`RN-AV-12`, 16/10/2026) MOVE, CRESCE E SE EXCLUI SOZINHA**: o cartão dela tem dia,
 * tempo, quantos tempos e local — sem quem ministra, porque quem aplica e quem fiscaliza são os da prova —, e excluir
 * inativa SÓ a sessão; a prova continua. E na AVALIAÇÃO sem item do currículo, o «Instrumento» (A2), opcional.
 *
 * ⚠️ **FOLHA DE CLIENTE, DECLARADA.** As ações chegam por propriedade (Princípio XI); quem decide é a
 * Server Action (`atualizar`), e quem impõe é o banco.
 *
 * ⚠️ **AS AÇÕES SÃO ÍCONES, JUNTOS NO CANTO INFERIOR ESQUERDO** (Bloco 15, spec 030, `FR-006`; emenda a D-3 da spec 022
 *    só para este cartão): *"os botões do cartão (editar, mover, excluir etc.) viram só ícones, sem texto, juntos no
 *    canto inferior esquerdo, com dica só do verbo. Nome da disciplina e instrutor continuam legíveis"* — Bernardo Villas
 *    Boas, 29/10/2026. *Salvar* grava a edição e o movimento; *Cancelar* fecha sem gravar (e vira *Fechar* depois de
 *    gravar com aviso — o *Entendi* saiu); *Excluir* abre a confirmação, que continua escrita (RT-1). O título diz a
 *    disciplina **por extenso** e **quem ministra**, quebrando a linha, sem cortar (D-13).
 *
 * ⚠️ **BLOCO 18 (spec 033, RA-4)**: na ATIVIDADE de AEC, TAD ou TR, o cartão edita também o **Conta como**, a
 *    **disciplina** que ele pede (opcional na AEC, obrigatória no *TA da disciplina*), o **Cumpre** (AEC prevista ou
 *    APOINST) e a **OM** do responsável de fora — com os valores GRAVADOS (`fato.gravado`), mandando só o que mudou, pela
 *    mesma regra pura do lançamento (`lib/dominio/atividades/lancamento-de-atividade.ts`).
 */
"use client";

import { semQuemMinistra } from "@/lib/dominio/dsa/instrutores-adicionais";
import {
  fraseDaListaDaAula,
  instrutoresDaAula,
  type HabilitacaoAtiva,
} from "@/lib/dominio/dsa/instrutores-da-aula";
import * as React from "react";

import { BotaoDeIcone } from "@/components/ciaara/botao-de-icone";
import { DialogoConfirmacao } from "@/components/ciaara/dialogo-confirmacao";
import { SeletorInstrutor } from "@/components/ciaara/seletor-instrutor";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { EscalaDeAntiguidade } from "@/lib/dominio/antiguidade";
import type { AutoriaDoLancamento } from "@/lib/dominio/dsa/autoria";
import {
  CATEGORIAS_DE_ATIVIDADE,
  contaComoDoBanco,
  type CategoriaDeAtividade,
} from "@/lib/dominio/categoria-pelo-tipo";
import {
  contaComoInicialDoCampo,
  contaComoNaEdicao,
} from "@/lib/dominio/atividades/conta-como-na-edicao";
import {
  aceitaVinculo,
  contaComoParaGravar,
  disciplinaNaAtividade,
  eventoDaOpcao,
  opcaoDoEvento,
  opcaoDoVinculo,
  opcoesDeContaComo,
  opcoesDeVinculo,
  vinculoDaOpcao,
  type OpcoesDaAtividade,
} from "@/lib/dominio/atividades/lancamento-de-atividade";
import type { InstrumentoOferecido } from "@/lib/dominio/dsa/instrumento-da-prova";
import type { DiaDaGrade, ValoresGravados } from "@/lib/dominio/dsa/grade";
import type { OrigemDoFato } from "@/lib/dominio/dsa/posicao-herdada";
import { tituloDoLancamento } from "@/lib/dominio/dsa/rotulos";
import { temposParaEscolher } from "@/lib/dominio/dsa/tempos-do-dia";
import type { InstrutorParaExibir } from "@/lib/dominio/nome-instrutor";
import { regraDoResponsavel } from "@/lib/dominio/responsavel";
import { dataComDiaDaSemana } from "@/lib/formato/data";

import { EscolhaSimples } from "./EscolhaSimples";
import {
  ALERTA_SEM_UNIDADE,
  lugarDaRecusa,
  type DisciplinaOferecida,
  type ResultadoDaAcao,
  type UnidadeOferecida,
} from "./FormularioDeLancamento";
import { AutoriaNoCartao } from "./AutoriaNoCartao";
import { InstrutoresAdicionais } from "./InstrutoresAdicionais";
import { PeDoCartao, Recolhivel } from "./PecasDoCartao";
import { ResponsavelOuNomeLivre } from "./ResponsavelOuNomeLivre";

/** O fato escolhido, como a grade o conhece. */
export type FatoEscolhido = {
  readonly fatoId: string;
  readonly origem: OrigemDoFato;
  readonly data: string;
  readonly taInicial: number | null;
  readonly tempos: number | null;
  readonly disciplina: string | null;
  readonly conteudo: string | null;
  readonly local: string | null;
  readonly tecnica: string | null;
  readonly instrutor: string | null;
  /** `origem_migracao_v1 != null && editado_em == null` — é o que a catraca da `Q-1` lê. */
  readonly herdado: boolean;
  /** `true` quando o fato está na faixa "Sem posição" (`Q-12`). */
  readonly semPosicao: boolean;
  /** O GRAVADO, cru — a fonte de todo campo deste cartão (ajuste 2). */
  readonly gravado: ValoresGravados | undefined;
  /** Bloco 16 (FR-004): o Estudo Individual — sem instrutor nem nome livre no cartão. */
  readonly estudoIndividual?: boolean;
};

export type AcoesDoBlocoProps = {
  readonly fato: FatoEscolhido;
  /** Bloco 22 (spec 038, TC-033): quem lançou e quem alterou — no topo do cartão. */
  readonly autoria?: AutoriaDoLancamento | null;
  readonly autoriaNaoLida?: boolean;
  /** Os dias da semana aberta, com o relógio — o destino possível e os tempos de cada um. */
  readonly diasDaSemana: readonly DiaDaGrade[];
  /** Quantos Tempos de Aula a grade tem. */
  readonly linhas: number;
  readonly unidades: readonly UnidadeOferecida[];
  readonly disciplinas: readonly DisciplinaOferecida[];
  readonly instrutores: readonly InstrutorParaExibir[];
  /** RD-1 (Bloco 11): na aula, a lista de quem ministra é só dos habilitados na disciplina escolhida. */
  readonly habilitacoes?: readonly HabilitacaoAtiva[];
  /**
   * O perfil tem `instrutores.ler`? Decidido no servidor. Sem ele as listas chegam vazias pela RLS, e o vazio diz
   * «o seu perfil não os alcança» — também na aula (FR-006.3 da spec 029).
   */
  readonly podeLerInstrutores: boolean;
  readonly escala: EscalaDeAntiguidade;
  readonly tecnicas: readonly string[];
  /** A2 (16/10/2026): os instrumentos da prova sem item — os ativos, menos a OD. */
  readonly instrumentos?: readonly InstrumentoOferecido[];
  /** RA-4 (Bloco 18): as AEC previstas e APOINST do «Cumpre» — lidas pela página. Ausentes, o cartão não o oferece. */
  readonly opcoesDaAtividade?: OpcoesDaAtividade;
  readonly atualizar: (entrada: unknown) => Promise<ResultadoDaAcao>;
  readonly excluir: (entrada: unknown) => Promise<ResultadoDaAcao>;
  readonly aoFechar: () => void;
};

const texto = (v: string): string | null => (v.trim() === "" ? null : v.trim());

export function AcoesDoBloco({
  autoria = null,
  autoriaNaoLida = false,
  fato,
  diasDaSemana,
  linhas,
  unidades,
  disciplinas,
  instrutores,
  habilitacoes = [],
  podeLerInstrutores,
  escala,
  tecnicas,
  instrumentos = [],
  opcoesDaAtividade,
  atualizar,
  excluir,
  aoFechar,
}: AcoesDoBlocoProps) {
  const g: ValoresGravados = fato.gravado ?? {
    instrutorId: null,
    unidadeEnsinoId: null,
    disciplinaId: null,
    conteudo: fato.conteudo,
    tecnica: fato.tecnica,
    local: fato.local,
    responsavelExterno: null,
  };
  const ehAula = fato.origem === "aula";
  const ehAtividade = fato.origem === "atividade_nao_letiva";
  /* `RN-AV-12`: a 2ª, 3ª… sessão da MESMA prova — sem tópico, técnica nem quem ministra próprios. */
  const ehSessaoDeAplicacao = fato.origem === "sessao_aplicacao";
  /* `RN-RESP-1`: a regra do papel de quem responde. A categoria da atividade não chega ao cartão — vale o comum. */
  const regra = regraDoResponsavel(
    ehAula
      ? { tipo: "aula" }
      : fato.origem === "avaliacao" || ehSessaoDeAplicacao
        ? { tipo: "avaliacao", papel: "aplicador" }
        : { tipo: "atividade", categoria: null },
  );
  const temTopico = fato.origem === "aula" || fato.origem === "avaliacao";
  /* Bloco 16 (FR-004): o Estudo Individual não tem quem ministre — o cartão não pergunta. */
  const temQuemMinistra =
    fato.origem !== "vista_prova" && !ehSessaoDeAplicacao && fato.estudoIndividual !== true;
  /* A2: o instrumento só na AVALIAÇÃO sem item do currículo — com item, é o do item. */
  const temInstrumento =
    fato.origem === "avaliacao" &&
    (g.avaliacaoCurriculoId ?? null) === null &&
    instrumentos.length > 0;

  /* A disciplina gravada: a da UE, quando há UE; senão a da coluna. */
  const disciplinaGravada =
    (g.unidadeEnsinoId === null
      ? null
      : (unidades.find((u) => u.id === g.unidadeEnsinoId)?.disciplinaId ?? null)) ?? g.disciplinaId;

  const [dia, definirDia] = React.useState(fato.data);
  const [ta, definirTa] = React.useState(String(fato.taInicial ?? 1));
  const [tempos, definirTempos] = React.useState(String(fato.tempos ?? 1));
  const [disciplinaId, definirDisciplina] = React.useState(disciplinaGravada ?? "");
  const [unidadeId, definirUnidade] = React.useState(g.unidadeEnsinoId ?? "");
  const [conteudo, definirConteudo] = React.useState(g.conteudo ?? "");
  const [tecnica, definirTecnica] = React.useState(g.tecnica ?? "");
  const [instrutorId, definirInstrutorCru] = React.useState(g.instrutorId ?? "");
  /* RD-9 (Bloco 16): os instrutores adicionais da AULA, como gravados. */
  const [adicionais, definirAdicionais] = React.useState<string[]>([
    ...(g.instrutoresAdicionais ?? []),
  ]);
  /* Quem ministra nunca é também adicional (como no lançamento). */
  function definirInstrutor(id: string): void {
    definirInstrutorCru(id);
    definirAdicionais((atuais) => semQuemMinistra(atuais, id));
  }
  const [nomeLivre, definirNomeLivre] = React.useState(g.responsavelExterno ?? "");
  /*
   * RA-4 (Bloco 18): a classificação do TIPO é o padrão do «Conta como»; o gravado reabre com o que está no banco. A
   * atividade de todas as turmas não tem «TA da disciplina», disciplina nem vínculo.
   */
  const categoriaDoTipo: CategoriaDeAtividade | null = (
    CATEGORIAS_DE_ATIVIDADE as readonly string[]
  ).includes(g.categoriaDoTipo ?? "")
    ? (g.categoriaDoTipo as CategoriaDeAtividade)
    : null;
  const atividadeGlobal = g.global === true;
  /* Bloco 22 (TC-031): o evento do catálogo das APOINST é o terceiro vínculo possível. */
  const vinculoGravado =
    (g.apoinstEventoId ?? null) !== null
      ? opcaoDoEvento(g.apoinstEventoId as string)
      : opcaoDoVinculo(g.atividadePrevistaId ?? null, g.apoinstId ?? null);
  const [contaComo, definirContaComo] = React.useState<string>(
    contaComoInicialDoCampo(g.contaComo),
  );
  const [vinculo, definirVinculo] = React.useState(vinculoGravado);
  const [omDoExterno, definirOmDoExterno] = React.useState(g.responsavelExternoOm ?? "");
  const [local, definirLocal] = React.useState(g.local ?? "");
  const [instrumentoId, definirInstrumento] = React.useState(g.instrumentoId ?? "");
  const [recusa, definirRecusa] = React.useState<string | null>(null);
  /* Spec 040: de quem é a recusa — o recolhido que a causou abre sozinho. */
  const [campoDaRecusa, definirCampoDaRecusa] = React.useState<string | null>(null);
  const [avisos, definirAvisos] = React.useState<readonly { codigo: string; texto: string }[]>([]);
  const [agindo, definirAgindo] = React.useState(false);

  const unidadesDaDisciplina = unidades.filter((u) => u.disciplinaId === disciplinaId);
  /*
   * RD-1 (Bloco 11): na aula, só os habilitados na disciplina escolhida; o gravado que não é habilitado não aparece, e a
   * tela diz — sem mudar quem ministra nem a disciplina, nada se confere (D-4).
   */
  const listaDeQuemMinistra = ehAula
    ? instrutoresDaAula(instrutores, habilitacoes, disciplinaId === "" ? null : disciplinaId)
    : instrutores;
  /*
   * ⚠️ Sem `instrutores.ler` a lista é vazia pela RLS, e o gravado sairia "não habilitado" sem ter sido conferido — o
   *    «não há» onde o motivo é «você não vê» (FR-006.3 da spec 029). A Server Action confere o par de qualquer jeito.
   */
  const gravadoForaDaLista =
    podeLerInstrutores &&
    ehAula &&
    instrutorId !== "" &&
    disciplinaId !== "" &&
    !listaDeQuemMinistra.some((i) => i.id === instrutorId);
  const semUnidade = ehAula && disciplinaId !== "" && unidadeId === "";
  const diaEscolhido = diasDaSemana.find((d) => d.data === dia);

  /* RA-4: o que a atividade pede agora — pela mesma regra pura do lançamento. */
  const contaComoParaMandar =
    categoriaDoTipo === null
      ? null
      : contaComoParaGravar(categoriaDoTipo, contaComoDoBanco(contaComo));
  const opcoesDaClassificacao = ehAtividade
    ? opcoesDeContaComo({ categoriaDoTipo, global: atividadeGlobal })
    : [];
  const disciplinaDaAtividade =
    ehAtividade && categoriaDoTipo !== null
      ? disciplinaNaAtividade({
          categoriaDoTipo,
          contaComo: contaComoParaMandar,
          global: atividadeGlobal,
        })
      : "nenhuma";
  const temVinculo =
    ehAtividade &&
    opcoesDaAtividade !== undefined &&
    aceitaVinculo({ categoriaDoTipo, global: atividadeGlobal });
  const opcoesDoVinculo = (() => {
    const lista = opcoesDeVinculo(
      opcoesDaAtividade?.previstas ?? [],
      opcoesDaAtividade?.apoinst ?? [],
      opcoesDaAtividade?.eventos ?? [],
    );
    /* O vínculo gravado que saiu da lista (desativado) continua escolhível — sem ele o campo reabriria trocado. */
    return vinculoGravado !== "" && !lista.some((o) => o.valor === vinculoGravado)
      ? [{ valor: vinculoGravado, rotulo: "O vínculo gravado (fora da lista ativa)" }, ...lista]
      : lista;
  })();

  async function executar(acao: () => Promise<ResultadoDaAcao>): Promise<void> {
    definirRecusa(null);
    definirCampoDaRecusa(null);
    definirAvisos([]);
    definirAgindo(true);
    const resposta = await acao();
    definirAgindo(false);
    if (!resposta.ok) {
      definirRecusa(resposta.mensagem);
      definirCampoDaRecusa(lugarDaRecusa(resposta.campo));
      return;
    }
    definirAvisos(resposta.avisos);
    /* Sem aviso, o cartão fecha; com aviso, ele fica para a pessoa LER (`RN-DEG-02`). */
    if (resposta.avisos.length === 0) aoFechar();
  }

  /** Só o que mudou em relação ao GRAVADO. */
  function mudancas(): Record<string, unknown> {
    const m: Record<string, unknown> = {};
    if (dia !== fato.data) m["data"] = dia;
    if (Number(ta) !== fato.taInicial) m["taInicial"] = Number(ta);
    if (Number(tempos) !== fato.tempos) m["tempos"] = Number(tempos);
    if (texto(local) !== g.local) m["local"] = texto(local);
    if (ehAula) {
      const novaUe = unidadeId === "" ? null : unidadeId;
      if (novaUe !== g.unidadeEnsinoId) m["unidadeEnsinoId"] = novaUe;
      const novaDisciplina = novaUe === null && disciplinaId !== "" ? disciplinaId : null;
      if (novaUe === null && novaDisciplina !== g.disciplinaId) m["disciplinaId"] = novaDisciplina;
    }
    if (temTopico || fato.origem === "atividade_nao_letiva") {
      if (texto(conteudo) !== g.conteudo) m["conteudo"] = texto(conteudo);
    }
    /* Bloco 16 (FR-003, D-4): a técnica só se edita na AULA; a da avaliação gravada antes fica como está. */
    if (ehAula && texto(tecnica) !== g.tecnica) m["tecnica"] = texto(tecnica);
    /* RD-9: os adicionais, só se mudaram (a ordem gravada é a de antiguidade). */
    if (ehAula && adicionais.join(",") !== (g.instrutoresAdicionais ?? []).join(",")) {
      m["instrutoresAdicionais"] = adicionais;
    }
    if (temInstrumento) {
      const novo = instrumentoId === "" ? null : instrumentoId;
      if (novo !== (g.instrumentoId ?? null)) m["instrumentoId"] = novo;
    }
    if (ehAtividade) {
      /*
       * `RN-RESP-1`: na atividade o responsável é OPCIONAL — «Tirar o instrutor» apaga (`null`), e o nome livre só
       * viaja sem instrutor. Mandar os dois (um novo, o outro apagado) é o que troca um pelo outro sem `23514`.
       */
      const novoInstrutor = instrutorId === "" ? null : instrutorId;
      const novoLivre = novoInstrutor === null ? texto(nomeLivre) : null;
      if (novoInstrutor !== g.instrutorId) m["instrutorId"] = novoInstrutor;
      if (novoLivre !== (g.responsavelExterno ?? null)) m["responsavelExterno"] = novoLivre;
      /*
       * RA-4: a OM anda com o nome de fora. Apagar o nome gravado continua apagando a OM gravada com ele; a OM ESCRITA sem
       * nome vai com o nome nulo, para a ação recusá-la com a frase (TC-022) — antes era descartada calada.
       */
      const omEscrita = novoInstrutor === null ? texto(omDoExterno) : null;
      const omSemNome =
        novoLivre === null && omEscrita !== null && omEscrita !== (g.responsavelExternoOm ?? null);
      const novaOm = novoLivre === null && !omSemNome ? null : omEscrita;
      if (novaOm !== (g.responsavelExternoOm ?? null)) m["responsavelExternoOm"] = novaOm;
      if (omSemNome) m["responsavelExterno"] = null;
      /* RA-4: o «Conta como», a disciplina que ele pede e o vínculo — só o que mudou. */
      if (categoriaDoTipo !== null) {
        /* Só o que a pessoa MEXEU: a escolha gravada igual ao padrão novo do tipo não vira «padrão» em silêncio. */
        const conta = contaComoNaEdicao({
          categoriaDoTipo,
          gravada: g.contaComo,
          campo: contaComo,
        });
        if (conta.mandar) m["contaComo"] = conta.valor;
        const novaDisciplina =
          disciplinaDaAtividade === "nenhuma" || disciplinaId === "" ? null : disciplinaId;
        if (novaDisciplina !== (g.disciplinaId ?? null)) m["disciplinaId"] = novaDisciplina;
      }
      if (temVinculo && vinculo !== vinculoGravado) {
        const novo = vinculoDaOpcao(vinculo);
        if (novo.atividadePrevistaId !== (g.atividadePrevistaId ?? null)) {
          m["atividadePrevistaId"] = novo.atividadePrevistaId;
        }
        if (novo.apoinstId !== (g.apoinstId ?? null)) m["apoinstId"] = novo.apoinstId;
        const novoEvento = eventoDaOpcao(vinculo);
        if (novoEvento !== (g.apoinstEventoId ?? null)) m["apoinstEventoId"] = novoEvento;
      }
    } else if (temQuemMinistra && instrutorId !== "" && instrutorId !== g.instrutorId) {
      /* Quem ministra não se apaga por aqui: vazio é "não mexi". */
      m["instrutorId"] = instrutorId;
    }
    return m;
  }

  /* Spec 029, D-6: o Estudo Individual sem «O que é» se nomeia pelo subtipo, e não «Lançamento». */
  const titulo = tituloDoLancamento(fato);
  /*
   * Bloco 15 (`FR-006.3`): a disciplina POR EXTENSO e quem ministra no título — o cartão da grade abrevia (o *Nome no
   * DSA*, regra do nome longo do Bloco 2); aqui eles saem inteiros, quebrando a linha.
   */
  const disciplinaPorExtenso = disciplinas.find((d) => d.id === disciplinaGravada);
  const comAdicionais = ehAula && listaDeQuemMinistra.length > 0;
  /* Gravado com aviso: o cartão fica aberto para a leitura, e o «Cancelar» já não cancela nada — vira «Fechar». */
  const gravadoComAviso = avisos.length > 0;

  return (
    <section
      data-slot="acoes-do-bloco"
      aria-label={`Lançamento: ${titulo}`}
      className="flex flex-col gap-2"
    >
      <p className="text-sm text-texto break-words" data-slot="bloco-escolhido">
        {/*
          Spec 040 (TC-016): na AULA, o título curto é a própria disciplina abreviada — fica só o extenso. Nos outros tipos ele
          diz O QUE é o lançamento (prova, vista, atividade), e fica.
        */}
        {ehAula && disciplinaPorExtenso ? null : <strong>{titulo}</strong>}
        {disciplinaPorExtenso ? (
          <span
            className={ehAula ? "block font-semibold" : "block"}
            data-slot="disciplina-por-extenso"
          >
            {disciplinaPorExtenso.codigo} — {disciplinaPorExtenso.nome}
          </span>
        ) : null}
        {fato.instrutor ? (
          <span className="block" data-slot="quem-ministra-no-cartao">
            {fato.instrutor}
          </span>
        ) : null}
        {/* O dia e o tempo estão nos campos logo abaixo; só o que os campos não dizem sai aqui. */}
        {fato.semPosicao ? (
          <span className="block text-xs text-texto-suave">
            sem posição: escolha o dia e o início
          </span>
        ) : null}
      </p>
      <AutoriaNoCartao autoria={autoria} naoLida={autoriaNaoLida} />

      <div className="grid grid-cols-2 items-end gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_7rem]">
        <EscolhaSimples
          id="dsa-mover-dia"
          rotulo="Dia"
          valor={dia}
          aoMudar={definirDia}
          opcoes={diasDaSemana.map((d) => ({ valor: d.data, rotulo: dataComDiaDaSemana(d.data) }))}
        />
        <EscolhaSimples
          id="dsa-mover-ta"
          rotulo="Início"
          valor={ta}
          aoMudar={definirTa}
          opcoes={temposParaEscolher(diaEscolhido, Math.max(linhas, 1)).map((t) => ({
            valor: String(t.ta),
            rotulo: t.rotulo,
          }))}
        />
        <div className="flex flex-col gap-1">
          <Label htmlFor="dsa-editar-tempos">Quantos tempos</Label>
          <Input
            id="dsa-editar-tempos"
            type="number"
            min={1}
            max={12}
            value={tempos}
            onChange={(e) => definirTempos(e.target.value)}
            className="tabular-nums"
          />
        </div>
      </div>

      {ehAula ? (
        <>
          {/*
            ⚠️ **DISCIPLINA E UE, COMO NO LANÇAMENTO** (`D-DSA-1`): a UE é opcional; sem ela, o alerta e o
               tópico obrigatório. É também o que satisfaz a catraca da linha histórica sem UE (`Q-1`).
          */}
          <EscolhaSimples
            id="dsa-editar-disciplina"
            rotulo="Disciplina"
            textoVazio="Escolha a disciplina…"
            valor={disciplinaId}
            aoMudar={(v) => {
              definirDisciplina(v);
              definirUnidade("");
            }}
            opcoes={disciplinas.map((d) => ({ valor: d.id, rotulo: `${d.codigo} — ${d.nome}` }))}
          />
          {disciplinaId !== "" ? (
            <EscolhaSimples
              id="dsa-editar-unidade"
              rotulo="Unidade de ensino (opcional)"
              textoVazio="Sem unidade de ensino"
              valor={unidadeId}
              aoMudar={definirUnidade}
              opcoes={unidadesDaDisciplina.map((u) => ({
                valor: u.id,
                rotulo: `UE ${u.numero} — ${u.topico} (${u.lancada}/${u.prevista} TA, restam ${u.restante})`,
              }))}
            />
          ) : null}
          {semUnidade ? (
            <p
              role="status"
              data-slot="alerta-sem-unidade"
              className="rounded-ciaara border-atrasado-borda bg-atrasado-fundo text-atrasado-tinta border px-2 py-1 text-sm"
            >
              {ALERTA_SEM_UNIDADE}
            </p>
          ) : null}
        </>
      ) : null}

      {temTopico ? (
        <>
          <div className="flex flex-col gap-1">
            <Label htmlFor="dsa-editar-conteudo">Tópico{semUnidade ? " (obrigatório)" : ""}</Label>
            <Input
              id="dsa-editar-conteudo"
              value={conteudo}
              onChange={(e) => definirConteudo(e.target.value)}
            />
          </div>
        </>
      ) : null}

      {/* Bloco 16 (FR-003): a técnica de ensino é só da AULA — na linha do local (spec 040). */}
      <div className={ehAula ? "grid gap-2 sm:grid-cols-2" : undefined}>
        {ehAula ? (
          <EscolhaSimples
            id="dsa-editar-tecnica"
            rotulo="Técnica de ensino"
            textoVazio="—"
            valor={tecnica}
            aoMudar={definirTecnica}
            opcoes={tecnicas.map((t) => ({ valor: t, rotulo: t }))}
          />
        ) : null}
        <div className="flex flex-col gap-1">
          <Label htmlFor="dsa-editar-local">Local</Label>
          <Input
            id="dsa-editar-local"
            value={local}
            onChange={(e) => definirLocal(e.target.value)}
          />
        </div>
      </div>

      {temInstrumento ? (
        <EscolhaSimples
          id="dsa-editar-instrumento"
          rotulo="Instrumento (opcional)"
          textoVazio="Sem instrumento"
          valor={instrumentoId}
          aoMudar={definirInstrumento}
          opcoes={instrumentos.map((i) => ({ valor: i.id, rotulo: i.rotulo }))}
        />
      ) : null}

      {ehSessaoDeAplicacao ? (
        <p className="text-texto-suave text-sm" data-slot="responsavel-da-sessao">
          Quem aplica e quem fiscaliza são os da prova: troque-os no lançamento do 1º dia.
        </p>
      ) : null}

      {fato.origem === "atividade_nao_letiva" ? (
        <div className="flex flex-col gap-1">
          <Label htmlFor="dsa-editar-conteudo">O que é</Label>
          <Input
            id="dsa-editar-conteudo"
            value={conteudo}
            onChange={(e) => definirConteudo(e.target.value)}
          />
        </div>
      ) : null}

      {/* RA-4 (Bloco 18): o «Conta como» da atividade de AEC, TAD ou TR — o padrão é o do tipo. */}
      {opcoesDaClassificacao.length > 0 && categoriaDoTipo !== null ? (
        <EscolhaSimples
          id="dsa-editar-conta-como"
          rotulo="Conta como"
          obrigatorio
          valor={contaComoParaMandar ?? categoriaDoTipo}
          aoMudar={(v) => {
            definirContaComo(v);
            const pedida = disciplinaNaAtividade({
              categoriaDoTipo,
              contaComo: contaComoParaGravar(categoriaDoTipo, contaComoDoBanco(v)),
              global: atividadeGlobal,
            });
            if (pedida === "nenhuma") definirDisciplina("");
          }}
          opcoes={opcoesDaClassificacao}
        />
      ) : null}
      {disciplinaDaAtividade !== "nenhuma" ? (
        <EscolhaSimples
          id="dsa-editar-disciplina"
          rotulo={disciplinaDaAtividade === "opcional" ? "Disciplina (opcional)" : "Disciplina"}
          obrigatorio={disciplinaDaAtividade === "obrigatoria"}
          textoVazio={
            disciplinaDaAtividade === "opcional" ? "Sem disciplina" : "Escolha a disciplina…"
          }
          valor={disciplinaId}
          aoMudar={definirDisciplina}
          opcoes={disciplinas.map((d) => ({ valor: d.id, rotulo: `${d.codigo} — ${d.nome}` }))}
        />
      ) : null}
      {temQuemMinistra && ehAula && listaDeQuemMinistra.length === 0 ? (
        /*
         * RD-1 (Bloco 11): a disciplina escolhida não tem habilitado — a frase, no lugar do seletor vazio. ⚠️ Sem
         * `instrutores.ler`, o «você não vê» do seletor único, não "nenhum habilitado" (FR-006.3 da spec 029).
         */
        <div className="flex flex-col gap-1">
          <span className="text-sm font-medium text-texto">Quem ministra</span>
          {podeLerInstrutores ? (
            <p className="text-xs text-atrasado-tinta" data-slot="aula-sem-habilitado">
              {fraseDaListaDaAula(disciplinaId === "" ? null : disciplinaId, listaDeQuemMinistra)}
            </p>
          ) : (
            <SeletorInstrutor
              instrutores={listaDeQuemMinistra}
              escala={escala}
              aoMudar={definirInstrutor}
              rotulo="Quem ministra"
              vazio={{ motivo: "sem-permissao" }}
            />
          )}
        </div>
      ) : temQuemMinistra ? (
        /*
         * ⚠️ Trocar quem ministra passa pelo porteiro da habilitação (`RN-INST-01`, Risco: Alto). Na atividade, o
         *    «outro responsável (nome livre)» aparece porque a regra o aceita (`RN-RESP-1`).
         */
        <ResponsavelOuNomeLivre
          regra={regra}
          instrutores={listaDeQuemMinistra}
          podeLerInstrutores={podeLerInstrutores}
          escala={escala}
          rotuloDoCadastro={
            fato.origem === "avaliacao"
              ? "Responsável pela avaliação"
              : ehAtividade
                ? "Instrutor do cadastro (opcional)"
                : "Quem ministra"
          }
          idDoNomeLivre="dsa-editar-responsavel-externo"
          exemplo="DOEP, CIAARA-30, palestrante…"
          instrutorId={instrutorId}
          aoMudarInstrutor={definirInstrutor}
          nomeLivre={nomeLivre}
          aoMudarNomeLivre={definirNomeLivre}
          slot="responsavel-do-lancamento"
          recolher={{ erro: campoDaRecusa === "responsavel" }}
          /* RA-4 (Bloco 18): na atividade, a OM do responsável de fora. */
          {...(ehAtividade
            ? {
                om: {
                  id: "dsa-editar-responsavel-om",
                  valor: omDoExterno,
                  aoMudar: definirOmDoExterno,
                },
              }
            : {})}
        />
      ) : null}
      {gravadoForaDaLista ? (
        <p className="text-xs text-atrasado-tinta" data-slot="instrutor-nao-habilitado">
          {fato.instrutor ?? "O instrutor gravado"} não está habilitado nesta disciplina: escolha um
          habilitado (a habilitação é feita na ficha do instrutor).
        </p>
      ) : null}

      {/* Spec 040 (item 5): o que quase nenhum lançamento usa, recolhido — com valor GRAVADO, abre sozinho. */}
      {temVinculo || comAdicionais ? (
        <Recolhivel
          rotulo={`Mais opções: ${temVinculo ? "o que cumpre" : "outros instrutores"}`}
          temValor={(temVinculo && vinculo !== "") || (comAdicionais && adicionais.length > 0)}
          temErro={campoDaRecusa === "vinculo" || campoDaRecusa === "opcoes"}
          slot="mais-opcoes"
        >
          {temVinculo ? (
            <EscolhaSimples
              id="dsa-editar-vinculo"
              rotulo="Cumpre (opcional)"
              textoVazio="Não cumpre atividade prevista (avulsa)"
              valor={vinculo}
              aoMudar={definirVinculo}
              {...(opcoesDaAtividade?.avisoDoVinculo
                ? { ajuda: opcoesDaAtividade.avisoDoVinculo }
                : {})}
              opcoes={opcoesDoVinculo}
            />
          ) : null}

          {/* RD-9 (Bloco 16): os instrutores adicionais da AULA, habilitados na disciplina escolhida. */}
          {comAdicionais ? (
            <InstrutoresAdicionais
              id="dsa-editar-instrutores-adicionais"
              listaDaAula={listaDeQuemMinistra}
              quemMinistra={instrutorId}
              escolhidos={adicionais}
              aoMudar={definirAdicionais}
              escala={escala}
              podeLerInstrutores={podeLerInstrutores}
            />
          ) : null}
        </Recolhivel>
      ) : null}

      {/*
        Bloco 15 (`FR-006`): as ações do cartão, SÓ ÍCONES, JUNTAS NO CANTO INFERIOR ESQUERDO — a dica é o verbo, e o nome
        acessível, o rótulo inteiro. Era o rodapé escrito *Gravar · Cancelar … Excluir* (D-3 da spec 022).
      */}
      <PeDoCartao
        rotulo="Ações do lançamento"
        slot="acoes-do-cartao"
        mensagens={
          <>
            {recusa ? (
              <p role="alert" className="text-conflito-tinta text-sm" data-slot="recusa-da-acao">
                {recusa}
              </p>
            ) : null}

            {avisos.length > 0 ? (
              <div role="status" data-slot="avisos-da-acao" className="flex flex-col gap-1">
                <p className="text-sm font-medium text-atrasado-tinta">
                  Gravado, com {avisos.length} aviso(s):
                </p>
                <ul className="list-disc pl-5 text-sm text-atrasado-tinta">
                  {avisos.map((a) => (
                    <li key={a.codigo}>{a.texto}</li>
                  ))}
                </ul>
              </div>
            ) : null}
          </>
        }
      >
        <BotaoDeIcone
          acao="salvar"
          rotulo="Gravar o lançamento"
          variante="padrao"
          ocupado={agindo}
          data-slot="gravar-edicao"
          onClick={() =>
            void executar(() =>
              atualizar({ fatoId: fato.fatoId, origem: fato.origem, ...mudancas() }),
            )
          }
        />
        <BotaoDeIcone
          acao={gravadoComAviso ? "fechar" : "cancelar"}
          rotulo={gravadoComAviso ? "Fechar o lançamento" : "Cancelar a edição"}
          data-slot="fechar-cartao"
          onClick={aoFechar}
        />
        <DialogoConfirmacao
          titulo="Excluir este lançamento?"
          /*
           * ⚠️ **A CONSEQUÊNCIA DIZ A VERDADE, e a verdade é que a exclusão é LÓGICA** (regra 4).
           */
          consequencia={
            fato.origem === "vista_prova"
              ? "A segunda data (a vista de prova) sai do DSA. A avaliação em si continua lançada — elas são o mesmo fato."
              : ehSessaoDeAplicacao
                ? "Só este dia de aplicação sai da grade, do DSA impresso e da carga horária. A prova continua lançada, com os outros dias. Ele não é apagado do banco: fica inativo, e pode voltar."
                : fato.origem === "avaliacao"
                  ? "A prova sai da grade, do DSA impresso e da carga horária. Se ela tiver outros dias de aplicação, todos saem junto. Nada é apagado do banco: fica inativo, e pode voltar."
                  : "O lançamento sai da grade e do DSA impresso, e deixa de contar na carga horária. Ele não é apagado do banco: fica inativo, e pode voltar."
          }
          rotuloConfirmar="Excluir"
          aoConfirmar={() =>
            void executar(() => excluir({ fatoId: fato.fatoId, origem: fato.origem }))
          }
        >
          <BotaoDeIcone acao="excluir" rotulo="Excluir o lançamento" data-slot="excluir-bloco" />
        </DialogoConfirmacao>
      </PeDoCartao>
    </section>
  );
}
