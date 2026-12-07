# Bloco 19 — Passo 2: pareamento documento × sistema (PARADA OBRIGATÓRIA)

_Pedido de Bernardo Villas Boas, 07/12/2026, pelo `/corrigir`. Todo número abaixo foi medido contra o **banco local com a
cópia `remoto-20261207-135033.sql` restaurada** (a única cópia do remoto deste bloco) e contra os **CSV extraídos** em
`scripts/etl/dados/curriculos_novos/` (reexecutáveis: `extrair_curriculos_novos` → `conferir_curriculos_novos` →
`parear_curriculos_novos`)._ **Nada foi gravado em banco nenhum.**

## 1. O que os documentos são — e o achado que muda o pedido

| Curso | Documento | Formato | CHT | Semanas | Dias | CH disc. | AEC | TR | TAD |
|---|---|---|---|---|---|---|---|---|---|
| C-Ap-HN | Of nº 11-12/2026 do CIAARA, anexo A | **competência** | 1.240 | 31 | 155 | 1.145 (18 disc.) | 40 | 28 | 27 |
| C-Ap-FR | Of nº 11-12/2026 do CIAARA, anexo B | **competência** | 640 | 16 | 80 | 535 (9 disc.) | 45 | 30 | 30 |
| CAHO | Anexo A (ODT, sem nº de ofício) | lista de UE | 2.000 | 50 | — | 1.668 (21 disc.) | 166 | 166 | — |
| C-Espc-FR | Of nº 10-82/2024 da DEnsM, anexo A | **competência** | 1.470 | 42 | 210 | 1.271 (17 disc.) | 80 | 57 | 62 |
| C-Espc-HN | Of nº 10-82/2024 da DEnsM, anexo B | **competência** | 1.470 | 42 | 210 | 1.216 (14 disc.) | 80 | 112 | 62 |

**Conferência** (`conferir_curriculos_novos`, saída 0): nos cinco, CHT = disciplinas + AEC + TR + TAD; Σ da tabela "Disciplinas
e Cargas Horárias" = CH declarada; **toda** linha da tabela tem o seu plano com a mesma CH; e **79 de 79** disciplinas
fecham a CH com as partes (indicadores + aula inicial + avaliação, ou Σ das UEs). As duas divergências que restam são **do
documento** e estão registradas com página (`divergencias_do_documento.csv`; §7).

⚠️ **NENHUM dos quatro PDFs tem "Unidade de Ensino".** O C-Ap-HN e o C-Ap-FR de 2027 e os dois C-Espc são organizados por
**COMPETÊNCIA TÉCNICA → INDICADOR**, com TA teórico/prático por indicador; não há lista de UE nem a palavra "UE" (os C-Espc só
a citam dentro de um anexo de palestra). Os C-Espc são exatamente os que o sistema já marca `competencias` — "2 currículos sem
UE por natureza" (`CLAUDE.md`, catálogo de UEs). Só o **ODT do CAHO** tem lista de UE (131 UEs, todas fechando a CH).
Isso decide o item 4 e o desenho do C-Ap-HN e do C-Ap-FR novos: **D-1**, abaixo.

⚠️ **Os PDFs dos C-Espc são os MESMOS já carregados no balde** pelo Bloco 18 (md5 `068f3363…` e `96acec49…`, iguais aos de
`specs/033-…/plano-de-aplicacao-no-remoto.md`); avaliações, limites e AEC previstas deles também já vieram desses arquivos.
**O item 5, para os C-Espc, já está feito.**

## 2. C-Ap-HN — 18 de 18 reaproveitam a linhagem (`pareamento_disciplinas.csv`)

O código casa pela ordem: `HN-27NN-…` com NN = 01…18 é o romano do sistema (I…XVIII), e o nome confirma (nota 0,94–1,00).

| Romano | Disciplina | Atual (CRV-000002) | Documento | Δ |
|---|---|---|---|---|
| I | Matemática e Física Aplicadas à Hidrografia | 126 | 114 | −12 |
| II | Informática Aplicada à Hidrografia | 51 | 45 | −6 |
| III | Inglês Técnico | 40 | 28 | −12 |
| IV | Meteorologia | 60 | 55 | −5 |
| V | Navegação | 92 | 70 | −22 |
| VI | Hidrografia e Navegação: Aspectos Legais | 34 | 30 | −4 |
| VII | Navegação Astronômica | 56 | 50 | −6 |
| VIII | Cartografia | 60 | 57 | −3 |
| IX | Geodésia | 70 | 62 | −8 |
| X | Marés | 64 | 58 | −6 |
| XI | Hidrografia | 148 | 142 | −6 |
| XII | Gerenciamento de Dados Hidrográficos | 25 | 22 | −3 |
| XIII | Oceanografia | 75 | 70 | −5 |
| XIV | Topografia | 90 | 80 | −10 |
| XV | Sensoriamento Remoto | 38 | 34 | −4 |
| XVI | Acústica Submarina | 28 | 28 | 0 |
| XVII | Treinamento Físico Militar | 40 | 40 | 0 |
| XVIII | Levantamento Hidrográfico de Fim de Curso | 160 | 160 | 0 |
| | **Total** | **1.257** | **1.145** | **−112** |

Duração 35 → **31** semanas; 245 → **155** dias; limites AEC 65 → **40**, TR 78 → **28**, TAD (não tinha) → **27**.
Avaliações do currículo: 38 itens lidos (30 com a linhagem de um item atual, 8 novos, 10 atuais saem; **13 com "conferir"**,
`pareamento_avaliacoes.csv`). AEC previstas: as 4 palestras continuam — a **RCCM-MB passa de 2 para 8 TA** (o documento diz
"CARGA HORÁRIA: 8 HORAS", p. A-193) — e a "Visita ao Serviço Meteorológico Marinho" de 2026 **sai** (o de 2027 não nomeia visita).

## 3. C-Ap-FR — 5 reaproveitam, 4 linhagens novas, 8 saem

A numeração `FR-27NN` **não** corresponde ao romano do sistema (a FR-2701 é "Redes Elétricas…"; a I é "Instalações
Elétricas"): o par é só pelo nome.

| Documento | CH | Decisão proposta | Sistema (CRV-000001) | CH | Δ |
|---|---|---|---|---|---|
| FR-2702 Projetos de Auxílios à Navegação | 75 | reaproveita | IV | 104 | −29 |
| FR-2703 Inglês Técnico | 30 | reaproveita | VII | 50 | −20 |
| FR-2708 Equipamento e Sistemas Eletrônicos de Auxílio à Navegação | 30 | reaproveita | XII | 30 | 0 |
| FR-2707 Treinamento Físico Militar | 50 | reaproveita | X (TFM) | 40 | +10 |
| FR-2709 Prática de Fim de Curso em Manutenção de Auxílios à Navegação | 96 | reaproveita | XIII | 160 | −64 |
| FR-2701 Redes Elétricas Oriundas de Diversas Fontes | 120 | **linhagem nova** | (candidata: I Instalações Elétricas, 120) | | |
| FR-2704 Observação Meteorológica | 30 | **linhagem nova** | — | | |
| FR-2705 Aquisição de Equipamentos e Sobressalentes de Auxílios à Navegação | 60 | **linhagem nova** | (candidata: III, nota 0,71) | | |
| FR-2706 Manobras com Embarcações Miúdas | 44 | **linhagem nova** | — | | |
| — | | **sai** | I Instalações Elétricas · II Auxílios à Navegação · III Equipamentos de Auxílios à Navegação · V Operações e Adm. · VI Navegação · VIII Topografia · IX Manutenção em Alvenaria · XI Prevenção de Acidentes | | |

Duração 35 → **16** semanas; 245 → **80** dias; 1.164 → **535** TA de disciplinas; AEC 110 → **45**, TR 126 → **30**, TAD → **30**.
Avaliações: 16 itens (7 com linhagem, 9 novos, 20 atuais saem; 2 com "conferir"). Palestras: as 4, sem mudança.

## 4. CAHO — 21 de 21 reaproveitam a linhagem

Mesmos romanos e MATFIS. Só três CH mudam: **IV Topografia 148 → 140**, **VI Geodésia 107 → 99**, **XVI Hidrografia 239 → 255**
(Σ igual, 1.668). Dois nomes mudam: XVIII "Levantamento **Hidroceanográfico** de Fim de Curso" e XX "Metodologia da Pesquisa"
(sem "Científica"). Duração 50 semanas (igual); AEC 166 e TR 166 (iguais); o ODT **não** declara dias nem TAD.

**UEs** (`pareamento_ues_caho.csv`): 131 no documento — **110** com a linhagem de uma UE atual, **21** novas, **22** atuais
saem. As mudanças se concentram em I (Informática), VI (Geodésia: entra "Posicionamento GNSS", 50), VIII (Auxílios), XIV
(Sensoriamento) e XVI (Hidrografia: entram "Prática Hidrográfica" 32 e "Introdução à Hidrografia" 13; saem "Hidrografia
Aplicada" 40 e outras). Avaliações: 56 itens (42 com linhagem, 14 novos, 12 saem; 17 com "conferir"). AEC: as 4 palestras
iguais; das visitas, **CAMR passa a facultativa** ("poderá"), entra **"Centro VTS do Porto do Açu"** (sem TA: "2 dias") e
**sai a do CEPEL**.

## 5. As turmas de 2027 (`impacto_turmas_2027.csv`)

A troca de currículo é da tela (`app.trocar_linhas_da_versao`): só **sem lançamento**; as linhas antigas saem **inativas**, as
do currículo novo nascem; o que tem a **mesma linhagem** leva o período, as designações de instrutor, o rateio por UE e os
ajustes de avaliação; o resto nasce como numa turma nova.

| Turma | Ligado ao currículo atual | Se trocar |
|---|---|---|
| **CAHO 2027** (planejada, 05/01–17/12/2027) | 21 linhas; **15 designações** de instrutor em 14 disciplinas (MATFIS tem duas); nenhum período, rateio por UE, ajuste de avaliação, aula ou APOINST | **troca permitida hoje**; as 21 disciplinas têm linhagem — **as 15 designações vão junto** |
| **C-Ap-HN 2027** (planejada, 10/05–17/12/2027) | 18 linhas; **nada** ligado (0 designações) | as 18 têm linhagem; ⚠️ **a troca é RECUSADA hoje**: a turma "tem lançamento" por um **dia parado da própria turma em 01/01/2027** ("CONFRATERNIZAÇÃO UNIVERSAL"), **fora** do período dela, **criado hoje, 07/12/2026 às 13:44** (autor não resolvível na cópia local) |

⚠️ A designação só se lança com instrutor **habilitado** na disciplina: as habilitações têm de vir com o currículo novo (D-5).

## 6. Decisões para o seu ok — a recomendação primeiro

| # | Decisão | Recomendação | Alternativa |
|---|---|---|---|
| **D-1** | **UE nos documentos por competência** (C-Ap-HN e C-Ap-FR novos, e o item 4 dos C-Espc) | Currículo novo com modelo **`competencias`, sem UE**, como o documento é. **Item 4 sem objeto**: os C-Espc já são `competencias` por isso | Cada **competência** da disciplina vira uma UE (candidatas prontas em `unidades.csv`: 43 no C-Ap-HN, 16 no C-Ap-FR; `ues_c_espc.csv`: 25 + 59 nos C-Espc). ⚠️ Nos C-Espc isso é **portão**: as turmas de 2026 têm **410 e 378 aulas, todas sem UE**, e mudar o modelo muda o DSA e os números de tela delas — eu paro e mostro antes |
| **D-2** | Código da disciplina no currículo novo | O **do documento** (`HN-2701-0338`, `FR-2701-1210`; CAHO romano), como os C-Espc já usam; a Navegação Astronômica com o do quadro-resumo, **`HN-2107-0510`** (ver §7) | Manter o romano do sistema no C-Ap-HN (I…XVIII) |
| **D-3** | Nome da disciplina | O do documento (sem o ponto final herdado da v2.0); *Nome no DSA* copiado da linhagem | Copiar o nome do sistema |
| **D-4** | C-Ap-FR "Redes Elétricas…" (120) sucede "I Instalações Elétricas" (120)? | **Linhagem nova** (nome claramente outro) | Reaproveitar a linhagem da I |
| **D-5** | Habilitações de instrutor | **Copiar** as da disciplina de mesma linhagem (como a cópia da RC-7); linhagem nova nasce sem | Não copiar nenhuma |
| **D-6** | Regras de avaliação (`avaliacoes_planejadas`: fórmula da MF e caráter, por nome de disciplina) | **Não copiar** (no C-Ap-FR nomeariam disciplinas que não existem mais) | Copiar como a RC-7 |
| **D-7** | Avaliações do currículo com "conferir" (13 + 2 + 17) | Carregar **só as lidas sem dúvida**; as com "conferir" ficam fora, listadas — o precedente da A4.7 da spec 014 | Carregar todas com o valor lido |
| **D-8** | CAHO: dias e TAD que o ODT não declara | Dias **copiados do atual (350)**; **sem limite de TAD** (o ODT não tem) | Deixar dias vazios |
| **D-9** | Período, ordem, local e técnica sugeridos da disciplina | **Copiados da linhagem** (RC-7); linhagem nova sem | Nenhum |
| **D-10** | PDF do CAHO | O balde `curriculos` aceita **só PDF**, e o documento do CAHO é **ODT** (e não há conversor nesta máquina): **você me passa o PDF** do CAHO | Sem PDF no currículo novo do CAHO |
| **D-11** | O dia parado de 01/01/2027 da C-Ap-HN 2027 | **Seu**: desfazer pela tela (DSA/Calendário) antes de trocar o currículo da turma; eu não mexo | — |

Os itens 3 e 6 (criar os três currículos com vigência 01/01/2027, por migration de dado que **só acrescenta**, gerada dos CSV
aprovados) seguem depois do seu ok, com o rito do remoto completo.

## 7. O que parece estranho nos documentos (listado, não corrigido — regras 1 e 3)

1. **Atos de aprovação sem data** — C-Ap-HN (p. A-4) e C-Ap-FR (p. B-3): *"Em, de de 2026"*; o do CAHO (ODT) também.
2. **C-Ap-HN, Navegação Astronômica**: o quadro-resumo diz **`HN-2107-0510`** e o índice diz `HN-2707-0510`; e a tabela traz
   **dois** "TOTAL DE TA" — `34 | 10` (que fecha) e, abaixo, `40` (p. A-65).
3. **C-Ap-HN, Inglês Técnico**: "TOTAL DE TA" impresso **17 | 6**; os indicadores somam **16 | 6** (p. A-37).
4. **C-Ap-FR, Treinamento Físico Militar**: a célula "CH DA AVALIAÇÃO" está **em branco**; a CH 50 só fecha com 6 (p. B-49).
5. **C-Ap-HN, cabeçalho dos anexos**: *"do Of nº 11-12/2026, **da DEnsM**"* / *"da DensM"* (p. A-189 a A-194), onde o resto
   diz *"do CIAARA"*.
6. **C-Ap-HN, RCCM-MB**: 8 TA no cabeçalho do anexo C, e a lista dele começa com um item de 2 TA (p. A-193).
7. **C-Espc**: o código do documento difere do sistema em várias do C-Espc-FR (`IITFR-002` × `IITFR-003`, `MFMFR-003` ×
   `MFMFR-007`, …); a Topografia do C-Espc-HN tem o código **em branco** (já conhecido).
8. **PEND-033-2** (a grafia dos currículos de 2027): nenhum dos documentos de 2027 cita APOINST nem "Prática Oceanográfica /
   Topogeodésica"; só aparece **"PRÁTICA HIDROGRÁFICA"**, como UE 12 da Hidrografia do CAHO.
