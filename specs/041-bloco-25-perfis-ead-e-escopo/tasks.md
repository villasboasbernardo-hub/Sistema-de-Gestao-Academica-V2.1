# Tarefas — spec 041 (Bloco 25)

- [x] T001 Mapear o «acesso só EAD» e o que lê dado de turma (spec §2 e §4)
- [x] T002 Migration 1: os dois valores do enum
- [x] T003 Migration 2: alcance por modalidade, policies, funções de dono e matriz
- [x] T004 Domínio, ação e tela: rótulos, escopo fixo, aviso de alcance em Cursos
- [x] T005 pgTAP `161` e os arquivos que listam perfis
- [x] T006 RLS com sessão real, por módulo (`escopo-ead.test.ts`); defeito deliberado: `app.so_ead()` devolvendo falso
      reprova 29 dos 31 casos
- [x] T007 Contagem antes e depois, 17 combinações de perfil e escopo
- [x] T008 e2e: os dois perfis no cadastro, com o escopo fixo
- [x] T009a Portão do crítico, volta 1: sem turma presencial vazada; 1 bloqueio (sala ocupada saía livre) e 7 achados
      deste bloco, corrigidos menos o dos avisos de instrutor (D-10, decisão)
- [x] T009b Portão do crítico, volta 2: os sete achados corrigidos, nenhum novo
- [x] T010 PR #122, CI e preview
- [x] T011 Aplicação no remoto em 15/12/2026, com o "aprovado" de Bernardo (portão 9.4), e merge em `e465205`
- [ ] T012 Cadastrar pela tela uma conta com cada perfil novo, em Production — de Bernardo
