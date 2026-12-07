"""Extrai o PLANO DE CURSO dos currículos novos da DEnsM/CIAARA — Bloco 19 (spec 034).

Pedido de Bernardo Villas Boas, 07/12/2026: a carga dos currículos novos do C-Ap-HN, do C-Ap-FR e do CAHO e das UEs
dos C-Espc, a partir dos documentos oficiais. Passo 1: de cada documento, o plano de curso — disciplinas (código,
nome, CH em TA), UEs com CH, avaliações previstas, AEC/TAD/TR previstos, CHT e duração —, cada linha com a
procedência (ofício, anexo, página).

DOIS FORMATOS DE DOCUMENTO, e o pedido não sabia disso (medido em 07/12/2026 na pasta das fontes):
  * POR COMPETÊNCIA (os PDFs do C-Ap-HN e do C-Ap-FR de 2027, Of nº 11-12/2026 do CIAARA, e os dos C-Espc, Of nº
    10-82/2024 da DEnsM): cada disciplina tem um "PLANO DA DISCIPLINA" com quadro-resumo (sigla, código, CH), a aula
    inicial, e INDICADORES agrupados por COMPETÊNCIA TÉCNICA, cada indicador com TA teórico (T) e prático (P); depois
    o "TOTAL DE TA", a avaliação em prosa e a "CH DA AVALIAÇÃO". ⚠️ NÃO HÁ "UNIDADE DE ENSINO" nesses documentos —
    nenhuma lista, nenhum "UE" (os C-Espc só citam "UE" dentro de um anexo de palestra). O que este script entrega como
    candidata a UE é a COMPETÊNCIA dentro da disciplina, com a soma do TA dos seus indicadores, marcada
    `origem = competencia`; chamá-la de UE é decisão de Bernardo (passo 2), não deste script.
  * POR UNIDADE DE ENSINO (o ODT do CAHO, "Anexo A - Currículo do CAHO", 2026): o formato dos currículos de 2026 —
    "2) LISTA DE UNIDADES DE ENSINO", "N - TÍTULO …… X HORAS". Lido pelo MESMO leitor que carregou as 587 UEs
    (`extrair_unidades_ensino.processar`), e as avaliações pelo MESMO leitor da spec 014
    (`extrair_avaliacoes_curriculo.avaliacoes_do_pdf`). O ODT abre por `leitura_de_documento`.

As fontes ficam FORA do repositório (que é público) e chegam por argumento — nunca por caminho fixo. No git entram só
os CSV desta extração, em `scripts/etl/dados/curriculos_novos/`, para revisão humana; a migration de dado é GERADA
deles depois do pareamento aprovado. Nada aqui grava em banco.

O curso de cada arquivo é a SIGLA LIDA DO DOCUMENTO (quadro-resumo ou "SIGLA:"), não o nome do arquivo.

Uso:
    python -X utf8 -m scripts.etl.extrair_curriculos_novos <pasta_das_fontes> [<pasta_de_saida>]
"""

from __future__ import annotations

import csv
import re
import sys
import unicodedata
from dataclasses import asdict, dataclass, fields
from pathlib import Path

try:
    import fitz  # PyMuPDF
except ImportError:  # pragma: no cover
    sys.exit("PyMuPDF ausente. Instale com: pip install pymupdf")

from scripts.etl import extrair_avaliacoes_curriculo as leitor_de_avaliacoes
from scripts.etl import extrair_unidades_ensino as leitor_de_ue
from scripts.etl.leitura_de_documento import linhas_com_pagina

RAIZ = Path(__file__).resolve().parents[2]
SAIDA_PADRAO = RAIZ / "scripts" / "etl" / "dados" / "curriculos_novos"

# As siglas como o SISTEMA as grafa (`cursos.codigo`). O documento grafa igual nos cinco — conferido na leitura; uma
# sigla lida que não esteja aqui faz o script parar, em vez de adivinhar o curso.
CURSOS = ("C-Ap-HN", "C-Ap-FR", "CAHO", "C-Espc-FR", "C-Espc-HN")


def normalizar(texto: str) -> str:
    return unicodedata.normalize("NFKD", texto).encode("ascii", "ignore").decode().upper()


def limpo(texto: str | None) -> str:
    return re.sub(r"\s+", " ", (texto or "").replace("\n", " ")).strip(" .;…")


def inteiro(texto: str | None) -> int | None:
    t = (texto or "").strip().replace(".", "")
    return int(t) if re.fullmatch(r"\d{1,5}", t) else None


# ------------------------------------------------------------------------------------------------ registros de saída
@dataclass
class Resumo:
    curso: str
    arquivo: str
    oficio: str
    anexo: str
    formato: str            # "competencia" | "lista_de_ue"
    cht_ta: int | None
    semanas: int | None
    dias: int | None
    ch_disciplinas: int | None
    aec: int | None
    tr: int | None
    tad: int | None
    pagina: int | None
    conferir: str = ""
    proposito: str = ""     # RC-1: o propósito do curso neste currículo, como o documento o escreve


@dataclass
class LinhaDaTabela:
    """Uma linha da tabela "Disciplinas e Cargas Horárias" do plano de curso."""
    curso: str
    ordem: int
    nome: str
    ta: int | None
    pagina: int
    arquivo: str


@dataclass
class Disciplina:
    curso: str
    ordem: int              # ordem do PLANO DA DISCIPLINA no documento
    codigo: str             # o código do documento: "HN-2701-0338" (competência) ou "I" (CAHO)
    sigla: str
    nome: str
    ch: int | None          # a CH do quadro-resumo da disciplina
    aula_inicial: int | None
    indicadores_t: int | None
    indicadores_p: int | None
    total_t: int | None     # a linha "TOTAL DE TA" do documento
    total_p: int | None
    ch_avaliacao: int | None
    pagina: int
    arquivo: str
    conferir: str = ""


@dataclass
class Indicador:
    curso: str
    disciplina_codigo: str
    competencia: int
    indicador: str          # "1.1"
    texto: str
    t: int
    p: int
    pagina: int
    conferir: str = ""


@dataclass
class Unidade:
    """Candidata a UE: a UE da lista (CAHO) ou a COMPETÊNCIA dentro da disciplina (documentos por competência)."""
    curso: str
    disciplina_codigo: str
    numero: int
    topico: str
    ch: int | None
    origem: str             # "lista_de_ue" | "competencia"
    pagina: int | None
    fundamento: str
    arquivo: str


@dataclass
class Palestra:
    curso: str
    ordem: int
    anexo: str
    codigo: str
    nome: str               # "AMAZÔNIA AZUL (AMAZUL)" — a forma do passo 0 do Bloco 18
    ta: int | None
    pagina: int
    arquivo: str


# ------------------------------------------------------------------------------------------------ procedência
RE_OFICIO_CABECALHO = re.compile(
    r"anexo\s+([A-Z])\s*,?\s+do\s+Of[íi]?c?i?o?\s*n?[ºo°.]*\s*([\d\-/]+)\s*,?\s*(d[aoe])\s+(\w+)", re.I
)


def procedencia(linhas: list[tuple[int, str]], caminho: Path) -> tuple[str, str]:
    """(ofício, anexo) lidos do cabeçalho "Anexo A do Of nº 11-12/2026, do CIAARA." — ou, sem ele, da capa."""
    for _, linha in linhas[:400]:
        m = RE_OFICIO_CABECALHO.search(linha)
        if m:
            return f"Of nº {m.group(2)}, {m.group(3).lower()} {m.group(4)}", m.group(1).upper()
    m = re.match(r"of\s*(\d+)-(\d+)-(\d{4})-(\w+)-an([a-z])", caminho.stem, re.I)
    if m:  # C-Espc: "of10-82-2024-densm-ana-…" — o texto do PDF não repete o ofício no cabeçalho
        return f"Of nº {m.group(1)}-{m.group(2)}/{m.group(3)} da {m.group(4).upper()}", m.group(5).upper()
    m = re.match(r"Anexo\s+([A-Z])\b", caminho.stem, re.I)
    if m:  # o ODT do CAHO: "Anexo A - Currículo do …" — sem número de ofício no documento
        return "sem número de ofício no documento", m.group(1).upper()
    return "", ""


def sigla_do_documento(linhas: list[tuple[int, str]]) -> str:
    texto = [l for _, l in linhas[:600]]
    sigla = leitor_de_ue.extrair_sigla(texto) or ""
    sigla = re.sub(r"\s+", "", sigla)
    if sigla not in CURSOS:
        raise SystemExit(f"[PARADO] sigla lida do documento não é um dos cinco cursos do pedido: {sigla!r}")
    return sigla


# ------------------------------------------------------------------------------------------------ quadro-resumo
def _num(m: re.Match[str] | None) -> int | None:
    return inteiro(m.group(1)) if m else None


def resumo_por_competencia(paginas: list[str], curso: str, arquivo: str, oficio: str, anexo: str) -> Resumo:
    """O QUADRO RESUMO do PLANO DE CURSO (C-Ap de 2027 e C-Espc)."""
    for n, texto in enumerate(paginas[:20], start=1):
        if "QUADRO RESUMO" not in texto or "DURA" not in normalizar(texto):
            continue
        t = re.sub(r"\s+", " ", texto)
        return Resumo(
            curso=curso, arquivo=arquivo, oficio=oficio, anexo=anexo, formato="competencia",
            cht_ta=_num(re.search(r"DURA[ÇC][ÃA]O\s+([\d.]+)\s*Tempos?\s+de\s+Aula", t, re.I)),
            semanas=_num(re.search(r"(\d+)\s*semanas", t, re.I)),
            dias=_num(re.search(r"(\d+)\s*dias", t, re.I)),
            ch_disciplinas=_num(re.search(r"DISCIPLINAS\s+([\d.]+)\s*TA", t, re.I)),
            aec=_num(re.search(r"\(AEC\)\s*([\d.]+)\s*TA", t, re.I)),
            tr=_num(re.search(r"\(TR\)\s*([\d.]+)\s*TA", t, re.I)),
            tad=_num(re.search(r"\(TAD\)\s*([\d.]+)\s*TA", t, re.I)),
            pagina=n,
        )
    return Resumo(curso, arquivo, oficio, anexo, "competencia", None, None, None, None, None, None, None, None,
                  conferir="conferir: quadro-resumo não encontrado")


def proposito_por_competencia(paginas: list[str]) -> str:
    """"1 - PROPÓSITO" até "2 - PERFIL PROFISSIONAL" (C-Ap e C-Espc)."""
    texto = "\n".join(l for l in "\n".join(paginas[:20]).split("\n")
                      if not RE_RODAPE.match(l) and not l.strip().startswith("Continuação"))
    m = re.search(r"\n\s*1\s*-\s*PROP[ÓO]SITO\s*\n(.+?)\n\s*2\s*-\s*PERFIL", texto, re.S | re.I)
    return limpo(m.group(1)) if m else ""


def proposito_por_lista(linhas: list[tuple[int, str]]) -> str:
    """CAHO: "1) PROPÓSITO DO CURSO" até "1.1)"."""
    saida: list[str] = []
    dentro = False
    for _, linha in linhas:
        l = linha.strip()
        if re.match(r"^1\)\s*PROP[ÓO]SITO", l, re.I):
            dentro = True
            continue
        if dentro and re.match(r"^\d+(\.\d+)?\)", l):
            break
        if dentro and l:
            saida.append(l)
    return limpo(" ".join(saida))


def resumo_por_lista(linhas: list[tuple[int, str]], curso: str, arquivo: str, oficio: str, anexo: str) -> Resumo:
    """A SINOPSE GERAL do CAHO: "DURAÇÃO: 50 SEMANAS  CARGA HORÁRIA TOTAL: 2.000 HORAS", e AEC/TR/TAD no quadro
    final, "ATIVIDADES EXTRACLASSE …… N HORAS" — o mesmo rótulo que a extração de limites da spec 014 lê."""
    r = Resumo(curso, arquivo, oficio, anexo, "lista_de_ue", None, None, None, None, None, None, None, None)
    for pagina, linha in linhas:
        m = re.search(r"DURA[ÇC][ÃA]O\s*:\s*(\d+)\s*SEMANAS.*?CARGA\s+HOR[ÁA]RIA\s+TOTAL\s*:\s*([\d.]+)", linha, re.I)
        if m and r.semanas is None:
            r.semanas, r.cht_ta, r.pagina = int(m.group(1)), inteiro(m.group(2)), pagina
        n = normalizar(linha)
        for categoria, rotulo in leitor_de_avaliacoes.ROTULOS.items():
            if rotulo.search(n):
                mh = leitor_de_avaliacoes.RE_NA_LINHA.search(n)
                if mh:
                    setattr(r, categoria.lower(), int(mh.group(1)))
    return r


# ------------------------------------------------------------------------------------------------ tabela de cargas
def tabela_por_competencia(doc: fitz.Document, curso: str, arquivo: str) -> list[LinhaDaTabela]:
    """A "Tabela de Disciplinas e Cargas Horárias": as linhas (nome, TA) desde a página que a anuncia até
    "Carga Horária Total". Pode atravessar páginas (C-Ap-HN: p. 8 e 9)."""
    # ⚠️ O fim é a LINHA "Carga Horária Total" da tabela, nunca a expressão no texto: o título da seção que a anuncia
    #    é "4.3 - Carga Horária Total (CHT) e Duração do Curso", na MESMA página — parar nele cortava a tabela que
    #    atravessa a página (medido: 7 de 9 no C-Ap-FR, 7 de 17 no C-Espc-FR).
    saida: list[LinhaDaTabela] = []
    dentro = False
    for n in range(min(doc.page_count, 25)):
        pagina = doc[n]
        texto = pagina.get_text()
        if not dentro and re.search(r"Tabela\s+de\s+Disciplinas\s+e\s+Cargas", texto, re.I):
            dentro = True
        if not dentro:
            continue
        fim = False
        for tabela in pagina.find_tables().tables:
            for linha in tabela.extract():
                celulas = [limpo(c) for c in linha if c is not None]
                celulas = [c for c in celulas if c]
                if len(celulas) < 2:
                    continue
                ta = inteiro(celulas[-1])
                nome = max(celulas[:-1], key=len)
                if re.search(r"Carga\s+Hor[áa]ria\s+Total", nome, re.I):
                    fim = True
                    continue
                if ta is None or re.search(r"Tempo\s+de\s+Aula", nome, re.I):
                    continue
                if nome.upper() in {x.nome.upper() for x in saida}:
                    continue
                saida.append(LinhaDaTabela(curso, len(saida) + 1, nome, ta, n + 1, arquivo))
        if fim:
            break
    return saida


def tabela_por_lista(linhas: list[tuple[int, str]], curso: str, arquivo: str) -> list[LinhaDaTabela]:
    """CAHO: "3) DISCIPLINAS, CARGAS HORÁRIAS E PESOS" — cada linha da tabela vira três linhas de texto:
    "I - INFORMÁTICA …", "45 HORAS", "1" (o peso, que não é carga e não entra)."""
    saida: list[LinhaDaTabela] = []
    dentro = False
    pendente: tuple[str, int] | None = None
    for pagina, linha in linhas:
        l = linha.strip()
        if re.match(r"^\d\)\s*DISCIPLINAS,\s*CARGAS", l, re.I):
            dentro = True
            continue
        if not dentro:
            continue
        if re.match(r"^\d\)\s*APROVA", l, re.I):
            break
        m = re.match(r"^([IVXL]+|[A-Z]{2,}(?:\s*-\s*[A-Z]+)?)\s*[-–]\s*(.+?)[\s.…]*$", l)
        if m and not re.search(r"HORAS?$", l):
            pendente = (limpo(m.group(2)), pagina)
            continue
        mh = re.match(r"^(\d+)\s*HORAS?$", l, re.I)
        if mh and pendente:
            saida.append(LinhaDaTabela(curso, len(saida) + 1, pendente[0], int(mh.group(1)), pendente[1], arquivo))
            pendente = None
    return saida


# ------------------------------------------------------------------------------------------------ planos de disciplina
RE_QUADRO_DA_DISCIPLINA = re.compile(r"^\s*1\s*-\s*QUADRO\s+RESUMO\s*$", re.I)
RE_PREFIXO_DO_TITULO = re.compile(r"^(?:PLANO\s+)?DA\s+DISCIPLINA\s+(?:DE\s+)?", re.I)
RE_RODAPE = re.compile(r"^\s*-\s*[A-Z]?\s*-?\s*\d+\s+de\s+\d+\s*-\s*$")
RE_ANEXO = re.compile(r"^\s*ANEXO\s+[A-Z]\s*$")
RE_COMPETENCIA = re.compile(r"COMPET[ÊE]NCIA(?:\(S\)|S)?\s+T[ÉE]CNICA(?:\(S\)|S)?\s*:\s*(.*)$", re.I)
RE_INDICADOR = re.compile(r"^\s*(\d{1,2})\.(\d{1,2})\s*[-–]\s*(.*)$", re.S)
RE_ROTULO_DO_QUADRO = re.compile(r"^(?:SIGLA|CODIGO|CARGA|DURACAO|DATA)\b")
RE_CABECALHO_DE_TABELA =re.compile(r"^(?:COMPET|INDICADOR|OBJETIVO|AULA\s+INICIAL|TOTAL)", re.I)
# Também hifenizada: "CH DA AVALI- AÇÃO 6" (C-Ap-HN, Inglês Técnico, p. 38).
RE_CH_AVALIACAO = re.compile(r"CH\s+DA\s+AVALI-?\s*A[ÇC][ÃA]O\s*(\d{1,3})", re.I)


def planos_por_competencia(
    doc: fitz.Document, curso: str, arquivo: str
) -> tuple[list[Disciplina], list[Indicador], dict[tuple[str, int], tuple[str, int]]]:
    """Cada PLANO DA DISCIPLINA: quadro-resumo, aula inicial, indicadores (T e P), TOTAL DE TA e CH DA AVALIAÇÃO; e o
    nome de cada COMPETÊNCIA TÉCNICA, por (disciplina, número). As tabelas vêm da leitura de tabela do PyMuPDF, que
    separa as colunas T e P — no texto corrido os dois números chegam soltos e sem rótulo."""
    disciplinas: list[Disciplina] = []
    indicadores: list[Indicador] = []
    competencias: dict[tuple[str, int], tuple[str, int]] = {}
    atual: Disciplina | None = None
    ultimo: Indicador | None = None
    espera_aula_inicial = False

    for n in range(doc.page_count):
        pagina = doc[n]
        linhas = pagina.get_text().split("\n")
        if any(RE_ANEXO.match(l) for l in linhas[:4]):
            atual = None  # dos anexos em diante são roteiros de palestra e tabelas de TFM
            continue

        # O começo de um plano é a linha "1 - QUADRO RESUMO"; o título é o que vem ANTES dela. ⚠️ Não "PLANO DA
        # DISCIPLINA": no C-Ap-FR o título da FR-2705 chega como "DA DISCIPLINA AQUISIÇÃO…", sem a palavra PLANO
        # (medido em 07/12/2026), e o plano sumia. O título pode quebrar em duas linhas.
        for i, l in enumerate(linhas):
            # "1 - QUADRO RESUMO" numa linha, ou "1" / "QUADRO RESUMO" em duas (C-Ap-HN, p. 169).
            quebrado = re.match(r"^\s*QUADRO\s+RESUMO\s*$", l, re.I) and i > 0 and linhas[i - 1].strip() == "1"
            if not RE_QUADRO_DA_DISCIPLINA.match(l) and not quebrado:
                continue
            inicio = i - 1 if quebrado else i
            anteriores = [x.strip() for x in linhas[max(0, inicio - 3):inicio] if x.strip()
                          and not RE_RODAPE.match(x) and not x.strip().startswith("Continuação")]
            titulo = ""
            for x in reversed(anteriores):
                titulo = f"{x} {titulo}".strip()
                if re.search(r"\bDISCIPLINA\b", x, re.I):
                    break
            nome = RE_PREFIXO_DO_TITULO.sub("", titulo)
            atual = Disciplina(curso, len(disciplinas) + 1, "", "", limpo(nome), None, None, 0, 0, None, None,
                               None, n + 1, arquivo)
            disciplinas.append(atual)
            espera_aula_inicial = False
            ultimo = None
        if atual is None:
            continue

        # O nome de cada competência: a linha do cabeçalho (às vezes sem número — aí o número é o do PRIMEIRO
        # indicador que vem depois dela, na ordem de leitura da página).
        for i, l in enumerate(linhas):
            m = RE_COMPETENCIA.search(l)
            if not m:
                continue
            resto = m.group(1).strip()
            if i + 1 < len(linhas) and not re.match(r"^\s*(INDICADOR|-\s*[A-Z]?-?\d+\s+de)", linhas[i + 1], re.I) \
                    and len(resto) > 40 and not resto.endswith("."):
                resto = f"{resto} {linhas[i + 1].strip()}"
            mn = re.match(r"^(\d{1,2})\s*[-–]\s*(.+)$", resto)
            numero, texto = (int(mn.group(1)), mn.group(2)) if mn else (None, resto)
            if numero is None:
                for seguinte in linhas[i + 1:]:
                    mi = RE_INDICADOR.match(seguinte)
                    if mi:
                        numero = int(mi.group(1))
                        break
            if numero is not None and (atual.codigo or atual.nome, numero) not in competencias:
                competencias[(atual.codigo or atual.nome, numero)] = (limpo(texto), n + 1)

        for tabela in pagina.find_tables().tables:
            linhas_da_tabela = tabela.extract()
            # ⚠️ AS COLUNAS T E P NÃO SÃO SEMPRE AS DUAS ÚLTIMAS: na p. 126 do C-Ap-HN (Oceanografia) a tabela sai com
            #    13 colunas e o T na antepenúltima, porque a leitura parte células mescladas. A posição vem do
            #    cabeçalho da própria tabela (a linha "| T | P |"); sem ele, as duas últimas.
            col_t, col_p = -2, -1
            for cab in linhas_da_tabela:
                rotulos = [limpo(c).upper() for c in cab]
                if "T" in rotulos and "P" in rotulos:
                    col_t, col_p = rotulos.index("T") - len(rotulos), rotulos.index("P") - len(rotulos)
                    break
            for linha in linhas_da_tabela:
                celulas = [(c or "") for c in linha]
                cabeca = limpo(celulas[0]) if celulas else ""
                juntas = " ".join(limpo(c) for c in celulas)

                # quadro-resumo: "SIGLA DA DISCIPLINA | MATEFIS | CÓDIGO DA DISCIPLINA | HN-2701-0338"
                # O valor é a PRÓXIMA célula não vazia: nos C-Espc há uma vazia no meio ("CÓDIGO DA DISCIPLINA | |
                # IITFR-002"), e com a vizinha imediata o código e a CH saíam vazios em 30 de 31 disciplinas.
                # ⚠️ E o vizinho não vazio pode ser o PRÓXIMO RÓTULO (código em branco no documento, como o da
                #    TOPOGRAFIA do C-Espc-HN): rótulo nunca vale como valor.
                for k, c in enumerate(celulas[:-1]):
                    rotulo = normalizar(limpo(c))
                    valor = next((limpo(x) for x in celulas[k + 1:k + 4] if limpo(x)), "")
                    if RE_ROTULO_DO_QUADRO.match(normalizar(valor)):
                        valor = ""
                    if rotulo == "SIGLA DA DISCIPLINA" and not atual.sigla:
                        atual.sigla = valor
                    elif rotulo == "CODIGO DA DISCIPLINA" and not atual.codigo:
                        atual.codigo = re.sub(r"\s*-\s*", "-", valor)
                    elif rotulo.startswith("CARGA HORARIA") and atual.ch is None:
                        atual.ch = inteiro(valor)

                if normalizar(cabeca).startswith("AULA INICIAL"):
                    espera_aula_inicial = True
                    continue
                # ⚠️ O TA da aula inicial é o ÚLTIMO número da linha, que nem sempre está na última célula (LHFC do
                #    C-Ap-HN: "… | QB MM VA | | 1 | |"); e linha de indicador nunca é a da aula inicial — tomá-la
                #    engolia o primeiro indicador (o 5.10 do LHFC sumia, medido em 07/12/2026).
                if espera_aula_inicial and atual.aula_inicial is None and not RE_INDICADOR.match(cabeca):
                    numeros = [inteiro(limpo(c)) for c in celulas if limpo(c)]
                    ta = numeros[-1] if numeros else None
                    if ta is not None:
                        atual.aula_inicial = ta
                        espera_aula_inicial = False
                        continue

                mav = RE_CH_AVALIACAO.search(juntas)
                if mav:
                    atual.ch_avaliacao = int(mav.group(1))

                if normalizar(cabeca).startswith("TOTAL DE TA"):
                    numeros = [inteiro(limpo(c)) for c in celulas[1:]]
                    numeros = [x for x in numeros if x is not None]
                    if atual.total_t is not None:
                        # ⚠️ Um SEGUNDO "TOTAL DE TA" na mesma disciplina (C-Ap-HN, Navegação Astronômica, p. 65:
                        #    "34 | 10" e, abaixo, "40"): vale o primeiro, que tem T e P; o segundo fica registrado.
                        nota = f"documento imprime um segundo TOTAL DE TA: {' | '.join(map(str, numeros))}"
                        atual.conferir = (atual.conferir + "; " if atual.conferir else "") + nota
                    elif len(numeros) >= 2:
                        atual.total_t, atual.total_p = numeros[-2], numeros[-1]
                    elif numeros:
                        atual.total_t, atual.total_p = numeros[-1], 0
                    # ⚠️ Abaixo do "TOTAL DE TA 37 | 14" vem uma linha só com "51" — o total geral (T+P), medido em
                    #    Marés do C-Ap-HN —, que somaria no último indicador como se fosse mais uma linha de conteúdo.
                    #    Depois do total, nada mais é indicador.
                    ultimo = None
                    continue

                if len(celulas) < 3:
                    continue
                mi = RE_INDICADOR.match(cabeca)
                if len(celulas) < -col_t:
                    continue
                t_txt, p_txt = limpo(celulas[col_t]), limpo(celulas[col_p])
                t, p = inteiro(t_txt), inteiro(p_txt)
                if (t_txt and t is None) or (p_txt and p is None):
                    aviso = f"conferir: TA ilegível (T={t_txt!r}, P={p_txt!r})"
                else:
                    aviso = ""
                if not mi:
                    # ⚠️ UM INDICADOR TEM VÁRIAS LINHAS DE CONTEÚDO, CADA UMA COM O SEU TA, e só a primeira traz o
                    #    número do indicador (C-Ap-HN Meteorologia, 6.1: 2/1, 2, 2/1 e, na página seguinte, 3 —
                    #    medido em 07/12/2026). A linha sem número e com TA soma no indicador CORRENTE; e a linha
                    #    que é cabeçalho (competência, "INDICADOR", objetivo) nunca traz TA.
                    if (t is None and p is None) or RE_CABECALHO_DE_TABELA.match(cabeca):
                        continue
                    # ⚠️ A LINHA DE TOTAL SEM RÓTULO: na Hidrografia do C-Ap-HN a célula "TOTAL DE TA" veio vazia e a
                    #    linha é só "| | | | | 86 | 45" (p. 117). Uma linha de conteúdo SEMPRE traz conteúdo, técnica ou
                    #    recurso; com TODAS as outras células vazias, é total — nunca soma em indicador.
                    if not any(limpo(c) for k, c in enumerate(celulas) if k - len(celulas) not in (col_t, col_p)):
                        if atual.total_t is None and ultimo is not None:
                            atual.total_t, atual.total_p = t or 0, p or 0
                            atual.conferir = "conferir: linha de TOTAL DE TA sem o rótulo no documento"
                        ultimo = None
                        continue
                    if ultimo is None:
                        continue  # a tabela da aula inicial, que a leitura às vezes devolve duas vezes
                    alvo = ultimo
                else:
                    ind = f"{mi.group(1)}.{mi.group(2)}"
                    chave = atual.codigo or atual.nome
                    # O mesmo indicador repetido na página seguinte (a tabela atravessou a página) é o MESMO registro.
                    alvo = next((x for x in indicadores if x.indicador == ind and x.disciplina_codigo == chave), None)
                    if alvo is None:
                        alvo = Indicador(curso, chave, int(mi.group(1)), ind, limpo(mi.group(3)), 0, 0, n + 1)
                        indicadores.append(alvo)
                    ultimo = alvo
                alvo.t += t or 0
                alvo.p += p or 0
                if aviso:
                    alvo.conferir = aviso
                atual.indicadores_t = (atual.indicadores_t or 0) + (t or 0)
                atual.indicadores_p = (atual.indicadores_p or 0) + (p or 0)

    # O código que faltou no quadro-resumo (C-Espc-HN TOPOGRAFIA, célula vazia) fica vazio e é apontado: nunca
    # inventado. Os indicadores e competências de quem não tinha código foram guardados pelo NOME.
    for d in disciplinas:
        if not d.codigo:
            d.conferir = "conferir: código da disciplina vazio no quadro-resumo"
    return disciplinas, indicadores, competencias


def unidades_por_competencia(
    disciplinas: list[Disciplina], indicadores: list[Indicador],
    competencias: dict[tuple[str, int], tuple[str, int]], fundamento: str, arquivo: str,
) -> list[Unidade]:
    saida: list[Unidade] = []
    for d in disciplinas:
        chave = d.codigo or d.nome
        numeros = sorted({i.competencia for i in indicadores if i.disciplina_codigo == chave})
        for numero in numeros:
            dela = [i for i in indicadores if i.disciplina_codigo == chave and i.competencia == numero]
            nome, pagina = competencias.get((chave, numero), ("", dela[0].pagina))
            saida.append(Unidade(d.curso, chave, numero, nome or f"(competência {numero} sem título lido)",
                                 sum(i.t + i.p for i in dela), "competencia", pagina, fundamento, arquivo))
    return saida


# ------------------------------------------------------------------------------------------------ CAHO (lista de UE)
def planos_por_lista(caminho: Path, linhas: list[tuple[int, str]], curso: str, arquivo: str,
                     indice: dict[str, int]) -> tuple[list[Disciplina], list[Unidade], str]:
    """As disciplinas e UEs pelo leitor das 587 UEs (`extrair_unidades_ensino.processar`), que fecha a soma."""
    curriculo = leitor_de_ue.processar(caminho)
    fundamento = curriculo.fundamento_normativo or ""
    disciplinas: list[Disciplina] = []
    unidades: list[Unidade] = []
    for ordem, d in enumerate(curriculo.disciplinas, start=1):
        pagina = indice.get(d.ordinal, 0)
        disciplinas.append(Disciplina(curso, ordem, d.ordinal, "", d.nome, d.ch_horas, None, None, None, None, None,
                                      None, pagina, arquivo))
        for u in d.unidades:
            unidades.append(Unidade(curso, d.ordinal, u.numero_ue, u.topico, u.ch_prevista_horas, "lista_de_ue",
                                    pagina or None, fundamento, arquivo))
    return disciplinas, unidades, fundamento


def indice_do_odt(linhas: list[tuple[int, str]]) -> dict[str, int]:
    """A página de cada seção pelo ÍNDICE do próprio documento ("SUMÁRIO DA DISCIPLINA IV / TOPOGRAFIA …" / "18").
    ⚠️ É a página IMPRESSA do documento; a do ODT (quebra gravada pelo editor) é aproximada."""
    saida: dict[str, int] = {}
    pendente: str | None = None
    for _, linha in linhas[:200]:
        l = linha.strip()
        m = re.match(r"^SUM[ÁA]RIO\s+DA\s+DISCIPLINA\s+([IVXL]+)\b", l, re.I)
        ma = re.match(r"^ANEXO\s+([A-Z])\b(.*)$", l, re.I)
        if m:
            pendente = m.group(1).upper()
            continue
        if ma:
            # O anexo A do CAHO é a disciplina MATFIS; os demais são os roteiros de palestra ("ANEXO-B", …).
            pendente = "MATFIS" if re.search(r"NIVELAMENTO", ma.group(2), re.I) else f"ANEXO-{ma.group(1).upper()}"
            continue
        if re.match(r"^SINOPSE\s+GERAL", l, re.I):
            pendente = "SINOPSE"
            continue
        if pendente and re.fullmatch(r"\d{1,3}", l):
            saida[pendente] = int(l)
            pendente = None
    # No ODT, "ANEXO A" e "NIVELAMENTO DE MATEMÁTICA E FÍSICA" são parágrafos separados da mesma célula.
    if "ANEXO-A" in saida:
        saida.setdefault("MATFIS", saida["ANEXO-A"])
    return saida


# ------------------------------------------------------------------------------------------------ palestras (AEC)
RE_PAL_CODIGO = re.compile(r"C[ÓO]DIGO\s*:\s*(\S+)\s+CARGA\s+HOR[ÁA]RIA\s*:\s*(\d+)\s*HORAS?", re.I)
# Duas grafias reais (CAHO, 07/12/2026): "ASSUNTO: SEGURANÇA ORGÂNICA" e "PALESTRA AMAZÔNIA AZUL".
RE_PAL_ASSUNTO = re.compile(r"^\s*(?:ASSUNTO\s*:|PALESTRA\s+(?:SOBRE\s+)?)\s*(.+?)\s*$", re.I)


def palestras(linhas: list[tuple[int, str]], curso: str, arquivo: str) -> list[Palestra]:
    """Os roteiros de palestra dos anexos: "CÓDIGO: AMAZUL … CARGA HORÁRIA: 2 HORAS" / "ASSUNTO: AMAZÔNIA AZUL".
    O nome sai na forma do passo 0 do Bloco 18: "ASSUNTO (CÓDIGO)"."""
    saida: list[Palestra] = []
    anexo = ""
    planas = [(p, l) for p, l in linhas]
    for k, (pagina, linha) in enumerate(planas):
        ma = re.match(r"^\s*ANEXO\s+([A-Z])\s*$", linha)
        if ma:
            anexo = ma.group(1)
        mc = RE_PAL_CODIGO.search(linha)
        if not mc or not anexo:
            continue
        codigo, ta = mc.group(1), int(mc.group(2))
        nome = ""
        for _, seguinte in planas[k + 1:k + 6]:
            ms = RE_PAL_ASSUNTO.match(seguinte)
            if ms:
                nome = limpo(ms.group(1))
                break
        if not nome:
            continue
        saida.append(Palestra(curso, len(saida) + 1, anexo, codigo, f"{nome} ({codigo})", ta, pagina, arquivo))
    return saida


# ------------------------------------------------------------------------------------------------ avaliações
COLUNAS_AVALIACOES = leitor_de_avaliacoes.COLUNAS_AVALIACOES


# ------------------------------------------------------------------------------------------------ orquestração
def gravar(destino: Path, registros: list, classe: type) -> None:
    destino.parent.mkdir(parents=True, exist_ok=True)
    with destino.open("w", encoding="utf-8", newline="\n") as f:
        w = csv.writer(f, delimiter=";", lineterminator="\n")
        nomes = [c.name for c in fields(classe)]
        w.writerow(nomes)
        for r in registros:
            d = asdict(r)
            w.writerow(["" if d[n] is None else d[n] for n in nomes])


def extrair(pasta: Path, saida: Path) -> int:
    resumos: list[Resumo] = []
    tabela: list[LinhaDaTabela] = []
    disciplinas: list[Disciplina] = []
    indicadores: list[Indicador] = []
    unidades: list[Unidade] = []
    lista_de_palestras: list[Palestra] = []
    avaliacoes: list = []

    arquivos = sorted(p for p in pasta.iterdir() if p.suffix.lower() in {".pdf", ".odt"})
    vistos: set[str] = set()
    for caminho in arquivos:
        linhas = linhas_com_pagina(caminho)
        curso = sigla_do_documento(linhas)
        if curso in vistos:
            raise SystemExit(f"[PARADO] dois documentos para {curso}: {caminho.name}")
        vistos.add(curso)
        oficio, anexo = procedencia(linhas, caminho)
        arquivo = caminho.name
        itens, avaliadas = leitor_de_avaliacoes.avaliacoes_do_pdf(caminho, curso)
        avaliacoes += itens

        if caminho.suffix.lower() == ".odt":
            indice = indice_do_odt(linhas)
            r = resumo_por_lista(linhas, curso, arquivo, oficio, anexo)
            r.proposito = proposito_por_lista(linhas)
            r.pagina = indice.get("SINOPSE", r.pagina)  # a página IMPRESSA, pelo índice (a do ODT é aproximada)
            resumos.append(r)
            tabela += tabela_por_lista(linhas, curso, arquivo)
            ds, us, _ = planos_por_lista(caminho, linhas, curso, arquivo, indice)
            disciplinas += ds
            unidades += us
            # Avaliações e palestras do ODT: a página é a do ÍNDICE do documento (sumário da disciplina, anexo).
            por_nome = {normalizar(d.nome): d.pagina for d in ds}
            por_codigo = {d.codigo: d.pagina for d in ds}
            for item in itens:
                item.pagina = por_codigo.get(item.disciplina_cod) or por_nome.get(normalizar(item.disciplina_nome),
                                                                                  item.pagina)
            pal = palestras(linhas, curso, arquivo)
            for p in pal:
                p.pagina = indice.get(f"ANEXO-{p.anexo}", p.pagina)
            lista_de_palestras += pal
        else:
            doc = fitz.open(caminho)
            paginas = [doc[i].get_text() for i in range(doc.page_count)]
            r = resumo_por_competencia(paginas, curso, arquivo, oficio, anexo)
            r.proposito = proposito_por_competencia(paginas)
            resumos.append(r)
            tabela += tabela_por_competencia(doc, curso, arquivo)
            ds, inds, comps = planos_por_competencia(doc, curso, arquivo)
            doc.close()
            # A "CH DA AVALIAÇÃO" que a tabela não deu (célula partida em "CH DA" / "AVALIAÇÃO" / "5" em linhas
            # soltas) sai do leitor de avaliações da spec 014, que lê exatamente esse caso — um leitor, não dois.
            for d in ds:
                if d.ch_avaliacao is not None:
                    continue
                par = next((a for a in avaliadas if a.ch_avaliacao is not None and (
                    (d.codigo and a.codigo == d.codigo) or normalizar(a.nome) == normalizar(d.nome))), None)
                if par is not None:
                    d.ch_avaliacao = par.ch_avaliacao
                else:
                    d.conferir = (d.conferir + "; " if d.conferir else "") + "conferir: CH DA AVALIAÇÃO não lida"
            disciplinas += ds
            indicadores += inds
            fundamento = f"{oficio}, anexo {anexo}" if oficio else ""
            unidades += unidades_por_competencia(ds, inds, comps, fundamento, arquivo)

            lista_de_palestras += palestras(linhas, curso, arquivo)

    gravar(saida / "resumo.csv", resumos, Resumo)
    gravar(saida / "tabela_de_cargas.csv", tabela, LinhaDaTabela)
    gravar(saida / "disciplinas.csv", disciplinas, Disciplina)
    gravar(saida / "indicadores.csv", indicadores, Indicador)
    gravar(saida / "unidades.csv", unidades, Unidade)
    gravar(saida / "palestras.csv", lista_de_palestras, Palestra)
    leitor_de_avaliacoes.gravar_avaliacoes(avaliacoes, saida / "avaliacoes.csv")

    print(f"{'CURSO':<10} {'FORMATO':<12} {'CHT':>5} {'SEM':>4} {'DIAS':>4} {'CH DISC':>7} {'AEC':>4} {'TR':>4} "
          f"{'TAD':>4} {'TAB':>4} {'PLANOS':>6} {'UE/COMP':>7} {'AVAL':>5} {'PAL':>4}")
    for r in resumos:
        print(f"{r.curso:<10} {r.formato:<12} {r.cht_ta or '-':>5} {r.semanas or '-':>4} {r.dias or '-':>4} "
              f"{r.ch_disciplinas or '-':>7} {r.aec or '-':>4} {r.tr or '-':>4} {r.tad or '-':>4} "
              f"{sum(1 for x in tabela if x.curso == r.curso):>4} "
              f"{sum(1 for x in disciplinas if x.curso == r.curso):>6} "
              f"{sum(1 for x in unidades if x.curso == r.curso):>7} "
              f"{sum(1 for x in avaliacoes if x.curso_codigo == r.curso):>5} "
              f"{sum(1 for x in lista_de_palestras if x.curso == r.curso):>4}")
    print(f"\nCSV em {saida}. A conferência é `python -X utf8 -m scripts.etl.conferir_curriculos_novos`.")
    return 0


def main(argv: list[str]) -> int:
    if not argv:
        print(__doc__)
        return 2
    pasta = Path(argv[0])
    if not pasta.is_dir():
        print(f"[PARADO] a pasta das fontes não existe: {pasta}")
        return 2
    saida = Path(argv[1]) if len(argv) > 1 else SAIDA_PADRAO
    return extrair(pasta, saida)


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
