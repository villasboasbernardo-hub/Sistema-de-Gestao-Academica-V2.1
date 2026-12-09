/** Tipos do módulo `ambiente.mjs`, para quem o importa de TypeScript (a guarda de unidade). */
export const RAIZ: string;
export const PORTA_CRITICO: string;
export const URL_DO_SISTEMA: string;
export const PASTA_DE_ESTADO: string;
export const PERFIS: readonly string[];
export function emailDoPerfil(perfil: string): string;
export function ehEnderecoLocal(url: string): boolean;
export function lerStackLocal(): {
  url: string;
  servico: string;
  publica: string;
  bancoUrl: string;
};
export class Recusa extends Error {
  constructor(mensagem: string, codigo?: number);
  codigo: number;
}
export function senhaDasContasDeTeste(opcoes?: { gerarSeFaltar?: boolean }): string;
export function api(
  stack: { url: string; servico: string },
  caminho: string,
  opcoes?: { metodo?: string; corpo?: unknown; cabecalhos?: Record<string, string> },
): Promise<unknown>;
export function tratarRecusa(erro: unknown): number;
