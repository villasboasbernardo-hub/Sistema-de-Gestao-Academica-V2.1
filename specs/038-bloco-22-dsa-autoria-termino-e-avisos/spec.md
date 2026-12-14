# Spec 038 — Bloco 22: autoria, término da turma, APOINST e avisos do DSA

**Ramo:** `fix/BLOCO-22-dsa-autoria-termino-e-avisos` · **Aberta em:** 13/12/2026 · **Fluxo:** `/desenvolver` (um pedido
= uma spec = um PR) · **Origem:** as pendências `PEND-037-5` a `PEND-037-16` do Bloco 21
(`docs/correcoes/plano-de-correcoes-em-blocos.md`), que vêm dos achados do teste crítico
`docs/critica/2026-12-10-0350-dsa/` e `docs/critica/2026-12-10-0549-reteste2-dsa/`.

## 1. A ordem de Bernardo (13/12/2026), literal

- *"Abra o Bloco 22 com as pendências PEND-037-5 a 16 e estas decisões:"*
- *"TC-031: Operador pode registrar APOINST realizada pelo DSA; catálogo continua Admin/Encarregado."*
- *"TC-034: avisos do DSA no sininho (semana encerrada sem publicar; semana devolvida)."*
- *"TC-036: seletor com instrutores cadastrados + opção 'outro (nome livre)'."*
- *"Prioridade: TC-033 (quem lançou/alterou) e TC-037 (lançamento após o término), depois as demais."*

## 2. Os itens — o que muda, onde

| Pendência | Achado | O que estava errado | O que muda | Onde |
|---|---|---|---|---|
| PEND-037-15 | **TC-037** | O DSA aceitava lançar depois do término da turma sem dizer nada | **Alerta, nunca recusa** (D-2): a semana diz quais dias estão depois do término (ou antes do início); lançar e mover/editar para esses dias grava e devolve o aviso com a data | `lib/dominio/dsa/periodo-da-turma.ts`, `lib/acoes/dsa.ts`, `page.tsx` do DSA |
| PEND-037-12 | **TC-033** | Nenhuma tela dizia quem lançou ou alterou; o histórico da versão sem autor para quem não lê `usuarios` | O cartão diz *"Lançado por … em …"*, *"Alterado por … em …"* e *"Alteração em rascunho por … em …"*; quem só lê (Chefe, semana sem permissão de lançar) abre um **cartão de leitura** com a mesma linha; o autor que o perfil não lê é *«outra conta»* (C-22), também nas versões | `lib/dominio/dsa/autoria.ts`, `app/…/dsa/autoria.ts`, `AutoriaNoCartao`, `PainelDeLancamento`, `AcoesDoBloco`, `publicacao.ts` |
| PEND-037-10 | **TC-031** | O «Cumpre» só oferecia AEC prevista e APOINST planejada; o evento do catálogo do PROENS ficava sem lançamento | O «Cumpre» (formulário e cartão) oferece os **eventos do catálogo vinculados à turma** (ativos, sem cancelada/não realizada); o lançamento grava `apoinst_evento_id` — a situação do evento já sai dele (`vw_apoinst_eventos_execucao`). A ação confere que o evento é da turma. **Sem migration**: a coluna existe desde a spec 035 e o Operador já grava atividade; o catálogo e a RPC de vínculo seguem com Admin e Encarregado | `lib/dominio/atividades/lancamento-de-atividade.ts`, `lib/validacao/dsa.ts`, `lib/acoes/dsa.ts`, `leitura-do-lancamento.ts` |
| PEND-037-13 (= PEND-037-1) | **TC-034** | Os Avisos não falavam do DSA | Módulo **DSA** na central de avisos: *semana encerrada sem publicar* (D-4) e *semana em alteração* (a «devolvida», D-5), com link para o DSA da semana | `lib/dominio/dsa/avisos-do-dsa.ts`, `lib/dominio/avisos/central.ts`, `app/(app)/avisos/` |
| PEND-037-14 | **TC-036** | «Demais instrutores» era texto livre fora da aula | Seletor canônico do cadastro **e** «Outro (nome livre)»; a gravação segue em `outros_instrutores` (até 5 nomes, como no papel); o nome livre ainda no campo vai junto | `lib/dominio/dsa/demais-instrutores.ts`, `DemaisInstrutores.tsx` |
| PEND-037-8 | **TC-028** | Responsável da avaliação sem sugestão, sem rótulo visível, recusa só no pé | Sugestão pelo designado da disciplina (a mesma `preencherLancamento`), rótulo visível no seletor, e a recusa do servidor repetida junto do campo dela | `FormularioDeLancamento`, `ResponsavelOuNomeLivre` |
| PEND-037-8 | **TC-029** | Tipo exigido mesmo com item; «Nao informado (execucao orfa)» oferecido | O tipo vem do instrumento do item quando há correspondência (D-7); a marcação da carga sai da lista oferecida (o dado não muda) | `lib/dominio/dsa/tipo-da-avaliacao.ts` |
| PEND-037-11 | **TC-032** | Desativar em Atividades confirmava e o servidor recusava (semana publicada) | Na semana publicada e fora de alteração, *Desativar* fica indisponível com o caminho (*Editar* abre o DSA; «Fazer alteração») | `lib/dominio/dsa/semanas-travadas.ts`, `app/(app)/atividades/` |
| PEND-037-6 | **TC-025** | `aria-expanded` no `<tr>` de uma `grid` (×21); `<span>` dentro do `<dl>` da ficha (dlitem ×10, definition-list ×1) | O atributo vai para a primeira célula (o `<tr>` fica com `data-expandida`); os pares do `<dl>` viram `<div>` | `components/ciaara/tabela-densa.tsx`, ficha da turma |
| PEND-037-16 | **TC-013** | 12 `<dt>` da ficha com `--texto-tenue` (4,17:1) | `--texto-suave` nos `<dt>` e nos rótulos dos indicadores e do rodapé | `Rotulo.tsx`, `DisciplinasDaTurma.tsx` |
| — (CI da `main`) | **Data que vence na semente** | O CI da `main` sobre `be825aa` (run `49188496969`, 14/12/2026) reprovou 4 casos de `curso-pagina.spec.ts`: a «turma corrente» da semente (`cursos-de-teste.ts`) terminava em `2026-12-11` | O término dela passa a ser o maior entre a data de antes e hoje + 120 dias; o que cada caso prova não muda (§4, `PEND-038-4` para as demais sementes) | `tests/e2e/cursos-de-teste.ts` |
| PEND-037-5, PEND-037-9 | TC-? (desempenho) | Ficha > 2 s; ações do DSA lentas | **Não medido neste bloco** — fica pendência (§5) | — |
| PEND-037-7 | TC-026 | Ferramenta do crítico | **Fora**: não é produto | — |

## 2.1 Volta 1 do portão (reteste de 13/12/2026, `docs/critica/2026-12-13-2336-reteste-bloco22-dsa/`, sobre `1649bf5`)

Resolvidos: TC-037, TC-031, TC-034, TC-036, TC-028/029, TC-032, TC-025, TC-013 (resto). TC-033 parcial. Os achados novos:

| Achado | Gravidade | O que estava errado (medido pelo crítico) | O que muda |
|---|---|---|---|
| **N1** | bloqueia | Quem só lê (e o Operador na semana publicada) recebia **dois** diálogos juntos — o cartão de leitura e o de edição, com Gravar/Excluir terminando em recusa —, e a árvore de acessibilidade ficava vazia. Regressão do próprio bloco | O diálogo de edição abre só com `podeMexer`, o mesmo do de leitura ao contrário (`PainelDeLancamento`). E2E com o perfil `visualizacao`, visto vermelho antes (`getByRole("dialog")` contava **0**) |
| **N2** | atrapalha | «Alterado por» dizia quem **salvou** (salvar a minuta/alteração é `UPDATE`, e `editado_por` carimba todo `UPDATE`) | A frase diz o que o carimbo mede: **«Última gravação por … em …»**, e só quando a gravação é posterior à criação (D-9). «Quem mudou o conteúdo» à parte exigiria coluna nova — `PEND-038-5` |
| **N3** | atrapalha | «Alteração em rascunho por …» continuava depois de a alteração ser salva e publicada (o rascunho fica inativo) | A leitura traz `status`; rascunho inativo (`inativo`/`cancelada`) sai da autoria (`autoria.ts`) |
| **N4** | atrapalha | O aviso dizia «semana 49» (ISO, período até sábado) e o DSA aberto, «Semana 48 de 50» | O aviso usa `semanaDoCurso` — o mesmo número e o mesmo período (segunda a sexta) da tela; a ISO fica só na chave e no endereço |
| **N5** | cosmético | «Lançar o Estudo Individual da semana» depois do término não trazia o alerta do TC-037 | A ação devolve `alertaDoPeriodo` (o primeiro dia lançado fora do período), e a resposta o mostra |
| **N6** | cosmético | «Salvar alteração» mostrava duas frases quase iguais (a resposta e a linha fixa) | A resposta passa a *"Alteração salva."*; a consequência fica só na linha fixa `alteracao-salva` |

**Volta 2 (14/12/2026, `docs/critica/2026-12-14-0048-reteste2-bloco22-dsa/`, sobre `b9b121c`, mesma cópia): PASSOU** — N1 a
N6 e TC-033 resolvidos, sem recaída nos demais, nenhum achado novo, 0 requisições bloqueadas. Não testado na volta 2: 390 e
1920 px, teclado no cartão de leitura, impressão; a recusa do responsável junto do campo (TC-028) nunca foi provocável.

## 3. Decisões tomadas por padrão *(adotadas pela recomendação — Bernardo confere no fim)*

- **D-1 (TC-033):** o autor sai do carimbo do banco (`criado_por`/`editado_por`, `app.set_auditoria()`), o nome de
  `usuarios` pelo padrão C-22 da ficha (`nome_exibicao ?? nome`); quem não lê `usuarios` vê *«outra conta»*; sem
  carimbo (carga da v2.0), *«sem autor registrado (carga ou sistema)»*. **Sem mudança de RLS.** A leitura é separada
  da semana (uma falha nela não recusa a tela nem o papel; o cartão diz que não leu).
- **D-2 (TC-037):** **alerta, nunca recusa** (`RN-DEG-02`, regra 6): o término é cadastro e pode estar errado; o
  aviso nomeia a data e onde corrigi-la (*Editar turma*). Alternativa não adotada: recusar como o dia fora da etapa
  presencial (D-DSA-2), que é regra aprovada; o término não tem regra de recusa escrita.
- **D-3 (TC-031):** o evento do catálogo é o **terceiro** vínculo do «Cumpre», no máximo um no total; escolher um
  apaga os outros. A conferência «o evento é desta turma» é da Server Action (a coluna não tem gatilho); um gatilho no
  banco seria migration que ALTERA (portão 9.4) e não foi feita.
- **D-4 (TC-034, encerrada sem publicar):** encerrada = o sábado da semana passou; dentro do período da turma (e da
  etapa presencial, quando cadastrada); só turma ativa, não arquivada, não EAD pura. **Não é o histórico inteiro**: a
  última semana encerrada, e, desde a primeira publicação da turma, toda semana encerrada sem publicar — a trilha nasceu
  em 10/2026, e avisar cada semana anterior poria centenas de avisos que ninguém vai publicar.
- **D-5 (TC-034, «semana devolvida»):** o sistema não tem o verbo «devolver»; o estado em que a semana publicada volta
  a ser mexida é *Em alteração* (RP-5). O aviso é *"DSA da semana N em alteração"* desde o `alteracao_iniciada` sem
  `alteracao_publicada` depois. Se «devolvida» for outra coisa (um revisor devolvendo para correção), é regra nova.
- **D-6 (TC-036):** o escolhido do cadastro grava o **nome como sai no papel** (`nomeParaDsa`), não o id — o id seria a
  junção da `PEND-014-1` (migration). O seletor oferece o cadastro ativo inteiro (fora da aula não há habilitação).
- **D-7 (TC-029):** o item só sugere o tipo quando o nome do instrumento é o nome de um tipo (Prova Escrita, Prática,
  Oral) ou é trabalho (→ Trabalho); Prova Mista e os demais não têm tipo correspondente, e a pessoa escolhe.
- **D-9 (reteste N2):** o carimbo de edição é **a última gravação**, não «a última alteração do conteúdo»: salvar e
  publicar também gravam. A frase passou a dizer isso. Separar «quem mudou» de «quem salvou» exigiria uma coluna nova
  (migration que acrescenta), fora deste bloco.
- **D-8 (TC-032):** a lista não oferece *Desativar* na semana travada; *Editar* (que abre o DSA da semana) continua.

## 4. Fora do escopo e pendências novas

- **TC-026 (PEND-037-7):** é da ferramenta do crítico (`scripts/critico/`), não do produto.
- **PEND-038-1:** PEND-037-5 e PEND-037-9 (desempenho da ficha e das ações do DSA) **não foram consertadas** neste bloco.
  Medido pelo reteste de 13/12/2026 sobre a cópia `remoto-20261213-215641.sql`: ficha na 1ª visita 0,65–7,0 s (11 de 16
  acima de 2 s), nas seguidas 0,85–1,92 s, com o servidor em 115–322 ms e o resto no navegador; Salvar minuta 1,50–2,04 s,
  Publicar 1,81 s, Salvar/Publicar alteração ~1,95 s (antes, 2,5–3,2 s). A meta segue a da spec 037 (≤ 2 s).
  **Volta 2** (14/12/2026, mesma cópia, **baixa confiança** — a máquina oscilava): Salvar minuta 2,44/2,85 s; Salvar alteração 2,22 s; Publicar alteração 3,11 s; Estudo Individual da semana 2,16 s; Fazer alteração 1,59 s; `/avisos` 2,4–2,7 s; ficha 2,8–3,5 s; DSA 3,0–5,2 s; servidor < 180 ms, o resto no navegador.
- **PEND-038-2:** o evento do catálogo no «Cumpre» não tem conferência **no banco** (só na Server Action). Um gatilho
  seria migration que altera — portão.
- **PEND-038-4:** **as outras sementes com término em dezembro de 2026.** Medido no run `49188496969` (14/12/2026):
  as de término `2026-12-11` (`dsa-cartao-do-papel`, `dsa-rodape-do-papel`) já tinham vencido e **passaram** — não
  dependem de hoje. As de `2026-12-15` (`dsa-semana-do-curso`) e `2026-12-18` (`dsa-de-teste`, `dsa-sete-tempos`,
  `dsa-ver`) **não podem ser provadas antes de vencerem**: as asserções delas sobre o período (*"14 de 50"*, *"37
  semanas"*, a semana 53 fora do curso) são de data fixa e não mudam com hoje, e o caso que depende de hoje
  (`bloco-11-dsa`, a semana livre à frente) já move o término sozinho. Mexer nelas sem medir trocaria um risco por
  outro. **E a virada para 2027 é maior**: toda semente é de `ano_letivo` 2026, e o ano padrão das telas é o de hoje
  (RT-6). Conferir com um CI da `main` depois de 19/12/2026 e antes de 01/01/2027. **Medido no CI do PR #119 (run `49209681151`, 14/12/2026):** `dsa-imprimir.spec.ts:365` reprovou porque a semana «duas à frente» de hoje atravessa o ano e a linha traz as datas inteiras (*"28/12/2026 a 01/01/2027"*); consertado neste ramo (o ano depois da segunda-feira passou a ser opcional na asserção). Os demais 668 casos passaram.
- **PEND-038-5:** «quem mudou o conteúdo» separado de «quem gravou por último» (reteste N2): pede coluna própria, gravada
  só pela edição — migration que acrescenta.
- **PEND-038-3:** a mesma linha expansível de `app/(app)/cronograma/TabelaDoAno.tsx` (`aria-expanded` em `<tr>`) não é
  a tabela densa e não foi tocada.
