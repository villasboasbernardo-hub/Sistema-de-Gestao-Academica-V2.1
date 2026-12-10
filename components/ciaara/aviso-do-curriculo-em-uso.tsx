/**
 * O alerta do currículo EM USO (spec 035, D-E22; FR-035): "estas turmas já têm lançamento e seguem este currículo —
 * a alteração vale para elas e fica no histórico". Alerta, nunca bloqueio (`RN-DEG-02`). Servidor; sem estado.
 */
import { AlertTriangle } from "lucide-react";

export function AvisoDoCurriculoEmUso({
  turmas,
}: {
  readonly turmas: readonly { readonly id: string; readonly codigo: string }[];
}) {
  if (turmas.length === 0) return null;
  return (
    <p
      role="status"
      className="bg-atrasado-fundo text-atrasado-tinta rounded-ciaara flex items-start gap-2 px-3 py-2 text-sm"
      data-slot="aviso-do-curriculo-em-uso"
    >
      <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0" />
      <span>
        Este currículo é seguido por {turmas.length === 1 ? "uma turma" : `${turmas.length} turmas`}{" "}
        com lançamento — <strong>{turmas.map((t) => t.codigo).join(", ")}</strong>. Editar as
        disciplinas ou as avaliações previstas vale para {turmas.length === 1 ? "ela" : "elas"}; a
        alteração fica no histórico do currículo. É um aviso, não um bloqueio.
      </span>
    </p>
  );
}
