# Plano — spec 041 (Bloco 25)

1. **Banco (PORTÃO 9.4: muda policy, função de alcance e permissão):**
   - `20261215183223_perfis_da_divisao_de_ead.sql` — os dois valores do enum, em arquivo próprio: valor novo de enum não se
     usa na transação que o cria.
   - `20261215183224_escopo_ead_e_semipresencial.sql` — `app.so_ead()`, `app.usuario_ve_turma(turma_id)`, as funções de
     alcance, as policies que não passavam por elas, as funções de dono que respondiam por turma e a matriz dos perfis.
   - Reversão: no cabeçalho da segunda. O valor de enum não se retira no PostgreSQL; sem conta nem linha na matriz, fica
     inerte.
2. **Domínio:** `perfis.ts` (rótulos e divisão), `exigencias-do-perfil.ts` (o escopo obrigatório dos dois perfis).
3. **Ação:** `lib/acoes/usuarios.ts` grava o escopo imposto pelo perfil.
4. **Telas:** o campo de escopo fixo no cadastro e na edição; o aviso de alcance recortado em Cursos.
5. **Verificação:** tipos, lint, unidade, pgTAP, RLS com sessão real, contagem antes e depois, e2e dos arquivos tocados.
