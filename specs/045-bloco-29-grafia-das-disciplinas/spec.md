# Spec 045 — Bloco 29: uma grafia só para os nomes das disciplinas

**Origem:** item 9 das correções de 15/12/2026 (spec 044). **Situação:** migration pronta, **não aplicada**; espera o "aprovado" de
Bernardo Villas Boas sobre a lista final.

## Pedido

> "Padronizar a grafia dos nomes de disciplinas iguais (dois pontos, traço etc.). Mexe no banco: me mostrar antes de aplicar."

## Decisões

- **D-1 (Bernardo, 16/12/2026):** usa-se **traço** (« - »), e não dois pontos.
- **D-2 (por padrão):** o rótulo do cronograma que copiou o nome antigo letra por letra muda junto. Subitem e rótulo escrito de outro
  jeito ficam. O DSA publicado fica como foi publicado.
- **D-3 (a confirmar com a lista):** «RETROSPALHAMENTO» passa a «RETROESPALHAMENTO» (C-Esp-ALH), como o cronograma já escreve.
- **D-4 (a confirmar):** ficam separadas, na CAHO, Metodologia da Pesquisa Científica × Metodologia da Pesquisa, e Levantamento
  Hidrográfico × Hidroceanográfico de Fim de Curso: no currículo de 2027 a disciplina mudou de nome.
- As avaliações planejadas não mudam: têm grafia própria e casam por abreviação.

## Medição (leitura do remoto em 16/12/2026; prova na cópia local, desfeita ao fim)

| | Antes | Depois |
|---|---|---|
| Disciplinas | 293 | 293 |
| Nomes distintos por curso | 229 | 184 |
| Nomes com ponto no fim, espaço sobrando ou dois pontos | 233 | 0 |
| Grupos de «mesma disciplina» (decidem a habilitação) | 181 | 181 |

Mudam **239** nomes (208 só perdem ponto ou espaço) e **191** rótulos do cronograma. Rodar de novo não muda nada. A `reversao.sql`
devolveu nomes, rótulos e autoria idênticos.

## Migration

`20261216190000_grafia_das_disciplinas.sql`, só dado, num bloco único. A lista completa, com antes e depois, está nela.
