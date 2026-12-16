-- =====================================================================================
-- Bloco 30 (spec 046), item 10 — os dois números dos avisos novos, como dado (regra 8).
-- Só acrescenta. Sem eles a tela usa 20 dias e 5 disciplinas, os mesmos valores daqui.
-- =====================================================================================
insert into public.config_parametros (chave, valor, tipo, unidade, descricao, natureza, editavel_por)
select x.chave, x.valor, 'inteiro', x.unidade, x.descricao, 'operacional', 'encarregado_administracao_academica'
  from (values
    ('avisos.antecedencia_dias', '20', 'dias',
     'Spec 046, item 10: a turma ou a disciplina que começa em até este número de dias vai ao topo da página Avisos.'),
    ('instrutores.aviso_disciplinas_a_frente', '5', 'disciplinas',
     'Spec 046, item 10: avisa o instrutor com mais do que este número de disciplinas ainda por terminar, nas turmas em oferta.')
  ) as x (chave, valor, unidade, descricao)
 where not exists (select 1 from public.config_parametros c where c.chave = x.chave and c.status = 'ativo');
