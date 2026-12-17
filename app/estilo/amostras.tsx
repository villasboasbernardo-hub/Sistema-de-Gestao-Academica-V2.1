/**
 * As amostras interativas da vitrine (`FR-027`, `SC-001`).
 *
 * ⚠️ ELAS VIVEM AQUI, E NÃO EM `page.tsx`, POR CAUSA DA FRONTEIRA. Metade dos componentes desta
 * fatia tem estado — filtro escolhido, instrutor selecionado, posição do teclado — e mostrar isso
 * exige `"use client"`. Escrevê-lo em `page.tsx` contaminaria a página inteira, inclusive a leitura
 * do ponto único, que é feita no servidor. Marcador de cliente **só em folha**, e esta é a folha.
 *
 * ⚠️ A VITRINE NÃO É ENFEITE: ela é a única prova executável de que um componente existe. O teste
 * de `tests/e2e/vitrine.spec.ts` exige que TODO componente de `components/ciaara/` e
 * `components/graficos/` apareça aqui — componente sem amostra é componente que ninguém nota
 * quando quebra.
 */
"use client";

import * as React from "react";

import { AlertaConformidade } from "@/components/ciaara/alerta-conformidade";
import { AvisosRecolhiveis } from "@/components/ciaara/avisos-recolhiveis";
import { BadgeStatus } from "@/components/ciaara/badge-status";
import { BarraDeAcoes } from "@/components/ciaara/barra-de-acoes";
import { BotaoDeIcone, ICONE_DA_ACAO, type AcaoDeIcone } from "@/components/ciaara/botao-de-icone";
import { DialogoDeFormulario } from "@/components/ciaara/dialogo-de-formulario";
import { CampoDeSenha } from "@/components/ciaara/campo-de-senha";
import { BotaoLimparFiltros } from "@/components/ciaara/botao-limpar-filtros";
import { BadgeTeto, type Teto } from "@/components/ciaara/badge-teto";
import { CampoObrigatorio, propsDoControle } from "@/components/ciaara/campo-obrigatorio";
import { BarraDeProgresso } from "@/components/ciaara/barra-de-progresso";
import { CardKpi } from "@/components/ciaara/card-kpi";
import { Medidor } from "@/components/ciaara/medidor";
import { EmBreve } from "@/components/ciaara/em-breve";
import { AvisoDoCurriculoEmUso } from "@/components/ciaara/aviso-do-curriculo-em-uso";
import { Carrossel } from "@/components/ciaara/carrossel";
import { DialogoConfirmacao } from "@/components/ciaara/dialogo-confirmacao";
import { ExclusaoPermanente } from "@/components/ciaara/exclusao-permanente";
import {
  ConteudoDePainel,
  GatilhoDePainel,
  ProvedorDePaineis,
} from "@/components/ciaara/paineis-da-pagina";
import { SeletorDeAnoSemBusca } from "@/components/ciaara/seletor-de-ano";
import { hojeNaCiaara } from "@/lib/formato/ano-corrente";
import { usePedidoDeJustificativa } from "@/components/ciaara/pedido-de-justificativa";
import { EstadoVazio } from "@/components/ciaara/EstadoVazio";
import { EsqueletoTabela } from "@/components/ciaara/esqueleto-tabela";
import {
  FiltroAvancado,
  type CampoDeFiltro,
  type EstadoDeFiltro,
} from "@/components/ciaara/filtro-avancado";
import { NomeInstrutor } from "@/components/ciaara/nome-instrutor";
import { SeletorInstrutor } from "@/components/ciaara/seletor-instrutor";
import { SeletorTurma } from "@/components/ciaara/seletor-turma";
import {
  TabelaDensa,
  type Coluna,
  type Densidade,
  type Ordem,
} from "@/components/ciaara/tabela-densa";
import { GradeAlocacao } from "@/components/ciaara/grade-alocacao";
import { GradeDsa } from "@/components/ciaara/grade-dsa";
import { montarSemana } from "@/lib/dominio/dsa/grade";
import { gradeDoPapel } from "@/lib/dominio/dsa/grade-do-papel";
import { relogioDoRegime } from "@/lib/dominio/dsa/horario-do-bloco";
import { documentoImpresso } from "@/lib/dominio/dsa/impressao";
import { vazioDaListaDeInstrutores } from "@/lib/dominio/dsa/instrutores-da-aula";
import { GraficoBarras } from "@/components/graficos/grafico-barras";
import { GraficoLinha } from "@/components/graficos/grafico-linha";
import { GraficoPizza } from "@/components/graficos/grafico-pizza";
import type { Serie } from "@/components/graficos/tipos";
import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { EscalaDeAntiguidade } from "@/lib/dominio/antiguidade";
import type { InstrutorParaExibir } from "@/lib/dominio/nome-instrutor";
import { STATUS } from "@/lib/design/vocabulario";
import { filtrosForaDoPadrao } from "@/lib/navegacao/filtros-fora-do-padrao";
import { useParametro } from "@/lib/navegacao/usar-parametro";

/**
 * ⚠️ OS CAMPOS DE EXEMPLO NÃO FALAM DE INSTRUTOR, e a escolha é deliberada: o `FiltroAvancado` é
 * genérico, e uma amostra que o exercitasse com vocabulário de instrutor esconderia justamente a
 * propriedade que o `FR-007` cobra. Aqui ele filtra fruta.
 *
 * ⚠️ E AS CHAVES MUDARAM EM 11/09/2026, POR UM DEFEITO QUE A SEGUNDA AMOSTRA REVELOU. Elas eram
 * `categoria`, `etiquetas` e `busca` — **os mesmos nomes dos parâmetros do contrato**. Com as duas
 * amostras na mesma página, o componente montava `id="filtro-busca"` duas vezes: identificador
 * repetido no documento, e todo `<label for>` apontando para o primeiro. A tela pareceria certa e o
 * rótulo do segundo campo comandaria o campo errado — defeito de acessibilidade que nenhum tipo vê.
 */
const CAMPOS_DE_EXEMPLO: readonly CampoDeFiltro[] = [
  {
    chave: "variedade",
    rotulo: "Variedade",
    tipo: "escolha",
    opcoes: [
      { valor: "a", rotulo: "Variedade A", contagem: 12 },
      { valor: "b", rotulo: "Variedade B", contagem: 7 },
    ],
  },
  {
    chave: "marcas",
    rotulo: "Marcas",
    tipo: "escolha-multipla",
    opcoes: [
      { valor: "x", rotulo: "Marca X", contagem: 4 },
      { valor: "y", rotulo: "Marca Y", contagem: 9 },
      { valor: "z", rotulo: "Marca Z", contagem: 0 },
    ],
  },
  { chave: "procura", rotulo: "Procurar fruta", tipo: "texto" },
  { chave: "colheita", rotulo: "Período", tipo: "intervalo" },
];

export function AmostraIndicadores() {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <CardKpi rotulo="Turmas ativas" valor={29} />
      <CardKpi rotulo="Carga horária total" valor="1.284" unidade="h" />
      <CardKpi
        rotulo="Aulas executadas"
        valor="87%"
        variacao={{ texto: "+4 p.p. no mês", favoravel: true }}
      />
      <CardKpi
        rotulo="Lançamentos atrasados"
        valor={13}
        variacao={{ texto: "+3 na semana", favoravel: false }}
      />
      {/* Bloco 17 (RT-7): o cartão compacto da ficha da turma, e o tingido na cor da situação. */}
      <CardKpi
        compacto
        rotulo="CH restante"
        valor="647 TA"
        dica="prevista − executada"
        explicacao="prevista − executada"
      />
      <CardKpi compacto tom="executado" rotulo="Situação" valor="Ativa" />
      <CardKpi compacto tom="atrasado" rotulo="Saldo de CH" valor="-24 TA" />
      {/* Blocos 16 e 17: a aba que ainda não tem conteúdo. */}
      <EmBreve slot="amostra-em-breve" />
      {/* Spec 035 (terceira emenda, D-E22): o alerta de *Editar curso* — currículo seguido por turma com lançamento. */}
      <AvisoDoCurriculoEmUso
        turmas={[
          { id: "amostra-1", codigo: "C-Ap-HN 2027" },
          { id: "amostra-2", codigo: "CAHO 2027" },
        ]}
      />
    </div>
  );
}

/**
 * ⚠️ **A AMOSTRA NÃO É ENFEITE: ela é EXIGIDA.** `fronteira-componentes` cobra que todo componente de
 * `components/ciaara/` seja alcançável por import a partir da vitrine — um componente que ninguém vê
 * é um componente cujo desenho ninguém confere, e esta pasta é o vocabulário visual do sistema.
 *
 * ⚠️ **OS QUATRO CASOS SÃO OS QUE A FICHA DA TURMA PRODUZ**, inclusive os dois que surpreendem: a
 * turma que **passou de 100%** (a faixa para na caixa, o número não) e a que **não tem percentual**
 * (curso por competências — a barra não desenha nada, e quem chama diz a frase).
 */
export function AmostraMedidor() {
  return (
    <div className="flex flex-wrap items-center gap-4">
      <Medidor valor={10} rotuloAcessivel="Progresso da turma" />
      <Medidor valor={62} marcador={90} rotuloAcessivel="AEC em relação ao máximo" />
      <Medidor valor={120} tom="atrasado" rotuloAcessivel="TAD acima do máximo" />
      <div className="w-56">
        <CardKpi
          compacto
          rotulo="Avaliações"
          valor="1 de 2"
          grafico={<Medidor valor={50} rotuloAcessivel="Avaliações aplicadas" />}
        />
      </div>
    </div>
  );
}

export function AmostraBarraDeProgresso() {
  return (
    <div className="flex max-w-md flex-col gap-3">
      <BarraDeProgresso valor={70} rotuloAcessivel="Carga executada da turma" />
      <BarraDeProgresso valor={35} rotuloAcessivel="Carga executada da turma" tom="atrasado" />
      <BarraDeProgresso valor={120} rotuloAcessivel="Carga executada acima do previsto" />
      <BarraDeProgresso valor={null} rotuloAcessivel="Sem carga curricular lançada" />
    </div>
  );
}

/**
 * Spec 021 (Bloco 6, RC-6): o pedido de justificativa da correção do currículo em uso. A "gravação" da amostra responde
 * como o banco: sem justificativa, pede; com ela, grava — e a frase mostra o que chegou.
 */
export function AmostraPedidoDeJustificativa() {
  const { executar, dialogo } = usePedidoDeJustificativa();
  const [resultado, definirResultado] = React.useState("Nada gravado ainda.");
  async function gravar() {
    const r = await executar(async (justificativa) =>
      justificativa
        ? { ok: true as const, texto: `Gravado, com a justificativa: «${justificativa}».` }
        : {
            ok: false as const,
            pedeJustificativa: true as const,
            texto: "Recusado: falta a justificativa.",
          },
    );
    definirResultado(r.texto);
  }
  return (
    <div className="flex flex-wrap items-center gap-3">
      {dialogo}
      <Button type="button" size="sm" onClick={() => void gravar()}>
        Corrigir a CH (amostra)
      </Button>
      <p role="status" className="text-texto text-sm">
        {resultado}
      </p>
    </div>
  );
}

/**
 * Spec 019 (Bloco 4): o carrossel do Início — passa sozinho, pausa ao apontar e ao focar, anda por ← e →. E, desde o
 * Bloco 15 (spec 030, `FR-001`), o clique num item abre a **tela cheia**, com as setas e o *Sair da tela cheia*.
 */
export function AmostraCarrossel() {
  return (
    <Carrossel
      rotulo="Amostra de carrossel"
      intervaloMs={6000}
      largura="cartao"
      telaCheia={{ nomes: [1, 2, 3, 4, 5].map((n) => `Cartão ${n}`) }}
      itens={[1, 2, 3, 4, 5].map((n) => (
        <div key={n} className="border-borda bg-superficie rounded-ciaara border p-3 text-sm">
          Cartão {n}
        </div>
      ))}
    />
  );
}

export function AmostraEmblemasDeStatus() {
  return (
    <div className="flex flex-wrap gap-2">
      {STATUS.map((s) => (
        <BadgeStatus key={s} tom={s} rotulo={s} />
      ))}
    </div>
  );
}

export function AmostraCampo() {
  return (
    <div className="flex max-w-sm flex-col gap-3">
      <div className="flex flex-col gap-1">
        <CampoObrigatorio para="amostra-nome" rotulo="Nome do curso" obrigatorio />
        <Input {...propsDoControle("amostra-nome", true)} placeholder="C-Ap-HN" />
      </div>
      <div className="flex flex-col gap-1">
        <CampoObrigatorio para="amostra-obs" rotulo="Observação" />
        <Input {...propsDoControle("amostra-obs", false)} placeholder="opcional" />
      </div>
    </div>
  );
}

export function AmostraEsqueleto() {
  return <EsqueletoTabela linhas={4} colunas={5} />;
}

export function AmostraEstadoVazio() {
  return (
    <div className="grid gap-3 md:grid-cols-2">
      <EstadoVazio motivo="sem-dado" />
      <EstadoVazio motivo="sem-permissao" acao={<Button size="sm">Solicitar acesso</Button>} />
    </div>
  );
}

/**
 * Os painéis da página — **Filtros** e **Estatísticas** como ícones na barra (RT-4 do Bloco 10, spec 025): nascem
 * recolhidos, são independentes, e abrir não mexe na URL. O número no ícone de filtros é quantos estão ativos.
 */
export function AmostraPaineisDaPagina() {
  return (
    <ProvedorDePaineis>
      <div className="flex flex-col gap-3">
        <BarraDeAcoes rotulo="Ações da amostra de painéis">
          <GatilhoDePainel painel="filtros" contagem={2} />
          <GatilhoDePainel painel="estatisticas" />
        </BarraDeAcoes>
        <ConteudoDePainel painel="filtros">
          <p className="text-texto-suave text-sm">Os campos de filtro da tela moram aqui.</p>
        </ConteudoDePainel>
        <ConteudoDePainel painel="estatisticas">
          <div className="grid auto-rows-fr gap-3 sm:grid-cols-3">
            <CardKpi rotulo="Total de cursos e estágios do CIAARA-11" valor={13} />
            <CardKpi rotulo="Cursos regulares" valor={5} />
            <CardKpi rotulo="Estágios de qualificação" valor={8} />
          </div>
        </ConteudoDePainel>
      </div>
    </ProvedorDePaineis>
  );
}

/**
 * Os cartões de indicadores juntos, do mesmo tamanho (RT-7): o detalhe vai DENTRO do cartão, a ação no canto, e o
 * cartão inteiro pode levar a outro lugar.
 */
export function AmostraCartoesJuntos() {
  return (
    <div className="grid auto-rows-fr gap-3 sm:grid-cols-3">
      <CardKpi rotulo="CH prevista" valor={1165} unidade="TA" />
      <CardKpi
        rotulo="AEC"
        valor={12}
        unidade="TA"
        detalhe="12 de 40 previstos (30 %)"
        acao={<BotaoDeIcone acao="editar" rotulo="Editar o previsto de AEC" variante="fantasma" />}
      />
      <CardKpi
        rotulo="Avaliações"
        valor="3 de 9"
        detalhe="aplicadas"
        href="/estilo#cartoes-juntos"
      />
    </div>
  );
}

/**
 * O seletor de ano (RT-6): qualquer ano de 2020 ao de hoje + 10, o de hoje por padrão. ⚠️ Na vitrine ele não lê
 * cookie: escolher um ano aqui grava a escolha como em qualquer tela.
 */
export function AmostraSeletorDeAno() {
  const vigente = Number(hojeNaCiaara().slice(0, 4));
  return <SeletorDeAnoSemBusca ano={vigente} vigente={vigente} origem="hoje" />;
}

/**
 * A exclusão permanente (RT-2 e D-COR-6): com registro, o ícone desabilitado com a dica; sem, o alerta e o código
 * digitado. ⚠️ A ação da amostra não exclui nada: ela sempre recusa, para mostrar onde a recusa aparece.
 */
export function AmostraExclusaoPermanente() {
  return (
    <BarraDeAcoes rotulo="Ações da amostra de exclusão">
      <ExclusaoPermanente
        id="00000000-0000-4000-8000-000000000001"
        codigo="AMOSTRA-1"
        nomeDoCodigo="o código da amostra"
        rotulo="Excluir a amostra com registro"
        titulo="Excluir a amostra permanentemente?"
        consequencia="A amostra sai do sistema."
        estado={{
          liberada: false,
          dica: "tem registros: use Arquivar",
          detalhe: "Tem aula lançada.",
        }}
        excluir={async () => ({ ok: false, erro: "Amostra: nada foi excluído." })}
        slot="excluir-amostra-com-registro"
      />
      <ExclusaoPermanente
        id="00000000-0000-4000-8000-000000000002"
        codigo="AMOSTRA-2"
        nomeDoCodigo="o código da amostra"
        rotulo="Excluir a amostra sem registro"
        titulo="Excluir a amostra permanentemente?"
        consequencia="A amostra sai do sistema."
        estado={{ liberada: true, dica: null, detalhe: null }}
        excluir={async () => ({ ok: false, erro: "Amostra: nada foi excluído." })}
        slot="excluir-amostra-sem-registro"
      />
    </BarraDeAcoes>
  );
}

/**
 * O quadro recolhível — **as contagens ficam, a lista some** (`FR-027` e `RNF-USA-04` da spec 006).
 *
 * ⚠️ A AMOSTRA MOSTRA AS DUAS METADES DE PROPÓSITO. Uma amostra que só abrisse e fechasse passaria
 * também numa implementação que recolhesse as contagens junto — que é justamente a que o
 * `RNF-USA-04` proíbe, porque tira o aviso da tela.
 */
export function AmostraAvisosRecolhiveis() {
  return (
    <AvisosRecolhiveis
      contagens={
        <ul className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <li className="text-texto">
            Sem duração em semanas: <strong>12</strong>
          </li>
          <li className="text-texto">
            Sem propósito: <strong>10</strong>
          </li>
          <li className="text-texto">
            Total: <strong>22</strong> avisos
          </li>
        </ul>
      }
    >
      <ul className="flex flex-col gap-1">
        <li className="text-texto">Sem duração em semanas: C-Ap-HN, C-Ap-FR, C-Esp-ALH</li>
        <li className="text-texto">Sem propósito: C-Exp-BATI, C-ApA-OcOp-PR-SP</li>
      </ul>
    </AvisosRecolhiveis>
  );
}

/**
 * "Limpar filtros" — **padrão de toda tela que filtra** (decisão de 23/09/2026).
 *
 * ⚠️ A AMOSTRA MOSTRA OS DOIS ESTADOS DE PROPÓSITO. Uma amostra que só mostrasse o botão aceso
 * passaria também numa implementação que o deixasse sempre visível — que é justamente o que ele não
 * pode fazer: botão de limpar numa tela sem filtro não faz nada, e ensina a ignorá-lo.
 */
export function AmostraBotaoLimparFiltros() {
  const [comFiltro, definirComFiltro] = React.useState(true);
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-3">
        <Button size="sm" variant="outline" onClick={() => definirComFiltro((v) => !v)}>
          {comFiltro ? "Simular tela sem filtro" : "Simular tela com filtro"}
        </Button>
        <span className="text-texto-suave text-sm">
          {comFiltro ? "Há filtro aplicado — o botão aparece." : "Sem filtro — o botão não existe."}
        </span>
      </div>
      <BotaoLimparFiltros haFiltroAtivo={comFiltro} aoLimpar={() => definirComFiltro(false)} />
    </div>
  );
}

/**
 * A barra de ações de uma ficha — os verbos da página numa linha, do mesmo tamanho (spec 016, 1.6 e
 * 1.10). ⚠️ Nenhum nome CONTÉM *"Desativar"*: a amostra do diálogo de confirmação abre pelo botão com
 * esse nome, e o Playwright casa nome de papel por **trecho** — *"Desativar cadastro"* tornaria a busca
 * ambígua.
 */
export function AmostraBarraDeAcoes() {
  // Spec 022 (Bloco 7, FR-001): a barra alinha à direita, e os verbos padrão são ícones com dica e nome acessível.
  return (
    <BarraDeAcoes rotulo="Ações da amostra">
      <BotaoDeIcone acao="editar" rotulo="Editar cadastro" />
      <BotaoDeIcone acao="excluir" rotulo="Excluir cadastro" variante="destrutivo" />
      <BotaoDeIcone acao="novo" rotulo="Nova turma" variante="padrao" />
    </BarraDeAcoes>
  );
}

/**
 * O vocabulário fechado dos botões de ícone (spec 022, FR-001): um verbo, um desenho. ⚠️ Nenhum nome CONTÉM
 * *"Desativar"* nem *"Editar"*: as outras amostras abrem por esses nomes, e o Playwright casa por trecho.
 */
export function AmostraBotoesDeIcone() {
  return (
    <ul className="flex flex-wrap gap-2" data-slot="vocabulario-de-icones">
      {(Object.keys(ICONE_DA_ACAO) as AcaoDeIcone[]).map((acao) => (
        <li key={acao}>
          <BotaoDeIcone acao={acao} rotulo={`Ícone de ${acao.replaceAll("-", " ")}`} />
        </li>
      ))}
    </ul>
  );
}

/** O diálogo de um formulário curto (spec 022, FR-002): abre pelo ícone, grava e fecha; o rodapé com texto (D-3). */
export function AmostraDialogoDeFormulario() {
  const [nome, definirNome] = React.useState("Regime A");
  return (
    <div className="flex items-center gap-3">
      <DialogoDeFormulario
        titulo="Renomear a amostra"
        gatilho={<BotaoDeIcone acao="editar" rotulo="Renomear a amostra" />}
      >
        {(fechar) => (
          <form
            className="flex flex-col gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              definirNome(String(new FormData(e.currentTarget).get("nome") ?? ""));
              fechar();
            }}
          >
            <div className="flex flex-col gap-1">
              <Label htmlFor="amostra-dialogo-nome">Nome</Label>
              <Input id="amostra-dialogo-nome" name="nome" defaultValue={nome} />
            </div>
            {/* D-3 da spec 022: o rodapé do diálogo continua com texto. */}
            <DialogFooter>
              <Button type="button" variant="ghost" size="sm" onClick={fechar}>
                Cancelar
              </Button>
              <Button type="submit" size="sm">
                Salvar
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogoDeFormulario>
      <span className="text-texto-suave text-sm" data-slot="nome-da-amostra">
        {nome}
      </span>
    </div>
  );
}

/** O campo de senha com o olho (spec 016, 1.3) — o botão alterna o campo entre oculto e visível. */
export function AmostraCampoDeSenha() {
  return (
    <div className="flex max-w-xs flex-col gap-1">
      <Label htmlFor="amostra-senha">Senha</Label>
      <CampoDeSenha id="amostra-senha" name="amostra-senha" autoComplete="off" />
    </div>
  );
}

export function AmostraDialogoConfirmacao() {
  const [feito, definirFeito] = React.useState(false);
  return (
    <div className="flex items-center gap-3">
      <DialogoConfirmacao
        titulo="Desativar este instrutor?"
        consequencia="Ele deixa de aparecer nas listagens e nas próximas LIQ. Nada é apagado: a desativação é reversível."
        rotuloConfirmar="Desativar"
        aoConfirmar={() => definirFeito(true)}
      >
        <BotaoDeIcone acao="desativar" rotulo="Desativar" variante="destrutivo" />
      </DialogoConfirmacao>
      <span className="text-texto-suave text-sm">
        {feito ? "Confirmado nesta amostra." : "Nada foi feito ainda."}
      </span>
    </div>
  );
}

export function AmostraFiltroAvancado() {
  /*
   * ⚠️ A AMOSTRA NASCE COM UMA ESCOLHA, e o número do botão é contado AQUI (spec 016, item 1.4): o
   *    componente recebe o número pronto, e numa tela de verdade quem conta é `filtrosForaDoPadrao`,
   *    pelo contrato. A escolha inicial é o que põe o número à vista na vitrine.
   */
  const [estado, definirEstado] = React.useState<EstadoDeFiltro>({ variedade: ["a"] });
  const ativos = Object.values(estado).filter((v) => v.some((x) => x !== "")).length;
  return (
    <div className="flex flex-col gap-2">
      <FiltroAvancado
        campos={CAMPOS_DE_EXEMPLO}
        estado={estado}
        aoMudar={definirEstado}
        ativos={ativos}
      />
      <p className="text-texto-suave text-xs">
        Estado devolvido por propriedade: <code>{JSON.stringify(estado)}</code>. Onde ele mora é
        escolha de quem chama — aqui é memória; na amostra seguinte, a URL.
      </p>
    </div>
  );
}

/**
 * ⚠️ OS CAMPOS SÃO OS MESMOS DE CIMA, MENOS O INTERVALO — e a subtração é declaração, não descuido.
 * O contrato de parâmetros tem quatro tipos (texto, inteiro, escolha, lista) e **nenhum deles é
 * intervalo**. O primeiro intervalo de verdade é a janela de semana do Épico 6; inventar o tipo
 * agora, para uma amostra, seria escolher a forma antes de existir o caso.
 */
const CAMPOS_NA_URL: readonly CampoDeFiltro[] = [
  {
    chave: "categoria",
    rotulo: "Categoria",
    tipo: "escolha",
    opcoes: [
      { valor: "a", rotulo: "Categoria A", contagem: 12 },
      { valor: "b", rotulo: "Categoria B", contagem: 7 },
    ],
  },
  {
    chave: "etiquetas",
    rotulo: "Etiquetas",
    tipo: "escolha-multipla",
    opcoes: [
      { valor: "x", rotulo: "Etiqueta X", contagem: 4 },
      { valor: "y", rotulo: "Etiqueta Y", contagem: 9 },
      { valor: "z", rotulo: "Etiqueta Z", contagem: 0 },
    ],
  },
  { chave: "busca", rotulo: "Texto livre", tipo: "texto" },
];

/**
 * O mesmo filtro da amostra acima, com o estado na URL (`FR-014`).
 *
 * ⚠️ **O COMPONENTE NÃO MUDOU UMA LINHA**, e é isso que esta amostra prova. Ele já recebia e
 * devolvia estado por propriedade desde a fatia (b) — a única peça do vocabulário que não precisou
 * de refatoração. Trocar memória por URL é trocar quem responde às duas propriedades.
 *
 * ⚠️ AS TRÊS POLÍTICAS SÃO DIFERENTES, e nenhuma está escrita aqui: categoria e etiquetas
 * **substituem** a entrada de histórico, porque refinar não é navegar; busca substitui **e** limita
 * a frequência da escrita. Tudo vem do descritor.
 *
 * ⚠️ VOLTAR AO VAZIO É `null`, NÃO LISTA VAZIA. A biblioteca só apaga o parâmetro da URL quando o
 * valor é idêntico ao padrão, e duas listas vazias não são idênticas — passar `[]` deixaria
 * `?etiquetas=` pendurado no link compartilhado.
 */
export function AmostraFiltroNaUrl() {
  const [categoria, definirCategoria] = useParametro("/estilo", "categoria");
  const [etiquetas, definirEtiquetas] = useParametro("/estilo", "etiquetas");
  const [busca, definirBusca] = useParametro("/estilo", "busca");

  const estado: EstadoDeFiltro = {
    categoria: categoria === "" ? [] : [categoria],
    etiquetas,
    busca: busca === "" ? [] : [busca],
  };

  const aoMudar = (proximo: EstadoDeFiltro) => {
    /*
     * ⚠️ AS DUAS FORMAS DE VOLTAR AO PADRÃO NÃO SÃO EQUIVALENTES, e a diferença é medível.
     *
     * `null` apaga o parâmetro **sem consultar o padrão** — funciona mesmo com `clearOnDefault`
     * desligado. O valor padrão em si (aqui, o texto vazio) só sai da URL **porque** a opção está
     * ligada. Medido em 11/09/2026: com `clearOnDefault: false`, o percurso que limpava por `null`
     * passava com o defeito no lugar; o que limpa por valor padrão reprova.
     *
     * Por isso a busca devolve o próprio texto, inclusive vazio, e as outras devolvem `null`: escolha
     * sem opção marcada e lista vazia **não têm** valor padrão que o componente saiba produzir.
     */
    const escolha = (chave: string) => proximo[chave]?.[0] ?? null;
    const lista = (chave: string) => {
      const itens = proximo[chave] ?? [];
      return itens.length === 0 ? null : itens;
    };
    void definirCategoria(escolha("categoria"));
    void definirEtiquetas(lista("etiquetas"));
    void definirBusca(proximo.busca?.[0] ?? "");
  };

  return (
    <div className="flex flex-col gap-2">
      <FiltroAvancado
        campos={CAMPOS_NA_URL}
        estado={estado}
        aoMudar={aoMudar}
        ativos={filtrosForaDoPadrao("/estilo", { categoria, etiquetas, busca })}
        titulo="Filtros na URL"
      />
      <p data-slot="amostra-filtro-na-url" className="text-texto-suave text-xs">
        Recorte lido da URL:{" "}
        <code data-estado={JSON.stringify(estado)}>{JSON.stringify(estado)}</code>. Recarregue,
        compartilhe o endereço ou use o botão voltar — o recorte é do link, não desta aba.
      </p>
    </div>
  );
}

/**
 * ⚠️ A ESCALA VEM DE `config_listas` NO SISTEMA DE VERDADE. Aqui ela é insumo da amostra, e está
 * escrita nesta folha de vitrine — não dentro do componente nem dentro do domínio, que é onde ela
 * violaria o Princípio VII. A vitrine faz o papel da Server Action que a carregaria.
 */
const ESCALA_DA_AMOSTRA: EscalaDeAntiguidade = {
  CMG: 1,
  CF: 2,
  CC: 3,
  CT: 4,
  "1°Ten": 5,
  SO: 7,
  "1°SG": 8,
  "3°SG": 10,
  MN: 12,
};

/**
 * ⚠️ ESTA LISTA ESTÁ DESORDENADA DE PROPÓSITO, e é a amostra mais importante da vitrine. O
 * `FR-011.1` manda o seletor **ignorar a ordem de chegada**: se o que aparecer na tela for esta
 * ordem, o requisito não foi cumprido — e ninguém precisa de teste para ver isso, basta olhar.
 *
 * ⚠️ O ÚLTIMO TEM UM P/G QUE A ESCALA NÃO CONHECE. Ele vai para o fim **com aviso**, e **não some**
 * (`RN-DEG-01`). Some da lista é o defeito que ninguém reporta, porque quem procura conclui que o
 * cadastro não existe.
 */
const INSTRUTORES_DESORDENADOS: readonly InstrutorParaExibir[] = [
  {
    id: "i-1",
    pg: "MN",
    especialidade: null,
    nomeCompleto: "Zeferino Alves da Costa",
    nomeDeGuerra: "Zeferino",
  },
  {
    id: "i-2",
    pg: "CT",
    especialidade: "EF",
    nomeCompleto: "João da Silva Pereira",
    nomeDeGuerra: "Silva",
  },
  {
    id: "i-3",
    pg: "CMG",
    especialidade: "AA",
    nomeCompleto: "Ana Beatriz de Almeida",
    nomeDeGuerra: "Almeida",
  },
  {
    id: "i-4",
    pg: "1°SG",
    especialidade: "MO",
    nomeCompleto: "Guilherme Pires Black Pereira",
    nomeDeGuerra: "Guilherme Black",
  },
  {
    id: "i-5",
    pg: "CT",
    especialidade: "EF",
    nomeCompleto: "Carlos Eduardo Barbosa",
    nomeDeGuerra: null,
  },
  {
    id: "i-6",
    pg: "Almirante",
    especialidade: null,
    nomeCompleto: "Posto Fora da Escala",
    nomeDeGuerra: null,
  },
];

const TURMAS_DA_AMOSTRA = [
  { id: "TUR-000001", rotulo: "C-Ap-HN 2026/1" },
  { id: "TUR-000002", rotulo: "C-Ap-FR 2026/1" },
  { id: "TUR-000003", rotulo: "C-Esp-ALH 2026/2" },
];

export function AmostraNomeInstrutor() {
  return (
    <ul className="flex flex-col gap-1 text-sm">
      {INSTRUTORES_DESORDENADOS.map((i) => (
        <li key={i.id}>
          <NomeInstrutor instrutor={i} />
        </li>
      ))}
    </ul>
  );
}

export function AmostraSeletorInstrutor() {
  const [escolhido, definirEscolhido] = React.useState<string | undefined>(undefined);
  return (
    <div className="flex max-w-md flex-col gap-2">
      <SeletorInstrutor
        instrutores={INSTRUTORES_DESORDENADOS}
        escala={ESCALA_DA_AMOSTRA}
        {...(escolhido === undefined ? {} : { valor: escolhido })}
        aoMudar={definirEscolhido}
        vazio={{ motivo: "sem-dado", detalhe: "Nenhum instrutor nesta amostra." }}
      />
      <p className="text-texto-suave text-xs">
        A lista entregue está <strong>desordenada</strong> e o último tem posto fora da escala. Ela
        aparece em antiguidade crescente, e o desconhecido vai para o fim — com aviso, sem sumir.
      </p>
      {/*
        ⚠️ OS DOIS VAZIOS, LADO A LADO (spec 029, FR-006): a MESMA lista vazia, dois motivos, duas
           frases — o «não há» com a frase de quem chama, o «você não vê» com a do componente. Compactos
           (D-15), do tamanho do campo, e não a caixa de página do `EstadoVazio`.
      */}
      <p className="text-texto-suave text-xs">
        A mesma lista <strong>vazia</strong>, com os dois motivos — quem chama declara qual é:
      </p>
      <SeletorInstrutor
        instrutores={[]}
        escala={ESCALA_DA_AMOSTRA}
        aoMudar={() => undefined}
        rotulo="Instrutor do TA fora do DSA"
        vazio={vazioDaListaDeInstrutores(true, "sem-habilitado")}
      />
      <SeletorInstrutor
        instrutores={[]}
        escala={ESCALA_DA_AMOSTRA}
        aoMudar={() => undefined}
        rotulo="Instrutor do TA fora do DSA"
        vazio={vazioDaListaDeInstrutores(false, "sem-habilitado")}
      />
    </div>
  );
}

export function AmostraSeletorTurma() {
  const [turma, definirTurma] = React.useState<string | undefined>(undefined);
  return (
    <div className="flex max-w-xs flex-col gap-2">
      <SeletorTurma
        turmas={TURMAS_DA_AMOSTRA}
        {...(turma === undefined ? {} : { valor: turma })}
        aoMudar={definirTurma}
      />
      <p className="text-texto-suave text-xs">
        29 turmas não pedem busca. E o identificador técnico nunca aparece: o que se lê é o rótulo.
      </p>
    </div>
  );
}

/**
 * ⚠️ 45 LINHAS DE PROPÓSITO: o salto de página é de 20 linhas, e com 10 linhas ele seria
 * indistinguível de `End`. Uma amostra que não permite exercitar o comportamento não prova nada —
 * é a mesma razão de a lista do seletor chegar desordenada.
 */
type LinhaDaAmostra = {
  readonly id: string;
  readonly rotulo: string;
  readonly sigla: string;
  readonly horas: number;
  readonly tom: (typeof STATUS)[number];
};

const LINHAS_DA_AMOSTRA: readonly LinhaDaAmostra[] = Array.from({ length: 45 }, (_, i) => ({
  id: `linha-${i + 1}`,
  rotulo: `Registro ${String(i + 1).padStart(3, "0")}`,
  sigla: ["C-Ap-HN", "C-Ap-FR", "C-Esp-ALH"][i % 3] as string,
  horas: (i * 7) % 120,
  tom: STATUS[i % STATUS.length] as (typeof STATUS)[number],
}));

const COLUNAS_DA_AMOSTRA: readonly Coluna<LinhaDaAmostra>[] = [
  {
    chave: "rotulo",
    titulo: "Registro",
    ordenavel: true,
    valor: (l) => l.rotulo,
    celula: (l) => l.rotulo,
  },
  {
    chave: "sigla",
    titulo: "Curso",
    ordenavel: true,
    valor: (l) => l.sigla,
    celula: (l) => l.sigla,
  },
  {
    chave: "horas",
    titulo: "CHT",
    numerica: true,
    ordenavel: true,
    valor: (l) => l.horas,
    celula: (l) => l.horas,
  },
  { chave: "tom", titulo: "Situação", celula: (l) => <BadgeStatus tom={l.tom} rotulo={l.tom} /> },
];

export function AmostraTabelaDensa() {
  const [densidade, definirDensidade] = React.useState<Densidade>("padrao");
  /*
   * ⚠️ **A LINHA EXPANDIDA ENTROU NA VITRINE PORQUE ELA É PARTE DO VOCABULÁRIO** (invariante I-5).
   * O portão reprovou com *"componentes declarados e AUSENTES da vitrine — nasceriam mortos:
   * detalhe-da-linha"*, e ele está certo: um marcador que só existe numa tela é um marcador que
   * ninguém mais vai encontrar quando precisar do mesmo desenho.
   */
  /*
   * ⚠️ **A PRIMEIRA LINHA NASCE EXPANDIDA, e é por isso que ela cabe na vitrine.** A invariante I-5
   * confere que todo marcador declarado está **visível** na vitrine; o mecanismo de
   * `SO_QUANDO_ABERTO` depende de um **botão** que abre, e este detalhe abre clicando na linha.
   * Começar expandido resolve os dois: o marcador existe, e quem chega na vitrine vê o componente
   * sem precisar descobrir como abri-lo.
   */
  const [abertas, definirAbertas] = React.useState<readonly string[]>(["linha-1"]);
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        {(["compacta", "padrao", "confortavel"] as const).map((d) => (
          <Button
            key={d}
            size="xs"
            variant={d === densidade ? "default" : "outline"}
            onClick={() => definirDensidade(d)}
          >
            {d}
          </Button>
        ))}
      </div>
      <TabelaDensa
        linhas={LINHAS_DA_AMOSTRA}
        colunas={COLUNAS_DA_AMOSTRA}
        chaveLinha={(l) => l.id}
        rotulo="Registros da amostra"
        densidade={densidade}
        comBusca
        abertas={abertas}
        aoAlternarLinha={(l, abrir) => definirAbertas(abrir ? [l.id] : [])}
        detalhe={() => (
          <div className="flex flex-col gap-1">
            {/* veste: rótulo do detalhe; o valor ao lado é dado */}
            <span className="text-texto-tenue text-2xs uppercase">Detalhe da linha</span>
            <span className="text-texto text-sm">
              A linha expandida vive DENTRO da mesma tabela — não há uma segunda. Ela fica fora da
              grade navegável, para que <kbd>Tab</kbd> continue entrando e saindo em um passo.
            </span>
          </div>
        )}
      />
      <p className="text-texto-suave text-xs">
        45 linhas, todas renderizadas. <kbd>Tab</kbd> entra e sai em um passo; as setas andam célula
        a célula; <kbd>PageDown</kbd> salta 20 linhas e para na última. Clique numa linha para
        expandir o detalhe.
      </p>
    </div>
  );
}

/**
 * A mesma tabela, com o recorte vindo da URL (`FR-012`, `SC-009`).
 *
 * ⚠️ ELA PROVA O QUE O `CHK012` APONTOU. Até a fatia (b) a tabela guardava ordenação e filtro por
 * dentro e **não os expunha** — era a única divergência conhecida entre o que a fatia entregou e o
 * que o documento 25 prescreve, e impedia o recorte de virar link.
 *
 * ⚠️ E A AMOSTRA DE CIMA CONTINUA EXISTINDO, NÃO CONTROLADA. As duas juntas são a prova de que as
 * propriedades são **opcionais de verdade**: se a de cima precisasse mudar, a fatia (b) teria
 * regredido, e toda chamada existente no sistema teria de ser reescrita.
 *
 * ⚠️ A ORDENAÇÃO É DE APRESENTAÇÃO, e continua sendo. Levá-la para a URL não a torna regra de
 * domínio: a antiguidade segue na função pura, aplicada antes de a tabela ver a linha.
 */
export function AmostraTabelaNaUrl() {
  const [ordenarPor, definirOrdenarPor] = useParametro("/estilo", "ordenar_por");
  const [sentido, definirSentido] = useParametro("/estilo", "sentido");
  const [filtro, definirFiltro] = useParametro("/estilo", "filtro");

  const ordem =
    ordenarPor === "" ? null : { chave: ordenarPor, crescente: sentido !== "decrescente" };

  const aoOrdenar = (proxima: Ordem | null) => {
    if (proxima === null) {
      // Voltar à ordem original apaga os dois — deixar o sentido pendurado sujaria o link.
      void definirOrdenarPor(null);
      void definirSentido(null);
      return;
    }
    void definirOrdenarPor(proxima.chave);
    void definirSentido(proxima.crescente ? "crescente" : "decrescente");
  };

  return (
    <div className="flex flex-col gap-2">
      <TabelaDensa
        linhas={LINHAS_DA_AMOSTRA}
        colunas={COLUNAS_DA_AMOSTRA}
        chaveLinha={(l) => l.id}
        rotulo="Registros na URL"
        densidade="compacta"
        comBusca
        ordem={ordem}
        aoOrdenar={aoOrdenar}
        busca={filtro}
        aoBuscar={(proxima) => void definirFiltro(proxima)}
      />
      <p data-slot="amostra-tabela-na-url" className="text-texto-suave text-xs">
        Ordene por uma coluna e filtre: o recorte vai para a barra de endereço. Recarregue ou
        compartilhe o endereço — a tabela abre no mesmo estado.
      </p>
    </div>
  );
}

export function AmostraTabelaVazia() {
  return (
    <TabelaDensa
      linhas={[] as readonly LinhaDaAmostra[]}
      colunas={COLUNAS_DA_AMOSTRA}
      chaveLinha={(l) => l.id}
      rotulo="Tabela sem linhas"
      motivoDoVazio="sem-permissao"
    />
  );
}

/**
 * ⚠️ AS SÉRIES DA AMOSTRA TÊM FORMA E RÓTULO PORQUE O TIPO EXIGE — não porque alguém lembrou. É a
 * `FR-018` no tipo: uma série sem forma não compila, então não existe gráfico desta fatia que
 * dependa só de cor.
 */
const SERIES_DA_AMOSTRA: readonly Serie[] = [
  {
    chave: "habilitados",
    rotulo: "Habilitados",
    forma: "circulo",
    pontos: [
      { nome: "C-Ap-HN", valor: 42 },
      { nome: "C-Ap-FR", valor: 28 },
      { nome: "C-Esp-ALH", valor: 35 },
    ],
  },
  {
    chave: "selecionados",
    rotulo: "Selecionados",
    forma: "quadrado",
    pontos: [
      { nome: "C-Ap-HN", valor: 18 },
      { nome: "C-Ap-FR", valor: 24 },
      { nome: "C-Esp-ALH", valor: 12 },
    ],
  },
];

const SERIE_DE_PIZZA: Serie = {
  chave: "regime",
  rotulo: "Regime de trabalho",
  forma: "losango",
  pontos: [
    { nome: "20h", valor: 64 },
    { nome: "40h", valor: 88 },
    { nome: "Dedicação Exclusiva", valor: 25 },
  ],
};

/**
 * Spec 022 (Bloco 7), item 7 — TODAS as fatias: doze disciplinas, nenhuma em "Outras". Acima de cinco, a fatia leva o
 * número dela, e a legenda numerada diz o resto.
 */
const SERIE_DE_PIZZA_COM_MUITAS_FATIAS: Serie = {
  chave: "ch_prevista",
  rotulo: "Carga horária prevista (tempos)",
  forma: "circulo",
  pontos: [
    "Navegação",
    "Meteorologia",
    "Oceanografia",
    "Hidrografia",
    "Cartografia",
    "Sinalização Náutica",
    "Inglês Técnico",
    "Treinamento Físico Militar",
    "Legislação",
    "Segurança do Trabalho",
    "Informática",
    "Estágio a Bordo",
  ].map((nome, i) => ({ nome, valor: 60 - i * 4 })),
};

const SERIES_TEMPORAIS: readonly Serie[] = [
  {
    chave: "previsto",
    rotulo: "Previsto",
    forma: "circulo",
    pontos: [
      { nome: "Sem 1", valor: 30 },
      { nome: "Sem 2", valor: 34 },
      { nome: "Sem 3", valor: 31 },
      { nome: "Sem 4", valor: 36 },
    ],
  },
  {
    chave: "executado",
    rotulo: "Executado",
    forma: "triangulo",
    pontos: [
      { nome: "Sem 1", valor: 28 },
      { nome: "Sem 2", valor: 35 },
      { nome: "Sem 3", valor: 29 },
      { nome: "Sem 4", valor: 33 },
    ],
  },
];

/** Sete séries — a amostra da RECUSA. Acima de seis o gráfico se recusa e aponta a tabela densa. */
const SERIES_DEMAIS: readonly Serie[] = Array.from({ length: 7 }, (_, i) => ({
  chave: `s${i}`,
  rotulo: `Série ${i + 1}`,
  forma: (["circulo", "quadrado", "losango", "triangulo", "cruz", "estrela"] as const)[i % 6]!,
  pontos: [{ nome: "a", valor: i + 1 }],
}));

export function AmostraGraficos() {
  return (
    <div className="flex flex-col gap-6">
      <GraficoBarras series={SERIES_DA_AMOSTRA} rotulo="Habilitados × selecionados, por curso" />
      <GraficoPizza serie={SERIE_DE_PIZZA} rotulo="Regime de trabalho" />
      <GraficoPizza
        serie={SERIE_DE_PIZZA_COM_MUITAS_FATIAS}
        rotulo="Doze disciplinas — todas as fatias, numeradas"
        altura={300}
      />
      <GraficoLinha series={SERIES_TEMPORAIS} rotulo="Carga horária por semana" />
      <GraficoBarras series={SERIES_DEMAIS} rotulo="Sete séries" />
      <GraficoBarras series={[]} rotulo="Gráfico sem dado" />
      <p className="text-texto-suave text-xs">
        Imprima esta página em preto e branco: cada série continua distinguível pelo marcador de
        forma e pelo rótulo. Se você precisar da cor para saber qual é qual, a FR-018 não foi
        cumprida.
      </p>
    </div>
  );
}

/**
 * ⚠️ OS NÚMEROS DE TETO DESTA AMOSTRA ESTÃO AQUI, NÃO NO COMPONENTE. No sistema de verdade eles
 * vêm de `config_parametros` (`RNF-NORM-08`); a vitrine faz o papel de quem os carregaria.
 */
const TETOS_DA_AMOSTRA: readonly Teto[] = [
  {
    rotulo: "AEC",
    limite: 10,
    medido: 7.4,
    unidade: "%",
    explicacao:
      "Atividade Extra Classe: teto normativo sobre a CHT. Acima dele o lançamento continua possível — é alerta, nunca bloqueio.",
  },
  {
    rotulo: "TAD",
    limite: 5,
    medido: 6.1,
    unidade: "%",
    explicacao:
      "Trabalho Acadêmico Dirigido: teto normativo sobre a CHT. Este está acima, e o salvamento segue disponível.",
  },
  {
    rotulo: "TR",
    limite: 10,
    medido: 10,
    unidade: "%",
    explicacao: "Trabalho de Recuperação: teto normativo sobre a CHT. No limite, ainda dentro.",
  },
];

export function AmostraAlertaEteto() {
  const [salvou, definirSalvou] = React.useState(false);
  return (
    <div className="border-borda rounded-ciaara relative max-h-64 overflow-y-auto border">
      <AlertaConformidade
        tom="atrasado"
        titulo="Dois parâmetros normativos acima do teto"
        avisos={[
          "TAD em 6,1% da CHT — o teto vigente é 5%.",
          "Nono Tempo de Aula lançado na quarta-feira.",
        ]}
      />
      <div className="flex flex-col gap-3 p-3">
        <div className="flex flex-wrap gap-2">
          {TETOS_DA_AMOSTRA.map((t) => (
            <BadgeTeto key={t.rotulo} teto={t} />
          ))}
        </div>
        <div className="flex items-center gap-3">
          <BotaoDeIcone
            acao="salvar"
            rotulo="Salvar mesmo assim"
            variante="padrao"
            onClick={() => definirSalvou(true)}
          />
          <span className="text-texto-suave text-sm">
            {salvou ? "Salvou — o alerta não impediu nada." : "O botão continua habilitado."}
          </span>
        </div>
        <p className="text-texto-suave text-xs">
          Role esta caixa: a faixa fica no topo da região, não sai da vista e não tem como ser
          dispensada. É a definição operacional de “sempre visível” (RNF-USA-04).
        </p>
        {Array.from({ length: 8 }, (_, i) => (
          <p key={i} className="text-texto-suave text-sm">
            Linha de conteúdo {i + 1}, só para haver o que rolar.
          </p>
        ))}
      </div>
    </div>
  );
}

/**
 * ⚠️ AMOSTRA DE FUMAÇA DA BIBLIOTECA DE ESTADO NA URL (`FR-001`, T003 da fatia (c)).
 *
 * Ela existe para **provar que a biblioteca funciona nesta versão do arcabouço**, antes de qualquer
 * coisa depender dela. Os pares declarados dizem `next >=14.2.0`, o que não exclui a 16 nem a
 * afirma — e a fatia (b) pagou o preço de uma dependência que entrou sem ninguém conferir, com a
 * tela ficando idêntica.
 *
 * ⚠️ ELA NÃO USA O CONTRATO, e não deve: o contrato nasce depois. É por isso que o parâmetro se
 * chama `demo` e não pertence a rota nenhuma — ele é a prova, não o produto.
 */
export function AmostraEstadoNaUrl() {
  /*
   * ⚠️ ESTA AMOSTRA ERA A PRIMEIRA VIOLAÇÃO DO `FR-001`, e não era de ninguém: era nossa. Até
   * 11/09/2026 ela chamava a biblioteca direto, com `history: "push"` escrito à mão e um parâmetro
   * `demo` que contrato nenhum declarava. Funcionava — e é esse o ponto. **Uma tela que inventa
   * parâmetro não parece errada**, e foi por isso que o `FR-001` deixou de ser tabela e virou tipo.
   *
   * ⚠️ A OPÇÃO DE HISTÓRICO SUMIU DAQUI, E ISSO É O RESULTADO. Ela agora vem do descritor, e quem
   * escreve tela nova não tem como esquecê-la: não há onde passá-la.
   */
  const [valor, definirValor] = useParametro("/estilo", "demo");

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        {["alfa", "bravo", "charlie"].map((opcao) => (
          <Button
            key={opcao}
            size="sm"
            variant={valor === opcao ? "default" : "outline"}
            onClick={() => void definirValor(valor === opcao ? null : opcao)}
          >
            {opcao}
          </Button>
        ))}
      </div>
      <p data-slot="amostra-estado-na-url" className="text-texto-suave text-xs">
        Escolhido: <strong data-valor={valor}>{valor || "nenhum"}</strong>. O valor vai para a barra
        de endereço, sobrevive ao recarregamento e some quando volta ao padrão.
      </p>
    </div>
  );
}

/**
 * `GradeAlocacao` — a matriz densa, **sem** domínio dentro.
 *
 * ⚠️ A amostra usa dia e tempo porque é o uso real (`GradeDsa` compõe sobre ela), mas a grade
 * recebe **tudo pronto**: nenhuma regra de relógio, feriado ou conflito passa por aqui.
 */
export function AmostraGradeAlocacao() {
  const colunas = [
    { chave: "seg", rotulo: "SEG 06/04" },
    { chave: "ter", rotulo: "TER 07/04", destacada: true },
    { chave: "qua", rotulo: "QUA 08/04", bloqueio: "Nossa Senhora Aparecida" },
    { chave: "qui", rotulo: "QUI 09/04", nota: "Dia do Servidor" },
  ];
  const linhas = [
    { chave: "1", rotulo: "1 · 07:50" },
    { chave: "2", rotulo: "2 · 08:40" },
    { chave: "almoco", rotulo: "almoço", separadora: true },
    { chave: "3", rotulo: "3 · 13:05" },
  ];
  const vazia = {};
  const celulas = [
    [
      { conteudo: "II · Navegação", tom: "ocupada" as const, alturaEmLinhas: 2 },
      { conteudo: "Palestra", tom: "nao_letivo" as const },
      { tom: "bloqueada" as const },
      vazia,
    ],
    [
      { coberta: true },
      { conteudo: "PM1", tom: "avaliacao" as const },
      { tom: "bloqueada" as const },
      vazia,
    ],
    [],
    [
      vazia,
      { conteudo: "III · Meteorologia", tom: "conflito" as const },
      { tom: "bloqueada" as const },
      vazia,
    ],
  ];
  return (
    <GradeAlocacao
      rotulo="Amostra da grade de alocação"
      colunas={colunas}
      linhas={linhas}
      celulas={celulas}
      cantoSuperior="TA"
      rodapeDasColunas={["—", "1 avaliação sem posição", "—", "—"]}
    />
  );
}

/**
 * `GradeDsa` — a semana inteira, montada pelo DOMÍNIO e só desenhada aqui.
 *
 * ⚠️ A amostra chama `montarSemana()` com a grade **G45 real** (TA de 45 min começando às 07:50,
 * cinco de manhã) justamente para mostrar que o componente não inventa relógio: troque o regime e
 * a grade muda sozinha. E ela traz os três casos que a tela precisa exibir — bloco que atravessa o
 * almoço, feriado de dia inteiro e lançamento sem posição.
 *
 * ⚠️ **ELA PASSA `aoEscolherFato` PORQUE A INVARIANTE `I-5` COBRA, e a cobrança está certa:** o
 * marcador `posicionar-sem-posicao` é o botão que transforma a faixa "Sem posição" de lista de
 * problemas em caminho para resolvê-los (`Q-12`), e sem o retorno a faixa sai como **texto**. A
 * invariante reprova *"componente declarado e AUSENTE da vitrine — nasceria morto"*, que é
 * exatamente o risco: um botão que ninguém vê na vitrine é um botão que ninguém confere.
 */
export function AmostraGradeDsa() {
  const [escolhido, definirEscolhido] = React.useState<string | null>(null);
  const relogio = relogioDoRegime({
    regimeTempos: 8,
    taDuracaoMin: 45,
    intervaloManhaMin: 5,
    intervaloTardeMin: 5,
    horaInicioManha: "07:50",
    horaInicioTarde: "13:05",
    configuracaoHorarioId: null,
  });
  const semana = montarSemana({
    dias: ["2026-04-06", "2026-04-07", "2026-04-08", "2026-04-09", "2026-04-10"],
    relogio,
    temposDeclarados: 8,
    fatos: [
      {
        fatoId: "a1",
        origem: "aula",
        data: "2026-04-06",
        taInicial: 3,
        tempos: 4,
        herdado: false,
        disciplina: "II",
        conteudo: "Navegação costeira — marcação e plotagem",
        tecnica: "EO",
        instrutor: "1ºTEN SILVA",
        local: "SALA 3",
        /* Spec 024 (RP-0): o lançamento ainda não salvo leva o marcador «não salvo». */
        rascunho: true,
      },
      {
        fatoId: "a2",
        origem: "avaliacao",
        data: "2026-04-07",
        taInicial: 1,
        tempos: 2,
        herdado: false,
        disciplina: "III",
        conteudo: "Prova escrita",
        tecnica: "PE",
        instrutor: "CC SOUZA (FISCAL)",
        local: "AUDITÓRIO",
      },
      {
        fatoId: "a3",
        origem: "aula",
        data: "2026-04-09",
        taInicial: null,
        tempos: null,
        herdado: true,
        disciplina: "I",
        conteudo: "Lançamento migrado da planilha",
        tecnica: null,
        instrutor: null,
        local: null,
      },
    ],
    feriados: [{ data: "2026-04-08", descricao: "Feriado de amostra", impacto: "dia_inteiro" }],
    marcas: new Map(),
    hoje: "2026-04-07",
    sabadoAberto: false,
  });
  return (
    <div className="flex flex-col gap-2">
      {/*
        ⚠️ A grade da TELA é a do modelo v4: a mesma montagem do papel (`documentoImpresso` →
        `gradeDoPapel`), com cartões, intervalo na régua e o almoço dividindo o bloco.
      */}
      <GradeDsa
        semana={semana}
        grade={gradeDoPapel(
          documentoImpresso(semana, { tecnicas: [], idsDeEstudoIndividual: new Set() }),
          semana.relogio,
          { minimoDeTempos: semana.linhas },
        )}
        nomesDasDisciplinas={new Map([["II", "Navegação"]])}
        salaDaTurma="SALA 3"
        aoEscolherFato={definirEscolhido}
      />
      {/*
        A amostra **mostra o que o retorno recebe**, em vez de um manipulador vazio: a vitrine é
        onde o comportamento se confere, e um `() => {}` ali provaria só que o botão existe.
      */}
      <p className="text-texto-suave text-xs">
        {escolhido === null
          ? "Clique num lançamento da grade, ou num item da faixa «Sem posição»."
          : `Escolhido: ${escolhido}`}
      </p>
    </div>
  );
}
