/**
 * Os filtros do cronograma de APOINST (spec 035, D-E20) — curso, meio e situação — **folha de cliente**: todos na URL,
 * por `useParametro` (deep-link de graça). As escolhas vão pelo `FiltroAvancado` (gotcha 12) e o *Limpar filtros* é o
 * único do sistema.
 */
"use client";

import { BotaoLimparFiltros } from "@/components/ciaara/botao-limpar-filtros";
import {
  FiltroAvancado,
  type CampoDeFiltro,
  type EstadoDeFiltro,
  type OpcaoDeFiltro,
} from "@/components/ciaara/filtro-avancado";
import {
  ROTULO_DA_SITUACAO_DO_EVENTO,
  SITUACOES_DO_EVENTO,
  situacaoDoEventoValida,
} from "@/lib/dominio/apoinst/eventos";
import { filtrosForaDoPadrao } from "@/lib/navegacao/filtros-fora-do-padrao";
import { useParametro } from "@/lib/navegacao/usar-parametro";

const ROTA = "/cronograma" as const;
const um = (v: string) => (v === "" ? [] : [v]);
const escolha = (proximo: EstadoDeFiltro, chave: string) => proximo[chave]?.[0] ?? "";

export function FiltrosDeApoinstDoCronograma({
  cursos,
  meios,
}: {
  readonly cursos: readonly OpcaoDeFiltro[];
  readonly meios: readonly OpcaoDeFiltro[];
}) {
  const [curso, definirCurso] = useParametro(ROTA, "curso");
  const [meio, definirMeio] = useParametro(ROTA, "meio");
  const [situacaoNaUrl, definirSituacao] = useParametro(ROTA, "situacao");
  const situacao = situacaoDoEventoValida(situacaoNaUrl) ? situacaoNaUrl : "";
  const campos: readonly CampoDeFiltro[] = [
    { chave: "curso", rotulo: "Curso", tipo: "escolha", opcoes: cursos },
    { chave: "meio", rotulo: "Meio", tipo: "escolha", opcoes: meios },
    {
      chave: "situacao",
      rotulo: "Situação",
      tipo: "escolha",
      opcoes: SITUACOES_DO_EVENTO.map((s) => ({
        valor: s,
        rotulo: ROTULO_DA_SITUACAO_DO_EVENTO[s],
      })),
    },
  ];
  const estado: EstadoDeFiltro = { curso: um(curso), meio: um(meio), situacao: um(situacao) };
  const aoMudar = (proximo: EstadoDeFiltro) => {
    if (escolha(proximo, "curso") !== curso) void definirCurso(escolha(proximo, "curso") || null);
    if (escolha(proximo, "meio") !== meio) void definirMeio(escolha(proximo, "meio") || null);
    if (escolha(proximo, "situacao") !== situacao) {
      void definirSituacao((escolha(proximo, "situacao") || null) as typeof situacaoNaUrl | null);
    }
  };
  const ativos = filtrosForaDoPadrao(ROTA, { curso, meio, situacao });
  const limpar = () => {
    void definirCurso(null);
    void definirMeio(null);
    void definirSituacao(null);
  };
  return (
    <div className="flex flex-wrap items-end gap-3" data-slot="filtros-de-apoinst">
      <FiltroAvancado campos={campos} estado={estado} aoMudar={aoMudar} ativos={ativos} />
      <BotaoLimparFiltros haFiltroAtivo={ativos > 0} aoLimpar={limpar} />
    </div>
  );
}
