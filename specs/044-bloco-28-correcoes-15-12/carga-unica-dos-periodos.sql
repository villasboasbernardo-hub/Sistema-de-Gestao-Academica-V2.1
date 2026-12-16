-- =====================================================================================================
-- Spec 044, item 3 — PROPOSTA de carga única: o período da página da turma passa a ser o das semanas do cronograma.
--
-- ⚠️ NÃO É MIGRATION E NÃO FOI APLICADA. Espera a decisão de Bernardo Villas Boas (`banco.md` §4), bloco a bloco.
-- ⚠️ Os valores são os que `periodosADivergir` calculou sobre a leitura do remoto de 16/12/2026. Cada linha só muda se o
--    período ainda for o daquela leitura: o que alguém tiver acertado depois fica como está.
-- Reversão: trocar `de_*` por `para_*` na mesma lista (`origem_periodo` volta a 'herdado_grade' ou 'manual', pelo backup).
-- =====================================================================================================
begin;

-- BLOCO A · CAHO 2026, a única turma em andamento: 17 linhas.
with proposta (codigo, de_inicio, de_termino, para_inicio, para_termino) as (values
  ('TDI-000003', date '2026-02-09', date '2026-03-13', date '2026-01-05', date '2026-02-20'),
  ('TDI-000004', date '2026-04-13', date '2026-07-10', date '2026-04-13', date '2026-07-24'),
  ('TDI-000005', date '2026-01-05', date '2026-02-27', date '2026-01-05', date '2026-02-20'),
  ('TDI-000006', date '2026-02-02', date '2026-09-25', date '2026-01-26', date '2026-06-26'),
  ('TDI-000007', date '2026-03-09', date '2026-06-19', date '2026-03-03', date '2026-06-12'),
  ('TDI-000008', date '2026-03-09', date '2026-06-19', date '2026-02-10', date '2026-07-03'),
  ('TDI-000009', date '2026-01-12', date '2026-03-27', date '2026-01-12', date '2026-03-06'),
  ('TDI-000010', date '2026-08-17', date '2026-09-25', date '2026-08-31', date '2026-10-23'),
  ('TDI-000011', date '2026-01-26', date '2026-03-27', date '2026-01-19', date '2026-03-20'),
  ('TDI-000012', date '2026-07-06', date '2026-10-02', date '2026-07-06', date '2026-09-25'),
  ('TDI-000015', date '2026-03-02', date '2026-04-17', date '2026-02-10', date '2026-04-03'),
  ('TDI-000016', date '2026-03-23', date '2026-05-15', date '2026-03-09', date '2026-05-08'),
  ('TDI-000017', date '2026-05-18', date '2026-07-10', date '2026-04-22', date '2026-06-19'),
  ('TDI-000018', date '2026-05-11', date '2026-10-16', date '2026-04-27', date '2026-10-30'),
  ('TDI-000019', date '2026-07-06', date '2026-09-04', date '2026-06-08', date '2026-08-28'),
  ('TDI-000021', date '2026-01-05', date '2026-08-31', date '2026-01-05', date '2026-10-23'),
  ('TDI-000022', date '2026-01-05', date '2026-11-06', date '2026-01-19', date '2026-10-23')
)
update public.turma_disciplina td
   set previsao_inicio = p.para_inicio, previsao_termino = p.para_termino, origem_periodo = 'manual'
  from proposta p
 where td.codigo = p.codigo and td.status = 'ativo'
   and td.previsao_inicio = p.de_inicio and td.previsao_termino = p.de_termino;

-- BLOCO B · C-Ap-FR 2026 e C-Espc-FR 2026, concluídas e não arquivadas: 28 linhas.
with proposta (codigo, de_inicio, de_termino, para_inicio, para_termino) as (values
  ('TDI-000069', date '2026-01-12', date '2026-03-20', date '2026-07-06', date '2026-10-16'),
  ('TDI-000070', date '2026-03-16', date '2026-06-19', date '2026-03-16', date '2026-06-12'),
  ('TDI-000071', date '2026-05-18', date '2026-11-06', date '2026-04-27', date '2026-10-09'),
  ('TDI-000072', date '2026-04-13', date '2026-09-25', date '2026-04-07', date '2026-09-25'),
  ('TDI-000073', date '2026-06-08', date '2026-09-11', date '2026-06-08', date '2026-10-09'),
  ('TDI-000074', date '2026-03-16', date '2026-08-21', date '2026-03-16', date '2026-08-14'),
  ('TDI-000075', date '2026-02-02', date '2026-03-20', date '2026-01-26', date '2026-03-13'),
  ('TDI-000076', date '2026-01-12', date '2026-05-08', date '2026-01-12', date '2026-04-10'),
  ('TDI-000077', date '2026-01-12', date '2026-06-05', date '2026-01-12', date '2026-05-29'),
  ('TDI-000078', date '2026-03-09', date '2026-04-10', date '2026-02-23', date '2026-04-03'),
  ('TDI-000079', date '2026-01-12', date '2026-03-13', date '2026-01-12', date '2026-03-06'),
  ('TDI-000080', date '2026-09-14', date '2026-11-06', date '2026-10-13', date '2026-11-06'),
  ('TDI-000081', date '2026-05-04', date '2026-07-31', date '2026-04-13', date '2026-07-24'),
  ('TDI-000082', date '2026-06-01', date '2026-11-06', date '2026-06-01', date '2026-10-16'),
  ('TDI-000083', date '2026-03-09', date '2026-05-15', date '2026-02-23', date '2026-05-01'),
  ('TDI-000084', date '2026-02-02', date '2026-04-10', date '2026-01-19', date '2026-03-20'),
  ('TDI-000042', date '2026-06-06', date '2026-10-09', date '2026-04-22', date '2026-08-21'),
  ('TDI-000044', date '2026-04-06', date '2026-07-24', date '2026-04-07', date '2026-07-03'),
  ('TDI-000045', date '2026-04-06', date '2026-08-21', date '2026-04-07', date '2026-07-10'),
  ('TDI-000046', date '2026-07-13', date '2026-11-06', date '2026-07-06', date '2026-10-30'),
  ('TDI-000047', date '2026-06-08', date '2026-11-06', date '2026-06-15', date '2026-10-30'),
  ('TDI-000048', date '2026-04-06', date '2026-10-23', date '2026-04-07', date '2026-09-04'),
  ('TDI-000049', date '2026-04-06', date '2026-08-28', date '2026-04-27', date '2026-07-03'),
  ('TDI-000050', date '2026-04-06', date '2026-11-06', date '2026-04-07', date '2026-08-14'),
  ('TDI-000051', date '2026-07-13', date '2026-11-06', date '2026-07-06', date '2026-10-16'),
  ('TDI-000052', date '2026-07-13', date '2026-09-25', date '2026-07-13', date '2026-10-09'),
  ('TDI-000053', date '2026-09-14', date '2026-11-06', date '2026-09-21', date '2026-12-04'),
  ('TDI-000043', date '2026-04-07', date '2026-10-23', date '2026-06-08', date '2026-10-30')
)
update public.turma_disciplina td
   set previsao_inicio = p.para_inicio, previsao_termino = p.para_termino, origem_periodo = 'manual'
  from proposta p
 where td.codigo = p.codigo and td.status = 'ativo'
   and td.previsao_inicio = p.de_inicio and td.previsao_termino = p.de_termino;

commit;
