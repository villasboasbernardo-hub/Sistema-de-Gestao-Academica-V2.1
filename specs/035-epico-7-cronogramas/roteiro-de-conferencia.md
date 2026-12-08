# Roteiro de conferência — Épico 7 (spec 035): os cronogramas

Perfil: **Admin** (os passos de leitura também valem para a **Visualização**, que vê tudo e não edita — C-10). Os passos que
**gravam no banco** estão marcados ⚠️. ⛔ **Não há aba Importar** (emenda de 08/12/2026, D-E1): o previsto de 2027 entrou pelo
**lançamento único** (D-E2), e as turmas sem aba ganharam o cronograma em branco do currículo.

## 0. O caminho até a tela (toda tela tem caminho por clique)

1. Menu lateral → **Cronograma** (deixou de estar «em breve»). Abre em *Por turma*, no ano do cabeçalho.
2. **Turmas** → uma turma de 2027 → ícone **Abrir o cronograma** (barra de ações da ficha) → a mesma tela já com a turma
   escolhida (`?turma=`).
3. **Instrutores** → um instrutor → ícone **Abrir o cronograma** → *Por instrutor* já com o instrutor escolhido.
4. **Administração → Salas** → ícone **Abrir a alocação por sala** → a aba *Salas*.

## 1. Por turma, SEM previsto — ⚠️ Criar cronograma (US9)

1. Cronograma → *Por turma* → troque o ano do cabeçalho para **2026** → uma turma sem previsto (CAHO 2026, por exemplo).
   - Aviso *"Esta turma não tem cronograma previsto. O que aparece é só o executado."*; Previsto e Comparação desabilitados; o
     executado por semana aparece e a *CH distribuída* fecha com a CH executada da ficha.
   - Ao lado do aviso, o ícone **Criar cronograma** (só o Admin).
2. ⚠️ **Criar cronograma** → *A partir do currículo* → **Criar**: a grade abre em *Previsto*, com uma linha por disciplina do
   currículo da turma (a CH prevista ao lado) e LP, Feriados, TR, Administração e Extraclasse, **sem carga** — a META sai do
   calendário e do regime.
3. ⚠️ Barra da grade → **Excluir o cronograma** → confirmar: as linhas saem (ficam inativas no histórico) e o botão de criar volta.
4. ⚠️ **Criar cronograma** → *Copiar de outra turma do mesmo curso* → escolha a turma de 2027 do mesmo curso → **Criar**: a carga vem
   semana a semana pela posição; o diálogo lista o que não coube no período, o que cai em semana com feriado e as disciplinas que
   não existem no currículo da turma. **Ver o cronograma**. Depois, exclua de novo (passo 3) — 2026 não precisa de previsto.

## 2. O lançamento de 2027 (já feito no remoto, com o resumo aprovado)

1. *Por turma* no ano **2027**: as turmas com aba no CRONOS v13 mostram o previsto da planilha; as sem aba, o cronograma em branco
   do currículo. O mapa aba → turma, os instrutores não casados e os ajustes de data estão no resumo do lançamento.
2. As linhas de instrutor **ambíguo ou sem par** estão «a definir»: decida-as no passo 3.4.
## 3. Por turma, COM previsto

1. *Por turma* → **C-Ap-HN 2027**: a grade reproduz a aba CRONOS — as 18 disciplinas (código romano + nome), os «↳» por
   instrutor/parte sob *Mat e Física*, TOTAL DAS DISCIPLINAS, LP/Feriados/TR, TOTAL RESERVA, Administração, Extraclasse (as
   palestras por sigla), TOTAL GERAL; **TREINAMENTO CIAA**, **LHFC** (4 semanas) e **ENCERRAMENTO E FORMATURA** como faixas
   rotuladas; à direita *CH prevista · CH distribuída · SITUAÇÃO · CH restante · INSTRUTOR*. A legenda de cores abaixo.
2. ⚠️ Clique numa célula (de disciplina, ou de TR, AD, LP, FE) → digite outro número → **Enter**. *"Gravado: N TA na semana de
   dd/mm/aaaa"*; o TOTAL e a SITUAÇÃO recalculam na hora; **Esc** cancela.
3. ⚠️ Clique no **nome** de uma disciplina: a barra da linha aparece. **Editar** → troque o instrutor no seletor (ou escolha um
   responsável coletivo, ou *Deixar «a definir»*) → Gravar.
4. ⚠️ Na mesma barra, **Dividir em subitens** → duas partes (ex.: «em sala» e «Prática», cada uma com o seu instrutor) → Dividir:
   os «↳» aparecem e a carga fica no primeiro; redistribua nas células. **Juntar os subitens** devolve a soma à disciplina.
5. ⚠️ Barra da grade: **Incluir linha** (extraclasse — uma palestra, por exemplo; ou AD, TR, LP, FE); **Semana especial** → marque
   uma semana com um rótulo (e desmarque). **Retirar** (na barra da linha) tira uma linha incluída.
6. Alternância **Executado**: só o lançado no DSA, semanas futuras em branco. **Comparação**: cada célula «previsto/executado»,
   a semana que diverge marcada, a coluna *desvio* e o saldo até hoje.
7. **Imprimir (A4)** / **Imprimir em A3**: abre `/print/cronograma` em paisagem, só o documento, com cabeçalho e legenda.
8. Na **CAHO 2027**, o mesmo: os «↳» de Hidrografia, **RECON** e **LHFC** como faixas, a linha META (dias × TA/dia) e
   as semanas em que TOTAL GERAL ≠ META destacadas.

## 4. Por instrutor

1. *Por instrutor*: uma linha por instrutor (antiguidade), o total semanal somando as turmas do ano; **+** abre os «↳ disciplina
   – curso»; *Expandir todos* / *Recolher todos*; a coluna TOTAL; as faixas 1–4, 5–9, 10–15, 16–20 (acima do limite geral de 15)
   e >20 com a legenda; os coletivos (*LHFC – todos os instrutores*, *Orientadores*) no fim; *Disciplinas sem instrutor* abaixo.
2. Escolha um instrutor no seletor: o cronograma dele — todas as disciplinas de todas as turmas. **Visão geral** volta.
3. Executado e Comparação valem aqui também (o executado por instrutor abre os adicionais da aula — RD-9).

## 5. Por disciplina

1. *Por disciplina* → escolha **Meteorologia** (ou outra que ocorra em mais de um curso): uma linha por turma/curso com a carga
   semanal, o instrutor e as CH prevista/distribuída, no cabeçalho do ano.

## 6. Calendário PROENS

1. *Calendário PROENS*: a grade anual por semana, as turmas agrupadas por classificação com a contagem, a coluna PERÍODO, a
   barra na cor da categoria, a legenda; a turma sem datas aparece **sem barra**. Abaixo, *Datas dos cursos* com o filtro por
   texto. As datas são as **das turmas do sistema** — já ajustadas ao PROENS v10 pelo lançamento, menos as semipresenciais/EAD e
   as que têm lançamento no DSA (D-E7).

## 7. Salas

1. *Salas*: a grade anual por sala (a turma na cor da categoria; vazio = livre), a legenda, o quadro *Disponibilidade das salas*
   (semanas livres e as faixas LIVRE) e *Turmas sem sala alocada* (com a sala da ficha como sugestão).
2. ⚠️ **Nova alocação**: turma (seletor), sala, período → Gravar. Repita para a mesma sala e o mesmo período com outra turma: o
   diálogo mostra o **alerta** de sobreposição e **grava mesmo assim** (RN-CONF-01: alerta, não bloqueio); a célula da grade
   fica no tom de conflito e o aviso aparece acima da grade. **Desativar** tira a alocação (nada é apagado).

## 8. O que NÃO mudou

1. DSA, currículos e instrutores: o lançamento e a edição do previsto não tocam em nenhum deles; das turmas, só as datas listadas
   no resumo do lançamento (D-E7).
2. *Atividades* e *Avisos* seguem iguais. O menu só ganhou *Cronograma* habilitado.
