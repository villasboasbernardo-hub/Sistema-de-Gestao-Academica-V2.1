# Banco — spec 046 (para o portão 9.4)

Nada daqui foi aplicado no remoto. Testado só no banco local, que guarda uma cópia do remoto. O merge aplica sozinho (integração do
Supabase com o GitHub): **o backup é feito e conferido antes dele**.

## 1. As migrations

| Arquivo | Tipo | Item |
|---|---|---|
| `20261216210000_foto_do_instrutor.sql` | só acrescenta (coluna, pasta privada de fotos, três policies) | 4 |
| `20261216211000_publicacao_do_dsa_pelo_encarregado.sql` | **altera permissão e função** | 7 |
| `20261216212000_palestras_do_proens.sql` | acrescenta tabela, coluna e carga; **altera três funções** | 9 |
| `20261216213000_parametros_dos_avisos.sql` | só acrescenta (dois parâmetros) | 10 |

Todas, menos a última, recriam `public.capacidades_do_banco()` com o seu nome.

## 2. Publicação do DSA

**Desenho.** Nasce a permissão `publicacao_do_dsa:editar`, ligada para Admin, Encarregado e Ajudante da Adm. Acadêmica e Encarregado de
EAD. `app.registrar_evento_do_dsa` a exige para publicar e para publicar alteração. `salvar_semana_do_dsa`, na semana em alteração,
guarda e não registra: os rascunhos só viram salvos ao publicar, por `registrar_alteracao_do_dsa`.

*Descartar*, na alteração, grava o evento novo `alteracao_descartada`, que volta a travar a semana. Por isso mudam a lista de tipos da
trilha, `semana_do_dsa_travada`, `descartar_rascunho_do_dsa` e `publicar_semana_do_dsa` (só a lista de eventos que ela consulta). O
descarte antigo não é relido: alteração que estava aberta continua aberta, e agora dá para desistir dela.

**O caso que discrimina.** O Operador publica: antes, aceito; agora, `42501`. Ele salva uma alteração: antes, a carga mudava; agora, só
muda quando o Encarregado publica (`supabase/tests/167_publicacao_pelo_encarregado.sql`).

**Dado.** Nenhuma linha muda. A alteração salva antes continua contando.

**Reversão.** Recriar `app.registrar_evento_do_dsa`, `app.semana_do_dsa_travada`, `public.salvar_semana_do_dsa`,
`public.descartar_rascunho_do_dsa` e `public.publicar_semana_do_dsa` com o texto de
`20261023161631_publicacao_do_dsa_estrutura.sql`, e depois:

```sql
drop function public.registrar_alteracao_do_dsa(uuid, smallint, smallint, date, date);
drop function public.rascunhos_por_salvar_na_semana(uuid, smallint, smallint, date, date);
drop function public.assinantes_do_dsa(uuid, smallint, smallint);
drop function app.assinantes_do_dsa(uuid, smallint, smallint);
drop function app.semana_do_dsa_em_alteracao(uuid, smallint, smallint);
update public.perfil_permissao set permitido = false where recurso = 'publicacao_do_dsa';
```

A lista de tipos da trilha fica como está, porque a trilha é imutável e pode já ter o evento novo. A semana em que alguém desistiu da
alteração reaparece em alteração. Alteração salva e ainda não publicada nesse momento vira rascunho comum: salvar de novo a registra.

## 3. Palestras do PROENS 2027

**Excluir a turma.** A chave para `turmas` é `restrict` (FR-007), como na APOINST do PROENS: a turma com palestra ligada acusa o
vínculo e não é excluída. A leitura passa por `app.turmas_alcancadas()` (guarda do Bloco 25).

**Desenho.** `palestras_do_proens` liga a palestra à turma, com a época. `aec_previstas_curriculo.do_proens` marca a que não é do
currículo. Três funções ganham uma condição cada: `criar_curriculo` não copia as do PROENS; `conferir_vinculo_da_atividade` e
`guardar_marcacao_de_atividade` só as aceitam na turma ligada.

**Carga medida no banco local:** 65 palestras novas e 79 ligações.

| Curso | Adaptação | Extraclasse |
|---|---|---|
| CAHO | 1 | 8 |
| C-Ap-HN e C-Ap-FR, cada um | 5 (2 novas) | 13 |
| C-Espc-HN e C-Espc-FR, cada um | 5 (1 nova) | 12 |

Banco sem as turmas de 2027 não recebe nada. As ApoInst não mudam: os 30 eventos já estavam ligados.

**Reversão.** Recriar `criar_curriculo` de `20261103140512_atividades_conta_como_efeito_zero.sql` e as outras duas de
`20261103140231_atividades_catalogo_previstas_e_apoinst.sql`; depois, desativar, e não apagar (regra 4):

```sql
update public.palestras_do_proens set status = 'inativo';
update public.aec_previstas_curriculo set status = 'inativo' where do_proens;
```

## 4. Foto e parâmetros

**Foto.** Pasta privada, 2 MB, JPG ou PNG. Vê a foto quem vê o cadastro, e troca quem o edita. Sem policy de exclusão.
**Reversão:** retirar as três policies `fotos_de_instrutor_*`; a coluna e a pasta só saem se vazias.

**Parâmetros.** `avisos.antecedencia_dias` = 20 e `instrutores.aviso_disciplinas_a_frente` = 5, editáveis pelo Encarregado.
**Reversão:** `update public.config_parametros set status = 'inativo' where chave in (...)`. A tela volta aos mesmos números.

## 5. O preview, antes das migrations

O preview usa o banco de **produção**, sem nada disto. Lá: não há foto, a publicação segue a regra antiga, e as palestras do PROENS não
aparecem. O resto do bloco já funciona.
