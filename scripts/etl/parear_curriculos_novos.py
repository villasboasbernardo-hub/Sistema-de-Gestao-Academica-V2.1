"""Pareamento documento × sistema dos currículos novos — Bloco 19 (spec 034), passo 2.

Pedido de Bernardo Villas Boas, 07/12/2026: "CSV revisável por curso, documento × sistema: disciplina por disciplina,
com a decisão proposta (reaproveita a linhagem / linhagem nova / sai no currículo novo) e a diferença de CH; para os
C-Espc, as UEs a carregar e as divergências de CH documento × sistema. Regra do pareamento: mesmo código e mesma
disciplina reaproveitam a linhagem; código novo ou disciplina claramente outra abre linhagem nova; a que saiu não entra
no currículo novo e a antiga fica intacta. Mostre também, para C-Ap-HN 2027 e CAHO 2027, o que cada turma tem ligado
ao currículo atual (…) e o que mudaria se trocasse de currículo."

COMO O CÓDIGO CASA, em cada curso (medido em 07/12/2026 na cópia `remoto-20261207-135033.sql`):
  * C-Ap-HN — o sistema numera por algarismo romano (I…XVIII); o documento de 2027 escreve HN-27NN-XXXX, com NN de 01
    a 18 na MESMA ordem. "Mesmo código" = NN em romano igual ao do sistema.
  * CAHO — o ODT usa o mesmo romano (I…XX) e MATFIS, iguais aos do sistema.
  * C-Ap-FR — o documento escreve FR-27NN-XXXX, e a numeração NÃO corresponde à do sistema (I…XIII): a FR-2701 é
    "REDES ELÉTRICAS…" e a I do sistema é "INSTALAÇÕES ELÉTRICAS". Não há código em comum; o par é só pelo NOME.
  * C-Espc — o código do documento é o do sistema na maior parte (`MAANFR-001`, `HN-1104-0808`).
O nome confirma o código (grafia comparada sem acento, pontuação, preposição e plural; "TFM" = "TREINAMENTO FÍSICO
MILITAR"). Nada aqui decide sozinho o que é "claramente outra": a disciplina sem par sai como `linhagem_nova` COM a
melhor candidata do sistema ao lado, para Bernardo dizer se é a mesma.

Lê o banco LOCAL (que tem de estar com a cópia do remoto restaurada) e os CSV da extração; grava os CSV de revisão em
`scripts/etl/dados/curriculos_novos/`. Não escreve em banco nenhum.

Uso:
    python -X utf8 -m scripts.etl.parear_curriculos_novos --copia remoto-20261207-135033.sql
"""

from __future__ import annotations

import csv
import difflib
import re
import sys
import unicodedata
from pathlib import Path

import psycopg

from scripts.etl import carregar

RAIZ = Path(__file__).resolve().parents[2]
PASTA = RAIZ / "scripts" / "etl" / "dados" / "curriculos_novos"
CURSOS_NOVOS = ("C-Ap-HN", "C-Ap-FR", "CAHO")
CURSOS_UE = ("C-Espc-FR", "C-Espc-HN")
TURMAS_2027 = ("C-Ap-HN 2027", "CAHO 2027")

ROMANOS = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII", "XIII", "XIV", "XV", "XVI",
           "XVII", "XVIII", "XIX", "XX", "XXI"]
# As abreviações que o SISTEMA usa no nome (vindas da v2.0: "EQUIP. DE AUX. À NAVEGAÇÃO.", "METROLOGIA E FERRA.").
SINONIMOS = {"TFM": "TREINAMENTO FISICO MILITAR", "INFO": "INFORMATICA", "HIDRO": "HIDROGRAFICO",
             "AUX": "AUXILIO", "NAV": "NAVEGACAO", "EQUIP": "EQUIPAMENTO", "FERRA": "FERRAMENTA"}


def ler(nome: str) -> list[dict[str, str]]:
    with (PASTA / nome).open(encoding="utf-8-sig") as f:
        return list(csv.DictReader(f, delimiter=";"))


def gravar(nome: str, linhas: list[dict[str, object]]) -> None:
    with (PASTA / nome).open("w", encoding="utf-8", newline="\n") as f:
        w = csv.DictWriter(f, fieldnames=list(linhas[0].keys()), delimiter=";", lineterminator="\n")
        w.writeheader()
        for l in linhas:
            w.writerow({k: ("" if v is None else v) for k, v in l.items()})


def chave(nome: str) -> str:
    t = unicodedata.normalize("NFKD", nome or "").encode("ascii", "ignore").decode().upper()
    t = re.sub(r"[^A-Z0-9 ]", " ", t)
    palavras = []
    for p in t.split():
        palavras += SINONIMOS.get(p, p).split()
    return " ".join(p.rstrip("S") for p in palavras if p not in {"DE", "DA", "DO", "DAS", "DOS", "E", "A", "O", "COM",
                                                                   "AO", "AOS", "EM", "AS", "OS"})


def nota(a: str, b: str) -> float:
    return round(difflib.SequenceMatcher(None, chave(a), chave(b)).ratio(), 2)


def romano_do_codigo(curso: str, codigo: str) -> str | None:
    """C-Ap-HN: "HN-2701-0338" → "I". Os outros cursos: o código já é o do sistema (CAHO) ou não corresponde (C-Ap-FR)."""
    if curso == "C-Ap-HN":
        m = re.match(r"^HN-\d\d(\d\d)-", codigo)
        if m and 1 <= int(m.group(1)) <= len(ROMANOS):
            return ROMANOS[int(m.group(1)) - 1]
    if curso == "CAHO":
        return codigo
    return None


# ------------------------------------------------------------------------------------------------ o sistema
def sistema(con: psycopg.Connection) -> dict[str, dict]:
    """O currículo VIGENTE de hoje de cada curso, com disciplinas, UEs, avaliações e AEC previstas ativas."""
    saida: dict[str, dict] = {}
    with con.cursor() as cur:
        cur.execute("""
            select c.codigo, cr.id, cr.codigo, cr.versao, cr.vigente_de, cr.duracao_semanas, cr.duracao_dias,
                   cr.curriculo_modelo
              from cursos c join curriculos cr on cr.curso_id = c.id
             where c.codigo = any(%s) and cr.status = 'ativo' and cr.arquivado_em is null
             order by c.codigo, cr.vigente_de""", (list(CURSOS_NOVOS + CURSOS_UE),))
        for curso, cid, ccod, versao, vig, sem, dias, modelo in cur.fetchall():
            saida[curso] = dict(id=cid, codigo=ccod, versao=versao, vigente_de=vig, semanas=sem, dias=dias,
                                modelo=modelo)
        for curso, info in saida.items():
            cur.execute("""
                select d.id, d.codigo, d.cod_disciplina, d.nome_disciplina, d.carga_horaria_tempos, d.linhagem_id,
                       (select count(*) from instrutor_disciplina v where v.disciplina_id = d.id and v.status = 'ativo')
                  from disciplinas d where d.curriculo_id = %s and d.status = 'ativo'
                 order by d.ordem_sugerida nulls last, d.codigo""", (info["id"],))
            info["disciplinas"] = [dict(id=r[0], codigo=r[1], cod=r[2], nome=r[3], ch=r[4], linhagem=r[5],
                                        habilitados=r[6]) for r in cur.fetchall()]
            cur.execute("""
                select d.cod_disciplina, u.codigo, u.numero_ue, u.topico, u.ch_prevista_tempos
                  from unidades_ensino u join disciplinas d on d.id = u.disciplina_id
                 where d.curriculo_id = %s and u.status = 'ativo' order by d.cod_disciplina, u.numero_ue""",
                        (info["id"],))
            info["ues"] = [dict(cod=r[0], codigo=r[1], numero=r[2], topico=r[3], ch=r[4]) for r in cur.fetchall()]
            cur.execute("""
                select d.cod_disciplina, a.codigo, l.valor, a.numero, a.ta_aplicacao, a.ta_vista, a.ues_abordadas
                  from avaliacoes_curriculo a join disciplinas d on d.id = a.disciplina_id
                  join config_listas l on l.id = a.instrumento_id
                 where d.curriculo_id = %s and a.status = 'ativo' order by d.cod_disciplina, a.ordem""", (info["id"],))
            info["avaliacoes"] = [dict(cod=r[0], codigo=r[1], instrumento=r[2], numero=r[3], ta_aplicacao=r[4],
                                       ta_vista=r[5], ues=r[6]) for r in cur.fetchall()]
            cur.execute("""
                select p.codigo, p.nome, p.ta_previstos, p.obrigatoria, coalesce(d.cod_disciplina, '')
                  from aec_previstas_curriculo p left join disciplinas d on d.id = p.disciplina_id
                 where p.curriculo_id = %s and p.status = 'ativo' order by p.ordem""", (info["id"],))
            info["aec"] = [dict(codigo=r[0], nome=r[1], ta=r[2], obrigatoria=r[3], cod=r[4]) for r in cur.fetchall()]
            cur.execute("""select categoria::text, tempos from limites_curriculo
                            where curriculo_id = %s and status = 'ativo'""", (info["id"],))
            info["limites"] = dict(cur.fetchall())
    return saida


# ------------------------------------------------------------------------------------------------ disciplinas
def parear_disciplinas(curso: str, doc: list[dict[str, str]], sis: list[dict]) -> list[dict[str, object]]:
    saida: list[dict[str, object]] = []
    usados: set[str] = set()
    pares: dict[str, dict] = {}
    # 1º o código (com o nome confirmando), 2º o nome — nessa ordem, para o nome não roubar o par de outro código.
    for d in doc:
        alvo = romano_do_codigo(curso, d["codigo"]) or d["codigo"]
        s = next((x for x in sis if x["cod"] == alvo and x["id"] not in usados), None)
        if s is not None and nota(d["nome"], s["nome"]) >= 0.5:
            pares[d["ordem"]] = dict(s=s, criterio="código e nome")
            usados.add(s["id"])
    for d in doc:
        if d["ordem"] in pares:
            continue
        candidatos = [(nota(d["nome"], x["nome"]), x) for x in sis if x["id"] not in usados]
        candidatos.sort(key=lambda par: -par[0])
        if candidatos and candidatos[0][0] >= 0.8:
            pares[d["ordem"]] = dict(s=candidatos[0][1], criterio="nome")
            usados.add(candidatos[0][1]["id"])

    for d in doc:
        p = pares.get(d["ordem"])
        ch_doc = int(d["ch"]) if d["ch"] else None
        if p:
            s = p["s"]
            saida.append(dict(
                curso=curso, ordem_doc=d["ordem"], codigo_doc=d["codigo"], nome_doc=d["nome"], ch_doc=ch_doc,
                decisao_proposta="reaproveita_linhagem", disciplina_sistema=s["codigo"], cod_sistema=s["cod"],
                nome_sistema=s["nome"], ch_sistema=s["ch"], diferenca_ch=(ch_doc or 0) - s["ch"],
                habilitados_sistema=s["habilitados"], criterio=p["criterio"], nota_nome=nota(d["nome"], s["nome"]),
                candidata_sistema="", observacao="", pagina_doc=d["pagina"]))
        else:
            melhor = max(((nota(d["nome"], x["nome"]), x) for x in sis), key=lambda par: par[0], default=(0, None))
            cand = f"{melhor[1]['cod']} {melhor[1]['nome']} ({melhor[1]['ch']} TA, nota {melhor[0]})" if melhor[1] else ""
            saida.append(dict(
                curso=curso, ordem_doc=d["ordem"], codigo_doc=d["codigo"], nome_doc=d["nome"], ch_doc=ch_doc,
                decisao_proposta="linhagem_nova", disciplina_sistema="", cod_sistema="", nome_sistema="",
                ch_sistema="", diferenca_ch="", habilitados_sistema="", criterio="sem par", nota_nome="",
                candidata_sistema=cand, observacao="nenhuma disciplina do sistema com o mesmo código e nome",
                pagina_doc=d["pagina"]))
    for s in sis:
        if s["id"] not in usados:
            saida.append(dict(
                curso=curso, ordem_doc="", codigo_doc="", nome_doc="", ch_doc="", decisao_proposta="sai_no_novo",
                disciplina_sistema=s["codigo"], cod_sistema=s["cod"], nome_sistema=s["nome"], ch_sistema=s["ch"],
                diferenca_ch="", habilitados_sistema=s["habilitados"], criterio="sem par no documento", nota_nome="",
                candidata_sistema="", observacao="não entra no currículo novo; a do currículo atual fica intacta",
                pagina_doc=""))
    return saida


# ------------------------------------------------------------------------------------------------ UEs (CAHO)
def parear_ues(curso: str, pares: list[dict[str, object]], ues_doc: list[dict[str, str]], ues_sis: list[dict]
               ) -> list[dict[str, object]]:
    saida: list[dict[str, object]] = []
    for p in pares:
        if p["decisao_proposta"] == "sai_no_novo":
            continue
        cod_doc = p["codigo_doc"]
        dele_doc = [u for u in ues_doc if u["curso"] == curso and u["disciplina_codigo"] == cod_doc]
        dele_sis = [u for u in ues_sis if u["cod"] == p["cod_sistema"]] if p["cod_sistema"] else []
        # Três passes, e uma UE do sistema nunca serve a duas do documento. ⚠️ O número sozinho engana: na Hidrografia
        # do CAHO a UE 4 do documento é "SONDAGEM MULTIFEIXE" e a 4 do sistema é "SONDAGEM MONOFEIXE" — nomes com nota
        # alta e conteúdo outro (medido em 07/12/2026). Por isso o nome quase igual vem PRIMEIRO, o número depois.
        usados: set[str] = set()
        par_de: dict[int, dict] = {}
        for limiar, mesmo_numero in ((0.9, False), (0.7, True), (0.8, False)):
            for k, u in enumerate(dele_doc):
                if k in par_de:
                    continue
                livres = [x for x in dele_sis if x["codigo"] not in usados
                          and (not mesmo_numero or x["numero"] == int(u["numero"]))]
                melhor = max(((nota(u["topico"], x["topico"]), x) for x in livres), key=lambda par: par[0],
                             default=(0, None))
                if melhor[1] is not None and melhor[0] >= limiar:
                    par_de[k] = melhor[1]
                    usados.add(melhor[1]["codigo"])
        for k, u in enumerate(dele_doc):
            s = par_de.get(k)
            saida.append(dict(
                curso=curso, disciplina_doc=cod_doc, numero_doc=u["numero"], topico_doc=u["topico"], ch_doc=u["ch"],
                decisao_proposta="reaproveita_linhagem" if s else "linhagem_nova",
                ue_sistema=s["codigo"] if s else "", numero_sistema=s["numero"] if s else "",
                topico_sistema=s["topico"] if s else "", ch_sistema=s["ch"] if s else "",
                diferenca_ch=(int(u["ch"]) - s["ch"]) if s and u["ch"] else "", pagina_doc=u["pagina"]))
        for s in dele_sis:
            if s["codigo"] not in usados:
                saida.append(dict(
                    curso=curso, disciplina_doc=cod_doc, numero_doc="", topico_doc="", ch_doc="",
                    decisao_proposta="sai_no_novo", ue_sistema=s["codigo"], numero_sistema=s["numero"],
                    topico_sistema=s["topico"], ch_sistema=s["ch"], diferenca_ch="", pagina_doc=""))
    return saida


# ------------------------------------------------------------------------------------------------ avaliações
def parear_avaliacoes(curso: str, pares: list[dict[str, object]], av_doc: list[dict[str, str]], av_sis: list[dict]
                      ) -> list[dict[str, object]]:
    saida: list[dict[str, object]] = []
    for p in pares:
        if p["decisao_proposta"] == "sai_no_novo":
            for s in [a for a in av_sis if a["cod"] == p["cod_sistema"]]:
                saida.append(dict(curso=curso, disciplina_doc="", instrumento_doc="", numero_doc="", ta_aplicacao_doc="",
                                  ta_vista_doc="", abrange_doc="", decisao_proposta="sai_no_novo",
                                  avaliacao_sistema=s["codigo"], instrumento_sistema=s["instrumento"],
                                  numero_sistema=s["numero"], ta_aplicacao_sistema=s["ta_aplicacao"],
                                  ta_vista_sistema=s["ta_vista"], conferir_doc="", pagina_doc=""))
            continue
        dele_doc = [a for a in av_doc if a["curso_codigo"] == curso and a["disciplina_cod"] in
                    {p["codigo_doc"], p["nome_doc"]}]
        if not dele_doc:  # o leitor de avaliações guarda o código que ELE leu; o nome é o recurso
            dele_doc = [a for a in av_doc if a["curso_codigo"] == curso and chave(a["disciplina_nome"]) ==
                        chave(str(p["nome_doc"]))]
        dele_sis = [a for a in av_sis if a["cod"] == p["cod_sistema"]] if p["cod_sistema"] else []
        usados: set[str] = set()
        for a in dele_doc:
            s = next((x for x in dele_sis if x["instrumento"] == a["instrumento"] and x["numero"] == int(a["numero"])
                      and x["codigo"] not in usados), None)
            if s is not None:
                usados.add(s["codigo"])
            saida.append(dict(
                curso=curso, disciplina_doc=p["codigo_doc"], instrumento_doc=a["instrumento"], numero_doc=a["numero"],
                ta_aplicacao_doc=a["ta_aplicacao"], ta_vista_doc=a["ta_vista"], abrange_doc=a["ues_abordadas"],
                decisao_proposta="reaproveita_linhagem" if s else "linhagem_nova",
                avaliacao_sistema=s["codigo"] if s else "", instrumento_sistema=s["instrumento"] if s else "",
                numero_sistema=s["numero"] if s else "", ta_aplicacao_sistema=s["ta_aplicacao"] if s else "",
                ta_vista_sistema=s["ta_vista"] if s else "", conferir_doc=a["conferido"], pagina_doc=a["fonte_pagina"]))
        for s in dele_sis:
            if s["codigo"] not in usados:
                saida.append(dict(curso=curso, disciplina_doc=p["codigo_doc"], instrumento_doc="", numero_doc="",
                                  ta_aplicacao_doc="", ta_vista_doc="", abrange_doc="", decisao_proposta="sai_no_novo",
                                  avaliacao_sistema=s["codigo"], instrumento_sistema=s["instrumento"],
                                  numero_sistema=s["numero"], ta_aplicacao_sistema=s["ta_aplicacao"],
                                  ta_vista_sistema=s["ta_vista"], conferir_doc="", pagina_doc=""))
    return saida


# ------------------------------------------------------------------------------------------------ AEC previstas
def parear_aec(curso: str, palestras: list[dict[str, str]], visitas: list[dict[str, str]], aec_sis: list[dict]
               ) -> list[dict[str, object]]:
    saida: list[dict[str, object]] = []
    usados: set[str] = set()
    itens = [dict(tipo="Palestra", nome=p["nome"], ta=p["ta"], obrigatoria="true", disciplina="",
                  pagina=f"{p['pagina']} (Anexo {p['anexo']})") for p in palestras if p["curso"] == curso]
    itens += [dict(tipo="Visita Técnica", nome=v["nome"], ta=v["ta"], obrigatoria=v["obrigatoria"],
                   disciplina=v["disciplina_codigo"], pagina=v["pagina"]) for v in visitas if v["curso"] == curso]
    for i in itens:
        s = max(((nota(i["nome"], x["nome"]), x) for x in aec_sis if x["codigo"] not in usados),
                key=lambda par: par[0], default=(0, None))
        par = s[1] if s[0] >= 0.75 else None
        if par:
            usados.add(par["codigo"])
        mudou = []
        if par and str(par["ta"] or "") != str(i["ta"] or ""):
            mudou.append(f"TA {par['ta'] or 'vazio'} → {i['ta'] or 'vazio'}")
        if par and str(par["obrigatoria"]).lower() != i["obrigatoria"]:
            mudou.append(f"obrigatória {str(par['obrigatoria']).lower()} → {i['obrigatoria']}")
        saida.append(dict(curso=curso, tipo=i["tipo"], nome_doc=i["nome"], ta_doc=i["ta"],
                          obrigatoria_doc=i["obrigatoria"], disciplina_doc=i["disciplina"],
                          decisao_proposta="reaproveita_linhagem" if par else "linhagem_nova",
                          aec_sistema=par["codigo"] if par else "", nome_sistema=par["nome"] if par else "",
                          ta_sistema=par["ta"] if par else "", mudou="; ".join(mudou), pagina_doc=i["pagina"]))
    for s in aec_sis:
        if s["codigo"] not in usados:
            saida.append(dict(curso=curso, tipo="", nome_doc="", ta_doc="", obrigatoria_doc="", disciplina_doc="",
                              decisao_proposta="sai_no_novo", aec_sistema=s["codigo"], nome_sistema=s["nome"],
                              ta_sistema=s["ta"], mudou="", pagina_doc=""))
    return saida


# ------------------------------------------------------------------------------------------------ turmas de 2027
def impacto_nas_turmas(con: psycopg.Connection, pares: list[dict[str, object]]) -> list[dict[str, object]]:
    """Linha a linha da turma: o que ela tem ligado ao currículo atual e o que a TROCA (`app.trocar_linhas_da_versao`,
    feita pela tela) levaria ou deixaria para trás, dado o pareamento proposto."""
    reaproveita = {str(p["disciplina_sistema"]) for p in pares if p["decisao_proposta"] == "reaproveita_linhagem"}
    saida: list[dict[str, object]] = []
    with con.cursor() as cur:
        cur.execute("""
            select t.codigo, app.turma_tem_lancamento_no_dsa(t.id), d.codigo, d.cod_disciplina, d.nome_disciplina,
                   td.previsao_inicio, td.previsao_termino,
                   (select string_agg(i.codigo::text, ', ' order by i.codigo) from turma_disciplina_instrutor x
                      join instrutores i on i.id = x.instrutor_id
                     where x.turma_disciplina_id = td.id and x.status = 'ativo'),
                   (select count(*) from turma_disciplina_unidade u where u.turma_disciplina_id = td.id
                       and u.status = 'ativo'),
                   (select count(*) from avaliacoes_curriculo_turma a join avaliacoes_curriculo ac
                       on ac.id = a.avaliacao_curriculo_id where a.turma_id = t.id and ac.disciplina_id = d.id
                       and a.status = 'ativo'),
                   (select count(*) from registros_aula r where r.turma_id = t.id and r.status = 'ativo'
                       and (r.disciplina_id = d.id or r.unidade_ensino_id in
                            (select id from unidades_ensino where disciplina_id = d.id))),
                   (select count(*) from apoinst_planejadas ap where ap.turma_id = t.id and ap.disciplina_id = d.id)
              from turmas t join turma_disciplina td on td.turma_id = t.id and td.status = 'ativo'
              join disciplinas d on d.id = td.disciplina_id
             where t.codigo = any(%s)
             order by t.codigo, d.ordem_sugerida nulls last, d.codigo""", (list(TURMAS_2027),))
        for (turma, travada, dcod, cod, nome, ini, fim, instrutores, rateio, ajustes, aulas,
             apoinst) in cur.fetchall():
            leva = dcod in reaproveita
            ligado = [x for x in (f"designação: instrutor(es) {instrutores}" if instrutores else "",
                                  f"período {ini}–{fim}" if ini else "", f"{rateio} rateio(s) por UE" if rateio else "",
                                  f"{ajustes} ajuste(s) de avaliação" if ajustes else "",
                                  f"{aulas} aula(s)" if aulas else "", f"{apoinst} APOINST" if apoinst else "") if x]
            saida.append(dict(
                turma=turma, troca_recusada_hoje="sim" if travada else "não", disciplina=dcod, cod=cod, nome=nome,
                ligado_ao_atual="; ".join(ligado) or "nada",
                se_trocar=("leva junto (mesma linhagem)" if leva else
                           ("a linha sai inativa e o que está ligado NÃO vai para o novo" if ligado else
                            "a linha sai inativa (não há nada ligado)"))))
    return saida


def main(argv: list[str]) -> int:
    if "--copia" not in argv or argv.index("--copia") + 1 >= len(argv):
        print("Uso: python -X utf8 -m scripts.etl.parear_curriculos_novos --copia <arquivo da cópia restaurada>")
        return 2
    copia = argv[argv.index("--copia") + 1]

    disciplinas = ler("disciplinas.csv")
    unidades = ler("unidades.csv")
    avaliacoes = ler("avaliacoes.csv")
    palestras = ler("palestras.csv")
    visitas = ler("visitas.csv")
    resumos = {r["curso"]: r for r in ler("resumo.csv")}

    with psycopg.connect(carregar.CONEXAO_LOCAL) as con:
        sis = sistema(con)
        todos_pares: list[dict[str, object]] = []
        todas_ues: list[dict[str, object]] = []
        todas_av: list[dict[str, object]] = []
        todas_aec: list[dict[str, object]] = []
        for curso in CURSOS_NOVOS + CURSOS_UE:
            doc = [d for d in disciplinas if d["curso"] == curso]
            pares = parear_disciplinas(curso, doc, sis[curso]["disciplinas"])
            if curso in CURSOS_UE:
                # C-Espc: não há currículo novo — o documento É o currículo em uso. O par diz só a que disciplina do
                # sistema cada UE candidata iria; "linhagem" não se aplica.
                rotulo = {"reaproveita_linhagem": "mesma_disciplina", "linhagem_nova": "sem_par_no_sistema",
                          "sai_no_novo": "sem_par_no_documento"}
                for p in pares:
                    p["decisao_proposta"] = rotulo[str(p["decisao_proposta"])]
            todos_pares += pares
            if curso in CURSOS_NOVOS:
                todas_av += parear_avaliacoes(curso, pares, avaliacoes, sis[curso]["avaliacoes"])
                todas_aec += parear_aec(curso, palestras, visitas, sis[curso]["aec"])
            if curso == "CAHO":
                todas_ues += parear_ues(curso, pares, unidades, sis[curso]["ues"])
        impacto = impacto_nas_turmas(con, [p for p in todos_pares if p["curso"] in ("C-Ap-HN", "CAHO")])

    # C-Espc: as candidatas a UE (as COMPETÊNCIAS de cada disciplina) com a disciplina do sistema a que iriam
    ues_espc: list[dict[str, object]] = []
    for p in todos_pares:
        if p["curso"] not in CURSOS_UE or p["decisao_proposta"] != "mesma_disciplina":
            continue
        for u in unidades:
            if u["curso"] == p["curso"] and u["disciplina_codigo"] == (p["codigo_doc"] or p["nome_doc"]):
                ues_espc.append(dict(curso=p["curso"], disciplina_sistema=p["disciplina_sistema"],
                                     cod_sistema=p["cod_sistema"], ch_disciplina_sistema=p["ch_sistema"],
                                     ch_disciplina_doc=p["ch_doc"], numero=u["numero"], topico=u["topico"],
                                     ch_candidata=u["ch"], origem=u["origem"], pagina_doc=u["pagina"]))

    cursos_resumo = []
    for curso in CURSOS_NOVOS + CURSOS_UE:
        r, s = resumos[curso], sis[curso]
        cursos_resumo.append(dict(
            curso=curso, curriculo_atual=s["codigo"], versao_atual=s["versao"], vigente_de_atual=s["vigente_de"],
            semanas_atual=s["semanas"], semanas_doc=r["semanas"], dias_atual=s["dias"], dias_doc=r["dias"],
            modelo_atual=s["modelo"], formato_doc=r["formato"],
            ch_disciplinas_atual=sum(d["ch"] for d in s["disciplinas"]),
            ch_disciplinas_doc=r["ch_disciplinas"] or sum(int(d["ch"]) for d in disciplinas if d["curso"] == curso),
            disciplinas_atual=len(s["disciplinas"]), disciplinas_doc=sum(1 for d in disciplinas if d["curso"] == curso),
            aec_atual=s["limites"].get("AEC", ""), aec_doc=r["aec"], tr_atual=s["limites"].get("TR", ""),
            tr_doc=r["tr"], tad_atual=s["limites"].get("TAD", ""), tad_doc=r["tad"], cht_doc=r["cht_ta"],
            oficio=r["oficio"], anexo=r["anexo"], medido_em=copia))

    gravar("pareamento_resumo.csv", cursos_resumo)
    gravar("pareamento_disciplinas.csv", todos_pares)
    gravar("pareamento_ues_caho.csv", todas_ues)
    gravar("pareamento_avaliacoes.csv", todas_av)
    gravar("pareamento_aec.csv", todas_aec)
    gravar("ues_c_espc.csv", ues_espc)
    gravar("impacto_turmas_2027.csv", impacto)

    for curso in CURSOS_NOVOS + CURSOS_UE:
        dele = [p for p in todos_pares if p["curso"] == curso]
        contagem: dict[str, int] = {}
        for p in dele:
            contagem[str(p["decisao_proposta"])] = contagem.get(str(p["decisao_proposta"]), 0) + 1
        print(f"{curso:<10} {contagem}")
    print(f"\nMedido contra o banco LOCAL com a cópia {copia}. CSV em {PASTA}.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
