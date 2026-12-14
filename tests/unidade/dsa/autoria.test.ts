/**
 * Bloco 22 (spec 038, achado TC-033 do teste crítico de 10/12/2026) — quem lançou e quem alterou um lançamento do DSA.
 * Casos sintéticos, sem banco.
 */
import { describe, expect, it } from "vitest";

import {
  AUTOR_DESCONHECIDO,
  SEM_AUTOR,
  autoriaDosLancamentos,
  frasesDaAutoria,
  type LinhaDeAutoria,
} from "@/lib/dominio/dsa/autoria";

const linha = (l: Partial<LinhaDeAutoria> & { id: string }): LinhaDeAutoria => ({
  rascunhoDe: null,
  criadoPor: null,
  criadoEm: "2026-12-10T13:00:00+00:00",
  editadoPor: null,
  editadoEm: null,
  ativa: true,
  ...l,
});

const NOMES = new Map([
  ["u-op", "Operador A"],
  ["u-enc", "Encarregado B"],
]);

describe("autoriaDosLancamentos", () => {
  it("quem lançou e quando; sem edição, sem «alterado»", () => {
    const a = autoriaDosLancamentos([linha({ id: "f1", criadoPor: "u-op" })], NOMES);
    expect(a.get("f1")).toEqual({
      lancadoPor: "Operador A",
      lancadoEm: "2026-12-10T13:00:00+00:00",
      alteradoPor: null,
      alteradoEm: null,
      rascunhoPor: null,
      rascunhoEm: null,
    });
  });

  it("a última alteração gravada, com o autor dela", () => {
    const a = autoriaDosLancamentos(
      [
        linha({
          id: "f1",
          criadoPor: "u-op",
          editadoPor: "u-enc",
          editadoEm: "2026-12-11T15:30:00+00:00",
        }),
      ],
      NOMES,
    );
    expect(a.get("f1")?.alteradoPor).toBe("Encarregado B");
    expect(a.get("f1")?.alteradoEm).toBe("2026-12-11T15:30:00+00:00");
  });

  it("o rascunho de alteração vale para o salvo e para o próprio rascunho", () => {
    const a = autoriaDosLancamentos(
      [
        linha({ id: "f1", criadoPor: "u-op" }),
        linha({
          id: "r1",
          rascunhoDe: "f1",
          criadoPor: "u-enc",
          criadoEm: "2026-12-12T10:00:00+00:00",
        }),
      ],
      NOMES,
    );
    for (const id of ["f1", "r1"]) {
      expect(a.get(id)?.lancadoPor).toBe("Operador A");
      expect(a.get(id)?.rascunhoPor).toBe("Encarregado B");
      expect(a.get(id)?.rascunhoEm).toBe("2026-12-12T10:00:00+00:00");
    }
  });

  it("reteste N3 · o rascunho INATIVO (alteração já salva/publicada) não aparece, nem no salvo nem no próprio id", () => {
    const a = autoriaDosLancamentos(
      [
        linha({ id: "f1", criadoPor: "u-op" }),
        linha({
          id: "r1",
          rascunhoDe: "f1",
          criadoPor: "u-enc",
          criadoEm: "2026-12-12T10:00:00+00:00",
          ativa: false,
        }),
      ],
      NOMES,
    );
    expect(a.get("f1")?.rascunhoPor).toBeNull();
    expect(a.has("r1")).toBe(false);
  });

  it("autor que o perfil não lê é «outra conta»; sem autor (carga), a frase própria — nunca o id", () => {
    const a = autoriaDosLancamentos(
      [linha({ id: "f1", criadoPor: "u-x" }), linha({ id: "f2", criadoPor: null })],
      NOMES,
    );
    expect(a.get("f1")?.lancadoPor).toBe(AUTOR_DESCONHECIDO);
    expect(a.get("f2")?.lancadoPor).toBe(SEM_AUTOR);
  });
});

describe("frasesDaAutoria", () => {
  it("reteste N2 · o carimbo de edição é a ÚLTIMA GRAVAÇÃO (salvar também carimba), e não sai quando é o da criação", () => {
    const igual = autoriaDosLancamentos(
      [
        linha({
          id: "f1",
          criadoPor: "u-op",
          editadoPor: "u-op",
          editadoEm: "2026-12-10T13:00:00+00:00",
        }),
      ],
      NOMES,
    ).get("f1");
    expect(frasesDaAutoria(igual!)).toEqual(["Lançado por Operador A em 10/12/2026, 10:00"]);
    expect(frasesDaAutoria(igual!).join(" ")).not.toContain("Alterado");
  });

  it("as frases, com data e hora de São Paulo", () => {
    const a = autoriaDosLancamentos(
      [
        linha({
          id: "f1",
          criadoPor: "u-op",
          editadoPor: "u-enc",
          editadoEm: "2026-12-11T15:30:00+00:00",
        }),
        linha({
          id: "r1",
          rascunhoDe: "f1",
          criadoPor: "u-enc",
          criadoEm: "2026-12-12T10:00:00+00:00",
        }),
      ],
      NOMES,
    ).get("f1");
    expect(a).toBeDefined();
    expect(frasesDaAutoria(a!)).toEqual([
      "Lançado por Operador A em 10/12/2026, 10:00",
      "Última gravação por Encarregado B em 11/12/2026, 12:30",
      "Alteração em rascunho por Encarregado B em 12/12/2026, 07:00",
    ]);
  });
});
