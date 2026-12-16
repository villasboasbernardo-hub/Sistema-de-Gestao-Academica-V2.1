/**
 * Bloco 30 (spec 046, item 8) — o MEDIDOR: o anel pequeno que mostra quanto já foi feito, ao lado do número.
 *
 * ⚠️ **O NÚMERO NÃO PARA EM 100**: a faixa do anel para (não há volta e meia para desenhar), o `aria-valuenow` não — é a
 *    mesma regra da `BarraDeProgresso`: recortar esconderia o excesso.
 * ⚠️ **SEM VALOR, SEM ANEL CHEIO DE ZERO** (RN-DEG-01): nulo não desenha nada.
 * ⚠️ **A COR NÃO É A ÚNICA CODIFICAÇÃO**: o número está sempre no cartão, e o alerta também vem escrito.
 */
import { cn } from "cn";

import type { TomDoProgresso } from "./barra-de-progresso";

const RAIO = 19;
const VOLTA = 2 * Math.PI * RAIO;

export function Medidor({
  valor,
  rotuloAcessivel,
  tom = "executado",
  marcador = null,
  className,
}: {
  /** O percentual, ou `null` quando ele não existe. */
  readonly valor: number | null;
  readonly rotuloAcessivel: string;
  readonly tom?: TomDoProgresso;
  /** Uma marca no anel (0 a 100): o previsto, quando o anel mede o máximo. */
  readonly marcador?: number | null;
  readonly className?: string;
}) {
  if (valor === null) return null;
  const faixa = Math.max(0, Math.min(100, valor));
  return (
    <div
      role="progressbar"
      aria-valuenow={valor}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={rotuloAcessivel}
      title={rotuloAcessivel}
      data-slot="medidor"
      data-tom={tom}
      className={cn("size-12 shrink-0", className)}
    >
      <svg viewBox="0 0 48 48" aria-hidden="true" className="size-full">
        <g transform="rotate(-90 24 24)" fill="none" strokeWidth="5">
          {/* veste: o trilho do anel — fundo, nunca dado */}
          <circle cx="24" cy="24" r={RAIO} className="stroke-borda" />
          {faixa > 0 ? (
            <circle
              cx="24"
              cy="24"
              r={RAIO}
              strokeLinecap="round"
              strokeDasharray={`${(faixa / 100) * VOLTA} ${VOLTA}`}
              className={tom === "atrasado" ? "stroke-atrasado-tinta" : "stroke-executado-tinta"}
            />
          ) : null}
          {marcador === null ? null : (
            <line
              x1="39"
              x2="47"
              y1="24"
              y2="24"
              strokeWidth="2"
              data-teto="marcador-do-previsto"
              className="stroke-texto"
              transform={`rotate(${(Math.max(0, Math.min(100, marcador)) / 100) * 360} 24 24)`}
            />
          )}
        </g>
        <text
          x="24"
          y="24"
          textAnchor="middle"
          dominantBaseline="central"
          className="fill-texto text-[11px] font-semibold tabular-nums"
        >
          {Math.round(valor)}%
        </text>
      </svg>
    </div>
  );
}
