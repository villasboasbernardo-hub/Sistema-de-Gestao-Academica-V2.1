# Roteiro de conferência — Épico 7 (spec 035): os cronogramas

Perfil: **Admin** (os passos 1 a 7 também valem para a **Visualização**, que vê tudo e não edita — C-10). Os passos que
**gravam no banco** estão marcados ⚠️. O preview lê o banco remoto: enquanto a importação (passo 3) não for feita, as visões
Por turma, Por instrutor e Por disciplina mostram só o **executado** com o aviso *"Esta turma não tem cronograma previsto"*.

## 0. O caminho até a tela (toda tela tem caminho por clique)

1. Menu lateral → **Cronograma** (deixou de estar «em breve»). Abre em *Por turma*, no ano do cabeçalho.
2. **Turmas** → uma turma de 2027 → ícone **Abrir o cronograma** (barra de ações da ficha) → a mesma tela já com a turma
   escolhida (`?turma=`).
3. **Instrutores** → um instrutor → ícone **Abrir o cronograma** → *Por instrutor* já com o instrutor escolhido.
4. **Administração → Salas** → ícone **Abrir a alocação por sala** → a aba *Salas*.

## 1. Por turma, SEM previsto (antes da importação)

1. Cronograma → *Por turma* → escolha **C-Ap-HN 2027** no seletor.
   - Aviso *"Esta turma não tem cronograma previsto. O que aparece é só o executado."*; a alternância mostra **Executado**
     (Previsto e Comparação desabilitados).
   - A grade tem o cabeçalho de 4 linhas (MÊS; «dd–dd»; a segunda; o nº da semana) e uma linha por disciplina do currículo da
     turma, mais LP, Feriados, TR, Administração e Extraclasse; semanas futuras em branco. Os totais e a META são calculados.
2. Troque o ano no cabeçalho para **2026** → escolha **CAHO 2026**: o executado por semana aparece (aulas, provas, vistas, TA
   fora do DSA e atividades salvos — rascunho não conta), e a coluna *CH distribuída* fecha com a CH executada da ficha da turma.

## 2. ⚠️ Importar o CRONOS v13 (aba Importar — só o Admin a vê)

1. *Importar* → escolha `CRONOS_2027_v13_todos_os_cursos.xlsx` → **Pré-visualizar**. Nada é gravado ainda.
   - A prévia lista as 21 abas: **19 casam** turma do sistema; *CRONOS Ap-FR* e *CRONOS Espc-FR* ficam **sem par** (não há turma
     de 2027 desses cursos no sistema); *Exp-METOC-OF* fica como **aba duplicada** (repete a turma da *Exp-METOC-OF-SP*).
   - Em cada aba: as linhas que entram, o TA e as pendências (instrutor sem par ou ambíguo, CH diferente do currículo,
     disciplina sem par). Os números de cada aba estão em `ensaio-da-importacao.md`.
   - ⚠️ **Antes de confirmar, decida a ordem:** a C-Ap-HN 2027 e a CAHO 2027 ainda seguem o Currículo 1 (2026); se a troca para
     o Currículo 3 for feita **antes**, as 13 pendências de *CH diferente* da Ap-HN não aparecem. Importar antes e reimportar
     depois da troca também funciona (a reimportação casa a disciplina de novo).
2. **Confirmar e gravar** → *"CRONOS importado: N turmas, M linhas…"*. A lista *Importações* ganha a linha do arquivo; *Pendências
   abertas* traz as que não casaram.
3. Resolva **uma** pendência de instrutor: escolha a pessoa no seletor (antiguidade, como em todo lugar) → **Resolver**. A linha
   do previsto passa a ter o instrutor, e o texto da planilha vira de-para para a próxima importação. Marque uma outra como
   **Sem objeto**.
4. Reenvie o **mesmo arquivo** → Pré-visualizar: toda aba casada diz *"nenhuma mudança"* (idempotência, SC-003), salvo as linhas
   cujo instrutor você resolveu, que aparecem como mudança de campo. Cancele.

## 3. Por turma, COM previsto

1. *Por turma* → **C-Ap-HN 2027**: a grade reproduz a aba CRONOS — as 18 disciplinas (código romano + nome), os «↳» por
   instrutor/parte sob *Mat e Física*, TOTAL DAS DISCIPLINAS, LP/Feriados/TR, TOTAL RESERVA, Administração, Extraclasse (as
   palestras por sigla), TOTAL GERAL; **TREINAMENTO CIAA**, **LHFC** (4 semanas) e **ENCERRAMENTO E FORMATURA** como faixas
   rotuladas; à direita *CH prevista · CH distribuída · SITUAÇÃO · CH restante · INSTRUTOR*. A legenda de cores abaixo.
2. ⚠️ Clique numa célula de disciplina → digite outro número → **Enter**. *"Gravado: N TA na semana de dd/mm/aaaa"*; o TOTAL e a
   SITUAÇÃO recalculam na hora; **Esc** cancela. Clique no ícone **Editar** da linha para mudar instrutor/CH prevista; na
   semana, **Semana especial** para rotular uma coluna.
3. Alternância **Executado**: só o lançado no DSA, semanas futuras em branco. **Comparação**: cada célula «previsto/executado»,
   a semana que diverge marcada, a coluna *desvio* e o saldo até hoje.
4. **Imprimir (A4)** / **Imprimir em A3**: abre `/print/cronograma` em paisagem, só o documento, com cabeçalho e legenda.
5. Na ficha da **CAHO 2027**, o mesmo: os «↳» de Hidrografia, **RECON** e **LHFC** como faixas, a linha META (dias × TA/dia) e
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

## 6. Calendário PROENS e ⚠️ a importação do PROENS v10

1. *Calendário PROENS*: a grade anual por semana, as turmas agrupadas por classificação com a contagem («CURSOS REGULARES · 5»…),
   a coluna PERÍODO, a barra na cor da categoria, a legenda; a turma sem datas aparece **sem barra**. Abaixo, *Datas dos cursos*
   com o filtro por texto (*Limpar filtros* aparece ao filtrar). ⚠️ As datas são as **das turmas do sistema**.
2. *Importar* → `Calendario_PROENS_2027_v10.xlsx` → Pré-visualizar: **24 alocações** de sala a gravar e **20 divergências** de
   data só listadas (`ensaio-da-importacao.md` §2) → **Confirmar**. Nenhuma turma muda.
3. De volta ao *Calendário PROENS*: a seção *Divergências com o PROENS importado* lista as 20 — e as 3 turmas do PROENS sem par
   (C-Espc-FR, C-Ap-FR, IALA) ficam em *Pendências* da aba Importar.

## 7. Salas

1. *Salas*: a grade anual por sala (a turma na cor da categoria; vazio = livre), a legenda, o quadro *Disponibilidade das salas*
   (semanas livres e as faixas LIVRE) e *Turmas sem sala alocada* (com a sala da ficha como sugestão).
2. ⚠️ **Nova alocação**: turma (seletor), sala, período → Gravar. Repita para a mesma sala e o mesmo período com outra turma: o
   diálogo mostra o **alerta** de sobreposição e **grava mesmo assim** (RN-CONF-01: alerta, não bloqueio); a célula da grade
   fica no tom de conflito e o aviso aparece acima da grade. **Desativar** tira a alocação (nada é apagado).

## 8. O que NÃO mudou

1. DSA, turmas, currículos e instrutores: a importação não toca em nenhum deles (FR-020) — confira uma ficha de turma e um DSA
   antes e depois do passo 2.
2. *Atividades* e *Avisos* seguem iguais. O menu só ganhou *Cronograma* habilitado.
