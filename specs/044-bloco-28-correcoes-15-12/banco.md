# Banco — spec 044 (para o portão 9.4)

Nada daqui foi aplicado no remoto. Leitura do remoto citada neste arquivo: `supabase db query --linked`, só `select`, 16/12/2026,
com 114 migrations dos dois lados (a última, `20261215183224`).

## 1. As migrations

| Arquivo | Tipo | Itens |
|---|---|---|
| `20261216031528_licenca_de_todas_e_cronograma_da_adm.sql` | **altera permissão** (matriz, três policies, uma função) | 2 e 5 |

O item 1 não tem migration: o parâmetro nasce quando alguém liga o alerta. Os itens 3 e 6 também não: são código.

## 2. Licença de todas as turmas e cronograma da Adm. Acadêmica

**Desenho**

1. Recurso novo `licenca_de_todas_as_turmas` na matriz: `criar` para o dia, `editar` desfaz. Ligado para Admin, Encarregado,
   Ajudante e Operador; desligado para os outros cinco perfis.
2. `cronograma:editar` passa a ligado para Encarregado e Ajudante.
3. `app.efeito_fora_da_turma` passa a incluir o recurso novo: quem é restrito a EAD não o exerce, mesmo que a matriz o ligue.
4. As policies de **INSERT** de `feriados`, `dias_parados` e `atividades_nao_letivas` ganham uma segunda porta, só para licença
   (LP, LA, RC, PF) de todas as turmas. A porta de hoje fica igual.
5. Desfazer é pela função `public.desfazer_licenca_de_todas`, que só muda `status` para `inativo`. **Nenhuma policy de UPDATE
   muda**: Operador e Ajudante não editam data, nome nem abrangência de linha nenhuma do calendário. Sem `for delete`.

**O caso que discrimina:** o Operador (sem `calendario:criar`) insere a licença de todas e é aceito; antes, `42501`. O mesmo
Operador continua recebendo `42501` no feriado, na linha informativa e na linha sem tipo. O Encarregado grava célula do
cronograma; antes, `42501`.

**Efeito medido na matriz** (banco local, antes e depois da migration)

| Permissão | Antes | Depois |
|---|---|---|
| `licenca_de_todas_as_turmas` criar e editar | não existia | Admin, Encarregado, Ajudante, Operador |
| `cronograma:editar` | Admin | Admin, Encarregado, Ajudante |
| `calendario:criar` e `editar` | Admin, Encarregado | igual |

Nenhuma linha de cadastro ou de lançamento muda.

**Sem a migration** (o preview): a permissão nova não existe, então os botões não aparecem para Operador e Ajudante, e o
cronograma continua só do Admin. O resto das telas é o de hoje.
Conferido em 16/12/2026 no banco local parado na `20261215183224`: os testes de ponta a ponta de calendário, parar dia e licença
no cartão, **na versão de antes do bloco**, passam com o código novo (10 de 10).

**Reversão**

```sql
alter policy feriados_criar on public.feriados with check (app.pode('calendario', 'criar'));
alter policy dias_parados_criar on public.dias_parados with check (
  case when turma_id is null then coalesce(app.pode('calendario', 'criar'), false)
       else app.pode('atividades_nao_letivas', 'criar') and app.alcanca_turma(turma_id) and app.turma_em_oferta(turma_id) end);
alter policy atividades_nao_letivas_criar on public.atividades_nao_letivas with check (
  app.pode('atividades_nao_letivas', 'criar') and app.alcanca_turma(turma_id)
  and (turma_id is not null or app.pode('atividades_globais', 'criar'))
  and (turma_id is not null or not bloqueia_aula or coalesce(app.pode('calendario', 'criar'), false))
  and app.turma_em_oferta(turma_id));
drop function public.desfazer_licenca_de_todas(text, text);
drop function app.desfazer_licenca_de_todas(text, text);
drop function app.tipo_e_licenca_de_todas(uuid);
update public.perfil_permissao set permitido = false
 where recurso = 'licenca_de_todas_as_turmas' or (recurso = 'cronograma' and acao = 'editar' and perfil <> 'admin');
create or replace function app.efeito_fora_da_turma(p_recurso text, p_acao text)
returns boolean language sql immutable set search_path to 'pg_catalog', 'public' as $$
  select p_recurso in ('calendario', 'parametros', 'atividades_globais', 'auditoria')
      or (p_recurso = 'cronograma' and p_acao = 'editar');
$$;
```

**Reversão executada** em 16/12/2026, no banco local parado na migration `20261215183224`: aplicada, revertida e comparada com o
antes, policies, corpo e privilégio das funções e permissões ligadas saíram **iguais**. Sobram na matriz só linhas desligadas.

As licenças que alguém já tiver parado ficam no calendário, com o autor; quem edita o calendário as desfaz.

## 3. Migrations das fases 2 a 4

`[pendente]`

## 4. Carga única dos períodos (item 3) — PROPOSTA, não aplicada

**Medição** (leitura do remoto de 16/12/2026, com a função `periodosADivergir` do sistema, já com o dia útil do item 6):

| Turmas com cronograma | Turmas | Disciplinas | Com período diferente | Sem período na turma |
|---|---|---|---|---|
| 2027, planejadas | 30 | 202 | **0** | 0 a preencher |
| 2026, em andamento (CAHO) | 1 | 21 | **17** | 0 |
| 2026, concluídas e não arquivadas (C-Ap-FR, C-Espc-FR) | 2 | 30 | **28** | 0 |
| 2026, arquivadas | 9 | 85 | 25 | 47 |

As de 2027 já batem todas. Nenhuma delas começa disciplina numa segunda-feira de feriado, então o item 6 não muda data
nenhuma lá hoje. Sobram as de 2026: o período da página da turma veio da planilha antiga, e as semanas, do CRONOS.

**Proposta:** [`carga-unica-dos-periodos.sql`](carga-unica-dos-periodos.sql), em dois blocos que se decidem em separado.

- **Bloco A — CAHO 2026, 17 disciplinas.** Recomendado: é a turma em andamento, e é onde o aviso ainda aparece a quem trabalha.
- **Bloco B — C-Ap-FR 2026 e C-Espc-FR 2026, 28 disciplinas.** Opcional: já concluídas; muda só o registro.
- **Arquivadas (72 disciplinas): não propostas.** O cronograma de turma arquivada não se edita, e o registro fica como foi.

Cada linha só muda se o período ainda for o da leitura; o que alguém tiver acertado depois fica. Não há pressa: gravar qualquer
tempo da disciplina no cronograma resolve a dela.

**O que o Bloco A muda**

| Disciplina | Hoje na página da turma | Pelas semanas do cronograma |
|---|---|---|
| INFORMÁTICA APLICADA À HIDROGRAFIA. | 09/02/2026 a 13/03/2026 | 05/01/2026 a 20/02/2026 |
| OCEANOGRAFIA. | 13/04/2026 a 10/07/2026 | 13/04/2026 a 24/07/2026 |
| ESTATÍSTICA. | 05/01/2026 a 27/02/2026 | 05/01/2026 a 20/02/2026 |
| TOPOGRAFIA. | 02/02/2026 a 25/09/2026 | 26/01/2026 a 26/06/2026 |
| METEOROLOGIA. | 09/03/2026 a 19/06/2026 | 03/03/2026 a 12/06/2026 |
| GEODÉSIA. | 09/03/2026 a 19/06/2026 | 10/02/2026 a 03/07/2026 |
| GEOLOGIA E GEOFÍSICA MARINHA. | 12/01/2026 a 27/03/2026 | 12/01/2026 a 06/03/2026 |
| AUXÍLIOS À NAVEGAÇÃO. | 17/08/2026 a 25/09/2026 | 31/08/2026 a 23/10/2026 |
| CARTOGRAFIA. | 26/01/2026 a 27/03/2026 | 19/01/2026 a 20/03/2026 |
| MARÉS. | 06/07/2026 a 02/10/2026 | 06/07/2026 a 25/09/2026 |
| ACÚSTICA SUBMARINA. | 02/03/2026 a 17/04/2026 | 10/02/2026 a 03/04/2026 |
| SENSORIAMENTO REMOTO, AEROFOTOGRAMETRIA e LiDAR. | 23/03/2026 a 15/05/2026 | 09/03/2026 a 08/05/2026 |
| GERENCIAMENTO DE DADOS HIDROGRÁFICOS. | 18/05/2026 a 10/07/2026 | 22/04/2026 a 19/06/2026 |
| HIDROGRAFIA. | 11/05/2026 a 16/10/2026 | 27/04/2026 a 30/10/2026 |
| TEORIA DOS ERROS. | 06/07/2026 a 04/09/2026 | 08/06/2026 a 28/08/2026 |
| TFM. | 05/01/2026 a 31/08/2026 | 05/01/2026 a 23/10/2026 |
| METODOLOGIA DA PESQUISA CIENTÍFICA. | 05/01/2026 a 06/11/2026 | 19/01/2026 a 23/10/2026 |
