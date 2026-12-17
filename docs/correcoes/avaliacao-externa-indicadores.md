# Avaliação Externa — os indicadores das planilhas do Drive

Levantado em 17/12/2026 a pedido de Bernardo Villas Boas (resposta 12 da rodada dos agentes), das planilhas de 2026 na pasta
«AVALIAÇÃO EXTERNA 2026» do Drive: **1 – Dimensão Corpo Docente** (ATU 30JUL2026), **2 – Dimensão Corpo Discente** (29JUL2026) e
**3 – Dimensão ODP** (ATU 22JUL). A **4 – Infraestrutura e Serviços de Apoio** fica de fora, por decisão dele.

⚠️ Aqui estão só as **perguntas** (o indicador, com o item do RotA). As planilhas trazem nomes, NIP, CPF e contatos de docentes e
alunos: nada disso vem para o repositório.

A coluna **No SIS11** diz de onde o sistema já pode tirar o número: **sim** (já está no banco), **Alunos** (depende do épico 4),
**cadastro** (dado do instrutor que ainda não temos) ou **fora** (vem de outro setor ou de outro sistema).

## 1. Dimensão Corpo Docente (informante: CIAARA-11, com SOP e Pessoal)

| Item (RotA) | Indicador | No SIS11 |
|---|---|---|
| 1.1.1 itens 1 a 3 | Titulação: total de docentes por escolaridade (médio, graduação, pós lato sensu, mestrado, doutorado); com C-Ap; com C-ExpTE, C-Esp-DID ou licenciatura plena | cadastro (escolaridade e cursos do instrutor) |
| 1.1.1 item 4 | Treinamento de qualificação: docentes apresentados no ano × docentes que fizeram o treinamento | cadastro (data de início da prática docente) |
| 1.1.2, 1.1.3 e 1.1.4 item 1 | Experiência: docentes com 3+ anos no nível de ensino (ou 1+ na OM); instrutores com 2+ anos na área técnico-profissional; formação na área das disciplinas | cadastro; a habilitação (disciplinas) já é **sim** |
| 1.1.4 itens 3 e 4 | Praças instrutores, e praças não instrutores, com AMC ≥ 8,0 (DGPM-310) | fora (Pessoal) |
| 1.2.1 | Produção intelectual nos últimos 3 anos (artigos, capítulos, apostilas, palestras) | cadastro |
| 1.2.3 | Desempenho em aula, nas atividades de ensino e na FADIP (conceito muito bom ou excelente) | fora (ODP) |
| 1.2.4 | Docentes que usam o tempo de permanência para reforço e recuperação de alunos (disciplina e data) | **Alunos** (reforço do aluno em BDA) |
| 1.3.1 itens 1 a 3 | Regime de trabalho (20 h, 40 h, DE) e se cumpriu a carga prevista; coordenadores em 40 h ou DE | cadastro (regime); a carga cumprida é **sim** (DSA) |
| 1.3.2 itens 1 a 3 | Estímulos: capacitação interna e externa no ano e nos últimos 3 anos | cadastro |
| 1.3.2 itens 4 e 5 | Tempo de permanência: cursos no tempo de permanência; palestra sobre o que aprendeu fora da MB | cadastro |
| 1.3.3 itens 1 e 2 | Dedicação: até duas disciplinas correlatas por vez; turmas de até 40 alunos | **sim** (habilitação, DSA e efetivo da turma) |
| Controle de carga horária | Tempos por instrutor, semana a semana, e o total | **sim** (DSA e cronograma do instrutor) |

## 2. Dimensão Corpo Discente (informante: Orientação Educacional)

| Item (RotA) | Indicador | No SIS11 |
|---|---|---|
| 2.1.1 item 1 | Média acadêmica: por curso, matriculados, trancados, desligados, alunos por especialidade e por curso, alunos com média ≥ mínima; alunos abaixo da mínima | **Alunos** (notas) |
| 2.1.1 itens 2 e 3; 2.1.2; 2.2.1 itens 1, 3 e 4 | Alunos com BDA: matriculados, trancados, fora de BDA, recuperados, prova de recuperação, reforço com o instrutor, monitoria, atendidos pelo SOE; por aluno: curso, disciplina, data, monitor, atividade de monitoria, docente do reforço, atividade de reforço, se fez recuperação e se recuperou | **Alunos** |
| 2.1.1 itens 4 e 5; 2.2.1 item 2 | Alunos com BDF (mesma ficha do BDA) | **Alunos** |
| 2.2.1 item 6 | Apostilas da bibliografia indispensável, por curso: código, nome, situação (digital, paiol, emprestada), data de aprovação e de validação | currículo (a disciplina já é **sim**; a apostila é cadastro novo) |
| 2.2.1 itens 5 e 7 | Bibliografia indispensável disponibilizada antes da disciplina; horas-aula para estudo individual | o EI já é **sim** (DSA); a bibliografia é fora |
| 2.2.2 item 1 | Pesquisa de satisfação por curso (sempre, quase sempre, raramente, nunca) | fora (pesquisa) |
| 2.3.1 itens 1 e 2 | Alunos sem falta disciplinar grave; alunos de formação com nota de conceito > 7,0 | **Alunos** |

## 3. Dimensão ODP (informantes: CIAARA-11, Orientação Pedagógica e coordenação)

| Item (RotA) | Indicador | No SIS11 |
|---|---|---|
| 3.1.1 item 1 | Total de disciplinas por curso, com código, nome e carga horária; disciplinas com objetivos de aprendizagem definidos | **sim** (currículo) |
| 3.1.2 item 1 | Projetos específicos e PLADIS aprovados e atualizados; ano do currículo em vigor por curso | currículo (o ano de vigência já é **sim**) |
| 3.2.1 item 1 | Calendário escolar: dias letivos previstos e cumpridos; licenças, feriados, início e término dos cursos | **sim** (calendário e turmas) |
| 3.2.2 item 1 e 3.3.3 item 3 | Quadro global das disciplinas: em andamento, não iniciadas, concluídas; CH cumprida integralmente; aferições feitas conforme a programação; resultado ao aluno em até 7 dias úteis; por disciplina: tipo de prova, data, status, data da vista, CH prevista e cumprida | **sim** (DSA, avaliações e vistas) |
| 3.2.2 item 2 | Palestras e atividades extraclasse previstas e realizadas, por curso | **sim** (palestras e AEC) |
| 3.3.1 | Conselho de Ensino: reuniões previstas e realizadas | fora |
| 3.3.2 itens 1 a 6 | Coordenação do curso: titulação, regime, carga de aulas, experiência e cumprimento das atribuições dos coordenadores | cadastro |
| 3.3.3 itens 1 e 2 | Arquivos de controle acadêmico organizados e informatizados (matrículas, trancamentos, conclusões) | **Alunos** |
| 3.3.3 item 4 | Pessoal técnico-pedagógico no SOE e no SOP | fora |
| 3.3.4 itens 1 a 4 | Atividades do PLANOP e do PLANOE; docentes abaixo de «muito bom» atendidos; alunos em BDA e BDF atendidos pela Orientação Educacional | **Alunos** e fora |
| 3.3.4 item 7 | Desempenho dos encarregados de turma | fora |

## O que isso diz ao plano

- O que já é **sim** pode virar relatório do épico 5 sem dado novo: carga horária por instrutor, quadro global das disciplinas,
  calendário, palestras e AEC, dedicação ao curso.
- A dimensão **Corpo Discente** inteira depende do épico 4 (Alunos): notas, BDA e BDF, reforço e monitoria.
- **Cadastro** do instrutor (escolaridade, cursos, regime, capacitações, produção) é o que falta para a maior parte do Corpo Docente.
