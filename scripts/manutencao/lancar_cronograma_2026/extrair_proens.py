"""
Spec 035, terceira emenda de 08/12/2026 (D-E17) — EXTRAI as grades do item 4 do PROENS 2026 (o PDF do anexo do Ofício
145/2025 do CIAARA) para um JSON que o gerador do lançamento único de 2026 consome.

O `pdftotext -layout` cola os dígitos das células (as colunas da semana são estreitas), então a leitura é pelas
COORDENADAS das palavras (PyMuPDF): cada número vai à coluna cuja posição `x` é a mais próxima.

  - Grades SEMANAIS (4.1 a 4.5): a linha dos números 1…N (e «---» na semana que não conta) dá as colunas; as duas datas de
    cada coluna (início e fim da semana) dão a segunda-feira; os rótulos VERTICAIS (RECON, SEMANA …, LHFC, ENCERRAMENTO,
    CIAA) são semanas especiais na coluna onde estão; as duas últimas colunas numéricas (CARGA HORÁRIA PREVISTA / REAL) dão
    a CH da linha.
  - Grades DIÁRIAS (4.6 a 4.10): os dias (1…31) dão as colunas; o mês de cada corrida de dias vem dos rótulos acima
    dela (por extenso ou em letras espaçadas), conferidos como sequência; as linhas da disciplina formam uma BANDA (o nome
    quebra em mais de
    uma linha de texto); os blocos sem nome (a continuação na mesma página) seguem a ordem das bandas do primeiro bloco; a
    coluna CH TOTAL dá a CH; as células são somadas por semana ISO (segunda a sábado).

Uso (fora do git — o PDF e a saída vivem em docs/fontes/2026/):
  python -X utf8 -I scripts/manutencao/lancar_cronograma_2026/extrair_proens.py \
      docs/fontes/2026/ANX-OF-145-2025-CIAARA-PROGRAMA-DE-ENSINO-PROENS-2026.PDF docs/fontes/2026/grades.json

Nada aqui grava no banco; nenhum nome de pessoa entra no JSON (o PROENS não traz instrutor).
"""
from __future__ import annotations

import argparse
import datetime as dt
import json
import re
import sys
from dataclasses import dataclass, field

import fitz  # PyMuPDF

MESES = {
    "jan": 1, "fev": 2, "mar": 3, "abr": 4, "mai": 5, "jun": 6,
    "jul": 7, "ago": 8, "set": 9, "out": 10, "nov": 11, "dez": 12,
}
# Seção do item 4 → sigla do curso no sistema; a turma (T1/T2) vem do título «Turma 01/02».
SECOES = {
    "4.1": ("CAHO", "semanal"),
    "4.2": ("C-Ap-HN", "semanal"),
    "4.3": ("C-Ap-FR", "semanal"),
    "4.4": ("C-Espc-HN", "semanal"),
    "4.5": ("C-Espc-FR", "semanal"),
    "4.6": ("C-ApA-AuxNav-PR-SP", "diaria"),
    "4.7": ("C-ApA-PCN-PR-EAD", "diaria"),
    "4.8": ("C-ApA-PrevMe-PR-EAD", "diaria"),
    "4.9": ("C-ApA-OcOp-PR-SP", "diaria"),
    "4.10": ("C-Exp-Metoc-OF-SP", "diaria"),
}
# As siglas das linhas NÃO letivas das grades semanais e a linha padrão do modelo em que caem.
NAO_LETIVAS = {"LP": "lp", "FE": "feriados", "AD": "administracao", "TR": "tr", "FX": "tr"}
TOTAIS = {"RE", "RS", "EC", "GE"}
# Os códigos das linhas EXTRACLASSE do PROENS 2026 (alguns são romanos válidos — DI, MO —, por isso a lista é explícita).
EXTRACLASSE = {"DF", "FI", "SO", "EA", "VT", "PN", "AZ", "RC", "IM", "MO", "VB", "DI", "PT", "ID", "EF", "SI", "12"}
ROMANO = re.compile(r"^(?:M{0,3}(?:CM|CD|D?C{0,3})(?:XC|XL|L?X{0,3})(?:IX|IV|V?I{0,3}))$")
ANO = 2026


@dataclass
class Palavra:
    x0: float
    y0: float
    x1: float
    y1: float
    texto: str

    @property
    def xc(self) -> float:
        return (self.x0 + self.x1) / 2

    @property
    def yc(self) -> float:
        return (self.y0 + self.y1) / 2


@dataclass
class Linha:
    sigla: str | None
    nome: str
    categoria: str  # disciplina | lp | feriados | administracao | tr | extraclasse
    ch: int | None
    celulas: dict[str, int] = field(default_factory=dict)  # segunda → TA


def palavras(pagina: fitz.Page) -> list[Palavra]:
    return [Palavra(w[0], w[1], w[2], w[3], w[4]) for w in pagina.get_text("words")]


def por_linha(ps: list[Palavra], tolerancia: float = 2.5) -> list[list[Palavra]]:
    """Agrupa as palavras por linha de texto (centro vertical próximo), cada linha da esquerda para a direita."""
    linhas: list[list[Palavra]] = []
    for p in sorted(ps, key=lambda p: (p.yc, p.x0)):
        if linhas and abs(linhas[-1][0].yc - p.yc) <= tolerancia:
            linhas[-1].append(p)
        else:
            linhas.append([p])
    return [sorted(l, key=lambda p: p.x0) for l in linhas]


def inteiro(texto: str) -> int | None:
    return int(texto) if re.fullmatch(r"\d{1,4}", texto) else None


def mais_proxima(colunas: list[float], x: float, limite: float) -> int | None:
    melhor = min(range(len(colunas)), key=lambda i: abs(colunas[i] - x))
    return melhor if abs(colunas[melhor] - x) <= limite else None


def segunda_iso(d: dt.date) -> dt.date:
    return d - dt.timedelta(days=d.weekday())


# ---------------------------------------------------------------------------------------------------- semanal

def grade_semanal(pagina: fitz.Page, secao: str) -> dict:
    ps = palavras(pagina)
    linhas = por_linha(ps)
    # 1. a linha dos números das semanas: muitos inteiros crescentes a partir de 1, com «---» no meio
    numeros_linha = None
    for l in linhas:
        toks = [p.texto for p in l]
        ints = [inteiro(t) for t in toks if inteiro(t) is not None or t == "---"]
        if toks and toks[0] in ("1",) and len([t for t in toks if inteiro(t) is not None]) >= 20:
            numeros_linha = l
            break
    if numeros_linha is None:
        raise SystemExit(f"{secao}: não achei a linha dos números das semanas")
    colunas = [p.xc for p in numeros_linha]
    rotulos_numero = [p.texto for p in numeros_linha]
    y_numeros = numeros_linha[0].yc
    passo = (colunas[-1] - colunas[0]) / max(1, len(colunas) - 1)
    limite = passo * 0.55

    # 2. as datas do cabeçalho (acima da linha dos números): duas por coluna; a segunda-feira é a menor
    datas_por_coluna: dict[int, list[dt.date]] = {}
    for p in ps:
        if p.yc >= y_numeros:
            continue
        m = re.fullmatch(r"(\d{1,2})[-/](jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)", p.texto.lower())
        if not m:
            continue
        i = mais_proxima(colunas, p.xc, limite)
        if i is None:
            continue
        datas_por_coluna.setdefault(i, []).append(dt.date(ANO, MESES[m.group(2)], int(m.group(1))))
    semanas = []
    for i, x in enumerate(colunas):
        ds = sorted(datas_por_coluna.get(i, []))
        if not ds:
            raise SystemExit(f"{secao}: coluna {i + 1} sem data")
        segunda = segunda_iso(ds[0])
        semanas.append({
            "segunda": segunda.isoformat(),
            "numero": inteiro(rotulos_numero[i]),
            "conta": rotulos_numero[i] != "---",
            "especial": None,
        })

    # 3. as linhas do corpo: começam com a sigla (romano, código de 2 letras ou MATFIS/12) à esquerda
    x_corpo = colunas[0] - passo * 0.6
    x_direita = colunas[-1] + passo * 0.6
    corpo: list[Linha] = []
    verticais: dict[int, list[Palavra]] = {}  # coluna → palavras (rótulo vertical)
    pendente_nome: list[str] = []
    y_fim = next((l[0].yc for l in linhas if l[0].texto == "GE" and l[0].yc > y_numeros), 10_000)
    ultima_y = -1.0
    for l in linhas:
        if l[0].yc <= y_numeros or l[0].yc > y_fim:
            continue
        esquerda = [p for p in l if p.x0 < x_corpo]
        numeros = [p for p in l if p.x0 >= x_corpo and p.xc <= x_direita]
        ch_toks = [p for p in l if p.xc > x_direita and inteiro(p.texto) is not None]
        texto_vertical = [p for p in l if p.x0 >= x_corpo and p.xc <= x_direita and inteiro(p.texto) is None]
        for p in texto_vertical:
            i = mais_proxima(colunas, p.xc, limite)
            if i is not None:
                verticais.setdefault(i, []).append(p)
        if not esquerda:
            continue
        if esquerda[0].texto in ("OSTENSIVO", "CÓDIGO", "CARGA", "HORÁRIA", "REAL", "PREVISTA", "DISCIPLINAS"):
            continue
        primeiro = esquerda[0].texto
        eh_sigla = ROMANO.match(primeiro) or re.fullmatch(r"[A-Z]{2}|MATFIS|12", primeiro)
        if not eh_sigla:
            # pedaço de nome quebrado em outra linha (vem antes ou depois da linha da sigla)
            trecho = " ".join(p.texto for p in esquerda)
            if corpo and abs(l[0].yc - ultima_y) < 8:
                corpo[-1].nome = (corpo[-1].nome + " " + trecho).strip()
            else:
                pendente_nome.append(trecho)
            continue
        sigla = primeiro
        if sigla in TOTAIS:
            ultima_y = -1.0   # a linha de TOTAL não é âncora: o nome quebrado abaixo dela é da PRÓXIMA sigla
            pendente_nome = []
            continue
        nome = " ".join(p.texto for p in esquerda[1:])
        if pendente_nome:
            nome = (" ".join(pendente_nome) + " " + nome).strip()
            pendente_nome = []
        ultima_y = l[0].yc
        if sigla in EXTRACLASSE or sigla in NAO_LETIVAS:
            categoria = NAO_LETIVAS.get(sigla, "extraclasse")
        else:
            categoria = "disciplina" if (ROMANO.match(sigla) or sigla == "MATFIS") else "extraclasse"
        ch = int(ch_toks[0].texto) if ch_toks else None
        linha = Linha(sigla=sigla, nome=nome, categoria=categoria, ch=ch)
        for p in numeros:
            v = inteiro(p.texto)
            if v is None:
                continue
            i = mais_proxima(colunas, p.xc, limite)
            if i is None:
                continue
            seg = semanas[i]["segunda"]
            linha.celulas[seg] = linha.celulas.get(seg, 0) + v
        corpo.append(linha)

    # 4. os rótulos verticais: as palavras da mesma coluna, lidas de baixo para cima (texto girado)
    for i, pals in verticais.items():
        if all(len(p.texto) == 1 for p in pals):
            # letras espaçadas (C I A A): de cima para baixo
            texto = "".join(p.texto for p in sorted(pals, key=lambda p: p.yc))
        else:
            # palavras giradas (ENCERRAMENTO / E / FORMATURA): de baixo para cima
            texto = " ".join(p.texto for p in sorted(pals, key=lambda p: -p.yc))
        if len(texto.replace(" ", "")) <= 1:
            continue
        semanas[i]["especial"] = texto
    return {
        "secao": secao,
        "tipo": "semanal",
        "semanas": semanas,
        "linhas": [l.__dict__ for l in corpo],
    }


# ---------------------------------------------------------------------------------------------------- diária

MESES_LONGOS = ["JANEIRO", "FEVEREIRO", "MARÇO", "ABRIL", "MAIO", "JUNHO", "JULHO", "AGOSTO", "SETEMBRO",
                "OUTUBRO", "NOVEMBRO", "DEZEMBRO"]


def reguas_horizontais(pagina: fitz.Page) -> list[float]:
    """As linhas horizontais longas do desenho da página — as réguas da tabela, que separam as células."""
    ys: set[float] = set()
    for d in pagina.get_drawings():
        for item in d["items"]:
            if item[0] == "l":
                a, b = item[1], item[2]
                if abs(a.y - b.y) < 0.5 and abs(a.x - b.x) > 100:
                    ys.add(round(a.y, 1))
            elif item[0] == "re":
                r = item[1]
                if r.height < 1.5 and r.width > 100:
                    ys.add(round(r.y0, 1))
    return sorted(ys)


def eh_linha_de_dias(l: list[Palavra]) -> bool:
    """Uma sequência de dias 1…31 em corridas crescentes (a corrida nova começa em 1), com 20 tokens ou mais."""
    if len(l) < 20:
        return False
    anterior = None
    for p in l:
        v = inteiro(p.texto)
        if v is None or not 1 <= v <= 31:
            return False
        if anterior is not None and v != anterior + 1 and v != 1:
            return False
        anterior = v
    return True


def so_os_dias(l: list[Palavra]) -> list[Palavra]:
    """A corrida inicial de dias de uma linha (o que sobra à direita — a coluna CH, um cabeçalho colado — sai)."""
    saida: list[Palavra] = []
    anterior = None
    for p in l:
        v = inteiro(p.texto)
        if v is None or not 1 <= v <= 31:
            break
        # a grade 4.9 (T2) tem um trecho de dias repetido POR CIMA de outro (dois textos na mesma posição): o que cai
        # na coluna de um dia já lido é descartado
        if saida and any(abs(q.xc - p.xc) < 4 for q in saida):
            continue
        if anterior is not None and v != anterior + 1 and v != 1:
            # a grade 4.9 (T2) repete «24…30» depois de «20…30» (dois textos sobrepostos no PDF): o que quebra a
            # sequência sai, e a coluna dele fica sem dia — a célula que cair ali é descartada (vai ao aviso)
            continue
        saida.append(p)
        anterior = v
    return saida


def meses_da_linha(l: list[Palavra]) -> list[int]:
    """Os meses escritos numa linha — por extenso («MARÇO ABRIL») ou em letras espaçadas («M A R Ç O A B R I L»)."""
    texto = "".join(p.texto for p in l)
    achados: list[tuple[int, int]] = []
    for i, m in enumerate(MESES_LONGOS, start=1):
        for ocorrencia in re.finditer(m, texto):
            achados.append((ocorrencia.start(), i))
    return [m for _, m in sorted(achados)]


def meses_das_corridas(corridas: int, rotulos: list[int], aviso: list[str]) -> list[int]:
    """O mês de cada corrida de dias: os rótulos quando formam a sequência certa; senão, de trás para a frente a partir
    do último rótulo (o PROENS 2026 escreve «ABRIL» onde é fevereiro na grade 4.10 — a sequência é o que vale)."""
    if len(rotulos) == corridas and all(rotulos[k + 1] == rotulos[k] % 12 + 1 for k in range(corridas - 1)):
        return rotulos
    if not rotulos:
        raise SystemExit("grade diária sem rótulo de mês")
    ultimo = rotulos[-1]
    saida = [((ultimo - 1 - (corridas - 1 - k)) % 12) + 1 for k in range(corridas)]
    aviso.append(f"rótulos de mês {rotulos} não formam sequência para {corridas} corridas; usei {saida}")
    return saida


def grade_diaria(paginas: list[fitz.Page], secao: str) -> dict:
    """Uma turma pode ocupar mais de uma página; cada página tem um ou dois blocos (mês/dias/linhas/TOTAL). O bloco COM
    nomes de disciplina dá a ordem das bandas; o bloco sem nomes (a continuação) segue a mesma ordem."""
    bandas_nomes: list[str] = []
    bandas_ch: dict[int, int] = {}
    celulas_por_banda: dict[int, dict[str, int]] = {}
    avisos: list[str] = []
    for pagina in paginas:
        linhas = por_linha(palavras(pagina))
        reguas = reguas_horizontais(pagina)
        i = 0
        while i < len(linhas):
            l = so_os_dias(linhas[i])
            if not eh_linha_de_dias(l):
                i += 1
                continue
            # o rótulo de mês mais próximo acima da linha dos dias
            rotulos: list[int] = []
            for k in range(i - 1, -1, -1):
                ms = meses_da_linha(linhas[k])
                if ms:
                    rotulos = ms
                    break
            if len(l) != len(linhas[i]):
                avisos.append(
                    f"linha de dias com {len(linhas[i]) - len(l)} token(s) fora da sequência descartado(s) "
                    f"(y={int(l[0].yc)})"
                )
            dias = [inteiro(p.texto) or 0 for p in l]
            corridas = 1 + sum(1 for k in range(1, len(dias)) if dias[k] == 1)
            meses = meses_das_corridas(corridas, rotulos, avisos)
            colunas: list[float] = []
            datas: list[dt.date] = []
            corrida = 0
            for k, p in enumerate(l):
                if k > 0 and dias[k] == 1:
                    corrida += 1
                colunas.append(p.xc)
                datas.append(dt.date(ANO, meses[corrida], dias[k]))
            passo = (colunas[-1] - colunas[0]) / max(1, len(colunas) - 1)
            limite = passo * 0.55
            x_corpo = colunas[0] - passo * 0.6
            x_direita = colunas[-1] + passo * 0.8
            j = i + 1
            bloco: list[list[Palavra]] = []
            fim_da_tabela = (reguas[-1] + 6) if reguas else 10_000
            while j < len(linhas):
                toks = [p.texto for p in linhas[j]]
                if "TOTAL" in toks and any(t in ("CH", "DIÁRIA") for t in toks):
                    break
                # o bloco de continuação não tem a linha TOTAL rotulada: acaba na régua de baixo da tabela
                if linhas[j][0].yc > fim_da_tabela or "OSTENSIVO" in toks or eh_linha_de_dias(linhas[j]):
                    break
                # FERIADO, PPC/PCC e companhia não são número nem nome: a linha só com eles sai
                uteis = [p for p in linhas[j] if p.texto not in ("FERIADO", "PPC", "PCC")]
                if uteis:
                    bloco.append(uteis)
                j += 1
            y_fim = linhas[j][0].yc if j < len(linhas) else l[0].yc + 10_000
            reguas_do_bloco = [y for y in reguas if l[0].yc < y < y_fim]
            bandas: list[list[list[Palavra]]] = []
            if len(reguas_do_bloco) >= 3:
                # a célula é o que fica entre duas réguas (o nome quebrado em duas linhas fica na mesma célula)
                celulas_y = list(zip(reguas_do_bloco, reguas_do_bloco[1:]))
                por_celula: dict[int, list[list[Palavra]]] = {}
                for lin in bloco:
                    for k, (y0, y1) in enumerate(celulas_y):
                        if y0 <= lin[0].yc < y1:
                            por_celula.setdefault(k, []).append(lin)
                            break
                bandas = [por_celula[k] for k in sorted(por_celula)]
            else:
                bandas = [[lin] for lin in bloco]  # o bloco de continuação: uma linha de texto por disciplina
            com_nome = any(
                any(p.xc < x_corpo and inteiro(p.texto) is None for p in lin) for b in bandas for lin in b
            )
            if com_nome:
                bandas_nomes = []
            for k, b in enumerate(bandas):
                nome = " ".join(p.texto for lin in b for p in lin if p.xc < x_corpo and inteiro(p.texto) is None)
                if com_nome:
                    bandas_nomes.append(nome)
                cel = celulas_por_banda.setdefault(k, {})
                for lin in b:
                    for p in lin:
                        v = inteiro(p.texto)
                        if v is None:
                            continue
                        if p.xc > x_direita:
                            bandas_ch[k] = v  # a coluna CH TOTAL
                            continue
                        c = mais_proxima(colunas, p.xc, limite)
                        if c is None:
                            continue
                        seg = segunda_iso(datas[c]).isoformat()
                        cel[seg] = cel.get(seg, 0) + v
            i = j + 1
    linhas_saida = []
    for idx, nome in enumerate(bandas_nomes):
        linhas_saida.append({
            "sigla": None,
            "nome": nome,
            "categoria": "disciplina",
            "ch": bandas_ch.get(idx),
            "celulas": celulas_por_banda.get(idx, {}),
        })
    semanas = sorted({seg for c in celulas_por_banda.values() for seg in c})
    return {
        "secao": secao,
        "tipo": "diaria",
        "avisos": avisos,
        "semanas": [{"segunda": s, "numero": n + 1, "conta": True, "especial": None} for n, s in enumerate(semanas)],
        "linhas": linhas_saida,
    }


# ---------------------------------------------------------------------------------------------------- páginas

def mapa_de_paginas(doc: fitz.Document) -> list[tuple[str, int | None, list[int]]]:
    """(seção, turma 1/2/None, páginas) na ordem do documento."""
    saida: list[tuple[str, int | None, list[int]]] = []
    atual: tuple[str, int | None, list[int]] | None = None
    for n, p in enumerate(doc):
        texto = p.get_text()
        m = re.search(r"^\s*(4\.\d{1,2}) - ", texto, re.M)
        secao = m.group(1) if m and m.group(1) in SECOES else None
        t = re.search(r"Turma\s+0?(\d)", texto)
        turma = int(t.group(1)) if t else None
        if secao:
            atual = (secao, turma, [n])
            saida.append(atual)
        elif atual and turma is not None and turma != atual[1]:
            atual = (atual[0], turma, [n])
            saida.append(atual)
        elif atual and SECOES[atual[0]][1] == "diaria" and "TOTAL" in texto and re.search(r"SEGUNDA", texto):
            atual[2].append(n)
    return saida


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("pdf")
    ap.add_argument("saida")
    args = ap.parse_args()

    doc = fitz.open(args.pdf)
    grades = []
    for secao, turma, paginas in mapa_de_paginas(doc):
        curso, tipo = SECOES[secao]
        if tipo == "semanal":
            g = grade_semanal(doc[paginas[0]], secao)
        else:
            g = grade_diaria([doc[n] for n in paginas], secao)
        g["curso"] = curso
        g["turma"] = turma
        g["paginas"] = [n + 1 for n in paginas]
        # conferência: CH lida × soma das células, por linha
        for l in g["linhas"]:
            soma = sum(l["celulas"].values())
            l["soma"] = soma
            l["confere"] = (l["ch"] is None) or (soma == l["ch"])
        grades.append(g)
    with open(args.saida, "w", encoding="utf-8", newline="\n") as f:
        json.dump({"fonte": args.pdf.split("/")[-1], "grades": grades}, f, ensure_ascii=False, indent=1)
    for g in grades:
        disc = [l for l in g["linhas"] if l["categoria"] == "disciplina"]
        nao = [l for l in disc if not l["confere"]]
        esp = [s["especial"] for s in g["semanas"] if s["especial"]]
        print(f"{g['secao']:5} {g['curso']:22} T{g['turma'] or '-'} p{g['paginas']}: {len(g['semanas'])} semanas, "
              f"{len(disc)} disciplinas ({len(g['linhas']) - len(disc)} outras), CH {sum(l['ch'] or 0 for l in disc)}, "
              f"não confere: {[(l['sigla'] or l['nome'][:18], l['ch'], l['soma']) for l in nao]}, especiais: {esp}")


if __name__ == "__main__":
    sys.exit(main())
