# Plano — Spec 040 (Bloco 24)

**Sem migration.** O fora do DSA soma na aplicação, por uma leitura só; a RLS já deixa Operador e Ajudante gravarem a parada da
turma que alcançam (`dias_parados`, `atividades_nao_letivas`), e o que faltava era a tela.

## Ordem (de dentro para fora)

1. `lib/dominio/`: `avisoForaDoDsa`, `semanasAVencer`, `fatosDeReserva`, `paradasSobrepostas`, `recusaDeTempoForaDoRegime`,
   `avisoDeDiaParado`, `perguntaDaParada`.
2. `lib/cronograma/ler-ta-fora-do-dsa.ts` e `lib/acoes/dia-parado.ts` (a única gravação de parada).
3. Telas: cronograma e impressão, ficha e lista de instrutores, Avisos, calendário, DSA.

## Dois cuidados

- **A soma do fora do DSA mora em dois lugares de leitura**: o cronograma o recebe dentro dos fatos; a ficha e a lista o somam
  ao número da view anual. Se a view passar a contá-lo, a ficha contaria em dobro — `executado-do-instrutor.test.ts` reprova.
- **Um tempo parado conta uma vez** na linha de reserva do cronograma, venha de feriado, licença ou parada de parte do dia.

## Reversão

Só código: reverter o squash. As paradas gravadas pela tela ficam válidas, porque são as de sempre (`pararDia`).
