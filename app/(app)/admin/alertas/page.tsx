/**
 * Administração → **Alertas**: liga e desliga o alerta de carga semanal acima da faixa (spec 044, item 1).
 *
 * ⚠️ **A FAIXA NÃO MUDA AQUI** (`RN-2027-06`): é norma, e continua calculada. O interruptor só decide se o alerta aparece.
 * ⚠️ Quem não edita parâmetros vê o estado, sem o interruptor — e o banco recusa de qualquer jeito.
 */
import { permissoesDoPerfil, pode } from "@/lib/autorizacao/matriz";
import { usuarioDaSessao } from "@/lib/autorizacao/sessao";
import { alertaDeFaixaLigado, CHAVE_DO_ALERTA_DE_FAIXA } from "@/lib/dominio/alerta-de-faixa";
import { criarClienteDeServidor } from "@/lib/supabase/server";

import { InterruptorDoAlerta } from "./InterruptorDoAlerta";

const ROTULO = "Carga semanal acima da faixa do regime";

export default async function Alertas() {
  const usuario = await usuarioDaSessao();
  const supabase = await criarClienteDeServidor();
  const [permissoes, { data, error }] = await Promise.all([
    permissoesDoPerfil(usuario?.perfil ?? null),
    supabase
      .from("config_parametros")
      .select("chave, valor")
      .eq("chave", CHAVE_DO_ALERTA_DE_FAIXA)
      .eq("status", "ativo"),
  ]);
  const ligado = alertaDeFaixaLigado(data);
  const podeMudar =
    pode(permissoes, "parametros", "editar") && pode(permissoes, "parametros", "criar");

  return (
    <section className="flex flex-col gap-3" data-slot="pagina-de-alertas">
      <header className="flex flex-col gap-1">
        <h1 className="text-texto text-lg font-semibold">Alertas</h1>
        <p className="text-texto-suave text-sm">O que o sistema avisa, para todos os usuários.</p>
      </header>
      {error ? (
        <p role="alert" className="text-atrasado-tinta text-sm">
          Não foi possível ler os alertas agora. Recarregue a página.
        </p>
      ) : (
        <div
          className="border-borda bg-superficie flex flex-wrap items-center justify-between gap-3 rounded-md border p-3"
          data-slot="alerta-configuravel"
          data-ligado={ligado}
        >
          <div className="flex min-w-0 flex-col gap-1">
            <h2 className="text-texto text-sm font-medium">{ROTULO}</h2>
            <p className="text-texto-suave text-sm">
              Aparece em Avisos e na ficha do instrutor quando as horas previstas numa semana passam
              da faixa do regime dele. As faixas não mudam.
            </p>
          </div>
          {podeMudar ? (
            <InterruptorDoAlerta ligado={ligado} rotulo={`Alerta: ${ROTULO}`} />
          ) : (
            <span className="text-texto text-sm">{ligado ? "Ligado" : "Desligado"}</span>
          )}
        </div>
      )}
    </section>
  );
}
