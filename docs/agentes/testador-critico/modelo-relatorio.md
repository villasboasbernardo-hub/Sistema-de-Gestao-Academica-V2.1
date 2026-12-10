# Modelo do relatório

## `relatorio.md`

```markdown
# Teste crítico — <escopo> — <AAAA-MM-DD HH:MM>

Base: cópia do remoto de <data/hora> · commit <hash> · ramo <ramo> · app local <porta>
Personas: <lista> · Tarefas: <n> · Telas visitadas: <n>

## Nota geral: <x,x>/10
| Persona | Nota | Pior tarefa |
|---|---|---|

## As 5 mudanças de maior impacto
1. **<título curto>** — <uma frase com o problema e o número> → <a mudança> (aceite: <critério>) · esforço P/M/G
2. …

## Achados
Contagem: bloqueia <n> · atrapalha <n> · cosmético <n> · questiona decisão <n>

### TC-001 · <título> · <gravidade> · <categoria>
- **Persona / tarefa:** <persona> · <código da tarefa>
- **Tela:** <nome> (`<rota>`), largura <px>, tema <claro/noturno>
- **Passos:** 1. … 2. …
- **O que acontece:** …
- **O que deveria acontecer:** …
- **Medida:** <ex.: 9 cliques (meta 3); fonte 11 px; 2 valores diferentes: 148 × 150>
- **Evidência:** `capturas/TC-001-a.png`, trecho do console …
- **Sugestão:** …
- **Critério de aceite:** …
- **Esforço / ganho:** P/M/G · <quem é afetado e com que frequência>
- **Decisão relacionada:** <D-xx, spec yyy> (só em "questiona decisão")
- **Confiança:** alta | média | baixa — <por quê, em uma linha>
- **Causa provável:** sistema | ambiente | indeterminada (só quando envolve tempo) — <o tempo no banco: "8,2 s como Operador, 173 ms como dono (`consultas/…json`)">

## Métricas por tarefa
| Tarefa | Meta | 1ª vez | Mais curto | Telas | Tempo | Nota |
|---|---|---|---|---|---|---|

## Varreduras
| Tela | Console | Rede | Carga | Fontes < 14 px | Textos explicativos | Botões fora do padrão | Contraste | 390 px | Noturno |
|---|---|---|---|---|---|---|---|---|---|

## Impressões (sem evidência, fora da nota)
- …

## O que não foi testado e por quê
(Só motivo técnico — a ação não existe, a ferramenta não alcança, o dado não está na cópia. "Para não gravar" não vale:
o banco é local e volta à cópia no encerrar.)
- …
```

## `achados.json` (para o agente desenvolvedor)

```json
{
  "rodada": "2026-12-09-1600-dsa",
  "base": { "copia_remoto": "remoto-AAAAMMDD-HHMMSS.sql", "commit": "abc1234", "ramo": "..." },
  "nota_geral": 6.2,
  "achados": [
    {
      "id": "TC-001",
      "titulo": "DSA da semana a 6 cliques do login",
      "gravidade": "atrapalha",
      "categoria": "fluxo",
      "persona": "operador",
      "tarefa": "O2",
      "rota": "/turmas/<turma>/dsa",
      "passos": ["...", "..."],
      "atual": "...",
      "esperado": "...",
      "medida": { "cliques": 6, "meta": 3 },
      "evidencias": ["capturas/TC-001-a.png"],
      "sugestao": "...",
      "criterio_aceite": "Operador abre o DSA da semana corrente em ≤ 2 cliques a partir do login",
      "esforco": "M",
      "ganho": "todos os operadores, diariamente",
      "decisao_relacionada": null,
      "confianca": "alta",
      "causa_provavel": null,
      "medicao_banco": null,
      "status": "aberto"
    }
  ]
}
```

`confianca`: `alta` | `media` | `baixa` (critérios.md §5.1). `causa_provavel`: `sistema` | `ambiente` | `indeterminada`,
ou `null` quando o achado não envolve tempo. `medicao_banco` (quando há): `{ "consulta": "...", "perfil": "operador",
"perfil_ms": 8209, "dono_ms": 173, "limite": "8s", "tempo_esgotado": true, "arquivo": "consultas/....json" }`.

`status` no reteste: `aberto` → `resolvido` | `parcial` | `persistente` | `piorou`.
