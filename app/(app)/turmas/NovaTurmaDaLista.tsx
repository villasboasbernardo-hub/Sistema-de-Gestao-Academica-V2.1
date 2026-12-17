/**
 * «Nova turma» na lista de Turmas (Bloco 32, «Cliques a menos» da lista do dia de 17/12/2026; achado FX-003 da rodada de
 * fluxo da noite de 17/12). A turma continua nascendo DENTRO do curso (`FR-031.6` da spec 009): o botão só leva ao
 * formulário do curso escolhido aqui, `/cursos/[curso]/turmas/nova` — rota, formulário e regra são os de sempre.
 *
 * ⚠️ **O CURSO É ESCOLHIDO AQUI, DE DOIS JEITOS**: com o filtro de curso da lista já escolhido, o botão vai direto ao
 *    formulário daquele curso (um clique); sem ele, o botão abre a lista dos cursos, e o curso escolhido é o destino.
 * ⚠️ **NADA VEM PREENCHIDO NO FORMULÁRIO** — ano, situação e modalidade continuam abrindo sem padrão (`FR-015.1` da spec
 *    009: valor que ninguém escolheu é indistinguível de escolha real).
 * ⚠️ **A PERMISSÃO É A DA PÁGINA DE DESTINO** (`turmas:criar`), decidida por quem desenha este botão.
 * ⚠️ **SEM MARCADOR DE CLIENTE**: o menu é o primitivo de `components/ui/`, que já é folha.
 */
import Link from "next/link";

import { BotaoDeIcone } from "@/components/ciaara/botao-de-icone";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { enderecoDaNovaTurma } from "@/lib/navegacao/endereco-de-turma";

export function NovaTurmaDaLista({
  cursos,
  cursoDoFiltro,
}: {
  /** Os cursos ativos, na ordem única dos cursos (a mesma do filtro). */
  readonly cursos: readonly { readonly codigo: string; readonly nome: string }[];
  /** O curso do filtro da lista (`?curso=`), ou vazio. */
  readonly cursoDoFiltro: string;
}) {
  const doFiltro = cursos.find((c) => c.codigo === cursoDoFiltro);
  if (doFiltro) {
    return (
      <BotaoDeIcone
        acao="novo"
        rotulo={`Nova turma em ${doFiltro.codigo}`}
        variante="padrao"
        href={enderecoDaNovaTurma(doFiltro.codigo)}
        data-slot="nova-turma-da-lista"
      />
    );
  }
  if (cursos.length === 0) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <BotaoDeIcone
          acao="novo"
          rotulo="Nova turma"
          variante="padrao"
          data-slot="nova-turma-da-lista"
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        className="max-h-96 overflow-y-auto"
        data-slot="cursos-da-nova-turma"
        aria-label="Nova turma em qual curso?"
      >
        <DropdownMenuLabel className="text-texto-suave text-xs font-normal">
          Nova turma em qual curso?
        </DropdownMenuLabel>
        {cursos.map((c) => (
          <DropdownMenuItem key={c.codigo} asChild>
            <Link href={enderecoDaNovaTurma(c.codigo)} className="cursor-pointer">
              <span className="font-medium">{c.codigo}</span>
              <span className="text-texto-suave truncate">{c.nome}</span>
            </Link>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
