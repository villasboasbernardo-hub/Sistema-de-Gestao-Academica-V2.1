# Teste crítico — dsa — 2026-12-09 21:48

Base: cópia do remoto `remoto-20261208-182750.sql` · commit 5392e97 · ramo feat/BLOCO-20-testador-critico · app local 3200 (build de produção, Supabase local)
Personas: Operador, Ajudante, Encarregado da Divisão, Encarregado de Curso, Visualização (Admin só explorado, sem nota) · Tarefas: 10 · Telas visitadas: 6 rotas distintas, 22 medições

## Nota geral: 4,3/10
| Persona | Nota | Pior tarefa |
|---|---|---|
| Operador (peso 2) | 3,7 | O1 — o Início diz "Você não tem acesso a este conteúdo" (1,3) |
| Ajudante | 7,3 | A4 — imprimir o DSA (7,3) |
| Encarregado da Divisão (peso 2) | 3,0 | E1 — Início sem acesso (1,3) |
| Encarregado de Curso | 4,3 | C1 — Início sem acesso; só chega pela lista de Turmas (4,3) |
| Visualização | 4,9 | V1 — Início sem acesso no celular (1,3) |
| Admin | — | não pontuado (só exploração: o Início dele abre) |

## As 5 mudanças de maior impacto
1. **As leituras pesadas estouram o limite de 8 s do banco e derrubam o Início de todo perfil que não é Admin** — `chd_da_turma_ate` leva 1,9–4,9 s sozinha e `chd_da_turma_na_etapa_ate` estoura (57014) até para o Admin; somadas na mesma página, o Início de 5 perfis mostra "Você não tem acesso" → tornar essas funções/views baratas (o alcance é recalculado por linha: `alcanca_turma` → `alcanca_curso` → `cursos_do_usuario` → `usuario_atual`) e medir o tempo por perfil (aceite: Início usável em ≤ 2 s para Operador, Encarregado e Visualização sobre a cópia do remoto, 0 respostas 500 no gateway) · esforço G
2. **Erro de leitura não pode virar "não há" nem "sem permissão"** — no DSA da CAHO 2026 a mesma URL mostrou, em 5 cargas, grade com 9 tempos e horário, grade com 6 tempos numerados e "Este curso não tem vigência de regime", "Esta turma não tem disciplina com carga horária prevista" (são 21 / 1.668 TA) e "Nenhuma disciplina lançada" com 4 TA salvos → toda leitura que falha diz "não consegui ler X" no lugar do número, e nunca uma frase de ausência (aceite: com a falha provocada, nenhuma frase de "não há"/"sem acesso" aparece) · esforço M
3. **Não deixar publicar nem lançar com a semana lida pela metade** — o diálogo "Publicar a semana?" abre com o aviso "Parte da semana não pôde ser lida"; a lista de UE some quando as unidades não foram lidas e o operador só consegue lançar "Sem unidade de ensino" → bloquear Publicar/Salvar e o formulário enquanto houver leitura faltando, com "recarregar" (aceite: com leitura incompleta, Publicar fica indisponível com o motivo na dica) · esforço P
4. **Mostrar, na lista de Turmas e no Início, a situação do DSA da semana de cada turma** — hoje nenhuma tela responde "quais DSA estão pendentes/aguardando publicação" (O1 e E4); a coluna "DSA" de `/turmas` é só um link → trocar o link pelo selo da semana (Em preenchimento · Registrado · Publicado · ALT N) e um aviso no sininho para semana passada sem publicar (aceite: o Encarregado vê as turmas sem DSA publicado da semana em 0 cliques) · esforço M (novidade)
5. **O formulário não pode mudar o que a pessoa não pediu** — escolher a UE troca "Quantos tempos" sozinho para até 4 (`FormularioDeLancamento.tsx:550`); no teste, uma aula começada no 3º tempo virou bloco de 4 TA atravessando o almoço; e o cartão lançado não apareceu na grade até recarregar → manter o valor digitado (sugerir ao lado, não trocar) e mostrar o cartão "não salvo" assim que o servidor responder (aceite: escolher UE não altera o campo; o cartão aparece em ≤ 2 s) · esforço P

## Achados
Contagem: bloqueia 5 · atrapalha 9 · cosmético 5 · questiona decisão 2

### TC-001 · O Início de todo perfil que não é Admin diz "Você não tem acesso a este conteúdo" · bloqueia · desempenho
- **Persona / tarefa:** Operador, Encarregado, Ajudante, Encarregado de Curso, Visualização · O1, E1, C1, V1
- **Tela:** Início (`/inicio`), 1366, 1920 e 390, claro e noturno
- **Passos:** 1. Entrar com qualquer conta que não seja Admin. 2. Abrir o Início.
- **O que acontece:** só o título "Início" e o estado vazio "Você não tem acesso a este conteúdo — Existe dado aqui — o seu perfil não alcança. Fale com o Admin". O Admin, no mesmo banco, vê os cartões e a CAHO 2026 com 1634/1668 TA (98 %). A causa não é permissão: o gateway local registra `POST /rest/v1/rpc/chd_da_turma_ate 500` e `chd_da_turma_na_etapa_ate 500`, e o log do Postgres traz `canceling statement due to statement timeout` dentro de `app.uid_atual()` → `app.usuario_atual()` → `app.cursos_do_usuario()` → `alcanca_curso` → `alcanca_turma` → `chd_da_turma_ate`. `app/(app)/inicio/page.tsx:232-238` transforma qualquer erro dessas leituras em "sem-permissao".
- **O que deveria acontecer:** o painel de turmas, como para o Admin.
- **Medida:** 5 de 5 perfis não-Admin sem Início (verificado também com 2 recargas seguidas do Operador). Chamadas isoladas (sessão real, uma por vez): `chd_da_turma_ate` 1.941 ms (Admin), 4.887 ms (Operador), 2.567 ms (Encarregado); `chd_da_turma_na_etapa_ate` 8.0xx ms e erro 57014 nos três perfis, **inclusive Admin**; `vw_instrutor_carga_anual?ano=2026` 5.102 ms (Admin), 8.047 ms e 57014 (Operador). Tempo até usável do Início: 11,6–13,9 s (meta 2 s).
- **Evidência:** `capturas/inicio--1366--claro.png`, `inicio--390--claro.png`, `inicio--1366--escuro.png`; `metricas.json` → `consultas_isoladas_ms`; trecho do gateway acima.
- **Sugestão:** (a) tirar o recálculo de alcance por linha dessas funções (ler `cursos_do_usuario()` uma vez, numa CTE ou função `stable` que o planejador não repita) e medir; (b) `chd_da_turma_na_etapa_ate` não pode estourar nem sozinha; (c) separar "falhou a leitura" de "sem permissão" no Início (ver TC-002).
- **Critério de aceite:** sobre a cópia do remoto, Início usável em ≤ 2 s e 0 respostas 5xx no gateway para os nove perfis; nenhuma chamada da tela acima de 1 s isolada.
- **Esforço / ganho:** G · todos os usuários reais do sistema hoje (4 contas de Ajudante e 1 de Encarregado no remoto), toda vez que entram.
- **Nota:** medido no Docker desta máquina; o remoto não foi medido (regra 1). O limite de 8 s é o mesmo no Supabase hospedado.

### TC-002 · O DSA esconde a falha de leitura atrás de frases de "não há" e muda de forma entre uma carga e outra · bloqueia · dados
- **Persona / tarefa:** Operador, Encarregado, Visualização · O2, E4, V3
- **Tela:** DSA (`/turmas/CAHO%202026/dsa`), 1366/1920/390, claro e noturno
- **Passos:** 1. Abrir o DSA da CAHO 2026 como Operador. 2. Recarregar algumas vezes.
- **O que acontece:** em 5 cargas da mesma URL vieram 3 telas diferentes: (a) grade com 9 tempos e horários; (b) aviso "Parte da semana não pôde ser lida (vigências, regime da turma, feriados, unidades da turma, instrutores, aulas por UE, conflitos, TR bloqueantes)", grade com **6 tempos numerados sem horário**, "Este curso não tem vigência de regime que cubra esta semana" (tem: o regime do curso, 9 tempos) e o rascunho lançado minutos antes **ausente**; (c) "Parte da semana não pôde ser lida (ocupação acumulada)". Em todas as cargas do Operador, a aba Disciplinas disse "Esta turma não tem disciplina com carga horária prevista na grade" (a ficha mostra 21 disciplinas, 1.668 TA), e o quadro "Carga horária" disse "Nenhuma disciplina lançada nesta semana" com 4 TA de XVI salvos na semana. O gateway registra `vw_disciplinas_execucao … 500` na carga.
- **O que deveria acontecer:** sempre a mesma grade; onde a leitura falhou, "não consegui ler a situação das disciplinas — recarregar", nunca uma frase de ausência.
- **Medida:** 3 formas diferentes em 5 cargas; 2 frases falsas de ausência por carga; `vw_disciplinas_execucao` da CAHO leva 0,7–1,8 s sozinha e falha junto com as outras.
- **Evidência:** `capturas/falha-passo-12--1366--claro.png` (forma b), `o3-minuta-salva--1366--claro.png` (forma c, com o cartão salvo e "Nenhuma disciplina lançada"), `dsa-semana--390--claro.png`.
- **Sugestão:** cada bloco que depende de leitura falha mostra o estado "não lido" no próprio bloco; a grade nunca cai para "tempos numerados" por falha de leitura do regime (só por ausência real, conferida).
- **Critério de aceite:** com a leitura de `vw_disciplinas_execucao` forçada a falhar, a aba diz "não consegui ler" e não "não tem disciplina"; 10 recargas seguidas dão a mesma grade.
- **Esforço / ganho:** M · todo operador, todo dia de lançamento.

### TC-003 · Na ficha da turma, os cartões dizem 0 TA e "Dentro do previsto" enquanto a tabela abaixo diz 1.634 de 1.668 · bloqueia · dados
- **Persona / tarefa:** Operador · O2 (caminho de primeira vez passa pela ficha)
- **Tela:** Ficha da turma (`/turmas/CAHO%202026`), 1366, claro
- **Passos:** 1. Turmas → CAHO 2026 · Ativa.
- **O que acontece:** cartões "CH prevista 0 TA", "CH executada 0 TA", "CH restante 0 TA", "Progresso — O curso não tem carga curricular lançada em disciplinas" e "Saldo de CH +40 TA · Dentro do previsto"; a tabela da mesma página soma "CH prevista 1668 TA · CH executada 1634 TA". Em `/turmas`, Progresso e Saldo saem "—" nas 3 turmas. Para o Admin o Início mostra 98 %.
- **O que deveria acontecer:** os cartões com os mesmos números da tabela; se a leitura falhou, dizer isso, e o saldo não ser calculado sobre zero.
- **Medida:** 2 valores para a mesma CH na mesma tela: 0 × 1.634 TA executados; 0 × 1.668 TA previstos; veredito "Dentro do previsto" calculado com restante 0.
- **Evidência:** `capturas/ficha-da-turma--1366--claro.png`, `turmas--1366--claro.png`.
- **Sugestão:** mesma causa de TC-001 (`chd_da_turma_ate`); o cálculo do andamento recusa veredito quando a executada não foi lida.
- **Critério de aceite:** com a leitura falhando, os cartões mostram "não lido" e nenhum veredito; com ela funcionando, cartões = rodapé da tabela.
- **Esforço / ganho:** P (a guarda) + G (a causa, em TC-001) · todos os perfis não-Admin.

### TC-004 · "Publicar" fica disponível com a semana lida pela metade · bloqueia · funcionamento
- **Persona / tarefa:** Encarregado · E4
- **Tela:** DSA da CAHO 2026, 1366, claro
- **Passos:** 1. Abrir o DSA (aparece "Parte da semana não pôde ser lida (unidades da turma, ocupação acumulada)"). 2. Clicar no carimbo (Publicar).
- **O que acontece:** o diálogo "Publicar a semana?" abre normalmente, com o aviso de leitura incompleta logo acima. A prévia da mesma semana (`/print/dsa?turma=CAHO+2026&semana=50…`) saiu com o quadro "CARGA HORÁRIA" vazio, apesar dos 4 TA lançados. O retrato publicado é o documento oficial (RP-2) e depois só muda por ALT com justificativa. (Não cliquei em Publicar, para não gerar retrato.)
- **O que deveria acontecer:** Publicar e Salvar indisponíveis, com a dica "parte da semana não foi lida — recarregue".
- **Medida:** 1 clique até o diálogo de publicar com leitura incompleta na tela; quadro de CH da prévia com 0 linhas para 4 TA lançados.
- **Evidência:** `capturas/e4-dialogo-publicar--1366--claro.png`, `previa-do-papel--1366--claro.png`.
- **Sugestão:** `BarraDoDsa` recebe "leitura incompleta" e desliga Publicar/Publicar alteração/Salvar; a prévia mostra a mesma marca.
- **Critério de aceite:** com qualquer leitura da semana falhando, o carimbo fica desabilitado e o papel não sai sem o quadro de CH.
- **Esforço / ganho:** P · quem publica, toda semana; evita ALT de correção.

### TC-005 · A lista de Unidades de Ensino some e o operador só consegue lançar "Sem unidade de ensino" · bloqueia · funcionamento
- **Persona / tarefa:** Operador · O2, O8
- **Tela:** DSA → diálogo Lançar, 1366
- **Passos:** 1. Abrir o DSA numa carga em que o aviso cita "unidades da turma". 2. Clicar num tempo livre. 3. Disciplina XVI. 4. Abrir "Unidade de ensino (opcional)".
- **O que acontece:** a lista não traz as UE (o roteiro não achou a opção "UE 14 — HIDROGRAFIA MILITAR", presente em outra carga com 16 UE); fica só "Sem unidade de ensino", com o aviso amarelo "a CH desta aula não entra no controle por UE". O operador lança assim e a aula fica fora do controle por UE.
- **O que deveria acontecer:** sem a leitura das UE, o formulário avisa "não consegui ler as unidades — recarregue" e não oferece gravar sem UE como se fosse escolha.
- **Medida:** 2 de 2 tentativas de escolher UE falharam em cargas com o aviso (passo 17 de o2, passo 12 de o8); 16 UE na carga sem o aviso.
- **Evidência:** `capturas/o8-ue-escolhida--1366--claro.png`, `o8-sem-topico--1366--claro.png`, `falha-passo-17--1366--claro.png`.
- **Sugestão:** diferenciar "disciplina sem UE" de "UE não lida" no formulário.
- **Critério de aceite:** com a leitura de UE falhando, o formulário mostra o erro e não grava.
- **Esforço / ganho:** P · todo lançamento de aula.

### TC-006 · Toda tela do caminho até o DSA leva de 9 a 23 s para ficar usável · atrapalha · desempenho
- **Persona / tarefa:** todas · O2, A4, C1, E4, V3
- **Tela:** Início, Turmas, ficha, DSA, prévia
- **Passos:** medir cada tela com `percorrer.mjs` (tempo até `main` visível, sem `aria-busy`, rede parada).
- **O que acontece / medida:** Início 11,6–13,9 s; Turmas 10,4–14,4 s; ficha 15,5 s; DSA 15,6–22,9 s (Operador), 20,2 s (Encarregado), 16,8 s (Encarregado de Curso, só 1 curso); prévia 9,2–13,5 s. Meta: 2 s. O caminho mais curto até o formulário de lançamento levou 35 s (O2).
- **Evidência:** `metricas.json` → `telas`; `medicoes/*.json`.
- **Sugestão:** é a mesma causa de TC-001; depois dela, medir de novo antes de otimizar outra coisa.
- **Critério de aceite:** cada tela do caminho ≤ 2 s sobre a cópia do remoto.
- **Esforço / ganho:** G · todos, toda vez.

### TC-007 · Nenhuma tela diz quais turmas estão com o DSA da semana pendente ou aguardando publicação · atrapalha · informacao
- **Persona / tarefa:** Operador · O1; Encarregado · E4
- **Tela:** Início, `/turmas`, `/avisos`
- **Passos:** 1. Procurar, no Início e na lista de Turmas, quais DSA da semana estão sem lançar ou sem publicar.
- **O que acontece:** o Início mostra só os DSA **publicados** (RD-7); `/turmas` tem uma coluna "DSA" que é só um link; os avisos não têm módulo de DSA (`app/(app)/avisos/leitura.ts`). Para saber, é preciso abrir o DSA de cada turma.
- **O que deveria acontecer:** o estado da semana de cada turma visível sem abrir nada.
- **Medida:** 1 tela por turma ativa só para saber o estado (meta: 0 cliques).
- **Sugestão (criar):** na coluna DSA de `/turmas`, o selo da semana corrente (Em preenchimento · Registrado · Publicado · ALT N); aviso no sininho para semana encerrada sem publicar.
- **Critério de aceite:** o Encarregado vê, na lista de Turmas, quais turmas não publicaram a semana, em 0 cliques depois de abrir a lista.
- **Esforço / ganho:** M · Encarregado e Operador, semanalmente.

### TC-008 · Escolher a UE troca "Quantos tempos" sozinho · atrapalha · fluxo
- **Persona / tarefa:** Operador · O2
- **Tela:** DSA → diálogo Lançar
- **Passos:** 1. Tempo livre (3º, TER 08/12). 2. Disciplina XVI. 3. UE 6 (restam 5). 4. Lançar sem olhar o campo de tempos.
- **O que acontece:** o campo, que mostrava 1, passa a 4 (`FormularioDeLancamento.tsx:549-550`: `definirTempos(Math.min(u.restante, 4))`); o bloco gravado tem 4 TA e atravessa o almoço (3 TA de manhã + 1 TA no 6º, "parte 1 de 2 · bloco de 4 TA").
- **O que deveria acontecer:** o campo fica com o que a pessoa escolheu; o "restam N" fica como sugestão ao lado.
- **Medida:** 1 TA pretendido → 4 TA gravados, sem aviso.
- **Evidência:** `capturas/o3-minuta-salva--1366--claro.png` (o bloco de 4 TA), banco local: `registros_aula` `tempos_consumidos = 4` no lançamento do teste.
- **Critério de aceite:** escolher UE não altera "Quantos tempos".
- **Esforço / ganho:** P · todo lançamento com UE.

### TC-009 · Depois de "Lançar", o cartão não aparece na grade · atrapalha · funcionamento
- **Persona / tarefa:** Operador · O2
- **Tela:** DSA da CAHO 2026, 1366
- **Passos:** 1. Lançar uma aula (TER 08/12, 3º tempo). 2. Esperar 5 s.
- **O que acontece:** o diálogo fecha e a grade continua inteira "livre"; o selo segue "Registrado". O lançamento existe (rascunho no banco) e aparece só ao recarregar a página.
- **Medida:** 0 cartões visíveis 5 s depois de lançar; 1 cartão depois de recarregar (com "1 lançamento não salvo").
- **Evidência:** `capturas/TC-009-depois-de-lancar-grade-vazia.png`.
- **Sugestão:** a grade reflete o retorno da ação, mesmo com a releitura lenta; "Lançado — não salvo" visível já.
- **Critério de aceite:** o cartão "não salvo" aparece em ≤ 2 s depois de lançar.
- **Esforço / ganho:** P/M · todo lançamento (risco de lançar duas vezes).

### TC-010 · Os erros do formulário só aparecem num balão do navegador, que some · atrapalha · fluxo
- **Persona / tarefa:** Operador · O8
- **Tela:** DSA → diálogo Lançar
- **Passos:** 1. Tempo livre → Lançar sem nada. 2. Disciplina XVI, sem UE e sem tópico → Lançar.
- **O que acontece:** (1) balão nativo "Please select an item in the list." sobre a Disciplina (no Chromium de teste, em inglês; no Chrome em português sai traduzido), que some sozinho; (2) nada visível: o foco vai ao Tópico, sem mensagem.
- **Medida:** 0 mensagens persistentes junto ao campo em 2 de 2 erros.
- **Evidência:** `capturas/TC-010-balao-nativo.png`, `o8-sem-topico--1366--claro.png`.
- **Critério de aceite:** cada campo obrigatório vazio mostra, abaixo dele, a frase do erro até ser corrigido.
- **Esforço / ganho:** P · operadores novos.

### TC-011 · O diálogo de lançamento corta os campos à direita em 1366 px · atrapalha · layout
- **Persona / tarefa:** Operador · O8
- **Passos:** abrir o diálogo, escolher a disciplina (o diálogo fica rolado).
- **O que acontece:** os campos passam da borda direita do diálogo e o aviso amarelo sai cortado, com o texto da página atrás aparecendo ("O tópic…orte").
- **Evidência:** `capturas/o8-sem-topico--1366--claro.png`, `o8-doze-tempos--1366--claro.png`.
- **Critério de aceite:** em 1366×768, nenhum campo do diálogo ultrapassa a borda.
- **Esforço / ganho:** P · todos que lançam.

### TC-012 · No formulário, as disciplinas saem em ordem alfabética (IX antes de MATFIS, V depois de MATFIS) · cosmético · identidade-visual
- **Persona / tarefa:** Operador · O2
- **O que acontece:** a lista é I, II, III, IV, IX, MATFIS, V, VI…; na ficha da mesma turma a ordem é MATFIS, I, II … XX (ordem natural, decisão da spec 013). Causa: `leitura.ts:581` `.order("cod_disciplina")`.
- **Medida:** 2 ordens diferentes para a mesma lista; IX na 5ª posição.
- **Critério de aceite:** a lista do formulário segue a mesma ordem da ficha (`lib/dominio/ordem-natural.ts`).
- **Esforço / ganho:** P · todo lançamento.

### TC-013 · Letra de 9–10 px na grade do DSA e contraste abaixo do mínimo · atrapalha · acessibilidade
- **Tela:** DSA, todas as larguras
- **Medida:** 86–97 textos abaixo de 14 px por medição; os horários, "intervalo 5 min", o nome de quem ministra e o "N TA" do cartão saem com 9–10 px; axe `color-contrast` ×8 (o "intervalo" em 9 px com `texto-tenue`) e `label-content-name-mismatch` ×4.
- **Evidência:** `medicoes/dsa-tela--operador--1366--claro.json`.
- **Critério de aceite:** nome do instrutor e TA do cartão ≥ 12 px na tela (o papel tem regra própria); 0 violações de contraste.
- **Esforço / ganho:** P · todos que leem o DSA.

### TC-014 · Cinco frases de instrução na tela do DSA · cosmético · linguagem
- **O que acontece:** "Clique num tempo vazio para lançar, ou num cartão para mover, editar e excluir."; "Carga horária acumulada… Clique numa disciplina — ou tecle Enter sobre ela — para abrir as unidades de ensino."; "O que não foi salvo fica guardado, mas não conta em nada (CH, andamento, papel) até «Salvar minuta»."; no diálogo, "Cada opção traz a carga lançada, a prevista e o quanto resta." e "Cada um conta os tempos inteiros na própria carga; a turma conta a aula uma vez."
- **Medida:** 5 frases; 2–4 parágrafos ≥ 20 palavras por medição.
- **Critério de aceite:** nenhuma frase de instrução; a que for necessária vai para a dica de um ícone.
- **Esforço / ganho:** P.

### TC-015 · Em 390 px o cabeçalho se sobrepõe e a barra do DSA vira três linhas de ícones · atrapalha · layout
- **O que acontece:** "Ano" sobre "Administração Acadêmica"; o avatar sai da faixa do cabeçalho; os 15 ícones do DSA em 3 linhas; a grade mostra 2 dias; o cartão corta "bloco de 4…".
- **Evidência:** `capturas/dsa-semana--390--claro.png`, `inicio--390--claro.png`.
- **Critério de aceite:** em 390 px, cabeçalho sem sobreposição.
- **Esforço / ganho:** P · chefia no celular.

### TC-016 · A Visualização vê o botão "Abrir o sábado", do grupo de lançamento · cosmético · permissao
- **Passos:** entrar como Visualização → DSA da CAHO 2026.
- **O que acontece:** a barra mostra navegação, "Abrir o sábado" e "Gerar prévia"; só o primeiro do grupo "Lançamento" aparece. Não verifiquei se ele grava algo (não cliquei).
- **Critério de aceite:** para quem não lança, nenhum ícone do grupo de lançamento; se abrir o sábado é só visualização, ele vai para o grupo de navegação.
- **Esforço / ganho:** P.

### TC-017 · O mesmo `?semana=` quer uma data no Início e um número no DSA · cosmético · linguagem
- **Passos:** abrir `/turmas/CAHO%202026/dsa?semana=2026-11-16`.
- **O que acontece:** "O valor "2026-11-16" não serve para semana: ela vai de 1 a 53. Abrimos a semana corrente." — no Início, `?semana=` é uma data.
- **Critério de aceite:** o mesmo nome de parâmetro aceita o mesmo formato nas duas telas.
- **Esforço / ganho:** P · quem compartilha link.

### TC-018 · Nome de disciplina com "DE DE" no cadastro · cosmético · dados
- **O que acontece:** "XVIII — LEVANTAMENTO HIDROGRÁFICO DE DE CURSO." (CAHO) e "XIII PRÁTICA DE DE CURSO EM MANUTENÇÃO…" (C-Ap-FR) no formulário, na situação e na ficha.
- **Critério de aceite:** nomes corrigidos no cadastro (dado, não código).
- **Esforço / ganho:** P.

### TC-019 · A ferramenta de anonimização destrói o texto das medições · atrapalha · funcionamento (infraestrutura do testador)
- **Tela:** `scripts/critico/anonimizar.mjs` (usado por `percorrer.mjs`)
- **O que acontece:** os nomes das contas de teste ("Testador crítico — Operador", "Conta de desenvolvimento local", e uma conta real chamada "CIAARA-11") entram no dicionário de nomes de pessoa, palavra a palavra; e a troca é aplicada de novo sobre o próprio texto trocado. "Sistema privado", "Operador", "local", "Conta" viram dezenas de `«conta USR-…»` aninhados; o cabeçalho de cada `medicoes/*.md` tem ~700 caracteres de lixo. Além disso, as capturas se chamam pelo nome da tela, sem o perfil: `dsa-semana--1366--claro.png` da Visualização foi sobrescrita pela do Operador.
- **Medida:** 22 de 22 resumos `.md` ilegíveis no título e na lista de textos pequenos; 1 captura perdida por sobrescrita. Rodado sobre CÓPIAS dos três arquivos desta entrega: 1.586 marcas no relatório (29.056 → 69.857 bytes), 1.096 no `achados.json`, 3.706 no `metricas.json`; a linha "Personas:" virou só `«conta USR-DEV-…»` aninhado; saída 0.
- **Evidência:** `medicoes/o1-inicio--operador--1366--claro.md`.
- **Sugestão:** excluir do dicionário as contas `USR-CRITICO-*`, `USR-DEV-LOCAL` e nomes que são sigla/palavra comum; trocar numa passada só (sem reprocessar a saída); pôr o perfil no nome da captura.
- **Critério de aceite:** a palavra "Operador" e "Sistema" sobrevivem; nome de instrutor continua trocado.
- **Esforço / ganho:** P · toda rodada do testador.
- **Consequência nesta rodada:** **não rodei `anonimizar.mjs` sobre `relatorio.md`, `achados.json` e `metricas.json`** — ele transformaria "Operador" e "Encarregado de Curso" em códigos aninhados e deixaria o relatório ilegível. No lugar, conferi os três arquivos contra a lista de nomes de `instrutores` e `usuarios` do banco local (ver "O que não foi testado").

### TC-020 · Login cai na moeda, não no Início · questiona decisão · fluxo
- **Persona / tarefa:** todas · O1, O2
- **O que acontece:** sem destino, o login leva à raiz, que mostra só a moeda animada (~3,5 s) e o botão "Início". Todo caminho até o DSA ganha 1 clique.
- **Medida:** O2 mais curto: 4 cliques da raiz (Início → Turmas → DSA → tempo) contra meta 3.
- **Decisão relacionada:** Bloco 13, spec 028 (abertura com a moeda na raiz).
- **Custo:** +1 clique e ~3,5 s em cada login, para todos os perfis.
- **Sugestão:** a moeda só no primeiro acesso do dia, ou o login ir direto ao Início.

### TC-021 · Semana vazia aparece como "Registrado" · questiona decisão · linguagem
- **O que acontece:** a semana 50 da CAHO 2026, sem nenhum lançamento, mostra o selo verde "Registrado" e, logo abaixo, "Nenhum Tempo de Aula está lançado nesta semana".
- **Decisão relacionada:** D-18, spec 024 ("semana sem rascunho já é Registrada"); RD-5.
- **Custo:** o selo verde lê-se como "feito"; quem olha de passagem não percebe que a semana está vazia.
- **Sugestão:** selo neutro ("Vazia") quando não há lançamento salvo.

## Métricas por tarefa
| Tarefa | Meta | 1ª vez | Mais curto | Telas | Tempo | Nota |
|---|---|---|---|---|---|---|
| O1 ver DSA pendente | 0 | impossível | impossível | 1 | 12,1 s | 1,3 |
| O2 chegar ao formulário e lançar | 3 + 1 | 5 (raiz → Início → Turmas → ficha → ícone DSA → tempo) | 4 | 4 | 35,1 s até o formulário | 4,3 |
| O3 salvar a minuta | — | 1 | 1 | 1 | 14,2 s até o selo | 6,0 |
| O8 errar de propósito | — | — | — | 1 | — | 3,3 |
| A4 imprimir o DSA | 3 | 4 | 4 | 3 | prévia 9,2 s | 7,3 |
| E1 turmas atrasadas | 0 | impossível | impossível | 1 | 12,4 s | 1,3 |
| E4 conferir e publicar | 3 | 6 (até o diálogo) | 5 | 3 | — | 4,8 |
| C1 semana da turma dele | 0 | 3 | 3 | 3 | DSA 16,8 s | 4,3 |
| V1 curso atrasado no celular | 0 | impossível | impossível | 1 | 12,2 s | 1,3 |
| V3 sem botão de edição | — | — | — | 1 | 17,2 s | 8,5 |

## Varreduras
| Tela | Console | Rede | Carga | Fontes < 14 px | Textos explicativos | Botões fora do padrão | Contraste | 390 px | Noturno |
|---|---|---|---|---|---|---|---|---|---|
| Início (`/inicio`) | 0 | 0 no navegador; 500 no gateway (RPC) | 11,6–13,9 s | 18 (8 em 390) | 0 | 0 | axe ok; name-mismatch ×2 | sobreposição no cabeçalho | ok |
| Turmas (`/turmas`) | 0 | 0 | 10,4–14,4 s | 36–50 | 0 | 0 | name-mismatch ×2 | não medido | não medido |
| Ficha (`/turmas/CAHO 2026`) | 0 | 0 | 15,5 s | 200 | 0 | 0 (as 5 são abas) | color-contrast ×12, aria-conditional-attr ×21, dl ×11 | não medido | não medido |
| DSA (`…/dsa`) | 2 avisos (CSS pré-carregado sem uso) | 500 no gateway (views/RPC) | 15,6–22,9 s | 66–97 | 1–4 | 0 (as 5 são abas) | color-contrast ×8 | barra em 3 linhas, 2 dias visíveis | legível |
| Prévia (`/print/dsa`) | 0 | 0 | 9,2–13,5 s | 81–82 | 0 | 0 | ok | não medido | não medido |

"Botões com texto" do script contou as abas ("Minuta Registrado", "Disciplinas"…), que não são botões de ação: 0 achados. Teclado e foco: **não medidos**. Impressão real (diálogo do navegador, A4 paisagem): **não medida**; só a tela de prévia.

## Impressões (sem evidência, fora da nota)
- A barra do DSA tem 15 ícones em três grupos, sem nenhum rótulo visível; o operador novo provavelmente vai passar o mouse em cada um para achar "Salvar minuta" e "Publicar".
- A ficha da turma tem o ícone do DSA (calendário) entre outros três ícones; a palavra "DSA" só existe na lista de Turmas.
- Na C-Ap-FR 2026, concluída, a aba Disciplinas marca 8 disciplinas como "Atrasada" (uma com 17 %); para a chefia, "Concluída" com 8 "Atrasada" pede explicação.

## O que não foi testado e por quê
- **Admin**: só explorado (o Início abre, com 98 % na CAHO 2026); sem roteiro medido, sem nota.
- **Chefe do Departamento e Orientação Pedagógica**: fora do escopo pedido.
- **O3 completo** (semana inteira) e **O4/O5** (corrigir lançamento, avaliação e vista): não executados — a grade mudava de forma entre cargas (TC-002) e o tempo de cada tela (15–23 s) tornou o roteiro longo instável.
- **Publicar de fato** e **Fazer alteração/ALT**: parei no diálogo para não gerar retrato com leitura incompleta (TC-004).
- **O8 doze tempos**: o envio foi barrado antes pelo tópico vazio; o limite do dia não foi provocado.
- **Teclado, foco visível e impressão física**: não medidos.
- **Remoto**: nada medido lá (regra 1); os tempos são do Docker desta máquina.
- **Anonimização**: `anonimizar.mjs` não foi aplicado a estes três arquivos (TC-019). Conferi `relatorio.md`, `achados.json` e `metricas.json` contra os nomes de `instrutores` e `usuarios` do banco local, palavra a palavra com 4 letras ou mais, e não há nome de pessoa; as siglas de turma e de disciplina ficaram.
