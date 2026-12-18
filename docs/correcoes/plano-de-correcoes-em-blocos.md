# Plano de correções em blocos — CIAARA-11 v2.1

_Criado em 16/10/2026, a partir das anotações de testes de Bernardo Villas Boas e da medição do código na `main` `e968f22` (spec 014 encerrada)._
_É o documento que seguimos até o próximo épico. Cada bloco vira **uma spec** do Spec Kit (specify → clarify → plan → tasks → analyze → implement), num **ramo novo a partir da `main`**, e só começa depois do merge do bloco anterior._

---

## Fluxo de trabalho (desde 19/10/2026)

_Decisão de Bernardo Villas Boas, 19/10/2026._ Todo pedido de correção ou mudança entra por **`/corrigir <o pedido, em texto livre>`**. O passo a passo é [`.claude/commands/corrigir.md`](../../.claude/commands/corrigir.md), e ele prevalece sobre a frase do topo deste plano ("cada bloco vira uma spec…").

- **Um pedido = uma spec = um PR = uma conferência.** O Spec Kit roda do specify ao implement sem parar entre as etapas.
- **Dúvidas decididas pela recomendação** e conferidas por Bernardo **no fim**, num lote só.
- **Sem sub-blocos:** o pedido usa o bloco deste plano em que cabe, ou o próximo número livre.
- **Banco** (regra 9.4 do `CLAUDE.md`, emenda de 19/10/2026): migration que só **acrescenta** segue sozinha, com o rito completo do remoto; migration que **altera** o que existe para antes do remoto e mostra o desenho.
- **Merge** só com o "aprovado" de Bernardo.

---

## Como ler este plano

- **Bloco 1** é correção: tela e defeitos, sem tabela nova. ✅ **Concluído em 19/10/2026** (spec 016, PRs #67, #68 e #69).
- **Blocos 2 a 5** trazem tabela ou coluna nova. Cada migration passa pelo rito do remoto: backup, dry-run só com ela, `db push`, conferência só de leitura.
- **Bloco 6** é um épico próprio e fica por último.
- Item marcado com 🐛 é defeito. Os demais são regra nova ou melhoria.
- **Decisão D-COR-n** é decisão de Bernardo, com data, e prevalece sobre texto anterior de spec.

| Bloco | Tema | Banco? | Spec prevista |
|---|---|---|---|
| **1** | Correções de tela e defeitos — ✅ **concluído em 19/10/2026** | duas migrations, pelo portão 9.4 (M1 e M2, sem tabela nova) | 016 |
| **2** | Turmas: andamento manual, status, arquivar, dashboard; e o DSA no papel (os dois itens do antigo Bloco 1B) — ✅ **concluído em 19/10/2026** | cinco migrations (três só acrescentam; a M4 e a M5 pelo portão 9.4, aprovadas por Bernardo) | 017 |
| **3** | Página do curso em abas: Disciplinas, Atividades, Horários | sim (regimes por turma) | 018 |
| **4** | Início: dashboard, carrosséis, submenu | não | 019 |
| **5** | Cadastros novos: estrangeiros, custo, currículo em PDF, capacitação, acessos | sim | 020 |
| **6** | Currículo versionado | sim | épico próprio |
| **7** | Rodada 2 — padrões de tela: botões de ícone, formulários em diálogo ou página própria, ordem por classificação, sininho de avisos, abas do curso, cores do DSA — ✅ **concluído em 22/10/2026** | não | 022 |
| **8** | Calendário na tela de Atividades e desfazer feriado no DSA — ✅ **concluído em 23/10/2026** | duas migrations (a M1 só acrescenta; a M2 recria `vw_dias_parados_turma` com o mesmo resultado para o dado existente) | 023 |
| **9** | Publicação do DSA com rascunho e contagem EAD/semipresencial — ✅ **concluído em 24/10/2026** | duas migrations (a M1 só acrescenta; a M2 pelo portão autorizado em 22/10/2026, com o que soma idêntico) | 024 |
| **10** | Padrões de tela, turma, curso, estatísticas, calendário e ano — ✅ **concluído em 25/10/2026** | duas migrations (a 1ª pelo portão 9.4; a 2ª com autorização condicional) | 025 |
| **11** | Lançamento do DSA e Início com o DSA publicado — ✅ **concluído em 26/10/2026** | uma migration, que só acrescenta | 026 |
| **12** | Excluir no Calendário: exclusão lógica, sem bloqueio, com alerta de impacto (D-COR-7) — ✅ **concluído em 27/10/2026** | uma migration, que só acrescenta | 027 |
| **13** | Abertura com a moeda do CIAARA na raiz — ✅ **concluído em 28/10/2026** | não | 028 |
| **14** | DSA (TFM sem teto, EI sem «O que é», Salvar alteração), Início em nova ordem e as pendências dos Blocos 10 e 11 — ✅ **concluído em 29/10/2026** | uma migration, que só acrescenta | 029 |
| **15** | Início (tela cheia, setas), ano no cabeçalho e ajustes do DSA (EI só lançado, abas de versão, barra única, cabeçalho numa linha) e a `PEND-029-1` — ✅ **concluído em 30/10/2026** | não | 030 |
| **16** | Lançamento no DSA (ícones, *Início*, avaliação sem técnica, EI sem instrutor), mais de um instrutor por aula (RD-9), papel (Apoio, ORIGINAL/ALT, instrutor e local na mesma linha) e abas de acompanhamento; e os ajustes de 31/10 (EI, papel sem os tempos finais vazios, cartão adaptável, Editar nas avaliações) — ✅ **concluído em 01/11/2026** | duas migrations, que só acrescentam (a recriação da view de carga com efeito zero medido) | 031 |
| **17** | Página da turma (cartões compactos, situação num cartão, CH restante, dias úteis, CH disponível), saldo de CH em três níveis (`RN-SALDO-01`), abas APOINST e Palestras, e Atividades (aba Palestras, Estudo Individual fora da lista) — ✅ **concluído em 01/11/2026** | não | 032 |
| **18** | O módulo de Atividades: catálogo de tipos, «Conta como», AEC previstas do currículo, palestras, APOINST, filtros, estatísticas e avisos (RA-1 a RA-9) — 🟨 **em conferência** | sim (M1 acrescenta; M2 recria com efeito zero medido) | 033 |

---

## Decisões de Bernardo Villas Boas (16/10/2026)

| # | Decisão |
|---|---|
| **D-COR-1** | **A semana do DSA é a semana do CURSO, corrida.** A semana 1 é a semana (seg–sex) que contém o início da turma; dali em diante conta toda semana, **com ou sem aula** (feriadão, semana de outras atividades). A tela **e o papel** mostram **"Semana N de T"**, onde T é a duração do curso em semanas (`cursos.duracao_semanas`; sem ela, as semanas entre o início e o término da turma). Ex.: curso de 35 semanas → "Semana 1 de 35", "Semana 2 de 35"… **Substitui a convenção CRONOS** de `lib/dominio/dsa/numero-do-dsa.ts` (semana sem aula não consumia número), que fazia alguns cursos saírem com a numeração errada. |
| **D-COR-2** | **O saldo de capacidade conta só até hoje.** Executada = CHD lançada com data ≤ hoje; dias úteis restantes de **amanhã** até o término; o lançado no futuro não entra em lado nenhum. Se for preciso mudar a view, a migration está **autorizada em princípio**, com o desenho mostrado a Bernardo antes do remoto (regra 9.4). ⚠️ **A situação que o saldo decide foi SUBSTITUÍDA pela `RN-SALDO-01`** *(Bernardo Villas Boas, 01/11/2026, Bloco 17)*: saldo = CH disponível − CH restante; **Adiantada** acima de uma semana de aula, **Dentro do previsto** de 0 a uma semana, **Atrasada** abaixo de 0. O «até hoje» e o «de amanhã» desta decisão continuam valendo. |
| **D-COR-3** | **TA fora do DSA, com observação.** A turma pode registrar tempos de aula que **não** estão em DSA (atividade fora dos tempos convencionais, aula que virou EAD, histórico de curso antigo), com quantidade, disciplina, instrutor quando houver e **observação obrigatória**. Esses TA **somam** na CH executada e no saldo, e a tela mostra os dois separados: *"45 TA executados · 40 no DSA · 5 fora do DSA"*. Só o Encarregado da Divisão, os ajudantes e o Admin registram. → Bloco 2. |
| **D-COR-4** | **O status da turma é editável** pelo Admin e por quem pode editar turma (planejada, ativa, concluída, cancelada), e **toda troca de status aceita uma observação** (por que foi cancelada, como foi concluída, por que foi arquivada), que fica visível na ficha. Hoje Bernardo relata que **não consegue** trocar o status: medir no Bloco 1 e corrigir no Bloco 2. |
| **D-COR-5** | **Arquivar turma em QUALQUER estado**, com aviso quando a turma não estiver concluída. Arquivar **não é um quinto status**: são colunas próprias (`arquivada_em`, `arquivada_por`, observação), o status fica como está. A turma arquivada some das listas (filtro "mostrar arquivadas"), trava DSA, instrutor e edição; o Admin pode desarquivar. **Reabre nominalmente a TURMA-1** (28/08/2026), que dizia "Arquivada é VIEW, não valor novo" — continua não sendo valor novo de status. |
| **D-COR-7** | *(Bernardo Villas Boas, 26/10/2026, Bloco 12 — substitui a D-COR-6 **para a linha do calendário**, e o "ativar/inativar (nunca apagar)" do pedido de 22/10)* **No Calendário, excluir NÃO é bloqueado**, nem com DSA publicado nem com aula no dia. **Só o Admin** exclui qualquer linha (feriado, licença, dia parado), ativa ou inativa, depois de um **alerta com o impacto** calculado na hora (turmas atingidas, aulas, atividades e avaliações do dia, semanas do DSA publicadas que contêm o dia, se a data já passou). Excluir é **lógico** (regra 4): a linha some do calendário (também das desativadas) e deixa de contar em tudo; fica na auditoria, com quem e quando; não impede outra linha na mesma data. Semana publicada atingida não é republicada: o DSA avisa *"alterado desde a publicação"* (RP-4). Motivo: *"lançamento cadastrado errado tem de poder sair da lista."* → spec 027. |
| **D-COR-6** | *(Bernardo Villas Boas, 24/10/2026, Bloco 10)* **Excluir turma e Excluir feriado só habilitados sem semana salva/publicada ligada**; com registros, o ícone fica **desabilitado** com a dica *"tem registros: use Arquivar"* (turma) ou *"…use Desativar"* (feriado). Exclusão **permanente**, com alerta e o código digitado, por RPC com porteiro e **rastro** — a regra 4 ganha a turma e a linha do calendário (e, pela RT-2, regime, item de avaliação do currículo e sala). → `docs/correcoes/padroes-de-tela.md`, spec 025. |

### As 16 respostas da triagem (16/10/2026)

1. Faixa Beta em toda tela, todos os ambientes, não fechável. · 2. Saldo: hoje conta como executado; dias úteis de amanhã (ver D-COR-2). · 3. Semanas pelo curso (refinado na D-COR-1). · 4. Edição manual do andamento por disciplina, só Encarregado/ajudantes/Admin, sem ajuste negativo. · 5. Arquivar em qualquer estado, com aviso (D-COR-5). · 6. Regimes nomeados por curso, escolhidos **por turma**; troca por semana fica para depois. · 7. Currículo versionado é épico próprio (Bloco 6). · 8. Estrangeiros = sim/não + observação; custo total único, com texto opcional de composição. · 9. "Cadastro histórico defasado" = carga final (VIRADA-1), pode esperar. · 10. Impressão do DSA: **desconsiderado**. · 11. Acessos: último acesso já existe; contagem de acessos fica no Bloco 5. · 12. Capacitação didática = lista fechada (C-Esp-DID, C-Exp-TE, Licenciatura), múltipla escolha. · 13. Observação ao cancelar/concluir: opcional. · 14. Submenu em Cursos **e** Turmas. · 15. Carrosséis passam sozinhos **e** têm setas. · 16. Ordem: Bloco 1 agora, os demais em sequência.

---

## Já está feito — não refazer

Medido na `main` `e968f22`:

- Excluir, editar, redefinir senha, sair, foto e ícone de usuário (spec 011).
- Lateral recolhível com hover e fixar (spec 012).
- Datas DD/MM/AAAA nas telas de turma, com formatador único em `lib/formato/data.ts` (spec 012).
- Clicar na turma da grade leva à ficha da turma (spec 012).
- Nomenclatura "Em oferta / Fora de oferta" (`app/(app)/cursos/FiltrosDoCatalogo.tsx:60`).
- Aba **Avaliações** do curso, só com o previsto no currículo (spec 014).
- Último acesso na lista de usuários (`app/(app)/admin/usuarios/page.tsx:233`).
- DSA: ordem tipo → disciplina → UE → tempo → quantos; editar TA no dia; situação abaixo da grade com cascata por UE; escolher semana por calendário; EAD sem DSA; semipresencial só na etapa presencial; posto por extenso (correções de 08/10, PR #40).
- Planilha de contingência do DSA (spec 015).

---

## Bloco 1 — Correções de tela e defeitos — ✅ CONCLUÍDO em 19/10/2026

**Ramo:** `fix/BLOCO-1-correcoes-de-tela`, a partir da `main` atualizada. **Spec:** `specs/016-correcoes-bloco-1/`.
**Banco:** nenhuma tabela nova. A única exceção possível é a view do saldo (item 14), pelo portão da regra 9.4.
_(As duas linhas acima são a previsão de 16/10/2026. Como saiu: **três ramos** — `fix/BLOCO-1-correcoes-de-tela` (#67), `fix/BLOCO-1-dsa` (#68) e `db/BLOCO-1-execucao-e-ch-prevista` (#69) — e **duas migrations**, as duas pelo portão 9.4: a M1, do item 1.14, e a M2, do item 1.13 (`vw_instrutor_carga_prevista`), a segunda exceção de banco, autorizada por Bernardo Villas Boas em 17/10/2026, Q-7 da spec 016.)_

> ✅ **Concluído em 19/10/2026** — spec `016-correcoes-bloco-1`, aprovada por Bernardo Villas Boas nas conferências de 17, 18 e 19/10/2026, em três PRs mesclados por squash na `main`:
> - **#67** (`a64791d`, 18/10/2026) — tela: 1.1, 1.2, 1.3, 1.4, 1.6, 1.7, 1.10 e 1.15 (*Trocar situação* num botão próprio, com confirmação; a observação na troca continua no Bloco 2).
> - **#68** (`5e55f97`, 19/10/2026) — DSA, papel e planilha: 1.5, 1.8, 1.9, 1.12 e o caso de regressão do 1.11, que ficou **sem objeto** (não se reproduziu).
> - **#69** (`c7313c3`, 19/10/2026) — banco, pelo portão 9.4: 1.14 (M1, a CH executada até hoje fora do DSA e da planilha) e 1.13 (M2, a CH prevista pela janela efetiva, e a marca *"só habilitado — não gera CH prevista"*). As duas no remoto antes do merge, com o backup `remoto-20261019-024230.sql`.
>
> O que ficou de fora virou pendência nomeada: `PEND-016-1`, `PEND-016-2` e `PEND-016-4` (na lista de pequenos ajustes, abaixo) e `PEND-016-5` (no Bloco 2, item 1). Os dois defeitos do DSA no papel achados na conferência do #68 (o nome longo no cartão e a ordem do quadro de CH) passaram para o **Bloco 2** (itens 6 e 7), o próximo a entrar — o Bloco 1B deixou de existir em 19/10/2026.

| # | Item | Onde (medido) | O que muda |
|---|---|---|---|
| 1.1 | **Faixa Beta** | `components/faixa-de-ambiente.tsx` (some em Production) | Faixa fina e fixa no topo de **todas** as telas, inclusive login, em **todos** os ambientes, não fechável: *"Sistema privado – Versão Beta – Esta é uma versão de testes do Sistema de Gestão Acadêmica"*. A rota de impressão a esconde. |
| 1.2 | **Contraste do item ativo** no modo claro | `components/casca/navegacao-lateral.tsx:112` | O item da página atual tem de se destacar, com tokens existentes, nos dois temas. |
| 1.3 | **Ver senha** | `app/(auth)/login/FormularioDeLogin.tsx:86`, `app/(app)/perfil/senha/FormularioDeSenhaNova.tsx` | Botão de olho que mostra e oculta a senha, no login e na troca do primeiro acesso. |
| 1.4 | **Filtros recolhidos** | `components/ciaara/filtro-avancado.tsx` e as telas com filtro | Começam fechados; o botão mostra quantos filtros estão ativos. |
| 1.5 | **DD/MM/AAAA em todo o sistema** | `lib/formato/data.ts` é o ponto único | Varrer a exibição restante (tela, cartão, impressão). O valor de `<input type="date">` continua ISO. |
| 1.6 | **Página do curso** | `CabecalhoDoCurso.tsx`, `AcoesDeSituacao.tsx`, `AbasDoCurso.tsx:38` | Editar, Desativar e Nova turma numa barra só, mesmo tamanho; o curso abre na aba **Sobre o Curso**. |
| 1.7 | **Disciplinas** | `app/(app)/disciplinas/paineis/PainelDeUnidades.tsx`, `components/graficos/grafico-pizza.tsx` | UEs em cascata como linhas de tabela, só leitura, com Editar por linha; gráfico de **pizza** da CH por disciplina no lugar das barras. |
| 1.8 | **Cartão do DSA** | `components/ciaara/grade-dsa.tsx` (`CorpoDoCartao`, `CorpoDoBloco`) | **Nome** da disciplina em destaque, código depois, técnica discreta numa linha abaixo. |
| 1.9 | **Semana do curso** (D-COR-1) | `NavegacaoDaSemana.tsx:154` ("semana 41 de 2026"), `lib/dominio/dsa/numero-do-dsa.ts` | "Semana N de T" corrida, na tela **e** no papel. |
| 1.10 | **Ficha do instrutor: ver primeiro, editar ao clicar** | `app/(app)/instrutores/[codigo]/page.tsx:289` (formulário sempre aberto) | Abre em leitura; botão Editar revela o formulário, como já é na ficha da turma. Conferir curso e disciplina. |
| 1.11 | 🐛 **DSA: 7 TA aparecem como 6** | C-Exp-Obs-ME 2026, segunda 05/10/2026 | O preenchimento mostra 6 e o 7º tempo vazio; a impressão sai certa. Reproduzir com cópia do remoto e corrigir na origem. |
| 1.12 | 🐛 **Sugestão de instrutor e técnica no DSA** (PEND-DSA-SUGESTAO) | `app/(app)/turmas/[turma]/dsa/leitura.ts:493` filtra por `turma_id`, coluna que não existe; `preencherLancamento` sem uso na tela | Consertar a consulta, usar a cascata UE → disciplina → vazio no formulário e dar ordem estável a dois lançamentos no mesmo TA. |
| 1.13 | 🐛 **Instrutor sem CH prevista** (instrutor de código 15, SO) | `vw_instrutor_carga_prevista` conta **atribuição na turma** | Medir antes: se ele só está **habilitado** na disciplina, não é defeito — a ficha passa a dizer que habilitação não gera CH prevista e onde se atribui. Se estiver atribuído e não contar, corrigir. |
| 1.14 | **Saldo só até hoje** (D-COR-2) | `lib/dominio/andamento-da-turma.ts`; a executada vem de `vw_carga_horaria_turma`, que soma inclusive o futuro | Executada até hoje, dias úteis de amanhã. Vale em `/inicio`, na ficha e na lista. |
| 1.15 | 🐛 **Não consigo trocar o status da turma** (D-COR-4) | O formulário tem o campo *Situação* (`FormularioDeTurma.tsx:217`) | Reproduzir como Admin e como Encarregado: gatilho que recusa, permissão, ou campo escondido atrás de "Editar turma". Se o conserto não exigir banco, corrigir aqui; se exigir, vai para o Bloco 2. |

## Bloco 2 — Turmas (spec própria) — ✅ CONCLUÍDO em 19/10/2026

> ✅ **Concluído em 19/10/2026** — spec `017-bloco-2-turmas-e-dsa`, pelo fluxo `/corrigir`, num PR só: **#73**, mesclado
> por squash na `main` em **`07861dc`**, depois da conferência de Bernardo Villas Boas (*"testes SATISFATÓRIOS"*), dos
> quatro ajustes que ela pediu e das cinco migrations no remoto pelo rito (backups `remoto-20261019-123242.sql` e
> `remoto-20261019-163024.sql`).
> - **1** TA fora do DSA, com observação, somando na CH executada e no saldo e mostrado separado (D-COR-3) · **PEND-016-5**
>   fechada (a situação do DSA soma o lançamento sem `ta_inicial` e o fora do DSA) · **2** observação em toda troca de
>   situação, com o histórico na ficha (D-COR-4) · **3** arquivar em qualquer situação, por eventos próprios, sumindo
>   das listas e travando tela, servidor e **banco** (D-COR-5; a M4); **arquivam e desarquivam o Admin, o Encarregado e
>   o Ajudante da Administração Acadêmica — e só eles** (decisão de 19/10/2026, a M5), também pela linha de `/turmas` ·
>   **4** painel de turmas com seis números (com *Planejadas*) e três avisos, de **um ano letivo só**, o vigente por
>   padrão · **5** sem objeto · **6** *Nome no DSA* no cartão, com abreviação automática de reserva e o limite medido no
>   papel (**19** caracteres; o instrutor sempre inteiro na última linha) · **7** o quadro de CH na ordem natural.
> - Pendências novas, na lista de pequenos ajustes: `PEND-017-1` a `PEND-017-4`.


1. **TA fora do DSA, com observação** (D-COR-3), por disciplina da turma: quantidade, instrutor quando houver e observação; somam no executado e no saldo, mostrados separados. Serve também para o **histórico** de curso concluído sem lançar DSA antigo, e para **marcar a disciplina como concluída**. Sem ajuste negativo. Só Encarregado, ajudantes e Admin.
   - **Dependência deixada pelo Bloco 1** _(plan da spec 016, 17/10/2026)_: os TA fora do DSA **somam na base da M1** (`vw_chd_por_fato`), para entrarem na CH executada e no saldo como os lançamentos do DSA.
   - **`PEND-016-5` — a situação do DSA não soma lançamento histórico sem `ta_inicial`** _(registrada por decisão de Bernardo Villas Boas, 19/10/2026, na conferência do PR #69)_. O acumulado do painel *Situação por disciplina* lê `vw_ocupacao_ta`, que filtra `ta_inicial is not null` (é a grade de ocupação), enquanto a CH executada do `/inicio`, da ficha e de `/turmas` soma o lançamento inteiro. Medido na semente do e2e do PR #69 (`tests/e2e/panorama-de-teste.ts`): na semana do lançamento futuro (8 TA, com `ta_inicial`), a situação mostrou **8 %** e não **18 %** de 100 — os **10** TA do histórico, sem `ta_inicial`, ficaram de fora, e são os mesmos 10 que o `/inicio` conta. Já era assim antes do Bloco 1. Decidir, junto com o histórico sem DSA, como o lançamento sem horário entra no acumulado do DSA. Volume no dado real: não medido.
2. **Status editável com observação** (D-COR-4) em toda troca: cancelada, concluída e arquivada.
3. **Arquivar em qualquer estado** (D-COR-5), com aviso se não concluída.
4. **Dashboard de turmas**, no molde do de instrutores: total, canceladas, concluídas, em andamento, iniciando nos próximos 30 dias, e alertas do que falta (data, instrutor, conflito).
5. **Migrar para Turmas o que é da turma** e ainda está em Cursos (instrutor por disciplina da turma, datas, sala), se a medição mostrar que sobrou algo depois da spec 012.

**DSA no papel — os dois itens do antigo Bloco 1B** _(registrados em 18/10/2026, na conferência do PR 2 do Bloco 1, #68; o Bloco 1B deixou de existir em 19/10/2026, decisão de Bernardo Villas Boas, e eles entram aqui)_:

6. 🐛 **Nome longo de disciplina estoura o cartão do DSA.** Ex.: terça 13/10/2026, C-Ap-FR 2026, avaliação de 2 TA de *Equipamentos e Sistemas Eletrônicos de Auxílios à Navegação*: o nome ocupa quase todo o cartão, o tópico sai cortado (*"Equi.exist eletrônico de aus. a nave…"*) e o instrutor some. Com 1 TA só (ex.: *Operação e Administração de Auxílios à Navegação*), o nome sozinho pode passar do cartão. **Só no DSA** (tela, papel e planilha); o resto do sistema mantém o nome inteiro.
   - **Decisão a tomar no specify:** (a) abreviação automática por regra (ex.: acima de N caracteres ou 4 palavras, abreviar palavras longas e tirar preposições), sempre reproduzível; ou (b) campo **"nome abreviado no DSA"** no cadastro da disciplina (migration), com a regra automática como reserva quando o campo estiver vazio. **Recomendação: (b) com (a) de reserva** — a abreviação oficial é de quem conhece o curso, e a máquina só cobre a falta.
   - O nome inteiro continua no quadro de CH do rodapé do papel, então a abreviação no cartão não perde informação.
   - Critério: nenhum cartão do papel corta o instrutor; prova com o cartão de 1 TA e o de nome mais longo do catálogo real.
7. 🐛 **Quadro de CH do papel ordena códigos como texto (IV, IX, V); pela regra de 08/10 o romano ordena pelo valor. Existe na main desde 07/10.** _(Achado na conferência do PR #68, 18/10/2026: `tabelaDeCh`, em `lib/dominio/dsa/impressao.ts`, ordena por `localeCompare`, e não por `emOrdemNaturalDoCodigo`.)_

## Bloco 3 — Página do curso em abas (spec própria) — ✅ CONCLUÍDO em 20/10/2026

> ✅ **Concluído em 20/10/2026** — spec `018-bloco-3-pagina-do-curso-em-abas`, pelo fluxo `/corrigir`, num PR só: **#75**,
> mesclado por squash na `main` em **`34de1ae`**, depois da conferência de Bernardo Villas Boas (*"APROVADO"*, com as
> decisões C-1 a C-19 e I-1 a I-6 como ficaram) e da migration no remoto pelo rito (backup
> `remoto-20261020-015448.sql`; 84 e 84; impressão digital `39af6fd9…`, 2.201 objetos, igual nos dois bancos).
> CI verde na `main` sobre `34de1ae` (os três blocos; 526 de ponta a ponta sem instável) e Production servindo o merge
> (deploy de `34de1ae` em `success`); o ramo foi apagado, local e remoto.
> - **1** a aba *Disciplinas* no curso, com *Nova disciplina*; *Disciplinas* saiu do menu e `/disciplinas` só
>   redireciona · **2** a aba *Atividades* com os limites, o Estudo Individual e os tipos · **3** a aba *Horários* com os
>   regimes nomeados (novo, editar, inativar) e as vigências do curso para ler; a turma escolhe o regime em *Editar
>   turma*, e o DSA, o alerta do excepcional, a cascata, o dia parado e o saldo usam o dela · **4** a aba *Avaliações*
>   só com o previsto · **5** a ordem pedida.
> - Pendências novas, na lista de pequenos ajustes: `PEND-018-1` e `PEND-018-2`; a `PEND-018-3` (o guia de testes) foi
>   fechada no próprio PR.

1. Aba **Disciplinas**, com o cadastro e as UEs; a entrada *Disciplinas* sai do menu lateral.
2. Aba **Atividades extraclasse** (o previsto no currículo; o acompanhamento é da turma).
3. Aba **Horários**: regimes nomeados por curso (ex.: A com 8 TA, B com 9 TA, C com 8 TA e intervalos menores), escolhidos **por turma**; o DSA usa o regime da turma. Troca por semana fica para depois.
4. O curso **não** mostra acompanhamento de turma em aba nenhuma: só o previsto no currículo.
   - ⚠️ **Divergência medida no Bloco 2** _(spec 017, §10, item 3; 19/10/2026)_: este item diz que a aba *Avaliações* do curso tem *"só o previsto no currículo"*, e o código **mostra o cumprido** da turma escolhida (a mesma leitura da ficha, `lerAvaliacoesDoCurso`). Não foi corrigido no Bloco 2 — é deste item.

## Bloco 4 — Início (spec própria) — ✅ CONCLUÍDO em 20/10/2026

> ✅ **Concluído em 20/10/2026** — spec `019-bloco-4-inicio`, pelo fluxo `/corrigir`, num PR só: **#77**, mesclado por
> squash na `main` em **`f15cb0d`**, depois da conferência de Bernardo Villas Boas (*"aprovado, com 5 AJUSTES neste
> mesmo PR"*, decisões C-1 a C-17 como ficaram, menos a C-7, a C-14 e o destino do cartão). **Sem migration.**
> CI verde na `main` sobre `f15cb0d` (run `39482845494`: 2.554 de unidade · 909 pgTAP · 399 invariantes e RLS · 537 de
> ponta a ponta + 1 instável, o `avaliacoes-nas-telas.spec.ts:54` da `PEND-014-7`, + 6 pulados) e Production servindo o
> merge (deploy de `f15cb0d` em `success`; `/estilo` com a seção do carrossel); o ramo foi apagado, local e remoto.
> - **1** o Início do ano, com o ano numa **caixa de seleção no canto superior direito**, a mesma de Turmas, sem *"ano
>   letivo"*, padrão pelo relógio de São Paulo (A-1) · **2** cartões **maiores**, só das turmas **ativas** do ano, com
>   barra de progresso, título só com o nome da turma e o clique para a **ficha** (A-2 a A-4, autorização nominal diante
>   do `RF-INI-03`), em carrossel que passa sozinho, pausa e anda por teclado · **3** as manchetes dos DSA da semana,
>   uma por vez · **4** a lateral com *Cursos* → classificação → curso e *Turmas* → as turmas do ano (A-5) · **5** a EAD
>   fora do carrossel de DSA.

1. Dashboard das turmas do ano vigente.
2. Cartões das turmas com barra de progresso, em **carrossel automático e com setas**.
3. Carrossel com os **DSA da semana atual** das turmas que têm DSA, um por vez.
4. Submenu na lateral: **Cursos** → classificação → curso, e **Turmas** → curso → turma, abrindo a página já filtrada.

## Bloco 5 — Cadastros novos (spec própria) — ✅ CONCLUÍDO em 20/10/2026

> ✅ **Concluído em 20/10/2026** — spec `020-bloco-5-cadastros-novos`, pelo fluxo `/corrigir`, num PR só: **#79**,
> **APROVADO** por Bernardo Villas Boas (decisões C-1 a C-16 e as da implementação como ficaram) e mesclado por squash
> na `main` em **`f1a7089`**. Três migrations que só acrescentam (`20261020213440` estrangeiros, custo e o balde
> `curriculos`; `20261020213441` a capacitação em lista, com a conversão autorizada; `20261020213443` a tabela de
> acessos), aplicadas no remoto **antes** do merge — backup `remoto-20261020-204113.sql`, **87 e 87** migrations,
> impressão digital idêntica nos dois bancos (**2.237 objetos, `1ba390aa…`**). Na conversão, **31 de 31** textos
> casaram, **0** a corrigir (`specs/020-…/antes-depois.md`). CI verde na `main` sobre `f1a7089` (run `39529307549`:
> 2.614 de unidade · 939 pgTAP · 417 invariantes e RLS · 542 de ponta a ponta + 6 pulados, sem instável) e Production
> servindo o merge (deploy de `f1a7089` em `success`); o ramo foi apagado, local e remoto. Fechou também a
> **`PEND-019-3`**. ⚠️ **Custo de curso fica como campo informativo; a confirmação de escopo (regra 2) segue pendente
> com Bernardo** — `PEND-020-3`, sem bloquear. ✅ **Respondida em 21/10/2026: é controle da CIAARA-11** (`PEND-020-3`
> fechada).

⚠️ São **novidade**, não paridade com a v2.0 (regra 3 do CLAUDE.md): o specify registra a autorização nominal de Bernardo. **Custo de curso**: confirmar que é processo da CIAARA-11 (regra 2, contenção de escopo).

1. Curso ofertável a **estrangeiros**: sim/não + observação.
2. **Custo total** do curso: valor único, com texto opcional de composição.
3. **Currículo em PDF**: carregar e baixar (Supabase Storage).
4. **Capacitação didática** do instrutor em múltipla escolha, lista fechada (C-Esp-DID, C-Exp-TE, Licenciatura).
5. **Contagem de acessos** por usuário (o último acesso já existe).

## Lista de pequenos ajustes (backlog)

Itens soltos, sem bloco próprio, encaixados no bloco que tocar o mesmo arquivo:

- **PEND-016-1** — unificar a composição da CHD: `vw_carga_horaria_turma` e `vw_disciplinas_execucao` lendo de `vw_chd_por_fato` (hoje são três somas, e o pgTAP 135 prova que batem).
- **PEND-016-2** — varrer testes que conferem o valor que eles mesmos digitaram, em vez de conferir o banco.
- **PEND-016-4** — as prévias do `.design-sync` ficam fora do `tsc`.
- **PEND-017-1** — **três critérios de "disciplina concluída"** _(spec 017, §10, item 2; 19/10/2026)_: a situação do DSA, a tabela da ficha da turma e a aba *Avaliações* dão resultados diferentes quando a CH prevista da disciplina é **0**. Unificar num módulo de `lib/dominio/` e fazer as três lerem dele.
- **PEND-017-2** — **comentário vencido sobre o código da turma** _(spec 017, §10, item 4)_: `lib/acoes/turma.ts` e `lib/navegacao/contrato.ts` dizem que mudar o ano ou o rótulo **regera** o código; o gatilho `app.gerar_codigo_da_turma()` **recusa** e não regera. Corrigir o texto.
- **PEND-017-3** — **a célula de 1 TA da planilha de contingência** _(spec 017, P-8)_: a linha tem 34 pt, e o nome do cartão já vem curto (`DISC_NOME_DSA`), mas a garantia *"o instrutor nunca some"* (FR-007.4) foi provada só na tela e no papel. Medir no Excel 2007 e no Google com o nome de 81 caracteres e decidir se a linha cresce.
- **PEND-017-4** — **38 disciplinas com a abreviação automática terminando em reticências** _(spec 017, FR-007.2; 19/10/2026)_: com o limite do cartão medido no papel (**19** caracteres, o menor de duas medidas: 22 no Chromium do Windows, 19 no do Linux), **119 das 172** disciplinas ativas passam dele, e em **38** a abreviação não cabe inteira. É dado, não código: preencher *Nome no DSA* no cadastro (Disciplinas → a disciplina → Editar). A lista, com a abreviação de cada uma: `specs/017-bloco-2-turmas-e-dsa/nomes-acima-do-limite.md`.
- **PEND-018-1** — **troca de regime por semana** _(pedido de Bernardo Villas Boas, 19/10/2026: *"fica para depois"*)_: no Bloco 3 a turma escolhe UM regime nomeado, que trava no primeiro lançamento (`RF-HOR-05`). Trocar no meio do curso exige vigência por turma (de que semana em diante), como `curso_regime_historico` tem para o curso.
- **PEND-018-2** — **o catálogo de horários não tem tela** _(spec 018, 20/10/2026)_: o regime nomeado pode apontar para um relógio de `configuracoes_horario`/`horarios_tempos_aula` (os 8 de hoje, CFG-A a CFG-H), mas criar ou mudar um relógio do catálogo continua sendo só por migration.
- ~~**PEND-018-3**~~ — ✅ **fechada no PR #75, antes do merge** _(pedido de Bernardo Villas Boas na conferência de 20/10/2026)_: `docs/testes/guia-de-testes.md` passou a dizer *Cursos* → o curso → aba *Disciplinas* (passos 19 do Administrador e 10 do Operador), o menu com **sete** itens e as seis abas do curso; o `.docx` foi regerado por `scripts/manutencao/md_para_docx.py` e confere com o `.md` palavra a palavra (3.579 e 3.579).
- **PEND-019-1** — **o submenu da lateral só se atualiza com as ações da própria pessoa** _(spec 019, C-16; 20/10/2026)_:
  criar curso, desativar/reativar, criar turma e arquivar/desarquivar revalidam o layout; um curso ou turma criado **por
  outra pessoa** aparece na lateral ao recarregar a página (o layout não é redesenhado na navegação por clique).
- **PEND-019-2** — **servidor órfão na porta da ponta a ponta** _(spec 019, 20/10/2026)_: uma rodada interrompida por
  memória deixou um `next start` vivo na porta 3100, e a rodada seguinte o **reaproveitou** (`reuseExistingServer`)
  servindo uma `.next` já apagada — 7 de 7 reprovaram no login, sem erro do servidor no log. Encerrar o processo
  resolveu. Proposta: o `verificar:tudo` recusar porta 3100 ocupada antes de começar (gotcha 7 por outro caminho).
- ~~**PEND-019-3**~~ — ✅ **fechada no PR #79 (Bloco 5, spec 020, C-16)**: `panorama-de-teste.ts` (`inicio` e
  `andamento-ate-hoje`) e `ta-fora-do-dsa.spec.ts` semeiam no ano de hoje, com as aulas na semana anterior; o `dsa-ver`
  escolhe na caixa do Início o ano da semente do DSA; e uma guarda (`ano-sem-numero-fixo.test.ts`) reprova ano escrito
  à mão nas quatro sementes — vista reprovar na versão antiga. _(O registro original segue.)_
- **PEND-019-3 (registro original)** — **as sementes de ponta a ponta fixam 2026, e o Início abre no ano de hoje** _(spec 019, 20/10/2026;
  **prazo: antes de 01/01/2027**)_: `inicio.spec.ts`, `dsa-ver.spec.ts` (o caso Q-13), `andamento-ate-hoje.spec.ts` e
  `ta-fora-do-dsa.spec.ts` semeiam turmas com `ano_letivo: 2026` (e códigos `… 2026`) e as procuram nos cartões do
  Início — que desde o Bloco 4 abre no ano de hoje. Em 01/01/2027 os quatro reprovam **sem defeito no produto**. O
  conserto é a amostra semear no ano de hoje (`hojeNaCiaara`), como `inicio-bloco-4.spec.ts` e `avaliacoes-de-teste.ts`
  já fazem.
- **PEND-020-1** — **o pgTAP reprova em cinco arquivos sobre a cópia do remoto** _(medido em 20/10/2026, spec 020, sobre
  `remoto-20261020-195426.sql`)_: `090` (R-05/R-07 — os lançamentos da sincronização não têm procedência de ETL), `099` (o
  remoto tem 14 salas; o inventário declara 8), `108` (`PEND-014-5`), `112` (`PEND-014-4`) e `115` (a cópia tem mais de
  um Admin, e o arquivo pressupõe um só — a classe da `PEND-5a-5`). Nenhum é defeito do produto: são asserções escritas
  para a base do ETL. Decidir, arquivo a arquivo, entre ler o dado de onde ele vem hoje e declarar a asserção só da base
  limpa.
- **PEND-020-2** — **o currículo em PDF não tem «remover» nem versões** _(spec 020, C-7; 20/10/2026)_: substituir
  sobrescreve o mesmo arquivo (`<curso>/curriculo.pdf`) e o balde não tem policy de `DELETE` (regra 4, `STORAGE-1`) —
  então não há como tirar o currículo de um curso pela tela, e a versão anterior não fica guardada. O currículo
  versionado é o Bloco 6; tirar o PDF é a mesma decisão da `STORAGE-1`, agora para dois baldes.
- ~~**PEND-020-3**~~ ✅ **FECHADA em 21/10/2026** _(Bernardo Villas Boas, na conferência do PR #82: *"Custo do curso: É
  controle da CIAARA-11 (regra 2) — feche a pendência."*)_: as duas colunas ficam em uso, como estão. *(Registro
  anterior:)* **custo de curso é processo da CIAARA-11? (regra 2, contenção de escopo)** _(decisão de Bernardo Villas
  Boas na aprovação do PR #79, 20/10/2026: *"fica como campo informativo — a confirmação de escopo segue pendente
  comigo"*)_: `cursos.custo_total` e `cursos.custo_composicao` estão no ar, editados em *Editar curso* e mostrados em
  *Sobre o Curso*, e **nada calcula a partir deles**. Se a resposta for *não*, as duas colunas ficam sem uso (nunca
  `drop column`: viram `-- [APOSENTADA — v2.1]`) e a tela deixa de mostrá-las. **Não bloqueia nada.**
- **PEND-021-1** — **o pgTAP reprova em três arquivos sobre a base do ETL, também na `main`** _(medido em 21/10/2026, spec
  021)_: com o ETL refeito sobre as migrations (planilha da v2.0), `112` (3 asserções), `115` (3) e `129` (10) reprovam —
  e reprovam **igual** numa cópia de trabalho da `main` `fa372c2` com a mesma planilha. As asserções medem os efeitos das
  migrations de dado D-5 e D-6 da spec 014, que a ETAPA 6b do ETL **não** reaplica (a lista declarada tem D-1, D-2 e D-3),
  e a contagem de Admins (a base do ETL tem mais de um). Na base limpa, que é a do CI, as três passam. Não é do Bloco 6.
- **PEND-021-2** — **amostras de ponta a ponta "em uso" por causa de OUTRA amostra** _(spec 021, 21/10/2026)_: a RC-6
  conta como lançamento a atividade **global** na janela da turma (I-1 do Bloco 3), e `cursos-de-teste` cria uma em
  **10/05/2026**, dentro da janela da amostra da grade (02/03 a 30/06/2026). O currículo da amostra fica em uso ou não
  conforme a ordem dos arquivos — o CI de `fcbc48b` reprovou *Nova disciplina* porque o pedido de justificativa **não**
  veio. Contornado com `justificarSePedir` nos passos que mudam o conteúdo; a raiz é tirar a global das janelas das
  outras amostras sem quebrar `turmas.spec.ts` e a vigência, que dependem de 10/05/2026.
- **PEND-021-3** — **`disciplinas.spec.ts:163` instável sob carga no CI** _(21/10/2026)_: depois do `goto` com
  `?aberta=` a linha ficou fechada uma vez e passou na repetição; isolado, 3 de 3. Proposta: esperar o `aberta` na URL
  antes do `goto` (a atualização da URL é assíncrona). Classe da `PEND-014-7`.
- **PEND-014-7** — testes de ponta a ponta instáveis sob carga (`salas.spec.ts:126`, `dsa-tipo-e-global.spec.ts:160`, `avaliacoes-nas-telas.spec.ts:53`, `admin-sobre-contas`).
- **OneDrive** — a pasta do repositório deve ficar "Sempre manter neste dispositivo": arquivos sob demanda já quebraram o build (`.next`, `EPERM`) e o `git switch` (`specs`). Em 21/10/2026 ele **repôs um arquivo apagado no commit** (com a data antiga) e um pedaço da `.next` sumiu com o servidor de pé — o login deixou de hidratar, sem mensagem.

## Bloco 6 — Currículo versionado (épico próprio, por último) — ✅ CONCLUÍDO em 21/10/2026

> ✅ **SPEC 021 ENCERRADA em 21/10/2026.** Os dois PRs na `main` por squash: o **PR 1** (#81, `ae4e595`) e o **PR 2** (#82, `07c3bc7`), este com os **quatro ajustes da conferência de Bernardo Villas Boas** no mesmo PR — a página do curso **só leitura** no currículo vigente, a aba **Currículo** (lista e consulta só leitura), **Novo currículo** e a edição de **todo** o currículo dentro de **Editar curso** (dados e PDF, disciplinas e avaliações, horários, atividades e limites) e os **horários do currículo** (emenda à RC-1). **Cinco migrations no remoto antes do merge**, pelo rito: M1 e M2 (PR 1, backup `remoto-20261021-090802.sql`), M3 (`remoto-20261021-113521.sql`) e, autorizadas na conferência, **M4 e M5** (`remoto-20261021-195622.sql`, remedição sobre ele idêntica, dry-run só com as duas, `db push` 0): **92 e 92** migrations e o esquema **`89a3f08e…`, 2.390 objetos, igual nos dois bancos**. A prova (`specs/021-…/antes-depois.md`, rodada 6, sobre `remoto-20261021-180100.sql`): antes da M4, 24 cursos com 24 currículos e 0 turmas em currículo de outro curso; com a M4 e a M5 sob o código da `main`, a impressão do currículo, as telas das 29 turmas e as **229 páginas idênticas**; sob o código do ramo, nenhum número mudou. Reversão provada com dado (volta a `5d794f43…`). **CI verde na `main` sobre `07c3bc7`** (run `39703612539`: 1.022 pgTAP em 66 arquivos · 545 de ponta a ponta + 1 instável da `PEND-014-7` + 7 pulados) e **Production servindo o merge** (deploy de `07c3bc7` em `success`); os ramos foram apagados, local e remoto. A `PEND-020-3` foi fechada (custo **é** controle da CIAARA-11). Pendências novas: `PEND-021-2` e `PEND-021-3`.


> 🟨 **Portão respondido em 21/10/2026**: Bernardo Villas Boas definiu as **regras de negócio do currículo, RC-1 a RC-12**
> (`docs/correcoes/regras-do-curriculo-bloco-6.md`), que substituem a trava estrita (D-4/D-6) pela correção do trio com
> justificativa (RC-6) e mandam para o currículo o propósito, a duração, o modelo e o PDF (RC-1, RC-11). Spec
> `021-bloco-6-curriculo-versionado`, ramo `feat/BLOCO-6-curriculo-versionado`. Dois PRs: o **PR 1** (banco e os leitores
> da RC-1; **nada muda em tela**, merge autorizado se a prova passar) e o **PR 2** (as telas: cópia, seletor, currículo em
> *Nova turma*, correção pelo trio, arquivamento, PDF por currículo, leitores por currículo). Desenho:
> `specs/021-…/contracts/banco.md`; medição: `antes-depois.md`; o quadro das RC e o lote: `spec.md`.
>
> ✅ **PR 1 na `main` em 21/10/2026** — `ae4e595` (#81), com o rito do remoto (backup `remoto-20261021-090802.sql`, a
> remedição sobre ele idêntica nas três medidas, **89 e 89** migrations, esquema `5d794f43…` igual nos dois bancos), CI
> verde na `main` e Production servindo o merge. 🟨 **PR 2** (#82, ramo `feat/BLOCO-6-curriculo-telas`) em conferência:
> CI verde; a **M3** (só acrescenta) no remoto pelo rito (backup `remoto-20261021-113521.sql`, 90 e 90); a **M4** (altera:
> a correção com justificativa, os recursos do trio e a policy do PDF) **no portão 9.4**, para entrar junto do merge.
>
> 🟨 **Conferência do PR #82 (21/10/2026): quatro ajustes ANTES do merge, no mesmo PR** — a página do curso **só leitura**
> no currículo vigente (sem seletor); a aba **Currículo** (lista e consulta só leitura); **Novo currículo** e a edição de
> **todo** o currículo dentro de **Editar curso**; e os **horários do currículo** (emenda à RC-1: os regimes nomeados vão
> para o currículo 1 de cada curso — **M5**, que altera, autorizada com a prova na cópia do remoto). A M4 e a M5 entram no
> remoto pelo rito e o merge vem **logo em seguida**. A `PEND-020-3` foi respondida: custo **é** controle da CIAARA-11.


Registrar um currículo novo (disciplinas, UEs, CH, avaliações, duração) **sem** alterar o vigente, e planejar as turmas do ano seguinte por ele, enquanto as turmas em andamento seguem o currículo em vigor. Mexe no vínculo turma → versão do currículo; não cabe em correção.

---

## Rodada 2 — padrões de tela *(pedido de Bernardo Villas Boas, 22/10/2026)* — ✅ CONCLUÍDA em 24/10/2026

> ✅ **Os três blocos da rodada na `main`**: o 7 (#84, `bceea83`), o 8 (#86, `977b71a`) e o 9 (#88, `d2da1ac`), **aprovados em
> conferência conjunta** por Bernardo Villas Boas em 23/10/2026.

## Bloco 7 — Padrões de tela (spec própria, sem banco) — ✅ CONCLUÍDO em 22/10/2026

> ✅ **Concluído em 22/10/2026** — spec `022-bloco-7-padroes-de-tela`, pelo fluxo `/corrigir`, num PR só: **#84**,
> **APROVADO** por Bernardo Villas Boas (itens 1–6; itens 7–11 acrescentados na conferência, no mesmo PR; D-1 a D-30 e
> A-1 a A-6 como ficaram) e mesclado por squash na `main` em **`bceea83`**. **Sem migration** (nada em `supabase/` nem em
> `lib/tipos/`). CI verde na `main` (run `39873438898`: 2.682 de unidade em 197 arquivos · 1.022 pgTAP em 66 · 443 invariantes e RLS em 27 · 552 de ponta a ponta + 7 pulados, sem instável) e Production servindo o merge; o ramo foi apagado,
> local e remoto.

1. **Botões padrão como ícone** com dica e nome acessível, no topo e à direita; componente único `BotaoDeIcone`, com o
   vocabulário fechado de ícones, e a guarda `tests/unidade/botoes-de-icone.test.ts`. O texto continua nos diálogos de
   confirmação destrutiva e no rodapé dos diálogos de formulário. O tema virou três ícones.
2. **Edição e cadastro em diálogo ou página própria**: a disciplina ganhou página própria em *Editar curso*
   (`/cursos/[curso]/editar/disciplinas/[disciplina]` e `/nova`); UE, avaliação do currículo, arbitrado, regime,
   limite, novo currículo, previsto, período, instrutores da turma, TA fora do DSA, juntar, parar dia, assinaturas,
   sala e nome do perfil abrem em diálogo. A guarda `tests/e2e/sem-campo-aberto.spec.ts` (SC-001).
3. **Ordem por classificação** (Regular → Expedito → Especial → Estágio de Qualificação → Aperfeiçoamento Avançado →
   as demais; dentro, pela sigla; turmas pelo curso e depois o ano), por `lib/dominio/ordem-de-cursos.ts`, em todas as
   listas, cartões, filtros e no submenu.
4. **Sininho de avisos** no cabeçalho e a página **Avisos** (`/avisos`), agrupada por módulo, com link para onde se
   resolve; o "visto" no navegador. **Os oito quadros de aviso das páginas saíram**, e o quadro da §6 da spec diz onde
   cada aviso passa a aparecer.
5. **Curso**: a aba *Grade* virou *Turmas* (`?aba=grade` redireciona); *Sobre o Curso* só com informações gerais (as
   regras de avaliação foram para a aba *Avaliações*); *Horários* sem as vigências, com o ícone que leva à edição dos
   regimes.
6. **Cores dos cartões do DSA** no preenchimento: aula, atividade e EI em azul claro (`planejado`), avaliação em verde
   (`executado`), conflito em amarelo (`atrasado`), feriado e dia parado em lilás (`conformidade`). **O papel não
   mudou**: `app/print/` e `lib/dominio/dsa/` sem diferença contra a `main` de partida.

**Conferência de 22/10/2026** *(Bernardo Villas Boas)*: itens 1–6 **aprovados**, decisões como ficaram, e cinco itens
acrescentados **no mesmo PR, antes do merge**:

7. **Pizza com todas as fatias**, sem "Outras" — desfaz o teto de 5 do componente e a Q-11 da spec 016 (emendas no
   documento 23 §7 e no `FR-007.2` da spec 016). Acima de 5, cada fatia leva o número e a legenda numerada diz o resto.
   A escolaridade dos instrutores, que ficava em barras só pelo teto, passou a pizza (`FR-026.2`).
8. **Gráficos de disciplinas pelo nome**, não pelo código; nome longo usa o *Nome no DSA* ou a abreviação do Bloco 2
   (`nomeNoGrafico`).
9. **Editar curso em três grupos** — *Identidade do curso*, *Oferta e custo*, *Currículo e suas partes* —, com a
   vigência do regime de horário dentro da parte *Horários*.
10. **Estatísticas de Cursos** no painel recolhível de Instrutores (agora em `components/ciaara/`): os dois números, a
    pizza de cursos por classificação e a duração em semanas de cada curso; a duração média por classificação saiu.
11. **Aviso de carga só ACIMA da faixa** — mudança de regra autorizada nominalmente (emenda ao `FR-016` da spec 006 e à
    T011 d; a faixa do `RN-2027-06` não muda), com o caso que discrimina (40h com 4 h por semana não avisa, nem no
    sininho; 20h com 14 h avisa).

**Pendências novas, achadas e não corrigidas:**

- **`PEND-022-1`** — *`inicio.spec.ts` (`FR-017.6`) conta um recorte que outras amostras também povoam.* O caso lê o
  número *Turmas no recorte* de `?classificacao=expedito&modalidade=ead` antes e depois de desativar um curso, e
  `semearCursos` (usada por 12 arquivos de `tests/e2e`, medido em 22/10/2026) cria turmas expeditas EAD no ano corrente, num processo novo a cada
  repetição: qualquer semente concorrente entre as duas leituras muda a conta. Medido no CI do PR #84, em que a guarda
  nova também a usava (consertado ali com amostra própria). Proposta: contar só as turmas da própria amostra. Classe
  da `PEND-014-7`.
- **`PEND-022-2`** — *o tempo da página Avisos com o dado real não foi medido.* Ela faz 17 leituras em paralelo
  (`app/(app)/avisos/leitura.ts`), sobre todas as turmas, instrutores e avaliações que a pessoa alcança, e o sininho
  pede o resumo no máximo uma vez a cada 2 minutos. Proposta: medir sobre a cópia do remoto antes de otimizar.

## Bloco 8 — Calendário em Atividades e desfazer feriado no DSA (spec própria) — ✅ CONCLUÍDO em 23/10/2026

> ✅ **Concluído em 23/10/2026** — spec `023-bloco-8-calendario`, pelo fluxo `/corrigir`, num PR só: **#86**, **APROVADO** por
> Bernardo Villas Boas (D-1 a D-18 como ficaram; a M2 sem portão confirmada, pelo resultado idêntico) e mesclado por squash
> na `main` em **`977b71a`**. As duas migrations no remoto antes do merge (backup `remoto-20261022-232457.sql`; 94 e 94;
> esquema `e5b55421…`, 2.425 objetos, igual nos dois bancos). CI verde na `main` (run `39895925086`: 2.697 de unidade ·
> 1.035 pgTAP · 450 invariantes e RLS · 554 de ponta a ponta + 1 instável da `PEND-014-7` + 7 pulados) e Production servindo
> o merge; o ramo foi apagado, local e remoto.

_Pedido de Bernardo Villas Boas, 22/10/2026, pelo `/corrigir`._ Spec `023-bloco-8-calendario`, ramo
`fix/BLOCO-8-calendario`, um PR.

1. 🐛 **DSA**: parar o dia de todas as turmas grava um feriado no calendário, e nada o desfazia — a faixa de paradas não
   o lia. Agora o feriado aparece na faixa (*"· todas as turmas"* ou *"· turmas escolhidas"*) com o ícone **Desfazer**
   para quem tem `calendario.editar`, com confirmação; desfazer **inativa**.
2. **Atividades → aba Calendário** (Admin e Encarregado): o ano escolhido, com as linhas ativas e inativas; cadastrar e
   editar em diálogo, com **tipo** (FR, LA, LP, RC, PF — a lista do *Parar dia*) e **abrangência** (todas as turmas ou
   turmas escolhidas); inativar e reativar com confirmação; *Parar dia* de todas as turmas; o aviso *"dia bloqueado com
   lançamento"* no sininho.
3. **Efeito medido** na cópia do remoto (`specs/023-…/antes-depois.md`): o 28/10/2026 (`FER-000024`) **já estava
   inativo** desde 22/10/2026 12:30 UTC, inativado sem sessão; inativá-lo devolve 1 dia útil e 5 a 8 TA de saldo a 8
   turmas, sem mudar veredito.
4. e2e por clique: `tests/e2e/calendario.spec.ts`.

**Pendências novas, achadas e não corrigidas:**

- **`PEND-023-1`** — *as 33 linhas antigas do calendário não têm tipo* (D-2): a tela lê a sigla do nome (`FR — …`) e,
  sem sigla, mostra *"não informado"*. Classificar as antigas é `UPDATE` em dado existente (portão 9.4), ou edição linha
  a linha pela tela nova.
- **`PEND-023-2`** — *o `D21` continua no dado*: *Nossa Senhora Aparecida* segue também em **12/11/2026**
  (`FER-000023`, ativo, além das duas linhas de 12/10). Corrigível agora pela aba Calendário, por Bernardo.
- **`PEND-023-3`** — *a alteração em semana de DSA já publicada*: mudar o calendário muda a semana sem aviso de *"alterado
  desde a publicação"*, porque a publicação ainda não existe. ✅ **Fechada pelo Bloco 9** (spec 024: o aviso do RP-4 compara
  o conteúdo da semana publicada, e o calendário entra nele). Era: ✅ **Coberta pelo Bloco 9** (a publicação do DSA, regra
  **RP-4**: *"se algo de fora mudar uma semana publicada (feriado ou parada pelo Calendário…), o DSA avisa e pede uma
  alteração"*) — decisão de Bernardo Villas Boas, 23/10/2026.

## Bloco 9 — Publicação do DSA (com rascunho) e contagem EAD/semipresencial (spec própria) — ✅ CONCLUÍDO em 24/10/2026

> ✅ **Concluído em 24/10/2026** — spec `024-bloco-9-publicacao-do-dsa`, pelo fluxo `/corrigir`, num PR só: **#88**, **APROVADO**
> por Bernardo Villas Boas (conferência conjunta dos Blocos 7, 8 e 9, 23/10/2026; D-12 a D-19 como ficaram, a D-15 aprovada
> antes) e mesclado por squash na `main` em **`d2da1ac`**, na virada da semana (o papel do DSA mudou). As duas migrations no
> remoto antes do merge (backup `remoto-20261023-192656.sql`; esquema `80345112…`, 2.573 objetos, igual nos dois bancos).
> Production servindo o merge (deploy de `d2da1ac` em `success`); o ramo foi apagado, local e remoto. ⚠️ **O CI da `main`
> sobre `d2da1ac` reprovou em UM caso** (run `40059953003`: 2.717 de unidade · 1.056 pgTAP · 457 invariantes e RLS · 557 de
> ponta a ponta + 1 reprovado + 7 pulados): `ta-fora-do-dsa.spec.ts:169`, **por ser sábado** — o teste gravava o TA fora do
> DSA com a data de hoje, e a situação do DSA acumula até a sexta da semana mostrada. Defeito de teste anterior a este bloco
> (reprovaria em qualquer fim de semana), consertado no PR de encerramento: em fim de semana, o TA vai na sexta da mesma
> semana. O mesmo caso passou nas duas execuções do PR, na sexta-feira.

_Pedido de Bernardo Villas Boas, 23/10/2026, pelo `/corrigir`._ Spec `024-bloco-9-publicacao-do-dsa`, ramo
`feat/BLOCO-9-publicacao-do-dsa`, um PR. ⚠️ **O papel do DSA muda (PRÉVIA/ALT): merge só entre semanas.**

1. **Publicação do DSA** (`docs/correcoes/regras-da-publicacao-do-dsa.md`, RP-0 a RP-8): lançar é **rascunho** (guardado,
   «não salvo», não conta em nada; *Descartar rascunho*) → **Salvar** (só então registra e conta) → **Gerar prévia** (PRÉVIA,
   exige semana salva) → **Publicar** (original, retrato, semana travada) → **Fazer alteração** → **Publicar alteração**
   com justificativa obrigatória (ALT N no papel). Histórico com *Reimprimir*. O aviso *"alterado desde a publicação"*
   inclui o Calendário (fecha a `PEND-023-3`). **Portão autorizado** (22/10/2026): a M2 filtra `salvo` em tudo o que soma
   ou cruza lançamentos — provado na cópia do remoto: as 12 leituras do banco, as telas das 30 turmas e as 327 páginas
   idênticas, fora as 24 do item 2 (14 da EAD e o aviso nas 10 das semipresenciais) (`specs/024-…/antes-depois.md`). As
   duas migrations estão no remoto desde 23/10/2026 (backup `remoto-20261023-192656.sql`; esquema `80345112…`, 2.573
   objetos, igual nos dois bancos); `plano-de-aplicacao-no-remoto.md`.
2. **EAD não conta TA** em lugar nenhum (andamento, saldo, Início, Turmas): o aviso da Divisão de Ensino a Distância no
   lugar. **Semipresencial** conta só a etapa presencial pela marca **presencial** da disciplina (*Editar curso →
   Currículo → Disciplinas*); sem marca, aviso e conta tudo. Medido nas 6 EAD e 5 semipresenciais da cópia.

**Pendências novas, achadas e não corrigidas:**

- **`PEND-024-1`** — *nenhuma disciplina está marcada presencial*: as 5 semipresenciais seguem contando tudo, com o
  aviso, até alguém marcar as disciplinas presenciais do currículo (pela tela, Bernardo ou o Encarregado).
- **`PEND-024-2`** — *só 1 das 5 semipresenciais tem a etapa presencial cadastrada* (`C-ApA-AuxNav-PR-SP T2 2026`,
  26 a 30/10/2026); nas demais, marcar disciplinas dá o aviso «sem etapa» e continua contando tudo.
- **`PEND-024-3`** — *o aviso do RP-4 não olha o quadro de CH acumulada* (D-8): uma correção numa semana **anterior**
  muda o acumulado impresso nas seguintes já publicadas sem aviso. Proposta: decidir se o quadro entra na comparação.
- **`PEND-024-4`** — *vista salva de uma prova ainda em rascunho, em semanas diferentes*: salvar a semana da vista antes
  da semana da prova deixa a vista salva apontando uma prova que não conta. Raro (a vista vem depois da prova); proposta:
  o Salvar recusar a vista cuja prova é rascunho, com a frase «salve antes a semana da prova».

## Bloco 10 — Padrões de tela, turma, curso, estatísticas, calendário e ano (spec própria) — ✅ CONCLUÍDO em 25/10/2026

> ✅ **Concluído em 25/10/2026** — spec `025-bloco-10-padroes-de-tela`, pelo fluxo `/corrigir`, num PR só: **#90**,
> **APROVADO** por Bernardo Villas Boas em três conferências (24 e 25/10/2026; D-1 a D-41, com D-38, D-39 e D-40 invertidas
> por ele) e mesclado por squash na `main` em **`73d90a6`**. As duas migrations no remoto antes do merge
> (`20261024063555`, backup `remoto-20261024-130503.sql`; `20261024213231`, backup `remoto-20261025-141154.sql`); **98 e
> 98** migrations, esquema `7e7eb3d5…` (2.637 objetos) igual nos dois bancos. CI do PR verde sobre `235d75d`; CI da `main`
> sobre `73d90a6` verde nos três blocos (run `40250135006`: 2.792 de unidade · 1.097 pgTAP · 573 de ponta a ponta, nenhum instável), e o deploy de Production de `73d90a6` em `success`. O ramo foi apagado, local e remoto.

_Pedido de Bernardo Villas Boas, 24/10/2026, pelo `/corrigir`._ Spec `025-bloco-10-padroes-de-tela`, ramo
`feat/BLOCO-10-padroes-de-tela`, um PR. Regras novas **RT-1 a RT-7** e **D-COR-6** em `docs/correcoes/padroes-de-tela.md`
(apontado no `CLAUDE.md`). Os doze itens, as 39 decisões (D-1 a D-37 aprovadas por Bernardo em 24/10/2026; D-38 e D-39 da conferência parcial) e as autorizações A-1 a A-9
estão na spec; o roteiro é `specs/025-…/roteiro-de-conferencia.md`.

⚠️ **UMA MIGRATION, E ELA É PORTÃO 9.4** (`20261024063555_exclusao_permanente_dos_cadastros.sql`): troca a restrição do
rastro e o resultado de três funções de impedimento que a tela já usa, e passa a apagar dado quando chamada. ✅
**Autorizada por Bernardo e APLICADA NO REMOTO em 24/10/2026**, com backup `remoto-20261024-130503.sql`, dry-run só
com ela, **97 e 97** migrations e impressão digital **igual nos dois** (2.637 objetos, `5ab2b13b…`) — registro em
`specs/025-…/plano-de-aplicacao-no-remoto.md` §7.

**Conferência parcial (24/10/2026):** um defeito — *selecionados* em Instrutores ignorava o ano (em 2027 mostrava os 34
de 2026) —, corrigido sem mexer na view, pelo ano da turma (`lib/dominio/selecao-no-ano.ts`).

**Revisão adversarial do PR #90 (24/10/2026):** dez achados corrigidos antes da conferência, cada um com o caso que o
prova visto reprovar antes — o seletor de ano preso no ano de um link, a 1ª aplicação da prova no feriado, o *Excluir* fora
da tabulação, o *Cadastro* de *Editar curso* que voltava ao *Currículo*, entre outros (lista em `spec.md`, §Revisão).

**Segunda conferência (24/10/2026):** a regra RT-6 ganhou a emenda *"o ano de qualquer informação ligada a turma é o ANO
DA TURMA, nunca a data do registro ou a janela da atribuição"*. D-38 e D-39 invertidas; a migration
`20261024213231_ano_da_turma_na_carga_do_instrutor.sql` faz as duas views de carga do instrutor contarem pelo ano da
turma (autorização condicional; efeito medido: só a atribuição da `CAHO 2027` sai de 2026 e vai para 2027) — ✅ **aplicada no remoto em 25/10/2026**, backup `remoto-20261025-141154.sql`, **98 e 98** migrations, impressão
digital igual nos dois (2.637 objetos, `7e7eb3d5…`).

**Pendências novas, achadas e não corrigidas:**

- **`PEND-025-5`** — *a janela efetiva usa a previsão da DISCIPLINA, que tem data de um ano só*: numa turma de outro ano
  (a `CAHO 2027`, no remoto), a janela cai fora do ano da turma — a carga agora conta no ano certo, mas o alerta por
  semana não a vê (as semanas dela são do ano anterior). **Regra proposta por Bernardo (25/10/2026): a janela da carga
  de uma turma é o período da própria turma (início–fim).** Fica registrada, para fatia própria.
- **`PEND-025-1`** — *o curso nunca é excluível*: todo curso tem o histórico do regime, que é só de acréscimo (regra 9.1),
  e o *Excluir* fica sempre desabilitado com a dica. Excluir o curso criado por engano exigiria abrir uma exceção na
  imutabilidade de `curso_regime_historico` — decisão sua.
- **`PEND-025-2`** — *a lateral não lê o `?ano=` do link*: o layout não recebe a URL, então quem abre um link com
  `?ano=2027` vê a página em 2027 e o submenu de Turmas no ano da própria escolha, até escolher de novo.
- **`PEND-025-3`** — *três componentes de exclusão*: `ExclusaoPermanente` (os cadastros novos), `ExcluirInstrutor` e
  `DialogoDeExclusao` (disciplina e UE) fazem a mesma coisa com textos diferentes. Unificá-los é fatia própria — a
  terceira cópia é a que diverge.
- **`PEND-025-4`** — *turma com evento do DSA nunca sai*: os eventos da semana são só de acréscimo **inclusive para a
  `service_role`**; a turma que teve uma semana salva fica presa para sempre — é o que a D-COR-6 pede, e fica escrito
  para ninguém tentar "limpar" depois.

---

## Bloco 11 — Lançamento do DSA e Início com o DSA publicado (spec própria) — ✅ CONCLUÍDO em 26/10/2026

> ✅ **Concluído em 26/10/2026** — spec `026-bloco-11-dsa-lancamento-e-inicio`, pelo fluxo `/corrigir`, num PR só: **#92**,
> **APROVADO** por Bernardo Villas Boas na conferência de 26/10/2026 (D-1 a D-40 como estão) e mesclado por squash na
> `main` em **`eaba093`**. A migration `20261026043358` no remoto antes do merge (backup `remoto-20261026-084656.sql`);
> **99 e 99** migrations, esquema `d69c3a6c…` (2.721 objetos) igual nos dois bancos. CI do PR verde sobre `53e9ac6`; CI
> da `main` sobre `eaba093` verde nos três blocos (run `40339233042`: 2.828 de unidade · 1.120 pgTAP · 476 RLS · 584 casos de
> ponta a ponta — 574 passados, 3 instáveis que passaram na repetição e 7 pulados; a mesma árvore deu 577 sem instável no CI
> do PR), e o deploy de Production de `eaba093` em `success`. O ramo foi apagado, local e
> remoto. As três pendências abertas (`PEND-025-5`, `PEND-026-1`, `PEND-026-2`) ficaram para o próximo bloco, abaixo.

_Pedido de Bernardo Villas Boas, 26/10/2026, pelo `/corrigir`._ Spec `026-bloco-11-dsa-lancamento-e-inicio`, ramo
`feat/BLOCO-11-dsa-lancamento-e-inicio`, um PR. Regras novas **RD-1 a RD-8** em
`docs/correcoes/regras-do-dsa-lancamento.md` (apontado no `CLAUDE.md`). Os oito itens, as decisões D-1 a D-40 (adotadas
por padrão — Bernardo confere no fim) e o roteiro de conferência estão em `specs/026-…/`. **O papel do DSA não muda**:
o merge não espera virada de semana.

**Uma migration, e ela só ACRESCENTA** (`20261026043358_regime_da_semana_do_dsa.sql`, regra 9.4 com a emenda de
19/10/2026): as tabelas `dsa_regime_da_semana` e `turma_regime_vigencia` e as três RPCs do regime de tempos da semana
(RD-3). Nenhuma função, view, policy ou dado existente muda. Rito do remoto em `specs/026-…/plano-de-aplicacao-no-remoto.md`.

**PR #92**, com CI verde. ✅ **A migration está no remoto desde 26/10/2026**, aplicada depois do CI verde e antes do merge,
pelo rito completo: backup `remoto-20261026-084656.sql`, dry-run só com ela, `db push` com saída 0, **99 e 99** migrations
e impressão digital **idêntica** nos dois bancos (2.721 objetos, `d69c3a6c…`). Antes da conferência, uma revisão
adversarial achou **sete** defeitos e os sete foram corrigidos no mesmo PR (`spec.md` §9).

**Pendências novas, achadas e não corrigidas:**

- **`PEND-026-1`** — *o saldo segue o regime de «Editar turma», não o «desde»*: a capacidade e o saldo do Início, de
  `/turmas` e da ficha da turma usam o regime da turma (ou do curso); o regime trocado no DSA *desta semana em diante*
  vale para o lançamento, o papel, a planilha e as ações (D-14), não para o saldo (D-15).
- **`PEND-026-2`** — *o seletor canônico de instrutor diz «o seu perfil não os alcança» para qualquer lista vazia*: a
  aula do DSA ganhou a frase própria (D-32), mas o componente não distingue *"não há"* de *"você não vê"* quando quem
  chama esvazia a lista por outro motivo.

---

## Para o próximo bloco — quatro pendências (registradas por Bernardo Villas Boas em 26 e 27/10/2026)

_Na aprovação do Bloco 11, Bernardo mandou registrar as três primeiras para o próximo bloco; na do Bloco 12, a quarta.
Entram no próximo `/corrigir`, no bloco em que couberem; o texto de cada uma está no bloco de origem._

- ~~**`PEND-025-5`**~~ (Bloco 10) — ✅ **fechada pelo Bloco 14** (spec 029, FR-004): a janela da carga é a previsão
  recortada pelo período da turma, e o período inteiro quando ela não o toca (D-9). *(Registro anterior: a janela da
  carga de uma turma é o período da própria turma, e não a previsão da disciplina, que tem data de um ano só; hoje a
  `CAHO 2027`, no remoto, conta a carga no ano certo, mas o alerta por semana não a vê.)*
- ~~**`PEND-026-1`**~~ (Bloco 11) — ✅ **fechada pelo Bloco 14** (spec 029, FR-005): o saldo e a capacidade seguem o
  regime da semana do DSA, dia útil a dia útil; a D-15 da spec 026 ficou superada.
- ~~**`PEND-026-2`**~~ (Bloco 11) — ✅ **fechada pelo Bloco 14** (spec 029, FR-006). ⚠️ A premissa estava invertida: a
  frase *«o seu perfil não os alcança»* **nunca** aparecia; todo vazio dizia *«Nada cadastrado ainda»*, até o que vinha de
  filtro. Agora quem chama diz o motivo, e o «você não vê» vem da permissão.
- **`PEND-027-1`** (Bloco 12) — a exclusão física da D-COR-6 (`public.excluir_feriado`) ficou sem uso na tela e segue
  chamável por RPC direta pelo Admin e pelo Encarregado (só apaga linha sem registro). Revogar o `execute` é migration
  que altera permissão: portão 9.4.

## Registrada no fechamento da rodada de 26/10/2026 da VIRADA-1 (decisão R4 de Bernardo Villas Boas)

_«Guarda de vigência que ignora vigente_ate: NÃO mexa. Registre-a como pendência.»_

- **`PEND-VIGENCIA-ATE`** — **a guarda de vigência de regime ignora `vigente_ate`.** O gatilho `app.conferir_vigencia_nova`
  recusa a vigência nova quando `app.lancamentos_que_travam_vigencia(vigencia, desde)` acha lançamento, e essa função conta
  **todo** lançamento do curso de `vigente_de` em diante, sem limite em `vigente_ate`. Por isso uma vigência **fechada no
  passado** é recusada por lançamentos que caem **depois** do fim dela.
  - Medido no banco local em 26/10/2026: a vigência de 02/02 a 13/09/2026 da C-Exp-Obs-ME foi recusada por 61 lançamentos da T2,
    todos de 14/09 em diante.
  - Contorno da rodada: a T1 ficou com o relógio como **regime da turma** (`RGH-000001`, `preparo/c-exp-obs-me-t1-2026.sql`).
  - Consertar é migration que ALTERA função de guarda: portão da regra 9.4.

---

## Bloco 12 — Excluir no Calendário (spec própria) — ✅ CONCLUÍDO em 27/10/2026

> ✅ **Concluído em 27/10/2026** — spec `027-bloco-12-excluir-no-calendario`, pelo fluxo `/corrigir`, num PR só: **#100**,
> **APROVADO** por Bernardo Villas Boas na conferência de 27/10/2026 (D-1 a D-17 como estão; os três passos do roteiro
> bateram) e mesclado por squash na `main` em **`054517d`**. A migration `20261027123023` no remoto antes do merge
> (backup `remoto-20261027-103324.sql`); depois do merge, **100 e 100** migrations e esquema `4b7fb5fe…` (2.736 objetos)
> igual nos dois bancos. CI do PR verde sobre `3671e62`; CI da `main` sobre `054517d` verde nos três blocos
> (run `40576211919`: 2.842 de unidade · 1.147 pgTAP · 486 RLS + 1 pulado · 580 de ponta a ponta, nenhum instável, e 7
> pulados), e o deploy de Production de `054517d` em `success`. O ramo foi apagado, local e remoto. O 12/11/2026
> (`FER-000023`) fica para Bernardo excluir pela tela; a `PEND-027-1` foi para o próximo bloco, acima.

_Pedido de Bernardo Villas Boas, 27/10/2026, pelo `/corrigir`, com a decisão de 26/10/2026 (**D-COR-7**)._ Spec
`027-bloco-12-excluir-no-calendario`, ramo `fix/BLOCO-12-excluir-no-calendario`, um PR. **O papel do DSA não muda.**

1. 🐛 **O *Excluir* do Calendário nunca liberava** (medido na cópia `remoto-20261027-061453.sql`: **32 de 32** linhas de
   2026 presas, inclusive o 12/11, inativo e sem semana publicada): `app.registros_do_feriado` (D-COR-6) conta qualquer
   **lançamento salvo de qualquer turma alcançada na semana ISO** da data, e a linha de todas as turmas alcança todas.
2. **D-COR-7**: excluir lógico, sem bloqueio, só do Admin, depois do alerta de impacto; a semana publicada atingida passa
   a avisar *"alterado desde a publicação"*. **Uma migration, que só acrescenta** (`20261027123023`): as colunas
   `feriados.excluido_em`/`excluido_por`, o gatilho que as guarda, e as funções do impacto e da exclusão. ✅ **No
   remoto desde 27/10/2026**, depois do CI verde e antes do merge (backup `remoto-20261027-103324.sql`; **100 e 100**;
   esquema `4b7fb5fe…`, 2.736 objetos, igual nos dois bancos) — `specs/027-…/plano-de-aplicacao-no-remoto.md`.

**Pendências novas, achadas e não corrigidas:**

- **`PEND-027-1`** — *a exclusão física da D-COR-6 fica no banco sem consumidor*: `public.excluir_feriado` e
  `impedimentos_de_exclusao_dos_feriados` não são mais chamadas pela tela e seguem alcançáveis por RPC direta com
  `calendario.criar` (Admin e Encarregado) — a física só passa em linha sem registro nenhum. Revogar o `execute` é
  migration que altera permissão (portão 9.4).

---

## Bloco 13 — Abertura com a moeda do CIAARA na raiz (spec própria) — ✅ CONCLUÍDO em 28/10/2026

> ✅ **Concluído em 28/10/2026** — spec `028-bloco-13-abertura-com-a-moeda`, pelo fluxo `/corrigir`, num PR só: **#103**,
> **APROVADO** por Bernardo Villas Boas na conferência de 28/10/2026 (D-1 a D-13 como estão; o roteiro bateu) e mesclado
> por squash na `main` em **`3f8e499`**. Sem banco. CI do PR verde nos três blocos sobre `7e6852b`; CI da `main` sobre
> `3f8e499` verde nos três blocos (run `40665886580`: 2.863 de unidade · 1.147 pgTAP · 486 RLS + 1 pulado · 589 de ponta a
> ponta, nenhum instável, e 7 pulados), e o deploy de Production de `3f8e499` em `success` — as quatro imagens da moeda
> respondem `200` e a vitrine `/estilo` mostra a seção da moeda. O ramo foi apagado, local e remoto.

_Pedido de Bernardo Villas Boas, 27/10/2026, pelo `/corrigir`._ Spec `028-bloco-13-abertura-com-a-moeda`, ramo
`feat/BLOCO-13-abertura-com-a-moeda`, um PR. **Sem banco. O papel do DSA não muda.** Referência: o protótipo aprovado
(guardado na pasta da spec) e as quatro imagens de `public/abertura/`.

1. **A raiz mostra só a moeda e o botão "Início"** (link para `/inicio`); saem o título, a linha da Divisão/Ambiente, o
   parágrafo e o rodapé da v2.0. O aviso *"Configuração incompleta"* fica igual.
2. **A animação do protótipo, com os mesmos tempos** (~3,5 s): surge no verso, afasta-se de 1,6× a 1× girando duas voltas
   e meia (180° a 1080°), sobe e desce com sombra, para na frente; o reflexo passa e o botão aparece focado. Tema claro
   ouro sobre o fundo do sistema; escuro prata sobre `ciaara-azul-900/800`.
3. **Aba oculta pausa e retoma; Esc ou clique pulam; movimento reduzido abre no quadro final; o botão só é focável
   depois de aparecer.** A página continua Server Component, com uma folha de cliente (`app/AberturaComMoeda.tsx`) e a
   API de animação nativa; os tempos e a máquina de estados num módulo puro e testado (`lib/design/abertura-da-moeda.ts`).
4. **Cinco papéis de cor novos** (`--moeda-*`), ouro no claro e prata no escuro, nos três lugares (`app/globals.css`,
   `lib/design/vocabulario.ts`, a vitrine).

**Pendências novas:** nenhuma.

---

## Bloco 14 — DSA, Início e pendências dos Blocos 10 e 11 (spec própria) — ✅ CONCLUÍDO em 29/10/2026

> ✅ **Concluído em 29/10/2026** — spec `029-bloco-14-dsa-inicio-e-pendencias`, pelo fluxo `/corrigir`, num PR só: **#105**,
> **APROVADO** por Bernardo Villas Boas na conferência de 29/10/2026 (D-1 a D-29 como estão) e mesclado por squash na
> `main` em **`df29101`**. A migration `20261028182926` já estava no remoto antes do merge. CI da `main` sobre `df29101`
> verde nos três blocos (run `40914240883`: 3.023 de unidade · 1.161 pgTAP · 491 RLS + 1 pulado · 605 de ponta a ponta,
> nenhum instável, e 7 pulados), e o deploy de Production de `df29101` em `success`. O ramo foi apagado no remoto (não
> havia cópia local).

_Pedido de Bernardo Villas Boas, 28/10/2026, pelo `/corrigir` — chamado de «Bloco 12» no pedido; o 12 e o 13 já
estavam usados (D-1)._ Spec `029-bloco-14-dsa-inicio-e-pendencias`, ramo `fix/BLOCO-14-dsa-inicio-e-pendencias`, um PR.
Regras novas: **RP-9** (`regras-da-publicacao-do-dsa.md`) e **RT-8** (`padroes-de-tela.md`); emenda da **RN-DIST-03 (a)**
do documento 04 (decisão de 27/10/2026). Os itens 1 a 3 mexem no fluxo do DSA, não no papel: o merge não espera virada
de semana. **Uma migration, que só acrescenta** (`20261028182926_estudo_individual_sem_descricao.sql`), ✅ **no remoto
desde 29/10/2026** pelo rito completo: backup `remoto-20261029-011810.sql`, **101 e 101** migrations e impressão digital
**igual nos dois** bancos (2.737 objetos, `32ba63c9…`); nenhuma linha mudou. **PR #105**, CI verde nos três blocos.

1. **TFM sem teto**: o DSA não recusa nem avisa o TFM acima de 6 TA; o TFM vira disciplina comum (só o recomendado de 25
   o alcança, D-2); os parâmetros ficam inertes (D-3); a sincronização e a carga antiga também (D-4).
2. **Estudo Individual sem «O que é»**: opcional na tela, na ação e no banco (CHECK por categoria); grava nulo; o papel e
   a tela mostram o texto do EI.
3. **Salvar alteração (RP-9)**: guarda a alteração (conta na CH) sem mudar o papel publicado; selo «Em alteração ·
   salva»; Descartar volta ao último salvo.
4. **`PEND-025-5`**: a janela da carga recortada pelo período da turma (a CAHO 2027 entra no alerta de 2027).
5. **`PEND-026-1`**: o saldo e a capacidade pelo regime da semana do DSA (no remoto: 0 turmas mudam hoje).
6. **`PEND-026-2`**: o seletor de instrutor vazio diz o motivo certo.
7. **RT-8**: a turma arquivada conta nas estatísticas e nos cartões do ano dela (medido na cópia do remoto, 2026, sem
   recorte: Concluídas 0 → 13 e Canceladas 0 → 8 nos cartões do Início).
8. **Início em nova ordem**: os DSA publicados no topo, com o papel enquadrado na janela; depois os cartões e o carrossel.

**Pendências novas, achadas e não corrigidas** (texto na spec 029, §9): ~~**`PEND-029-1`**~~ (✅ **fechada pelo Bloco 15**,
spec 030, FR-011: a «Atrasada» do DSA passa pela janela da carga; era: a «Atrasada» do DSA usa a
previsão de um ano só, `vw_disciplinas_execucao`), **`PEND-029-2`** (habilitado inativo na ficha da turma),
**`PEND-029-3`** (o «do curso» do saldo × o do DSA, com o D20 residual), **`PEND-029-4`** (turma sem período continua
invisível ao alerta) e **`PEND-029-5`** (o `TipoTeto` do documento 04 nunca existiu no código).

---

## Bloco 15 — Início (tela cheia, setas), ano no cabeçalho e ajustes do DSA (spec própria) — ✅ CONCLUÍDO em 30/10/2026

> ✅ **Concluído em 30/10/2026** — spec `030-bloco-15-inicio-ano-e-dsa`, pelo fluxo `/corrigir`, num PR só: **#107**,
> **APROVADO** por Bernardo Villas Boas na conferência de 30/10/2026 (D-1 a D-27 como estão; a D-17 com o marinho a 0,10,
> do ajuste de 29/10/2026) e mesclado por squash na `main` em **`3bfa6e0`**, na virada de semana — o papel do DSA mudou.
> Sem banco. CI da `main` sobre `3bfa6e0` verde nos três blocos (run `41055350923`: 3.048 de unidade · 1.161 pgTAP · 491
> RLS + 1 pulado · 611 de ponta a ponta, 1 instável — o `avaliacoes-nas-telas.spec.ts:55`, US10, da `PEND-014-7`, que
> passou na repetição — e 7 pulados), e o deploy de Production de `3bfa6e0` em `success`. O ramo foi apagado, local e
> remoto.

_Pedido de Bernardo Villas Boas, 29/10/2026, pelo `/corrigir`._ Spec `030-bloco-15-inicio-ano-e-dsa`, ramo
`fix/BLOCO-15-inicio-ano-e-dsa`, um PR. **Sem banco.** Regras emendadas: **RT-1** (as setas e os grupos) e **RT-6** (o
seletor no cabeçalho) em `padroes-de-tela.md`; **RD-2**, **RD-4**, **RD-6** e **RD-7** em `regras-do-dsa-lancamento.md`;
**RP-3** (o histórico em abas) em `regras-da-publicacao-do-dsa.md`. ⚠️ **O papel do DSA muda** para a semana sem Estudo
Individual lançado (a linha fixa sai — item 4): o merge espera a virada de semana.

1. **Tela cheia**: clicar no papel do DSA no Início (ou `Enter` nele) abre o papel ampliado ao máximo que cabe, com *Sair
   da tela cheia*, `Esc` e as setas do carrossel (D-2, D-3, D-22).
2. **Setas (RT-1)**: a semana com as setas nos cantos e as datas curtas no centro, com o calendário; o carrossel com as
   setas nas laterais, no meio da altura — nos dois carrosséis do Início (D-4); dica *Voltar*/*Avançar* (D-5).
3. **Ano no cabeçalho (RT-6)**: um seletor só, antes do sininho; saem os sete das páginas; na página sem ano no endereço,
   a escolha vai só para o cookie (D-7); o `ano` da semana ISO do DSA não é tocado.
4. **Estudo Individual só lançado** 🐛: o que «voltava» era a **linha fixa sintética** do papel e da grade (nada relançava
   EI ao abrir a semana — medido). Ela sai da tela, da prévia, do papel e da planilha (D-9); *Remover EI* na barra, a
   exclusão pelo cartão e o *Lançar EI* em ícone (D-11, D-12). Os retratos publicados não mudam, e o RP-4 compara os
   campos de origem (D-10).
5. **Editar antes de publicar, sem ALT**: ✅ **já estava feito** (`situacaoDaSemana`: a trava só nasce da publicação; a
   prévia não grava evento) — provado por caso novo de ponta a ponta.
6. **Cartão do lançamento**: *Salvar · Cancelar · Excluir* em ícones, juntos no canto inferior esquerdo; a disciplina por
   extenso e quem ministra no título (D-13).
7. **Abas de versão**: *Minuta · Original · ALT N* no lugar de *Versões publicadas*, com o papel de cada versão e
   *Reimprimir*; `?versao=` (D-15, D-23).
8. **PRÉVIA** — *ajustada na conferência de 29/10/2026*: **na frente** dos cartões, uma palavra só, 150 pt na diagonal da
   folha, no marinho a 0,10, sem capturar clique (D-17). Atrás, como no primeiro corte, ela sumia na semana com todos os
   tempos lançados; o caso de ponta a ponta usa essa semana. O carrossel do Início só mostra papel publicado, sem marca
   (D-27).
9. **Cabeçalho do DSA numa linha** 🐛: *código (link) · Semana N de T · 26/10 a 31/10/2026*; saem *Voltar à turma*, o ano
   solto e o quadro *Semana do curso / Período / Alunos* da tela; em *Editar turma*, o código vira o link da ficha.
10. **Barra única do DSA (RD-6)**: navegação | lançamento | publicação, só ícones; as paradas da semana ficam abaixo do
    cabeçalho (D-19).
11. **`PEND-029-1`** 🐛: a «Atrasada» do DSA pela janela da carga (D-21) — medido no remoto (29/10/2026, só leitura, a
    regra inteira de `estaAtrasada`): de 38 linhas «Atrasada» para 18; as 20 que mudam são da CAHO 2027.

**O que a verificação achou e mudou** (spec 030, §11): o seletor de ano saiu do `Suspense` — com a reserva, toda página
aberta por endereço tinha, por um instante, dois seletores, e o visível mostrava o ano guardado em vez do `?ano=`; e a tela
cheia, aberta pelo teclado, pedia dois `Esc` (o primeiro fechava só a dica do ícone) — agora o foco vai para a própria
sobreposição. Os dois têm caso de ponta a ponta visto reprovar com o defeito de volta.

**Pendências novas:** nenhuma. A `PEND-025-2` (a lateral não lê o `?ano=`) continua como estava (D-8).

---

## Bloco 16 — Lançamento no DSA, mais de um instrutor, papel e abas de acompanhamento (spec própria) — ✅ CONCLUÍDO em 01/11/2026

> ✅ **Concluído em 01/11/2026** — spec `031-bloco-16-dsa-instrutores-papel-abas`, pelo fluxo `/corrigir`, num PR só:
> **#109**, **APROVADO** por Bernardo Villas Boas em duas conferências (31/10/2026: o pedido, com o item 3a mantido, a
> `PEND-031-1` aberta e a D-10 aprovada; 01/11/2026: os ajustes A a D, com D-19 a D-25 como estão) e mesclado por squash
> na `main` em **`9f79d68`**, na virada de semana — o papel do DSA mudou. Duas migrations que só acrescentam, as duas no
> remoto antes do merge: `20261030224204` (backup `remoto-20261030-211901.sql`) e `20261031151628` (backup
> `remoto-20261031-141540.sql`); 103 e 103 migrations e a impressão digital igual nos dois bancos (2.781 objetos,
> `315a6f87…`). CI da `main` sobre `9f79d68` verde nos três blocos (run `41311437377`: 3.083 de unidade · 1.183 pgTAP · 497 RLS + 1 pulado · 616 de ponta a ponta, 1 instável — o `inicio.spec.ts:363`, da `PEND-022-1`, que passou na repetição — e 7 pulados), e o deploy de Production de `9f79d68` em `success`. O ramo foi
> apagado, local e remoto.

_Pedido de Bernardo Villas Boas, 30/10/2026, pelo `/corrigir`._ Spec `031-bloco-16-dsa-instrutores-papel-abas`, ramo
`fix/BLOCO-16-dsa-instrutores-papel-abas`, um PR. Regras: **RD-9** (nova) e nota na **RD-1** em
`regras-do-dsa-lancamento.md`; **RP-1** (o campo ALT) em `regras-da-publicacao-do-dsa.md`; nota datada na **`RN-INST-04`**
do documento 04. **Uma migration, que só acrescenta** (`20261030224204`), com a recriação de `vw_instrutor_carga_anual`
de efeito zero medido na cópia do remoto. ⚠️ **O papel do DSA muda** (itens 5, 6, 7 e 8): o merge espera a virada.

1. **Lançar e Cancelar em ícones** no formulário de lançamento (todos os tipos; *Fechar* depois de gravar com aviso).
2. ***Início*** no lugar de *Em qual tempo começa* (lançamento e edição).
3. **Avaliação sem *Técnica de ensino*** (lançamento e edição). ⛔ **Tipo × Instrumento ficou PARADO**, por instrução do
   pedido: no remoto, *Prova Escrita* aparece com PE, PM, PO e TI, e o tipo vai ao papel e ao casamento com o planejado
   (`PEND-031-3`).
4. **Estudo Individual sem instrutor** (a ação grava nulo).
5. **Apoio Individualizado** sem *"alunos específicos"*; o RP-4 lê o texto antigo do retrato publicado como o novo.
6. **Mais de um instrutor por aula (RD-9)**: *Instrutores adicionais* do cadastro, só habilitados; a CH da turma conta
   uma vez, a carga ministrada de cada um conta os TA inteiros; papel e cartão com todos os nomes.
7. **ORIGINAL / ALT N / PRÉVIA** no campo ALT do papel.
8. **Instrutor e local na mesma linha** do cartão (o local sumia no cartão de 1 TA).
9. **Abas de acompanhamento**: *Disciplinas* (igual) · *Avaliações* · *APOINST* · *Palestras* (*Em breve*), em
   `?acompanhamento=`.

**Conferência de 31/10/2026** (Bernardo Villas Boas): *"O que não está abaixo: APROVADO."* O item 3a fica como está
(`PEND-031-3` fechada), a `PEND-031-1` fica aberta e a D-10 aprovada. **Ajustes no mesmo PR**, antes do merge (spec 031,
§8): **A.** o Estudo Individual sem o campo *Tipo de atividade* (uma opção só, já escolhida); **B.** o papel corta os
tempos finais sem lançamento na semana, e as linhas que sobram dividem a altura (a tela e o *Reimprimir* das versões já
publicadas não mudam); **C.** o cartão adaptável — os instrutores todos em negrito, empilhados quando há altura, o local na
última linha ou na dos instrutores, o conteúdo distribuído pela altura (o "defeito" da CAHO 2026 era a alteração ainda
não publicada: o papel segue o publicado, RP-9); **D.** a aba *Avaliações* com *Avaliação · Situação · Data de aplicação ·
Data da vista* e o **Editar** por linha (situação e datas com justificativa, histórico na linha, edita quem lança o DSA,
não muda a CH; a ficha mostra a mesma situação) — **uma migration que só acrescenta** (`20261031151628`, a tabela
`ajustes_de_avaliacao`; nenhuma view muda).

**Pendências novas:**

| # | Pendência | Bloqueia |
|---|---|---|
| **PEND-031-1** | **As 25 aulas com «Demais instrutores» em texto livre não contam na carga** *(medido no remoto, só leitura, 30/10/2026)*: o texto (`outros_instrutores`, spec 014 FR-046) guarda o código do 2º instrutor; trazê-las para os adicionais daria **+72 TA** ao instrutor de código 162 e **+34 TA** ao 40 em 2026, e **1** código não casa com instrutor nenhum. É migration que muda resultado de tela: portão 9.4, decisão de Bernardo | Nada |
| **PEND-031-2** | **O conflito de instrutor (`RN-CONF-01`) não olha os adicionais** *(spec 031, D-12)*: um adicional em duas turmas no mesmo tempo não acusa conflito. Recriar `vw_ocupacao_ta` | Nada |
| ~~**PEND-031-3**~~ | ✅ **FECHADA em 31/10/2026** *(decisão de Bernardo Villas Boas na conferência do Bloco 16: "Tipo de avaliação e Instrumento ficam os DOIS")*. **O motivo, medido no remoto em 30/10/2026 (só leitura):** os dois guardam informação diferente — *Prova Escrita* aparece com os instrumentos PE, PM, PO e TI; *Prova Prática* com PP e PM; *Trabalho* com TG, TI e PM —, e os dois são lidos: o **tipo** pelo título da prova no papel, pela planilha e pelo casamento com o planejado (`RN-AVAL-01`); o **instrumento** pela vista obrigatória (`RN-AV-13`). | — |

---

## Bloco 17 — Página da turma (saldo e cartões), abas e Atividades (spec própria, sem banco) — ✅ CONCLUÍDO em 01/11/2026

> ✅ **Concluído em 01/11/2026** — spec `032-bloco-17-turma-saldo-e-atividades`, pelo fluxo `/corrigir`, num PR só:
> **#111**, **APROVADO** por Bernardo Villas Boas na conferência de 01/11/2026 (D-1 a D-10 como estão) e mesclado por
> squash na `main` em **`d102b34`**. **Sem banco** e sem mudança no papel do DSA (o merge não esperou a virada). CI da `main` sobre `d102b34` verde nos três blocos (run `41368177634`: 3.090 de unidade · 1.183 pgTAP · 497 RLS + 1 pulado · 620 de ponta a ponta, nenhum instável, e 7 pulados), e o deploy de Production de `d102b34` em `success`. O
> ramo foi apagado, local e remoto.

_Pedido de Bernardo Villas Boas, 01/11/2026, pelo `/corrigir`._ Regra nova **`RN-SALDO-01`** no documento 04 (só no
`.md`, autorização nominal no pedido), que **substitui a situação do saldo da D-COR-2**.

1. **Cartões compactos** na ficha da turma (RT-7) e a **situação da turma num cartão** na cor dela (saiu da lista de dados).
2. **Cartões novos:** *CH restante* (prevista − executada), *Dias úteis até o término* (de amanhã; sem feriado, licença,
   dia parado nem dia bloqueado no DSA de dia inteiro) e *CH disponível até o término* (Σ do TA/dia do regime em vigor em
   cada dia útil).
3. **Saldo de CH (`RN-SALDO-01`)** = CH disponível − CH restante: **Adiantada** acima de uma semana de aula (TA/dia em vigor
   × 5), **Dentro do previsto** de 0 a uma semana, **Atrasada** abaixo de 0 — só na turma ativa; a mesma decisão, por
   `andamentoDaTurma`, na ficha, em `/turmas`, no Início e nos Avisos.
4. **Abas APOINST e Palestras** na turma, com «Em breve».
5. **Atividades · Calendário · Palestras** (Palestras com «Em breve»).
6. **Estudo Individual fora da lista de Atividades**, da contagem e do filtro; nada apagado, o DSA e a CH não mudam.

**A medição** (cópia `remoto-20261101-120620.sql`, 01/11/2026, pelas funções da tela; spec 032 §6): nenhum saldo mudou
naquele dia (os 6 dias parados futuros são de parte do dia); mudou o veredito — `CAHO 2026` **Adiantada** (+62 TA),
`C-Ap-HN 2026` e `C-Espc-HN 2026` **Dentro do previsto** (+37, +25), e `C-Ap-FR 2026`, `C-Espc-FR 2026` e
`C-ApA-AuxNav-PR-SP T2 2026` **Atrasada** (−9, −80, −228), as três que já estavam *em atraso*. ⚠️ **O primeiro CI do PR
reprovou em 7 casos**: seis eram testes que ainda liam a situação no cabeçalho ou contavam 8 cartões, e um era defeito
real — a turma EAD ficava sem o cartão da situação —, corrigido no mesmo PR.

**Pendências novas:** nenhuma.

---

## Rodada de correções — encerrada até o Bloco 17 (01/11/2026)

_Encerramento pedido por Bernardo Villas Boas na aprovação do Bloco 17, 01/11/2026._ Os **Blocos 1 a 17** (specs 016 a
032) estão na `main`. O que segue aberto neste plano, lido nas tabelas de pendência dos blocos acima (as fechadas estão
riscadas lá):

**Técnicas** — pedem código, teste ou decisão de desenho:

- **Suíte:** `PEND-014-7`, `PEND-021-2`, `PEND-021-3` e `PEND-022-1` (ponta a ponta instável ou dependente de outra
  amostra); `PEND-016-2` (teste que confere o valor que digitou); `PEND-016-4` (prévias fora do `tsc`); `PEND-019-2`
  (servidor órfão na 3100); `PEND-020-1` e `PEND-021-1` (pgTAP escrito para a base do ETL).
- **Regra e cálculo:** `PEND-016-1` (CHD em três lugares); `PEND-017-1` (três critérios de «disciplina concluída»);
  `PEND-029-3` (o «do curso» do saldo × o do DSA, com o D20 residual); `PEND-029-4` (turma sem período invisível ao
  alerta); `PEND-029-5` (`TipoTeto` do documento 04); `PEND-031-1` (as 25 aulas com «Demais instrutores» em texto —
  portão 9.4); `PEND-031-2` (conflito de instrutor sem os adicionais); `PEND-024-3` e `PEND-024-4` (publicação do DSA:
  quadro de CH acumulada e vista de prova em rascunho).
- **Telas e cadastros do sistema:** `PEND-017-2` (comentário vencido sobre o código da turma); `PEND-017-3` (cartão de
  1 TA na planilha); `PEND-018-1` (troca de regime por semana); `PEND-018-2` (catálogo de horários sem tela);
  `PEND-019-1` (submenu só se atualiza com as próprias ações); `PEND-020-2` (remover o PDF, que segue a `STORAGE-1`);
  `PEND-022-2` (tempo da página Avisos); `PEND-025-1` a `PEND-025-4` (curso nunca excluível, lateral sem `?ano=`, três
  componentes de exclusão, turma com evento do DSA); `PEND-027-1` (exclusão física do feriado sem consumidor);
  `PEND-029-2` (habilitado inativo na ficha da turma).

**De cadastro de Bernardo** — corrigem-se pela tela, sem código:

- `PEND-014-4` (`C-Exp-MetocOf V` marcada sem UE e com 50 TA de UE); `PEND-014-5` (`TDI-000042` sem par ativo);
  `PEND-017-4` (*Nome no DSA* das disciplinas acima de 19 caracteres); `PEND-023-1` (as 33 linhas antigas do calendário
  sem tipo); `PEND-023-2` (o 12/11/2026, `FER-000023`); `PEND-024-1` (marcar as disciplinas *Presencial* das
  semipresenciais); `PEND-024-2` (a etapa presencial das 4 semipresenciais sem ela).

---

## Bloco 18 — O módulo de Atividades (spec 033) — ✅ ENCERRADO

_Aprovado por Bernardo Villas Boas em 07/12/2026 e mesclado na `main` por squash em `ae7a323` (PR #113); a Production serve o merge._

_Pedido de Bernardo Villas Boas, 03/11/2026, pelo `/corrigir`, com a parada do passo 0 conferida no mesmo dia
(«recomendações, com estes detalhes»)._ Regras novas **RA-1 a RA-9** em
[`regras-de-atividades.md`](regras-de-atividades.md), apontadas no `CLAUDE.md` e no documento 04 (nota datada, nenhuma
`RN-` muda). Spec, plano, tarefas, medição do efeito zero, reversão e roteiro em `specs/033-bloco-18-atividades/`.

**Pendências novas** (achadas no bloco e não corrigidas — portão, decisão ou cadastro):

| # | Pendência | Bloqueia |
|---|---|---|
| **PEND-033-1** | **Cadastro de Bernardo:** o EST-QF-APOC não tem a linha de **1 h de TR** que o PDF declara (passo 0, §1) | Nada |
| **PEND-033-2** | **A grafia dos currículos de 2027** (APOINST, «Prática Oceanográfica / Topogeodésica / Hidrográfica») só se confere quando os PDFs de 2027 chegarem; nos de 2026, nenhuma ocorre como nome (passo 0, §4) | Nada |
| **PEND-033-3** | **O banco não recusa trocar a classificação de um tipo usado por AEC prevista** quando a escrita em `config_listas` é direta (PostgREST, `parametros.editar`): só a Server Action recusa. Fechar é um gatilho em tabela existente — portão 9.4 | Nada |
| **PEND-033-4** | **«Admin edita» o catálogo (RA-1):** no banco vale a policy de sempre de `config_listas` (`parametros.*`, Admin **e** Encarregado), como as salas (D-6). Só o Admin = mudar policy, portão 9.4 | Nada |
| **PEND-033-5** | **`app.impedimentos_de_exclusao_da_disciplina` não conhece `aec_previstas_curriculo.disciplina_id`**: a exclusão permanente de uma disciplina sem histórico mas citada por AEC prevista recusa com o `23503` cru da FK, em vez do impedimento nomeado. Ensinar o porteiro é recriar função — portão 9.4 | Nada |
| **PEND-033-6** | **A APOINST fica na disciplina do currículo antigo se a turma trocar de currículo** (`app.trocar_linhas_da_versao` não a leva pela linhagem). A troca só existe sem lançamento; mudar a função é portão 9.4 | Nada |
| **PEND-033-7** | **Decisão:** o «TA da disciplina» deve disparar o alerta do recomendado semanal por disciplina (`vereditoDosTetos`), como a aula? Hoje não dispara | Nada |
| **PEND-033-8** | **Curso fora de oferta:** *Registrar cumprimento* e *Nova APOINST* aparecem e a ação recusa com a frase do curso inativo; o botão não some (o mesmo vale para os ajustes de avaliação do Bloco 16) | Nada |
| **PEND-033-9** | **Lançamento com disciplina que segue o tipo impede a troca AEC → TAD/TR** do catálogo: a ação recusa e aponta onde; marcá-lo como «Conta como AEC» automaticamente mexeria em dado do operador (decisão) | Nada |
| **PEND-033-10** | **Cobertura que falta:** o aviso de APOINST atrasada contra o banco, o sininho dos avisos de Atividades por clique e o vínculo com APOINST pelo DSA (exigem turma de 2027 em diante com instrutor designado) | Nada |
| **PEND-033-11** | **O cartão de edição do DSA** mantém o Local em texto livre, sem a lista de salas | Nada |
| **PEND-033-12** | **`AvisoDaLista`** mora em `app/(app)/admin/usuarios/` e é importado pela lista de Atividades e pela aba da turma: mover para `components/ciaara/` | Nada |
| **PEND-033-13** | **A parada do dia de uma turma** (`bloqueia_aula`) aparece na lista de Atividades com o *Desativar* como rascunho; pela D-2 ela vale na hora e se desfaz pelo *Desfazer* do DSA ou pelo Calendário | Nada |
| **PEND-033-14** | **A colisão de termo volta à tela:** «Atividade Extraclasse» é o rótulo do tipo AEC (decisão 4) e é o nome que a `RN-CRONOS-02` dá ao lançamento vinculado a matéria. Registrada no documento 04, não corrigida (regra 1) | Nada |

---

## Bloco 19 — Os currículos de 2027 (spec 034) — ✅ ENCERRADO

_Aprovado por Bernardo Villas Boas em 07/12/2026 e mesclado na `main` por squash em `3b4fcd0` (PR #114). CI verde na `main` sobre `3b4fcd0` (run `47945594985`, os três blocos) e Production servindo o merge._

_Pedido de Bernardo Villas Boas, 07/12/2026, pelo `/corrigir`, com a parada do passo 2 conferida no mesmo dia («OK nas
recomendações D-1 a D-11»)._ Os currículos de 2027 do **C-Ap-HN** e do **C-Ap-FR** (Of nº 11-12/2026 do CIAARA) e do **CAHO**
(Anexo A, ODT) entram como **Currículo 3** (o 2 de cada um, criado pela tela em 07/12/2026, foi descartado por Bernardo
antes da carga — RC-2), vigência **01/01/2027**, por uma migration de dado que só acrescenta
(`20261207200144_curriculos_2027.sql`), gerada dos CSV revisados em `scripts/etl/dados/curriculos_novos/`. C-Ap-HN e C-Ap-FR
**por competências e sem UE** (o documento não tem UE); CAHO com as **131 UEs**. **Os C-Espc não mudam**: o documento deles
também é por competências (item 4 sem objeto) e o PDF já estava no balde (Bloco 18). Nenhuma turma troca de currículo. Spec,
pareamento, reversão e roteiro em `specs/034-bloco-19-curriculos-2027/`. PR **#114**, empilhado sobre o #113.

**Pendências novas** (achadas no bloco e não corrigidas — cadastro, documento ou decisão):

| # | Pendência | Bloqueia |
|---|---|---|
| **PEND-034-1** | **Cadastro de Bernardo:** as **32** avaliações do currículo lidas com dúvida (D-7), em `scripts/etl/dados/curriculos_novos/avaliacoes_em_duvida.csv` — curso, disciplina, página e a dúvida | Nada |
| **PEND-034-2** | **Cadastro de Bernardo (D-11):** o dia parado da **C-Ap-HN 2027** em **01/01/2027** («CONFRATERNIZAÇÃO UNIVERSAL», criado em 07/12/2026, fora do período da turma) faz a turma contar como «com lançamento» e **recusa a troca de currículo** dela | A troca da C-Ap-HN 2027 para o Currículo 2 |
| **PEND-034-3** | **Os documentos de 2027 têm oito pontos estranhos** (atos de aprovação sem data, `HN-2107-0510` × `HN-2707-0510`, dois «TOTAL DE TA» na Navegação Astronômica, total do Inglês Técnico, CH da avaliação em branco no TFM do C-Ap-FR, «da DEnsM» nos anexos, RCCM-MB 8 TA, códigos dos C-Espc) — `specs/034-…/passo-2-pareamento.md` §7. Listados, não corrigidos (regras 1 e 3) | Nada |
| ~~**PEND-034-4**~~ | ✅ **Fechada em 08/12/2026 (spec 035):** `.claude/worktrees/**` entrou no `globalIgnores` do `eslint.config.mjs` — o `pnpm lint` local voltou a sair 0 sem apagar as cópias (que o git segue não conseguindo apagar). *(Registro anterior: `.claude/worktrees` (cópias antigas `bloco-2`, `bloco-8`) entram no `eslint .` local: 649 erros que não são de código do repositório. O CI não as tem.)* | — |
| **PEND-034-5** | **`cursoPorCompetencias` é lido e ninguém consome** (`app/(app)/turmas/[turma]/dsa/leitura.ts`): o DSA trata o currículo por competências igual a qualquer disciplina sem UE (D-DSA-1, alerta «Sem unidade de ensino escolhida»). Decidir se o alerta some no currículo por competências | Nada |

⚠️ **Conserto de teste no PR:** `tests/invariantes/planilha-igual-ao-papel.test.ts` reprovava **pela data em que rodava** — a
semente do DSA lança 2 TA «à frente de hoje», que em 07/12/2026 caiu depois da última semana da pasta (medido também na ponta
do Bloco 18, `e0d3f99`). A CRONOS passou a ser comparada com a base só nas semanas da pasta.

---

## Épico 7 — Cronogramas, sem Gantt e sem motor preditivo (spec 035) — 🟨 EM CONFERÊNCIA

_Pedido de Bernardo Villas Boas, 08/12/2026, pelo `/speckit.specify`: **"O Épico 7 previa gráfico Gantt e motor preditivo.
Mudança de escopo: SEM Gantt e SEM motor preditivo."** O épico entrega os cronogramas **no formato das planilhas da Divisão** —
por turma (espelho da aba CRONOS), por instrutor (espelho da CARGA POR INSTRUTOR) e por disciplina —, nas versões PREVISTO,
EXECUTADO e COMPARAÇÃO, mais o Calendário PROENS e a Alocação por sala; a importação do CRONOS v13 e do PROENS v10 pela tela,
com prévia e pendências; a impressão A4/A3. Os documentos 06 e 42 continuam prevendo Gantt e motor como texto histórico (regra 3
da spec: não emendados). Spec, plano, contratos, ensaio da importação, reversão e roteiro em `specs/035-epico-7-cronogramas/`.
Uma migration que só acrescenta (`20261208044147_cronograma_previsto_e_salas.sql`), **aplicada no remoto em 08/12/2026** pelo
rito (backup `remoto-20261208-043304.sql`, 107 e 107, `e0ac43a7…` igual nos dois). PR **#116**, CI verde nos três blocos sobre
`352ac19`; espera a conferência de Bernardo no preview. **Três emendas no mesmo dia, antes do merge** (spec §0.1 a §0.3): a
importação pela tela saiu e o 2027 entrou por lançamento único; o cronograma passou a ler o instrutor da ficha da turma
(`20261208150444`, portão autorizado); e a terceira — o previsto de **2026** lançado do PROENS 2026 (12 turmas, inclusive as
arquivadas), as turmas arquivadas visíveis e marcadas em toda visão, o executado de todas as turmas (a causa de só 3 aparecerem era
o filtro `!t.arquivada` da visão por turma mais as visões do ano pulando turma sem previsto), o mês mesclado e as três linhas de
cabeçalho, o **catálogo das APOINST** do PROENS (`apoinst_eventos`, 62 eventos de 2026 e 2027, visão `?visao=apoinst` e edição em
Atividades → APOINST), **excluir turma com registros** (Admin, código digitado, rastro, cascata numa transação — D-E21), a
**RC-6 emendada** (quatro perfis, sem justificativa obrigatória, alerta — D-E22) e as datas de 2027 das duas EST-QF EAD
(`20261208185033` e `20261208185035`, aplicadas no remoto pelo rito; `plano-de-aplicacao-no-remoto.md` §5)._

**Pendências novas** (achadas no épico e não corrigidas — decisão, cadastro ou fatia própria):

| # | Pendência | Bloqueia |
|---|---|---|
| **PEND-035-1** | **Duas numerações de semana para a mesma turma** (C-4): o cronograma usa a da planilha quando há previsto importado (as semanas «---» não contam) e a do DSA (`semanaDoCurso`, D-COR-1) sem previsto. Decidir se o DSA passa a pular as semanas especiais | Nada |
| **PEND-035-2** | **Exportação `.xlsx` das visões** (C-11): a impressão atende o pedido («senão, só impressão»); reproduzir os cinco layouts com cor por célula e fórmulas é custo alto | Nada |
| **PEND-035-3** | **Granularidade mês/trimestre/semestre/ano do `RF-CRONOS-02`**: o épico entrega só a semanal, que é a das planilhas | Nada |
| ~~**PEND-035-4**~~ | ✅ **Fechada em 08/12/2026 — era a cópia, não o sistema:** o ensaio tinha rodado sobre `remoto-20261207-190003.sql`, desatualizada; na cópia nova (`remoto-20261208-080650.sql`) C-Ap-FR 2027 e C-Espc-FR 2027 **existem**, e as **21 abas do v13 casam turma** (conferido por Bernardo em produção) | — |
| **PEND-035-5** | ✅ **RESOLVIDA pela emenda de 08/12/2026 (D-E7)**: o lançamento único ajusta ao PROENS v10 o período da turma que diverge, **exceto** semipresencial/EAD (o PROENS mostra só a fase presencial) e turma com lançamento no DSA. Medido na cópia `remoto-20261208-092817.sql`: **1** turma ajustada (EST-QF-APHID 2027, 05/07–16/07 → 07/06–18/06); **6** mantidas (4 semipresenciais e 2 EAD) e a C-Esp-OpAP, sem data no PROENS; o CURSO IALA 01/2027 e o C-EXP-METOC-OF-SP 01/2027 do PROENS seguem sem turma no sistema (só listados) | Nada |
| **PEND-035-6** | **Casamento manual de disciplina:** a linha importada cuja disciplina não casou (**12** no v13 sobre a cópia de 08/12: na Ap-HN «GERENCIAMENTO DE DADOS HIDRO.», «TFM» e «LEVAN. HIDROG. FIM DE CURSO»; o TFM dos dois C-Espc; «AMBIENTAÇÃO (AVA)» dos três EAD; as quatro OPAP) entra sem `disciplina_id`, e hoje só a reimportação a liga; o executado por disciplina não chega a ela até lá. Proposta: a pendência `disciplina_sem_par` resolvida na aba Importar com a disciplina escolhida, como a de instrutor — e as abreviações «TFM», «LEVAN.», «HIDROG.» no leitor | Nada |
| **PEND-035-7** | **A invariante «executado por semana = CH executada da ficha» (T027) não foi escrita**: o executado da turma lê `vw_chd_por_fato`, a mesma base da ficha (SC-004), mas a prova na base carregada ficou de fora. Proposta: `tests/invariantes/cronograma-executado-fecha.test.ts` | Nada |
| ~~**PEND-035-8**~~ | ✅ **FECHADA em 08/12/2026 — o previsto de 2027 está no remoto.** Não há importação pela tela (D-E1); o lançamento único (`scripts/manutencao/lancar_cronograma_2027/`), refeito com a segunda emenda (D-E11 a D-E16: o instrutor é a designação da ficha), foi ensaiado na cópia `remoto-20261208-123707.sql` e aplicado no remoto com backup `remoto-20261208-131021.sql`: 30 turmas (20 da planilha, 10 em branco do currículo), 401 linhas, 1.262 células, 26 alocações, EST-QF-APHID 2027 ajustada ao PROENS, 22 pendências (nenhuma de instrutor), **39 designações** na ficha em 5 turmas e 6 subitens ligados a elas (`specs/035-…/plano-de-aplicacao-no-remoto.md` §4). O que ficou «a definir» é a `PEND-035-9` | — |
| **PEND-035-9** | **24 linhas do previsto de 2027 «a definir»** (o instrutor da planilha não virou designação — D-E13; a lista com os nomes está só no relatório do lançamento, fora do git): **16 ambíguas** (o mesmo texto casa mais de um instrutor do cadastro — TFM de cinco turmas, e textos de C-Ap-HN, C-Ap-FR, C-Espc-HN e C-Espc-FR), **2 sem par** (C-Ap-FR), **3 de instrutor não habilitado** na disciplina (C-Ap-FR, C-Espc-FR, C-Esp-OpAP — habilitar no cadastro do instrutor antes de designar) e **3 de coletivo** (o LHFC da C-Ap-HN e da CAHO e os orientadores de Metodologia da Pesquisa da CAHO — a ficha não aceita responsável coletivo, D-E14). Decidir na tela: *Cronograma → Editar a linha* ou a ficha da turma (é a mesma designação) | Nada |
| **PEND-035-10** | **CAHO 2027 · Nivelamento de Matemática e Física**: a ficha já tinha 2 designados, e o CRONOS não traz instrutor designável na linha — a designação da ficha prevaleceu (D-E16); conferir se está certa | Nada |
| **PEND-035-11** | **Responsável coletivo na ficha?** LHFC «todos os instrutores» e «Orientadores» não cabem na designação (que exige um instrutor do cadastro). Aceitar coletivo na ficha seria regra nova (e mexe no rateio e na carga do instrutor) — decisão de Bernardo | Nada |
| **PEND-035-12** | **20 avaliações do currículo sem TA de aplicação** *(terceira emenda, item 7b; medido na cópia `remoto-20261208-152236.sql`)*: C-Ap-FR XIII (OD), C-Ap-HN XVIII (OD), C-ApA AuxNav III (PJ), OcOp X (TI), PCN VII (TI), PrevMe VII (TI), C-Esp-ALH IX (EC), Metoc-Of V (OD), Metoc-OF-SP V (OD), Obs-ME I e II (2 PE cada), CAHO III (TG), X (3 TG), XVIII (OD), XX (MN + PJ) e o XVIII do CRV-000033, EST-QF-PROC-MF I (TI). O que o currículo PDF prevê está no relatório da emenda; **nenhum valor foi gravado** — a decisão e o preenchimento (pela tela da disciplina, *Avaliações previstas*) são de Bernardo | Nada |
| **PEND-035-13** | **O Anexo A da minuta v5 do PROENS 2027 lista o IALA duas vezes** («CURSO IALA 28/05–28/05» e «C-ESP-GAN 03/05–28/05»); no sistema há **um** curso e **uma** turma, corretos. A linha «CURSO IALA» segue sem turma (pendência `CRP-000006` do lançamento de 2027): nada a apagar; se a minuta for corrigida, a pendência fecha | Nada |
| **PEND-035-14** | **Diferenças de CH PROENS 2026 × currículo da turma, gravadas como no PROENS** (spec §6): C-Ap-HN II 51×45 e III 40×28; AMBIENTAÇÃO VIRTUAL 5×8 nas quatro C-ApA EAD; C-Exp-Metoc-OF-SP METEOROLOGIA 37×48, TÉCNICA DE PREVISÃO 48×19, OCEANOGRAFIA 23×37 (e 6 semanas fora do período da turma, marcadas «fora»); AuxNav T2 SISTEMAS 34 nas células × 35 na coluna CH do próprio PDF. Decidir se o previsto de 2026 é ajustado ao currículo (editável na tela, turma arquivada não) ou fica como o PROENS | Nada |
| ~~**PEND-035-15**~~ | ✅ **FECHADA em 13/12/2026: a migration `20261210045210` (Bloco 21, spec 037, TC-018) foi aplicada no remoto** (backup `remoto-20261213-215641.sql`). *(Registro anterior:)* 🟨 **Corrigida no Bloco 21 (spec 037, TC-018) — fecha quando a migration `20261210045210` for aplicada no remoto.** **«PROJETO DE  DE CURSO»** — a disciplina do C-ApA-PCN-PR-EAD está com uma palavra faltando no nome (duas vezes espaço), e por isso a linha «TRABALHO DE FIM DE CURSO» do PROENS 2026 ficou **sem par** nas duas turmas de 2026 (lançada sem `disciplina_id`). Corrigir o nome pela tela da disciplina e ligar a linha pelo *Editar* do cronograma | Nada |
| **PEND-035-16** | **O catálogo das APOINST não tem «ano seguinte» automático**: o de 2026 e o de 2027 entraram por migration de dado gerada dos CSV do PROENS; o de 2028 entra pela tela (*Incluir evento*) ou por novo CSV + `gerar_migration_apoinst.py`. Decidir se vale uma importação do Anexo C pela tela | Nada |

---

## Bloco 20 — o testador crítico (spec 036) — só local

_O Bloco 20 é o agente **testador crítico** e vive **só local**, fora do git (`.git/info/exclude`); a spec 036 é dele. Ele
não tem PR. O que ele acha só vira trabalho pela ordem de Bernardo, num bloco próprio — o primeiro é o Bloco 21._

## Bloco 21 — leituras do DSA, o formulário de lançamento e o dia a dia (spec 037) — ✅ ENCERRADO

_Aprovado por Bernardo Villas Boas em 13/12/2026 e mesclado na `main` por squash em `be825aa` (PR #118). As duas migrations
foram ao remoto **antes do merge**, pelo rito: backup `remoto-20261213-215641.sql` (fora do git); dry-run listando **só**
`20261210044529_alcance_uma_vez_por_consulta.sql` e `20261210045210_fim_de_curso_no_nome.sql`; `supabase db push --linked`
saiu 0. Conferência só de leitura: **112 e 112** migrations; impressão digital do esquema **idêntica** nos dois bancos
(**3.297** objetos, md5 `d4d12af386aacc41162efa5b28551553`); **0** policies de `DELETE`; **1** view sem `security_invoker`
(a exceção nominal de PII). Production: `/login` 200 e as protegidas 307. CI da `main` sobre `be825aa`: run `49188496969` — `qualidade` e `build` verdes, **`banco` VERMELHO** com 4 falhas, todas em `tests/e2e/curso-pagina.spec.ts`, por **bomba-relógio de data na semente** (`cursos-de-teste.ts` cria a «turma corrente» com término `2026-12-11`, e o CI rodou em 14/12/2026 UTC; o CI do PR, de 10/12, passou) — não é defeito do Bloco 21, e o conserto entra no Bloco 22 (item próprio da spec 038); deployment de Production no commit do merge: `8522523483`, `success`. Ramo `fix/BLOCO-21-dsa-leituras-e-formulario` apagado no
remoto. Com a migration `20261210045210` no remoto, a `PEND-035-15` e a `PEND-037-3` fecham._

_Ordem de Bernardo Villas Boas, 10/12/2026 (`/desenvolver`), sobre os achados `docs/critica/2026-12-09-2148-dsa/` TC-001 a
TC-018, TC-020 e TC-021 (o TC-019 ficou fora). Spec, plano, tarefas e medições em
`specs/037-bloco-21-dsa-leituras-e-formulario/`. Ramo `fix/BLOCO-21-dsa-leituras-e-formulario`. **Duas migrations, as duas
PORTÃO 9.4** (uma mexe em policy de leitura — `20261210044529`, o alcance calculado uma vez por consulta —, a outra muda dado —
`20261210045210`, a palavra FIM de volta aos nomes); nenhuma vai ao remoto sem o «aprovado»._

**Pendências novas** (achadas no bloco e não corrigidas — fora do pedido ou decisão):

| # | Pendência | Bloqueia |
|---|---|---|
| **PEND-037-1** | **O aviso no sininho de "semana encerrada sem publicar"** (sugestão do TC-007): o bloco entregou o selo da semana na coluna DSA de `/turmas`, que é o critério de aceite; o aviso é mais uma leitura em `/avisos` | Nada |
| **PEND-037-2** | **`label-content-name-mismatch` (×4, axe) no DSA** (do TC-013): o nome acessível de quatro ícones difere do texto visível; não medido de novo neste bloco | Nada |
| ~~**PEND-037-3**~~ | ✅ **FECHADA em 13/12/2026**: a migration de dado foi aplicada no remoto; a cópia tirada depois dela já traz a correção. *(Registro anterior:)* **A cópia do remoto restaurada no local não traz a correção do TC-018** (o retrato é anterior à migration de dado); ela entra no remoto pela migration, depois do «aprovado» | Nada |
| **PEND-037-4** | **`tests/invariantes/rls/ajustes-de-avaliacao.test.ts` depende da ordem dos arquivos** (medido em 10/12/2026 na base limpa): ele grava `tipo_avaliacao = 'Prova Escrita'` sem semear a lista, e só passa se `curriculo-copia-correcao-arquivamento.test.ts` rodou antes **na primeira vez** (que só semeia quando a amostra dele ainda não existe). Na rodada local inteira ele reprovou com *"O valor «Prova Escrita» não pertence à lista"*; não é do Bloco 21 | Nada |
| **PEND-037-5** | **A ficha da turma passa de 2 s quando aberta por endereço** (TC-006 parcial). Medido em 10/12/2026 na cópia `remoto-20261208-182750.sql`: o resumo do sininho custa ~1,8 s de banco a cada carga completa (`vw_instrutor_carga_prevista` 911 ms e `vw_instrutor_carga_anual` 857 ms, lidas por `app/(app)/avisos/leitura.ts`); por clique o caminho até o DSA fica ≤ 1,7 s. O reteste do crítico (`docs/critica/2026-12-10-0300-reteste-dsa/`, cópia `remoto-20261210-024530.sql`) mediu a ficha entre 1,1 e 3,3 s, acima de 2 s em 8 de 27 cargas, com as consultas dela a 19–33 ms no banco e 1,4–2,0 s até o HTML terminar — o tempo está na renderização do servidor (17 leituras no `Promise.all` da ficha, mais as leituras em sequência de `lerGradeDeDisciplinas`); repetida no mesmo navegador, 0,9–1,5 s. Proposta: medir a renderização por leitura e tirar as sequenciais, e tornar as duas views mais baratas para o resumo | Nada |
| **PEND-037-6** | **TC-025** (reteste de 10/12/2026): 21 `aria-conditional-attr` (axe) em *Situação por disciplina* do DSA | Nada |
| **PEND-037-7** | **TC-026**: achado sobre a ferramenta do testador crítico — não é do produto; fica com quem mantém o crítico | Nada |
| **PEND-037-8** | **TC-028 / TC-029** (avaliação no DSA): o responsável sem sugestão e com 180 nomes, o erro no pé do formulário; o tipo exigido mesmo com item do currículo; a opção «Nao informado (execucao orfa)» à vista | Nada |
| **PEND-037-9** | **TC-030**: Salvar e Publicar levam 2,5–3,2 s. ⚠️ **O reteste 2 (`docs/critica/2026-12-10-0549-reteste2-dsa/`) mediu tempos maiores que os de antes do Bloco 21** — Publicar 3,0 s (antes 1,55), Salvar 2,4 s (antes 1,43), Excluir 2,1 s (antes 0,94) —, com **confiança baixa**: a causa provável é a resposta passar a esperar o `refresh` na mesma transição (TC-023), que é o tempo até a tela inteira estar coerente e não o da gravação. Proposta: medir a ação e o `refresh` separados antes de otimizar | Nada |
| **PEND-037-10** | **TC-031**: o Operador não marca APOINST como realizada — questiona a D-E20 / `PEND-033-10`; **espera decisão** de Bernardo | Decisão |
| **PEND-037-11** | **TC-032**: *Desativar* em Atividades confirma e só depois recusa, em semana publicada | Nada |
| **PEND-037-12** | **TC-033**: nenhuma tela diz quem lançou ou alterou; a aba ALT sem autor nem justificativa | Nada |
| **PEND-037-13** | **TC-034**: a página Avisos sem o DSA — é a `PEND-037-1` | Nada |
| **PEND-037-14** | **TC-036**: «demais instrutores» em texto livre × o seletor (RD-9, `PEND-014-1`, `PEND-031-1`) | Nada |
| **PEND-037-15** | **TC-037**: o DSA aceita lançamento depois do término da turma, sem aviso | Nada |
| **PEND-037-16** | **TC-013 (resto)**: na ficha da turma, tema claro, o axe acusa **12** `color-contrast` — os `<dt>` da grade de dados, `indicadores-da-turma` e `rodape-das-disciplinas`, em `--texto-tenue` (#6b7889 sobre #f4f7fa, **4,17:1**, abaixo de 4,5) a 13 px; 0 no tema noturno. Medido em 10/12/2026 na cópia `remoto-20261210-024530.sql`. Proposta: `--texto-suave` nesses rótulos, ou o token tenue com contraste AA sobre `--superficie-2` | Nada |

---

## Bloco 22 — autoria, término da turma, APOINST e avisos do DSA (spec 038) — ✅ ENCERRADO

_**Encerrado em 14/12/2026**: APROVADO por Bernardo Villas Boas e MESCLADO na `main` por squash em `0bdc547` (PR #119,
ponta `22f0063`, CI do PR verde). **Sem migration — nada no remoto.** As decisões **D-2, D-4, D-5 e D-6 ficam adotadas
por padrão** (ordem de Bernardo de 14/12/2026). CI da `main` sobre `0bdc547`: run `49222560438` — `qualidade`, `build` e `banco` **verdes**. Deployment de Production no
commit do merge: `8526760611`, `success`; `/login` 200 e protegidas 307. Ramo apagado (local e remoto); o ramo remoto
`fix/LIMPEZA-c-ap-hn-2027` também, sem levar o script para a `main`. As pendências `PEND-037-1`, `-6`, `-8`, `-10` a
`-16` fecham aqui (tabela abaixo); seguem abertas `PEND-038-1` a `PEND-038-5` e, do Bloco 21, `PEND-037-2` e
`PEND-037-4`._

Aberto em 13/12/2026 com as pendências `PEND-037-5` a `PEND-037-16` e as decisões de Bernardo Villas Boas na ordem do
mesmo dia (TC-031, TC-034, TC-036; prioridade TC-033 e TC-037). Ramo `fix/BLOCO-22-dsa-autoria-termino-e-avisos`, spec
`specs/038-bloco-22-dsa-autoria-termino-e-avisos/`. **Sem migration.** O que cada pendência virou está na §2 da spec;
as decisões adotadas por padrão (D-1 a D-8), na §3. Situação: portão do crítico — volta 1 (13/12/2026, `docs/critica/2026-12-13-2336-reteste-bloco22-dsa/`) **não passou** por um achado novo (N1, regressão do próprio bloco), consertado com N2 a N6 (spec 038 §2.1); **volta 2 PASSOU** (14/12/2026, `docs/critica/2026-12-14-0048-reteste2-bloco22-dsa/`, sobre `b9b121c`: N1 a N6 e TC-033 resolvidos, nenhum achado novo); PR #119, mesclado em `0bdc547`.

| Pendência do Bloco 21 | Destino no Bloco 22 |
|---|---|
| PEND-037-6 (TC-025), PEND-037-8 (TC-028/029), PEND-037-10 (TC-031), PEND-037-11 (TC-032), PEND-037-12 (TC-033), PEND-037-13 = PEND-037-1 (TC-034), PEND-037-14 (TC-036), PEND-037-15 (TC-037), PEND-037-16 (TC-013) | Tratadas (spec 038, §2) — fecham na conferência |
| PEND-037-5, PEND-037-9 (desempenho) | Não medidas — viram `PEND-038-1` |
| PEND-037-7 (TC-026) | Fora: ferramenta do crítico, não produto |

### Pendências nomeadas do Bloco 22

| # | O que fica | Depende de |
|---|---|---|
| **PEND-038-1** | **Desempenho da ficha e das ações do DSA** (`PEND-037-5`, `PEND-037-9`): não consertado neste bloco. Medido pelo reteste de 13/12/2026 (cópia `remoto-20261213-215641.sql`): ficha na 1ª visita 0,65–7,0 s (11 de 16 acima de 2 s), servidor 115–322 ms e o resto no navegador; Salvar minuta 1,50–2,04 s, Publicar 1,81 s, Salvar/Publicar alteração ~1,95 s (eram 2,5–3,2 s). **Volta 2** (14/12/2026, mesma cópia, **baixa confiança** — a máquina oscilava): Salvar minuta 2,44/2,85 s; Salvar alteração 2,22 s; Publicar alteração 3,11 s; Estudo Individual da semana 2,16 s; Fazer alteração 1,59 s; `/avisos` 2,4–2,7 s; ficha 2,8–3,5 s; DSA 3,0–5,2 s; servidor < 180 ms, o resto no navegador. Meta da spec 037: ≤ 2 s | Nada |
| **PEND-038-5** | **«Quem mudou o conteúdo» à parte de «quem gravou por último»** (reteste N2): `editado_por` carimba todo `UPDATE`, inclusive o de salvar; o cartão diz *«Última gravação por»*. Separar pede coluna própria — migration que acrescenta. **Decidido por Bernardo em 14/12/2026: vai para o próximo bloco, com a migration pelo rito do remoto** | Próximo bloco |
| **PEND-038-2** | **O evento do catálogo das APOINST no «Cumpre» é conferido só pela Server Action** (é da turma, ativo, sem situação manual): o banco aceitaria `apoinst_evento_id` de outro evento por escrita direta. Um gatilho é migration que ALTERA — portão 9.4 | Decisão |
| **PEND-038-4** | **As sementes de ponta a ponta com término em dezembro de 2026 e a virada para 2027.** A «turma corrente» de `cursos-de-teste.ts` (que derrubou o CI da `main` de 14/12/2026, run `49188496969`) foi consertada neste bloco; as de `2026-12-11` já venceram e passaram (não dependem de hoje); as de `2026-12-15` e `2026-12-18` só se provam depois de vencerem; e toda semente é de 2026, contra o ano padrão das telas (RT-6). **Medido no CI do PR #119 (run `49209681151`, 14/12/2026):** `dsa-imprimir.spec.ts:365` reprovou porque a semana «duas à frente» de hoje atravessa o ano e a linha traz as datas inteiras (*"28/12/2026 a 01/01/2027"*); consertado neste ramo (o ano depois da segunda-feira passou a ser opcional na asserção). Os demais 668 casos passaram. | Um CI da `main` entre 19/12/2026 e 01/01/2027 |
| **PEND-038-3** | **`app/(app)/cronograma/TabelaDoAno.tsx` tem o mesmo `aria-expanded` em `<tr>`** que o TC-025 apontou na tabela densa; não é a tabela densa e não foi tocada | Nada |

## Bloco 23 — o executado vem só do DSA (spec 039) — ✅ ENCERRADO

_**Encerrado em 15/12/2026**: APROVADO por Bernardo Villas Boas e MESCLADO na `main` por squash em `385c383` (PR #121,
ponta `e6f1786`). **Sem migration — nada no remoto.** CI da `main` sobre `385c383`: run `49572096452` — `qualidade`,
`build` e `banco` **verdes**. Deployment de Production no commit do merge: `8571457332`, `success`. Ramo apagado (local e
remoto). As pendências `PEND-039-1` e `PEND-039-2` foram **decididas por Bernardo em 15/12/2026** e são feitas no Bloco 24;
seguem abertas `PEND-039-3` a `PEND-039-12`._

Aberto em 15/12/2026, a pedido de Bernardo Villas Boas, sobre o teste crítico `docs/critica/2026-12-15-0728-cronograma/`.
Ramo `fix/BLOCO-23-executado-so-do-dsa`, spec `specs/039-bloco-23-executado-so-do-dsa/`. **Sem migration.** Entram TC-001 a
TC-010, TC-013 e TC-014 (spec §2); as decisões adotadas por padrão (D-1 a D-7) estão na §3. Situação: mesclado em `385c383`.

### Pendências nomeadas do Bloco 23

| # | O que fica | Depende de |
|---|---|---|
| **PEND-039-1** | **TC-011:** o alerta de faixa acusa semanas já passadas em que a aula não foi dada (ele usa o previsto — D-29) | **Decidida por Bernardo em 15/12/2026: só o ano vigente, do que ainda será executado.** Feita no Bloco 24 |
| **PEND-039-2** | **TC-012:** o TA **fora do DSA** entra no cronograma do instrutor e não entra em «Ministrada no ano» da ficha — a C-12/FR-001.8 da spec 017 e o FR-005 da spec 035 dizem coisas diferentes. É a única diferença que resta entre os dois totais; medida na cópia local do remoto em 15/12/2026, nos instrutores 19, 86, 89 e 173 | **Decidida por Bernardo em 15/12/2026: conta nos dois, com aviso da origem.** Feita no Bloco 24 |
| **PEND-039-3** | **TC-015:** nome de disciplina cortado no cadastro (*"LEVANTAMENTO HIDROGRÁFICO DE  DE CURSO"*) | Correção de cadastro |
| **PEND-039-4** | **TC-016:** cronograma e ficha levam mais de 2 s até ficarem usáveis. A ficha ganhou duas leituras neste bloco; o tempo não foi remedido | Nada |
| **PEND-039-5** | **TC-017:** «CH 2026 (TA)» na lista de instrutores não diz que é a ministrada | Nada |
| **PEND-039-6** | **TC-018:** tabela rolável sem foco de teclado e rótulos divergentes (ver também `PEND-038-3`) | Nada |
| **PEND-039-7** | **Designar na ficha da turma quem já deu aula** sem estar designado (14, 15, 55, 84 e 118, entre outros): o executado já os mostra; o previsto, não | Operação de Bernardo |
| **PEND-039-8** | **A XIII (prática de fim de curso) não está no previsto da C-Ap-FR 2026**: os 27 TA lançados saem no aviso | Decisão de Bernardo |
| **PEND-039-9** | **O designado que não deu aula continua no Executado, com 0**: manter ou tirar | Decisão de Bernardo |
| **PEND-039-10** | **TC-019: a impressão do cronograma em A4 corta a tabela** entre julho e setembro, sem dezembro, sem TOTAL e sem aviso; a turma CAHO perde o TOTAL também em A3. Anterior ao bloco (spec 035). Causa, pelo relatório do reteste de 15/12/2026: `app/print/cronograma/impressao.css:54-56` (`overflow: visible`, sem quebra nem redução) com a largura da tabela (2.401 px numa folha de 1.045 px). A largura da coluna de nomes foi reduzida neste bloco, o que não resolve o A4. Sugestão do relatório: dividir o ano em duas folhas, repetindo a coluna de nomes, com o TOTAL na última | Decisão de Bernardo |
| **PEND-039-11** | **TC-025: a impressão da visão por disciplina em A3** corta a coluna Instrutor quando a lista é longa e não traz «CH distribuída» (as semanas e o TOTAL saem). Anterior ao bloco (spec 035). Causa, pelo relatório da 2ª volta do reteste de 15/12/2026: `app/(app)/cronograma/TabelaDoAno.tsx:233` (`whitespace-nowrap` nas colunas finais) com `app/print/cronograma/impressao.css:54`. Sugestão: tratar junto com a `PEND-039-10` | Decisão de Bernardo |
| **PEND-039-12** | **A impressão em A3 das visões do ano perde o TOTAL quando a tabela passa de 53 semanas.** Duas entradas reais: (1) a turma cujo período entra no ano seguinte ou começa no anterior, que alarga os três modos (anterior ao bloco, spec 035: `semanasDoAnoLetivo`); (2) a aula lançada fora do ano das turmas, que pela D-3 acrescenta uma coluna por semana no Executado e na Comparação (o lançamento fora do período avisa e não recusa, TC-037 da spec 038). Medido em 15/12/2026: cada semana tem 36 px; 53 semanas somam 2.261,5 px e o limite é 2.267,7; com 58, a tabela tem 2.441,5. Na cópia local do remoto, 2026 e 2027 têm 50 semanas: faltam quatro a mais para passar. Na tela, a tabela rola e nada some. Sugestão: tratar com a `PEND-039-10` (dividir em folhas, com o TOTAL na última) | Decisão de Bernardo |

## Bloco 24 — fora do DSA, alerta de faixa, calendário, licença no DSA e cartões (spec 040) — 🟨 PR #123, À ESPERA DO «APROVADO»

Aberto em 15/12/2026, a pedido de Bernardo Villas Boas, sobre o teste crítico `docs/critica/2026-12-15-1217-dsa-calendario/`.
Ramo `fix/BLOCO-24-dsa-calendario-e-cartoes`, spec `specs/040-bloco-24-dsa-calendario-e-cartoes/`. **Sem migration.** Entram
TC-001, TC-002, TC-004 a TC-008 e TC-010 a TC-017 (spec §2), com a `PEND-039-1` e a `PEND-039-2`; as decisões adotadas por padrão
(D-1 a D-9) estão na §3.

**1ª volta do portão (15/12/2026):** o reteste deu PASSA, e voltaram TC-019, TC-020, TC-021, TC-022 e TC-024, corrigidos (spec 040 §2.1);
o TC-023 ficou registrado como pendência.

### Pendências nomeadas do Bloco 24

| # | O que fica | Depende de |
|---|---|---|
| **PEND-040-1** | **`vw_instrutor_carga_anual` segue sem o TA fora do DSA**: a ficha e a lista de instrutores o somam na aplicação (`lerTaForaDoDsa`). Quem ler a view direto vê o número sem ele. Levar a soma ao banco é migration, e aí a da aplicação sai junto | Decisão de Bernardo |
| **PEND-040-2** | **TC-003: oito licenças de pagamento do calendário estão sem o tipo certo** e não contam na linha LP: `FER-000002`, `FER-000006`, `FER-000008`, `FER-000012`, `FER-000014`, `FER-000017`, `FER-000028` e `FER-000029`. Passo, para Encarregado ou Admin: Atividades → Calendário → *Editar* na linha → Tipo **LP** → gravar | Operação de Bernardo |
| ~~**PEND-040-3**~~ | ✅ **FECHADA em 15/12/2026** *(decisão de Bernardo Villas Boas)*: sem campo próprio para a origem do TA fora do DSA; o aviso segue tirando-a da observação | — |
| **PEND-040-4** | **TC-018: o tempo de abertura das telas** não foi remedido neste bloco (ver `PEND-039-4`) | Nada |
| **PEND-040-5** | **Liberar a gravação geral do calendário para Operador e Ajudante?** Hoje eles param só a turma que alcançam; a linha do calendário e a parada de todas as turmas são de Encarregado e Admin, por policy. Desenho da migration, **não criada**: em `perfil_permissao`, `calendario.criar` e `calendario.editar` para `operador` e `ajudante_administracao_academica` (cobre `feriados`, `feriado_turma` e `dias_parados` sem turma); e `atividades_globais.criar`, se a parada global também puder consumir Tempo Reserva. As policies não mudam. ⚠️ O Operador de escopo estreito passaria a parar turmas que não alcança: se não for o desejado, a policy teria de olhar o escopo | ✅ **Decidido em 15/12/2026: liberar.** Vai no próximo bloco, o das correções pequenas do dia, com a migration pelo rito · **Respondida em 15/12/2026, por Bernardo Villas Boas:** sim, só para a licença de todas as turmas (spec 044, item 2) |
| **PEND-040-6** | **O alerta de faixa no ano seguinte**: adotado que só o vigente alerta (D-2). Permitir também o próximo ano é trocar uma condição em `semanasAVencer` | Decisão de Bernardo |
| **PEND-040-7** | **TC-023: desfazer a parada pede confirmação no Calendário e não pede na faixa do DSA** (comportamento anterior ao bloco). Igualar é pôr a mesma confirmação em `ControleDeParadas.tsx` | Decisão de Bernardo |
| **PEND-040-8** | **O rótulo do tipo NT ainda diz «Parada de turma (outro motivo)»** (D-10: a tela diz «licença»). É dado de `config_listas`, e não texto do código: muda por migration ou pela tela de configuração, com o texto que Bernardo escolher. | Decisão de Bernardo |
| **PEND-040-9** | **A marca «· sessão 2» da prova na grade, no papel, na ficha, no título do cartão de edição e na lista da Vista** (D-11 tirou o termo só do cartão). Está no retrato das semanas publicadas: trocá-la as marcaria como «alterado desde a publicação» | Decisão de Bernardo |
| **PEND-040-10** | **Mover um dia da prova para a ordem errada só é recusado no «Salvar minuta»** (V2-04, anterior ao bloco): o cartão aceita, e a recusa da semana inteira não diz qual prova. Conferir a ordem ao mover, na ação, resolve | Próximo bloco de correções |

## Bloco 25 — os perfis da Divisão de EAD e o acesso só a EAD/semipresencial (spec 041)

Aberto em 15/12/2026, a pedido de Bernardo Villas Boas; spec `specs/041-bloco-25-perfis-ead-e-escopo/`. ✅ **Encerrado em
15/12/2026**: aprovado por ele, as duas migrations (`20261215183223` e `20261215183224`) aplicadas no remoto com backup
(`remoto-20261215-222800.sql`) e o PR #122 mesclado em `e465205`. A conferência está em `antes-depois.md`, na pasta da spec.

### Pendências nomeadas do Bloco 25

| # | O que fica | Depende de |
|---|---|---|
| **PEND-041-1** | Confirmar as leituras adotadas, D-1 a D-11 (spec §5). A D-10 é pergunta aberta: no sininho do Encarregado de EAD, os avisos de instrutor são os do efetivo inteiro | Decisão de Bernardo |
| **PEND-041-2** | **TC-006 e TC-007:** 14 feriados gerais de 2026 e 3 configurações de horário trazem sigla de turma presencial na descrição ou no nome, e quem é restrito a EAD lê esse texto | Correção de cadastro |
| **PEND-041-3** | **TC-010:** a impressão de turma fora do alcance diz «não é falta de permissão», que é falso; não vaza nada | Nada |

## Bloco 26 — o período da disciplina e o cronograma andam juntos (spec 042)

Aberto em 15/12/2026, a pedido de Bernardo Villas Boas. Ramo `fix/BLOCO-26-periodos-e-cronograma`, spec
`specs/042-bloco-26-periodos-e-cronograma/`. **Sem migration.** As decisões adotadas por padrão (D-1 a D-10) estão na §3 da
spec. **Encerrado em 15/12/2026**: aprovado por Bernardo Villas Boas, com as três escolhas abaixo, e mesclado na `main` por
squash pelo PR #124.

### Pendências nomeadas do Bloco 26

| # | O que fica | Depende de |
|---|---|---|
| **PEND-042-1** | **Quem digita os tempos.** O pedido fala no operador; só o Admin tem `cronograma:editar`. Dar a permissão a outros perfis é linha da matriz `perfil_permissao` (migration, portão 9.4) | **Decidido em 15/12/2026:** só o Admin digita · **Mudou em 15/12/2026:** também o Encarregado e o Ajudante da Adm. Acadêmica (spec 044, item 5) |
| **PEND-042-2** | **Segunda e sexta, ou dia útil.** O período usa a segunda e a sexta da semana, sem descontar feriado | **Decidido em 15/12/2026:** segunda e sexta · **Mudou em 15/12/2026, só no início:** primeiro dia útil da semana (spec 044, item 6) |
| **PEND-042-3** | **Os períodos de 2027 no remoto.** O botão do editor resolve turma a turma; uma carga de uma vez é escrita no remoto | **Decidido em 15/12/2026:** pelo botão, turma a turma · **Mudou em 15/12/2026:** toda escrita no cronograma leva o período, sem botão (spec 044, item 3) |
| **PEND-042-4** | **Mudar as datas da turma não refaz os períodos.** A diferença aparece no aviso do editor do Previsto | Nada |
| **PEND-042-5** | **TC-008: a média semanal do instrutor divide por `disciplinas.semanas`**, e não pelas semanas do período. Mudar altera o resultado da view em tela (portão 9.4) | Decisão de Bernardo |
| **PEND-042-6** | **TC-006: «Incluir linha» não oferece disciplina** — retirar uma disciplina do cronograma só tem volta excluindo e recriando. Anterior ao bloco (spec 035) | Decisão de Bernardo |
| **PEND-042-7** | **TC-010: as células da grade não recebem foco pelo teclado.** Anterior ao bloco; ver `PEND-039-6` | Nada |
| **PEND-042-8** | **TC-017: a mensagem da grade e a do editor podem mostrar períodos diferentes ao mesmo tempo**, quando uma é mais antiga que a outra | Nada |
| **PEND-042-9** | **TC-018: a disciplina com período na ficha e sem linha no cronograma** não aparece em aviso nenhum. Ligado à `PEND-042-6` | Decisão de Bernardo |
| **PEND-042-10** | **TC-019: excluir o cronograma com a lista «Confira» aberta** deixa a lista na tela, e o «Criar cronograma» só volta depois de «Conferido». Nenhum dado se perde | Nada |
## Bloco 27 — habilitação por curso, e o cartão de instrutores (spec 043)

Aberto em 15/12/2026, a pedido de Bernardo Villas Boas. Ramo `feat/habilitacao-por-curso`, spec
`specs/043-bloco-27-habilitacao-por-curso/`. **Sem migration.** A disciplina de vários currículos vira uma linha por curso; o
cartão da turma só pergunta como dividir a partir de dois instrutores; a habilitação gravada aparece sem F5; e Escolaridade, Categoria e
Especialidade/Habilitação viram seleção no cadastro do instrutor.

### Pendências nomeadas do Bloco 27

| # | O que fica | Depende de |
|---|---|---|
| ~~PEND-043-1~~ | ✅ **Respondida no Bloco 28** (spec 044, item 17): a disciplina nova herda. Era: **A disciplina criada à mão, ou com nome novo, num currículo não herda a habilitação** das outras versões: alguém precisa marcar a linha (que aparece como parcial). A cópia de currículo já herda. Herdar sempre pede gatilho ou mudança na RPC — migration que altera, portão 9.4 | Decisão de Bernardo |
| ~~PEND-043-2~~ | ✅ **Respondida no Bloco 28** (spec 044, item 8): estes três se juntam na tela. Era: **Nomes que diferem em mais que o ponto continuam em linhas separadas**: *TFM* × *TREINAMENTO FÍSICO MILITAR*, *INFO. APLICADA* × *INFORMÁTICA APLICADA*, *NAVEGAÇÃO - SISTEMAS* × *NAVEGAÇÃO: SISTEMAS*. Juntá-los é corrigir o nome no cadastro | Correção de cadastro |
| **PEND-043-3** | **Vínculo ativo com disciplina ou curso desativado impediria gravar a ficha do instrutor** (o formulário manda todos os vínculos ativos, e a RPC recusa). Anterior ao bloco; 0 casos na cópia local do remoto de 15/12/2026 | Nada |
| ~~PEND-043-4~~ | ✅ **Respondida no Bloco 28** (spec 044, itens 12 e 15): dois campos na tela, reserva e habilitação, e categorias com uma grafia só. Era: **Reserva com habilitação**: 4 cadastros têm *(RM1-ME)*, *(RM1-MT)*, *(RM1-FR)* e *(RM1-HN)*, fora da lista. Um campo só não guarda as duas coisas: manter a combinação como opção, ficar só com *RM1*, ou separar em dois campos (migration). A **categoria** *Militar* (2) fica como está até nova decisão. E as listas podem ir para `config_listas`, editáveis pelo Admin (migration) | Decisão de Bernardo |
| **PEND-043-6** | **Conferir as siglas com a relação oficial da Marinha** (também a lista da spec 044, §3, Fase 3): `CA` de praça (*Caldeira*, por Bernardo, contra *Controle Aéreo*, na v2.0); as que a v2.0 nomeia com dois sentidos (`AV` Aviação/FN, `MO` Motores/Motorista, `CO` Comunicações/Cozinheiro); e se outra sigla muda entre oficial e praça | Relação oficial, que Bernardo envia |
| **PEND-043-7** | **Achados do crítico que já existiam na `main`** (15/12/2026): a página da turma e a lista de turmas passam da largura em 390 px; a busca do painel de disciplinas não ignora acento; turma, DSA, ficha e lista de instrutores levam de 2,4 a 2,9 s na cópia local; a recusa do cadastro não marca nem foca o campo; sair da edição do instrutor não avisa da mudança perdida; o botão só com ícone tem 32 px | Bloco próprio |
| **PEND-043-8** | **Dois casos raros do cartão de instrutores** (crítico, volta 2): o que se digita some se outra aba gravar a divisão da mesma disciplina e, depois, uma habilitação; e, com uma unidade desativada depois da divisão, o cartão soma só as ativas e o banco aceita a soma menor (0 casos na cópia de 15/12/2026) | Junto do próximo ajuste do cartão |
| **PEND-043-5** | ✅ **Organização militar respondida no Bloco 28** (spec 044, item 13): lista do cadastro e «Outra». **Campos que continuam livres por não terem lista definida**: Departamento/Divisão, Área de conhecimento, Formação, Última avaliação de desempenho, Órgão emissor. A spec 016 herdada manda OM, Departamento e Formação ficarem livres (`FR-014`) | Decisão de Bernardo |

---

## Bloco 28 — dezoito correções de 15/12/2026 (spec 044) — ✅ EM PRODUÇÃO em 16/12/2026 (#127); o item 9 é o Bloco 29 (spec 045)

Pedido de Bernardo Villas Boas, 15/12/2026. Os dezoito itens, as decisões por padrão e as tarefas estão em
[`specs/044-bloco-28-correcoes-15-12/`](../../specs/044-bloco-28-correcoes-15-12/spec.md). As migrations alteram matriz,
policy, função e dado: nenhuma vai ao remoto antes de ele ler o `banco.md` (portão 9.4).

---

## Bloco 30 — dez correções de 16/12/2026 (spec 046)

Pedido de Bernardo Villas Boas, 16/12/2026. Os itens, as decisões por padrão e o desenho das migrations estão em
[`specs/046-bloco-30-correcoes-16-12/`](../../specs/046-bloco-30-correcoes-16-12/spec.md). Duas migrations **alteram** função e
permissão: nenhuma vai ao remoto antes do "aprovado" dele (portão 9.4).

### Pendências nomeadas do Bloco 30

| # | O que fica | Depende de |
|---|---|---|
| **PEND-046-1** | **Apagar do banco a identificação civil e a residência dos instrutores.** Saíram das telas; o dado continua guardado | Decisão de Bernardo |
| **PEND-046-2** | **Segurança Orgânica em 05/01/2027.** O PROENS 2027 põe nesse dia as palestras de currículo e cronograma do CAHO; Segurança Orgânica aparece na adaptação dos C-Espc (11 a 15/01) e na primeira semana dos C-Ap. Seguiu-se o PROENS | Conferência de Bernardo |
| **PEND-046-3** | **Visita ao Serviço Meteorológico Marinho (CHM) do CAHO e «planejamento financeiro» dos C-Espc** não foram repetidos: o currículo já tem as visitas ao CHM e Educação Financeira 1 a 3 | Conferência de Bernardo |
| **PEND-046-4** | **O evento do PROENS vira realizado só no dia seguinte**: a view da execução não traz a hora | Nada |
| **PEND-046-5** | **Turma que ainda não começou conta os dias úteis desde hoje**, e não desde o início dela. É regra de saldo (`RN-SALDO-01`) | ✅ Resolvida em 17/12/2026, no PR 129 (D-26 da spec 046) |
| **PEND-046-6** | **Avisos demoram cerca de 3 s** com os dados reais (medido pelo crítico; as consultas mais pesadas são as de carga do instrutor) | Agente de desempenho |
| **PEND-046-7** | **Palestras de 2026 lançadas sem dizer o que cumprem** seguem «A cumprir» | Decisão de Bernardo |
| **PEND-046-8** | **Acabamento achado pelo crítico:** contraste do subtítulo do papel e das Estatísticas de Instrutores; «100 %» com carga faltando; sininho em «99+»; percentual com ponto; rótulos cortados nas pizzas; quadro que fecha ao voltar; semana vazia oferece Publicar | Agente de design |

## Bloco 31 — o que a primeira rodada dos agentes achou (spec 047)

**Em produção** desde 17/12/2026 (PR 130, aprovado por Bernardo Villas Boas).

Rodada da noite de 17/12/2026 (design, desempenho e fluxo), na cópia do remoto. O que foi corrigido e o que espera decisão
estão em [`specs/047-bloco-31-melhorias-dos-agentes/`](../../specs/047-bloco-31-melhorias-dos-agentes/spec.md). Uma
migration **recria** três views (portão 9.4): não vai ao remoto antes do "aprovado" dele.

### Pendências nomeadas do Bloco 31

| # | O que fica | Depende de |
|---|---|---|
| **PEND-047-1** | O anel de AEC, TAD e TR mede o máximo e o das contagens mede o feito (DS-002) | Decisão de Bernardo |
| **PEND-047-2** | Semana vazia oferece Publicar e entra em «Precisa publicar» (DS-004, RD-5) | Decisão de Bernardo |
| **PEND-047-3** | Papel do DSA no Início ilegível no celular (DS-006) e subtítulo verde a 3,94:1 (DS-007) | Decisão de Bernardo |
| **PEND-047-4** | Sininho em «99+» (DS-011) | Decisão de Bernardo |
| **PEND-047-5** | Matriz × documento 01: operador com 9 escritas novas de 16/12; Ajudante abaixo do Encarregado; Orientação Pedagógica invertida; leitura de usuários sem tela (perguntas P-1 a P-6 do agente de fluxo) | Decisão de Bernardo e Regimento Interno |
| **PEND-047-6** | O primeiro clique depois de trocar o ano em Turmas não navega (FX-001, confiança média) | Conferir à mão |
| **PEND-047-7** | Pelo teclado, nenhuma linha da lista de Turmas é alcançada | Nada |
| **PEND-047-8** | Ficha do instrutor calcula a carga de todos (TD-005, cai com a migration); prefetch de link vai ao Auth (TD-008); `count: "exact"` (TD-004, DP-5) | TD-001 em produção; decisão para TD-004 |
| **PEND-047-9** | Cadastrar turma só pelo curso; novo instrutor com 207 campos; palestra atrás de «AEC» (FX-003, FX-004, FX-005) | Decisão de Bernardo |

---

## O time de agentes

_Pedido de Bernardo Villas Boas, 16/12/2026. Os arquivos ficam só na máquina dele, junto do testador-critico (decisão de
10/12/2026); aqui fica o papel de cada um._

| Agente | Responde | Primeiro trabalho |
|---|---|---|
| **testador-critico** | A tarefa funciona para quem não foi treinado? | já em uso |
| **design** | A tela se entende de relance? Gráficos, cartões, contraste, menos texto e mais ícones, transições discretas | a página inicial |
| **desempenho** | Abre rápido, sem precisar de F5, sem travar? | início, turma, DSA e o sininho |
| **seguranca** | Um perfil lê ou grava o que não pode, pelo banco ou pela tela? O dado pessoal (instrutor, conta, aluno) está guardado e mostrado só onde precisa (LGPD)? | permissões de 17/12 e o módulo Alunos |
| **testes** | As tarefas do dia a dia funcionam do começo ao fim, em cada perfil, sem clique perdido nem erro? | antes de cada bloco |
| **fluxo** | Quantos cliques e passos? Cada perfil e divisão vê e faz o que a documentação e o Regimento Interno mandam? Quem usa os módulos futuros? A Avaliação Externa está à mão? | publicar DSA, cadastrar turma e instrutor, datas e cronograma |

Todos só relatam. Quem corrige é o desenvolvedor, por ordem de Bernardo. Segurança e testes entraram em 17/12/2026, a pedido dele.

**No fluxo desde 17/12/2026** (pedido de Bernardo da noite de 16/12): o `/corrigir` e o `/desenvolver` chamam os agentes
pelo que o PR mudou (tela → design; leitura ou gravação → desempenho, sozinho e primeiro; caminho, perfil ou permissão →
fluxo), e o `/avaliar` roda um ou todos de uma vez. A primeira rodada dos três foi na noite de 17/12/2026 e virou o
Bloco 31 (spec 047).

---

## Os próximos épicos, na ordem

_Definida por Bernardo Villas Boas em 16/12/2026. O Épico 7 (cronogramas) está **concluído**; a ficha do instrutor fecha no Bloco 30._

| Ordem | Épico | O que é |
|---|---|---|
| **1** | **LIQ por trimestre** | A LIQ dos instrutores, gerada por trimestre |
| **2** | **OS de Instrutoria** | Parecida com a da v2.0, por curso ou por trimestre |
| **3** | **Motor preditivo do DSA** | Propõe a semana pelas preferências dos instrutores. ⚠️ O Épico 7 foi entregue **sem** motor (spec 035); esta ordem o traz de volta, como épico próprio |
| **4** | **Alunos** | Cadastro com foto, avaliações, notas, ficha, médias, reforço e baixo desempenho, integrado à Divisão de Orientação Pedagógica. ⚠️ **Esbarra na regra 2 do `CLAUDE.md`** (aluno fora do sistema): a regra só muda com a confirmação dele, antes da spec. **Detalhado por Bernardo em 17/12/2026:** dados individuais de cada aluno, com **foto** e **dados profissionais** (como o instrutor), **sem dados pessoais**; cada aluno registrado numa turma, **limitado ao efetivo** dela (efetivo 10, até 10 alunos); **notas** e **histórico escolar**; a **Orientação Pedagógica lança as notas**. O agente de Segurança e dados confere a LGPD antes da entrega |
| **5** | **Relatório do curso e Avaliação Externa**, juntos | Corpo docente, corpo discente e ODP ligados aos lançamentos. Referência: as planilhas de maio/2026 na pasta «Avaliação Externa» do Drive. Infraestrutura **não** entra |

---

## Fora do plano

- **"Revisar o fluxo e tornar o sistema mais amigável"** e **"padronizar os botões"**: vago demais para virar requisito; entra item a item nos blocos (a barra de ações do 1.6 é o primeiro) e no Claude Design.
- **Impressão do DSA no modelo atual**: desconsiderado por Bernardo (16/10/2026).
- **"Cadastro histórico defasado"**: é a carga final (VIRADA-1).
