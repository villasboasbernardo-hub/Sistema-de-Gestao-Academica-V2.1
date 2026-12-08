# Aplicação no remoto — Épico 7 (spec 035)

Migration `20261208044147_cronograma_previsto_e_salas.sql` — **só acrescenta** (3 tipos, 6 sequências e geradores, 7 tabelas,
1 view, 1 RPC, 2 recursos na matriz, 1 parâmetro; regra 9.4, emenda de 19/10/2026): segue com o rito completo, sem parar.
Nenhuma tabela, view ou função existente muda. Datas e horas locais de 08/12/2026.

## 1. A aplicação

Aplicada em **08/12/2026, das 04:33 às 04:36 (hora local)**, depois do CI verde nos três blocos sobre `352ac19` (run
`48007485828`). Tudo abaixo foi medido na hora, só por leitura (`supabase migration list --linked`, `supabase db query
--linked` com `conferir-remoto.sql` e `scripts/provas/impressao_digital_do_esquema.sql`).

| Passo | Resultado |
|---|---|
| Backup (`--somente-copia`) | **`remoto-20261208-043304.sql`** (5.686 KB, fora do git) — tirado imediatamente antes do push |
| Dry-run | listou **só** `20261208044147_cronograma_previsto_e_salas.sql` |
| `supabase db push --linked` | saída **0**, com a aprovação de Bernardo no pedido de permissão |
| Migrations | **107 e 107**, nenhuma só de um lado; a última, `20261208044147`, dos dois |
| Impressão digital do esquema | **3.200 objetos, `e0ac43a7…`, igual nos dois bancos** (antes da migration: `da3197bf…`, 2.929). ⚠️ A primeira medida local foi `6417aa20…`: a versão em que só o `criar` do previsto tinha a condição de oferta — o CI a pegou pelo FR-017.5 (`105_curso_inativo.sql`) e a migration foi corrigida **antes** de ir ao remoto |
| `security_invoker` em `vw_cronograma_fatos_por_instrutor` | `security_invoker=true` |
| Policies de `DELETE` no catálogo | **0** |
| As 7 tabelas novas | **0** linhas em todas (`cronograma_importacoes`, `_linhas`, `_celulas`, `_alteracoes`, `_pendencias`, `_apelidos_de_instrutor`, `alocacoes_de_sala`); a matriz com `cronograma:ler` em **9** perfis e `cronograma:editar` em **1** (`admin`); o parâmetro `cronograma.limite_semanal_instrutor` = **15**; a RPC `gravar_previsto_da_turma` presente, `SECURITY INVOKER` |
| O que já existia | 59 turmas e 8 usuários — a migration não toca em linha nenhuma |
| Production | `/login` **200**; `/cronograma` e `/inicio` **307** para o login (Production serve a `main`, que ainda não tem a tela — a rota responde pelo redirecionamento da casca) |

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
