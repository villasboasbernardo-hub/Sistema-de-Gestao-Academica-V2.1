/**
 * A fronteira das TELAS — `app/**` (`FR-041`, `FR-045`, `SC-007`, `SC-010`).
 *
 * ⚠️ **AS VARREDURAS QUE JÁ EXISTEM OLHAM `components/` E `components/casca/`**, e as telas do PR 2
 * são de `app/`. Um `"use client"` num `page.tsx` contamina **toda a subárvore de importação** — a
 * tabela inteira, o catálogo de siglas, a consulta — e **não aparece no `tsc`**: aparece no `next
 * build`, se aparecer.
 *
 * ⚠️ **A LISTA DE FOLHAS É FECHADA, E ESSA É A GRAÇA.** Acrescentar um marcador de cliente exige
 * acrescentar o arquivo aqui, o que é decisão visível — não um `"use client"` digitado sem pensar.
 *
 * ⚠️ **TODA VARREDURA LÊ CÓDIGO SEM COMENTÁRIO** (regra 9.1.1 do `CLAUDE.md`). O cabeçalho de quase
 * toda página desta fatia **fala** de marcador de cliente e de `await` em laço, para explicar por que
 * não os tem; um teste que confunda a menção com o uso ensina a apagar a documentação para ficar
 * verde — que é o contrário do que estes requisitos querem.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";

import { describe, expect, it } from "vitest";

const RAIZ = process.cwd();

/**
 * As folhas de cliente de `app/**`, e o que cada uma justifica.
 *
 * ⚠️ **TODAS SÃO FORMULÁRIO OU AÇÃO**, e nenhuma é página. Interação de formulário — digitar,
 * escolher, abrir diálogo, chamar a Server Action e tratar a recusa — não existe no servidor.
 */
const FOLHAS_DE_CLIENTE: Readonly<Record<string, string>> = {
  /*
   * Spec 022 (Bloco 7, D-2): a página própria da disciplina (servidor) importa os painéis direto — até ali eles eram
   * folha só por estarem abaixo de `GradeDeDisciplinas`, e o `next build` acusou o `useRouter` num módulo de servidor.
   */
  "app/(app)/disciplinas/paineis/FormularioDeDisciplina.tsx":
    "o cadastro da disciplina, na página própria",
  "app/(app)/disciplinas/paineis/DialogoDeExclusao.tsx":
    "a exclusão com o código digitado, em diálogo",
  "app/(app)/disciplinas/paineis/PainelDeUnidades.tsx": "as UEs, com edição em diálogo",
  "app/(app)/disciplinas/paineis/PainelDeAvaliacoesDoCurriculo.tsx":
    "as avaliações do currículo, em diálogo",
  "app/(app)/disciplinas/paineis/SituacaoDaDisciplina.tsx": "desativar e reativar a disciplina",
  // Spec 022 (Bloco 7, D-10): abrir a página Avisos marca as chaves como vistas, no navegador.
  "app/(app)/avisos/MarcarComoVistos.tsx": "o visto dos avisos, guardado no navegador",
  // Bloco 31 (DS-005): os quadros abertos da página Avisos, escritos na URL (?abertos=).
  "app/(app)/avisos/LembrarQuadrosAbertos.tsx":
    "os quadros abertos dos avisos, escritos na URL (?abertos=)",
  // Bloco 32 (resposta 5): a ciência do aviso, guardada no navegador, tira o aviso do número do sininho.
  "app/(app)/avisos/CienciaDoAviso.tsx": "a ciência dos avisos, guardada no navegador",
  // ── Épico 7 (spec 035): os cronogramas ─────────────────────────────────────────────────────
  "app/(app)/cronograma/AbasDoCronograma.tsx": "as abas das visões, escritas na URL (?visao=)",
  "app/(app)/cronograma/AlternanciaDeModo.tsx":
    "Previsto | Executado | Comparação, na URL (?modo=)",
  "app/(app)/cronograma/EscolhaDaTurma.tsx": "o SeletorTurma canônico escrevendo ?turma=",
  "app/(app)/cronograma/EscolhaDoInstrutor.tsx":
    "o SeletorInstrutor canônico escrevendo ?instrutor=",
  "app/(app)/cronograma/EscolhaDaDisciplina.tsx":
    "a disciplina (pelo nome) escrevendo ?disciplina=",
  "app/(app)/cronograma/EscolhaDaSala.tsx":
    "a sala do diálogo de alocação (arquivo próprio pelo gotcha 12)",
  "app/(app)/cronograma/GradeDoCronograma.tsx":
    "a grade da aba CRONOS com a célula editável pelo Admin (FR-004)",
  "app/(app)/cronograma/TabelaDoAno.tsx":
    "a tabela semanal do ano com os subitens expansíveis (+/−)",
  "app/(app)/cronograma/BuscaNaLista.tsx": "a busca da lista Datas dos cursos, na URL (?busca=)",
  "app/(app)/cronograma/DialogoDeAlocacao.tsx":
    "a alocação de sala em diálogo, com o alerta de sobreposição",
  "app/(app)/cronograma/EditorDoPrevisto.tsx":
    "a edição completa do previsto: a barra da grade e a da linha escolhida (US10)",
  "app/(app)/cronograma/DialogoDaLinha.tsx":
    "editar a linha e dividir a disciplina em subitens (US10)",
  "app/(app)/cronograma/DialogoDaNovaLinha.tsx":
    "incluir linha de extraclasse, AD, TR, LP ou FE (US10)",
  "app/(app)/cronograma/DialogoDaSemanaEspecial.tsx": "marcar e desmarcar a semana especial (US10)",
  "app/(app)/cronograma/FiltrosDeApoinstDoCronograma.tsx":
    "spec 035 (D-E20): os filtros do cronograma de APOINST, na URL (?curso=&meio=&situacao=)",
  "app/(app)/cronograma/CriarCronograma.tsx":
    "criar o cronograma da turma sem previsto: do currículo ou copiando outra turma (US9)",
  "app/print/cronograma/TemaClaroNaImpressao.tsx":
    "o papel sem tema escuro, sem tocar na preferência guardada",

  // ── Épico 3: autenticação ──────────────────────────────────────────────────────────────────
  "app/(auth)/login/FormularioDeLogin.tsx": "entrar: campo, envio e a recusa de credencial",
  /*
   * ⚠️ **O CONVITE SAIU DO SISTEMA em 03/10/2026** (decisão de Bernardo Villas Boas): o Admin cadastra
   *    direto, com senha gerada no servidor. `FormularioDeConvite.tsx` e `AcoesDeUsuario.tsx` — que
   *    reunia as ações numa célula da tabela — foram **apagados**, não desligados.
   */
  /*
   * ⚠️ **A RECUPERAÇÃO DE SENHA SAIU em 03/10/2026**, com o e-mail: as duas folhas de
   *    `app/(auth)/recuperar-senha/` foram **apagadas**, não desligadas.
   */
  "app/(app)/admin/usuarios/BuscaDeUsuarios.tsx": "a busca da lista, escrita na URL",
  "app/(app)/admin/usuarios/AvisoDaLista.tsx": "a resposta das ações da lista, acima da tabela",
  "app/(app)/admin/usuarios/AcoesDaLinha.tsx":
    "redefinir senha, desativar/reativar e excluir, com diálogo, direto na linha",
  "app/(app)/admin/usuarios/SelecoesDaConta.tsx": "perfil e escopo: as duas escolhas fechadas",
  "app/(app)/admin/usuarios/CamposDaConta.tsx": "os campos comuns a cadastrar e editar",
  "app/(app)/admin/usuarios/novo/FormularioDeCadastro.tsx":
    "cadastrar conta e mostrar a senha uma vez",
  "app/(app)/admin/usuarios/[id]/FormularioDaConta.tsx": "editar nome, perfil, escopo e vínculos",
  "app/(app)/admin/usuarios/[id]/AcoesDaConta.tsx": "redefinir senha, desativar e reativar",

  // ── Bloco 13 (spec 028): a abertura com a moeda na raiz ─────────────────────────────────────
  "app/AberturaComMoeda.tsx":
    "a animação da moeda: aba visível, Esc, clique, movimento reduzido e a API de animação nativa",

  // ── Épico 4: vitrine e panorama ────────────────────────────────────────────────────────────
  "app/estilo/amostras.tsx": "as amostras interativas da vitrine",
  "app/(app)/inicio/FiltroDoPanorama.tsx": "o recorte do panorama, escrito na URL",
  /* Bloco 11 (RD-7) e spec 029 (FR-008): o papel do DSA publicado enquadrado na janela, e a semana dele na URL. */
  "app/(app)/inicio/EscalaDoPapel.tsx":
    "a escala do papel do DSA pela largura e pela altura disponíveis na janela (ResizeObserver e resize)",
  "app/(app)/inicio/EscolhaDaSemana.tsx":
    "a semana dos DSA publicados: anterior, seguinte e o calendário, na URL",

  // ── Spec 014, PR 2: os cards de AEC, TAD e TR ───────────────────────────────────────────────
  // ── Spec 014, PR 5: a aba «Avaliações» da turma (R-12) ──────────────────────────────────────────
  "app/(app)/turmas/[turma]/ExclusaoComRegistros.tsx":
    "spec 035 (D-E21): o diálogo do Admin para excluir a turma COM registros, com as contagens e o código digitado",
  "app/(app)/turmas/[turma]/AbasDaTurma.tsx":
    "a barra de abas Ficha · Avaliações, escrita na URL; o conteúdo das duas chega desenhado do servidor",
  "app/(app)/turmas/[turma]/DefinirTempoArbitrado.tsx":
    "definir tempo, confirmar sugestão e nomear a UE de uma avaliação do currículo; as ações chegam por propriedade",
  // ── Spec 014, emenda de 15/10/2026 (decisão de 16/10/2026) ─────────────────────────────────────
  "app/(app)/turmas/[turma]/JuntarComoSessao.tsx":
    "«juntar como sessão da mesma prova»: abrir, escolher a prova e gravar é interação; a ação e as candidatas chegam por propriedade",
  "app/(app)/turmas/[turma]/EdicaoDoPrevisto.tsx":
    "editar o previsto do PROENS de um card: abrir, digitar e gravar é interação; a ação chega por propriedade",
  "app/(app)/atividades/EdicaoDoEvento.tsx":
    "spec 035 (D-E20): incluir, alterar e vincular lançamento do evento do catálogo das APOINST (diálogo)",
  "app/(app)/atividades/AcoesDoCatalogo.tsx":
    "spec 035 (D-E20): as ações da linha do catálogo das APOINST",
  "app/(app)/atividades/FiltrosDeAtividades.tsx": "os filtros de /atividades, na URL",
  /* Bloco 18 (spec 033, RA-5 e RA-6): as Palestras e a APOINST — a ficha da turma, o DSA (só leitura) e o módulo. */
  "app/(app)/atividades/QuadroDePalestras.tsx":
    "spec 033: as AEC previstas e as avulsas (TabelaDensa) e a resposta da marcação à mão",
  "app/(app)/atividades/QuadroDeApoinst.tsx":
    "spec 033: a APOINST planejada (TabelaDensa), Desativar/Reativar com confirmação e a resposta",
  "app/(app)/atividades/FormularioDeApoinst.tsx":
    "spec 033: Nova APOINST e Editar, em diálogo, com os seletores únicos de turma e de instrutor",
  "app/(app)/atividades/MarcacaoAMao.tsx":
    "spec 033: Registrar cumprimento / Desfazer, em diálogo, com a justificativa",
  "app/(app)/atividades/FiltrosDoPlanejado.tsx":
    "spec 033: os filtros das abas Palestras e APOINST, na URL",
  /* Bloco 18 (spec 033, FR-006.4): Editar · Desativar · Excluir da linha da lista — a confirmação e o pedido são interação. */
  "app/(app)/atividades/AcoesDaListaDeAtividades.tsx":
    "spec 033: as ações da linha da lista de atividades e, envolvendo a tabela, o diálogo único de confirmação (TD-009); a exclusão (a do cartão do DSA) chega por propriedade",
  "app/(app)/atividades/AbasDeAtividades.tsx": "spec 023: as abas Atividades e Calendário, na URL",
  "app/(app)/atividades/PainelDoCalendario.tsx":
    "spec 023: a lista do calendário, com as ações por linha e a resposta acima dela",
  "app/(app)/atividades/DialogoDaLinha.tsx":
    "spec 023: cadastrar e editar uma linha do calendário, em diálogo",
  "app/(app)/atividades/ExcluirDoCalendario.tsx":
    "spec 027: o Excluir da linha do calendário — o alerta com o impacto lido ao abrir e a confirmação; as ações chegam por propriedade",
  "app/(app)/atividades/EscolhaDeTurmas.tsx": "spec 023: as turmas escolhidas, por marcação",
  "app/(app)/atividades/PararDiaDoCalendario.tsx":
    "spec 023: «Parar dia» de todas as turmas, em diálogo",
  "app/(app)/turmas/[turma]/dsa/FormularioDeParada.tsx":
    "spec 040: a licença e a parada, o mesmo formulário na barra e no cartão — escolhas e confirmação são interação",
  "app/(app)/turmas/[turma]/dsa/PecasDoCartao.tsx":
    "spec 040: o «Mais opções» recolhe e abre, e o pé do cartão — folhas dos formulários do DSA",
  "app/(app)/turmas/[turma]/dsa/ControleDeParadas.tsx":
    "«Parar dia» e «Desfazer»: formulário e confirmação são interação; as ações chegam por propriedade",

  // ── Épico 5 (c): instrutores ───────────────────────────────────────────────────────────────
  "app/(app)/instrutores/AtualizarAoHabilitar.tsx":
    "escuta o aviso de habilitação gravada em outra aba (spec 043); não desenha nada",
  "app/(app)/instrutores/FiltrosDeInstrutores.tsx": "os filtros da listagem, na URL",
  /*
   * ⚠️ **AS TRÊS FOLHAS DO LANÇAMENTO (spec 013, PR 2).** `EscolhaSimples` existe por causa da
   * guarda `SC-002`: um arquivo com `<select` que também cite quem ministra conta como **segundo
   * construtor de seletor**, e a `RN-ANT-01` é de *Risco: Alto* valendo por ponto único. O remédio
   * é o do gotcha 12 — o campo de escolha comum vai para arquivo próprio.
   */
  /* Bloco 22 (spec 038, TC-036): os demais instrutores pelo seletor canônico e por nome livre. */
  "app/(app)/turmas/[turma]/dsa/DemaisInstrutores.tsx":
    "escolher no seletor do cadastro, digitar o nome livre e retirar um nome são interação; a lista chega por propriedade",
  "app/(app)/turmas/[turma]/dsa/EscolhaSimples.tsx":
    "o campo de escolha dos domínios administráveis — separado para não virar um segundo construtor de seletor (`SC-002`)",
  "app/(app)/turmas/[turma]/dsa/FormularioDeLancamento.tsx":
    "o formulário do bloco: escolher, pré-preencher e gravar é interação; a ação chega por propriedade",
  "app/(app)/turmas/[turma]/dsa/PainelDeLancamento.tsx":
    "guarda só qual célula está escolhida — estado efêmero de tela, que o guia manda deixar fora da URL",
  /*
   * `RN-RESP-1` (emenda de 15/10/2026): o instrutor do cadastro OU o «outro responsável (nome livre)», usado pelo
   * formulário e pelo cartão. Só desenha o que `regraDoResponsavel` decide; escolher e digitar são interação.
   */
  "app/(app)/turmas/[turma]/dsa/ResponsavelOuNomeLivre.tsx":
    "o seletor canônico do cadastro e o campo de nome livre de um papel — digitar e escolher são interação",
  /*
   * ⚠️ **A FOLHA DO PR 4.** Mover por teclado, editar e excluir são interação de formulário, e as
   * três ações **chegam por propriedade** — nunca por `import` de `@/lib/acoes/`, que é a proibição
   * do Princípio XI.
   */
  "app/(app)/turmas/[turma]/dsa/AcoesDoBloco.tsx":
    "mover (dia e tempo), editar e excluir um lançamento já na grade — o caminho de TECLADO do `RF-DSA-07`",
  "app/(app)/turmas/[turma]/dsa/NavegacaoDaSemana.tsx":
    "semana anterior/atual/próxima e a coluna de sábado — ela EMPILHA no histórico (`RF-NAV-04`), e empilhar é comportamento de navegador",
  /* Bloco 15 (spec 030, `FR-007`): as abas de versão do DSA — o conteúdo de cada aba é desenhado no servidor. */
  "app/(app)/turmas/[turma]/dsa/AbasDeVersao.tsx":
    "as abas Minuta · Original · ALT N — a aba mora no `?versao=` e EMPILHA no histórico, como as abas da turma",
  /*
   * ⚠️ **ELA ERA SERVIDOR ATÉ 08/10/2026**, e o cabeçalho dela dizia por quê. A cascata das UEs (item 3
   * do comando de correções do DSA) mudou a conta: as colunas da tabela única são funções, e abrir a
   * linha é interação — o estado de qual está aberta é efêmero, e fica no componente.
   */
  /*
   * ⚠️ **ITEM 4 DA CONFERÊNCIA DO PR #40 (08/10/2026).** Editar as assinaturas antes de imprimir é
   * estado efêmero de formulário, e o *Imprimir* precisa lê-lo para montar o endereço do papel —
   * sem Server Action e sem banco: *"imprimiu, imprimiu"*.
   */
  "app/(app)/turmas/[turma]/dsa/AssinaturasEditaveis.tsx":
    "editar as assinaturas só para a impressão, e o botão Imprimir que leva a edição no endereço",
  /* Bloco 11 (RD-6): a publicação da spec 024 e o regime e o Limpar da spec 026, numa barra só no cabeçalho. */
  "app/(app)/turmas/[turma]/dsa/BarraDoDsa.tsx":
    "a barra do DSA: regime, limpar, salvar, descartar, publicar e fazer alteração, com confirmação e diálogos",
  "app/(app)/turmas/[turma]/dsa/PainelDeSituacao.tsx":
    "a situação por disciplina, com a cascata das unidades de ensino — abrir e fechar a linha da tabela única é interação",
  /* Bloco 16 (spec 031): as abas do acompanhamento, a tabela das avaliações e os instrutores adicionais da aula. */
  "app/(app)/turmas/[turma]/dsa/AbasDeAcompanhamento.tsx":
    "as abas Disciplinas · Avaliações · APOINST · Palestras — a aba mora no `?acompanhamento=` e EMPILHA no histórico",
  "app/(app)/turmas/[turma]/dsa/AcompanhamentoDeAvaliacoes.tsx":
    "a situação das avaliações da turma na tabela única, cujas colunas são funções",
  "app/(app)/turmas/[turma]/dsa/InstrutoresAdicionais.tsx":
    "acrescentar e retirar instrutores adicionais da aula pelo seletor canônico (RD-9)",
  "app/(app)/instrutores/TabelaDeInstrutores.tsx": "a grade navegável por teclado",
  "app/(app)/instrutores/FormularioDeInstrutor.tsx": "cadastrar e editar instrutor",
  "app/(app)/instrutores/PainelDeDisciplinas.tsx": "marcar e desmarcar habilitações",
  "app/(app)/instrutores/[codigo]/AcoesDeInstrutor.tsx": "desativar e reativar, com confirmação",
  "app/(app)/instrutores/[codigo]/ExcluirInstrutor.tsx": "a exclusão com código de confirmação",

  // ── Épico 5 (a), PR 2: cursos, turmas, salas e regime ──────────────────────────────────────
  "app/(app)/cursos/FiltrosDoCatalogo.tsx": "os filtros do catálogo, na URL",
  "app/(app)/cursos/FormularioDeCurso.tsx": "cadastrar e editar curso, com o diálogo da sigla",
  "app/(app)/cursos/[curso]/AbasDoCurso.tsx": "trocar de aba escrevendo na URL",
  "app/(app)/cursos/[curso]/AcoesDeSituacao.tsx": "desativar e reativar, com confirmação",
  "app/(app)/cursos/[curso]/SeletorDeTurmaNaUrl.tsx": "escolher a turma escrevendo na URL",
  "app/(app)/cursos/[curso]/editar/FormularioDeVigencia.tsx": "registrar e corrigir vigência",
  // Spec 020 (Bloco 5), C-5: o PDF sobe do navegador direto ao balde (a Vercel corta o corpo da função em 4,5 MB).
  "app/(app)/cursos/[curso]/editar/EnvioDoCurriculo.tsx":
    "carregar o PDF do currículo: janela de arquivo e envio ao balde",
  // Spec 021 (Bloco 6): o currículo em *Editar curso* (ajuste 3 da conferência do PR #82) — escolher na URL, arquivar,
  // criar, editar os dados e os limites, e trocar de parte.
  "app/(app)/cursos/[curso]/editar/SeletorDeCurriculo.tsx":
    "escolher o currículo escrevendo na URL",
  "app/(app)/cursos/[curso]/editar/ArquivarCurriculo.tsx":
    "arquivar e desarquivar, com confirmação",
  "app/(app)/cursos/[curso]/editar/DescartarCurriculo.tsx":
    "descartar o currículo criado por engano, com confirmação",
  "app/(app)/cursos/[curso]/editar/FormularioDeNovoCurriculo.tsx":
    "criar o currículo novo, cópia do vigente",
  "app/(app)/cursos/[curso]/editar/FormularioDoCurriculo.tsx":
    "editar o currículo, com o pedido de justificativa da correção",
  "app/(app)/cursos/[curso]/editar/LimitesDoCurriculo.tsx":
    "declarar, editar e retirar os limites de AEC, TAD e TR, com a justificativa da correção",
  // Bloco 18 (spec 033, RA-2, FR-002.2): as AEC previstas do currículo, com o pedido de justificativa da RC-6.
  "app/(app)/cursos/[curso]/editar/AecPrevistasDoCurriculo.tsx":
    "incluir, editar, desativar e reativar as AEC previstas do currículo em diálogo, com a justificativa da correção",
  "app/(app)/cursos/[curso]/editar/PartesDoCurriculo.tsx": "trocar de parte escrevendo na URL",
  // Spec 025 (Bloco 10, D-28): as abas Cadastro e Currículo de *Editar curso*, na URL.
  "app/(app)/cursos/[curso]/editar/AbasDaEdicaoDoCurso.tsx": "trocar de aba escrevendo na URL",
  // Spec 025 (D-34): registrar e corrigir a vigência do regime em diálogo — aberto ou fechado é estado de tela.
  "app/(app)/cursos/[curso]/editar/DialogoDeVigencia.tsx":
    "abrir o diálogo de registrar ou corrigir a vigência, e fechá-lo quando grava",
  "app/(app)/turmas/FormularioDeTurma.tsx": "criar e editar turma, com o diálogo do limite",
  // Spec 017 (D-COR-3): o TA fora do DSA no detalhe da disciplina — lista, formulário e «Desfazer».
  "app/(app)/turmas/[turma]/TaForaDoDsa.tsx":
    "registrar e desfazer TA fora do DSA — formulário com o seletor único de instrutor",
  // Spec 017 (D-COR-5): arquivar (com o aviso de não concluída) e desarquivar, no cabeçalho da ficha.
  "app/(app)/turmas/[turma]/ArquivarTurma.tsx":
    "os diálogos de «Arquivar turma» e «Desarquivar» — abrir, avisar e gravar pela ação própria",
  "app/(app)/turmas/FiltrosDeTurmas.tsx":
    "os quatro filtros da lista de turmas, escrevendo a URL por `useParametro`",
  "app/(app)/turmas/TabelaDeTurmas.tsx":
    "a tabela densa da lista: ordenar por cabeçalho e ativar a linha são comportamento de navegador",
  "app/(app)/turmas/[turma]/DisciplinasDaTurma.tsx":
    "a seção de disciplinas da ficha — linha expansível ligada a `?aberta=`, com os painéis de período e instrutores",
  "app/(app)/admin/salas/FormularioDeSala.tsx": "acrescentar sala",
  // Spec 011, 29/09/2026 — o próprio cadastro. Os dois são folha porque escolhem arquivo, mostram
  // recusa e prévia; a página que os contém segue servidor.
  "app/(app)/EnvioDeFoto.tsx": "enviar e remover a foto: da própria conta e do instrutor",
  "app/(app)/perfil/FormularioDoNome.tsx": "editar o próprio nome de exibição",
  "app/(app)/perfil/senha/FormularioDeSenhaNova.tsx":
    "trocar a própria senha, com a recusa em português",
  "app/(app)/admin/salas/AcoesDeSala.tsx": "desativar e reativar sala, com o diálogo das turmas",
  // Spec 044, item 1.
  "app/(app)/admin/alertas/InterruptorDoAlerta.tsx": "ligar e desligar o alerta de faixa semanal",
  // Spec 044, item 11.
  "app/(app)/admin/permissoes/TabelaDePermissoes.tsx":
    "a tabela de permissões por perfil: o que se muda fica na tela até gravar",
  // Bloco 18 (spec 033, RA-1, FR-001.3): o catálogo de tipos de atividade, em diálogo.
  "app/(app)/admin/tipos-de-atividade/NovoTipoDeAtividade.tsx":
    "Novo tipo de atividade, em diálogo (nome e classificação padrão)",
  "app/(app)/admin/tipos-de-atividade/AcoesDoTipoDeAtividade.tsx":
    "editar o rótulo e a classificação dizendo quantos lançamentos mudam, desativar e reativar o tipo",
  // Bloco 18 (spec 033, FR-007.1): os filtros da aba Atividades da turma, na URL da ficha.
  "app/(app)/turmas/[turma]/FiltrosDeAtividadesDaTurma.tsx":
    "os filtros da aba Atividades da turma, na URL da ficha (os do módulo, sem turma nem curso)",
  // Conferência do PR #67 (17/10/2026): a aba ativa da Administração pelo caminho do navegador — o
  // layout não é redesenhado ao trocar de aba, e o caminho que ele lia ficava preso.
  "app/(app)/admin/AbasDaAdministracao.tsx":
    "marcar a aba ativa da Administração pelo caminho do navegador (`usePathname`)",

  // ── Épico 5 (b), PR 3: a grade de disciplinas ──────────────────────────────────────────────
  // ⚠️ Os painéis abaixo dela NÃO levam marcador: o `"use client"` marca a FRONTEIRA, e o que é
  //    importado a partir dela já vai para o navegador. Marcar cada painel não mudaria o pacote e
  //    encheria esta lista com arquivos que não são fronteira de nada.
  // ⚠️ Spec 018 (Bloco 3): a grade passou a servir à aba *Disciplinas* do curso, e a cascata curso → turma saiu
  //    (o curso vem do endereço da página) — `CascataDeCursoETurma.tsx` foi apagada com ela.
  "app/(app)/disciplinas/GradeDeDisciplinas.tsx": "filtros, tabela com detalhe e painéis",
  // ── Spec 018 (Bloco 3): a aba Horários do curso ──────────────────────────────────────────────
  "app/(app)/cursos/[curso]/RegimesDoCurso.tsx":
    "os regimes nomeados do curso: novo, editar e inativar, com o formulário abaixo dela",
};

function semComentario(fonte: string): string {
  return fonte.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/(^|[^:])\/\/[^\n]*/g, "$1 ");
}

function arquivosDe(pasta: string): string[] {
  const caminho = resolve(RAIZ, pasta);
  return readdirSync(caminho).flatMap((nome) => {
    const completo = join(caminho, nome);
    if (statSync(completo).isDirectory()) return arquivosDe(relative(RAIZ, completo));
    return /\.tsx?$/.test(nome) ? [relative(RAIZ, completo).replaceAll("\\", "/")] : [];
  });
}

type Arquivo = { readonly caminho: string; readonly codigo: string };

function telas(): Arquivo[] {
  return arquivosDe("app").map((caminho) => ({
    caminho,
    codigo: semComentario(readFileSync(resolve(RAIZ, caminho), "utf8")),
  }));
}

const temMarcador = (codigo: string) => /^\s*"use client";/m.test(codigo);

describe("`FR-041` · nenhuma página nem layout leva marcador de cliente", () => {
  it("há tela para varrer — controle positivo", () => {
    expect(telas().length, "a varredura não achou `app/`").toBeGreaterThan(20);
  });

  it("⚠️ `page.tsx`, `layout.tsx`, `loading.tsx` e as consultas ficam no servidor", () => {
    const violacoes = telas()
      .filter((a) => /\/(page|layout|loading|consulta)\.tsx?$/.test(a.caminho))
      .filter((a) => temMarcador(a.codigo))
      .map((a) => a.caminho);
    expect(
      violacoes,
      `marcador de cliente em página ou layout: ${violacoes.join(", ")}. Ele contamina toda a ` +
        `subárvore de importação, e o erro não aparece no \`tsc\`.`,
    ).toEqual([]);
  });

  it("⚠️ `error.tsx` é a EXCEÇÃO declarada — o Next exige que ele seja de cliente", () => {
    const erros = telas().filter((a) => /\/error\.tsx$/.test(a.caminho));
    expect(erros.length, "nenhum `error.tsx`: a degradação do `RN-DEG-01` sumiu").toBeGreaterThan(
      2,
    );
    expect(erros.every((a) => temMarcador(a.codigo))).toBe(true);
  });

  it("a varredura PEGA um marcador — controle positivo com fonte sintética", () => {
    expect(temMarcador(semComentario('"use client";\nexport default function P() {}'))).toBe(true);
    expect(temMarcador(semComentario('// "use client";\nexport default function P() {}'))).toBe(
      false,
    );
  });
});

describe("`SC-010` · as folhas de cliente de `app/**` são declaradas e contadas", () => {
  const folhas = () =>
    telas()
      .filter((a) => temMarcador(a.codigo))
      .filter((a) => !/\/error\.tsx$/.test(a.caminho))
      .map((a) => a.caminho);

  it("nenhuma folha fora da lista", () => {
    const foraDaLista = folhas().filter((c) => !(c in FOLHAS_DE_CLIENTE));
    expect(
      foraDaLista,
      `folha de cliente não declarada: ${foraDaLista.join(", ")}. Acrescente o arquivo à lista ` +
        `deste teste, com o motivo — a decisão é visível de propósito.`,
    ).toEqual([]);
  });

  it("⚠️ e nenhuma declarada que deixou de existir — lista que envelhece não guarda nada", () => {
    /*
     * ⚠️ `folhas()` É CHAMADA UMA VEZ, e a forma anterior a chamava DENTRO do `filter` — uma
     * varredura por folha declarada. Com 23 declaradas e 87 arquivos em `app/**`, isso relia e
     * limpava de comentário os mesmos 87 arquivos 23 vezes, ~2.000 leituras para responder a uma
     * pergunta. O teste estourava o prazo de 5 s **só na suíte inteira**, com os 71 arquivos em
     * paralelo, e passava sozinho — o modo de falha que mais parece azar e não é.
     * ⚠️ Medido em 26/09/2026: reprovou em DUAS execuções seguidas de `verificar:tudo` e passou
     * nas duas execuções isoladas. O defeito é do teste, não da fronteira que ele mede, e a
     * asserção não mudou — só o número de vezes que ela lê o disco.
     */
    const existentes = folhas();
    const sumidas = Object.keys(FOLHAS_DE_CLIENTE).filter((c) => !existentes.includes(c));
    expect(sumidas, `declarada e sem marcador: ${sumidas.join(", ")}`).toEqual([]);
  });
});

describe("`FR-045` · nenhum `await` dentro de laço em `app/**`", () => {
  /**
   * O primeiro `await` dentro do corpo de um `for`/`while`, se houver.
   *
   * ⚠️ **O CORPO É DELIMITADO POR CHAVES BALANCEADAS**, e não por linha: um `await` três linhas
   * abaixo do `for` pode estar fora dele. Contar por linha daria falso positivo justamente onde a
   * página faz `Promise.all` logo depois de um laço.
   */
  function awaitEmLaco(codigo: string): boolean {
    for (const abre of codigo.matchAll(/\b(for|while)\s*\(/g)) {
      const inicio = codigo.indexOf("{", abre.index + abre[0].length);
      if (inicio === -1) continue;
      let profundidade = 0;
      for (let i = inicio; i < codigo.length; i++) {
        if (codigo[i] === "{") profundidade++;
        else if (codigo[i] === "}") {
          profundidade--;
          if (profundidade === 0) {
            if (/\bawait\b/.test(codigo.slice(inicio, i))) return true;
            break;
          }
        }
      }
    }
    return false;
  }

  it("⚠️ uma consulta por linha é o que faz a tela ficar lenta sem nada ter mudado", () => {
    const violacoes = telas()
      .filter((a) => awaitEmLaco(a.codigo))
      .map((a) => a.caminho);
    expect(
      violacoes,
      `\`await\` dentro de laço: ${violacoes.join(", ")}. Consultas independentes vão num ` +
        `\`Promise.all\` só (\`FR-012\`).`,
    ).toEqual([]);
  });

  it("a varredura PEGA o defeito, e não pega o que só parece — controle positivo", () => {
    expect(awaitEmLaco("for (const t of turmas) { const r = await ler(t); }")).toBe(true);
    expect(awaitEmLaco("while (fila.length) { await passo(); }")).toBe(true);
    // ⚠️ `await` DEPOIS do laço não é `await` no laço.
    expect(awaitEmLaco("for (const t of turmas) { soma += t.n; }\nconst r = await tudo();")).toBe(
      false,
    );
    expect(awaitEmLaco("const r = await Promise.all(turmas.map((t) => ler(t)));")).toBe(false);
  });
});

describe("`SC-007` · a regra de cor vale nas telas, e não só nos componentes", () => {
  it("nenhuma tela escreve cor à mão nem usa a paleta padrão", () => {
    /*
     * ⚠️ O PORTÃO É O ESLint, e ele já barra as duas formas no repositório inteiro. O que este caso
     *    acrescenta é a CONTAGEM sobre `app/**`, com o arquivo no erro — a mesma metade que
     *    `fronteira-componentes.test.ts` acrescenta sobre `components/`.
     */
    const literal = /#[0-9a-fA-F]{3,8}\b|\b(?:rgb|rgba|hsl|hsla)\(/;
    const paleta =
      /\b(?:text|bg|border|ring|fill|stroke|from|via|to|decoration|outline|shadow|accent|caret|divide|placeholder)-(?:slate|gray|grey|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)(?:-\d{2,3})?\b/;
    const violacoes = telas()
      .filter((a) => literal.test(a.codigo) || paleta.test(a.codigo))
      .map((a) => a.caminho);
    expect(
      violacoes,
      `cor fora do ponto único: ${violacoes.join(", ")}. Toda cor vem de \`app/globals.css\`.`,
    ).toEqual([]);
  });
});
