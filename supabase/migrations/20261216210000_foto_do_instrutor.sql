-- =====================================================================================================
-- Bloco 30 (spec 046), item 4 — a foto do instrutor. SÓ ACRESCENTA
-- Data local do responsável: 16/12/2026.
--
-- Uma coluna, um bucket privado (2 MB, JPG ou PNG, no motor) e três policies, no molde do avatar (`20260929135747`).
--
-- ⚠️ QUEM VÊ E QUEM TROCA É QUEM VÊ E QUEM EDITA O CADASTRO: a primeira pasta do caminho é o `id` do instrutor, e o `exists` lê
--    `instrutores` sob a RLS de quem pede. Pasta que não é de instrutor nenhum é recusada.
-- ⚠️ SEM POLICY DE DELETE (regra 4): remover a foto esvazia a coluna, e o arquivo fica, um por instrutor, no mesmo caminho.
--
-- REVERSÃO: as três policies, o bucket (só se vazio) e a coluna (só se vazia) saem, e `capacidades_do_banco` volta à de
-- `20261216101550`.
-- =====================================================================================================
alter table public.instrutores add column foto_caminho text;

comment on column public.instrutores.foto_caminho is
  'Spec 046, item 4: caminho do arquivo no bucket `fotos-de-instrutor`, `<instrutor_id>/foto`. Nulo = sem foto. Não é endereço: o '
  'bucket é privado, e o endereço de leitura é temporário.';

grant select (foto_caminho), insert (foto_caminho), update (foto_caminho) on public.instrutores to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
select 'fotos-de-instrutor', 'fotos-de-instrutor', false, 2097152, array['image/jpeg', 'image/png']
 where not exists (select 1 from storage.buckets where id = 'fotos-de-instrutor');

create policy fotos_de_instrutor_ler on storage.objects for select to authenticated
  using (
    bucket_id = 'fotos-de-instrutor'
    and app.pode('instrutores', 'ler')
    and exists (select 1 from public.instrutores i where i.id::text = (storage.foldername(name))[1])
  );

create policy fotos_de_instrutor_escrever on storage.objects for insert to authenticated
  with check (
    bucket_id = 'fotos-de-instrutor'
    and app.pode('instrutores', 'editar')
    and exists (select 1 from public.instrutores i where i.id::text || '/foto' = name)
  );

create policy fotos_de_instrutor_trocar on storage.objects for update to authenticated
  using (
    bucket_id = 'fotos-de-instrutor'
    and app.pode('instrutores', 'editar')
    and exists (select 1 from public.instrutores i where i.id::text || '/foto' = name)
  )
  with check (
    bucket_id = 'fotos-de-instrutor'
    and app.pode('instrutores', 'editar')
    and exists (select 1 from public.instrutores i where i.id::text || '/foto' = name)
  );

create or replace function public.capacidades_do_banco()
returns text[]
language sql immutable set search_path to 'pg_catalog', 'public'
as $$ select array['mesma_disciplina', 'habilitar_na_turma', 'disponibilidade_semanal', 'matriz_editavel',
                   'foto_do_instrutor']; $$;
