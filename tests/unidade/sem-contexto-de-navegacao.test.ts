/**
 * As três recusas desta fatia, **contadas** (`FR-011`, `FR-011.1`, `FR-037.1`, `SC-020`, `SC-022`).
 *
 * ⚠️ **RECUSA SEM CONTAGEM É INTENÇÃO.** Ela sobrevive até o dia em que alguém acrescenta o
 * parâmetro, instala o pacote ou cria o contêiner — e ninguém percebe, porque não havia nada
 * conferindo. As três aqui são zeros medidos, não promessas.
 *
 * ⚠️ **O RISCO TEM NOME NO PRÓPRIO BACKLOG DO ÉPICO 4:** *"o gerenciador de estado virar o `AppState`
 * disfarçado"*. O `AppState` da v2.0 era um objeto global onde toda tela guardava contexto; o
 * caminho mais curto para recriá-lo aqui **não instala nada** — é um contêiner de contexto —, e por
 * não instalar nada nenhum portão de dependência o pegaria.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { CONTRATO, parametrosDaRota, type Rota } from "@/lib/navegacao/contrato";

const RAIZ = process.cwd();
const DIRETORIOS = ["app", "components", "lib"];

function fontes(): { arquivo: string; codigo: string }[] {
  const achados: { arquivo: string; codigo: string }[] = [];
  const percorrer = (dir: string) => {
    for (const entrada of readdirSync(dir)) {
      const caminho = join(dir, entrada);
      if (statSync(caminho).isDirectory()) percorrer(caminho);
      else if (/\.tsx?$/.test(entrada)) {
        const bruto = readFileSync(caminho, "utf8");
        achados.push({
          arquivo: relative(RAIZ, caminho).replaceAll("\\", "/"),
          // ⚠️ Menção em prosa não é uso: os cabeçalhos deste projeto explicam justamente por que
          // estas coisas NÃO existem, e contá-las seria punir a documentação.
          codigo: bruto.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/\/\/[^\n]*/g, " "),
        });
      }
    }
  };
  for (const d of DIRETORIOS) percorrer(resolve(RAIZ, d));
  return achados;
}

describe("`SC-022` · zero contêiner de contexto como fonte de verdade de navegação", () => {
  /**
   * A **única** exceção, e ela é a prova da distinção, não uma brecha nela.
   *
   * ⚠️ O contêiner da lista navegável guarda **qual célula tem o foco do teclado** — coordenada de
   * `linha:coluna` dentro de uma grade. Isso é mecânica de interface: não recorta dado, não
   * identifica registro e **não faz sentido num link que se manda para outra pessoa**, que é a
   * pergunta do `FR-010`. Mandá-lo para a URL seria o erro oposto ao que esta fatia corrige.
   *
   * ⚠️ **E A MEDIÇÃO CORRIGIU UMA SUPOSIÇÃO MINHA.** Este caso nasceu isentando o provedor de tema,
   * que eu presumia usar contêiner próprio — ele não usa, porque delega à biblioteca de tema. O
   * controle positivo abaixo é o que expôs o engano: ele exige que a varredura encontre o contêiner
   * que sabemos existir, e reprovou quando eu nomeei o arquivo errado.
   */
  /*
   * ⚠️ **O SEGUNDO ISENTO ENTROU EM 03/10/2026, e ele passa no teste que esta guarda aplica.** A
   *    pergunta dela é se o contêiner guarda **recorte, identidade ou posição** — o `AppState` da
   *    v2.0 voltando pela janela. `AvisoDaLista` guarda **a resposta de uma ação**: *"a conta saiu"*,
   *    *"não foi possível excluir"*. Isso não é recorte, não identifica registro e **não faz sentido
   *    num link mandado para outra pessoa**.
   * ⚠️ **E PÔ-LO NA URL SERIA O ERRO OPOSTO**: um link compartilhável de uma mensagem de erro, que
   *    reaparece a cada `F5` e sobrevive ao motivo que o produziu.
   * ⚠️ **ELE EXISTE PORQUE A ALTERNATIVA FALHOU NA PRÁTICA**: a mensagem vivia no estado da própria
   *    linha, e a exclusão **desmonta a linha** — a falha desaparecia junto, e Bernardo viu uma
   *    exclusão que "não fez nada". Ver a nota em `AvisoDaLista.tsx`.
   */
  /*
   * ⚠️ **O TERCEIRO ISENTO ENTROU EM 08/10/2026** (item 4 da conferência do PR #40, decisão de
   *    Bernardo Villas Boas: assinaturas editáveis na tela, *"imprimiu, imprimiu"*). Ele guarda o
   *    **rascunho das duas rubricas** para UMA impressão — texto de formulário, não recorte, não
   *    identidade e não posição. A pergunta do `FR-010` dá *não*: a tela do DSA mandada a outra
   *    pessoa não deve abrir com a assinatura que alguém digitou. O contêiner só existe porque o
   *    *Imprimir* (no alto) e os campos (no rodapé) leem a mesma edição; o que viaja para o papel
   *    vai no endereço do botão, montado pelo dono único (`enderecoDaImpressaoDoDsa`). A `key` por
   *    semana na página impede que ele sobreviva à troca de semana.
   */
  /*
   * ⚠️ **O QUARTO ISENTO ENTROU EM 24/10/2026** (spec 025, Bloco 10, RT-4): os painéis de *Filtros* e *Estatísticas*
   *    da página. Ele guarda **só se cada painel está aberto** — estado de olhar, efêmero, como o aberto/fechado de um
   *    `Collapsible`. O que o filtro filtra continua na URL, pelos campos dele; a pergunta do `FR-010` dá *não*: um
   *    link mandado a outra pessoa não deve abrir com os painéis de quem mandou. O contêiner existe porque o ícone (na
   *    barra do cabeçalho) e o painel (abaixo dele) são irmãos distantes na árvore.
   */
  /*
   * ⚠️ **O QUINTO ISENTO ENTROU EM 29/10/2026** (spec 030, Bloco 15, `FR-001`): o `EmTelaCheia` do carrossel. Ele guarda
   *    **só se o item está sendo desenhado na tela cheia** — um booleano de apresentação, que o papel lê para escolher a
   *    escala. Não é recorte nem posição: a pergunta do `FR-010` dá *não*, e a tela cheia não vai para a URL.
   */
  /*
   * ⚠️ **O SEXTO ISENTO ENTROU EM 17/12/2026** (TD-009 do Bloco 32: `/atividades` passava de 1 s com 291 diálogos de
   *    confirmação hidratados, um por linha). Ele guarda **o pedido de desativação** (a função que abre o diálogo ÚNICO
   *    da tabela com a linha clicada) e **qual linha está com o pedido em curso** (o ícone que gira) — mecânica de uma
   *    ação, como a resposta do `AvisoDaLista`. Não recorta, não é posição e a pergunta do `FR-010` dá *não*: um link
   *    mandado a outra pessoa não abre com o diálogo nem com o giro. O contêiner existe porque as linhas são desenhadas
   *    pelo servidor (não recebem função por propriedade) e o diálogo é um só, em volta da tabela.
   */
  const ISENTOS = [
    "components/ciaara/carrossel.tsx",
    "components/ciaara/paineis-da-pagina.tsx",
    "components/ciaara/lista-navegavel.tsx",
    "app/(app)/admin/usuarios/AvisoDaLista.tsx",
    "app/(app)/turmas/[turma]/dsa/AssinaturasEditaveis.tsx",
    "app/(app)/atividades/AcoesDaListaDeAtividades.tsx",
  ];

  it("nenhum `createContext` novo entrou para guardar recorte, identidade ou página", () => {
    const criadores = fontes()
      .filter(({ codigo }) => /createContext\s*[<(]/.test(codigo))
      .map(({ arquivo }) => arquivo)
      .filter((a) => !ISENTOS.includes(a));

    expect(
      criadores,
      `contêiner de contexto novo: ${criadores.join(", ")}. Se ele guarda recorte, identidade ou ` +
        `posição, é o AppState voltando — e a fonte de verdade é a URL (documento 25 §3.3).`,
    ).toEqual([]);
  });

  it("controle positivo: a varredura acha o contêiner que sabemos existir", () => {
    // Sem isto, uma varredura quebrada passaria por "zero contêineres" e o portão não valeria nada.
    const todos = fontes().filter(({ codigo }) => /createContext\s*[<(]/.test(codigo));
    expect(
      todos.map((t) => t.arquivo),
      "a varredura não encontrou nem o contêiner que sabemos existir",
    ).toContain(ISENTOS[0]);
  });
});

describe("`SC-020` · zero parâmetro de paginação no contrato (`FR-037.1`)", () => {
  it("nenhuma rota declara página, tamanho de página ou deslocamento", () => {
    /*
     * ⚠️ A RECUSA É DECLARADA, e vem de medição: a fatia (b) decidiu que a tabela densa renderiza
     * **todas** as linhas, porque os volumes reais não pedem janela de visão e porque renderização
     * parcial briga com o alcance por teclado. Reabrir isso exige medição na mão — não um parâmetro
     * reservado por via das dúvidas, que é como a decisão se desfaz sem ninguém decidir.
     */
    const proibidos = ["pagina", "page", "por_pagina", "tamanho", "offset", "limite", "cursor"];
    const achados = (Object.keys(CONTRATO) as Rota[]).flatMap((r) =>
      parametrosDaRota(r)
        .filter((p) => proibidos.includes(p.nome))
        .map((p) => `${r}:${p.nome}`),
    );
    expect(achados, `paginação entrou no contrato: ${achados.join(", ")}`).toEqual([]);
  });
});

describe("`FR-011` · zero gerenciador de estado global sem consumidor medido", () => {
  const DEPENDENCIAS = JSON.parse(readFileSync(resolve(RAIZ, "package.json"), "utf8")) as {
    dependencies?: Record<string, string>;
    devDependencies?: Record<string, string>;
  };

  it("nenhum pacote de estado global está instalado", () => {
    /*
     * ⚠️ **INSTALAR ANTES DE PRECISAR É COMO O `AppState` VOLTA.** A fatia (b) mediu isto de outro
     * jeito: a lista de instalação encolheu de catorze pacotes para dois, porque o que já estava
     * instalado cobria sete primitivos. Aqui o número a manter é **zero**.
     *
     * ⚠️ E a decisão não é contra a ferramenta: o documento 25 admite estado efêmero de interface
     * fora da URL. É contra instalar **sem consumidor legítimo medido**.
     */
    const suspeitos = ["zustand", "jotai", "redux", "@reduxjs/toolkit", "recoil", "mobx", "valtio"];
    const todas = { ...DEPENDENCIAS.dependencies, ...DEPENDENCIAS.devDependencies };
    const instalados = suspeitos.filter((s) => s in todas);

    expect(
      instalados,
      `gerenciador de estado instalado sem consumidor: ${instalados.join(", ")}. ` +
        `Quando houver um consumidor medido, esta lista muda junto com a medição.`,
    ).toEqual([]);
  });
});
