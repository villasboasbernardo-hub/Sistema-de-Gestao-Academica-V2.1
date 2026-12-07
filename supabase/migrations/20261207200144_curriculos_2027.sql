-- =================================================================================
-- Spec 034 · Bloco 19 — OS CURRÍCULOS DE 2027 do C-Ap-HN, do C-Ap-FR e do CAHO (migration de DADO)
-- Data local: 07/12/2026 (o carimbo do nome é UTC; não renomear).
--
-- ⚠️ GERADA, NÃO ESCRITA À MÃO. Refaça com:
--      python -X utf8 -m scripts.etl.gerar_carga_de_curriculos_novos > supabase/migrations/20261207200144_curriculos_2027.sql
--    A entrada são os CSV de `scripts/etl/dados/curriculos_novos/`, revisados no passo 2 e aprovados por Bernardo
--    Villas Boas em 07/12/2026 (D-1 a D-11, `specs/034-bloco-19-curriculos-2027/passo-2-pareamento.md`).
--
-- O QUE FAZ, por curso: o currículo N+1 com vigência 01/01/2027 (FUTURO até lá — RC-2, RC-3), copiado do vigente
-- na véspera (`copiada_de`) e com o conteúdo do DOCUMENTO OFICIAL: disciplinas (código, nome e CH do documento,
-- linhagem da antiga quando é a mesma disciplina), UEs (só o CAHO), avaliações do currículo lidas sem dúvida,
-- limites de AEC/TR/TAD, AEC previstas (palestras dos anexos e visitas nomeadas) e as habilitações de instrutor
-- das disciplinas de mesma linhagem.
--   C-Ap-HN  18 disciplinas (1145 TA) · 0 UEs · 25 avaliações · 3 limites · 4 AEC previstas
--   C-Ap-FR  9 disciplinas (535 TA) · 0 UEs · 14 avaliações · 3 limites · 4 AEC previstas
--   CAHO     21 disciplinas (1668 TA) · 131 UEs · 39 avaliações · 2 limites · 10 AEC previstas
--   32 avaliações com dúvida ficam FORA (D-7): `scripts/etl/dados/curriculos_novos/avaliacoes_em_duvida.csv`.
--
-- ⚠️ SÓ ACRESCENTA (regra 9.4, emenda de 19/10/2026): nenhuma linha existente muda. O currículo atual, as turmas
--    (inclusive as de 2027) e os C-Espc ficam intactos — a troca de currículo das turmas é de Bernardo, pela tela.
-- ⚠️ ABSTÉM-SE numa base sem os três cursos (o `db reset`); no LOCAL quem aplica é a ETAPA 6d do ETL, com ESTE
--    arquivo, depois das outras cargas — com dois currículos ativos, `app.versao_unica_do_curso` exige `curriculo_id`
--    em toda linha nova, e as cargas antigas inserem sem ele.
-- ⚠️ IDEMPOTENTE: o curso que já tem o currículo desta carga (`origem_migracao_v1`) é pulado. RECUSA o curso que já
--    tenha OUTRO currículo ativo de 01/01/2027 em diante (RC-2: no máximo um futuro).
-- ⚠️ A LINHAGEM ANTIGA É ACHADA PELA CHAVE NATURAL (ver o gerador); a que não achar abre linhagem nova e é CONTADA
--    no aviso — no remoto a conferência exige zero.
-- ⚠️ Nada aqui lê o relógio do servidor (D20): a vigência e a véspera são datas fixas.
--
-- REVERSÃO (provada numa base descartável antes do remoto; enquanto nenhuma turma seguir os currículos novos):
--   delete das linhas com origem_migracao_v1 = '20261207200144_curriculos_2027.sql' em instrutor_disciplina, aec_previstas_curriculo,
--   avaliacoes_curriculo, limites_curriculo, unidades_ensino, disciplinas e curriculos, nessa ordem. O evento de
--   `migracao_log` NÃO é apagado (regra 5). Roteiro executável: `specs/034-bloco-19-curriculos-2027/reversao.sql`.
-- =================================================================================

do $carga$
declare
  v_arquivo  constant text := '20261207200144_curriculos_2027.sql';
  v_vigencia constant date := '2027-01-01';
  v_vespera  constant date := '2026-12-31';
  r          record;
  v_curso    uuid;
  v_atual    uuid;
  v_novo     uuid;
  v_versao   smallint;
  v_n        integer;
  v_soma     integer;
  v_sem_par  text;
  v_novas_ue integer;
  v_novas_av integer;
  v_novas_aec integer;
begin
  if (select count(*) from public.cursos where codigo in ('C-Ap-HN', 'C-Ap-FR', 'CAHO')) = 0 then
    raise notice 'currículos de 2027 (Bloco 19): base sem os cursos, a carga não se aplica aqui (db reset). No local ela vem pela ETAPA 6d do ETL.';
    return;
  end if;

  create temporary table _cur (curso text, descricao text, proposito text, semanas numeric, dias integer,
                               modelo text) on commit drop;
  insert into _cur values
    ('C-Ap-HN', 'Currículo de 2027 — Of nº 11-12/2026, do CIAARA, anexo A (Bloco 19).', 'Atualizar e ampliar o conhecimento de Praças especialistas para o exercício da supervisão e execução de tarefas técnicas e levantamentos hidrográficos e oceanográficos de interesse da MB, de acordo com as competências previstas para o SG- HN no perfil profissional do Referencial de Competências (RC)', 31::numeric, 155::integer, 'competencias'),
    ('C-Ap-FR', 'Currículo de 2027 — Of nº 11-12/2026, do CIAARA, anexo B (Bloco 19).', 'Atualizar e ampliar o conhecimento de Praças especialistas para o exercício da supervisão e execução de tarefas técnico-profissionais de Faroleiro Aperfeiçoado, de acordo com as competências previstas para o SG-FR no perfil profissional do Referencial de Competências (RC)', 16::numeric, 80::integer, 'competencias'),
    ('CAHO', 'Currículo de 2027 — Anexo A (ODT), sem número de ofício no documento (Bloco 19).', 'Habilitar oficiais, por meio da atualização e ampliação, para a realização do planejamento, da direção e da execução das atividades técnicas de responsabilidade da Diretoria de Hidrografia e Navegação (DHN)', 50::numeric, null::integer, 'unidades_de_ensino');

  create temporary table _disc (curso text, ordem integer, cod text, nome text, ch integer, cod_antigo text)
    on commit drop;
  insert into _disc values
    ('C-Ap-HN', 1, 'HN-2701-0338', 'MATEMÁTICA E FÍSICA APLICADAS À HIDROGRAFIA', 114, 'I'),
    ('C-Ap-HN', 2, 'HN-2702-0315', 'INFORMÁTICA APLICADA À HIDROGRAFIA', 45, 'II'),
    ('C-Ap-HN', 3, 'HN-2703-0214', 'INGLÊS TÉCNICO', 28, 'III'),
    ('C-Ap-HN', 4, 'HN-2704-0511', 'METEOROLOGIA', 55, 'IV'),
    ('C-Ap-HN', 5, 'HN-2705-0710', 'NAVEGAÇÃO', 70, 'V'),
    ('C-Ap-HN', 6, 'HN-2706-0310', 'HIDROGRAFIA E NAVEGAÇÃO - ASPECTOS LEGAIS', 30, 'VI'),
    ('C-Ap-HN', 7, 'HN-2107-0510', 'NAVEGAÇÃO ASTRONÔMICA', 50, 'VII'),
    ('C-Ap-HN', 8, 'HN-2708-0319', 'CARTOGRAFIA', 57, 'VIII'),
    ('C-Ap-HN', 9, 'HN-2709-0231', 'GEODÉSIA', 62, 'IX'),
    ('C-Ap-HN', 10, 'HN-2710-0229', 'MARÉS', 58, 'X'),
    ('C-Ap-HN', 11, 'HN-2711-0271', 'HIDROGRAFIA', 142, 'XI'),
    ('C-Ap-HN', 12, 'HN-2712-0211', 'GERENCIAMENTO DE DADOS HIDROGRÁFICOS', 22, 'XII'),
    ('C-Ap-HN', 13, 'HN-2713-0710', 'OCEANOGRAFIA', 70, 'XIII'),
    ('C-Ap-HN', 14, 'HN-2714-0810', 'TOPOGRAFIA', 80, 'XIV'),
    ('C-Ap-HN', 15, 'HN-2715-0217', 'SENSORIAMENTO REMOTO', 34, 'XV'),
    ('C-Ap-HN', 16, 'HN-2716-0214', 'ACÚSTICA SUBMARINA', 28, 'XVI'),
    ('C-Ap-HN', 17, 'HN-2717-0410', 'TREINAMENTO FÍSICO MILITAR', 40, 'XVII'),
    ('C-Ap-HN', 18, 'HN-2718-1610', 'LEVANTAMENTO HIDROGRÁFICO DE FIM DE CURSO', 160, 'XVIII'),
    ('C-Ap-FR', 1, 'FR-2705-0610', 'AQUISIÇÃO DE EQUIPAMENTOS E SOBRESSALENTES DE AUXÍLIOS À NAVEGAÇÃO', 60, null),
    ('C-Ap-FR', 2, 'FR-2701-1210', 'REDES ELÉTRICAS ORIUNDAS DE DIVERSAS FONTES', 120, null),
    ('C-Ap-FR', 3, 'FR-2702-0325', 'PROJETOS DE AUXÍLIOS À NAVEGAÇÃO', 75, 'IV'),
    ('C-Ap-FR', 4, 'FR-2703-0310', 'INGLÊS TÉCNICO', 30, 'VII'),
    ('C-Ap-FR', 5, 'FR-2704-0310', 'OBSERVAÇÃO METEOROLÓGICA', 30, null),
    ('C-Ap-FR', 6, 'FR-2708-0310', 'EQUIPAMENTO E SISTEMAS ELETRÔNICOS DE AUXÍLIO À NAVEGAÇÃO', 30, 'XII'),
    ('C-Ap-FR', 7, 'FR-2706-0411', 'MANOBRAS COM EMBARCAÇÕES MIÚDAS', 44, null),
    ('C-Ap-FR', 8, 'FR-2707-0510', 'TREINAMENTO FÍSICO MILITAR', 50, 'X'),
    ('C-Ap-FR', 9, 'FR-2709-0332', 'PRÁTICA DE FIM DE CURSO EM MANUTENÇÃO DE AUXÍLIOS À NAVEGAÇÃO', 96, 'XIII'),
    ('CAHO', 1, 'I', 'INFORMÁTICA APLICADA À HIDROGRAFIA', 45, 'I'),
    ('CAHO', 2, 'II', 'OCEANOGRAFIA', 87, 'II'),
    ('CAHO', 3, 'III', 'ESTATÍSTICA', 39, 'III'),
    ('CAHO', 4, 'IV', 'TOPOGRAFIA', 140, 'IV'),
    ('CAHO', 5, 'V', 'METEOROLOGIA', 78, 'V'),
    ('CAHO', 6, 'VI', 'GEODÉSIA', 99, 'VI'),
    ('CAHO', 7, 'VII', 'GEOLOGIA E GEOFÍSICA MARINHA', 40, 'VII'),
    ('CAHO', 8, 'VIII', 'AUXÍLIOS À NAVEGAÇÃO', 30, 'VIII'),
    ('CAHO', 9, 'IX', 'CARTOGRAFIA', 41, 'IX'),
    ('CAHO', 10, 'X', 'MARÉS', 86, 'X'),
    ('CAHO', 11, 'XI', 'NAVEGAÇÃO - SISTEMAS E NORMAS', 49, 'XI'),
    ('CAHO', 12, 'XII', 'AGULHAS NÁUTICAS', 32, 'XII'),
    ('CAHO', 13, 'XIII', 'ACÚSTICA SUBMARINA', 47, 'XIII'),
    ('CAHO', 14, 'XIV', 'SENSORIAMENTO REMOTO, AEROFOTOGRAMETRIA e LiDAR', 60, 'XIV'),
    ('CAHO', 15, 'XV', 'GERENCIAMENTO DE DADOS HIDROGRÁFICOS', 35, 'XV'),
    ('CAHO', 16, 'XVI', 'HIDROGRAFIA', 255, 'XVI'),
    ('CAHO', 17, 'XVII', 'TEORIA DOS ERROS', 60, 'XVII'),
    ('CAHO', 18, 'XVIII', 'LEVANTAMENTO HIDROCEANOGRÁFICO DE FIM DE CURSO', 200, 'XVIII'),
    ('CAHO', 19, 'XIX', 'TREINAMENTO FÍSICO MILITAR', 70, 'XIX'),
    ('CAHO', 20, 'XX', 'METODOLOGIA DA PESQUISA', 119, 'XX'),
    ('CAHO', 21, 'MATFIS', 'NIVELAMENTO DE MATEMÁTICA E FÍSICA', 56, 'MATFIS');

  create temporary table _ue (cod text, numero smallint, topico text, ch integer, cod_antigo text,
                              numero_antigo smallint, fundamento text) on commit drop;
  insert into _ue values
    ('I', 1, 'SISTEMAS COMPUTACIONAIS', 6, 'I', 1::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('I', 2, 'REDES', 4, 'I', null::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('I', 3, 'EDITOR DE TEXTO, PLANILHA E APLICATIVO GRÁFICO', 7, 'I', 2::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('I', 4, 'BANCO DE DADOS', 6, 'I', null::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('I', 5, 'SISTEMAS ESPECIALISTAS', 6, 'I', null::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('I', 6, 'PROGRAMAÇÃO', 16, 'I', 4::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('II', 1, 'PROPRIEDADES DA ÁGUA DO MAR', 13, 'II', 1::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('II', 2, 'O CAMPO DE DENSIDADE', 4, 'II', 2::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('II', 3, 'CAMPO DE GRAVIDADE NO MAR', 3, 'II', 3::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('II', 4, 'O CAMPO DE PRESSÃO', 2, 'II', 4::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('II', 5, 'A EQUAÇÃO DO MOVIMENTO', 5, 'II', 5::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('II', 6, 'O MOVIMENTO GEOSTRÓFICO', 3, 'II', 6::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('II', 7, 'CORRENTES PRODUZIDAS PELO VENTO', 5, 'II', 7::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('II', 8, 'CIRCULAÇÃO GERAL DOS OCEANOS', 10, 'II', 8::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('II', 9, 'ONDAS', 10, 'II', 9::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('II', 10, 'PLANEJAMENTO E EXECUÇÃO DE LEVANTAMENTO OCEANOGRÁFICO', 32, 'II', 10::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('III', 1, 'INTRODUÇÃO À ANÁLISE ESTATÍSTICA', 4, 'III', 1::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('III', 2, 'INTRODUÇÃO À TEORIA DAS PROBABILIDADES', 3, 'III', 2::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('III', 3, 'VARIÁVEIS ALEATÓRIAS', 3, 'III', 3::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('III', 4, 'DISTRIBUIÇÕES DE PROBABILIDADE', 5, 'III', 4::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('III', 5, 'FUNÇÕES DE VARIÁVEIS ALEATÓRIAS', 5, 'III', 5::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('III', 6, 'AMOSTRAGEM ESTATÍSTICA', 5, 'III', 6::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('III', 7, 'ESTIMAÇÃO DE PARÂMETROS', 3, 'III', 7::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('III', 8, 'TESTE DE HIPÓTESES', 3, 'III', 8::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('III', 9, 'AJUSTE DE CURVAS, REGRESSÃO E CORRELAÇÃO', 8, 'III', 9::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('IV', 1, 'CONCEITOS INTRODUTÓRIOS', 4, 'IV', 1::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('IV', 2, 'MEDIÇÃO DE ÂNGULOS', 20, 'IV', 2::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('IV', 3, 'MEDIÇÃO DE DISTÂNCIAS', 16, 'IV', 3::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('IV', 4, 'NIVELAMENTO', 16, 'IV', 4::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('IV', 5, 'POSICIONAMENTO TOPOGRÁFICO', 44, 'IV', 5::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('IV', 6, 'LEVANTAMENTO TOPOGRÁFICO', 40, 'IV', 6::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('V', 1, 'FUNDAMENTOS E OBSERVAÇÃO DO TEMPO', 14, 'V', 1::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('V', 2, 'PRESSÃO ATMOSFÉRICA E VENTOS', 14, 'V', 2::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('V', 3, 'VENTOS E A CIRCULAÇÃO GERAL DA ATMOSFERA', 12, 'V', 3::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('V', 4, 'PREVISÃO DO TEMPO: SISTEMAS ATMOSFÉRICOS', 12, 'V', 4::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('V', 5, 'PREVISÃO DO TEMPO: TÉCNICAS DE PREVISÃO', 14, 'V', 5::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('V', 6, 'METEOROLOGIA APLICADA NA MB', 12, 'V', 6::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('VI', 1, 'INTRODUÇÃO À GEODÉSIA E SISTEMAS DE COORDENADAS', 19, 'VI', null::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('VI', 2, 'GEODÉSIA GEOMÉTRICA', 18, 'VI', 2::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('VI', 3, 'GEODÉSIA FÍSICA', 12, 'VI', 3::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('VI', 4, 'POSICIONAMENTO GNSS', 50, 'VI', null::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('VII', 1, 'GEOLOGIA', 4, 'VII', 1::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('VII', 2, 'ESTRUTURA DA TERRA', 2, 'VII', 2::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('VII', 3, 'TECTÔNICA DE PLACAS', 4, 'VII', 3::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('VII', 4, 'FISIOGRAFIA DO FUNDO OCEÂNICO', 4, 'VII', 4::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('VII', 5, 'TIPOS DE MARGEM', 4, 'VII', 5::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('VII', 6, 'INTRODUÇÃO GERAL À GEOFÍSICA MARINHA', 1, 'VII', 6::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('VII', 7, 'GRAVIMETRIA OCEÂNICA', 4, 'VII', 7::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('VII', 8, 'MÉTODO MAGNETOMÉTRICO MARINHO', 4, 'VII', 8::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('VII', 9, 'MORFOLOGIA E PROCESSOS LITORÂNEOS', 5, 'VII', 9::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('VII', 10, 'SEDIMENTOLOGIA', 3, 'VII', 10::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('VII', 11, 'MÉTODO SÍSMICO MARINHO', 5, 'VII', 11::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('VIII', 1, 'CONCEITOS INICIAIS', 3, 'VIII', null::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('VIII', 2, 'SINALIZAÇÃO NÁUTICA LUMINOSA NOTURNA E DIURNA', 3, 'VIII', null::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('VIII', 3, 'EQUIPAMENTOS LUMINOSOS', 2, 'VIII', 4::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('VIII', 4, 'SISTEMAS DE BALIZAMENTO ADOTADOS NO BRASIL', 6, 'VIII', null::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('VIII', 5, 'AUXÍLIOS ELETRÔNICOS E VTS', 6, 'VIII', null::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('VIII', 6, 'MANUTENÇÃO E GESTÃO DE AUXÍLIOS À NAVEGAÇÃO', 10, 'VIII', 6::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('IX', 1, 'CONCEITOS INTRODUTÓRIOS', 4, 'IX', 1::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('IX', 2, 'DATUM E COORDENADAS', 7, 'IX', 2::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('IX', 3, 'CONVENÇÕES CARTOGRÁFICAS', 5, 'IX', 3::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('IX', 4, 'PROJEÇÕES CARTOGRÁFICAS', 7, 'IX', 4::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('IX', 5, 'PROJEÇÃO DE MERCATOR', 6, 'IX', 5::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('IX', 6, 'PROJEÇÕES TRANSVERSAIS DE MERCATOR', 12, 'IX', 6::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('X', 1, 'O FENÔMENO DA MARÉ', 3, 'X', 1::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('X', 2, 'FORÇAS GERADORAS DE MARÉ', 6, 'X', 2::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('X', 3, 'MARÉ DE EQUILÍBRIO', 9, 'X', 3::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('X', 4, 'MOVIMENTOS DA LUA E DO SOL', 8, 'X', 4::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('X', 5, 'DESENVOLVIMENTO HARMÔNICO DA MARÉ', 6, 'X', 5::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('X', 6, 'ANÁLISES ESPECTRAL E HARMÔNICA DA MARÉ', 14, 'X', 6::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('X', 7, 'MARÉS EM ÁGUAS RASAS', 6, 'X', 7::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('X', 8, 'MÉTODOS DE PREVISÃO DE MARÉS', 6, 'X', 8::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('X', 9, 'CORRENTES DE MARÉ', 6, 'X', 9::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('X', 10, 'ESTAÇÃO MAREGRÁFICA', 8, 'X', 10::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('X', 11, 'REDUÇÃO DE SONDAGENS', 14, 'X', 11::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('XI', 1, 'PUBLICAÇÕES DE AUXÍLIO À NAVEGAÇÃO', 5, 'XI', 1::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('XI', 2, 'LEGISLAÇÃO REFERENTE À SEGURANÇA DA NAVEGAÇÃO', 7, 'XI', 2::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('XI', 3, 'CONVENÇÃO DAS NAÇÕES UNIDAS SOBRE O DIREITO DO MAR (CNDUM)', 4, 'XI', 3::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('XI', 4, 'RESPONSABILIDADE CIVIL DO HIDRÓGRAFO', 6, 'XI', 4::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('XI', 5, 'CARTAS NÁUTICAS, SISTEMAS DE APRESENTAÇÃO DE CARTAS ELETRÔNICAS (ECDIS e ECS)', 10, 'XI', 5::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('XI', 6, 'RIPEAM', 2, 'XI', null::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('XI', 7, 'SISTEMAS DE POSICIONAMENTO E DE MONITORAMENTO MARÍTIMO', 15, 'XI', 6::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('XII', 1, 'INTRODUÇÃO ÀS AGULHAS NÁUTICAS', 2, 'XII', 1::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('XII', 2, 'MAGNETISMO', 2, 'XII', 2::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('XII', 3, 'TEORIA DOS DESVIOS', 3, 'XII', 3::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('XII', 4, 'AGULHAS MAGNÉTICAS', 2, 'XII', 4::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('XII', 5, 'COMPENSAÇÃO DE AGULHAS MAGNÉTICAS', 8, 'XII', 5::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('XII', 6, 'EXECUÇÃO DA COMPENSAÇÃO', 15, 'XII', 6::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('XIII', 1, 'NOÇÕES DE ACÚSTICA', 7, 'XIII', 1::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('XIII', 2, 'FUNDAMENTOS DE ACÚSTICA SUBMARINA', 13, 'XIII', 2::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('XIII', 3, 'INTRODUÇÃO AO PROCESSAMENTO DE SINAIS ACÚSTICOS', 8, 'XIII', 3::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('XIII', 4, 'A EQUAÇÃO SONAR', 4, 'XIII', 4::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('XIII', 5, 'SISTEMAS ACÚSTICOS', 15, 'XIII', 5::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('XIV', 1, 'SENSORIAMENTO REMOTO', 3, 'XIV', 4::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('XIV', 2, 'CONCEITOS BASILARES DE EMPREGO DA AEROFOTOGRAMETRIA', 10, 'XIV', null::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('XIV', 3, 'OPERAÇÕES FOTOGRAMÉTRICAS NOS LH COM AERONAVES TRIPULADAS E DRONES', 5, 'XIV', null::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('XIV', 4, 'SENSORIAMENTO REMOTO EMPREGO DE SENSORES REMOTOS ÓTICOS PASSIVOS E SIG', 18, 'XIV', null::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('XIV', 5, 'EMPREGO DE SENSOR RADAR', 7, 'XIV', null::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('XIV', 6, 'EMPREGO DO SISTEMA LiDAR', 10, 'XIV', null::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('XIV', 7, 'APLICAÇÕES DE DIFERENTES SENSORES REMOTOS EM HIDROGRAFIA', 7, 'XIV', null::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('XV', 1, 'A CARTOGRAFIA NÁUTICA BRASILEIRA', 8, 'XV', 1::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('XV', 2, 'NORMAS DA ORGANIZAÇÃO HIDROGRÁFICA INTERNACIONAL', 6, 'XV', 2::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('XV', 3, 'BANCOS DE DADOS E INFRAESTRUTURAS DE DADOS ESPACIAIS MARINHOS (IDE)', 8, 'XV', 3::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('XV', 4, 'PROCESSO DA CARTOGRAFIA NÁUTICA BASEADO EM BANCOS DE DADOS ESPACIAIS', 13, 'XV', 4::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('XVI', 1, 'INTRODUÇÃO À HIDROGRAFIA', 13, 'XVI', null::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('XVI', 2, 'POSICIONAMENTO HIDROGRÁFICO', 3, 'XVI', null::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('XVI', 3, 'SONDAGEM MONOFEIXE', 8, 'XVI', 4::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('XVI', 4, 'SONDAGEM MULTIFEIXE', 56, 'XVI', 5::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('XVI', 5, 'INSTALAÇÕES DE SENSORES HIDROGRÁFICOS', 16, 'XVI', 6::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('XVI', 6, 'COMUNICAÇÕES, ELETRÔNICA E INFORMÁTICA', 10, 'XVI', 7::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('XVI', 7, 'VARREDURA', 12, 'XVI', 8::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('XVI', 8, 'OUTROS SISTEMAS DE LEVANTAMENTO', 7, 'XVI', 9::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('XVI', 9, 'PLANEJAMENTO DE LINHAS DE SONDAGEM E PRÁTICA EM SIMULADOR', 12, 'XVI', 11::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('XVI', 10, 'PLANEJAMENTO DE LH', 58, 'XVI', 12::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('XVI', 11, 'INSTRUÇÕES TÉCNICAS DA DHN e NORMAM 501', 4, 'XVI', null::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('XVI', 12, 'PRÁTICA HIDROGRÁFICA', 32, 'XVI', null::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('XVI', 13, 'PROCESSAMENTO DE DADOS BATIMÉTRICOS', 24, 'XVI', 16::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('XVII', 1, 'FUNDAMENTOS DA TEORIA DOS ERROS', 11, 'XVII', 1::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('XVII', 2, 'PROPAGAÇÃO DE ERROS', 19, 'XVII', 2::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('XVII', 3, 'QUANTIFICAÇÃO DA INCERTEZA POSICIONAL', 7, 'XVII', 3::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('XVII', 4, 'AJUSTAMENTO TOPO-GEODÉSICO', 23, 'XVII', 4::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('XVIII', 1, 'LEVANTAMENTO HIDROCEANOGRÁFICO DE FIM DE CURSO (LHFC)', 200, 'XVIII', 1::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('XIX', 1, 'CORRIDA', 30, 'XIX', 1::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('XIX', 2, 'NATAÇÃO E PERMANÊNCIA DENTRO D’ÁGUA', 30, 'XIX', 2::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('XIX', 3, 'ABDOMINAL PRANCHA ISOMÉTRICA', 10, 'XIX', null::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('XX', 1, 'TÉCNICAS PARA ELABORAÇÃO DE MONOGRAFIAS', 2, 'XX', 1::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('XX', 2, 'NORMATIZAÇÃO DO TRABALHO CIENTÍFICO', 2, 'XX', 2::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('XX', 3, 'ESTRUTURA DO TRABALHO INDIVIDUAL', 4, 'XX', 3::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('XX', 4, 'PESQUISA, DESENVOLVIMENTO E ORIENTAÇÃO', 111, 'XX', 4::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('MATFIS', 1, 'EMPREGO DOS CONCEITOS DE MATEMÁTICA NA RESOLUÇÃO DE PROBLEMAS PRÁTICOS', 28, 'MATFIS', 1::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026'),
    ('MATFIS', 2, 'EMPREGO DOS CONHECIMENTOS DE FÍSICA NA RESOLUÇÃO DE PROBLEMAS PRÁTICOS', 28, 'MATFIS', 2::smallint, 'Curriculo CAHO — MARINHA DO BRASIL, 2026');

  create temporary table _av (curso text, cod text, ordem integer, instrumento text, numero integer, ue smallint,
                              ues_abordadas text, ta_aplicacao smallint, ta_vista smallint, fonte_arquivo text,
                              fonte_pagina integer, cod_antigo text, instrumento_antigo text,
                              numero_antigo smallint) on commit drop;
  insert into _av values
    ('C-Ap-HN', 'HN-2701-0338', 1, 'PM', 1, null::smallint, 'indicadores 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.21, 1.22 e 1.23', 3::smallint, 1::smallint, '19 - ANEXO - ANX-A-OF-11-12-2026-CURRÍCULO-C-AP-HN.PDF', 25, 'I', 'PM', 1::smallint),
    ('C-Ap-HN', 'HN-2701-0338', 2, 'PM', 2, null::smallint, 'indicadores 1.8', 3::smallint, 1::smallint, '19 - ANEXO - ANX-A-OF-11-12-2026-CURRÍCULO-C-AP-HN.PDF', 25, 'I', 'PM', 2::smallint),
    ('C-Ap-HN', 'HN-2701-0338', 3, 'PM', 3, null::smallint, 'indicadores 1.14 e 1.15', 2::smallint, 1::smallint, '19 - ANEXO - ANX-A-OF-11-12-2026-CURRÍCULO-C-AP-HN.PDF', 25, 'I', 'PM', 3::smallint),
    ('C-Ap-HN', 'HN-2701-0338', 4, 'PM', 4, null::smallint, 'indicadores 1.16, 1.17 e 1.18', 2::smallint, 1::smallint, '19 - ANEXO - ANX-A-OF-11-12-2026-CURRÍCULO-C-AP-HN.PDF', 25, 'I', 'PM', 4::smallint),
    ('C-Ap-HN', 'HN-2702-0315', 1, 'TI', 1, null::smallint, 'indicadores 1.8, 3.1', 2::smallint, 1::smallint, '19 - ANEXO - ANX-A-OF-11-12-2026-CURRÍCULO-C-AP-HN.PDF', 34, 'II', 'TI', 1::smallint),
    ('C-Ap-HN', 'HN-2702-0315', 2, 'TI', 2, null::smallint, 'indicadores 3.6', 2::smallint, 1::smallint, '19 - ANEXO - ANX-A-OF-11-12-2026-CURRÍCULO-C-AP-HN.PDF', 34, 'II', 'TI', 2::smallint),
    ('C-Ap-HN', 'HN-2703-0214', 1, 'PM', 1, null::smallint, 'indicadores 2.1 a 2.2', 2::smallint, 1::smallint, '19 - ANEXO - ANX-A-OF-11-12-2026-CURRÍCULO-C-AP-HN.PDF', 38, 'III', 'PM', 1::smallint),
    ('C-Ap-HN', 'HN-2703-0214', 2, 'PM', 2, null::smallint, 'indicadores 2.1 a 2.2', 2::smallint, 1::smallint, '19 - ANEXO - ANX-A-OF-11-12-2026-CURRÍCULO-C-AP-HN.PDF', 38, 'III', 'PM', 2::smallint),
    ('C-Ap-HN', 'HN-2704-0511', 1, 'PM', 1, null::smallint, 'indicadores 6.1 a 6.4', 2::smallint, 1::smallint, '19 - ANEXO - ANX-A-OF-11-12-2026-CURRÍCULO-C-AP-HN.PDF', 45, 'IV', 'PM', 1::smallint),
    ('C-Ap-HN', 'HN-2704-0511', 2, 'PM', 2, null::smallint, 'indicadores 6.5 a 6.9', 2::smallint, 1::smallint, '19 - ANEXO - ANX-A-OF-11-12-2026-CURRÍCULO-C-AP-HN.PDF', 45, 'IV', 'PM', 2::smallint),
    ('C-Ap-HN', 'HN-2705-0710', 1, 'PM', 1, null::smallint, null, 2::smallint, 1::smallint, '19 - ANEXO - ANX-A-OF-11-12-2026-CURRÍCULO-C-AP-HN.PDF', 53, 'V', 'PM', 1::smallint),
    ('C-Ap-HN', 'HN-2705-0710', 2, 'PM', 2, null::smallint, 'indicadores 8.19, 8.21, 8.32', 2::smallint, 1::smallint, '19 - ANEXO - ANX-A-OF-11-12-2026-CURRÍCULO-C-AP-HN.PDF', 53, 'V', 'PM', 2::smallint),
    ('C-Ap-HN', 'HN-2705-0710', 3, 'TG', 1, null::smallint, 'indicadores 10.4, 10.6, 10.7, 10.8 e 10.11', 2::smallint, 1::smallint, '19 - ANEXO - ANX-A-OF-11-12-2026-CURRÍCULO-C-AP-HN.PDF', 53, 'V', 'TG', 1::smallint),
    ('C-Ap-HN', 'HN-2706-0310', 1, 'PM', 1, null::smallint, null, 2::smallint, 1::smallint, '19 - ANEXO - ANX-A-OF-11-12-2026-CURRÍCULO-C-AP-HN.PDF', 58, 'VI', 'PM', 1::smallint),
    ('C-Ap-HN', 'HN-2710-0229', 1, 'PM', 1, null::smallint, 'indicadores 9.1, 9.2, 9.4, 9.13, 9.16 e 9.17', 2::smallint, 1::smallint, '19 - ANEXO - ANX-A-OF-11-12-2026-CURRÍCULO-C-AP-HN.PDF', 91, 'X', 'PM', 1::smallint),
    ('C-Ap-HN', 'HN-2710-0229', 2, 'PP', 1, null::smallint, 'indicadores 9.3, 9.5, 9.6, 9.7, 9.8, 9.9, 9.10, 9.11, 9.12, 9.13', 3::smallint, 1::smallint, '19 - ANEXO - ANX-A-OF-11-12-2026-CURRÍCULO-C-AP-HN.PDF', 91, null, null, null::smallint),
    ('C-Ap-HN', 'HN-2711-0271', 1, 'PM', 1, null::smallint, 'indicadores 7.1 a 7.69', 4::smallint, 1::smallint, '19 - ANEXO - ANX-A-OF-11-12-2026-CURRÍCULO-C-AP-HN.PDF', 118, 'XI', 'PM', 1::smallint),
    ('C-Ap-HN', 'HN-2711-0271', 2, 'PM', 2, null::smallint, 'indicadores 3.1, 3.2, 4.7, 8.1, 8.2, 8.48, 8.49, 8.50, 8.51, 8.55 e 8.56', 3::smallint, 1::smallint, '19 - ANEXO - ANX-A-OF-11-12-2026-CURRÍCULO-C-AP-HN.PDF', 118, 'XI', 'PM', 2::smallint),
    ('C-Ap-HN', 'HN-2711-0271', 3, 'TG', 1, null::smallint, null, 1::smallint, 1::smallint, '19 - ANEXO - ANX-A-OF-11-12-2026-CURRÍCULO-C-AP-HN.PDF', 118, null, null, null::smallint),
    ('C-Ap-HN', 'HN-2713-0710', 1, 'PM', 1, null::smallint, 'indicadores 1.19, 3.12, 4.4 e 4.18', 2::smallint, 1::smallint, '19 - ANEXO - ANX-A-OF-11-12-2026-CURRÍCULO-C-AP-HN.PDF', 130, 'XIII', 'PM', 1::smallint),
    ('C-Ap-HN', 'HN-2713-0710', 2, 'PM', 2, null::smallint, 'indicadores 1.19, 3.12, 4.11 e 4.16', 2::smallint, 1::smallint, '19 - ANEXO - ANX-A-OF-11-12-2026-CURRÍCULO-C-AP-HN.PDF', 130, 'XIII', 'PM', 2::smallint),
    ('C-Ap-HN', 'HN-2713-0710', 3, 'PM', 3, null::smallint, 'indicadores 4.1, 4.2, 4.3, 4.5, 4.6, 4.7, 4.8, 4.9, 4.12, 4.14 e 4.17', 3::smallint, 1::smallint, '19 - ANEXO - ANX-A-OF-11-12-2026-CURRÍCULO-C-AP-HN.PDF', 130, null, null, null::smallint),
    ('C-Ap-HN', 'HN-2714-0810', 1, 'PM', 1, null::smallint, 'indicadores 1.7, 8.5, 8.12, 8.23, 8.26', 3::smallint, 1::smallint, '19 - ANEXO - ANX-A-OF-11-12-2026-CURRÍCULO-C-AP-HN.PDF', 138, 'XIV', 'PM', 1::smallint),
    ('C-Ap-HN', 'HN-2715-0217', 1, 'PM', 1, null::smallint, 'indicadores 8.1, 8.2, 8.3, 8.4, 8.5, 8.6 e 8.38', 2::smallint, 1::smallint, '19 - ANEXO - ANX-A-OF-11-12-2026-CURRÍCULO-C-AP-HN.PDF', 148, 'XV', 'PM', 1::smallint),
    ('C-Ap-HN', 'HN-2718-1610', 1, 'OD', 1, null::smallint, 'toda a disciplina', 17::smallint, 1::smallint, '19 - ANEXO - ANX-A-OF-11-12-2026-CURRÍCULO-C-AP-HN.PDF', 187, 'XVIII', 'OD', 1::smallint),
    ('C-Ap-FR', 'FR-2705-0610', 1, 'PM', 1, null::smallint, 'indicadores 1.1 a 1.5', 3::smallint, 1::smallint, '51 - ANEXO - ANX-B-OF-11-12-2026-CURRÍCULO-C-AP-FR.PDF', 13, null, null, null::smallint),
    ('C-Ap-FR', 'FR-2701-1210', 1, 'PM', 1, null::smallint, 'indicadores 2.1, 2.2, 2.3, 2.4, 5.1, 5.2, 5.3, 6.1 e 6.2', 3::smallint, 1::smallint, '51 - ANEXO - ANX-B-OF-11-12-2026-CURRÍCULO-C-AP-FR.PDF', 20, null, null, null::smallint),
    ('C-Ap-FR', 'FR-2701-1210', 2, 'PP', 1, null::smallint, 'indicadores 2.2, 5.3, 6.1 e 6.2', 7::smallint, 1::smallint, '51 - ANEXO - ANX-B-OF-11-12-2026-CURRÍCULO-C-AP-FR.PDF', 21, null, null, null::smallint),
    ('C-Ap-FR', 'FR-2702-0325', 1, 'PM', 1, null::smallint, 'indicadores 3.1 a 3.5', 3::smallint, 1::smallint, '51 - ANEXO - ANX-B-OF-11-12-2026-CURRÍCULO-C-AP-FR.PDF', 25, 'IV', 'PM', 1::smallint),
    ('C-Ap-FR', 'FR-2702-0325', 2, 'PP', 1, null::smallint, 'indicadores 3.1 a 3.5', 4::smallint, 1::smallint, '51 - ANEXO - ANX-B-OF-11-12-2026-CURRÍCULO-C-AP-FR.PDF', 25, null, null, null::smallint),
    ('C-Ap-FR', 'FR-2703-0310', 1, 'PM', 1, null::smallint, 'indicadores 4.1 a 4.2', 2::smallint, 1::smallint, '51 - ANEXO - ANX-B-OF-11-12-2026-CURRÍCULO-C-AP-FR.PDF', 29, 'VII', 'PM', 1::smallint),
    ('C-Ap-FR', 'FR-2703-0310', 2, 'PP', 1, null::smallint, 'indicadores 4.1 a 4.2', 3::smallint, 1::smallint, '51 - ANEXO - ANX-B-OF-11-12-2026-CURRÍCULO-C-AP-FR.PDF', 29, null, null, null::smallint),
    ('C-Ap-FR', 'FR-2704-0310', 1, 'PM', 1, null::smallint, 'indicadores 7.1 a 7.4', 2::smallint, 1::smallint, '51 - ANEXO - ANX-B-OF-11-12-2026-CURRÍCULO-C-AP-FR.PDF', 34, null, null, null::smallint),
    ('C-Ap-FR', 'FR-2704-0310', 2, 'PP', 1, null::smallint, 'indicadores 7.2 e 7.4', 2::smallint, 1::smallint, '51 - ANEXO - ANX-B-OF-11-12-2026-CURRÍCULO-C-AP-FR.PDF', 34, null, null, null::smallint),
    ('C-Ap-FR', 'FR-2708-0310', 1, 'PM', 1, null::smallint, 'toda a disciplina', 2::smallint, 1::smallint, '51 - ANEXO - ANX-B-OF-11-12-2026-CURRÍCULO-C-AP-FR.PDF', 38, 'XII', 'PM', 1::smallint),
    ('C-Ap-FR', 'FR-2706-0411', 1, 'PM', 1, null::smallint, 'toda a disciplina', 2::smallint, 1::smallint, '51 - ANEXO - ANX-B-OF-11-12-2026-CURRÍCULO-C-AP-FR.PDF', 43, null, null, null::smallint),
    ('C-Ap-FR', 'FR-2706-0411', 2, 'PP', 1, null::smallint, 'toda a disciplina', 3::smallint, 1::smallint, '51 - ANEXO - ANX-B-OF-11-12-2026-CURRÍCULO-C-AP-FR.PDF', 43, null, null, null::smallint),
    ('C-Ap-FR', 'FR-2707-0510', 3, 'PP', 3, null::smallint, null, 2::smallint, null::smallint, '51 - ANEXO - ANX-B-OF-11-12-2026-CURRÍCULO-C-AP-FR.PDF', 50, 'X', 'PP', 3::smallint),
    ('C-Ap-FR', 'FR-2709-0332', 1, 'OD', 1, null::smallint, null, 7::smallint, 1::smallint, '51 - ANEXO - ANX-B-OF-11-12-2026-CURRÍCULO-C-AP-FR.PDF', 57, 'XIII', 'OD', 1::smallint),
    ('CAHO', 'II', 1, 'PM', 1, 5::smallint, 'UE 1 a 5', 3::smallint, 1::smallint, 'Anexo A - Currículo do Curso de Aperfeiçoamento em Hidrografia para Oficiais.ODT', 11, 'II', 'PM', 1::smallint),
    ('CAHO', 'II', 2, 'PM', 2, 9::smallint, 'UE 6 a 9', 3::smallint, 1::smallint, 'Anexo A - Currículo do Curso de Aperfeiçoamento em Hidrografia para Oficiais.ODT', 11, 'II', 'PM', 2::smallint),
    ('CAHO', 'II', 3, 'TI', 1, 10::smallint, 'UE 10', 3::smallint, 1::smallint, 'Anexo A - Currículo do Curso de Aperfeiçoamento em Hidrografia para Oficiais.ODT', 11, 'II', 'TI', 1::smallint),
    ('CAHO', 'III', 1, 'PM', 1, 9::smallint, 'toda a disciplina', 2::smallint, 1::smallint, 'Anexo A - Currículo do Curso de Aperfeiçoamento em Hidrografia para Oficiais.ODT', 15, 'III', 'PM', 1::smallint),
    ('CAHO', 'IV', 1, 'PM', 1, 4::smallint, 'UE 1 a 4', 4::smallint, 1::smallint, 'Anexo A - Currículo do Curso de Aperfeiçoamento em Hidrografia para Oficiais.ODT', 18, 'IV', 'PM', 1::smallint),
    ('CAHO', 'IV', 2, 'PM', 2, 5::smallint, 'UE 5', 4::smallint, 1::smallint, 'Anexo A - Currículo do Curso de Aperfeiçoamento em Hidrografia para Oficiais.ODT', 18, 'IV', 'PM', 2::smallint),
    ('CAHO', 'V', 1, 'PM', 1, 3::smallint, 'UE 1 a 3', 2::smallint, 1::smallint, 'Anexo A - Currículo do Curso de Aperfeiçoamento em Hidrografia para Oficiais.ODT', 21, 'V', 'PM', 1::smallint),
    ('CAHO', 'V', 2, 'PM', 2, 6::smallint, 'UE 4 a 6', 2::smallint, 1::smallint, 'Anexo A - Currículo do Curso de Aperfeiçoamento em Hidrografia para Oficiais.ODT', 21, 'V', 'PM', 2::smallint),
    ('CAHO', 'V', 3, 'OD', 1, null::smallint, null, 4::smallint, 1::smallint, 'Anexo A - Currículo do Curso de Aperfeiçoamento em Hidrografia para Oficiais.ODT', 21, 'V', 'OD', 1::smallint),
    ('CAHO', 'VI', 1, 'PM', 1, 1::smallint, 'UE 1', 3::smallint, 1::smallint, 'Anexo A - Currículo do Curso de Aperfeiçoamento em Hidrografia para Oficiais.ODT', 24, 'VI', 'PM', 1::smallint),
    ('CAHO', 'VI', 2, 'PM', 2, 2::smallint, 'UE 2', 3::smallint, 1::smallint, 'Anexo A - Currículo do Curso de Aperfeiçoamento em Hidrografia para Oficiais.ODT', 24, 'VI', 'PM', 2::smallint),
    ('CAHO', 'VI', 3, 'PM', 3, 4::smallint, 'UE 4', 3::smallint, 1::smallint, 'Anexo A - Currículo do Curso de Aperfeiçoamento em Hidrografia para Oficiais.ODT', 24, 'VI', 'PM', 3::smallint),
    ('CAHO', 'VI', 4, 'TG', 1, 6::smallint, 'UE 1, 2, 3 ou 4', 3::smallint, 1::smallint, 'Anexo A - Currículo do Curso de Aperfeiçoamento em Hidrografia para Oficiais.ODT', 24, 'VI', 'TG', 1::smallint),
    ('CAHO', 'VI', 5, 'TG', 2, 6::smallint, 'UE 4', 3::smallint, 1::smallint, 'Anexo A - Currículo do Curso de Aperfeiçoamento em Hidrografia para Oficiais.ODT', 24, 'VI', 'TG', 2::smallint),
    ('CAHO', 'VIII', 1, 'PM', 1, 6::smallint, 'toda a disciplina', 3::smallint, 1::smallint, 'Anexo A - Currículo do Curso de Aperfeiçoamento em Hidrografia para Oficiais.ODT', 30, 'VIII', 'PM', 1::smallint),
    ('CAHO', 'IX', 1, 'PM', 1, 6::smallint, 'toda a disciplina', 2::smallint, 1::smallint, 'Anexo A - Currículo do Curso de Aperfeiçoamento em Hidrografia para Oficiais.ODT', 33, 'IX', 'PM', 1::smallint),
    ('CAHO', 'X', 1, 'PM', 1, 6::smallint, 'UE 1 a 6', 3::smallint, 1::smallint, 'Anexo A - Currículo do Curso de Aperfeiçoamento em Hidrografia para Oficiais.ODT', 36, 'X', 'PM', 1::smallint),
    ('CAHO', 'X', 2, 'PM', 2, 11::smallint, 'UE 7 a 11', 3::smallint, 1::smallint, 'Anexo A - Currículo do Curso de Aperfeiçoamento em Hidrografia para Oficiais.ODT', 36, 'X', 'PM', 2::smallint),
    ('CAHO', 'XI', 1, 'PM', 1, 4::smallint, 'UE 1 a 4', 2::smallint, 1::smallint, 'Anexo A - Currículo do Curso de Aperfeiçoamento em Hidrografia para Oficiais.ODT', 39, 'XI', 'PM', 1::smallint),
    ('CAHO', 'XI', 2, 'PM', 2, 6::smallint, 'UE 5, 6 e 7', 2::smallint, 1::smallint, 'Anexo A - Currículo do Curso de Aperfeiçoamento em Hidrografia para Oficiais.ODT', 39, 'XI', 'PM', 2::smallint),
    ('CAHO', 'XII', 1, 'PM', 1, 5::smallint, 'UE 1 a 5', 2::smallint, 1::smallint, 'Anexo A - Currículo do Curso de Aperfeiçoamento em Hidrografia para Oficiais.ODT', 42, 'XII', 'PM', 1::smallint),
    ('CAHO', 'XII', 2, 'PP', 1, 6::smallint, 'UE 6', 2::smallint, 1::smallint, 'Anexo A - Currículo do Curso de Aperfeiçoamento em Hidrografia para Oficiais.ODT', 42, 'XII', 'PP', 1::smallint),
    ('CAHO', 'XIII', 1, 'PM', 1, 5::smallint, 'toda a disciplina', 3::smallint, 1::smallint, 'Anexo A - Currículo do Curso de Aperfeiçoamento em Hidrografia para Oficiais.ODT', 45, 'XIII', 'PM', 1::smallint),
    ('CAHO', 'XIII', 2, 'TG', 1, 5::smallint, 'UE 5', 4::smallint, 1::smallint, 'Anexo A - Currículo do Curso de Aperfeiçoamento em Hidrografia para Oficiais.ODT', 45, 'XIII', 'TG', 1::smallint),
    ('CAHO', 'XIV', 1, 'PM', 1, 7::smallint, 'toda a disciplina', 3::smallint, 1::smallint, 'Anexo A - Currículo do Curso de Aperfeiçoamento em Hidrografia para Oficiais.ODT', 47, 'XIV', 'PM', 1::smallint),
    ('CAHO', 'XIV', 2, 'TI', 1, 7::smallint, null, 1::smallint, 1::smallint, 'Anexo A - Currículo do Curso de Aperfeiçoamento em Hidrografia para Oficiais.ODT', 47, 'XIV', 'TI', 1::smallint),
    ('CAHO', 'XV', 1, 'PM', 1, 4::smallint, 'toda a disciplina', 2::smallint, 1::smallint, 'Anexo A - Currículo do Curso de Aperfeiçoamento em Hidrografia para Oficiais.ODT', 50, 'XV', 'PM', 1::smallint),
    ('CAHO', 'XV', 2, 'TI', 1, 4::smallint, 'toda a disciplina', 2::smallint, 1::smallint, 'Anexo A - Currículo do Curso de Aperfeiçoamento em Hidrografia para Oficiais.ODT', 50, 'XV', 'TI', 1::smallint),
    ('CAHO', 'XVI', 1, 'PM', 1, 4::smallint, 'UE 1 a 5', 4::smallint, 1::smallint, 'Anexo A - Currículo do Curso de Aperfeiçoamento em Hidrografia para Oficiais.ODT', 53, 'XVI', 'PM', 1::smallint),
    ('CAHO', 'XVI', 2, 'PM', 2, 9::smallint, 'UE 6 a 9', 3::smallint, 1::smallint, 'Anexo A - Currículo do Curso de Aperfeiçoamento em Hidrografia para Oficiais.ODT', 53, 'XVI', 'PM', 2::smallint),
    ('CAHO', 'XVII', 1, 'PM', 1, 4::smallint, 'toda a disciplina', 4::smallint, 1::smallint, 'Anexo A - Currículo do Curso de Aperfeiçoamento em Hidrografia para Oficiais.ODT', 60, 'XVII', 'PM', 1::smallint),
    ('CAHO', 'XVII', 2, 'TI', 1, 4::smallint, 'toda a disciplina', 4::smallint, 1::smallint, 'Anexo A - Currículo do Curso de Aperfeiçoamento em Hidrografia para Oficiais.ODT', 60, 'XVII', 'TI', 1::smallint),
    ('CAHO', 'XVIII', 1, 'OD', 1, null::smallint, null, null::smallint, null::smallint, 'Anexo A - Currículo do Curso de Aperfeiçoamento em Hidrografia para Oficiais.ODT', 62, 'XVIII', 'OD', 1::smallint),
    ('CAHO', 'XIX', 4, 'PP', 4, 1::smallint, null, 2::smallint, null::smallint, 'Anexo A - Currículo do Curso de Aperfeiçoamento em Hidrografia para Oficiais.ODT', 64, null, null, null::smallint),
    ('CAHO', 'XIX', 5, 'PP', 5, 2::smallint, null, 2::smallint, null::smallint, 'Anexo A - Currículo do Curso de Aperfeiçoamento em Hidrografia para Oficiais.ODT', 64, null, null, null::smallint),
    ('CAHO', 'XIX', 6, 'PP', 6, 3::smallint, null, 1::smallint, null::smallint, 'Anexo A - Currículo do Curso de Aperfeiçoamento em Hidrografia para Oficiais.ODT', 64, null, null, null::smallint),
    ('CAHO', 'XIX', 7, 'PP', 7, 2::smallint, 'UE 2', 1::smallint, null::smallint, 'Anexo A - Currículo do Curso de Aperfeiçoamento em Hidrografia para Oficiais.ODT', 64, null, null, null::smallint),
    ('CAHO', 'MATFIS', 1, 'PM', 1, 1::smallint, 'UE 1', 2::smallint, 1::smallint, 'Anexo A - Currículo do Curso de Aperfeiçoamento em Hidrografia para Oficiais.ODT', 72, 'MATFIS', 'PM', 1::smallint),
    ('CAHO', 'MATFIS', 2, 'PM', 2, 2::smallint, 'UE 2', 2::smallint, 1::smallint, 'Anexo A - Currículo do Curso de Aperfeiçoamento em Hidrografia para Oficiais.ODT', 72, 'MATFIS', 'PM', 2::smallint);

  create temporary table _lim (curso text, categoria text, tempos integer, fonte_arquivo text, fonte_pagina integer)
    on commit drop;
  insert into _lim values
    ('C-Ap-HN', 'AEC', 40, '19 - ANEXO - ANX-A-OF-11-12-2026-CURRÍCULO-C-AP-HN.PDF', 5),
    ('C-Ap-HN', 'TR', 28, '19 - ANEXO - ANX-A-OF-11-12-2026-CURRÍCULO-C-AP-HN.PDF', 5),
    ('C-Ap-HN', 'TAD', 27, '19 - ANEXO - ANX-A-OF-11-12-2026-CURRÍCULO-C-AP-HN.PDF', 5),
    ('C-Ap-FR', 'AEC', 45, '51 - ANEXO - ANX-B-OF-11-12-2026-CURRÍCULO-C-AP-FR.PDF', 4),
    ('C-Ap-FR', 'TR', 30, '51 - ANEXO - ANX-B-OF-11-12-2026-CURRÍCULO-C-AP-FR.PDF', 4),
    ('C-Ap-FR', 'TAD', 30, '51 - ANEXO - ANX-B-OF-11-12-2026-CURRÍCULO-C-AP-FR.PDF', 4),
    ('CAHO', 'AEC', 166, 'Anexo A - Currículo do Curso de Aperfeiçoamento em Hidrografia para Oficiais.ODT', 4),
    ('CAHO', 'TR', 166, 'Anexo A - Currículo do Curso de Aperfeiçoamento em Hidrografia para Oficiais.ODT', 4);

  create temporary table _aec (curso text, ordem integer, nome text, tipo text, ta smallint, cod text,
                               obrigatoria boolean, fonte_arquivo text, fonte_pagina text, observacao text,
                               nome_antigo text) on commit drop;
  insert into _aec values
    ('C-Ap-HN', 1, 'AMAZÔNIA AZUL (AMAZUL)', 'Palestra', 2::smallint, null, true, '19 - ANEXO - ANX-A-OF-11-12-2026-CURRÍCULO-C-AP-HN.PDF', 'A-189 (Anexo A)', null, 'AMAZÔNIA AZUL (AMAZUL)'),
    ('C-Ap-HN', 2, 'PATRULHA NAVAL (PN)', 'Palestra', 2::smallint, null, true, '19 - ANEXO - ANX-A-OF-11-12-2026-CURRÍCULO-C-AP-HN.PDF', 'A-191 (Anexo B)', null, 'PATRULHA NAVAL (PN)'),
    ('C-Ap-HN', 3, 'INTEGRAÇÃO DA MULHER E REGRAS DE CONDUTA E CONVIVÊNCIA (RCCM-MB)', 'Palestra', 8::smallint, null, true, '19 - ANEXO - ANX-A-OF-11-12-2026-CURRÍCULO-C-AP-HN.PDF', 'A-193 (Anexo C)', null, 'INTEGRAÇÃO DA MULHER E REGRAS DE CONDUTA E CONVIVÊNCIA (RCCM-MB)'),
    ('C-Ap-HN', 4, 'SEGURANÇA ORGÂNICA (SEGORG)', 'Palestra', 8::smallint, null, true, '19 - ANEXO - ANX-A-OF-11-12-2026-CURRÍCULO-C-AP-HN.PDF', 'A-194 (Anexo D)', null, 'SEGURANÇA ORGÂNICA (SEGORG)'),
    ('C-Ap-FR', 1, 'AMAZÔNIA AZUL (AMAZUL)', 'Palestra', 2::smallint, null, true, '51 - ANEXO - ANX-B-OF-11-12-2026-CURRÍCULO-C-AP-FR.PDF', 'B-59 (Anexo A)', null, 'AMAZÔNIA AZUL (AMAZUL)'),
    ('C-Ap-FR', 2, 'PATRULHA NAVAL (PN)', 'Palestra', 2::smallint, null, true, '51 - ANEXO - ANX-B-OF-11-12-2026-CURRÍCULO-C-AP-FR.PDF', 'B-61 (Anexo B)', null, 'PATRULHA NAVAL (PN)'),
    ('C-Ap-FR', 3, 'INTEGRAÇÃO DA MULHER E REGRAS DE CONDUTA E CONVIVÊNCIA (RCCM-MB)', 'Palestra', 2::smallint, null, true, '51 - ANEXO - ANX-B-OF-11-12-2026-CURRÍCULO-C-AP-FR.PDF', 'B-63 (Anexo C)', null, 'INTEGRAÇÃO DA MULHER E REGRAS DE CONDUTA E CONVIVÊNCIA (RCCM-MB)'),
    ('C-Ap-FR', 4, 'SEGURANÇA ORGÂNICA (SEGORG)', 'Palestra', 8::smallint, null, true, '51 - ANEXO - ANX-B-OF-11-12-2026-CURRÍCULO-C-AP-FR.PDF', 'B-64 (Anexo D)', null, 'SEGURANÇA ORGÂNICA (SEGORG)'),
    ('CAHO', 1, 'SEGURANÇA ORGÂNICA (SEGORG)', 'Palestra', 1::smallint, null, true, 'Anexo A - Currículo do Curso de Aperfeiçoamento em Hidrografia para Oficiais.ODT', '74 (Anexo B)', null, 'SEGURANÇA ORGÂNICA (SEGORG)'),
    ('CAHO', 2, 'AMAZÔNIA AZUL (AMAZUL)', 'Palestra', 4::smallint, null, true, 'Anexo A - Currículo do Curso de Aperfeiçoamento em Hidrografia para Oficiais.ODT', '76 (Anexo C)', null, 'AMAZÔNIA AZUL (AMAZUL)'),
    ('CAHO', 3, 'EDUCAÇÃO FINANCEIRA (EDFIN)', 'Palestra', 2::smallint, null, true, 'Anexo A - Currículo do Curso de Aperfeiçoamento em Hidrografia para Oficiais.ODT', '78 (Anexo D)', null, 'EDUCAÇÃO FINANCEIRA (EDFIN)'),
    ('CAHO', 4, 'ESTRATÉGIA NACIONAL DE DEFESA (END)', 'Palestra', 2::smallint, null, true, 'Anexo A - Currículo do Curso de Aperfeiçoamento em Hidrografia para Oficiais.ODT', '80 (Anexo E)', null, 'ESTRATÉGIA NACIONAL DE DEFESA (END)'),
    ('CAHO', 5, 'Visita à Divisão de Previsões Ambientais e à Divisão de Previsão Numérica (CH-12 e CH-13)', 'Visita Técnica', 2::smallint, 'V', true, 'Anexo A - Currículo do Curso de Aperfeiçoamento em Hidrografia para Oficiais.ODT', '21 (Sumário da disciplina V)', null, 'Visita à Divisão de Previsões Ambientais e à Divisão de Previsão Numérica (CH-12 e CH-13)'),
    ('CAHO', 6, 'Visita orientada ao Centro de Auxílios à Navegação Almirante Moraes Rego (CAMR)', 'Visita Técnica', 4::smallint, 'VIII', false, 'Anexo A - Currículo do Curso de Aperfeiçoamento em Hidrografia para Oficiais.ODT', '30 (Sumário da disciplina VIII)', 'Facultativa («poderá»).', 'Visita orientada ao Centro de Auxílios à Navegação Almirante Moraes Rego (CAMR)'),
    ('CAHO', 7, 'Visita ao Centro VTS do Porto do Açu', 'Visita Técnica', null::smallint, 'VIII', false, 'Anexo A - Currículo do Curso de Aperfeiçoamento em Hidrografia para Oficiais.ODT', '30 (Sumário da disciplina VIII)', 'Facultativa («poderá»); o currículo dá a duração em dias («2 dias»), não em TA.', null),
    ('CAHO', 8, 'Visita à oficina de Agulhas Magnéticas da Base de Hidrografia da Marinha em Niterói (BHMN)', 'Visita Técnica', null::smallint, 'XII', true, 'Anexo A - Currículo do Curso de Aperfeiçoamento em Hidrografia para Oficiais.ODT', '42 (Sumário da disciplina XII)', 'O currículo não dá TA para esta visita.', 'Visita à oficina de Agulhas Magnéticas da Base de Hidrografia da Marinha em Niterói (BHMN)'),
    ('CAHO', 9, 'Visita técnica à Raia Acústica em Arraial do Cabo (CASOP)', 'Visita Técnica', null::smallint, 'XIII', false, 'Anexo A - Currículo do Curso de Aperfeiçoamento em Hidrografia para Oficiais.ODT', '45 (Sumário da disciplina XIII)', 'O currículo não dá TA para esta visita. Facultativa («poderá»).', 'Visita técnica à Raia Acústica em Arraial do Cabo (CASOP)'),
    ('CAHO', 10, 'Visitas ao CHM (UE 3 e 4: análise e carga dos dados nos bancos de dados)', 'Visita Técnica', 6::smallint, 'XV', true, 'Anexo A - Currículo do Curso de Aperfeiçoamento em Hidrografia para Oficiais.ODT', '50 (Sumário da disciplina XV)', null, 'Visitas ao CHM (UE 3 e 4: análise e carga dos dados nos bancos de dados)');

  for r in select * from _cur loop
    select id into v_curso from public.cursos where codigo = r.curso;
    if v_curso is null then
      raise exception 'currículos de 2027 (Bloco 19): o curso % não existe nesta base, e os outros existem.', r.curso;
    end if;
    if exists (select 1 from public.curriculos where curso_id = v_curso and origem_migracao_v1 = v_arquivo) then
      raise notice 'currículos de 2027 (Bloco 19): % já tem o currículo desta carga — pulado.', r.curso;
      continue;
    end if;
    if exists (select 1 from public.curriculos where curso_id = v_curso and status = 'ativo'
                and vigente_de >= v_vigencia) then
      raise exception 'currículos de 2027 (Bloco 19): % já tem outro currículo ativo de 01/01/2027 em diante (RC-2).', r.curso;
    end if;
    v_atual := app.curriculo_vigente(v_curso, v_vespera);
    if v_atual is null then
      raise exception 'currículos de 2027 (Bloco 19): % não tem currículo vigente em 31/12/2026.', r.curso;
    end if;
    select coalesce(max(versao), 0) + 1 into v_versao from public.curriculos where curso_id = v_curso;
    v_novo := gen_random_uuid();

    -- 1. o currículo (RC-1: propósito, duração e modelo são dele; os dias que o documento não dá vêm do atual, D-8)
    insert into public.curriculos (id, curso_id, versao, vigente_de, descricao, proposito, duracao_semanas,
                                   duracao_dias, curriculo_modelo, copiada_de, origem_migracao_v1)
    select v_novo, v_curso, v_versao, v_vigencia, r.descricao, r.proposito, r.semanas,
           coalesce(r.dias, a.duracao_dias), r.modelo, v_atual, v_arquivo
      from public.curriculos a where a.id = v_atual;

    -- 2. as disciplinas; a linhagem e o que não está no documento vêm da antiga (D-3, D-9)
    -- ⚠️ A disciplina antiga é só a ORIGEM da linhagem, não o destino: a que faltar abre linhagem nova e é CONTADA no
    --    aviso, como a UE e a AEC. Medido em 07/12/2026: no banco do ETL o CAHO não tem `MATFIS` (MAT e FIS
    --    seguem desdobradas ali, PEND-021-1); no remoto a conferência exige zero.
    select string_agg(x.cod_antigo, ', ') into v_sem_par
      from _disc x
     where x.curso = r.curso and x.cod_antigo is not null
       and not exists (select 1 from public.disciplinas o where o.curriculo_id = v_atual
                          and o.cod_disciplina = x.cod_antigo and o.status = 'ativo');
    insert into public.disciplinas (curso_id, curriculo_id, linhagem_id, cod_disciplina, nome_disciplina,
                                    carga_horaria_tempos, ordem_sugerida, prioridade_alocacao_peso, previsao_inicio,
                                    previsao_termino, modo_atribuicao_padrao, tecnica_ensino_sugerida, local_padrao,
                                    sem_unidades_ensino, nome_no_dsa, presencial, origem_migracao_v1)
    select v_curso, v_novo, coalesce(o.linhagem_id, gen_random_uuid()), x.cod, x.nome, x.ch, o.ordem_sugerida,
           o.prioridade_alocacao_peso, o.previsao_inicio, o.previsao_termino,
           coalesce(o.modo_atribuicao_padrao, 'dividido'), o.tecnica_ensino_sugerida, o.local_padrao,
           coalesce(o.sem_unidades_ensino, false), o.nome_no_dsa, coalesce(o.presencial, false), v_arquivo
      from _disc x
      left join public.disciplinas o on o.curriculo_id = v_atual and o.cod_disciplina = x.cod_antigo
                                    and o.status = 'ativo'
     where x.curso = r.curso
     order by x.ordem;

    -- 3. as UEs (só o CAHO tem: D-1)
    if r.modelo = 'unidades_de_ensino' then
      insert into public.unidades_ensino (disciplina_id, curso_id, linhagem_id, numero_ue, topico, ch_prevista_tempos,
                                          tecnica_ensino_sugerida, fundamento_normativo, origem_migracao_v1)
      select d.id, v_curso, coalesce(uo.linhagem_id, gen_random_uuid()), x.numero, x.topico, x.ch,
             uo.tecnica_ensino_sugerida, x.fundamento, v_arquivo
        from _ue x
        join public.disciplinas d on d.curriculo_id = v_novo and d.cod_disciplina = x.cod
        left join public.disciplinas dold on dold.curriculo_id = v_atual and dold.cod_disciplina = x.cod_antigo
                                         and dold.status = 'ativo'
        left join public.unidades_ensino uo on uo.disciplina_id = dold.id and uo.numero_ue = x.numero_antigo
                                           and uo.status = 'ativo'
       order by x.cod, x.numero;
      select count(*) into v_novas_ue from _ue x
       where x.numero_antigo is not null
         and not exists (select 1 from public.unidades_ensino uo join public.disciplinas dold on dold.id = uo.disciplina_id
                          where dold.curriculo_id = v_atual and dold.cod_disciplina = x.cod_antigo
                            and uo.numero_ue = x.numero_antigo and uo.status = 'ativo');
    else
      v_novas_ue := 0;
    end if;

    -- 4. as avaliações do currículo lidas sem dúvida (D-7)
    insert into public.avaliacoes_curriculo (disciplina_id, curso_id, linhagem_id, ordem, instrumento_id, numero,
                                             unidade_ensino_id, origem_ue, ues_abordadas, ta_aplicacao,
                                             origem_ta_aplicacao, ta_vista, origem_ta_vista, origem_item,
                                             fonte_arquivo, fonte_pagina, origem_migracao_v1)
    select d.id, v_curso, coalesce(ao.linhagem_id, gen_random_uuid()), x.ordem, i.id, x.numero, u.id,
           case when u.id is not null then 'curriculo' end, x.ues_abordadas, x.ta_aplicacao,
           case when x.ta_aplicacao is not null then 'curriculo' end, x.ta_vista,
           case when x.ta_vista is not null then 'curriculo' end, 'curriculo', x.fonte_arquivo, x.fonte_pagina,
           v_arquivo
      from _av x
      join public.disciplinas d on d.curriculo_id = v_novo and d.cod_disciplina = x.cod
      join public.config_listas i on i.lista = 'instrumentos_avaliacao' and i.valor = x.instrumento
      left join public.unidades_ensino u on u.disciplina_id = d.id and u.numero_ue = x.ue and u.status = 'ativo'
      left join public.disciplinas dold on dold.curriculo_id = v_atual and dold.cod_disciplina = x.cod_antigo
                                       and dold.status = 'ativo'
      left join public.config_listas io on io.lista = 'instrumentos_avaliacao' and io.valor = x.instrumento_antigo
      left join public.avaliacoes_curriculo ao on ao.disciplina_id = dold.id and ao.instrumento_id = io.id
                                              and ao.numero = x.numero_antigo and ao.status = 'ativo'
     where x.curso = r.curso
     order by x.cod, x.ordem;
    select count(*) into v_novas_av from _av x
     where x.curso = r.curso and x.numero_antigo is not null
       and not exists (select 1 from public.avaliacoes_curriculo ao
                         join public.disciplinas dold on dold.id = ao.disciplina_id
                         join public.config_listas io on io.id = ao.instrumento_id
                        where dold.curriculo_id = v_atual and dold.cod_disciplina = x.cod_antigo
                          and io.valor = x.instrumento_antigo and ao.numero = x.numero_antigo and ao.status = 'ativo');

    -- 5. os limites de AEC, TR e TAD do quadro-resumo (o CAHO não declara TAD: D-8)
    insert into public.limites_curriculo (curso_id, curriculo_id, categoria, tempos, fonte_arquivo, fonte_pagina,
                                          origem_migracao_v1)
    select v_curso, v_novo, x.categoria::public.categoria_normativa, x.tempos, x.fonte_arquivo, x.fonte_pagina, v_arquivo
      from _lim x where x.curso = r.curso;

    -- 6. as AEC previstas: palestras dos anexos e visitas nomeadas (a regra do passo 0 do Bloco 18)
    insert into public.aec_previstas_curriculo (curso_id, curriculo_id, linhagem_id, nome, tipo_atividade_id,
                                                ta_previstos, disciplina_id, obrigatoria, ordem, fonte_arquivo,
                                                fonte_pagina, observacao, origem_migracao_v1)
    select v_curso, v_novo, coalesce(ao.linhagem_id, gen_random_uuid()), x.nome, t.id, x.ta, d.id, x.obrigatoria,
           x.ordem, x.fonte_arquivo, x.fonte_pagina, x.observacao, v_arquivo
      from _aec x
      join public.config_listas t on t.lista = 'tipos_atividade' and t.valor = x.tipo
      left join public.disciplinas d on d.curriculo_id = v_novo and d.cod_disciplina = x.cod
      left join public.aec_previstas_curriculo ao on ao.curriculo_id = v_atual and ao.nome = x.nome_antigo
                                                 and ao.status = 'ativo'
     where x.curso = r.curso
     order by x.ordem;
    select count(*) into v_novas_aec from _aec x
     where x.curso = r.curso and x.nome_antigo is not null
       and not exists (select 1 from public.aec_previstas_curriculo ao where ao.curriculo_id = v_atual
                          and ao.nome = x.nome_antigo and ao.status = 'ativo');

    -- 7. as habilitações de instrutor das disciplinas de mesma linhagem (D-5)
    insert into public.instrutor_disciplina (instrutor_id, disciplina_id, modo_atribuicao, origem_migracao_v1)
    select v.instrutor_id, dn.id, v.modo_atribuicao, v_arquivo
      from _disc x
      join public.disciplinas dn on dn.curriculo_id = v_novo and dn.cod_disciplina = x.cod
      join public.disciplinas dold on dold.curriculo_id = v_atual and dold.cod_disciplina = x.cod_antigo
                                  and dold.status = 'ativo'
      join public.instrutor_disciplina v on v.disciplina_id = dold.id and v.status = 'ativo'
     where x.curso = r.curso and x.cod_antigo is not null;

    -- 8. as asserções: o que entrou é exatamente o que o documento declara
    select count(*), coalesce(sum(carga_horaria_tempos), 0) into v_n, v_soma
      from public.disciplinas where curriculo_id = v_novo and status = 'ativo';
    if (r.curso, v_n, v_soma) not in (('C-Ap-HN', 18, 1145), ('C-Ap-FR', 9, 535), ('CAHO', 21, 1668)) then
      raise exception 'currículos de 2027 (Bloco 19): % ficou com % disciplinas e % TA.', r.curso, v_n, v_soma;
    end if;
    select count(*), coalesce(sum(u.ch_prevista_tempos), 0) into v_n, v_soma
      from public.unidades_ensino u join public.disciplinas d on d.id = u.disciplina_id
     where d.curriculo_id = v_novo and u.status = 'ativo';
    if (r.curso, v_n, v_soma) not in (('C-Ap-HN', 0, 0), ('C-Ap-FR', 0, 0), ('CAHO', 131, 1668)) then
      raise exception 'currículos de 2027 (Bloco 19): % ficou com % UEs e % TA de UE.', r.curso, v_n, v_soma;
    end if;
    if exists (select 1 from public.disciplinas d where d.curriculo_id = v_novo and r.modelo = 'unidades_de_ensino'
                and d.carga_horaria_tempos <> (select coalesce(sum(u.ch_prevista_tempos), 0) from public.unidades_ensino u
                                                where u.disciplina_id = d.id and u.status = 'ativo')) then
      raise exception 'currículos de 2027 (Bloco 19): % tem disciplina cuja soma das UEs não fecha a CH.', r.curso;
    end if;
    select count(*) into v_n from public.avaliacoes_curriculo a join public.disciplinas d on d.id = a.disciplina_id
     where d.curriculo_id = v_novo and a.status = 'ativo';
    if (r.curso, v_n) not in (('C-Ap-HN', 25), ('C-Ap-FR', 14), ('CAHO', 39)) then
      raise exception 'currículos de 2027 (Bloco 19): % ficou com % avaliações do currículo.', r.curso, v_n;
    end if;
    if exists (select 1 from public.avaliacoes_curriculo a join public.disciplinas d on d.id = a.disciplina_id
                where d.curriculo_id = v_novo and a.status = 'ativo' group by d.id, d.carga_horaria_tempos
               having sum(coalesce(a.ta_aplicacao, 0) + coalesce(a.ta_vista, 0)) > d.carga_horaria_tempos) then
      raise exception 'currículos de 2027 (Bloco 19): % tem avaliação do currículo acima da CH (FR-031.2).', r.curso;
    end if;
    select count(*) into v_n from public.limites_curriculo where curriculo_id = v_novo and status = 'ativo';
    if (r.curso, v_n) not in (('C-Ap-HN', 3), ('C-Ap-FR', 3), ('CAHO', 2)) then
      raise exception 'currículos de 2027 (Bloco 19): % ficou com % limites.', r.curso, v_n;
    end if;
    select count(*) into v_n from public.aec_previstas_curriculo where curriculo_id = v_novo and status = 'ativo';
    if (r.curso, v_n) not in (('C-Ap-HN', 4), ('C-Ap-FR', 4), ('CAHO', 10)) then
      raise exception 'currículos de 2027 (Bloco 19): % ficou com % AEC previstas.', r.curso, v_n;
    end if;

    insert into public.migracao_log (codigo, origem_tabela, origem_chave, destino_tabela, destino_chave, acao,
                                     regra_aplicada, valor_antes, valor_depois, observacao)
    values ('MLOG-034-' || r.curso || '-' || to_char(clock_timestamp(), 'YYYYMMDDHH24MISSMS'), 'curriculo_oficial',
            r.descricao, 'curriculos', (select codigo from public.curriculos where id = v_novo),
            'adicionado'::public.acao_migracao, 'RC-1 a RC-12 (Bloco 6); Bloco 19, D-1 a D-11',
            (select codigo from public.curriculos where id = v_atual),
            (select codigo from public.curriculos where id = v_novo),
            'Currículo de 2027 (vigência 01/01/2027) carregado do documento oficial.');
    raise notice 'currículos de 2027 (Bloco 19): % — currículo % (versão %) carregado; linhagem antiga não achada: disciplina [%], % UE, % avaliação, % AEC.',
      r.curso, (select codigo from public.curriculos where id = v_novo), v_versao, coalesce(v_sem_par, 'nenhuma'),
      v_novas_ue, v_novas_av, v_novas_aec;
  end loop;
end;
$carga$;
