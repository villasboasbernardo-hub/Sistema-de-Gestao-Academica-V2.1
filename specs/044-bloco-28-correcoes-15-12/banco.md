# Banco — spec 044 (para o portão 9.4)

Nada daqui foi aplicado no remoto. Leitura do remoto citada neste arquivo: `supabase db query --linked`, só `select`, 16/12/2026,
com 114 migrations dos dois lados (a última, `20261215183224`).

## 1. As migrations

| Arquivo | Tipo | Itens |
|---|---|---|
| `20261216031528_licenca_de_todas_e_cronograma_da_adm.sql` | **altera permissão** (matriz, três policies, uma função) | 2 e 5 |
| `20261216043410_mesma_disciplina_do_curso.sql` | **só acrescenta** (quatro funções) | 8 e 17 |
| `20261216043420_habilitar_pela_turma_e_heranca.sql` | **altera permissão e função** (matriz, `criar_disciplina`, `criar_curriculo`; três funções novas) | 16 e 17 |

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

## 3. A mesma disciplina, habilitar pela turma e a herança (itens 8, 16 e 17)

### 3.1 Quando dois nomes são a mesma disciplina — só acrescenta

Vale dentro de um curso. Comparam-se os nomes sem caixa, acento, pontuação, artigo, plural e com as abreviações conhecidas por
extenso (TFM, INFO., AUX., NAV., EQUIP., HIDRO., ADM, FERRA.). Número e algarismo romano contam. Um erro de digitação numa
palavra só, de sete letras ou mais, também é aceito, **se os dois nomes nunca estiverem juntos num currículo**. `linhagem_id` não
entra. Nenhum nome é gravado nem mudado.

A tela usa a mesma regra em TypeScript. Os 28 pares de `supabase/tests/163_mesma_disciplina.sql` rodam nos dois lados. Nas 293
disciplinas do remoto (290 ativas), os dois lados deram as mesmas 181 disciplinas.

**O que passou a se juntar** (de 192 linhas na tela para 184):

| Curso | Currículos 1 e 2 | Currículo 3 |
|---|---|---|
| C-Ap-FR | EQUIPAMENTO**S** E SISTEMAS ELETRÔNICOS DE AUXÍLIO**S** À NAVEGAÇÃO. | EQUIPAMENTO E SISTEMAS ELETRÔNICOS DE AUXÍLIO À NAVEGAÇÃO |
| C-Ap-FR, C-Ap-HN, CAHO | TFM. | TREINAMENTO FÍSICO MILITAR |
| C-Ap-HN | GERENCIAMENTO DE DADOS HIDRO.. | GERENCIAMENTO DE DADOS HIDROGRÁFICOS |
| C-Ap-HN | HIDROGRAFIA. E NAVEGAÇÃO - ASPECTOS LEGAIS. | HIDROGRAFIA E NAVEGAÇÃO - ASPECTOS LEGAIS |
| C-Ap-HN | INFO. APLICADA À HIDROGRAFIA. | INFORMÁTICA APLICADA À HIDROGRAFIA |
| CAHO | NAVEGAÇÃO: SISTEMAS E NORMAS. | NAVEGAÇÃO - SISTEMAS E NORMAS |

No C-Ap-FR, o currículo 2 já grava TREINAMENTO FÍSICO MILITAR, e tem a disciplina de equipamentos duas vezes, uma em cada grafia;
ele está desativado.

**Ficaram separadas, e pedem a palavra de Bernardo** (CAHO): METODOLOGIA DA PESQUISA CIENTÍFICA (1 e 2) × METODOLOGIA DA PESQUISA
(3); LEVANTAMENTO HIDROGRÁFICO DE FIM DE CURSO (1 e 2) × LEVANTAMENTO HIDROCEANOGRÁFICO DE FIM DE CURSO (3).

### 3.2 Habilitar pela turma e herdar — altera permissão e função

**Desenho**

1. Recurso novo `habilitacao_pela_turma:criar`, ligado para Admin, Encarregado e Ajudante da Adm. Acadêmica, Operador,
   Encarregado de EAD e Operador de EAD. Operador e Operador de EAD **não** ganham `instrutores:editar`.
2. `public.habilitar_na_turma` habilita em todas as versões da disciplina no curso e põe na turma, numa transação. Confere a
   permissão, `disciplinas:editar`, o alcance da turma e o do curso, o curso em oferta e o instrutor ativo. Quem já está na turma
   fica como está; com tempos informados, o novo entra com 0.
3. `app.criar_disciplina` e `public.criar_curriculo` passam a chamar `app.herdar_habilitacoes` para a disciplina que nasce. Só
   soma, a partir dos currículos ativos do curso. Como ela escreve sem a RLS, tem porteiro próprio: só quem cria disciplina ou
   edita curso, e alcança o curso. Chamada direta por outro perfil, ou sem sessão, dá `42501`.

**O caso que discrimina:** o Operador de EAD habilita na turma EAD; recebe `42501` na presencial; e recebe `42501` na turma EAD de
curso que também tem turma presencial, porque a habilitação valeria para ela. No remoto, hoje, nenhum curso está nessa situação.
Com o rateio por unidade incompleto, o banco recusa a turma, e a habilitação também não fica. Na herança, TFM II não recebe de
TFM, e o curso novo não recebe de outro.

**Efeito na matriz:** antes, o recurso não existia; depois, ligado para os seis perfis acima e desligado para os outros cinco.
Nenhuma outra linha muda. Nenhuma linha de cadastro muda ao aplicar.

**Sem as migrations** (o preview): a opção de habilitar não aparece na turma (`lib/banco/capacidades.ts` pergunta ao banco o que ele
tem), e a disciplina nova nasce como hoje. O agrupamento da tela não depende delas.
Conferido em 16/12/2026 no banco local parado na `20261215183224`: os testes de ponta a ponta da ficha do instrutor e das
disciplinas da turma passam (60 de 60), e a opção de habilitar não aparece.

**Reversão** (das duas, nesta ordem)

```sql
drop function public.habilitar_na_turma(uuid, uuid);
drop function app.habilitar_na_turma(uuid, uuid);
do $$ begin
  execute replace(pg_get_functiondef('app.criar_disciplina'::regproc), '  perform app.herdar_habilitacoes(v_id);', '');
  execute replace(pg_get_functiondef('public.criar_curriculo'::regproc),
                  '  perform app.herdar_habilitacoes(m.nova) from _mapa_disciplina m;', '');
end $$;
drop function app.herdar_habilitacoes(uuid);
drop function public.capacidades_do_banco();
drop function app.versoes_da_disciplina(uuid);
drop function app.grafia_parecida(text, text);
drop function app.chave_da_disciplina(text);
update public.perfil_permissao set permitido = false where recurso = 'habilitacao_pela_turma';
```

**Reversão executada** em 16/12/2026, no banco local parado na migration `20261216031528`: aplicada, revertida e comparada com o
antes, policies, corpo e privilégio das funções e permissões ligadas saíram **iguais**. Sobram na matriz só linhas desligadas.

As habilitações dadas pela turma ou herdadas ficam; a ficha do instrutor as tira.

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

## 5. Carga única das habilitações (item 17) — PROPOSTA, não aplicada

**Medição** (leitura do remoto de 16/12/2026, com a função e o comando propostos rodados no banco local sobre a cópia dos dados):
**4 habilitações, de 2 instrutores.**

| Curso | Currículo | Disciplina | Instrutor (código) |
|---|---|---|---|
| C-Ap-FR | 3 | TREINAMENTO FÍSICO MILITAR | 176 |
| C-Ap-HN | 3 | TREINAMENTO FÍSICO MILITAR | 176 |
| CAHO | 3 | TREINAMENTO FÍSICO MILITAR | 176 |
| CAHO | 1 | ESTATÍSTICA. | 89 |

São só estas porque as demais versões já têm os mesmos habilitados. Nenhuma ficou de fora por ter sido tirada antes. **Proposta:**
[`carga-habilitacoes.sql`](carga-habilitacoes.sql). Só soma, e não devolve a habilitação que alguém tirou. Sem ela, as duas pessoas
aparecem na ficha como habilitadas «só em parte das turmas do curso», e marcar a linha completa.
