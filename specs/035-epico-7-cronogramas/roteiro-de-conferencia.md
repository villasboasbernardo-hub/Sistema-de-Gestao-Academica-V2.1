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

## 1. ⚠️ Criar e excluir o cronograma (US9)

1. Cronograma → *Por turma* (ano **2027**) → **C-Exp-BATI T2 2027**: ela não tem aba no CRONOS e recebeu o cronograma **em branco
   do currículo** — a linha da disciplina com a CH prevista, LP, Feriados, TR, Administração e Extraclasse, **sem carga**.
2. ⚠️ Barra da grade → **Excluir o cronograma** → confirmar: as linhas saem (ficam inativas no histórico); aparece o aviso
   *"Esta turma não tem cronograma previsto"* e, ao lado, o ícone **Criar cronograma**.
3. ⚠️ **Criar cronograma** → *Copiar de outra turma do mesmo curso* → **C-Exp-BATI T1 2027** → **Criar**: a carga da T1 vem semana a
   semana pela posição; o instrutor NÃO é copiado — a linha mostra quem está designado na **ficha da T2** (ou «a definir»); o
   diálogo lista o que não coube no período da T2 e o que cai em semana com feriado.
   **Ver o cronograma**.
4. Se preferir o branco de volta: exclua de novo e **Criar cronograma** → *A partir do currículo*.
5. Numa turma de 2026 sem previsto, o executado por semana aparece e a *CH distribuída* fecha com a CH executada da ficha.
## 2. O lançamento de 2027 (já feito no remoto, com o resumo aprovado)

1. *Por turma* no ano **2027**: as turmas com aba no CRONOS v13 mostram o previsto da planilha; as sem aba, o cronograma em branco
   do currículo. O mapa aba → turma, as designações criadas, o «a definir» e os ajustes de data estão no resumo do lançamento.
2. **O instrutor é o da ficha da turma** (D-E11): **C-Ap-HN 2027** → a coluna INSTRUTOR de *Mat e Física* mostra os quatro
   designados com a CH de cada um (45, 18, 33, 18) e os «↳» Matemática, Estatística, Teoria dos Erros e Física, cada um com o
   seu. Abra **Turmas → C-Ap-HN 2027 → Disciplinas**: as mesmas designações, com a mesma CH.
3. As linhas de instrutor **ambíguo, sem par, não habilitado ou coletivo** estão «a definir»: decida-as no passo 3.3 (ou na
   ficha da turma — é a mesma designação).
## 3. Por turma, COM previsto

1. *Por turma* → **C-Ap-HN 2027**: a grade reproduz a aba CRONOS — as 18 disciplinas (código romano + nome), os «↳» por
   instrutor/parte sob *Mat e Física*, TOTAL DAS DISCIPLINAS, LP/Feriados/TR, TOTAL RESERVA, Administração, Extraclasse (as
   palestras por sigla), TOTAL GERAL; **TREINAMENTO CIAA**, **LHFC** (4 semanas) e **ENCERRAMENTO E FORMATURA** como faixas
   rotuladas; à direita *CH prevista · CH distribuída · SITUAÇÃO · CH restante · INSTRUTOR*. A legenda de cores abaixo.
2. ⚠️ Clique numa célula (de disciplina, ou de TR, AD, LP, FE) → digite outro número → **Enter**. *"Gravado: N TA na semana de
   dd/mm/aaaa"*; o TOTAL e a SITUAÇÃO recalculam na hora; **Esc** cancela.
3. ⚠️ Clique no **nome** de uma disciplina «a definir»: a barra da linha aparece. **Editar** → o seletor traz só os
   **habilitados** na disciplina → escolha → Gravar: *"Designado na ficha da turma"*. Abra a ficha da turma: o instrutor está lá.
   *Deixar «a definir»* tira a designação da ficha. Disciplina com mais de um designado: o diálogo manda alterar na ficha.
4. ⚠️ Na mesma barra, **Dividir em subitens** → duas partes: «Teoria» com um instrutor (vira designação na ficha) e «Prática»
   marcada **É uma parte** (fica só no cronograma, segue os designados da disciplina) → Dividir: os «↳» aparecem e a carga fica no
   primeiro; redistribua nas células. **Juntar os subitens** devolve a soma à disciplina e não mexe na ficha.
4a. ⚠️ **O período manda** (D-E15): na ficha da turma, encurte o término em uma semana → volte ao cronograma: a semana que saiu
   aparece como coluna **«fora»**, com a carga marcada e o aviso no cabeçalho. Devolva o término.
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
   e >20 com a legenda; *Disciplinas sem instrutor* abaixo (o que não tem designado na ficha — LHFC e Orientadores inclusive, D-E14).
   No previsto, a disciplina com dois designados reparte a semana na proporção da CH de cada um na ficha.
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

## 9. Terceira emenda de 08/12/2026 (spec §0.3) — 2026, arquivadas, layout, APOINST, excluir turma, currículo

1. **Previsto de 2026**: *Cronograma → Por turma* → ano **2026** no cabeçalho → **CAHO 2026** (arquivada, marcada *«arquivada»*
   no seletor e acima da grade): a grade do PROENS 2026 (item 4.1), as semanas especiais (RECON, LHFC, ENCERRAMENTO…) como faixas,
   TOTAL conforme o relatório; **nada editável** — a célula não abre, a barra da linha não aparece. Repita com **C-Ap-FR 2026** (não
   arquivada): a célula abre para o Admin.
2. **Executado 2026**: *Executado* na mesma turma → as semanas lançadas no DSA preenchidas; *Por instrutor* e *Por disciplina* em
   2026 listam as turmas arquivadas (marcadas) e as sem previsto, com o executado.
3. **Layout**: em toda grade o mês é **uma célula só** por mês; por turma, três linhas (mês · seg–sex · nº); em *Salas* e no
   *Calendário PROENS* a turma é uma **faixa mesclada**, não uma célula por semana.
4. **APOINST**: *Cronograma → APOINST* (2027): os 30 eventos do Anexo C com nº, comissão, curso, meios, as turmas (T1/T2) e a
   situação; os filtros *Curso*, *Meio* e *Situação* na URL; *Imprimir A4/A3*. Em **2026**, os 29 eventos + 3 apoios diversos. Em
   *Atividades → APOINST* (Admin ou Encarregado): ⚠️ **grava** — *Incluir evento do PROENS*, *Alterar*, *Cancelar* com justificativa
   (a linha fica *cancelada*), *Vincular lançamentos* (escolha um lançamento de APOINST salvo do DSA: o evento vira *realizada* com
   as datas do DSA; fora da época, o aviso). Como Operador, só leitura (sem os ícones).
5. **Excluir turma com registros** (⚠️ **apaga de verdade — use a turma de teste `C-Exp-BATI T2 2027`**, criada no §8): ficha da
   turma → ícone *Excluir* → o diálogo lista as contagens (semanas do DSA, aulas, avaliações, atividades, APOINST, designações,
   linhas do cronograma, alocações) → digite o **código da turma** → *Excluir*. A turma some de toda lista; em
   `exclusoes_registradas` fica a linha `com_registros` com quem, quando e as contagens. Como Encarregado, o botão não existe.
6. **Editar currículo em uso** (⚠️ grava): como **Operador**, *Cursos → C-Ap-HN → Editar curso → Currículo → Disciplinas → uma
   disciplina → Editar*: o **alerta** amarelo nomeia as turmas com lançamento que seguem o currículo; mude a CH e grave — grava
   sem pedir justificativa; a trilha (`correcoes_de_curriculo`) ganha a linha.
7. **Datas 2027**: *Turmas* (2027) → EST-QF-PROC-MF-EAD 2027 **04/05–02/06** e EST-QF-NAVFLU-EAD 2027 **18/10–29/10**; o
   previsto de cada uma dentro do período (sem «fora»).
