"use client";

/**
 * O formulário de login.
 *
 * ⚠️ `"use client"` SÓ EM FOLHA. Este componente é a folha: `page.tsx` continua Server Component,
 * e o marcador não sobe para a árvore. Pôr `"use client"` na página mandaria tudo o que ela
 * importa para o bundle.
 *
 * ⚠️ A AUTENTICAÇÃO ACONTECE NO CLIENTE de propósito. É o cliente do navegador que precisa gravar
 * o cookie de sessão; fazê-la numa Server Action exigiria devolver o token pela resposta, e o
 * token não deve transitar por onde não precisa.
 *
 * ⚠️ A MENSAGEM DE ERRO É A MESMA para e-mail inexistente e senha errada. Distinguir as duas faria
 * a tela dizer quem tem conta no sistema — que é a mesma razão pela qual a recuperação de senha
 * responde igual nos dois casos (FR-019).
 */
import { useRouter } from "next/navigation";
import { useState } from "react";

import { CampoDeSenha } from "@/components/ciaara/campo-de-senha";
import { registrarAcesso } from "@/lib/acoes/sessao";
import { COOKIE_DA_ABERTURA, destinoDepoisDoLogin } from "@/lib/design/abertura-da-moeda";
import { hojeNaCiaara } from "@/lib/formato/ano-corrente";
import { caminhoDeRetorno } from "@/lib/navegacao/destino-seguro";

function lerCookie(nome: string): string | null {
  const par = document.cookie.split("; ").find((c) => c.startsWith(`${nome}=`));
  /* O valor é uma data `aaaa-mm-dd`: nada a decodificar. */
  return par === undefined ? null : par.slice(nome.length + 1);
}
import { criarClienteDeNavegador } from "@/lib/supabase/client";

export function FormularioDeLogin({ destino }: { readonly destino: string }) {
  const roteador = useRouter();
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function entrar(dados: FormData) {
    setEnviando(true);
    setErro(null);

    const supabase = criarClienteDeNavegador();
    const { error } = await supabase.auth.signInWithPassword({
      email: String(dados.get("email") ?? "")
        .trim()
        .toLowerCase(),
      password: String(dados.get("senha") ?? ""),
    });

    if (error) {
      setErro("E-mail ou senha incorretos.");
      setEnviando(false);
      return;
    }

    // ⚠️ `ultimo_acesso` é carimbado AQUI, uma vez por sessão (FR-026). A escrita falha em
    // silêncio de propósito: não registrar o acesso é perda de auditoria, não motivo para
    // impedir alguém de trabalhar. O que não pode é passar despercebido — daí o teste.
    await registrarAcesso();

    // `refresh()` antes de navegar: o layout de `(app)` lê o usuário no servidor, e sem isto a
    // primeira renderização usaria a árvore em cache, sem sessão.
    roteador.refresh();
    /*
     * ⚠️ A GUARDA ANTERIOR ERA `destino.startsWith("/")`, E ELA NÃO PROTEGIA NADA. Um endereço
     * começando com **duas** barras é relativo ao protocolo: o navegador o resolve para outro host
     * mantendo só o esquema — **e ele começa com barra**. Passava direto, e o link de retorno
     * terminava fora do sistema depois do login.
     *
     * ⚠️ CORRIGIDO EM 11/09/2026, e a diferença não é de rigor, é de pergunta: procurar padrões
     * proibidos na cadeia pergunta *"isto parece perigoso?"* e erra pelo caso que ninguém pensou.
     * `caminhoDeRetorno` resolve o destino contra a origem desta janela e pergunta *"isto é meu?"*.
     */
    /* Bloco 21 (TC-020): a moeda só no primeiro acesso do dia (por navegador, dia de São Paulo); depois, o Início. */
    const hoje = hojeNaCiaara();
    const ida = destinoDepoisDoLogin({
      destino,
      diaDaUltimaAbertura: lerCookie(COOKIE_DA_ABERTURA),
      hoje,
    });
    if (ida.marcarAbertura) {
      document.cookie = `${COOKIE_DA_ABERTURA}=${hoje}; path=/; max-age=${60 * 60 * 48}; samesite=lax`;
    }
    roteador.replace(caminhoDeRetorno(ida.caminho, window.location.origin));
  }

  return (
    <form action={entrar} className="mt-6 space-y-3">
      <label className="block text-sm">
        E-mail
        <input
          name="email"
          type="email"
          required
          autoComplete="username"
          className="border-borda-forte bg-superficie text-texto rounded-ciaara focus-visible:ring-marca mt-1 w-full border px-2 py-1 focus-visible:ring-2 focus-visible:outline-none"
        />
      </label>

      {/*
        ⚠️ **O RÓTULO APONTA O CAMPO POR `id` DESDE A SPEC 016 (item 1.3)**, e não o envolve mais: o
           campo ganhou o botão de olho, e um `<label>` em volta dos dois somaria o nome do botão ao
           nome do campo.
      */}
      <div className="block text-sm">
        <label htmlFor="login-senha">Senha</label>
        <div className="mt-1">
          <CampoDeSenha
            id="login-senha"
            name="senha"
            required
            autoComplete="current-password"
            className="border-borda-forte rounded-ciaara focus-visible:ring-marca h-auto px-2 py-1 text-sm focus-visible:ring-2"
          />
        </div>
      </div>

      {erro ? (
        <p
          role="alert"
          className="border-conflito-borda bg-conflito-fundo text-conflito-tinta rounded-ciaara border px-3 py-2 text-sm"
        >
          {erro}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={enviando}
        className="border-marca bg-marca text-marca-contraste rounded-ciaara focus-visible:ring-marca w-full border px-3 py-2 text-sm font-medium disabled:opacity-60 focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
      >
        {enviando ? "Entrando…" : "Entrar"}
      </button>
    </form>
  );
}
