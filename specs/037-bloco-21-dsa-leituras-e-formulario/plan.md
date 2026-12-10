# Plano — spec 037 (Bloco 21)

Ordem de implementação, de dentro para fora (CLAUDE.md): `lib/dominio/` → `lib/acoes/` → `app/` → `components/`; o
banco primeiro, porque é a raiz (TC-001).

1. **Banco (PORTÃO 9.4, as duas):**
   - `20261210044529_alcance_uma_vez_por_consulta.sql` — duas funções novas (`app.cursos_alcancados()`,
     `app.turmas_alcancadas()`, `uuid[]`, `stable`, `security definer`, nunca `NULL`) e `alter policy … using` nas 63
     policies de leitura de `public` que chamavam `app.*`. **Mexe em RLS** → portão. O cabeçalho traz o texto anterior
     de cada policy (é o plano de reversão). Nenhuma policy de escrita, nenhuma de `DELETE`, nenhum privilégio muda.
   - `20261210045210_fim_de_curso_no_nome.sql` — dado (16 textos na cópia), idempotente, com `migracao_log`.
   - Reversão: as 63 policies voltam pelo texto do cabeçalho e as funções saem; o dado volta pelos valores *antes*
     gravados em `migracao_log`.
2. **Domínio:** `ordem-natural` (TC-012), `leitura-incompleta` (TC-002/004/005), `semana-escolhida` (TC-017),
   `publicacao` (`seloDaSituacao` com *Vazia*, `seloNaLista`), `abertura-da-moeda` (`destinoDepoisDoLogin`).
3. **Ação:** `publicarSemana` recusa retrato com leitura falha.
4. **Telas:** DSA (página, barra, painéis, formulário, diálogos), ficha da turma, `/turmas`, Início, login, raiz,
   cabeçalho.
5. **Documentos:** RD-5 e RD-6 emendadas, `regras-da-publicacao-do-dsa.md`, specs 024 e 028 com a nota da emenda.
6. **Verificação:** tipos, lint, formatação, unidade, build, pgTAP (base limpa), RLS, e2e dos arquivos tocados com 1
   processo; defeito deliberado em cada teste novo; medição das telas na cópia do remoto (≤ 2 s, 9 perfis).
