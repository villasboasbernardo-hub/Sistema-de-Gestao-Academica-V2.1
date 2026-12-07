"""Lê um currículo da DEnsM — PDF ou ODT — como LINHAS de texto com a página de cada uma.

Bloco 19 (spec 034): os currículos de 2027 chegaram em dois formatos. Os C-Ap vieram em PDF, como todos os de 2026;
o do CAHO veio em ODT (o documento editável, `Anexo A - Currículo do CAHO`). Os extratores de UE e de avaliação
(`extrair_unidades_ensino.py`, `extrair_avaliacoes_curriculo.py`) leem LINHAS; este módulo é o único que sabe abrir o
arquivo, para que os dois não ganhem um segundo leitor cada.

⚠️ PARA PDF, A SAÍDA É A MESMA DE ANTES, linha a linha: `pagina.get_text()` partido em `\\n`, na ordem das páginas.
   Provado em 07/12/2026 rodando os dois extratores sobre os 24 PDFs de 2026 (`SIS11/Curriculos`) antes e depois desta
   separação: `unidades_ensino.csv`, `unidades_ensino.json`, `avaliacoes.csv` e `limites.csv` idênticos byte a byte
   (135 de 135 disciplinas fechando com as UEs, 284 itens de avaliação, 30 limites — os mesmos números dos dois lados).
⚠️ PARA ODT, a "página" é a contagem de `text:soft-page-break` — a quebra que o editor gravou ao salvar —, e por isso
   ela é APROXIMADA: no ODT do CAHO dá 47, e o índice do próprio documento numera até 80. A procedência de uma linha do
   ODT é a SEÇÃO (o sumário da disciplina), e quem cita página usa a do índice (`extrair_curriculos_novos.py`).
⚠️ Cada parágrafo do ODT vira UMA linha, inclusive dentro de célula de tabela — é o que o PDF faz com uma célula de
   duas linhas ("CÓDIGO: I … CARGA HORÁRIA: 45 HORAS" / "DISCIPLINA: …"), e é o que os extratores esperam.

Só biblioteca padrão para o ODT (é um ZIP com `content.xml`); PyMuPDF para o PDF, como sempre foi.
"""

from __future__ import annotations

import sys
import zipfile
import xml.etree.ElementTree as ET
from pathlib import Path

_TEXT = "{urn:oasis:names:tc:opendocument:xmlns:text:1.0}"
_OFFICE = "{urn:oasis:names:tc:opendocument:xmlns:office:1.0}"


def _linhas_do_pdf(caminho: Path) -> list[tuple[int, str]]:
    try:
        import fitz  # PyMuPDF
    except ImportError:  # pragma: no cover
        sys.exit("PyMuPDF ausente. Instale com: pip install pymupdf")
    doc = fitz.open(caminho)
    saida: list[tuple[int, str]] = []
    for indice, pagina in enumerate(doc):
        for linha in pagina.get_text().split("\n"):
            saida.append((indice + 1, linha))
    doc.close()
    return saida


def _linhas_do_odt(caminho: Path) -> list[tuple[int, str]]:
    raiz = ET.fromstring(zipfile.ZipFile(caminho).read("content.xml"))
    corpo = raiz.find(f"{_OFFICE}body/{_OFFICE}text")
    if corpo is None:
        return []
    pagina = 1
    saida: list[tuple[int, str]] = []

    def texto_do_paragrafo(el: ET.Element) -> str:
        nonlocal pagina
        partes: list[str] = []

        def anda(e: ET.Element) -> None:
            nonlocal pagina
            if e.text:
                partes.append(e.text)
            for f in e:
                if f.tag == _TEXT + "soft-page-break":
                    pagina += 1
                elif f.tag == _TEXT + "s":
                    partes.append(" " * int(f.get(_TEXT + "c", "1")))
                elif f.tag == _TEXT + "tab":
                    partes.append("\t")
                elif f.tag == _TEXT + "line-break":
                    partes.append("\n")
                else:
                    anda(f)
                if f.tail:
                    partes.append(f.tail)

        anda(el)
        return "".join(partes)

    def percorre(el: ET.Element) -> None:
        nonlocal pagina
        for f in el:
            if f.tag == _TEXT + "soft-page-break":
                pagina += 1
            elif f.tag in (_TEXT + "p", _TEXT + "h"):
                for linha in texto_do_paragrafo(f).split("\n"):
                    saida.append((pagina, linha))
            else:
                percorre(f)

    percorre(corpo)
    return saida


def linhas_com_pagina(caminho: Path) -> list[tuple[int, str]]:
    """(página, linha) do documento inteiro, na ordem de leitura. PDF ou ODT."""
    if caminho.suffix.lower() == ".odt":
        return _linhas_do_odt(caminho)
    return _linhas_do_pdf(caminho)


def texto_e_paginas(caminho: Path) -> tuple[str, int]:
    """O texto inteiro (as linhas juntas por `\\n`) e o número de páginas — a forma que `extrair_unidades_ensino` lê."""
    if caminho.suffix.lower() == ".odt":
        linhas = _linhas_do_odt(caminho)
        return "\n".join(l for _, l in linhas), (linhas[-1][0] if linhas else 0)
    try:
        import fitz  # PyMuPDF
    except ImportError:  # pragma: no cover
        sys.exit("PyMuPDF ausente. Instale com: pip install pymupdf")
    doc = fitz.open(caminho)
    texto = "\n".join(doc[i].get_text() for i in range(doc.page_count))
    paginas = doc.page_count
    doc.close()
    return texto, paginas
