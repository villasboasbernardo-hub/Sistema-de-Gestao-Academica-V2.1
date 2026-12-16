-- =====================================================================================================
-- Bloco 28 (spec 044), item 12 — a categoria com uma grafia só. ALTERA DADO DE CADASTRO
-- Data local do responsável: 16/12/2026.
--
-- ⚠️ PORTÃO 9.4: muda dado em uso. Não vai ao remoto sem o "aprovado" de Bernardo Villas Boas. Antes, depois e reversão:
--    `specs/044-…/banco.md` §6.
--
-- `Militar da Ativa` vira `Militar da ativa`, e `SCNS` vira `Servidor Civil`. Só muda a linha que ainda tem o texto antigo. A tela
-- já lê as duas grafias como a mesma, então esta migration pode entrar em qualquer ordem com o código.
--
-- ⚠️ O gatilho da auditoria fica desligado só aqui: ele trocaria por vazio o autor da última edição de cada ficha.
-- =====================================================================================================
alter table public.instrutores disable trigger trg_instrutores_auditoria;
update public.instrutores set categoria = 'Militar da ativa' where categoria = 'Militar da Ativa';
update public.instrutores set categoria = 'Servidor Civil' where categoria = 'SCNS';
alter table public.instrutores enable trigger trg_instrutores_auditoria;
