# Plano — Spec 043 (Bloco 27)

**Sem migration.** A RPC `sincronizar_habilitacoes` já recebe a lista inteira de disciplinas; marcar a linha só põe mais
itens nela. Guardar a habilitação por curso e nome mudaria o modelo e todos os leitores, sem ganho para quem usa.

## Ordem (de dentro para fora)

1. `lib/dominio/habilitacao-por-curso.ts` — agrupar, marca do grupo, alternar. Vitest visto vermelho antes.
2. `catalogo.ts`, `PainelDeDisciplinas.tsx`, ficha do instrutor.
3. Cartão da turma: `modo` só vale com dois ou mais; *Gravar* em ícone.
4. Habilitação sem F5: `revalidatePath` na ação e `AtualizarAoHabilitar` nas três páginas.

Alternativas descartadas no 4: reler ao abrir o cartão (uma ida ao servidor em toda abertura, e a lista aberta ao lado
continuaria velha); Realtime do Supabase (infraestrutura nova para um aviso entre abas); biblioteca de cache (fora da pilha).

## Reversão

Só código: reverter o squash. As habilitações marcadas continuam válidas na tela antiga, uma linha por currículo.
