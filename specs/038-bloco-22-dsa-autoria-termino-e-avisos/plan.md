# Plano — Spec 038 (Bloco 22)

**Sem migration.** Tudo o que os itens precisam já existe no banco: `criado_por`/`editado_por` (auditoria),
`turmas.data_inicio/data_termino`, `atividades_nao_letivas.apoinst_evento_id` e `apoinst_eventos_turmas` (spec 035),
`dsa_eventos_da_semana` (spec 024) e `outros_instrutores text[]` (spec 014). Nada muda em RLS, policy ou permissão — o
Operador já grava atividade, e é isso que o TC-031 usa.

## Ordem (de dentro para fora, regra da casa)

1. `lib/dominio/`: `periodo-da-turma`, `autoria`, `avisos-do-dsa`, `demais-instrutores`, `tipo-da-avaliacao`,
   `semanas-travadas`, e o terceiro vínculo em `lancamento-de-atividade` — cada um com Vitest visto vermelho antes.
2. `lib/validacao/dsa.ts`: `apoinstEventoId` no lançar e na edição (no máximo um vínculo).
3. `lib/acoes/dsa.ts`: o alerta do período no lançar e no mover/editar; a conferência do evento da turma; a coluna nova.
4. `app/`: a leitura da autoria (separada), o cartão de leitura, o módulo DSA da central de avisos, a lista de
   Atividades com as semanas travadas, o formulário (demais, responsável, tipo, recusa junto do campo).
5. `components/ciaara/tabela-densa.tsx`: o `aria-expanded` na primeira célula.

## Verificação

Tipos, lint, formatação, unidade, build, pgTAP e RLS no local (`pnpm db:reset:limpo`), e a ponta a ponta dos arquivos
afetados com 1 processo: `bloco-22-dsa`, `dsa-avaliacao-item`, `bloco-16-dsa`, `dsa-situacao`, `disciplinas`,
`turma-disciplinas`, `avisos`, `atividades*`, `dsa-cartao-unico`. A suíte inteira é do CI.

## Reversão

Só código: reverter o squash. Nenhum dado é gravado de forma nova além de `apoinst_evento_id` nos lançamentos que
escolherem um evento — que é a coluna para isso, e que o *Editar* do cartão apaga.
