"""
Spec 035 (Épico 7), terceira emenda de 08/12/2026 (D-E20) — GERA a migration de DADO do catálogo das APOINST do PROENS a
partir dos CSV versionados em `scripts/etl/dados/apoinst/` (2026: itens 6.4 e 6.5 do PROENS 2026; 2027: Anexo C da
minuta v5 do PROENS 2027). O PROENS é ostensivo e não traz nome de pessoa: os CSV vivem no git.

  python -X utf8 -I scripts/etl/gerar_migration_apoinst.py supabase/migrations/<carimbo>_apoinst_proens_2026_2027.sql

A migration gerada: abstém-se numa base sem cursos (o `db reset`); é IDEMPOTENTE (o evento que já existe pelo trio ano +
tipo + nº é pulado); vincula cada evento às turmas do ano pelo código do curso + T1/T2 (`<curso> T1 <ano>`, ou `<curso>
<ano>` quando a única turma do ano não leva T); o que não casar vai a um `raise notice` (só listado). O dia exato
sugerido (TickTick) entra SÓ quando cabe na época; a divergência fica fora e é listada no resumo.
"""
from __future__ import annotations

import csv
import datetime as dt
import sys
from pathlib import Path

MESES = {"JAN": 1, "FEV": 2, "MAR": 3, "ABR": 4, "MAI": 5, "JUN": 6, "JUL": 7, "AGO": 8, "SET": 9, "OUT": 10, "NOV": 11, "DEZ": 12}
PASTA = Path("scripts/etl/dados/apoinst")
FONTES = {
    "2026": ("proens-2026.csv", "PROENS-2026 itens 6.4 e 6.5 (anexo do Of. 145/2025 do CIAARA)"),
    "2027": ("proens-2027.csv", "PROENS-2027 Anexo C (minuta v5)"),
}


def q(v: str | None) -> str:
    if v is None or v == "":
        return "null"
    return "'" + v.replace("'", "''") + "'"


def n(v: str | None) -> str:
    if v is None or v == "":
        return "null"
    return v.replace(",", ".")


def epoca(ano: int, texto: str) -> tuple[str, str]:
    meses = [MESES[t.strip()[:3].upper()] for t in texto.replace(" ou ", " a ").replace(" e ", " a ").split(" a ")
             if t.strip()[:3].upper() in MESES]
    de, ate = min(meses), max(meses)
    ultimo = (dt.date(ano + (ate == 12), (ate % 12) + 1, 1) - dt.timedelta(days=1)).day
    return f"{ano}-{de:02d}-01", f"{ano}-{ate:02d}-{ultimo:02d}"


def main() -> int:
    destino = Path(sys.argv[1])
    blocos: list[str] = []
    vinculos: list[tuple[str, str, str, str]] = []  # (ano, tipo, numero, código da turma)
    descartadas: list[str] = []
    for ano, (arquivo, fonte) in FONTES.items():
        with open(PASTA / arquivo, encoding="utf-8", newline="") as f:
            for r in csv.DictReader(f, delimiter=";"):
                ini, fim = epoca(int(ano), r["epoca"])
                sug_i, sug_f = r.get("inicio_sugerido", ""), r.get("fim_sugerido", "")
                if sug_i and not (ini <= sug_i and sug_f <= fim):
                    descartadas.append(f"{ano} nº {r['numero']} ({r['comissao']}): sugestão {sug_i}–{sug_f} fora da época {r['epoca']}")
                    sug_i = sug_f = ""
                pernoite = {"sim": "true", "nao": "false"}.get(r.get("pernoite", "").strip().lower(), "null")
                blocos.append(
                    "  insert into public.apoinst_eventos (ano, numero, tipo, comissao, atividade, curso_proens, epoca_texto, "
                    "epoca_inicio, epoca_fim, dias, dias_de_mar, pernoite, meios, diretiva, prioridade, clg_m3, custo_reais, "
                    "conjugada_com, observacoes, fonte, inicio_planejado, fim_planejado, origem_migracao_v1)\n"
                    f"  select {ano}, {int(r['numero'])}, {q(r['tipo'])}, {q(r['comissao'])}, {q(r['atividade'])}, "
                    f"{q(r['curso_proens'])}, {q(r['epoca'])}, '{ini}', '{fim}', {n(r.get('dias'))}, {n(r.get('dias_de_mar'))}, "
                    f"{pernoite}, {q(r.get('meios'))}, {q(r.get('diretiva'))}, {n(r.get('prioridade'))}, {n(r.get('clg_m3'))}, "
                    f"{n(r.get('custo_reais'))}, {n(r.get('conjugada_com'))}, {q(r.get('observacoes'))}, {q(fonte)}, "
                    f"{q(sug_i) if sug_i else 'null'}, {q(sug_f) if sug_f else 'null'}, {q(v_arquivo := '%ARQUIVO%')}\n"
                    f"  where not exists (select 1 from public.apoinst_eventos e where e.ano = {ano} and e.tipo = {q(r['tipo'])} "
                    f"and e.numero = {int(r['numero'])});"
                )
                for curso in r["cursos_sistema"].split("|"):
                    curso = curso.strip()
                    if not curso:
                        continue
                    if curso.endswith(" T1") or curso.endswith(" T2"):
                        base, t = curso[:-3], curso[-2:]
                        codigos = [f"{base} {t} {ano}"] + ([f"{base} {ano}"] if t == "T1" else [])
                    else:
                        codigos = [f"{curso} {ano}", f"{curso} T1 {ano}"]
                    vinculos.append((ano, r["tipo"], r["numero"], "|".join(codigos)))
    sql_vinculos = []
    for ano, tipo, numero, codigos in vinculos:
        lista = ", ".join(q(c) for c in codigos.split("|"))
        sql_vinculos.append(
            "  insert into public.apoinst_eventos_turmas (evento_id, turma_id, origem_migracao_v1)\n"
            f"  select e.id, t.id, '%ARQUIVO%' from public.apoinst_eventos e\n"
            f"    join lateral (select t.id from public.turmas t where t.codigo in ({lista}) and t.ano_letivo = {ano} "
            "order by t.codigo limit 1) t on true\n"
            f"   where e.ano = {ano} and e.tipo = {q(tipo)} and e.numero = {int(numero)}\n"
            "     and not exists (select 1 from public.apoinst_eventos_turmas v where v.evento_id = e.id and v.turma_id = t.id);\n"
            f"  if not found then v_sem_turma := v_sem_turma || '{ano} nº {numero} ({codigos.split('|')[0]})'; end if;"
        )
    nome = destino.name
    corpo = f"""-- =====================================================================================================================
-- Spec 035 (Épico 7), terceira emenda de 08/12/2026 — D-E20: O CATÁLOGO DAS APOINST DO PROENS (migration de DADO).
-- Data local: 08/12/2026 (o carimbo do nome é UTC; não renomear).
--
-- ⚠️ GERADA, NÃO ESCRITA À MÃO. Refaça com:
--      python -X utf8 -I scripts/etl/gerar_migration_apoinst.py supabase/migrations/{nome}
--    a partir de scripts/etl/dados/apoinst/proens-2026.csv (itens 6.4 e 6.5 do PROENS 2026: 29 eventos + 3 apoios diversos)
--    e proens-2027.csv (Anexo C da minuta v5 do PROENS 2027: 30 eventos).
--
-- ⚠️ SÓ ACRESCENTA (regra 9.4): eventos novos em `apoinst_eventos` e os vínculos com as turmas do ano em
--    `apoinst_eventos_turmas`. Nada existente muda.
-- ⚠️ ABSTÉM-SE numa base sem cursos (o `db reset`); no LOCAL quem aplica é a ETAPA 6e do ETL, com ESTE arquivo.
-- ⚠️ IDEMPOTENTE: o evento que já existe (ano + tipo + nº) é pulado; o vínculo que já existe também.
-- ⚠️ O VÍNCULO É PELO CÓDIGO DA TURMA (`<curso> T1 <ano>`, ou `<curso> <ano>`); o que não casa fica sem vínculo e sai
--    num `raise notice` — a lista vai ao resumo do lançamento, não ao banco.
-- ⚠️ O DIA EXATO sugerido (lista do TickTick, 2027) entrou SÓ onde cabe na época do PROENS; o resto ficou com a época.
--    Descartadas pelo gerador: {len(descartadas)} — {"; ".join(descartadas) if descartadas else "nenhuma"}.
--
-- REVERSÃO: delete from apoinst_eventos_turmas / apoinst_eventos where origem_migracao_v1 = '{nome}' (só enquanto nenhum
-- lançamento do DSA apontar o evento — a FK é restrict).
-- =====================================================================================================================
do $carga$
declare
  v_sem_turma text[] := array[]::text[];
begin
  if (select count(*) from public.cursos) = 0 then
    raise notice 'catálogo das APOINST (spec 035): base sem cursos, a carga não se aplica aqui (db reset). No local ela vem pela ETAPA 6e do ETL.';
    return;
  end if;

{chr(10).join(blocos)}

{chr(10).join(sql_vinculos)}

  if cardinality(v_sem_turma) > 0 then
    raise notice 'catálogo das APOINST: % evento(s) sem turma no sistema (só listados): %', cardinality(v_sem_turma), array_to_string(v_sem_turma, '; ');
  end if;
  raise notice 'catálogo das APOINST: % eventos e % vínculos desta carga', (select count(*) from public.apoinst_eventos where origem_migracao_v1 = '{nome}'), (select count(*) from public.apoinst_eventos_turmas where origem_migracao_v1 = '{nome}');
end;
$carga$;
""".replace("%ARQUIVO%", nome)
    destino.write_text(corpo, encoding="utf-8", newline="\n")
    print(f"{nome}: {len(blocos)} eventos, {len(vinculos)} vínculos, {len(descartadas)} sugestões descartadas")
    for d in descartadas:
        print("  descartada:", d)
    return 0


if __name__ == "__main__":
    sys.exit(main())
