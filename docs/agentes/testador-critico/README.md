# Testador crítico — como funciona

O testador crítico é um subagente do Claude Code (`.claude/agents/testador-critico.md`) que usa o
SIS11 como os usuários da Divisão de Administração Acadêmica vão usar e devolve um relatório de
problemas e melhorias. Ele é o primeiro de uma dupla: o **desenvolvedor** (próximo agente) vai ler o
`achados.json` e propor as correções. Por enquanto, o relatório vem para o Bernardo.

## Onde ele roda

**Sempre no computador, nunca no remoto.**

| Peça | Onde |
|---|---|
| Banco | Supabase local, restaurado a partir de uma cópia nova do remoto (só leitura no remoto, pelo rito de backup) |
| App | Next.js local (`pnpm dev` ou o build de teste, na porta documentada no `CLAUDE.md`) |
| Navegador | Playwright, só em `localhost` |
| Usuários | Contas de teste locais, uma por perfil, criadas por script de semente local |
| Internet | Não usa. Nenhuma página externa, nenhuma URL da Vercel, nenhum `--linked` |

O que ele grava no banco local (DSA lançado, turma excluída, publicação) não sai do computador. Ao
fim de cada rodada, o banco local volta ao estado da cópia.

## Onde ele entra no fluxo de trabalho

```
pedido do Bernardo → /corrigir ou épico (Claude Code) → testes e CI verdes
                → cópia nova do remoto no local → /testar-critico entrega:<PR>
                → relatório → (futuro: agente desenvolvedor corrige) → /testar-critico reteste:<pasta>
                → sem achado "bloqueia" em aberto → push / db push / merge
```

Regra de passagem (portão): **não vai para o remoto** uma entrega com achado de gravidade
`bloqueia` em aberto. Achados `atrapalha` e `cosmético` podem seguir, desde que estejam no plano de
correções.

## Preparação do ambiente (passo a passo)

> Os comandos exatos estão em `docs/agentes/testador-critico/infraestrutura.md`
> (`scripts/critico/preparar_rodada.mjs` e `encerrar_rodada.mjs`; app de teste na porta 3200).

1. Conferir que `.env.local` e o ambiente do script apontam para `127.0.0.1`/`localhost`. Se não, parar.
2. Restaurar a cópia mais recente do remoto no banco local (script documentado no `CLAUDE.md`; hoje
   `python -X utf8 -m scripts.manutencao.dado_do_remoto`). Se a cópia tiver mais de 24 h, tirar uma nova
   pelo rito (backup `--somente-copia`, só leitura).
3. Rodar a semente dos usuários de teste locais: `critico.<perfil>@teste.local`, um por perfil
   existente no sistema, todos com a mesma senha local guardada em `.env.local`
   (`CRITICO_SENHA_LOCAL`). O script recusa rodar se a URL não for local.
4. Subir o app local e esperar responder.
5. Criar a pasta da rodada: `docs/critica/AAAA-MM-DD-HHMM-<escopo>/` com `capturas/`.

## Saídas de cada rodada

```
docs/critica/AAAA-MM-DD-HHMM-<escopo>/
  relatorio.md      ← para o Bernardo ler (formato em modelo-relatorio.md)
  achados.json      ← para o agente desenvolvedor (mesmo conteúdo, estruturado)
  metricas.json     ← cliques, tempos, contagens por tarefa e por tela
  capturas/         ← fora do git (dados reais)
```

`docs/critica/**/capturas/` fica no `.gitignore`. O `relatorio.md` e o `achados.json` podem ir para o
git, porque não têm nomes de pessoas.

## Comandos

| Comando | O que faz |
|---|---|
| `/testar-critico` | O que mudou desde a última rodada + os 3 roteiros principais |
| `/testar-critico dsa` | Um módulo (dsa, turmas, cronograma, apoinst, avaliacoes, atividades, instrutores, cursos, admin, inicio) |
| `/testar-critico persona:encarregado` | Todos os roteiros de uma persona |
| `/testar-critico entrega:<PR ou spec>` | Só o que aquela entrega mexeu, com todas as personas afetadas |
| `/testar-critico tudo` | Todas as personas e todos os roteiros (demorado) |
| `/testar-critico reteste:<pasta>` | Refaz os achados de uma rodada e marca o que foi resolvido |

## Como evoluir o agente

O Bernardo vai rodar, ler o relatório e apontar o que achou fraco (crítica rasa, falso positivo,
faltou olhar X). Cada ajuste entra nestes arquivos, não no prompt do comando:
- persona errada ou incompleta → `personas.md`;
- critério faltando ou peso errado → `criterios.md`;
- tarefa faltando → `roteiros.md`;
- formato ruim → `modelo-relatorio.md`.
Registre no fim deste arquivo, em "Histórico de calibração", a data e o que mudou.

## Histórico de calibração

- 2026-12-09 — versão inicial.
- 2026-12-09 (spec 036, Bloco 20) — os nove perfis conferidos contra `perfil_permissao` e a coluna "Perfil" de
  cada persona ajustada; "Coordenador de curso" passa a "Encarregado de Curso"; personas novas para
  `chefe_departamento_ensino` (7) e para os dois da Orientação Pedagógica (8), com tarefas **propostas** em
  `roteiros.md` (H1–H2, P1–P3), metas a confirmar; o Regimento Interno não está na pasta — a fonte local é o
  documento 01 §1.1, §2.2 e §2.4; anonimização por padrão em tudo o que `percorrer.mjs` grava
  (`scripts/critico/anonimizar.mjs`, PEND-036-1).
