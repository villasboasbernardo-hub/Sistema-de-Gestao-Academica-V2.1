/**
 * As modalidades que os formulários de curso e de turma oferecem. A modalidade é da TURMA (`RN-MAT-04`).
 *
 * ⚠️ Quem tem acesso só a EAD/semipresencial não escolhe «Presencial»: o banco recusa a gravação (Bloco 25, spec 041,
 *    FR-004), e opção que sempre falha não se oferece.
 */
const MODALIDADES = [
  { valor: "presencial", rotulo: "Presencial" },
  { valor: "ead", rotulo: "EAD" },
  { valor: "semipresencial", rotulo: "Semipresencial" },
] as const;

export function modalidadesOferecidas(soEad: boolean): readonly (typeof MODALIDADES)[number][] {
  return MODALIDADES.filter((m) => !soEad || m.valor !== "presencial");
}
