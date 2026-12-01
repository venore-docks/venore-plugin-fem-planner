import { describe, expect, it } from "vitest";
import { isId, parseTaskChanges } from "./validation";

describe("parseTaskChanges", () => {
  it("aceita só os campos enviados, limpos", () => {
    expect(parseTaskChanges({ title: "  Comprar   a peça ", status: "doing", assigneeEmail: " Joana@FEM.org " })).toEqual({
      ok: true,
      value: { title: "Comprar a peça", status: "doing", assigneeEmail: "joana@fem.org" },
    });
  });

  it("vazio ou null em data apaga a data; \"\" no responsável tira o responsável", () => {
    expect(parseTaskChanges({ dueDate: "", startDate: null, assigneeEmail: "" })).toEqual({ ok: true, value: { assigneeEmail: "", startDate: null, dueDate: null } });
  });

  it("recusa título vazio, etapa e data inválidas e início depois da entrega", () => {
    expect(parseTaskChanges({ title: "  " })).toEqual({ ok: false, message: "A tarefa precisa de um nome." });
    expect(parseTaskChanges({ status: "feito" })).toEqual({ ok: false, message: "Etapa inválida." });
    expect(parseTaskChanges({ dueDate: "2026-02-30" })).toEqual({ ok: false, message: "Data de entrega inválida." });
    expect(parseTaskChanges({ startDate: "2026-12-05", dueDate: "2026-12-01" })).toEqual({ ok: false, message: "O início vem depois da entrega." });
  });

  it("isId", () => {
    expect(isId("a1")).toBe(true);
    expect(isId("")).toBe(false);
    expect(isId(3)).toBe(false);
  });
});
