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

  it("descrição: mantém as quebras de linha, junta linhas em branco e \"\" ou null apagam", () => {
    expect(parseTaskChanges({ description: "  Passo 1  \r\n\r\n\r\n\r\nPasso 2\n  " })).toEqual({ ok: true, value: { description: "Passo 1\n\nPasso 2" } });
    expect(parseTaskChanges({ description: "   " })).toEqual({ ok: true, value: { description: "" } });
    expect(parseTaskChanges({ description: null })).toEqual({ ok: true, value: { description: "" } });
    expect(parseTaskChanges({ description: 3 })).toEqual({ ok: false, message: "Descrição inválida." });
  });

  it("isId", () => {
    expect(isId("a1")).toBe(true);
    expect(isId("")).toBe(false);
    expect(isId(3)).toBe(false);
  });
});
