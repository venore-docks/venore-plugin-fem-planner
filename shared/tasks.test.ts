import { describe, expect, it } from "vitest";
import { advanceLabel, buildGantt, cleanTitle, finalDue, isLate, mergePeople, nextStatus, progress, sortTasks } from "./tasks";

describe("nextStatus / advanceLabel", () => {
  it("avança A fazer → Em andamento → Concluída e para aí", () => {
    expect(nextStatus("todo")).toBe("doing");
    expect(nextStatus("doing")).toBe("done");
    expect(nextStatus("done")).toBeNull();
    expect(advanceLabel("todo")).toBe("Iniciar");
    expect(advanceLabel("doing")).toBe("Concluir");
    expect(advanceLabel("done")).toBeNull();
  });
});

describe("isLate", () => {
  it("só atrasa o que não foi concluído e venceu antes de hoje", () => {
    expect(isLate("todo", "2026-11-30", "2026-12-01")).toBe(true);
    expect(isLate("doing", "2026-12-01", "2026-12-01")).toBe(false);
    expect(isLate("done", "2026-11-01", "2026-12-01")).toBe(false);
    expect(isLate("todo", null, "2026-12-01")).toBe(false);
  });
});

describe("cleanTitle", () => {
  it("junta espaços e recusa vazio", () => {
    expect(cleanTitle("  Trocar   a lâmpada ")).toBe("Trocar a lâmpada");
    expect(cleanTitle("   ")).toBeNull();
    expect(cleanTitle(42)).toBeNull();
    expect(cleanTitle("x".repeat(300))).toHaveLength(200);
  });
});

describe("mergePeople", () => {
  it("junta sem repetir e-mail, ignorando caixa, em ordem alfabética", () => {
    const merged = mergePeople([{ email: "Joana@fem.org", name: "Joana Alves" }], [{ email: "joana@fem.org", name: "Outra" }, { email: "carlos@fem.org", name: "Carlos Lima" }]);
    expect(merged).toEqual([
      { email: "carlos@fem.org", name: "Carlos Lima" },
      { email: "joana@fem.org", name: "Joana Alves" },
    ]);
  });
});

describe("sortTasks", () => {
  it("entrega mais próxima primeiro, sem data no fim, empate pela ordem de criação", () => {
    const sorted = sortTasks([
      { id: "a", dueDate: null, position: 0 },
      { id: "b", dueDate: "2026-12-04", position: 1 },
      { id: "c", dueDate: "2026-11-30", position: 2 },
      { id: "d", dueDate: "2026-12-04", position: 0 },
    ]);
    expect(sorted.map((task) => task.id)).toEqual(["c", "d", "b", "a"]);
  });
});

describe("progress / finalDue", () => {
  it("conta concluídas e acha a última entrega", () => {
    expect(progress([{ status: "done" }, { status: "todo" }, { status: "doing" }])).toEqual({ done: 1, total: 3, percent: 33 });
    expect(progress([])).toEqual({ done: 0, total: 0, percent: 0 });
    expect(finalDue([{ dueDate: "2026-12-03" }, { dueDate: null }, { dueDate: "2026-12-09" }])).toBe("2026-12-09");
    expect(finalDue([{ dueDate: null }])).toBeNull();
  });
});

describe("buildGantt", () => {
  const today = "2026-12-01";

  it("vai de hoje (ou da data mais antiga) até a última entrega, com no mínimo 7 dias", () => {
    const gantt = buildGantt(
      [
        { id: "a", startDate: "2026-11-30", dueDate: "2026-11-30" },
        { id: "b", startDate: "2026-12-01", dueDate: "2026-12-03" },
        { id: "c", startDate: null, dueDate: null },
      ],
      today,
    );
    expect(gantt.days[0]).toBe("2026-11-30");
    expect(gantt.days).toHaveLength(7);
    expect(gantt.bars).toEqual([
      { id: "a", from: 0, to: 0 },
      { id: "b", from: 1, to: 3 },
    ]);
    expect(gantt.undated).toEqual(["c"]);
  });

  it("tarefa só com entrega vira barra de um dia; início depois da entrega é invertido", () => {
    const gantt = buildGantt(
      [
        { id: "a", startDate: null, dueDate: "2026-12-05" },
        { id: "b", startDate: "2026-12-06", dueDate: "2026-12-04" },
      ],
      today,
    );
    expect(gantt.bars).toEqual([
      { id: "a", from: 4, to: 4 },
      { id: "b", from: 3, to: 5 },
    ]);
  });

  it("corta em 42 dias", () => {
    const gantt = buildGantt([{ id: "a", startDate: "2026-12-01", dueDate: "2027-06-01" }], today);
    expect(gantt.days).toHaveLength(42);
    expect(gantt.bars).toEqual([{ id: "a", from: 0, to: 41 }]);
  });

  it("sem nenhuma data, sem dias", () => {
    expect(buildGantt([{ id: "a", startDate: null, dueDate: null }], today)).toEqual({ days: [], bars: [], undated: ["a"] });
  });
});
