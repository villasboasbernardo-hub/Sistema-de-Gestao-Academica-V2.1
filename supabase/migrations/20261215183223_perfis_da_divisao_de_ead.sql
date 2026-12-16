-- =====================================================================================================
-- Bloco 25 (spec 041) — os dois perfis da Divisão de Ensino a Distância
-- Data local do responsável: 15/12/2026. Migration 1 de 2.
--
-- O QUE  : dois valores novos no enum `perfil_usuario`. SÓ isto: valor acrescentado por `alter type … add value`
--          não pode ser usado na transação que o cria, então a matriz, o alcance e as policies estão na migration
--          seguinte (`…_escopo_ead_e_semipresencial.sql`).
-- REVERSÃO: o PostgreSQL não remove valor de enum. Sem conta com o perfil, o valor é inerte; desfazer é a reversão
--          da migration 2 (que apaga as linhas da matriz) e deixar os dois valores sem uso.
-- =====================================================================================================

alter type public.perfil_usuario add value if not exists 'encarregado_ensino_a_distancia';
alter type public.perfil_usuario add value if not exists 'operador_ensino_a_distancia';
