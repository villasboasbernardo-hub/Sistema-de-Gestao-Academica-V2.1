/**
 * A página **Avisos** — todos os avisos do sistema, agrupados por módulo, cada um com o link para onde se resolve
 * (spec 022, Bloco 7, FR-004.3).
 *
 * > *"Clique leva a uma página só de avisos, agrupados por módulo, cada um com link para onde se resolve. Os quadros de
 * > aviso das páginas saem (sem perder nenhum aviso: liste os que existem hoje e onde passam a aparecer)."*
 * > — Bernardo Villas Boas, 22/10/2026
 *
 * ⚠️ **AUTORIZAÇÃO A-2 DA SPEC 022**: os quadros saíram das páginas, e isso emenda o `RF-INI-04`, o `RF-INSTR-09` e o
 *    `RNF-USA-04` — o que fica sempre visível é a CONTAGEM, no sininho de toda tela; a lista está a um clique.
 * ⚠️ **"NÃO PUDE LER" É DITO, NUNCA ZERO** (gotcha 4): o módulo cuja leitura falhou aparece como tal, e "nenhum aviso"
 *    só se diz quando tudo foi lido.
 * ⚠️ **ABRIR A PÁGINA MARCA COMO VISTOS** os avisos dela, neste navegador (D-10) — o sininho para de pulsar.
 * ⚠️ **AVISO NÃO BLOQUEIA NADA** (`RN-DEG-02`): é lista de leitura, com links.
 * ⚠️ **O QUE COMEÇA LOGO VEM NO TOPO, ABERTO; OS MÓDULOS NASCEM FECHADOS**, com a contagem à vista (Bloco 30, item 10).
 * ⚠️ **SEM MARCADOR DE CLIENTE.** A leitura é do servidor; a marcação de visto é uma folha sem desenho.
 */
import { EstadoVazio } from "@/components/ciaara/EstadoVazio";
import { permissoesDoPerfil, pode } from "@/lib/autorizacao/matriz";
import { usuarioDaSessao } from "@/lib/autorizacao/sessao";
import { agruparPorModulo, prioritarios, ROTULO_DO_MODULO } from "@/lib/dominio/avisos/central";
import { hojeNaCiaara } from "@/lib/formato/ano-corrente";
import { lerParametros } from "@/lib/navegacao/esquema";
import { criarClienteDeServidor } from "@/lib/supabase/server";

import { lerAvisos } from "./leitura";
import { MarcarComoVistos } from "./MarcarComoVistos";
import { LembrarQuadrosAbertos } from "./LembrarQuadrosAbertos";
import { QuadroDeAvisos } from "./QuadroDeAvisos";

export default async function Avisos({
  searchParams,
}: {
  readonly searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  /* Bloco 31 (DS-005): sem `?abertos=`, abre só o quadro do topo; com ele, o que a lista diz. */
  const { valores } = lerParametros("/avisos", await searchParams);
  const abertos = valores.abertos as readonly string[];
  const aberto = (id: string, padrao: boolean) =>
    abertos.length === 0 ? padrao : abertos.includes(id);
  const supabase = await criarClienteDeServidor();
  const usuario = await usuarioDaSessao();
  const permissoes = await permissoesDoPerfil(usuario?.perfil ?? null);
  const { avisos, naoLidos } = await lerAvisos(
    supabase,
    hojeNaCiaara(),
    pode(permissoes, "calendario", "editar"),
    pode(permissoes, "publicacao_do_dsa", "editar"),
  );
  const noTopo = prioritarios(avisos);
  const grupos = agruparPorModulo(avisos);

  return (
    <section className="flex flex-col gap-5" data-slot="pagina-de-avisos">
      <header className="flex flex-col gap-1">
        <h1 className="text-texto text-lg font-semibold">Avisos</h1>
        <p className="text-texto-suave text-sm" data-slot="total-de-avisos">
          {avisos.length === 0
            ? "Nenhum aviso."
            : `${avisos.length} ${avisos.length === 1 ? "aviso" : "avisos"}. Cada um leva para onde se resolve.`}
        </p>
      </header>

      <MarcarComoVistos chaves={avisos.map((a) => a.chave)} />
      <LembrarQuadrosAbertos />

      {naoLidos.length > 0 ? (
        <p role="alert" className="text-atrasado-tinta text-sm" data-slot="avisos-nao-lidos">
          Não pude ler agora os avisos de {naoLidos.map((m) => ROTULO_DO_MODULO[m]).join(", ")} —
          não quer dizer que não haja. Recarregue a página.
        </p>
      ) : null}

      {avisos.length === 0 && naoLidos.length === 0 ? (
        <EstadoVazio
          motivo="sem-dado"
          titulo="Nenhum aviso"
          detalhe="Nada pede atenção agora nos cursos, nas turmas, nas avaliações, nos instrutores nem nas atividades que você alcança."
        />
      ) : null}

      {noTopo.length > 0 ? (
        <QuadroDeAvisos
          id="prioritarios"
          rotulo="Começa em breve"
          avisos={noTopo}
          prioritario
          aberto={aberto("prioritarios", true)}
        />
      ) : null}

      {grupos.map((g) => (
        <QuadroDeAvisos
          key={g.modulo}
          id={g.modulo}
          rotulo={g.rotulo}
          avisos={g.avisos}
          aberto={aberto(g.modulo, false)}
        />
      ))}
    </section>
  );
}
