"use client";

/**
 * Editar nome, perfil, escopo e vínculos de **outra** conta — folha de cliente (`FR-040`).
 *
 * ⚠️ **SÃO DUAS GRAVAÇÕES, NÃO UMA, e a divisão é da trilha de auditoria.** `editar_nome` e
 * `editar_perfil` são ações distintas em `auditoria_de_conta` (`FR-047`); um único botão mandaria
 * sempre os dois, e toda correção de grafia de nome passaria a registrar troca de perfil. Quem lesse o
 * rastro veria mudança de permissão que não houve.
 *
 * ⚠️ **O E-MAIL NÃO ESTÁ AQUI, E A AUSÊNCIA É O REQUISITO** (`FR-021`): ele não é editável por ninguém.
 * A razão aparece na tela de cadastro, antes de alguém digitá-lo.
 */
import { useState } from "react";

import { BotaoDeIcone } from "@/components/ciaara/botao-de-icone";
import {
  editarAssinaturaDaConta,
  editarNomeDeConta,
  editarPerfilEEscopo,
} from "@/lib/acoes/usuarios";

import { CamposDaConta, type EstadoDaConta } from "../CamposDaConta";
import type { CursoParaVincular } from "../dados-da-conta";

const CAMPO =
  "border-borda-forte bg-superficie text-texto rounded-ciaara focus-visible:ring-marca border px-2 py-1 text-sm focus-visible:ring-2 focus-visible:outline-none";

export function FormularioDaConta({
  usuarioId,
  nomeExibicao,
  postoGraduacao,
  funcao,
  assinaturaNoBanco,
  perfil,
  escopo,
  cursosVinculados,
  cursos,
}: {
  readonly usuarioId: string;
  readonly nomeExibicao: string;
  readonly postoGraduacao: string;
  readonly funcao: string;
  /** O banco já tem as colunas da assinatura (Bloco 32); antes da migration o quadro não aparece. */
  readonly assinaturaNoBanco: boolean;
  readonly perfil: string;
  readonly escopo: string;
  readonly cursosVinculados: readonly string[];
  readonly cursos: readonly CursoParaVincular[];
}) {
  const [nome, definirNome] = useState(nomeExibicao);
  const [posto, definirPosto] = useState(postoGraduacao);
  const [funcaoDaConta, definirFuncao] = useState(funcao);
  const [estado, definirEstado] = useState<EstadoDaConta>({
    perfil,
    escopo,
    cursos: [...cursosVinculados],
  });
  const [aviso, definirAviso] = useState<string | null>(null);
  const [erro, definirErro] = useState<string | null>(null);
  const [ocupado, definirOcupado] = useState(false);

  async function executar(
    acao: () => Promise<{ ok: boolean; erro?: string }>,
    sucesso: string,
  ): Promise<void> {
    definirAviso(null);
    definirErro(null);
    definirOcupado(true);
    const r = await acao();
    if (r.ok) definirAviso(sucesso);
    else definirErro(r.erro ?? "Não foi possível concluir.");
    definirOcupado(false);
  }

  return (
    <div className="border-borda rounded-ciaara flex max-w-xl flex-col gap-3 border p-3">
      <h2 className="text-texto text-sm font-semibold">Cadastro</h2>

      <div className="flex flex-col gap-1">
        <label className="text-texto-suave text-xs" htmlFor="nome-de-exibicao">
          Nome de exibição
        </label>
        <div className="flex flex-wrap gap-2">
          <input
            id="nome-de-exibicao"
            value={nome}
            onChange={(evento) => definirNome(evento.target.value)}
            className={`${CAMPO} grow`}
          />
          <BotaoDeIcone
            acao="salvar"
            rotulo="Gravar nome"
            ocupado={ocupado}
            onClick={() =>
              executar(
                () => editarNomeDeConta({ usuarioId, nomeExibicao: nome }),
                "Nome atualizado.",
              )
            }
          />
        </div>
      </div>

      {assinaturaNoBanco ? (
        <fieldset className="flex flex-col gap-2" data-slot="assinatura-da-conta">
          <legend className="text-texto-suave mb-1 text-xs">
            Assinatura no DSA (sai sozinha quando esta conta salva ou publica)
          </legend>
          <div className="flex flex-wrap gap-2">
            <label className="flex grow flex-col gap-1 text-xs">
              <span className="text-texto-suave">Posto ou graduação</span>
              <input
                id="posto-da-conta"
                value={posto}
                placeholder="como sai na assinatura"
                onChange={(evento) => definirPosto(evento.target.value)}
                className={CAMPO}
              />
            </label>
            <label className="flex grow-[2] flex-col gap-1 text-xs">
              <span className="text-texto-suave">Função</span>
              <input
                id="funcao-da-conta"
                value={funcaoDaConta}
                placeholder="Encarregado da Divisão de Administração Acadêmica"
                onChange={(evento) => definirFuncao(evento.target.value)}
                className={CAMPO}
              />
            </label>
            <BotaoDeIcone
              acao="salvar"
              rotulo="Gravar assinatura"
              ocupado={ocupado}
              className="self-end"
              onClick={() =>
                executar(
                  () =>
                    editarAssinaturaDaConta({
                      usuarioId,
                      postoGraduacao: posto,
                      funcao: funcaoDaConta,
                    }),
                  "Assinatura atualizada.",
                )
              }
            />
          </div>
        </fieldset>
      ) : null}

      <CamposDaConta estado={estado} aoMudar={definirEstado} cursos={cursos} />

      <div>
        <BotaoDeIcone
          acao="salvar"
          rotulo="Gravar perfil e vínculos"
          variante="padrao"
          ocupado={ocupado}
          onClick={() =>
            executar(
              () =>
                editarPerfilEEscopo({
                  usuarioId,
                  perfil: estado.perfil,
                  escopoCurso: estado.escopo,
                  cursos: [...estado.cursos],
                }),
              "Perfil, escopo e vínculos atualizados.",
            )
          }
        />
        {/* veste: quando a mudança passa a valer — texto de apoio */}
        <p className="text-texto-tenue mt-1 text-xs">
          Vale na próxima tela que a pessoa abrir — ela não precisa sair e entrar.
        </p>
      </div>

      {aviso ? (
        <p role="status" className="text-texto-suave text-sm">
          {aviso}
        </p>
      ) : null}
      {erro ? (
        <p role="alert" className="text-conflito-tinta text-sm">
          {erro}
        </p>
      ) : null}
    </div>
  );
}
