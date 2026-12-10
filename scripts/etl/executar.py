"""Ponto de entrada ÚNICO do ETL — as seis etapas, na ordem, ou nenhuma.

O QUÊ  : encadeia extração (1 e 1-B), normalização (2), cruzamento da UE (2-B), carga
         em staging (3), promoção (4) e reconciliação (5), e devolve um código de saída
         que diz o que aconteceu.

PARA QUÊ: o contrato pipeline P-7 é explícito — **não existe "rodar só uma tabela para
         corrigir uma coisinha"**. Essa é a operação que, numa migração, produz o
         estado que ninguém sabe descrever: quinze tabelas de um snapshot e dez de
         outro, sem nada que registre a mistura. Ter um ponto de entrada só é o que
         faz "o que está no banco?" ter uma resposta.

COMO   : `python -m scripts.etl.executar [--primeira-carga] [--somente-reconciliar]`

⚠️ A RECONCILIAÇÃO NÃO É OPCIONAL, e não é um passo separado que alguém lembra de
   rodar. Ela roda ao fim de toda carga, e o **código de saída do programa é o veredito
   dela**. Uma carga que termina 0 é uma carga conferida; qualquer outra coisa não é
   carga terminada, é carga interrompida.

⚠️ **A RECUSA DA AMBIENTE-2 EXISTE** desde 22/09/2026 (`carregar.dados_ja_carregados`, saída 3):
   `--primeira-carga` contra destino que já tem dado **recusa antes de tocar no `staging`**, nomeando
   tabela e contagem, e o critério é a **procedência** — o que a plataforma semeia não conta. Era
   pré-requisito da carga, amarrado por Bernardo Villas Boas, e não tarefa do PR que a acompanha:
   até ele, o que impedia uma segunda carga era colisão de chave no meio da promoção, por acidente,
   e proteção acidental é o que a spec 009 vem eliminando.
⚠️ **E NENHUMA CARGA CONTRA O REMOTO ANTES DE BERNARDO DIZER QUE TERMINOU AS CORREÇÕES DE ORIGEM**
   (decisão de 22/09/2026). Corrigir na planilha antes da carga não custa nada; depois, exige a tela de
   turma ou de curso, que é do PR 2. As correções ficam em `dados/correcoes-de-origem.md`.

Códigos de saída, e a diferença entre eles importa:
   0 — carregou e a reconciliação APROVOU.
   1 — carregou e a reconciliação BLOQUEOU: há divergência nomeada no relatório.
   2 — **não foi possível conferir**. Não é aprovação nem reprovação: é ignorância, e
       ela tem de ser distinguível das outras duas (FR-014.2).
   3 — a carga abortou antes de escrever: domínio sem destino, chave órfã, conflito de
       parâmetro. Nada foi gravado.
"""

from __future__ import annotations

import argparse
import sys

from pathlib import Path

from . import carregar, correcoes, promover, reconciliar

# ⚠️ O console do Windows abre em cp1252, e cp1252 não tem `→` (U+2192) — o programa
#    morria com `UnicodeEncodeError` ao IMPRIMIR o título de uma etapa, depois de a
#    etapa ter rodado. Falhar na impressão do resultado é a pior forma de falhar: o
#    trabalho foi feito e o operador vê um traceback. Como este é o ponto de entrada
#    único, reconfigurar aqui cobre tudo o que o pipeline imprime.
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")

AMBIENTES = ("local", "preview", "producao")



# Spec 014 — as migrations de DADO aplicadas pela ETAPA 6b, NA ORDEM DO PLAN. Lista declarada.
MIGRATIONS_DE_DADO_SPEC_014: tuple[str, ...] = (
    "limites_dos_24_curriculos",        # D-1, PR 1
    "reclassificar_tipos_de_atividade", # D-2, PR 1
    "reservas_do_proens_para_as_turmas", # D-3, PR 1.1
)

# Bloco 19 (spec 034) — a migration de DADO aplicada pela ETAPA 6d, depois de todas as outras. Lista declarada.
MIGRATIONS_DE_DADO_SPEC_034: tuple[str, ...] = ("curriculos_2027",)

# Spec 035 (Épico 7, D-E20) — o catálogo das APOINST do PROENS, aplicado pela ETAPA 6e (precisa das turmas). Lista declarada.
MIGRATIONS_DE_DADO_SPEC_035: tuple[str, ...] = ("apoinst_proens_2026_2027",)


def _linha(titulo: str) -> None:
    print(f"\n{'=' * 74}\n{titulo}\n{'=' * 74}")


def executar(
    *, conexao: str, primeira_carga: bool, somente_reconciliar: bool
) -> int:
    if not somente_reconciliar:
        _linha("ETAPA 3 — carga em staging")
        try:
            rel = carregar.carregar(conexao, primeira_carga=primeira_carga)
        except carregar.DestinoJaCarregado as erro:
            print(f"[RECUSADO] {erro}")
            return 3
        except carregar.CoberturaIncompleta as erro:
            print(f"[ABORTADO] {erro}")
            return 3
        print(
            f"  {len(rel.staging)} tabelas, {sum(rel.staging.values())} linhas em staging"
        )

        _linha("ETAPA 4 — promoção staging → public")
        try:
            res = promover.promover(conexao)
        except (correcoes.CorrecaoObsoleta, correcoes.CorrecaoInvalida) as erro:
            print(f"[ABORTADO] {erro}")
            return 3
        except (promover.DominioSemDestino, promover.ChaveOrfa) as erro:
            print(f"[ABORTADO] {erro}")
            return 3
        except Exception as erro:  # noqa: BLE001 — a mensagem do banco é o diagnóstico
            print(f"[ABORTADO] {str(erro).splitlines()[0]}")
            return 3
        print(f"  {sum(res.inseridas.values())} linhas promovidas")
        if res.correcoes_aplicadas:
            print(
                f"  {len(res.correcoes_aplicadas)} correcao(oes) de origem aplicadas por cima do "
                f"retrato fiel (dados/correcoes-de-origem.md)"
            )
        if res.vocabulario_semeado:
            print(
                f"  {len(res.vocabulario_semeado)} valores semeados em config_listas "
                f"(usados pelo historico, ausentes da lista)"
            )

    _linha("ETAPA 5 — reconciliação")
    try:
        v = reconciliar.reconciliar(conexao)
    except reconciliar.NaoFoiPossivelReconciliar as erro:
        print(f"[NAO CONFERIDA] {erro}")
        return 2

    caminho = reconciliar.escrever_relatorio(v)
    print(f"  VEREDITO: {'APROVADA' if v.aprovada else 'BLOQUEADA'}")
    for d in v.bloqueantes:
        print(f"    {d}")
    for d in v.informativos:
        print(f"    (informa) {d.verificacao} · {d.tabela} · {d.linha}: {d.obtido}")
    print(f"  relatorio: {caminho}")

    # ⚠️ ETAPA 6 — AS UNIDADES DE ENSINO, e ela existe porque a migration da carga não pode
    #    rodar no `db reset`. Toda migration é aplicada contra uma base VAZIA antes de o ETL
    #    carregar, e ali nenhuma disciplina de destino existe: a migration se abstém, com
    #    aviso. No banco REMOTO ela carrega, porque lá os cadastros já estão. No LOCAL, quem
    #    carrega é esta etapa, aplicando **o mesmo arquivo de migration** logo depois do ETL.
    #    ⚠️ NÃO há segunda cópia do dado — há uma segunda EXECUÇÃO do mesmo SQL. Foi a lição
    #    da marcação `simultaneo` do PR 1 desta fatia, onde dois caminhos com dois textos
    #    fariam local e remoto divergirem em silêncio.
    #    ⚠️ O SQL é idempotente (`on conflict do nothing`, `where not exists`), então rodá-lo
    #    duas vezes não duplica nada — e a asserção dele confere o resultado.
    #    ⚠️ Só no destino LOCAL: contra preview ou produção a carga vem por `db push`, e a
    #    regra de direção proíbe o ETL escrever no remoto (VIRADA-1).
    if conexao == carregar.CONEXAO_LOCAL:
        _linha("ETAPA 6 — unidades de ensino (a migration da carga, aplicada depois do ETL)")
        cargas = sorted(
            (Path(__file__).resolve().parents[2] / "supabase" / "migrations").glob(
                "*_carga_unidades_ensino.sql"
            )
        )
        if not cargas:
            print("  (nenhuma migration de carga de UE encontrada — etapa pulada)")
        else:
            import psycopg

            for arquivo in cargas:
                try:
                    with psycopg.connect(conexao, autocommit=False) as con:
                        # ⚠️ Uma transação por arquivo: a asserção final da migration está
                        #    DENTRO dela, então um número que não fecha desfaz a carga inteira
                        #    em vez de deixar o banco pela metade.
                        con.execute(arquivo.read_text(encoding="utf-8"))
                        con.commit()
                except Exception as erro:  # noqa: BLE001 — o motivo vai para o relatório
                    print(f"[NAO CONFERIDA] a carga de UE falhou em {arquivo.name}: {erro}")
                    return 2
                print(f"  {arquivo.name}: aplicada")
            with psycopg.connect(conexao) as con:
                linhas = con.execute(
                    "select count(*), count(distinct disciplina_id),"
                    " count(*) filter (where fundamento_normativo is null)"
                    " from public.unidades_ensino"
                ).fetchone()
            print(
                f"  unidades_ensino: {linhas[0]} linhas em {linhas[1]} disciplinas, "
                f"{linhas[2]} sem fundamento"
            )

        # ⚠️ AS MIGRATIONS DE DADO DA SPEC 014, pelo mesmo motivo e pelo mesmo caminho: as que
        #    dependem de cadastro se ABSTÊM no `db reset` e só carregam aqui, depois do ETL. A lista
        #    é DECLARADA, nunca glob, e segue a ordem do plan (D-1, D-2; D-3, D-5, D-6, D-4 e D-7
        #    entram nos PRs delas). Arquivo ausente é erro, não etapa pulada: a lista é o contrato.
        _linha("ETAPA 6b — migrations de dado da spec 014 (lista declarada)")
        import psycopg

        pasta = Path(__file__).resolve().parents[2] / "supabase" / "migrations"
        for sufixo in MIGRATIONS_DE_DADO_SPEC_014:
            achados = sorted(pasta.glob(f"*_{sufixo}.sql"))
            if len(achados) != 1:
                print(f"[NAO CONFERIDA] esperava UMA migration *_{sufixo}.sql, ha {len(achados)}")
                return 2
            try:
                with psycopg.connect(conexao, autocommit=False) as con:
                    # ⚠️ SPEC 021 (Bloco 6): os limites passaram a ser únicos por VERSÃO do currículo
                    #    (`limite_unico_na_versao`), e a D-1 — já aplicada no remoto, e por isso
                    #    intocável — diz `on conflict (curso_id, categoria)`. O índice antigo volta
                    #    SÓ durante esta reaplicação, na mesma transação: numa base recém-carregada há
                    #    UMA versão por curso, então ele não conflita com nada; e sai em seguida.
                    limites = sufixo == "limites_dos_24_curriculos"
                    if limites:
                        con.execute(
                            "create unique index limite_unico_da_reaplicacao on "
                            "public.limites_curriculo (curso_id, categoria) where status = 'ativo'"
                        )
                    con.execute(achados[0].read_text(encoding="utf-8"))
                    if limites:
                        con.execute("drop index public.limite_unico_da_reaplicacao")
                    con.commit()
            except Exception as erro:  # noqa: BLE001 — o motivo vai para o relatório
                print(f"[NAO CONFERIDA] a migration de dado {achados[0].name} falhou: {erro}")
                return 2
            print(f"  {achados[0].name}: aplicada")

        # ⚠️ ETAPA 6c — SPEC 021 (Bloco 6, RC-1): o CURRICULO 1 recebe o que a carga pos no curso DEPOIS de o
        #    curso nascer. O curriculo 1 nasce com o curso (gatilho), copiando o proposito, a duracao e o
        #    modelo daquele instante; mas a ETAPA 6 reaplica a carga das UEs, que marca `curriculo_modelo`
        #    nos dois cursos por competencias — e marca no CURSO, porque e uma migration ja aplicada no
        #    remoto, e por isso intocavel. Sem este passo, o curriculo do local diria "unidades" onde o do
        #    remoto diz "competencias", e a isencao da UE divergiria em silencio entre os dois bancos.
        #    ⚠️ So no curso que tem UM curriculo (o caso de toda base recem-carregada), e idempotente.
        _linha("ETAPA 6c — o curriculo 1 recebe o que a carga pos no curso (RC-1)")
        with psycopg.connect(conexao, autocommit=False) as con:
            mudou = con.execute(
                """
                update public.curriculos cr
                   set proposito = c.proposito, duracao_semanas = c.duracao_semanas,
                       duracao_dias = c.duracao_dias, curriculo_modelo = c.curriculo_modelo,
                       pdf_carregado_em = c.curriculo_pdf_em
                  from public.cursos c
                 where cr.curso_id = c.id and cr.versao = 1
                   and (select count(*) from public.curriculos o where o.curso_id = c.id) = 1
                   and row(cr.proposito, cr.duracao_semanas, cr.duracao_dias, cr.curriculo_modelo,
                           cr.pdf_carregado_em)
                       is distinct from
                       row(c.proposito, c.duracao_semanas, c.duracao_dias, c.curriculo_modelo,
                           c.curriculo_pdf_em)
                """
            ).rowcount
            con.commit()
        print(f"  curriculos 1 atualizados: {mudou}")

        # ⚠️ ETAPA 6d — BLOCO 19 (spec 034): os currículos de 2027 do C-Ap-HN, do C-Ap-FR e do CAHO. A migration de dado
        #    se abstém no `db reset` (base sem os cursos) e carrega no remoto; aqui ela é aplicada com o MESMO arquivo,
        #    como a ETAPA 6 faz com as UEs. ⚠️ TEM DE SER A ÚLTIMA: depois dela o curso tem DOIS currículos ativos, e
        #    `app.versao_unica_do_curso` passa a recusar a linha gravada sem `curriculo_id` — que é como as cargas das
        #    etapas 6 e 6b inserem. A lista é DECLARADA; arquivo ausente é erro.
        _linha("ETAPA 6d — os curriculos de 2027 (Bloco 19, spec 034)")
        for sufixo in MIGRATIONS_DE_DADO_SPEC_034:
            achados = sorted(pasta.glob(f"*_{sufixo}.sql"))
            if len(achados) != 1:
                print(f"[NAO CONFERIDA] esperava UMA migration *_{sufixo}.sql, ha {len(achados)}")
                return 2
            try:
                with psycopg.connect(conexao, autocommit=False) as con:
                    con.execute(achados[0].read_text(encoding="utf-8"))
                    con.commit()
            except Exception as erro:  # noqa: BLE001 — o motivo vai para o relatório
                print(f"[NAO CONFERIDA] a migration de dado {achados[0].name} falhou: {erro}")
                return 2
            print(f"  {achados[0].name}: aplicada")

        # ETAPA 6e — spec 035 (D-E20): o catálogo das APOINST do PROENS (2026 e 2027), que vincula eventos às turmas.
        _linha("ETAPA 6e — o catalogo das APOINST do PROENS (spec 035)")
        for sufixo in MIGRATIONS_DE_DADO_SPEC_035:
            achados = sorted(pasta.glob(f"*_{sufixo}.sql"))
            if len(achados) != 1:
                print(f"[NAO CONFERIDA] esperava UMA migration *_{sufixo}.sql, ha {len(achados)}")
                return 2
            try:
                with psycopg.connect(conexao, autocommit=False) as con:
                    con.execute(achados[0].read_text(encoding="utf-8"))
                    con.commit()
            except Exception as erro:  # noqa: BLE001 — o motivo vai para o relatório
                print(f"[NAO CONFERIDA] a migration de dado {achados[0].name} falhou: {erro}")
                return 2
            print(f"  {achados[0].name}: aplicada")

    # ⚠️ A CONTA LOCAL VOLTA SOZINHA AO FIM DA CARGA — decisão de Bernardo Villas Boas,
    #    24/09/2026. Depois da carga o banco tem 5.394 linhas e **nenhuma credencial**: sem
    #    isto, conferir o dado na tela exige um passo manual que ninguém lembra de fazer, e
    #    o custo é alguém deixar de conferir. Só no destino LOCAL, e o script tem porteiro
    #    próprio — aqui a condição é para não tentar sequer.
    if conexao == carregar.CONEXAO_LOCAL:
        try:
            from scripts.manutencao import conta_local

            print()
            conta_local.main([])
        except SystemExit as erro:  # o porteiro do script, ou stack fora do ar
            print(f"  (conta local nao criada: {erro})")
        except Exception as erro:  # noqa: BLE001 — a carga passou; isto é conveniência
            print(f"  (conta local nao criada: {erro})")

    if primeira_carga and v.aprovada:
        print(
            "\n  Primeira carga aprovada. O corte so acontece depois da conferencia "
            "humana dos informativos — a aprovacao aqui e tecnica, nao e a decisao."
        )
    return 0 if v.aprovada else 1


def main() -> int:
    p = argparse.ArgumentParser(
        prog="python -m scripts.etl.executar",
        description="ETL v2.0 → v2.1. As seis etapas, na ordem. Nao ha como rodar uma so.",
    )
    p.add_argument("--ambiente", choices=AMBIENTES, default="local")
    p.add_argument(
        "--primeira-carga",
        action="store_true",
        help="Marca a execucao como a carga inicial. RECUSA (saida 3) se o destino ja tiver "
        "dado com procedencia da v2.0, nomeando tabela e contagem.",
    )
    p.add_argument(
        "--somente-reconciliar",
        action="store_true",
        help="Pula as etapas 3 e 4 e so confere o que ja esta no banco. E por isso que a "
        "staging e truncada no INICIO da carga e nao descartada no fim: sem ela guardada, "
        "esta opcao nao teria contra o que comparar.",
    )
    p.add_argument("--conexao", default=carregar.CONEXAO_LOCAL)
    a = p.parse_args()

    if a.ambiente != "local" and a.conexao == carregar.CONEXAO_LOCAL:
        print(
            f"[RECUSADO] --ambiente {a.ambiente} com a conexao LOCAL padrao. Passe "
            f"--conexao explicitamente: escrever em preview ou producao por engano, "
            f"achando que se esta no Docker, e um erro que nao se desfaz."
        )
        return 3

    return executar(
        conexao=a.conexao,
        primeira_carga=a.primeira_carga,
        somente_reconciliar=a.somente_reconciliar,
    )


if __name__ == "__main__":
    sys.exit(main())
