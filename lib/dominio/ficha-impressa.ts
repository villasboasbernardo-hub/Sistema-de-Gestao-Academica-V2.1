/**
 * A identificação civil e a residência da ficha impressa do instrutor: campos em branco, para preencher à mão (spec 046,
 * item 3). O sistema não guarda nem pede estes dados.
 */
export const CAMPOS_EM_BRANCO = [
  { rotulo: "CPF", largo: false },
  { rotulo: "RG", largo: false },
  { rotulo: "Órgão emissor", largo: false },
  { rotulo: "Telefone", largo: false },
  { rotulo: "RETELMA", largo: false },
  { rotulo: "Logradouro", largo: true },
  { rotulo: "Número", largo: false },
  { rotulo: "Complemento", largo: false },
  { rotulo: "Bairro", largo: false },
  { rotulo: "Cidade", largo: false },
  { rotulo: "Estado", largo: false },
  { rotulo: "CEP", largo: false },
] as const;
