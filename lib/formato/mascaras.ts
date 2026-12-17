/**
 * A máscara do NIP no cadastro de instrutor (`FR-024` da spec 006; `FR-013` da spec 016 da v2.0): `00.0000.00`, enquanto se digita.
 *
 * ⚠️ Com dígitos a menos ela formata o que há, sem inventar zero; dígito além do oitavo é descartado. Quem valida é o Zod, sobre
 * os dígitos, e o valor salvo só muda quando alguém edita e grava.
 * ⚠️ As de CPF, CEP, telefone e RETELMA saíram com a identificação civil (spec 046, item 3).
 */

/** Só os dígitos. */
export function limparMascara(valor: string): string {
  return valor.replace(/\D/g, "");
}

/** Aplica um molde de `0` sobre os dígitos, parando onde os dígitos acabam. */
function aplicarMolde(digitos: string, molde: string): string {
  let saida = "";
  let d = 0;
  for (const caractere of molde) {
    if (d >= digitos.length) break;
    if (caractere === "0") {
      saida += digitos[d];
      d += 1;
    } else {
      saida += caractere;
    }
  }
  return saida;
}

export function mascararNip(valor: string): string {
  return aplicarMolde(limparMascara(valor).slice(0, 8), "00.0000.00");
}
