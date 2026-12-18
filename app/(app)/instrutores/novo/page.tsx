/**
 * Cadastro de instrutor novo (`RF-INSTR-02`, `FR-005` a `FR-007` e `FR-011` da spec 006).
 *
 * ⚠️ **SEM MARCADOR DE CLIENTE.** O formulário é folha, noutro arquivo.
 *
 * ⚠️ **QUEM NÃO PODE CRIAR NÃO VÊ O FORMULÁRIO** — e, se chamar a ação por fora da tela, a RLS nega.
 * A ocultação é cortesia; a negação é do banco (`FR-020` e `FR-022` da spec 004).
 *
 * ⚠️ **SEM IDENTIFICAÇÃO CIVIL NEM RESIDÊNCIA** (spec 046, item 3): o sistema não as pede. A foto entra em *Editar*, depois de o
 * instrutor existir.
 * ⚠️ **CADASTRO CURTO** (Bloco 32, FX-004): só os obrigatórios; o resto se completa na ficha (`FormularioDeInstrutor`).
 */
import { EstadoVazio } from "@/components/ciaara/EstadoVazio";
import { permissoesDoPerfil, pode } from "@/lib/autorizacao/matriz";
import { usuarioDaSessao } from "@/lib/autorizacao/sessao";
import { criarClienteDeServidor } from "@/lib/supabase/server";

import { valoresFuncionaisDe } from "../campos";
import { FormularioDeInstrutor } from "../FormularioDeInstrutor";
import { lerListasDoCadastro } from "../listas";

export default async function NovoInstrutor() {
  const usuario = await usuarioDaSessao();
  const permissoes = await permissoesDoPerfil(usuario?.perfil ?? null);

  if (!pode(permissoes, "instrutores", "criar")) {
    return (
      <section className="flex flex-col gap-4">
        <h1 className="text-texto text-lg font-semibold">Novo instrutor</h1>
        <EstadoVazio
          motivo="sem-permissao"
          detalhe="O cadastro de instrutor é dos perfis com permissão de criar. Fale com o Admin se precisar."
        />
      </section>
    );
  }

  const supabase = await criarClienteDeServidor();
  /*
   * Bloco 32 (FX-004): o cadastro novo é curto — posto, especialidade, nome, categoria e OM. O painel de disciplinas e a
   * grade da semana moram na ficha (*Editar instrutor*), e por isso esta página não lê mais o catálogo de disciplinas.
   */
  const [{ data: escala }, listas] = await Promise.all([
    supabase
      .from("config_listas")
      .select("valor, ordem")
      .eq("lista", "escala_antiguidade")
      .eq("ativo", true)
      .order("ordem"),
    lerListasDoCadastro(supabase),
  ]);

  return (
    <section className="flex flex-col gap-4">
      <header className="flex flex-col gap-1">
        <h1 className="text-texto text-lg font-semibold">Novo instrutor</h1>
        {/* veste: a dica sobre o código — texto fixo, nunca dado */}
        <p className="text-texto-tenue text-xs">O código é gerado pelo sistema.</p>
      </header>

      <FormularioDeInstrutor
        modo="novo"
        iniciais={valoresFuncionaisDe(null)}
        postos={(escala ?? []).map((e) => e.valor)}
        disciplinas={[]}
        habilitadas={[]}
        listas={listas}
        disponibilidade={null}
      />
    </section>
  );
}
