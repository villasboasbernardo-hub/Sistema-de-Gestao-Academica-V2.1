-- =====================================================================================================
-- Bloco 28 (spec 044), itens 8 e 17 — SÓ ACRESCENTA
-- Data local do responsável: 16/12/2026.
--
-- A regra que diz quando duas disciplinas do MESMO curso são a mesma, com grafia diferente. É a regra de
-- `lib/dominio/habilitacao-por-curso.ts`: os mesmos casos rodam nos dois (`supabase/tests/163_mesma_disciplina.sql`, lido
-- também por `tests/unidade/mesma-disciplina.test.ts`). Mudou aqui, muda lá.
--
-- ⚠️ `linhagem_id` NÃO entra: no C-Ap-FR ela junta disciplinas diferentes.
-- Desenho, efeito e reversão: `specs/044-…/banco.md` §3.
-- =====================================================================================================

-- ── 1. o nome pronto para comparar; nunca é mostrado ──
create function app.chave_da_disciplina(p_nome text)
returns text
language sql immutable parallel safe set search_path to 'pg_catalog', 'public'
as $$
  with limpo as (
    select btrim(regexp_replace(
             lower(extensions.unaccent('extensions.unaccent'::regdictionary, translate(coalesce(p_nome, ''), 'ºª°', ''))),
             '[^a-z0-9]+', ' ', 'g')) as texto
  ), palavras as (
    select p.n, e.m, e.palavra
      from limpo, string_to_table(limpo.texto, ' ') with ordinality as p(palavra, n),
           lateral string_to_table(
             case p.palavra
               when 'tfm' then 'treinamento fisico militar'
               when 'info' then 'informatica'
               when 'aux' then 'auxilio'
               when 'nav' then 'navegacao'
               when 'equip' then 'equipamento'
               when 'hidro' then 'hidrografico'
               when 'adm' then 'administracao'
               when 'ferra' then 'ferramenta'
               when 'i' then '1' when 'ii' then '2' when 'iii' then '3' when 'iv' then '4' when 'v' then '5'
               when 'vi' then '6' when 'vii' then '7' when 'viii' then '8' when 'ix' then '9' when 'x' then '10'
               else p.palavra
             end, ' ') with ordinality as e(palavra, m)
     -- A letra que fecha o nome não é artigo: «MÓDULO A» não é «MÓDULO».
     where p.n = cardinality(string_to_array(limpo.texto, ' '))
        or p.palavra not in ('a', 'as', 'o', 'os', 'de', 'da', 'do', 'das', 'dos', 'ao', 'aos', 'em', 'na', 'no', 'nas', 'nos')
  )
  select coalesce(
    (select string_agg(
              -- O singular: só para comparar, e igual nos dois lados.
              case
                when palavra !~ '^[a-z]{4,}$' then palavra
                when palavra ~ '(oes|aes)$' then left(palavra, -3) || 'ao'
                when palavra ~ '(ais|eis|ois|uis)$' then left(palavra, -2) || 'l'
                when palavra ~ 'ns$' then left(palavra, -2) || 'm'
                when palavra ~ '^.{4,}(res|zes)$' then left(palavra, -2)
                when palavra ~ '[^s]s$' then left(palavra, -1)
                else palavra
              end, ' ' order by n, m)
       from palavras),
    (select texto from limpo));
$$;
comment on function app.chave_da_disciplina(text) is
  'O nome da disciplina pronto para comparar: sem acento, pontuação, artigo, plural e abreviação conhecida. Número e '
  'algarismo romano contam (spec 044, itens 8 e 17). Par de chaveDoNome em lib/dominio/habilitacao-por-curso.ts.';

-- ── 2. duas chaves que diferem por UM erro de digitação, numa palavra só e comprida ──
create function app.grafia_parecida(p_a text, p_b text)
returns boolean
language plpgsql immutable parallel safe set search_path to 'pg_catalog', 'public'
as $$
declare
  a text[] := string_to_array(p_a, ' ');
  b text[] := string_to_array(p_b, ' ');
  x text;
  y text;
  i integer := 0;
begin
  if p_a is null or p_b is null or cardinality(a) <> cardinality(b) then
    return false;
  end if;
  if p_a = p_b then
    return true;
  end if;
  for k in 1 .. cardinality(a) loop
    if a[k] <> b[k] then
      if x is not null then
        return false;
      end if;
      x := a[k];
      y := b[k];
    end if;
  end loop;
  if x !~ '^[a-z]{7,}$' or y !~ '^[a-z]{7,}$' then
    return false;
  end if;
  while i < least(length(x), length(y)) and substr(x, i + 1, 1) = substr(y, i + 1, 1) loop
    i := i + 1;
  end loop;
  -- A partir da primeira letra diferente: trocada, sobrando, faltando, ou duas invertidas.
  return substr(x, i + 2) = substr(y, i + 2)
      or substr(x, i + 2) = substr(y, i + 1)
      or substr(x, i + 1) = substr(y, i + 2)
      or (substr(x, i + 1, 1) = substr(y, i + 2, 1) and substr(x, i + 2, 1) = substr(y, i + 1, 1)
          and substr(x, i + 3) = substr(y, i + 3));
end;
$$;

-- ── 3. as versões da mesma disciplina no curso, ela inclusive ──
create function app.versoes_da_disciplina(p_disciplina_id uuid)
returns setof uuid
language sql stable security definer set search_path to 'pg_catalog', 'public'
as $$
  -- ⚠️ A grafia parecida só junta nomes que NUNCA estão juntos num currículo: dois nomes do mesmo currículo são duas
  --    disciplinas, por mais parecidos que sejam.
  with recursive do_curso as materialized (
    select d.id, d.curriculo_id, app.chave_da_disciplina(d.nome_disciplina) as chave
      from public.disciplinas d
     where d.curso_id = (select curso_id from public.disciplinas where id = p_disciplina_id)
       and (d.status = 'ativo' or d.id = p_disciplina_id)
  ), chaves as (
    select distinct chave from do_curso
  ), iguais as (
    select chave from do_curso where id = p_disciplina_id
    union
    select c.chave
      from iguais i
      join chaves c on app.grafia_parecida(i.chave, c.chave)
     where not exists (select 1 from do_curso x join do_curso y on y.curriculo_id = x.curriculo_id
                        where x.chave = i.chave and y.chave = c.chave and x.chave <> y.chave)
  )
  select d.id from do_curso d where d.chave in (select chave from iguais);
$$;

-- ── 4. o que este banco já tem: a tela pergunta aqui antes de oferecer o que depende de migration (RN-DEG-01) ──
create function public.capacidades_do_banco()
returns text[]
language sql immutable set search_path to 'pg_catalog', 'public'
as $$ select array['mesma_disciplina']; $$;
comment on function public.capacidades_do_banco() is
  'Cada migration que liga uma tela nova recria esta função com o nome dela. Lida por lib/banco/capacidades.ts.';

revoke all on function app.chave_da_disciplina(text), app.grafia_parecida(text, text), app.versoes_da_disciplina(uuid),
  public.capacidades_do_banco() from public, anon;
grant execute on function public.capacidades_do_banco() to authenticated;
