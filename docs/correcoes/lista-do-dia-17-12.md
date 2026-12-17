# Lista de correções de 17/12/2026

Combinado com Bernardo: as correções do dia se juntam aqui e viram **um bloco só, com um preview só**, quando ele disser
que está ok no fim do dia. Nada vira PR antes disso. O que já está feito fica no ramo local `feat/BLOCO-32-respostas-17-12`,
sem envio.

## Respostas às perguntas da rodada dos agentes (17/12, manhã)

| # | Pedido | Situação no ramo |
|---|---|---|
| 2 | Barra com as marcas do previsto e do máximo em AEC, TAD e TR, no lugar do anel | feito |
| 3 | Semana vazia não salva nem publica; o DSA não lança antes do início nem depois do fim da turma | a fazer (muda a RD-5 e o aviso de lançamento fora do período: confirmar a regra com ele por escrito) |
| 4 | Papel do DSA pela largura abaixo de 768 px, com rolagem | feito |
| 5 | O sininho conta só os avisos sem ciência; «Ciente» em cada aviso e «Ciente de todos» em cada quadro; o aviso fica na lista até resolver | feito (ciência guardada no navegador) |
| 6 e 7 | Encarregado e Ajudante da Adm. Acadêmica iguais, com tudo do Operador | feito (migration, portão 9.4) |
| 8 | Orientação Pedagógica edita só avaliações e lê o resto | feito (migration, portão 9.4) |
| 9 | Só o Admin vê as contas | feito: a aba Usuários some para os outros; a leitura de nomes fica, porque as assinaturas do DSA dependem dela |
| 10 | Emenda no documento 01 com as permissões do operador de 16/12 e as de hoje | feito (seção 2.5.1a) |
| 11 | Módulo Alunos: dados individuais (foto e dados profissionais, sem pessoais), limitado ao efetivo da turma, notas e histórico escolar; a Orientação Pedagógica lança as notas | feito (plano, épico 4) |
| 12 | Avaliação Externa: planilhas do Drive de corpo docente, corpo discente e a outra (infraestrutura não) | feito: `docs/correcoes/avaliacao-externa-indicadores.md` (a outra é a ODP) |

## Rodada nova dos agentes

| Pedido | Situação |
|---|---|
| Nova rodada de Design, Fluxo de trabalho e Desempenho, com a **meta de toda página abrir em menos de 1 s** | em andamento, com Segurança e Testes |

## Cliques a menos (agente de Fluxo de trabalho; Bernardo: «Todas», 17/12)

| Tarefa | Hoje | Meta | O que muda |
|---|---|---|---|
| Lançar e salvar a 1ª aula de turma futura | 11 | 7 | DSA no período da turma (feito no Bloco 31) e o clique perdido |
| Cadastrar turma | 9 | 7 | «Nova turma» também na lista de Turmas, com o curso escolhido ali |
| Cadastrar instrutor | 9, rolando 1.812 px | 8, sem rolar | cadastro curto com os obrigatórios; o resto na ficha |
| Trocar o instrutor de uma disciplina | 10 | 8 | o nome na coluna Instrutores abre a troca |
| Acertar as datas da turma | 5 | 5 (3 no ano corrente) | o clique perdido |
| Preencher o cronograma | 3 + 1 por célula | 3 | preencher as células de uma vez |
| Lançar palestra | 12 | 9 | «Palestra» à vista no lançamento, fora do botão «AEC» |
| Imprimir a ficha do instrutor | 4 | 3 | o botão Imprimir à vista na ficha |
| Clique perdido depois de trocar o ano em Turmas | — | 0 | conferir à mão e corrigir o seletor de ano |

**Resultado (17/12, noite):**

| Tarefa | Antes | Agora | Observação |
|---|---|---|---|
| Lançar a 1ª aula de turma futura | 11 | 7 | DSA no período da turma (Bloco 31) e o clique perdido |
| Cadastrar turma | 9 | 9 (8 com o curso já filtrado) | «Nova turma» na lista de Turmas; 7 exigiria preencher ano e situação pela pessoa, e a FR-015.1 proíbe |
| Cadastrar instrutor | 9, rolando 1.812 px | 9, sem rolar | cadastro curto; 8 tiraria a especialidade, obrigatória pela RN-INST-03 |
| Trocar o instrutor de uma disciplina | 10 + 1 perdido | 9 | o nome abre a linha e a troca de uma vez |
| Acertar as datas da turma | 5 + 1 perdido | 5 | o clique perdido |
| Preencher o cronograma | 3 + 1 por célula | 3 | Tab e Enter gravam e abrem a próxima célula |
| Lançar palestra | 13 | 10 | botão «Palestra» ao lado dos tipos |
| Imprimir a ficha do instrutor | 4 | 3 | ícone de imprimir em cada linha da lista |
| Clique perdido em Turmas | 1 | 0 | a causa era o aviso das turmas EAD, que abria sozinho e empurrava a tabela entre o apertar e o soltar do botão |


## Agentes novos (Bernardo, 17/12)

| Pedido | Situação |
|---|---|
| Agente de **Segurança e dados** (permissões, RLS, acessos, LGPD) e agente de **Testes** (tarefas do dia a dia antes de cada bloco), no fluxo como os outros | criados e no fluxo; rodam junto com a rodada do fim do dia |

## Assinaturas do DSA pelo cadastro (Bernardo, 17/12, noite)

| Pedido | Situação |
|---|---|
| Posto ou graduação e função (ex.: «Encarregado da Divisão de Administração Acadêmica», «Auxiliar da Divisão de Administração Acadêmica», «Encarregado da Seção de Cursos Regulares») entram no cadastro do usuário; o DSA puxa sozinho nome completo, posto e função de quem salvou e de quem publicou, sem digitar de novo | a fazer (coluna nova em `usuarios`: migration que só acrescenta) |

## Defeito no DSA (Bernardo, 17/12, noite)

| Pedido | Situação |
|---|---|
| DSA da CAHO 2027, primeira semana: as caixas de texto do preenchimento ficam umas sobre as outras e as letras se sobrepõem. Antes não acontecia: provável regressão recente (Blocos 30 ou 31) | a investigar e corrigir; o agente de Testes confere |

## Rodada da noite (Bernardo, 17/12, 20h)

Tudo junto, de uma vez: as correções desta lista **mais** a LIQ (lista de instrutores qualificados) e a OS de Instrutoria, especificadas
na thread "Especificar LIQ e OS de Instrutoria". Começa depois do ok dele.

## Rodada dos cinco agentes (17/12, noite)

Relatórios fora do git, em `docs/critica/2026-12-17-*-bloco-32/`. O que foi corrigido no próprio bloco:

| Agente | Achado | O que mudou |
|---|---|---|
| Segurança | SG-01, grave: qualquer perfil gravava na própria conta nome, posto, função e instrutor ligado (e assinaria o DSA com eles) | o porteiro do banco só deixa o Admin; o primeiro vínculo da credencial continua livre (teste 170, 9 de 9) |
| Segurança | SG-03: o NIP da OS aparecia na prévia para quem só lê | o NIP só para quem emite |
| Design | DS-001: a barra de AEC, TAD e TR não aparecia | a barra ganhou largura |
| Design | DS-002: o papel do DSA no celular saía com letra de 4 a 5 px | escala 1, rolando de lado |
| Design | DS-004: tabelas estouravam a largura em 390 px | texto oculto contido na tabela; abas da Administração rolam |
| Design | DS-006: AEC e Palestra pressionados juntos | só a Palestra |
| Fluxo | FX-102 e FX-103: a LIQ e a OS deixavam fora as turmas arquivadas (de 110 a 439 aulas por trimestre em 2026) | a arquivada (concluída) conta; só sai das pendências |
| Desempenho | TD-009: Atividades perto de 1 s | um diálogo só e dicas sob demanda; o tempo quase não mudou (cerca de 0,97 s): o peso são as 291 linhas |
| Testes | TS-001: o teste da Palestra esperava o AEC pressionado | teste ajustado |

**Ficam para decisão ou para o próximo bloco:** Atividades abrir com um recorte (mês ou trimestre) ou com «Mostrar mais», porque muda o que a tela mostra; SG-02 (Chefe do DE, Encarregado e Ajudante leem e-mail e último acesso das outras contas, anterior ao bloco); FX-101 (o link cortado na borda de baixo da lista de Turmas perde o clique); FX-104 (a Orientação Pedagógica ainda não tem tela de avaliações para escrever); FX-105 (o menu Administração leva os outros perfis a uma página recusada); DS-003, DS-005, DS-007 a DS-010 (avisos com a contagem «sem ciência», Imprimir da LIQ no canto, botões «Ciente», o cartão da conta, a coluna de ações presa à direita, contraste do texto tênue); TS-002 (o Operador liga alertas: a permissão foi dada pela tela em 16/12 e passou ao Encarregado e ao Ajudante). As caixas sobrepostas no DSA da CAHO 2027 não foram reproduzidas em 9 larguras.
