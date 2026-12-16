-- =====================================================================================================
-- Bloco 28 (spec 044), item 14 — preferências e restrições por dia e turno. SÓ ACRESCENTA
-- Data local do responsável: 16/12/2026.
--
-- Uma coluna em `instrutores`. `{"segunda_manha": "preferencia", "terca_tarde": "nunca"}`; a célula ausente é indiferente, e o
-- objeto vazio é quem não disse nada. A coluna de texto `preferencia` fica como está.
--
-- ⚠️ A conferência é expressão, e não função em `app`: o `service_role` não tem uso desse schema, e todo cadastro por ele seria
--    recusado.
-- =====================================================================================================
alter table public.instrutores
  add column disponibilidade_semanal jsonb not null default '{}'
  constraint instrutores_disponibilidade_semanal_valida check (
    jsonb_typeof(disponibilidade_semanal) = 'object'
    and disponibilidade_semanal - array['segunda_manha', 'segunda_tarde', 'terca_manha', 'terca_tarde', 'quarta_manha',
                                        'quarta_tarde', 'quinta_manha', 'quinta_tarde', 'sexta_manha', 'sexta_tarde'] = '{}'
    and not jsonb_path_exists(
      disponibilidade_semanal,
      -- `is unknown` recusa o que não é texto: número, lista e objeto não se comparam.
      'strict $.* ? (!(@ == "preferencia" || @ == "nunca") || (@ == "preferencia" || @ == "nunca") is unknown)')
  );

comment on column public.instrutores.disponibilidade_semanal is
  'Spec 044, item 14: preferência ou «nunca» por dia e turno. Célula ausente = indiferente. O texto livre continua em `preferencia`.';

-- `authenticated` lê e grava `instrutores` por coluna (o recorte do dado pessoal): sem isto a coluna seria invisível à tela.
grant select (disponibilidade_semanal), insert (disponibilidade_semanal), update (disponibilidade_semanal)
   on public.instrutores to authenticated;

create or replace function public.capacidades_do_banco()
returns text[]
language sql immutable set search_path to 'pg_catalog', 'public'
as $$ select array['mesma_disciplina', 'habilitar_na_turma', 'disponibilidade_semanal']; $$;
