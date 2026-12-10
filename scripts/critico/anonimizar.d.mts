/** Tipos de `anonimizar.mjs`, para o teste de unidade (o módulo em si é JavaScript). */
export type EntradaDoDicionario = {
  regex: RegExp;
  termos: Map<string, { troca: string; caixa: false | "inicial" | "caixa-alta" }>;
};
export type Pessoa = { codigo: string; nomes: ReadonlyArray<string | null | undefined> };
export function semAcento(texto: string): string;
export function montarDicionario(pessoas: {
  instrutores?: ReadonlyArray<Pessoa>;
  contas?: ReadonlyArray<Pessoa>;
}): EntradaDoDicionario[];
export function anonimizarTexto(
  texto: string,
  dicionario: ReadonlyArray<EntradaDoDicionario>,
): string;
export function anonimizarValor<T>(valor: T, dicionario: ReadonlyArray<EntradaDoDicionario>): T;
export function dicionarioDoBancoLocal(stack?: unknown): Promise<EntradaDoDicionario[]>;
