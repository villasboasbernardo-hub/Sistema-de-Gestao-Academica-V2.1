# Spec 034 — Bloco 19: os currículos de 2027 (C-Ap-HN, C-Ap-FR, CAHO) a partir dos documentos oficiais

**Pedido:** Bernardo Villas Boas, 07/12/2026, pelo `/corrigir` — *"Carga dos currículos novos (C-Ap-HN, C-Ap-FR, CAHO) e das
UEs dos C-Espc, a partir dos documentos oficiais da DEnsM/CIAARA. Próximo número de bloco livre. Rodar sozinho, com UMA
parada obrigatória (passo 2)."*
**Passo 2** conferido por Bernardo em **07/12/2026** — *"OK nas recomendações D-1 a D-11, com estes detalhes"* (§4).
O pareamento medido está em [`passo-2-pareamento.md`](passo-2-pareamento.md).
**Ramo:** `feat/BLOCO-19-curriculos-2027`, **empilhado sobre `feat/BLOCO-18-atividades`** (`e0d3f99`, PR #113, em
conferência): as migrations do Bloco 18 já estão no remoto (105 e 105), e um ramo saído da `main` divergiria do histórico
do remoto no `db push`; o formato das AEC previstas que o pedido cita é o do Bloco 18.
**Banco:** uma migration de **dado** que **só acrescenta** (regra 9.4, emenda de 19/10/2026), gerada dos CSV revisados; e os
PDFs no balde `curriculos` por script, com autorização nominal (item 5). **Nenhuma regra `RN-` muda; o papel do DSA não muda.**

## 1. O problema

Os currículos de 2027 do C-Ap-HN e do C-Ap-FR (Of nº 11-12/2026 do CIAARA) e do CAHO (Anexo A, ODT) mudam carga, duração,
disciplinas e AEC/TAD/TR; as turmas de 2027 vão segui-los. O sistema tem um currículo por curso (o de 2026); o caminho que o
Bloco 6 deu para o currículo novo (RC-7, *Novo currículo* = cópia do vigente, editada à mão) obrigaria a redigitar centenas de
linhas. A carga lê o documento oficial e cria o currículo N+1 com vigência 01/01/2027 (futuro até lá, RC-2/RC-3).

## 2. Paridade ou novidade (regra 3)

**Dado, não funcionalidade:** nenhuma tela, ação ou regra nova. A carga usa o modelo de currículo do Bloco 6 (RC-1 a RC-12)
como ele é. **Contenção de escopo (regra 2):** o currículo e o DSA são da CIAARA-11.

## 3. A triagem — o pedido, item a item

| # | Item | Situação |
|---|---|---|
| 1 | Extração do plano de curso de cada documento, com procedência, e conferência reexecutável | **Feito** (`extrair_curriculos_novos`, `conferir_curriculos_novos` — 79 de 79 disciplinas fecham; 2 divergências do documento registradas com página) |
| 2 | Pareamento documento × sistema e o impacto nas turmas de 2027 — **PARADA** | **Feito e aprovado** (07/12/2026) |
| 3 | Um currículo novo por curso (C-Ap-HN, C-Ap-FR, CAHO), vigência 01/01/2027, sem trocar turma | **Feito** (migration `20261207200144_curriculos_2027.sql`) |
| 4 | UEs dos C-Espc no currículo em uso | **Sem objeto** — os documentos dos C-Espc (Of nº 10-82/2024) são por **competência** e **não têm UE**; os C-Espc já estão marcados `competencias` por isso (D-1). Nada mexido nos C-Espc |
| 5 | PDFs no balde `curriculos` | **Feito** para os três currículos novos (o do CAHO convertido do ODT pelo LibreOffice, D-10). Os C-Espc: **já estava feito** — os PDFs são os mesmos (md5) carregados pelo Bloco 18 |
| 6 | Migration de dado versionada, gerada dos CSV, idempotente, que se abstém sem cadastros e serve ao ETL; rito do remoto | **Feito** (ETAPA 6d do ETL; idempotência, reversão e efeito zero no existente provados) |

## 4. Decisões (Bernardo Villas Boas, 07/12/2026 — nominais)

- **D-1** · Os três currículos novos seguem o documento. **C-Ap-HN e C-Ap-FR nascem SEM UE e por competências**
  (`curriculo_modelo = 'competencias'`, como os C-Espc), para o DSA das turmas de 2027 lançar sem UE — com teste. **O CAHO
  nasce com as 131 UEs.** O item 4 fica **sem objeto**; os C-Espc não são tocados.
- **D-2** · O código da disciplina é o **oficial do documento** (`HN-2701-0338`, `FR-2701-1210`; o CAHO, o romano). A
  Navegação Astronômica fica com o do quadro-resumo, `HN-2107-0510` (o índice diz `HN-2707-0510` — §6).
- **D-3** · O nome é o do documento; o *Nome no DSA* vem da linhagem.
- **D-4** · "Redes Elétricas Oriundas de Diversas Fontes" (C-Ap-FR) abre **linhagem nova**.
- **D-5** · As habilitações de instrutor são **copiadas** nas disciplinas que reaproveitam a linhagem.
- **D-6** · As regras de avaliação (`avaliacoes_planejadas`) **não** são copiadas.
- **D-7** · Só entram as avaliações do currículo **lidas sem dúvida**; as **32** restantes vão numa lista no relatório
  (`scripts/etl/dados/curriculos_novos/avaliacoes_em_duvida.csv`) para Bernardo cadastrar pela tela.
- **D-8** · O CAHO não declara dias nem TAD: os dias vêm do currículo atual (350); sem limite de TAD.
- **D-9** · Período, ordem, local, técnica, prioridade e modo de atribuição vêm da linhagem; a linhagem nova nasce sem.
- **D-10** · O ODT do CAHO é convertido para PDF pelo LibreOffice (`soffice --headless --convert-to pdf`) numa pasta
  temporária **fora do repositório** e carregado no currículo novo do CAHO.
- **D-11** · O dia parado de 01/01/2027 da C-Ap-HN 2027 (que impede a troca de currículo dela) é de Bernardo, pela tela.
  **Nenhuma turma troca de currículo.**
- **Vigência** dos três: **01/01/2027**.

### Clarifications (adotadas por padrão — Bernardo confere no fim)

- **C-1** · O ramo é empilhado sobre o #113 (Bloco 18), não sobre a `main` — o motivo está no cabeçalho.
- **C-2** · A linhagem antiga é achada pela **chave natural** (disciplina: currículo vigente na véspera + código; UE: disciplina
  + número; avaliação: disciplina + instrumento + número; AEC: currículo + nome), nunca pelo código gerado — os códigos
  `UE-`/`AVC-`/`AEP-` saem de sequência e não coincidem entre o remoto e o banco local do ETL. A que não achar abre linhagem
  nova e é **contada** no aviso da migration; no remoto a conferência exige zero.
- **C-3** · Os dois extratores existentes (UE e avaliação) passam a abrir o arquivo por `leitura_de_documento.py` (PDF ou
  ODT); o leitor de avaliações aceita também a seção numerada ("1- Avaliação da Aprendizagem:") e o título sem a palavra
  PLANO. A saída deles sobre os 24 PDFs de 2026 ficou **idêntica byte a byte** (provado antes e depois).
- **C-4** · A página citada do CAHO é a **impressa no índice** do documento (a do ODT é aproximada).
- **C-5** · "Uma cópia só do remoto": a cópia `remoto-20261207-135033.sql` serviu a todas as medições; o **backup do rito**
  antes do `db push` é a única leitura pesada do remoto depois dela; a conferência pós-aplicação é só por consultas leves.

## 5. Critérios de sucesso

- **SC-1** · O remoto ganha **três** currículos (versão 3 — o 2 foi descartado pela tela em 07/12/2026 —, vigência 01/01/2027): C-Ap-HN 18 disciplinas/1.145 TA, 0 UE,
  `competencias`; C-Ap-FR 9/535, 0 UE, `competencias`; CAHO 21/1.668, 131 UEs, `unidades_de_ensino`. Avaliações 25/14/39;
  limites AEC/TR/TAD do documento; AEC previstas 4/4/10; PDF de cada um igual (md5) ao arquivo.
- **SC-2** · **Nenhuma linha existente muda** — a impressão digital do conteúdo das 14 tabelas e views que a carga toca ou
  alimenta, tirada antes e depois sobre a cópia do remoto, é **idêntica**; nenhuma turma segue um currículo de 2027.
- **SC-3** · Uma turma num currículo por competências sem UE **grava aula sem UE** (disciplina + tópico, D-DSA-1) e recusa a
  aula sem UE e sem tópico — pgTAP `157`, nas duas bases (limpa e carregada).
- **SC-4** · Idempotente (segunda execução: os três pulados); reversão provada numa base descartável (volta à impressão
  digital de antes); o ETL local aplica o mesmo arquivo (ETAPA 6d) e sai **0**.

## 6. O que parece estranho nos documentos (listado, não corrigido — regras 1 e 3)

Ver [`passo-2-pareamento.md`](passo-2-pareamento.md) §7: atos de aprovação sem data; `HN-2107-0510` × `HN-2707-0510` e dois
"TOTAL DE TA" na Navegação Astronômica; o total impresso do Inglês Técnico (17 × 16); a CH da avaliação em branco no TFM do
C-Ap-FR; o cabeçalho "da DEnsM" nos anexos do C-Ap-HN; a RCCM-MB com 8 TA; códigos dos C-Espc diferentes do sistema.
