# Aplicação no remoto — Épico 7 (spec 035)

Migration `20261208044147_cronograma_previsto_e_salas.sql` — **só acrescenta** (3 tipos, 6 sequências e geradores, 7 tabelas,
1 view, 1 RPC, 2 recursos na matriz, 1 parâmetro; regra 9.4, emenda de 19/10/2026): segue com o rito completo, sem parar.
Nenhuma tabela, view ou função existente muda. Datas e horas locais de 08/12/2026.

## 1. A aplicação

| Passo | Resultado |
|---|---|
| Backup (`--somente-copia`) | **[pendente]** |
| Dry-run | **[pendente]** — tem de listar **só** `20261208044147_cronograma_previsto_e_salas.sql` |
| `supabase db push --linked` | **[pendente]** |
| Migrations | **[pendente]** (esperado: 107 e 107, a última `20261208044147` dos dois lados) |
| Impressão digital do esquema | **[pendente]** (esperado: a do local com a migration, **3.200 objetos, `e0ac43a7…`** — medida em 08/12/2026 na base limpa; antes da migration `da3197bf…`, 2.929. ⚠️ A primeira medida foi `6417aa20…`: a versão em que só o `criar` do previsto tinha a condição de oferta, que o CI pegou pelo FR-017.5 e a migration corrigiu antes de ir ao remoto) |
| `security_invoker` em `vw_cronograma_fatos_por_instrutor` | **[pendente]** |
| Policies de `DELETE` no catálogo | **[pendente]** (esperado: 0) |
| As 7 tabelas novas | **[pendente]** (esperado: 0 linhas em todas; a matriz com `cronograma:ler` nos 9 perfis e `cronograma:editar` só no Admin; o parâmetro `cronograma.limite_semanal_instrutor` = 15) |
| Production | **[pendente]** (`/login` 200; `/cronograma` 307 para o login) |

## 2. Reversão

`reversao.sql` — **provada em 08/12/2026** numa base limpa (`pnpm db:reset:limpo`, que aplica a migration): dentro de uma
transação, a reversão inteira e a impressão digital, depois `rollback`. Medido: antes **3.200 objetos** (`6417aa20…` na
primeira versão da migration; `e0ac43a7…` na final — só as policies de escrita mudaram, e policy sai com a tabela); com a
reversão aplicada **2.929 objetos, `da3197bf…`** — a mesma impressão do remoto antes desta migration (Bloco 19); depois do
`rollback`, de volta a **3.200**. O bloco 0 recusa se houver qualquer linha nas sete tabelas (inclusive na trilha,
que é imutável): com dado, reverter é decisão de Bernardo.

## 3. O que NÃO faz parte deste rito

A importação do CRONOS v13 e do PROENS v10 é **pela tela** (aba *Importar*, Admin), depois do merge — o ensaio sobre a cópia
do remoto está em `ensaio-da-importacao.md`. Nenhum script escreve dado no remoto.
