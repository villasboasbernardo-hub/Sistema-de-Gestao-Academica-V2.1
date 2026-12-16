/**
 * O alerta de faixa semanal ligado ou desligado durante um caso (spec 044, item 1).
 *
 * ⚠️ **O PARÂMETRO É DE TODO O SISTEMA**, e os casos rodam em paralelo: quem depende dele o PRENDE, e os outros esperam.
 *    A trava é um diretório temporário (criar é atômico); a de um processo morto vence em dois minutos.
 */
import { mkdirSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

import { CHAVE_DO_ALERTA_DE_FAIXA } from "@/lib/dominio/alerta-de-faixa";

import { chaveLocal } from "./conta-de-teste";

const TRAVA = join(tmpdir(), "sis11-e2e-alerta-de-faixa");
const VENCE_MS = 120_000;

const banco = () =>
  createClient(chaveLocal("API_URL"), chaveLocal("SECRET_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
  });

function prender(): boolean {
  try {
    mkdirSync(TRAVA);
    return true;
  } catch {
    const idade = Date.now() - (statSync(TRAVA, { throwIfNoEntry: false })?.mtimeMs ?? Date.now());
    if (idade > VENCE_MS) rmSync(TRAVA, { recursive: true, force: true });
    return false;
  }
}

/** Tira o parâmetro (ausente = desligado, como nasce) ou o liga. */
async function gravar(ligado: boolean): Promise<void> {
  const { error } = await banco()
    .from("config_parametros")
    .delete()
    .eq("chave", CHAVE_DO_ALERTA_DE_FAIXA);
  if (error) throw new Error(`não consegui limpar o alerta de faixa: ${error.message}`);
  if (!ligado) return;
  const r = await banco().from("config_parametros").insert({
    chave: CHAVE_DO_ALERTA_DE_FAIXA,
    valor: "true",
    tipo: "booleano",
    natureza: "operacional",
  });
  if (r.error) throw new Error(`não consegui ligar o alerta de faixa: ${r.error.message}`);
}

/** Prende o parâmetro pelo caso inteiro; a função devolvida o deixa como nasce e o solta. */
export async function prenderAlertaDeFaixa(ligado: boolean): Promise<() => Promise<void>> {
  test.setTimeout(180_000);
  while (!prender()) await new Promise((r) => setTimeout(r, 300));
  const soltar = async () => {
    await gravar(false);
    rmSync(TRAVA, { recursive: true, force: true });
  };
  try {
    await gravar(ligado);
  } catch (erro) {
    rmSync(TRAVA, { recursive: true, force: true });
    throw erro;
  }
  return soltar;
}
