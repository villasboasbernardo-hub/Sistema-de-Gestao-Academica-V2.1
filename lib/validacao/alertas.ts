/** A entrada do interruptor do alerta de faixa semanal (spec 044, item 1). */
import { z } from "zod";

export const esquemaDoAlertaDeFaixa = z.object({
  ligado: z.boolean({ error: "Diga se o alerta fica ligado ou desligado." }),
});
