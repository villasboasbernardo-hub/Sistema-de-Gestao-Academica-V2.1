-- =====================================================================================================
-- Bloco 32 (spec 048) — as permissões que Bernardo Villas Boas definiu em 17/12/2026 (respostas às perguntas 6 a 9 da rodada
-- dos agentes). ALTERA A MATRIZ (portão 9.4): não vai ao remoto antes do "aprovado" dele.
--
--   1. «O encarregado da divisão e o ajudante podem fazer tudo igual, e também tudo que o operador da divisão faz.» Os dois
--      perfis da Administração Acadêmica passam a ter a UNIÃO do que o Encarregado, o Ajudante e o Operador têm hoje. As
--      linhas «aguarda confirmação» (desde 30/08/2026) ficam confirmadas.
--   2. «A Orientação Pedagógica pode editar apenas as avaliações; o restante do sistema ela só visualiza.» Encarregado e
--      Ajudante da Orientação Pedagógica: avaliações ler, criar e editar; toda outra escrita sai; a leitura passa a ser a do
--      perfil Visualização (sem auditoria nem a trilha da migração).
--   3. «Só o administrador pode ver as contas»: a tela de contas já é só do Admin; a aba some para os outros (código). A
--      leitura de `usuarios` na matriz FICA: é por ela que a tela mostra quem salvou, publicou e assinou (FR-007, spec 046).
--
-- ⚠️ É CONTA SOBRE O ESTADO DA MATRIZ NA HORA (o remoto tem as mudanças feitas pela tela em 16/12/2026), e não lista fixa:
--    no remoto e no banco limpo do CI, o resultado obedece às mesmas duas frases.
-- ⚠️ PERMISSÃO TRAVADA (`app.trava_da_permissao`) NÃO SE MEXE: o gatilho `app.guardar_matriz` recusaria, e a trava existe
--    justamente para isso. As mudanças entram na trilha `permissoes_alteracoes` pelo gatilho de sempre (autor nulo:
--    migration).
--
-- REVERSÃO: a trilha `permissoes_alteracoes` guarda cada linha que mudou (de → para) com o horário desta migration; voltar
--    cada uma ao `de` pela tela de Permissões, ou por um `update` com a mesma lista.
-- =====================================================================================================

-- 1. Administração Acadêmica: Encarregado = Ajudante ⊇ Operador.
with uniao as (
  select distinct recurso, acao
    from public.perfil_permissao
   where permitido
     and perfil in ('encarregado_administracao_academica', 'ajudante_administracao_academica', 'operador')
), alvo as (
  select p.perfil, u.recurso, u.acao
    from uniao u
   cross join (values ('encarregado_administracao_academica'::public.perfil_usuario),
                      ('ajudante_administracao_academica'::public.perfil_usuario)) p(perfil)
   where app.trava_da_permissao(p.perfil, u.recurso, u.acao) is null
)
insert into public.perfil_permissao (perfil, recurso, acao, permitido, observacao)
select perfil, recurso, acao, true,
       'Bernardo, 17/12/2026: Encarregado e Ajudante iguais, com tudo do Operador'
  from alvo
on conflict (perfil, recurso, acao) do update
   set permitido  = true,
       observacao = excluded.observacao
 where not public.perfil_permissao.permitido
    or coalesce(public.perfil_permissao.observacao, '') ilike '%aguarda confirma%';

-- 2. Orientação Pedagógica: só avaliações se editam; o resto se lê.
update public.perfil_permissao
   set permitido = false,
       observacao = 'Bernardo, 17/12/2026: a Orientação Pedagógica só edita avaliações'
 where perfil in ('encarregado_orientacao_pedagogica', 'ajudante_orientacao_pedagogica')
   and permitido
   and acao <> 'ler'
   and recurso <> 'avaliacoes'
   and app.trava_da_permissao(perfil, recurso, acao) is null;

with alvo as (
  select p.perfil, x.recurso, x.acao
    from (values ('encarregado_orientacao_pedagogica'::public.perfil_usuario),
                 ('ajudante_orientacao_pedagogica'::public.perfil_usuario)) p(perfil)
   cross join (
     select 'avaliacoes'::text as recurso, a.acao from (values ('ler'), ('criar'), ('editar')) a(acao)
     union
     select v.recurso, 'ler' from public.perfil_permissao v
      where v.perfil = 'visualizacao' and v.permitido and v.acao = 'ler'
        and v.recurso not in ('auditoria', 'migracao_log')
   ) x
   where app.trava_da_permissao(p.perfil, x.recurso, x.acao) is null
)
insert into public.perfil_permissao (perfil, recurso, acao, permitido, observacao)
select perfil, recurso, acao, true, 'Bernardo, 17/12/2026: a Orientação Pedagógica só edita avaliações'
  from alvo
on conflict (perfil, recurso, acao) do update
   set permitido  = true,
       observacao = excluded.observacao
 where not public.perfil_permissao.permitido;
