"""Gera a migration de DADO do Bloco 19 (spec 034) — os currículos de 2027 do C-Ap-HN, do C-Ap-FR e do CAHO.

    python -X utf8 -m scripts.etl.gerar_carga_de_curriculos_novos > supabase/migrations/20261207200144_curriculos_2027.sql

Lê SÓ os CSV revisados de `scripts/etl/dados/curriculos_novos/` (extração, pareamento e visitas, aprovados por Bernardo
Villas Boas no passo 2, 07/12/2026) e escreve o SQL que, para cada um dos três cursos, cria o currículo N+1 com vigência
01/01/2027 e o conteúdo do documento oficial. Grava também `avaliacoes_em_duvida.csv` — os itens que ficam FORA (D-7).

As decisões do passo 2 que este gerador materializa (todas de Bernardo, 07/12/2026):
  D-1 · C-Ap-HN e C-Ap-FR nascem por COMPETÊNCIAS (`curriculo_modelo = 'competencias'`) e SEM UE, como o documento é; o
        CAHO nasce com as 131 UEs do ODT. Os C-Espc NÃO são tocados (o item 4 ficou sem objeto).
  D-2 · o código da disciplina é o OFICIAL do documento (`HN-2701-0338`, `FR-2701-1210`; o CAHO, o romano).
  D-3 · o nome é o do documento; o "Nome no DSA" vem da linhagem.
  D-4 · "Redes Elétricas…" do C-Ap-FR abre linhagem nova (o pareamento já diz isso).
  D-5 · as habilitações de instrutor vêm da disciplina de MESMA linhagem; linhagem nova nasce sem.
  D-6 · as regras de avaliação (`avaliacoes_planejadas`) NÃO são copiadas.
  D-7 · só entram as avaliações lidas sem dúvida; as com `conferir` vão para a lista, e Bernardo as cadastra pela tela.
  D-8 · o CAHO não declara dias nem TAD: os dias vêm do currículo atual (350); sem limite de TAD.
  D-9 · período, ordem, local, técnica, prioridade e modo de atribuição vêm da linhagem; linhagem nova nasce sem.
⚠️ A LINHAGEM ANTIGA É ACHADA PELA CHAVE NATURAL, NUNCA PELO CÓDIGO GERADO: disciplina = (currículo vigente na véspera,
   código); UE = (disciplina, número); avaliação = (disciplina, instrumento, número); AEC = (currículo, nome). Os
   códigos `UE-`, `AVC-` e `AEP-` saem de sequência e NÃO coincidem entre o remoto e o banco local recarregado pelo ETL —
   e as AEC previstas nem existem no local (foram carga autorizada do Bloco 18, só no remoto).

O arquivo gerado NUNCA é editado à mão: rodar o gerador de novo dá o mesmo arquivo (provado no teste de unidade).
"""

from __future__ import annotations

import csv
import re
import sys
from pathlib import Path

from scripts.etl.parear_curriculos_novos import chave

RAIZ = Path(__file__).resolve().parents[2]
PASTA = RAIZ / "scripts" / "etl" / "dados" / "curriculos_novos"
ARQUIVO = "20261207200144_curriculos_2027.sql"
CURSOS = ("C-Ap-HN", "C-Ap-FR", "CAHO")
VIGENCIA = "2027-01-01"
VESPERA = "2026-12-31"
INSTRUMENTOS = {"PE", "PM", "PP", "PO", "PD", "TG", "TI", "EC", "PJ", "MN", "OD"}


def ler(nome: str) -> list[dict[str, str]]:
    with (PASTA / nome).open(encoding="utf-8-sig") as f:
        return list(csv.DictReader(f, delimiter=";"))


def lit(valor: object) -> str:
    if valor is None or valor == "":
        return "null"
    return "'" + str(valor).replace("'", "''") + "'"


def num(valor: str | None) -> str:
    return valor.strip() if valor and valor.strip().isdigit() else "null"


def sem_espaco(codigo: str) -> str:
    return re.sub(r"\s*-\s*", "-", codigo or "").strip()


def montar() -> tuple[str, list[dict[str, str]], dict[str, dict[str, int]]]:
    resumos = {r["curso"]: r for r in ler("resumo.csv")}
    disciplinas = [d for d in ler("disciplinas.csv") if d["curso"] in CURSOS]
    pares = [p for p in ler("pareamento_disciplinas.csv") if p["curso"] in CURSOS]
    unidades = [u for u in ler("unidades.csv") if u["curso"] == "CAHO"]
    pares_ue = ler("pareamento_ues_caho.csv")
    avaliacoes = [a for a in ler("avaliacoes.csv") if a["curso_codigo"] in CURSOS]
    pares_av = [p for p in ler("pareamento_avaliacoes.csv") if p["curso"] in CURSOS]
    pares_aec = [p for p in ler("pareamento_aec.csv") if p["curso"] in CURSOS and p["nome_doc"]]

    # ---------------------------------------------------------------- disciplinas: o par, pelo código do documento
    par_da_disciplina = {(p["curso"], p["codigo_doc"]): p for p in pares if p["codigo_doc"]}
    disc_linhas: list[str] = []
    for d in disciplinas:
        p = par_da_disciplina[(d["curso"], d["codigo"])]
        antigo = p["cod_sistema"] if p["decisao_proposta"] == "reaproveita_linhagem" else ""
        disc_linhas.append(f"    ({lit(d['curso'])}, {int(d['ordem'])}, {lit(d['codigo'])}, {lit(d['nome'])}, "
                           f"{int(d['ch'])}, {lit(antigo)})")

    # ---------------------------------------------------------------- UEs do CAHO
    par_da_ue = {(p["disciplina_doc"], p["numero_doc"]): p for p in pares_ue if p["numero_doc"]}
    ue_linhas: list[str] = []
    for u in unidades:
        p = par_da_ue[(u["disciplina_codigo"], u["numero"])]
        disc_antiga = par_da_disciplina[("CAHO", u["disciplina_codigo"])]["cod_sistema"]
        numero_antigo = p["numero_sistema"] if p["decisao_proposta"] == "reaproveita_linhagem" else ""
        ue_linhas.append(f"    ({lit(u['disciplina_codigo'])}, {int(u['numero'])}, {lit(u['topico'])}, {int(u['ch'])}, "
                         f"{lit(disc_antiga)}, {num(numero_antigo)}::smallint, {lit(u['fundamento'])})")

    # ---------------------------------------------------------------- avaliações: só as sem dúvida (D-7)
    def disciplina_da_avaliacao(a: dict[str, str]) -> dict[str, str] | None:
        cod = sem_espaco(a["disciplina_cod"])
        return next((d for d in disciplinas if d["curso"] == a["curso_codigo"] and
                     (sem_espaco(d["codigo"]) == cod or chave(d["nome"]) == chave(a["disciplina_nome"]))), None)

    av_linhas: list[str] = []
    em_duvida: list[dict[str, str]] = []
    contagem: dict[str, dict[str, int]] = {c: {"disciplinas": 0, "ch": 0, "ues": 0, "ch_ues": 0, "avaliacoes": 0,
                                               "limites": 0, "aec": 0} for c in CURSOS}
    vistas: set[tuple[str, str, str, int]] = set()
    for a in avaliacoes:
        d = disciplina_da_avaliacao(a)
        motivo = a["conferido"] or ""
        if d is None:
            motivo = motivo or "conferir: disciplina do item não identificada"
        elif a["instrumento"] not in INSTRUMENTOS:
            motivo = motivo or f"conferir: instrumento {a['instrumento']!r} fora da lista"
        elif not a["fonte_pagina"].isdigit():
            motivo = motivo or "conferir: página não lida"
        if motivo:
            em_duvida.append(dict(curso=a["curso_codigo"], disciplina=(d["codigo"] if d else a["disciplina_cod"]),
                                  nome=a["disciplina_nome"], pagina=a["fonte_pagina"], instrumento_lido=a["instrumento"],
                                  numero=a["numero"], duvida=motivo.replace("conferir: ", ""), trecho=a["trecho"]))
            continue
        assert d is not None
        chave_item = (a["curso_codigo"], d["codigo"], a["instrumento"], int(a["numero"]))
        if chave_item in vistas:  # o índice `avc_numero_unico` recusaria — melhor dizer aqui, com o item
            raise SystemExit(f"[PARADO] avaliação repetida no documento: {chave_item}")
        vistas.add(chave_item)
        p = next((x for x in pares_av if x["curso"] == a["curso_codigo"] and x["disciplina_doc"] == d["codigo"]
                  and x["instrumento_doc"] == a["instrumento"] and x["numero_doc"] == a["numero"]), None)
        reaproveita = p is not None and p["decisao_proposta"] == "reaproveita_linhagem"
        disc_antiga = par_da_disciplina[(a["curso_codigo"], d["codigo"])]["cod_sistema"]
        av_linhas.append(
            f"    ({lit(a['curso_codigo'])}, {lit(d['codigo'])}, {int(a['ordem'])}, {lit(a['instrumento'])}, "
            f"{int(a['numero'])}, {num(a['ue_computada'])}::smallint, {lit(a['ues_abordadas'])}, "
            f"{num(a['ta_aplicacao'])}::smallint, {num(a['ta_vista'])}::smallint, {lit(a['fonte_arquivo'])}, "
            f"{int(a['fonte_pagina'])}, {lit(disc_antiga if reaproveita else '')}, "
            f"{lit(p['instrumento_sistema'] if reaproveita else '')}, "
            f"{num(p['numero_sistema'] if reaproveita else '')}::smallint)")
        contagem[a["curso_codigo"]]["avaliacoes"] += 1

    # ---------------------------------------------------------------- AEC previstas (palestras e visitas nomeadas)
    aec_linhas: list[str] = []
    ordem_aec: dict[str, int] = {}
    for p in pares_aec:
        curso = p["curso"]
        ordem_aec[curso] = ordem_aec.get(curso, 0) + 1
        r = resumos[curso]
        if p["tipo"] == "Palestra" and r["formato"] == "competencia":
            m = re.match(r"(\d+) \(Anexo (\w)\)", p["pagina_doc"])
            pagina = f"{r['anexo']}-{m.group(1)} (Anexo {m.group(2)})" if m else p["pagina_doc"]
        else:
            pagina = p["pagina_doc"]
        observacao = ""
        if p["tipo"] == "Visita Técnica" and not p["ta_doc"]:
            observacao = "O currículo não dá TA para esta visita."
        if "Porto do Açu" in p["nome_doc"]:
            observacao = "Facultativa («poderá»); o currículo dá a duração em dias («2 dias»), não em TA."
        elif p["obrigatoria_doc"] == "false":
            observacao = (observacao + " " if observacao else "") + "Facultativa («poderá»)."
        antigo = p["nome_sistema"] if p["decisao_proposta"] == "reaproveita_linhagem" else ""
        aec_linhas.append(f"    ({lit(curso)}, {ordem_aec[curso]}, {lit(p['nome_doc'])}, {lit(p['tipo'])}, "
                          f"{num(p['ta_doc'])}::smallint, {lit(p['disciplina_doc'])}, {p['obrigatoria_doc'] or 'true'}, "
                          f"{lit(r['arquivo'])}, {lit(pagina)}, {lit(observacao)}, {lit(antigo)})")
        contagem[curso]["aec"] += 1

    # ---------------------------------------------------------------- currículos e limites
    cur_linhas: list[str] = []
    lim_linhas: list[str] = []
    for curso in CURSOS:
        r = resumos[curso]
        if r["formato"] == "competencia":
            descricao = f"Currículo de 2027 — {r['oficio']}, anexo {r['anexo']} (Bloco 19)."
        else:
            descricao = f"Currículo de 2027 — Anexo {r['anexo']} (ODT), {r['oficio']} (Bloco 19)."
        modelo = "competencias" if r["formato"] == "competencia" else "unidades_de_ensino"
        cur_linhas.append(f"    ({lit(curso)}, {lit(descricao)}, {lit(r['proposito'])}, {num(r['semanas'])}::numeric, "
                          f"{num(r['dias'])}::integer, {lit(modelo)})")
        for categoria in ("AEC", "TR", "TAD"):
            tempos = r[categoria.lower()]
            if tempos:
                lim_linhas.append(f"    ({lit(curso)}, {lit(categoria)}, {int(tempos)}, {lit(r['arquivo'])}, "
                                  f"{int(r['pagina'])})")
                contagem[curso]["limites"] += 1
        dele = [d for d in disciplinas if d["curso"] == curso]
        contagem[curso]["disciplinas"] = len(dele)
        contagem[curso]["ch"] = sum(int(d["ch"]) for d in dele)
        if curso == "CAHO":
            contagem[curso]["ues"] = len(unidades)
            contagem[curso]["ch_ues"] = sum(int(u["ch"]) for u in unidades)

    # ---------------------------------------------------------------- o SQL
    s: list[str] = []
    p = s.append
    p("-- =================================================================================")
    p("-- Spec 034 · Bloco 19 — OS CURRÍCULOS DE 2027 do C-Ap-HN, do C-Ap-FR e do CAHO (migration de DADO)")
    p("-- Data local: 07/12/2026 (o carimbo do nome é UTC; não renomear).")
    p("--")
    p("-- ⚠️ GERADA, NÃO ESCRITA À MÃO. Refaça com:")
    p("--      python -X utf8 -m scripts.etl.gerar_carga_de_curriculos_novos > supabase/migrations/" + ARQUIVO)
    p("--    A entrada são os CSV de `scripts/etl/dados/curriculos_novos/`, revisados no passo 2 e aprovados por Bernardo")
    p("--    Villas Boas em 07/12/2026 (D-1 a D-11, `specs/034-bloco-19-curriculos-2027/passo-2-pareamento.md`).")
    p("--")
    p("-- O QUE FAZ, por curso: o currículo N+1 com vigência 01/01/2027 (FUTURO até lá — RC-2, RC-3), copiado do vigente")
    p("-- na véspera (`copiada_de`) e com o conteúdo do DOCUMENTO OFICIAL: disciplinas (código, nome e CH do documento,")
    p("-- linhagem da antiga quando é a mesma disciplina), UEs (só o CAHO), avaliações do currículo lidas sem dúvida,")
    p("-- limites de AEC/TR/TAD, AEC previstas (palestras dos anexos e visitas nomeadas) e as habilitações de instrutor")
    p("-- das disciplinas de mesma linhagem.")
    for curso in CURSOS:
        c = contagem[curso]
        p(f"--   {curso:<8} {c['disciplinas']} disciplinas ({c['ch']} TA) · {c['ues']} UEs · {c['avaliacoes']} avaliações · "
          f"{c['limites']} limites · {c['aec']} AEC previstas")
    p(f"--   {len(em_duvida)} avaliações com dúvida ficam FORA (D-7): `scripts/etl/dados/curriculos_novos/avaliacoes_em_duvida.csv`.")
    p("--")
    p("-- ⚠️ SÓ ACRESCENTA (regra 9.4, emenda de 19/10/2026): nenhuma linha existente muda. O currículo atual, as turmas")
    p("--    (inclusive as de 2027) e os C-Espc ficam intactos — a troca de currículo das turmas é de Bernardo, pela tela.")
    p("-- ⚠️ ABSTÉM-SE numa base sem os três cursos (o `db reset`); no LOCAL quem aplica é a ETAPA 6d do ETL, com ESTE")
    p("--    arquivo, depois das outras cargas — com dois currículos ativos, `app.versao_unica_do_curso` exige `curriculo_id`")
    p("--    em toda linha nova, e as cargas antigas inserem sem ele.")
    p("-- ⚠️ IDEMPOTENTE: o curso que já tem o currículo desta carga (`origem_migracao_v1`) é pulado. RECUSA o curso que já")
    p("--    tenha OUTRO currículo ativo de 01/01/2027 em diante (RC-2: no máximo um futuro).")
    p("-- ⚠️ A LINHAGEM ANTIGA É ACHADA PELA CHAVE NATURAL (ver o gerador); a que não achar abre linhagem nova e é CONTADA")
    p("--    no aviso — no remoto a conferência exige zero.")
    p("-- ⚠️ Nada aqui lê o relógio do servidor (D20): a vigência e a véspera são datas fixas.")
    p("--")
    p("-- REVERSÃO (provada numa base descartável antes do remoto; enquanto nenhuma turma seguir os currículos novos):")
    p(f"--   delete das linhas com origem_migracao_v1 = '{ARQUIVO}' em instrutor_disciplina, aec_previstas_curriculo,")
    p("--   avaliacoes_curriculo, limites_curriculo, unidades_ensino, disciplinas e curriculos, nessa ordem. O evento de")
    p("--   `migracao_log` NÃO é apagado (regra 5). Roteiro executável: `specs/034-bloco-19-curriculos-2027/reversao.sql`.")
    p("-- =================================================================================")
    p("")
    p("do $carga$")
    p("declare")
    p(f"  v_arquivo  constant text := {lit(ARQUIVO)};")
    p(f"  v_vigencia constant date := {lit(VIGENCIA)};")
    p(f"  v_vespera  constant date := {lit(VESPERA)};")
    p("  r          record;")
    p("  v_curso    uuid;")
    p("  v_atual    uuid;")
    p("  v_novo     uuid;")
    p("  v_versao   smallint;")
    p("  v_n        integer;")
    p("  v_soma     integer;")
    p("  v_sem_par  text;")
    p("  v_novas_ue integer;")
    p("  v_novas_av integer;")
    p("  v_novas_aec integer;")
    p("begin")
    p(f"  if (select count(*) from public.cursos where codigo in ({', '.join(lit(c) for c in CURSOS)})) = 0 then")
    p("    raise notice 'currículos de 2027 (Bloco 19): base sem os cursos, a carga não se aplica aqui (db reset). No local ela vem pela ETAPA 6d do ETL.';")
    p("    return;")
    p("  end if;")
    p("")
    p("  create temporary table _cur (curso text, descricao text, proposito text, semanas numeric, dias integer,")
    p("                               modelo text) on commit drop;")
    p("  insert into _cur values")
    p(",\n".join(cur_linhas) + ";")
    p("")
    p("  create temporary table _disc (curso text, ordem integer, cod text, nome text, ch integer, cod_antigo text)")
    p("    on commit drop;")
    p("  insert into _disc values")
    p(",\n".join(disc_linhas) + ";")
    p("")
    p("  create temporary table _ue (cod text, numero smallint, topico text, ch integer, cod_antigo text,")
    p("                              numero_antigo smallint, fundamento text) on commit drop;")
    p("  insert into _ue values")
    p(",\n".join(ue_linhas) + ";")
    p("")
    p("  create temporary table _av (curso text, cod text, ordem integer, instrumento text, numero integer, ue smallint,")
    p("                              ues_abordadas text, ta_aplicacao smallint, ta_vista smallint, fonte_arquivo text,")
    p("                              fonte_pagina integer, cod_antigo text, instrumento_antigo text,")
    p("                              numero_antigo smallint) on commit drop;")
    p("  insert into _av values")
    p(",\n".join(av_linhas) + ";")
    p("")
    p("  create temporary table _lim (curso text, categoria text, tempos integer, fonte_arquivo text, fonte_pagina integer)")
    p("    on commit drop;")
    p("  insert into _lim values")
    p(",\n".join(lim_linhas) + ";")
    p("")
    p("  create temporary table _aec (curso text, ordem integer, nome text, tipo text, ta smallint, cod text,")
    p("                               obrigatoria boolean, fonte_arquivo text, fonte_pagina text, observacao text,")
    p("                               nome_antigo text) on commit drop;")
    p("  insert into _aec values")
    p(",\n".join(aec_linhas) + ";")
    p("")
    p("  for r in select * from _cur loop")
    p("    select id into v_curso from public.cursos where codigo = r.curso;")
    p("    if v_curso is null then")
    p("      raise exception 'currículos de 2027 (Bloco 19): o curso % não existe nesta base, e os outros existem.', r.curso;")
    p("    end if;")
    p("    if exists (select 1 from public.curriculos where curso_id = v_curso and origem_migracao_v1 = v_arquivo) then")
    p("      raise notice 'currículos de 2027 (Bloco 19): % já tem o currículo desta carga — pulado.', r.curso;")
    p("      continue;")
    p("    end if;")
    p("    if exists (select 1 from public.curriculos where curso_id = v_curso and status = 'ativo'")
    p("                and vigente_de >= v_vigencia) then")
    p("      raise exception 'currículos de 2027 (Bloco 19): % já tem outro currículo ativo de 01/01/2027 em diante (RC-2).', r.curso;")
    p("    end if;")
    p("    v_atual := app.curriculo_vigente(v_curso, v_vespera);")
    p("    if v_atual is null then")
    p("      raise exception 'currículos de 2027 (Bloco 19): % não tem currículo vigente em 31/12/2026.', r.curso;")
    p("    end if;")
    p("    select coalesce(max(versao), 0) + 1 into v_versao from public.curriculos where curso_id = v_curso;")
    p("    v_novo := gen_random_uuid();")
    p("")
    p("    -- 1. o currículo (RC-1: propósito, duração e modelo são dele; os dias que o documento não dá vêm do atual, D-8)")
    p("    insert into public.curriculos (id, curso_id, versao, vigente_de, descricao, proposito, duracao_semanas,")
    p("                                   duracao_dias, curriculo_modelo, copiada_de, origem_migracao_v1)")
    p("    select v_novo, v_curso, v_versao, v_vigencia, r.descricao, r.proposito, r.semanas,")
    p("           coalesce(r.dias, a.duracao_dias), r.modelo, v_atual, v_arquivo")
    p("      from public.curriculos a where a.id = v_atual;")
    p("")
    p("    -- 2. as disciplinas; a linhagem e o que não está no documento vêm da antiga (D-3, D-9)")
    p("    -- ⚠️ A disciplina antiga é só a ORIGEM da linhagem, não o destino: a que faltar abre linhagem nova e é CONTADA no")
    p("    --    aviso, como a UE e a AEC. Medido em 07/12/2026: no banco do ETL o CAHO não tem `MATFIS` (MAT e FIS")
    p("    --    seguem desdobradas ali, PEND-021-1); no remoto a conferência exige zero.")
    p("    select string_agg(x.cod_antigo, ', ') into v_sem_par")
    p("      from _disc x")
    p("     where x.curso = r.curso and x.cod_antigo is not null")
    p("       and not exists (select 1 from public.disciplinas o where o.curriculo_id = v_atual")
    p("                          and o.cod_disciplina = x.cod_antigo and o.status = 'ativo');")
    p("    insert into public.disciplinas (curso_id, curriculo_id, linhagem_id, cod_disciplina, nome_disciplina,")
    p("                                    carga_horaria_tempos, ordem_sugerida, prioridade_alocacao_peso, previsao_inicio,")
    p("                                    previsao_termino, modo_atribuicao_padrao, tecnica_ensino_sugerida, local_padrao,")
    p("                                    sem_unidades_ensino, nome_no_dsa, presencial, origem_migracao_v1)")
    p("    select v_curso, v_novo, coalesce(o.linhagem_id, gen_random_uuid()), x.cod, x.nome, x.ch, o.ordem_sugerida,")
    p("           o.prioridade_alocacao_peso, o.previsao_inicio, o.previsao_termino,")
    p("           coalesce(o.modo_atribuicao_padrao, 'dividido'), o.tecnica_ensino_sugerida, o.local_padrao,")
    p("           coalesce(o.sem_unidades_ensino, false), o.nome_no_dsa, coalesce(o.presencial, false), v_arquivo")
    p("      from _disc x")
    p("      left join public.disciplinas o on o.curriculo_id = v_atual and o.cod_disciplina = x.cod_antigo")
    p("                                    and o.status = 'ativo'")
    p("     where x.curso = r.curso")
    p("     order by x.ordem;")
    p("")
    p("    -- 3. as UEs (só o CAHO tem: D-1)")
    p("    if r.modelo = 'unidades_de_ensino' then")
    p("      insert into public.unidades_ensino (disciplina_id, curso_id, linhagem_id, numero_ue, topico, ch_prevista_tempos,")
    p("                                          tecnica_ensino_sugerida, fundamento_normativo, origem_migracao_v1)")
    p("      select d.id, v_curso, coalesce(uo.linhagem_id, gen_random_uuid()), x.numero, x.topico, x.ch,")
    p("             uo.tecnica_ensino_sugerida, x.fundamento, v_arquivo")
    p("        from _ue x")
    p("        join public.disciplinas d on d.curriculo_id = v_novo and d.cod_disciplina = x.cod")
    p("        left join public.disciplinas dold on dold.curriculo_id = v_atual and dold.cod_disciplina = x.cod_antigo")
    p("                                         and dold.status = 'ativo'")
    p("        left join public.unidades_ensino uo on uo.disciplina_id = dold.id and uo.numero_ue = x.numero_antigo")
    p("                                           and uo.status = 'ativo'")
    p("       order by x.cod, x.numero;")
    p("      select count(*) into v_novas_ue from _ue x")
    p("       where x.numero_antigo is not null")
    p("         and not exists (select 1 from public.unidades_ensino uo join public.disciplinas dold on dold.id = uo.disciplina_id")
    p("                          where dold.curriculo_id = v_atual and dold.cod_disciplina = x.cod_antigo")
    p("                            and uo.numero_ue = x.numero_antigo and uo.status = 'ativo');")
    p("    else")
    p("      v_novas_ue := 0;")
    p("    end if;")
    p("")
    p("    -- 4. as avaliações do currículo lidas sem dúvida (D-7)")
    p("    insert into public.avaliacoes_curriculo (disciplina_id, curso_id, linhagem_id, ordem, instrumento_id, numero,")
    p("                                             unidade_ensino_id, origem_ue, ues_abordadas, ta_aplicacao,")
    p("                                             origem_ta_aplicacao, ta_vista, origem_ta_vista, origem_item,")
    p("                                             fonte_arquivo, fonte_pagina, origem_migracao_v1)")
    p("    select d.id, v_curso, coalesce(ao.linhagem_id, gen_random_uuid()), x.ordem, i.id, x.numero, u.id,")
    p("           case when u.id is not null then 'curriculo' end, x.ues_abordadas, x.ta_aplicacao,")
    p("           case when x.ta_aplicacao is not null then 'curriculo' end, x.ta_vista,")
    p("           case when x.ta_vista is not null then 'curriculo' end, 'curriculo', x.fonte_arquivo, x.fonte_pagina,")
    p("           v_arquivo")
    p("      from _av x")
    p("      join public.disciplinas d on d.curriculo_id = v_novo and d.cod_disciplina = x.cod")
    p("      join public.config_listas i on i.lista = 'instrumentos_avaliacao' and i.valor = x.instrumento")
    p("      left join public.unidades_ensino u on u.disciplina_id = d.id and u.numero_ue = x.ue and u.status = 'ativo'")
    p("      left join public.disciplinas dold on dold.curriculo_id = v_atual and dold.cod_disciplina = x.cod_antigo")
    p("                                       and dold.status = 'ativo'")
    p("      left join public.config_listas io on io.lista = 'instrumentos_avaliacao' and io.valor = x.instrumento_antigo")
    p("      left join public.avaliacoes_curriculo ao on ao.disciplina_id = dold.id and ao.instrumento_id = io.id")
    p("                                              and ao.numero = x.numero_antigo and ao.status = 'ativo'")
    p("     where x.curso = r.curso")
    p("     order by x.cod, x.ordem;")
    p("    select count(*) into v_novas_av from _av x")
    p("     where x.curso = r.curso and x.numero_antigo is not null")
    p("       and not exists (select 1 from public.avaliacoes_curriculo ao")
    p("                         join public.disciplinas dold on dold.id = ao.disciplina_id")
    p("                         join public.config_listas io on io.id = ao.instrumento_id")
    p("                        where dold.curriculo_id = v_atual and dold.cod_disciplina = x.cod_antigo")
    p("                          and io.valor = x.instrumento_antigo and ao.numero = x.numero_antigo and ao.status = 'ativo');")
    p("")
    p("    -- 5. os limites de AEC, TR e TAD do quadro-resumo (o CAHO não declara TAD: D-8)")
    p("    insert into public.limites_curriculo (curso_id, curriculo_id, categoria, tempos, fonte_arquivo, fonte_pagina,")
    p("                                          origem_migracao_v1)")
    p("    select v_curso, v_novo, x.categoria::public.categoria_normativa, x.tempos, x.fonte_arquivo, x.fonte_pagina, v_arquivo")
    p("      from _lim x where x.curso = r.curso;")
    p("")
    p("    -- 6. as AEC previstas: palestras dos anexos e visitas nomeadas (a regra do passo 0 do Bloco 18)")
    p("    insert into public.aec_previstas_curriculo (curso_id, curriculo_id, linhagem_id, nome, tipo_atividade_id,")
    p("                                                ta_previstos, disciplina_id, obrigatoria, ordem, fonte_arquivo,")
    p("                                                fonte_pagina, observacao, origem_migracao_v1)")
    p("    select v_curso, v_novo, coalesce(ao.linhagem_id, gen_random_uuid()), x.nome, t.id, x.ta, d.id, x.obrigatoria,")
    p("           x.ordem, x.fonte_arquivo, x.fonte_pagina, x.observacao, v_arquivo")
    p("      from _aec x")
    p("      join public.config_listas t on t.lista = 'tipos_atividade' and t.valor = x.tipo")
    p("      left join public.disciplinas d on d.curriculo_id = v_novo and d.cod_disciplina = x.cod")
    p("      left join public.aec_previstas_curriculo ao on ao.curriculo_id = v_atual and ao.nome = x.nome_antigo")
    p("                                                 and ao.status = 'ativo'")
    p("     where x.curso = r.curso")
    p("     order by x.ordem;")
    p("    select count(*) into v_novas_aec from _aec x")
    p("     where x.curso = r.curso and x.nome_antigo is not null")
    p("       and not exists (select 1 from public.aec_previstas_curriculo ao where ao.curriculo_id = v_atual")
    p("                          and ao.nome = x.nome_antigo and ao.status = 'ativo');")
    p("")
    p("    -- 7. as habilitações de instrutor das disciplinas de mesma linhagem (D-5)")
    p("    insert into public.instrutor_disciplina (instrutor_id, disciplina_id, modo_atribuicao, origem_migracao_v1)")
    p("    select v.instrutor_id, dn.id, v.modo_atribuicao, v_arquivo")
    p("      from _disc x")
    p("      join public.disciplinas dn on dn.curriculo_id = v_novo and dn.cod_disciplina = x.cod")
    p("      join public.disciplinas dold on dold.curriculo_id = v_atual and dold.cod_disciplina = x.cod_antigo")
    p("                                  and dold.status = 'ativo'")
    p("      join public.instrutor_disciplina v on v.disciplina_id = dold.id and v.status = 'ativo'")
    p("     where x.curso = r.curso and x.cod_antigo is not null;")
    p("")
    p("    -- 8. as asserções: o que entrou é exatamente o que o documento declara")
    p("    select count(*), coalesce(sum(carga_horaria_tempos), 0) into v_n, v_soma")
    p("      from public.disciplinas where curriculo_id = v_novo and status = 'ativo';")
    p("    if (r.curso, v_n, v_soma) not in (" + ", ".join(
        f"({lit(c)}, {contagem[c]['disciplinas']}, {contagem[c]['ch']})" for c in CURSOS) + ") then")
    p("      raise exception 'currículos de 2027 (Bloco 19): % ficou com % disciplinas e % TA.', r.curso, v_n, v_soma;")
    p("    end if;")
    p("    select count(*), coalesce(sum(u.ch_prevista_tempos), 0) into v_n, v_soma")
    p("      from public.unidades_ensino u join public.disciplinas d on d.id = u.disciplina_id")
    p("     where d.curriculo_id = v_novo and u.status = 'ativo';")
    p("    if (r.curso, v_n, v_soma) not in (" + ", ".join(
        f"({lit(c)}, {contagem[c]['ues']}, {contagem[c]['ch_ues']})" for c in CURSOS) + ") then")
    p("      raise exception 'currículos de 2027 (Bloco 19): % ficou com % UEs e % TA de UE.', r.curso, v_n, v_soma;")
    p("    end if;")
    p("    if exists (select 1 from public.disciplinas d where d.curriculo_id = v_novo and r.modelo = 'unidades_de_ensino'")
    p("                and d.carga_horaria_tempos <> (select coalesce(sum(u.ch_prevista_tempos), 0) from public.unidades_ensino u")
    p("                                                where u.disciplina_id = d.id and u.status = 'ativo')) then")
    p("      raise exception 'currículos de 2027 (Bloco 19): % tem disciplina cuja soma das UEs não fecha a CH.', r.curso;")
    p("    end if;")
    p("    select count(*) into v_n from public.avaliacoes_curriculo a join public.disciplinas d on d.id = a.disciplina_id")
    p("     where d.curriculo_id = v_novo and a.status = 'ativo';")
    p("    if (r.curso, v_n) not in (" + ", ".join(f"({lit(c)}, {contagem[c]['avaliacoes']})" for c in CURSOS) + ") then")
    p("      raise exception 'currículos de 2027 (Bloco 19): % ficou com % avaliações do currículo.', r.curso, v_n;")
    p("    end if;")
    p("    if exists (select 1 from public.avaliacoes_curriculo a join public.disciplinas d on d.id = a.disciplina_id")
    p("                where d.curriculo_id = v_novo and a.status = 'ativo' group by d.id, d.carga_horaria_tempos")
    p("               having sum(coalesce(a.ta_aplicacao, 0) + coalesce(a.ta_vista, 0)) > d.carga_horaria_tempos) then")
    p("      raise exception 'currículos de 2027 (Bloco 19): % tem avaliação do currículo acima da CH (FR-031.2).', r.curso;")
    p("    end if;")
    p("    select count(*) into v_n from public.limites_curriculo where curriculo_id = v_novo and status = 'ativo';")
    p("    if (r.curso, v_n) not in (" + ", ".join(f"({lit(c)}, {contagem[c]['limites']})" for c in CURSOS) + ") then")
    p("      raise exception 'currículos de 2027 (Bloco 19): % ficou com % limites.', r.curso, v_n;")
    p("    end if;")
    p("    select count(*) into v_n from public.aec_previstas_curriculo where curriculo_id = v_novo and status = 'ativo';")
    p("    if (r.curso, v_n) not in (" + ", ".join(f"({lit(c)}, {contagem[c]['aec']})" for c in CURSOS) + ") then")
    p("      raise exception 'currículos de 2027 (Bloco 19): % ficou com % AEC previstas.', r.curso, v_n;")
    p("    end if;")
    p("")
    p("    insert into public.migracao_log (codigo, origem_tabela, origem_chave, destino_tabela, destino_chave, acao,")
    p("                                     regra_aplicada, valor_antes, valor_depois, observacao)")
    p("    values ('MLOG-034-' || r.curso || '-' || to_char(clock_timestamp(), 'YYYYMMDDHH24MISSMS'), 'curriculo_oficial',")
    p("            r.descricao, 'curriculos', (select codigo from public.curriculos where id = v_novo),")
    p("            'adicionado'::public.acao_migracao, 'RC-1 a RC-12 (Bloco 6); Bloco 19, D-1 a D-11',")
    p("            (select codigo from public.curriculos where id = v_atual),")
    p("            (select codigo from public.curriculos where id = v_novo),")
    p("            'Currículo de 2027 (vigência 01/01/2027) carregado do documento oficial.');")
    p("    raise notice 'currículos de 2027 (Bloco 19): % — currículo % (versão %) carregado; linhagem antiga não achada: disciplina [%], % UE, % avaliação, % AEC.',")
    p("      r.curso, (select codigo from public.curriculos where id = v_novo), v_versao, coalesce(v_sem_par, 'nenhuma'),")
    p("      v_novas_ue, v_novas_av, v_novas_aec;")
    p("  end loop;")
    p("end;")
    p("$carga$;")
    return "\n".join(s) + "\n", em_duvida, contagem


def main() -> int:
    sql, em_duvida, _ = montar()
    with (PASTA / "avaliacoes_em_duvida.csv").open("w", encoding="utf-8", newline="\n") as f:
        w = csv.DictWriter(f, fieldnames=list(em_duvida[0].keys()), delimiter=";", lineterminator="\n")
        w.writeheader()
        w.writerows(em_duvida)
    sys.stdout.reconfigure(encoding="utf-8", newline="\n")  # type: ignore[attr-defined]
    sys.stdout.write(sql)
    print(f"-- {len(em_duvida)} avaliações com dúvida ficaram fora (avaliacoes_em_duvida.csv)", file=sys.stderr)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
