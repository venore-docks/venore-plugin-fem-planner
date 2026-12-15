import { describe, expect, it } from "vitest";
import { detectLink, numbersIn, refFromTitle, refsFromDescription } from "./link-detection";

const ids: Record<string, number> = { "37219": 901, "37215": 902 };
const idOf = (number: string) => ids[number] ?? null;
const task = (title: string, description: string | null = null, ticketId: number | null = null) => ({ title, description, ticketId });

describe("referências", () => {
  it("número no começo do nome", () => {
    expect(refFromTitle("#37219 Ajustar o filtro")).toEqual({ kind: "number", value: "37219" });
    expect(refFromTitle("  # 37219 - Ajustar")).toEqual({ kind: "number", value: "37219" });
    expect(refFromTitle("Ajustar o #37219")).toBeNull();
    expect(refFromTitle("#12 itens")).toBeNull();
  });

  it("linha Chamado: na descrição, com número ou id interno, com ou sem domínio", () => {
    expect(refsFromDescription("Contexto\nChamado: /colabora/chamado/37219\nfim")).toEqual([{ kind: "number", value: "37219" }]);
    expect(refsFromDescription("chamado: https://colaborador.fem.edu.br/colabora/chamado/37219?aba=x")).toEqual([{ kind: "number", value: "37219" }]);
    expect(refsFromDescription("Chamado: /colabora/chamado/id/901")).toEqual([{ kind: "id", value: 901 }]);
    expect(refsFromDescription("Ver o chamado /colabora/chamado/37219")).toEqual([]);
    expect(refsFromDescription(null)).toEqual([]);
  });
});

describe("detectLink", () => {
  it("só o nome, só a descrição, ou os dois de acordo: liga", () => {
    expect(detectLink(task("#37219 Ajustar"), idOf)).toEqual({ outcome: "link", ticketId: 901, number: "37219", sources: ["nome"] });
    expect(detectLink(task("Ajustar", "Chamado: /colabora/chamado/37219"), idOf)).toMatchObject({ outcome: "link", ticketId: 901, sources: ["descrição"] });
    expect(detectLink(task("#37219 Ajustar", "Chamado: /colabora/chamado/id/901"), idOf)).toMatchObject({ outcome: "link", ticketId: 901, sources: ["nome", "descrição"] });
  });

  it("nome e descrição em chamados diferentes: conflito, sem proposta", () => {
    expect(detectLink(task("#37219 Ajustar", "Chamado: /colabora/chamado/37215"), idOf)).toEqual({ outcome: "conflict", ticketIds: [901, 902], sources: ["nome", "descrição"] });
  });

  it("número que não existe: não resolvido", () => {
    expect(detectLink(task("#99999 Ajustar"), idOf)).toEqual({ outcome: "unresolved", refs: ["#99999"], sources: ["nome"] });
  });

  it("tarefa já ligada ou sem referência: nada a propor", () => {
    expect(detectLink(task("#37219 Ajustar", null, 5), idOf)).toEqual({ outcome: "already", ticketId: 5 });
    expect(detectLink(task("Ajustar o filtro", "sem link"), idOf)).toEqual({ outcome: "none" });
  });

  it("junta os números citados", () => {
    expect(numbersIn([task("#37219 A", "Chamado: /colabora/chamado/37215"), task("#37219 B"), task("C", "Chamado: /colabora/chamado/id/7")]).sort()).toEqual(["37215", "37219"]);
  });
});
