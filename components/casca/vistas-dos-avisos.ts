/**
 * O "visto" dos avisos, **neste navegador** (spec 022, Bloco 7, D-10): *"volta só com aviso novo ("visto" no navegador,
 * sem banco)"*.
 *
 * ⚠️ **O ARMAZENAMENTO DO NAVEGADOR PODE FALTAR** (janela privada, dado do site bloqueado): toda leitura e escrita vai em
 *    `try/catch`, e sem ele as vistas valem vazias — o sininho pulsa enquanto houver aviso, que é o lado seguro.
 * ⚠️ **O EVENTO AVISA O SININHO** quando a página Avisos marca as vistas: o cabeçalho não se redesenha ao navegar, e
 *    sem o evento o pulso continuaria até a próxima leitura do resumo.
 */
import { juntarVistas } from "@/lib/dominio/avisos/central";

const CHAVE = "ciaara.avisos.vistos";
export const EVENTO_DE_VISTAS = "ciaara:avisos-vistos";
/* Bloco 32 (resposta 5): a ciência dada em cada aviso, também neste navegador, como o visto (D-10). */
const CHAVE_DA_CIENCIA = "ciaara.avisos.cientes";
export const EVENTO_DE_CIENCIA = "ciaara:avisos-cientes";

export type ResumoDosAvisos = { readonly total: number; readonly chaves: readonly string[] };

export function lerVistas(): readonly string[] {
  try {
    const bruto = window.localStorage.getItem(CHAVE);
    const lido: unknown = bruto === null ? [] : JSON.parse(bruto);
    return Array.isArray(lido) ? lido.filter((v): v is string => typeof v === "string") : [];
  } catch {
    return [];
  }
}

function lerLista(chave: string): readonly string[] {
  try {
    const bruto = window.localStorage.getItem(chave);
    const lido: unknown = bruto === null ? [] : JSON.parse(bruto);
    return Array.isArray(lido) ? lido.filter((v): v is string => typeof v === "string") : [];
  } catch {
    return [];
  }
}

/** As chaves dos avisos de que se deu ciência neste navegador. */
export function lerCientes(): readonly string[] {
  return lerLista(CHAVE_DA_CIENCIA);
}

/** Dá ciência dos avisos e avisa o sininho, que tira do número o que ficou ciente. */
export function darCiencia(chaves: readonly string[]): void {
  const cientes = juntarVistas(lerCientes(), chaves);
  try {
    window.localStorage.setItem(CHAVE_DA_CIENCIA, JSON.stringify(cientes));
  } catch {
    /* Sem armazenamento, a ciência vale só até recarregar — o aviso continua no número, que é o lado seguro. */
  }
  window.dispatchEvent(new CustomEvent<readonly string[]>(EVENTO_DE_CIENCIA, { detail: cientes }));
}

/** Marca como vistas as chaves mostradas e avisa o sininho, com o resumo de agora. */
export function marcarComoVistas(resumo: ResumoDosAvisos): void {
  try {
    window.localStorage.setItem(CHAVE, JSON.stringify(juntarVistas(lerVistas(), resumo.chaves)));
  } catch {
    /* Sem armazenamento, o pulso volta na próxima leitura — o número continua certo. */
  }
  window.dispatchEvent(new CustomEvent<ResumoDosAvisos>(EVENTO_DE_VISTAS, { detail: resumo }));
}

/** Para `useSyncExternalStore`: muda quando se dá ciência aqui ou noutra aba. */
export function assinarCiencia(aoMudar: () => void): () => void {
  window.addEventListener(EVENTO_DE_CIENCIA, aoMudar);
  window.addEventListener("storage", aoMudar);
  return () => {
    window.removeEventListener(EVENTO_DE_CIENCIA, aoMudar);
    window.removeEventListener("storage", aoMudar);
  };
}

/** Um texto, e não a lista: o React compara a leitura com `Object.is`, e uma lista nova a cada leitura não pararia. */
export function cientesGuardados(): string {
  return JSON.stringify(lerCientes());
}
