# Roteiro de conferência — Bloco 28

Um item por vez, na ordem do pedido. O preview usa o **banco de produção**: o que você gravar nele é dado real.

- ⚠️ = este passo **grava em produção**. Nos que dá para desfazer, o passo seguinte desfaz.
- **No preview, agora** = funciona sem as migrations. **Depois das migrations** = só aparece quando elas entrarem.

## 1. Alerta de faixa semanal — no preview, agora

1. Abra a ficha de um instrutor com carga alta: não há alerta de faixa. A carga e a faixa continuam lá.
2. ⚠️ **Administração › Alertas**: ligue o interruptor (vale para todos). Volte à ficha: o alerta aparece.
3. ⚠️ Desligue de novo.

## 2. Operador e Ajudante param o dia de todas as turmas — depois das migrations

1. Entre como Operador. **Atividades › Calendário**, botão de parar o dia.
2. ⚠️ Marque «Todas as turmas», escolha um dia de teste, tipo licença e um motivo. Grave.
3. No DSA de uma turma, o dia aparece parado. ⚠️ Clique em desfazer: a pergunta e a resposta falam em **licença**, e não em feriado.
4. Com o tipo Feriado, «Todas as turmas» não é oferecido ao Operador.

No preview, agora: só o passo 3, como Admin, numa licença de todas as turmas.

## 3. O cronograma leva o período à turma — no preview, agora (como Admin)

1. **Cronograma**, escolha uma turma de 2027: não há mais o botão «Levar».
2. ⚠️ Anote o número da última semana de uma disciplina, apague-o e grave. Na página da turma, o fim do período recuou.
3. ⚠️ Ponha o número de volta: o período volta.

## 4. Aviso de divergência

Sem tela nova. A explicação está na spec, §4.

## 5. Encarregado e Ajudante editam o cronograma — depois das migrations

1. Entre como Ajudante e abra o **Cronograma** de uma turma: a edição está disponível.
2. ⚠️ Mude um tempo, grave e ponha o número antigo de volta.
3. Como Operador, o cronograma abre só para leitura.

## 6. O período começa no primeiro dia útil — no preview, agora

1. Escolha uma disciplina cuja primeira semana tenha a segunda-feira feriado.
2. ⚠️ Grave de novo um tempo dela no cronograma. Na página da turma, o início é a terça-feira.

## 7. Habilitações por curso — no preview, agora

1. Abra a ficha de um instrutor. As disciplinas aparecem agrupadas: a sigla do curso no título, só o nome da disciplina nas linhas,
   sem currículo.
2. Em **Editar**, a lista de marcar tem a mesma forma.

## 8. Mesma disciplina com grafia diferente — no preview, agora

1. Em **Editar** de um instrutor, busque um curso com mais de um currículo: cada disciplina aparece uma vez só.
2. Confira se alguma linha juntou duas disciplinas que são diferentes (ver a decisão TC-003, no fim).

## 9. Grafia das disciplinas

Não faz parte deste código.

## 10. O Operador edita a ficha do instrutor — depois das migrations

1. Entre como Operador e abra um instrutor: há o botão **Editar**, e o dado pessoal não aparece.
2. ⚠️ Mude a OM, grave e volte ao valor antigo.
3. Não há botão de cadastrar nem de excluir instrutor.

## 11. Permissões por perfil — no preview, só leitura; depois das migrations, editável

1. **Administração › Permissões**. Agora, no preview: a tabela abre, com o aviso de que ainda não se edita.
2. Depois das migrations, escolha o perfil Visualização e ligue «Habilitar instrutor pela turma: Criar». «Disciplinas: Editar» liga
   junto.
3. Clique em Gravar: a confirmação mostra tudo o que muda. **Cancele**, se não quiser gravar.
4. Passe o ponteiro numa célula travada: ela diz o motivo.
5. Com a mesma tabela em duas abas, ⚠️ grave uma mudança em cada uma. A segunda é recusada, avisa e se atualiza. ⚠️ Desfaça a primeira.

## 12, 13 e 15. Categoria, especialidade, OM e sigla — no preview, agora

1. **Instrutores**, abra um militar da reserva e clique em **Editar**: especialidade e reserva são dois campos. A OM e a categoria são
   listas.
2. Escolha «Outra» na especialidade: abre o catálogo. **Cancele**.
3. Confira siglas no DSA: praça da ativa como «SO-HN»; reserva como «SO (RM1-FR)».
4. As categorias aparecem com uma grafia só. O dado antigo é trocado pela migration; a tela já lê as duas.

## 14. Grade de preferências — depois das migrations

1. Em **Editar** de um instrutor, há a grade de segunda a sexta, manhã e tarde.
2. ⚠️ Marque uma preferência e uma restrição, grave, confira na ficha e desfaça.

## 16. Habilitar pela turma — depois das migrations

1. Na página de uma turma, abra uma disciplina e edite os instrutores.
2. Em «Habilitar outro instrutor do cadastro», escolha alguém: a tela pergunta antes. Responda **Não**.
3. ⚠️ Escolha de novo e responda **Sim, habilitar**: ele entra na turma e fica habilitado na ficha, em todos os currículos do curso.
4. ⚠️ Para desfazer, tire-o da turma e desmarque a disciplina na ficha dele.

## 17. Currículo novo herda as habilitações — depois das migrations

1. ⚠️ Crie um currículo novo copiando outro do mesmo curso. Só faça se precisar dele: currículo não se apaga, só se arquiva.
2. Na ficha de um habilitado, a disciplina aparece sem «só em parte das turmas do curso».

## 18. Nomes

Não faz parte deste código.

## Para você decidir

- **TC-002:** o botão «Só visualização» da tabela de permissões liga também a Auditoria. Deve ligar?
- **TC-003:** dois nomes de disciplina com uma letra de diferença contam como a mesma. Nenhum caso nos dados de hoje. Mantém?
- As demais decisões estão na spec, §3.
