/**
 * A tabela de permissões de um perfil (spec 044, item 11). O que se muda fica na tela até Gravar, e a gravação pede confirmação.
 *
 * ⚠️ A célula travada também recebe o foco: o motivo está no nome dela e na dica.
 */
"use client";

import { useRouter } from "next/navigation";
import { Check, Lock, Minus, X } from "lucide-react";
import { useQueryState } from "nuqs";
import { useMemo, useState, useTransition } from "react";
import { cn } from "cn";

import { BotaoDeIcone } from "@/components/ciaara/botao-de-icone";
import { DialogoConfirmacao } from "@/components/ciaara/dialogo-confirmacao";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { gravarPermissoes } from "@/lib/acoes/permissoes";
import {
  aplicarConjunto,
  COLUNAS,
  diferencas,
  estadoDaCelula,
  MODULOS,
  mudarPermissao,
  nomeDaChave,
  type Concedidas,
  type EstadoDaCelula,
} from "@/lib/dominio/matriz-de-permissoes";
import {
  ehPerfilAdmin,
  PERFIL_PADRAO_DE_CADASTRO,
  perfisDeclarados,
  perfisPorDivisao,
  rotuloDoPerfil,
} from "@/lib/dominio/perfis";

const BORDA = "border-borda border px-2 py-1";

export function TabelaDePermissoes({
  concedidas,
  travas,
  podeEditar,
}: {
  readonly concedidas: readonly (readonly [string, string])[];
  readonly travas: readonly (readonly [string, string, string])[];
  readonly podeEditar: boolean;
}) {
  const router = useRouter();
  const [doEndereco, setPerfil] = useQueryState("perfil");
  const perfil = perfisDeclarados().find((p) => p === doEndereco) ?? PERFIL_PADRAO_DE_CADASTRO;
  /* ⚠️ O rascunho guarda o que se via ao começar (`base`): a página pode se atualizar por baixo, e comparar com o novo desfaria, sem
     aviso, o que outra pessoa gravou. */
  const [rascunho, setRascunho] = useState<{ base: Concedidas; novas: Concedidas } | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState("");
  const [gravando, iniciar] = useTransition();

  const gravadas = useMemo(
    () => new Set(concedidas.filter(([p]) => p === perfil).map(([, c]) => c)),
    [concedidas, perfil],
  );
  const doPerfil = useMemo(
    () => new Map(travas.filter(([p]) => p === perfil).map(([, c, m]) => [c, m])),
    [travas, perfil],
  );
  const base = rascunho?.base ?? gravadas;
  const atuais = rascunho?.novas ?? gravadas;
  const mudancas = diferencas(base, atuais);
  const ehAdmin = ehPerfilAdmin(perfil);
  const editavel = podeEditar && !ehAdmin;

  const mudarPara = (novas: Concedidas) => {
    setErro(null);
    setAviso("");
    setRascunho({ base, novas });
  };
  const gravar = () =>
    iniciar(async () => {
      const resposta = await gravarPermissoes({ perfil, vistas: [...base], mudancas });
      if (!resposta.ok) {
        setErro(resposta.erro);
        if (resposta.desatualizada) {
          setRascunho(null);
          router.refresh();
        }
        return;
      }
      setErro(null);
      setAviso("Permissões gravadas.");
      setRascunho(null);
      router.refresh();
    });
  const lista = (ligadas: boolean) =>
    mudancas
      .filter((m) => m.permitido === ligadas)
      .map((m) => nomeDaChave(m.chave))
      .join("; ");
  const resumo = [
    lista(true) && `Passa a poder: ${lista(true)}.`,
    lista(false) && `Deixa de poder: ${lista(false)}.`,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end gap-2">
        <label className="text-texto flex flex-col gap-1 text-sm">
          Perfil
          <select
            name="perfil"
            value={perfil}
            disabled={mudancas.length > 0 || gravando}
            onChange={(e) => {
              setRascunho(null);
              setAviso("");
              setErro(null);
              void setPerfil(e.target.value);
            }}
            className="border-borda bg-superficie text-texto focus-visible:ring-marca rounded-ciaara border px-2 py-1 focus-visible:ring-2 focus-visible:outline-none"
          >
            {perfisPorDivisao().map((grupo) => (
              <optgroup key={grupo.divisao} label={grupo.divisao}>
                {grupo.perfis.map((p) => (
                  <option key={p.valor} value={p.valor}>
                    {p.rotulo}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
        {editavel ? (
          <>
            <DialogoConfirmacao
              titulo="Deixar só visualização?"
              consequencia={`Desliga tudo o que ${rotuloDoPerfil(perfil)} cria, edita, exclui ou arquiva, e liga a visualização. As células travadas não mudam. Só vale depois de Gravar.`}
              rotuloConfirmar="Só visualização"
              aoConfirmar={() => mudarPara(aplicarConjunto(atuais, doPerfil, "so_ver"))}
            >
              <Button type="button" variant="outline" disabled={gravando}>
                Só visualização
              </Button>
            </DialogoConfirmacao>
            <DialogoConfirmacao
              titulo="Ligar todas as permissões?"
              consequencia={`Liga para ${rotuloDoPerfil(perfil)} todas as permissões que podem ser dadas a ele. As células travadas não mudam. Só vale depois de Gravar.`}
              rotuloConfirmar="Todas as permissões"
              aoConfirmar={() => mudarPara(aplicarConjunto(atuais, doPerfil, "todas"))}
            >
              <Button type="button" variant="outline" disabled={gravando}>
                Todas as permissões
              </Button>
            </DialogoConfirmacao>
            <DialogoConfirmacao
              titulo={`Gravar as permissões de ${rotuloDoPerfil(perfil)}?`}
              consequencia={resumo}
              rotuloConfirmar="Gravar"
              aoConfirmar={gravar}
            >
              <BotaoDeIcone
                acao="gravar"
                rotulo="Gravar permissões"
                variante="padrao"
                disabled={mudancas.length === 0 || gravando}
                ocupado={gravando}
              />
            </DialogoConfirmacao>
            {mudancas.length > 0 ? (
              <BotaoDeIcone
                acao="descartar"
                rotulo="Descartar mudanças"
                disabled={gravando}
                onClick={() => setRascunho(null)}
              />
            ) : null}
          </>
        ) : null}
      </div>
      <p className="text-texto-suave text-sm">
        {ehAdmin
          ? "O Admin tem todas as permissões, e elas não mudam."
          : "Excluir e arquivar seguem, em alguns módulos, a permissão de criar ou de editar: a célula travada diz qual."}
      </p>
      <p role="status" className="text-texto text-sm empty:hidden">
        {mudancas.length > 0
          ? `${mudancas.length} ${mudancas.length === 1 ? "permissão mudada" : "permissões mudadas"}, sem gravar. Grave ou descarte para trocar de perfil.`
          : aviso}
      </p>
      {erro ? (
        <p role="alert" className="text-conflito-tinta text-sm">
          {erro}
        </p>
      ) : null}

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-sm" data-slot="tabela-de-permissoes">
          <caption className="sr-only">Permissões de {rotuloDoPerfil(perfil)}</caption>
          <thead>
            <tr>
              <th scope="col" className={cn(BORDA, "bg-superficie-2 text-texto text-left")}>
                Módulo
              </th>
              {COLUNAS.map((c) => (
                <th
                  key={c.chave}
                  scope="col"
                  className={cn(BORDA, "bg-superficie-2 text-texto text-center")}
                >
                  {c.rotulo}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {MODULOS.map((m) => (
              <tr key={m.rotulo}>
                <th scope="row" className={cn(BORDA, "text-texto text-left font-normal")}>
                  {m.rotulo}
                  {m.ajuda ? (
                    <span className="text-texto-suave block text-xs">{m.ajuda}</span>
                  ) : null}
                </th>
                {COLUNAS.map((c) => {
                  const estado = estadoDaCelula(m[c.chave], atuais, doPerfil, ehAdmin);
                  const { chave } = estado;
                  return (
                    <td key={c.chave} className={cn(BORDA, "text-center")}>
                      <CelulaDePermissao
                        nome={`${m.rotulo}: ${c.rotulo}`}
                        estado={estado}
                        {...(editavel && chave !== undefined && !gravando
                          ? {
                              aoMudar: () =>
                                mudarPara(mudarPermissao(atuais, doPerfil, chave, !estado.ligada)),
                            }
                          : {})}
                      />
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

const FORMA =
  "rounded-ciaara inline-flex items-center gap-1 px-2 py-0.5 text-xs focus-visible:ring-marca focus-visible:ring-2 focus-visible:outline-none";

function CelulaDePermissao({
  nome,
  estado,
  aoMudar,
}: {
  readonly nome: string;
  readonly estado: EstadoDaCelula;
  readonly aoMudar?: () => void;
}) {
  const { ligada, existe, motivo } = estado;
  const conteudo = existe ? (
    <>
      {ligada ? <Check aria-hidden className="size-3.5" /> : <X aria-hidden className="size-3.5" />}
      {ligada ? "Sim" : "Não"}
    </>
  ) : (
    <Minus aria-hidden className="size-3.5" />
  );
  if (aoMudar)
    return (
      <button
        type="button"
        role="switch"
        aria-checked={ligada}
        aria-label={nome}
        onClick={aoMudar}
        className={cn(
          FORMA,
          "cursor-pointer border",
          ligada
            ? "border-executado-borda bg-executado-fundo text-executado-tinta"
            : "border-borda bg-superficie text-texto",
        )}
      >
        {conteudo}
      </button>
    );
  /* Quem só lê vê o valor, sem cadeado: nada ali se muda, e o motivo é um só. */
  if (motivo === undefined)
    return (
      <span className={cn(FORMA, ligada ? "text-texto" : "text-texto-suave")}>{conteudo}</span>
    );
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-disabled
          aria-label={`${nome}: ${existe ? (ligada ? "sim" : "não") : "não se aplica"}. ${motivo}`}
          className={cn(FORMA, "cursor-default", ligada ? "text-texto" : "text-texto-suave")}
        >
          {conteudo}
          {existe ? <Lock aria-hidden className="size-3" /> : null}
        </button>
      </TooltipTrigger>
      <TooltipContent>{motivo}</TooltipContent>
    </Tooltip>
  );
}
