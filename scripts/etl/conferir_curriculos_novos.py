"""Conferência reexecutável da extração dos currículos novos — Bloco 19 (spec 034).

Lê SÓ os CSV de `scripts/etl/dados/curriculos_novos/` (não precisa das fontes, que ficam fora do repositório) e
confere, curso a curso, contra o que o PRÓPRIO DOCUMENTO declara:

  C1 · CHT = CH das disciplinas + AEC + TR + TAD (o quadro-resumo; o CAHO não declara TAD nem CH das disciplinas, e
       a CH das disciplinas é então a soma da tabela).
  C2 · Σ da tabela "Disciplinas e Cargas Horárias" = a CH das disciplinas declarada no quadro-resumo.
  C3 · cada linha da tabela tem o SEU plano de disciplina, com a MESMA CH (o par é pelo nome, que varia de grafia
       entre a tabela e o plano — "MANOBRA DE" × "MANOBRAS COM").
  C4 · a CH de cada disciplina fecha com as suas partes: nos documentos por competência, indicadores (T+P) + aula
       inicial + CH da avaliação; no CAHO, Σ das UEs.
  C5 · (por competência) o "TOTAL DE TA" que o documento imprime = indicadores + aula inicial.

Toda divergência é ou ERRO DE EXTRAÇÃO, ou do DOCUMENTO. A segunda fica registrada, com página e motivo, em
`divergencias_do_documento.csv` — e é comparada aqui: divergência que não está lá REPROVA (saída 1), e linha registrada
que não diverge mais também reprova (o registro envelheceu). Corrigir o documento não é tarefa daqui (regra 1).

Uso:
    python -X utf8 -m scripts.etl.conferir_curriculos_novos [<pasta_dos_csv>]
"""

from __future__ import annotations

import csv
import difflib
import re
import sys
import unicodedata
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2]
PASTA_PADRAO = RAIZ / "scripts" / "etl" / "dados" / "curriculos_novos"


def ler(pasta: Path, nome: str) -> list[dict[str, str]]:
    # `utf-8-sig`: o CSV revisado no Excel (ou gravado pelo PowerShell) volta com BOM, e a primeira coluna deixaria
    # de se chamar `curso` — medido no defeito deliberado de 07/12/2026.
    with (pasta / nome).open(encoding="utf-8-sig") as f:
        return list(csv.DictReader(f, delimiter=";"))


def n(v: str | None) -> int | None:
    return int(v) if v not in (None, "") else None


def chave_de_nome(nome: str) -> str:
    t = unicodedata.normalize("NFKD", nome).encode("ascii", "ignore").decode().upper()
    t = re.sub(r"[^A-Z0-9 ]", " ", t)
    return " ".join(p.rstrip("S") for p in t.split() if p not in {"DE", "DA", "DO", "DAS", "DOS", "E", "A", "O", "COM"})


def par_por_nome(nome: str, candidatos: list[dict[str, str]]) -> tuple[dict[str, str] | None, float]:
    melhor, nota = None, 0.0
    for c in candidatos:
        r = difflib.SequenceMatcher(None, chave_de_nome(nome), chave_de_nome(c["nome"])).ratio()
        if r > nota:
            melhor, nota = c, r
    return (melhor, nota) if nota >= 0.8 else (None, nota)


def conferir(pasta: Path) -> tuple[list[tuple[str, str, str, str]], list[str]]:
    """(divergências, linhas do relatório). Divergência: (curso, disciplina, verificação, detalhe)."""
    resumos = ler(pasta, "resumo.csv")
    tabela = ler(pasta, "tabela_de_cargas.csv")
    disciplinas = ler(pasta, "disciplinas.csv")
    unidades = ler(pasta, "unidades.csv")
    divergencias: list[tuple[str, str, str, str]] = []
    relatorio: list[str] = []

    for r in resumos:
        curso = r["curso"]
        da_tabela = [t for t in tabela if t["curso"] == curso]
        dele = [d for d in disciplinas if d["curso"] == curso]
        soma_tabela = sum(n(t["ta"]) or 0 for t in da_tabela)
        ch_disc = n(r["ch_disciplinas"]) if r["ch_disciplinas"] else soma_tabela
        cht = n(r["cht_ta"])
        partes = ch_disc + (n(r["aec"]) or 0) + (n(r["tr"]) or 0) + (n(r["tad"]) or 0)
        if cht != partes:
            divergencias.append((curso, "", "C1", f"CHT {cht} × disciplinas {ch_disc} + AEC + TR + TAD = {partes}"))
        if r["ch_disciplinas"] and soma_tabela != n(r["ch_disciplinas"]):
            divergencias.append((curso, "", "C2", f"Σ tabela {soma_tabela} × declarada {r['ch_disciplinas']}"))

        fecham = 0
        usados: set[str] = set()
        for t in da_tabela:
            plano, nota = par_por_nome(t["nome"], [d for d in dele if d["ordem"] not in usados])
            if plano is None:
                divergencias.append((curso, t["nome"], "C3", f"linha da tabela sem plano (melhor nota {nota:.2f})"))
                continue
            usados.add(plano["ordem"])
            if n(plano["ch"]) != n(t["ta"]):
                divergencias.append((curso, plano["codigo"] or plano["nome"], "C3",
                                     f"tabela {t['ta']} × plano {plano['ch']}"))
        for d in dele:
            if d["ordem"] not in usados:
                divergencias.append((curso, d["codigo"] or d["nome"], "C3", "plano sem linha na tabela"))

        for d in dele:
            rotulo = d["codigo"] or d["nome"]
            ch = n(d["ch"])
            if r["formato"] == "lista_de_ue":
                soma = sum(n(u["ch"]) or 0 for u in unidades
                           if u["curso"] == curso and u["disciplina_codigo"] == d["codigo"])
                detalhe = f"CH {ch} × Σ UE {soma}"
            else:
                soma = (n(d["indicadores_t"]) or 0) + (n(d["indicadores_p"]) or 0) + (n(d["aula_inicial"]) or 0) \
                    + (n(d["ch_avaliacao"]) or 0)
                detalhe = (f"CH {ch} × indicadores {d['indicadores_t']}+{d['indicadores_p']} + aula inicial "
                           f"{d['aula_inicial']} + avaliação {d['ch_avaliacao'] or 'vazia'} = {soma}")
                impresso = (n(d["total_t"]) or 0) + (n(d["total_p"]) or 0)
                lido = (n(d["indicadores_t"]) or 0) + (n(d["indicadores_p"]) or 0) + (n(d["aula_inicial"]) or 0)
                if d["total_t"] and impresso != lido:
                    divergencias.append((curso, rotulo, "C5", f"TOTAL DE TA impresso {d['total_t']}+{d['total_p']}"
                                                              f" × indicadores + aula inicial {lido}"))
            if soma == ch:
                fecham += 1
            else:
                divergencias.append((curso, rotulo, "C4", detalhe))

        relatorio.append(f"{curso:<10} CHT {cht} = {ch_disc} + AEC {r['aec'] or 0} + TR {r['tr'] or 0} + "
                         f"TAD {r['tad'] or 0}  · tabela {len(da_tabela)} linhas, Σ {soma_tabela}  · planos "
                         f"{len(dele)}, {fecham} fecham a CH")
    return divergencias, relatorio


def main(argv: list[str]) -> int:
    pasta = Path(argv[0]) if argv else PASTA_PADRAO
    divergencias, relatorio = conferir(pasta)
    print("\n".join(relatorio))

    registradas: dict[tuple[str, str, str], dict[str, str]] = {}
    arquivo_registro = pasta / "divergencias_do_documento.csv"
    if arquivo_registro.exists():
        for linha in ler(pasta, "divergencias_do_documento.csv"):
            registradas[(linha["curso"], linha["disciplina"], linha["verificacao"])] = linha

    novas = [d for d in divergencias if (d[0], d[1], d[2]) not in registradas]
    achadas = {(d[0], d[1], d[2]) for d in divergencias}
    velhas = [k for k in registradas if k not in achadas]

    print(f"\n{len(divergencias)} divergência(s); {len(divergencias) - len(novas)} registradas como do DOCUMENTO:")
    for curso, disc, ver, detalhe in divergencias:
        motivo = registradas.get((curso, disc, ver), {}).get("motivo", "")
        marca = "documento" if motivo else "NÃO REGISTRADA"
        print(f"  [{ver}] {curso} · {disc or '(curso)'} — {detalhe}  [{marca}] {motivo}")
    if velhas:
        print("\nRegistro VENCIDO (a divergência não aparece mais):")
        for k in velhas:
            print(f"  {k}")
    if novas or velhas:
        print("\nREPROVADA: toda divergência é erro de extração até ser registrada, com página e motivo, como do"
              " documento.")
        return 1
    print("\nAPROVADA: o que diverge é do documento, e está registrado.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
