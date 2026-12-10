-- =====================================================================================================
-- Bloco 21 (spec 037) — a palavra «FIM» de volta nos nomes de disciplina (achado TC-018; PEND-035-15)
-- Data local do responsável: 10/12/2026. MIGRATION DE DADO, idempotente; nada é apagado.
--
-- ⚠️ PORTÃO 9.4: muda DADO existente (e, pela RN-DIST-03, o veredito do teto semanal dessas disciplinas).
--    Não vai ao remoto sem o "aprovado" de Bernardo Villas Boas, pelo rito (backup, dry-run só com ela, push,
--    conferência só de leitura).
--
-- A CAUSA, medida em 10/12/2026: a palavra já falta no RETRATO DA PLANILHA DA v2.0
--   (`scripts/etl/dados/bruto/v20/Cad_Disciplinas.csv`, 6 linhas «… DE  DE CURSO.», com dois espaços no lugar
--   de «FIM»; e `Avaliacoes_Planejadas.csv`). O ETL a transporta como está (nenhum passo do ETL nem do código
--   toca o nome — conferido por busca, sem comentário); e o currículo versionado (Bloco 6) COPIOU o defeito para
--   as disciplinas e as avaliações planejadas dos currículos novos criados na tela. Os currículos da DEnsM
--   escrevem «fim de curso» (`20260926024246`, `20261207200144`): é a origem nomeada da correção.
--   O que se vê na tela como «DE DE» é o HTML colapsando os dois espaços.
--
-- O QUE MUDA: só o texto, onde ele ainda está com o defeito — «DE  DE CURSO» → «DE FIM DE CURSO»,
--   «DE  FIM DE CURSO» → «DE FIM DE CURSO» (uma correção parcial feita na tela deixou o espaço duplo) e, nas
--   avaliações planejadas, «de  de Curso» → «de Fim de Curso». Cada linha corrigida vira um evento `corrigido`
--   em `migracao_log` (regra 5), com o valor antes e o depois. Sem a linha (base limpa), abstém-se.
--
-- O EFEITO (RN-DIST-03 (b)): disciplina com «fim de curso» no nome não tem teto semanal — o alerta de teto do
--   lançamento deixa de aparecer para elas. É a regra do documento 04 passando a valer para as disciplinas que
--   ela nomeia; medido em `specs/037-…/antes-depois.md`.
--
-- REVERSÃO: o `valor_antes` de cada evento `MLOG-037-FIM-…` é o texto anterior (`update … set <coluna> = valor_antes
--   where codigo = destino_chave`), e o evento de reversão é um evento novo (regra 5).
-- =====================================================================================================

do $$
declare
  r record;
  v_novo text;
  v_n integer := 0;
  v_seq integer := 0;
begin
  for r in
    select 'disciplinas' as tabela, 'nome_disciplina' as coluna, d.codigo, d.nome_disciplina as valor
      from public.disciplinas d
     where d.nome_disciplina ~ ' DE  (FIM )?DE CURSO'
    union all
    select 'avaliacoes_planejadas', 'nome_disciplina', a.codigo, a.nome_disciplina
      from public.avaliacoes_planejadas a
     where a.nome_disciplina ~ ' de  (Fim )?de Curso'
    union all
    select 'avaliacoes_planejadas', 'descricao_instrumentos', a.codigo, a.descricao_instrumentos
      from public.avaliacoes_planejadas a
     where a.descricao_instrumentos ~ ' de  (Fim )?de Curso'
    order by 1, 2, 3
  loop
    v_novo := regexp_replace(regexp_replace(r.valor, ' DE  (FIM )?DE CURSO', ' DE FIM DE CURSO', 'g'),
                             ' de  (Fim )?de Curso', ' de Fim de Curso', 'g');
    execute format('update public.%I set %I = $1 where codigo = $2 and %I = $3', r.tabela, r.coluna, r.coluna)
      using v_novo, r.codigo, r.valor;
    v_seq := v_seq + 1;
    insert into public.migracao_log (codigo, origem_tabela, origem_chave, destino_tabela, destino_chave,
                                     acao, regra_aplicada, valor_antes, valor_depois, observacao)
    values ('MLOG-037-FIM-' || to_char(now(), 'YYYYMMDDHH24MISS') || '-' || lpad(v_seq::text, 3, '0'),
            r.tabela || '.' || r.coluna, r.codigo, r.tabela, r.codigo, 'corrigido'::public.acao_migracao,
            'TC-018 (spec 037) · PEND-035-15', r.valor, v_novo,
            'A palavra «FIM» faltava desde a planilha da v2.0; origem da correção: currículos da DEnsM. '
            || 'Ordem de Bernardo Villas Boas, 10/12/2026.');
    v_n := v_n + 1;
  end loop;
  raise notice 'TC-018: % texto(s) corrigido(s).', v_n;
end $$;
