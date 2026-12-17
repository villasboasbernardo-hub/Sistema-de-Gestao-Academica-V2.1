# Spec 046 — Bloco 30: dez correções de 16/12/2026

**Ramo:** `feat/BLOCO-30-correcoes-16-12` · **Aberta em:** 16/12/2026 · **Fluxo:** `/corrigir` (um pedido = uma spec = um PR)
· **Origem:** pedidos de Bernardo Villas Boas, 16/12/2026.

O desenho das migrations, com a reversão, está em [`banco.md`](banco.md) (portão 9.4). Nada vai ao remoto antes do "aprovado" dele.

## 1. Os pedidos

| Item | O que muda |
|---|---|
| 1 | **FR-001.** O Início abre direto no DSA, inteiro, com setas discretas; os cartões das turmas vêm depois |
| 2 | **FR-002.** A capacitação didática sai em barras, com o número, e não em pizza |
| 3 | **FR-003.** A ficha do instrutor não mostra identificação civil nem residência; o papel traz os campos em branco e a assinatura |
| 4 | **FR-004.** Foto do instrutor |
| 5 | **FR-005.** O botão de imprimir a ficha volta |
| 6 | **FR-006.** Atividade, palestra e ApoInst lançada em data futura é *Planejada*; passa a *Cumprida* quando passam a data e o horário, e volta a *A cumprir* se sair do DSA |
| 7 | **FR-007.** O operador salva o DSA; só o Encarregado ou o Ajudante da Adm. Acadêmica publica. Assinam quem salvou e quem publicou. A alteração só conta depois de publicada, com alerta de que precisa publicar |
| 8 | **FR-008.** Painel da turma com mini gráficos e número, sem texto extra; barra por disciplina; avaliações, palestras e ApoInst «N de M» |
| 9 | **FR-009.** Palestras e ApoInst por turma conforme o PROENS 2027; a aba «Ficha» passa a «Disciplinas» |
| 10 | **FR-010.** Só o ano vigente avisa; o que começa em até 20 dias vai ao topo; avisos novos do instrutor; quadros retráteis |

**FR-000 (todas as telas).** Sem as migrations deste bloco, toda tela abre e grava o que já gravava (`RN-DEG-01`).

Também pedidos, e registrados no [plano](../../docs/correcoes/plano-de-correcoes-em-blocos.md): os agentes de design, desempenho e
fluxo, e a ordem dos próximos épicos.

## 2. O que esta ordem substitui

| Antes | Agora |
|---|---|
| RP-5: publica quem lança o DSA | item 7 |
| RP-9: a alteração salva já conta | item 7 |
| RA-5 e RA-6: lançado é cumprido, mesmo em data futura | item 6 |
| Spec 040, D-2: a carga acima da faixa só do ano vigente | item 10: do ano vigente em diante |

Nenhuma `RN-*` do documento 04 muda: os limites de AEC, TAD e TR e a faixa de carga docente são os mesmos, e tudo avisa sem bloquear.

## 3. Decisões adotadas por padrão *(Bernardo confere no fim)*

**As quatro perguntadas a ele em 16/12/2026 seguem a recomendada até a resposta**

- **D-1 (item 7).** A minuta nunca publicada continua contando ao salvar. Só a **alteração** de semana já publicada espera o publicar.
- **D-2 (item 7).** Publicam: Encarregado e Ajudante da Adm. Acadêmica, o Admin e, nas turmas EAD, o Encarregado de EAD.
- **D-3 (item 3).** A identificação civil sai das telas; o dado guardado fica. Apagá-lo é `PEND-046-1`.
- **D-4.** O módulo de Alunos fica na ordem dos épicos, e a regra 2 do `CLAUDE.md` não muda sem a confirmação dele.

**Item 6**

- **D-5.** Os limites de AEC, TAD e TR continuam somando todo lançamento salvo, inclusive o futuro.
- **D-6.** O evento do catálogo do PROENS vira realizado no dia seguinte (`PEND-046-4`).
- **D-7.** AEC obrigatória já toda lançada no DSA não dispara o aviso de palestra pendente.

**Item 7**

- **D-8.** *Descartar*, na alteração, é desistir dela: desfaz tudo e a semana volta a Publicado, mesmo sem nada mexido. O diálogo avisa.
- **D-9.** Publicar com mudança ainda não salva salva antes, em nome de quem publica.
- **D-10.** A alteração salva antes da migration continua contando.
- **D-11.** A função que assina vem do cadastro de responsáveis pelo nome; sem ele, é o rótulo do perfil. O posto que falta fica vazio.
- **D-12.** O aviso de publicar vale do ano vigente em diante, para turma ativa ou planejada; a semana passada nunca publicada fica «encerrada sem publicar».

- **D-24.** Na semana publicada, a tela mostra as assinaturas do papel publicado.
- **D-25.** Com palestra ou ApoInst a cumprir na turma, o campo «Cumpre» do lançamento já vem à vista.

**Item 9**

- **D-13.** O currículo aprovado não muda: a palestra que só o PROENS traz vale para a turma, e não para o currículo.
- **D-14.** Os tempos previstos ficam vazios, porque o PROENS não os diz; todas entram como obrigatórias.
- **D-15.** Ordem Unida e adestramentos não entram: não são palestra nem visita.
- **D-16.** A época não se edita por tela neste bloco.

**Item 10**

- **D-17.** Avisa a turma planejada ou ativa do ano vigente. A do ano anterior que termina neste ano continua até acabar.
- **D-18.** No topo entram: a turma que começa em até 20 dias, com quantas disciplinas estão sem instrutor; e, na turma em curso, as
  disciplinas que começam na janela, num aviso só por turma. A turma do ano seguinte entra aqui.
- **D-19.** Os números são parâmetros: `avisos.antecedencia_dias` (20) e `instrutores.aviso_disciplinas_a_frente` (5).
- **D-20.** A carga semanal acima da faixa vira um aviso por instrutor (quantas semanas, o período e o pico), da semana atual em
  diante. Continua atrás do interruptor de **Administração › Alertas**, que nasce desligado (spec 044, D-1).
- **D-21.** Disciplina atrasada é a de fim previsto vencido sem a carga cumprida. Sem conseguir ler a execução, não se acusa atraso.
- **D-22.** Os quadros dos módulos nascem fechados, com a contagem à vista; o do topo nasce aberto.
- **D-23.** O que falta no cadastro do curso continua avisando até ser preenchido.
- **D-26.** O saldo da turma que ainda não começou conta os dias úteis do início dela, e não de amanhã (emenda da `RN-SALDO-01`,
  17/12/2026). A ficha diz a data de que conta.

## 4. Critérios de aceite

- **SC-001.** Operador salva e não vê *Publicar*; pela API, publicar é recusado com `42501`.
- **SC-002.** Alteração salva não muda a carga da disciplina; publicada, muda.
- **SC-007.** Semana salva de turma planejada avisa quem publica; desistir da alteração devolve a semana a Publicado.
- **SC-003.** Palestra lançada para amanhã aparece *Planejada*; excluída do DSA, volta a *A cumprir*.
- **SC-004.** Em 01/01, turma terminada no ano anterior não tem aviso nenhum.
- **SC-005.** Turma que começa em 20 dias está no topo; em 21, não.
- **SC-006.** Nenhuma tela mostra identidade, CPF ou endereço de instrutor.
